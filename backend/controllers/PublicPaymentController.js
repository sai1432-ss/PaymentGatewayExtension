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

export const createPublicPayment = async (req, res) => {
    const { order_id, method, upi_info, card_info } = req.body;
    // 1. Extract Idempotency Key from request headers
    const idempotencyKey = req.headers['idempotency-key'];

    try {
        const vpa = method === 'upi' ? upi_info?.vpa : null;
        const cardNumber = method === 'card' ? card_info?.number : null;

        // 2. IDEMPOTENCY CHECK WITH EXPIRATION
        if (idempotencyKey) {
            const existingRes = await db.query(
                'SELECT * FROM idempotency_keys WHERE key = $1',
                [idempotencyKey]
            );
            
            if (existingRes.rows.length > 0) {
                const record = existingRes.rows[0];
                
                // Check if the record is older than 24 hours
                if (new Date() > new Date(record.expires_at)) {
                    await db.query('DELETE FROM idempotency_keys WHERE id = $1', [record.id]);
                } else {
                    // Return the cached response immediately
                    return res.status(record.status_code || 201).json(record.response_body);
                }
            }
        }

        // 3. Verify order exists
        const orderRes = await db.query('SELECT * FROM orders WHERE id = $1', [order_id]);
        if (orderRes.rows.length === 0) {
            return res.status(404).json({ 
                error: { code: "NOT_FOUND_ERROR", description: "Order not found" } 
            });
        }
        const order = orderRes.rows[0];

        // 4. Validation logic (UPI/Card)
        if (method === 'upi') {
            if (!vpa || !validateVPA(vpa)) {
                return res.status(400).json({ 
                    error: { code: "INVALID_VPA", description: "VPA format invalid" } 
                });
            }
        } else if (method === 'card') {
            if (!cardNumber || !validateLuhn(cardNumber)) {
                return res.status(400).json({ 
                    error: { code: "INVALID_CARD", description: "Card validation failed" } 
                });
            }
        }

        // 5. Initialize Payment Record with 'pending' status
        const paymentId = `pay_${crypto.randomBytes(8).toString('hex')}`;
        const network = method === 'card' ? detectNetwork(cardNumber) : null;
        const last4 = method === 'card' ? cardNumber.slice(-4) : null;

        const insertQuery = `
            INSERT INTO payments (id, order_id, merchant_id, amount, currency, method, status, vpa, card_network, card_last4, created_at)
            VALUES ($1, $2, $3, $4, $5, $6, 'pending', $7, $8, $9, NOW())
            RETURNING *
        `;
        
        const payRes = await db.query(insertQuery, [
            paymentId, order.id, order.merchant_id, order.amount, order.currency, method, vpa, network, last4
        ]);
        
        const responseData = payRes.rows[0];

        // 6. PERSIST IDEMPOTENCY WITH 24-HOUR EXPIRY
        if (idempotencyKey) {
            const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
            await db.query(
                'INSERT INTO idempotency_keys (key, merchant_id, response_body, status_code, expires_at) VALUES ($1, $2, $3, $4, $5)',
                [idempotencyKey, order.merchant_id, responseData, 201, expiresAt]
            );
        }
        
        // 7. ENQUEUE JOB: Hand off to background worker
        await paymentQueue.add('process-payment', { paymentId: paymentId });

        // 8. Final response with status 'pending'
        res.status(201).json(responseData);

    } catch (error) {
        console.error("Public Payment Error:", error);
        res.status(500).json({ 
            error: { code: "SERVER_ERROR", description: "Internal server error" } 
        });
    }
};