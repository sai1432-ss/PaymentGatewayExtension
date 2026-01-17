import * as db from '../db.js';

export const getRefund = async (req, res) => {
    const { refund_id } = req.params;
    const merchant_id = req.merchant.id;

    try {
        // 1. Look up the refund by ID and ensure it belongs to the authenticated merchant
        const refundRes = await db.query(
            'SELECT * FROM refunds WHERE id = $1 AND merchant_id = $2', 
            [refund_id, merchant_id]
        );

        if (refundRes.rows.length === 0) {
            return res.status(404).json({ 
                error: { 
                    code: "NOT_FOUND", 
                    description: "Refund not found" 
                } 
            });
        }

        const refund = refundRes.rows[0];

        // 2. Return the refund details with 200 OK
        res.status(200).json({
            id: refund.id,
            payment_id: refund.payment_id,
            amount: refund.amount,
            reason: refund.reason,
            status: refund.status, // Will be 'pending' or 'processed'
            created_at: refund.created_at,
            processed_at: refund.processed_at || null
        });

    } catch (error) {
        console.error("Get Refund Error:", error);
        res.status(500).json({ 
            error: { 
                code: "SERVER_ERROR", 
                description: "Internal server error" 
            } 
        });
    }
};