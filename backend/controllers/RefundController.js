import * as db from '../db.js';
import crypto from 'crypto';
import { refundQueue } from '../queue.js';

export const createRefund = async (req, res) => {
    // 1. Extract payment ID from URL parameter as per requirements
    const { payment_id } = req.params; 
    const { amount, reason } = req.body;
    const merchant_id = req.merchant.id;

    try {
        // 2. Verify payment exists and belongs to the authenticated merchant
        const payRes = await db.query(
            'SELECT * FROM payments WHERE id = $1 AND merchant_id = $2', 
            [payment_id, merchant_id]
        );
        
        if (payRes.rows.length === 0) {
            return res.status(404).json({ 
                error: { code: "NOT_FOUND", description: "Payment not found" } 
            });
        }
        const payment = payRes.rows[0];

        // 3. Verify payment is in a refundable state ('success')
        if (payment.status !== 'success') {
            return res.status(400).json({ 
                error: { 
                    code: "BAD_REQUEST_ERROR", 
                    description: "Only successful payments can be refunded" 
                } 
            });
        }

        // 4. Calculate total already refunded or currently in process
        const totalRefundedRes = await db.query(
            "SELECT SUM(amount) FROM refunds WHERE payment_id = $1 AND status IN ('processed', 'pending')",
            [payment_id]
        );
        const alreadyRefunded = parseInt(totalRefundedRes.rows[0].sum || 0);

        // 5. Validate that the new refund amount does not exceed the available balance
        if (!amount || amount <= 0 || (amount + alreadyRefunded > payment.amount)) {
            return res.status(400).json({ 
                error: { 
                    code: "BAD_REQUEST_ERROR", 
                    description: "Refund amount exceeds available amount" 
                } 
            });
        }

        // 6. Generate unique refund ID: "rfnd_" + 16 alphanumeric characters
        const refundId = `rfnd_${crypto.randomBytes(8).toString('hex')}`;

        // 7. Create Refund Record in 'pending' status with timestamp
        const insertQuery = `
            INSERT INTO refunds (id, payment_id, merchant_id, amount, status, reason, created_at)
            VALUES ($1, $2, $3, $4, 'pending', $5, NOW())
            RETURNING *
        `;
        const refundRes = await db.query(insertQuery, [refundId, payment_id, merchant_id, amount, reason || null]);
        const refundData = refundRes.rows[0];

        // 8. Enqueue the background job for asynchronous processing
        await refundQueue.add('process-refund', { refundId: refundId });

        // 9. Return 201 response immediately
        res.status(201).json({
            id: refundData.id,
            payment_id: refundData.payment_id,
            amount: refundData.amount,
            reason: refundData.reason,
            status: "pending",
            created_at: refundData.created_at
        });

    } catch (error) {
        console.error("Refund Error:", error);
        res.status(500).json({ 
            error: { code: "SERVER_ERROR", description: "Internal server error" } 
        });
    }
};