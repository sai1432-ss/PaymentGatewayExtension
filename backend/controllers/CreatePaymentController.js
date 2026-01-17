import * as db from '../db.js';
import crypto from 'crypto';
import { paymentQueue } from '../queue.js';

// --- Validation Helpers (Unchanged) ---
const validateVPA = (vpa) => /^[a-zA-Z0-9.\-_]+@[a-zA-Z0-9]+$/.test(vpa);

const validateLuhn = (number) => {
    const cleaned = number.replace(/[\s-]/g, '');
    if (!/^\d{13,19}$/.test(cleaned)) return false;
    let sum = 0, shouldDouble = false;
    for (let i = cleaned.length - 1; i >= 0; i--) {
        let digit = parseInt(cleaned.charAt(i));
        if (shouldDouble) {
            digit *= 2;
            if (digit > 9) digit -= 9;
        }
        sum += digit;
        shouldDouble = !shouldDouble;
    }
    return (sum % 10) === 0;
};

const detectNetwork = (number) => {
    const cleaned = number.replace(/[\s-]/g, '');
    if (cleaned.startsWith('4')) return 'visa';
    if (/^5[1-5]/.test(cleaned)) return 'mastercard';
    if (/^3[47]/.test(cleaned)) return 'amex';
    if (/^(60|65|81|82|89)/.test(cleaned)) return 'rupay';
    return 'unknown';
};

// --- Controller Logic ---

export const createPayment = async (req, res) => {
    const { order_id, method, vpa, card } = req.body;
    const merchant_id = req.merchant.id;
    // 1. Get Idempotency Key from headers
    const idempotencyKey = req.headers['idempotency-key'];

    try {
        // 2. CHECK FOR EXISTING IDEMPOTENCY RECORD
        if (idempotencyKey) {
            const existingRes = await db.query(
                'SELECT * FROM idempotency_keys WHERE key = $1 AND merchant_id = $2',
                [idempotencyKey, merchant_id]
            );
            
            if (existingRes.rows.length > 0) {
                const record = existingRes.rows[0];
                
                // Check if the record has expired (24 hours)
                const expiresAt = new Date(record.expires_at);
                if (new Date() > expiresAt) {
                    await db.query('DELETE FROM idempotency_keys WHERE id = $1', [record.id]);
                } else {
                    // Return the cached response immediately
                    return res.status(record.status_code).json(record.response_body);
                }
            }
        }

        // 3. Verify order exists and belongs to merchant
        const orderRes = await db.query(
            'SELECT * FROM orders WHERE id = $1 AND merchant_id = $2', 
            [order_id, merchant_id]
        );
        
        if (orderRes.rows.length === 0) {
            return res.status(404).json({ 
                error: { code: "NOT_FOUND_ERROR", description: "Order not found" } 
            });
        }
        const order = orderRes.rows[0];

        // 4. Method-specific validation
        if (method === 'upi') {
            if (!vpa || !validateVPA(vpa)) {
                return res.status(400).json({ 
                    error: { code: "INVALID_VPA", description: "VPA format invalid" } 
                });
            }
        } else if (method === 'card') {
            if (!card || !validateLuhn(card.number)) {
                return res.status(400).json({ 
                    error: { code: "INVALID_CARD", description: "Card validation failed" } 
                });
            }
            const now = new Date();
            const expiry = new Date(card.expiry_year, card.expiry_month - 1);
            if (expiry < new Date(now.getFullYear(), now.getMonth())) {
                return res.status(400).json({ 
                    error: { code: "EXPIRED_CARD", description: "Card has expired" } 
                });
            }
        }

        // 5. Initialize Payment Record with 'pending' status
        const paymentId = `pay_${crypto.randomBytes(8).toString('hex')}`;
        const network = method === 'card' ? detectNetwork(card.number) : null;
        const last4 = method === 'card' ? card.number.replace(/[\s-]/g, '').slice(-4) : null;

        const insertQuery = `
            INSERT INTO payments (id, order_id, merchant_id, amount, currency, method, status, vpa, card_network, card_last4, created_at)
            VALUES ($1, $2, $3, $4, $5, $6, 'pending', $7, $8, $9, NOW())
            RETURNING *
        `;
        
        const payRes = await db.query(insertQuery, [
            paymentId, order.id, merchant_id, order.amount, order.currency, method, vpa || null, network, last4
        ]);
        
        const responseData = payRes.rows[0];

        // 6. SAVE IDEMPOTENCY KEY WITH EXPIRATION
        if (idempotencyKey) {
            const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // Set to 24 hours later
            await db.query(
                'INSERT INTO idempotency_keys (key, merchant_id, response_body, status_code, expires_at) VALUES ($1, $2, $3, $4, $5)',
                [idempotencyKey, merchant_id, responseData, 201, expiresAt]
            );
        }

        // 7. Enqueue the background processing job
        await paymentQueue.add('process-payment', { paymentId: paymentId });

        // 8. Return response immediately with 'pending' status
        res.status(201).json(responseData);

    } catch (error) {
        console.error("Payment Processing Error:", error);
        res.status(500).json({ 
            error: { code: "SERVER_ERROR", description: "Internal server error" } 
        });
    }
};