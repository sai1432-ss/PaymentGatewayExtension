import * as db from '../db.js';

export const capturePayment = async (req, res) => {
    const { payment_id } = req.params;
    const { amount } = req.body;
    const merchant_id = req.merchant.id;

    try {
        // 1. Fetch the payment record and verify ownership
        const payRes = await db.query(
            'SELECT * FROM payments WHERE id = $1 AND merchant_id = $2', 
            [payment_id, merchant_id]
        );
        
        if (payRes.rows.length === 0) {
            return res.status(404).json({ error: { code: "NOT_FOUND", description: "Payment not found" } });
        }

        const payment = payRes.rows[0];

        // 2. Validate current state: Only 'pending' or 'processed' payments can be captured
        // Note: Logic depends on if your worker has already moved it to 'processed'
        if (payment.status === 'failed' || payment.status === 'refunded') {
            return res.status(400).json({ 
                error: { 
                    code: "BAD_REQUEST_ERROR", 
                    description: "Payment not in capturable state" 
                } 
            });
        }

        // 3. Update the payment record
        const updateQuery = `
            UPDATE payments 
            SET status = 'success', captured = true, updated_at = NOW() 
            WHERE id = $1 
            RETURNING *
        `;
        const updatedRes = await db.query(updateQuery, [payment_id]);
        const updatedPayment = updatedRes.rows[0];

        // 4. Return successful response
        res.status(200).json({
            id: updatedPayment.id,
            order_id: updatedPayment.order_id,
            amount: updatedPayment.amount,
            currency: updatedPayment.currency,
            method: updatedPayment.method,
            status: "success",
            captured: true,
            created_at: updatedPayment.created_at,
            updated_at: updatedPayment.updated_at
        });

    } catch (error) {
        console.error("Capture Error:", error);
        res.status(500).json({ error: { code: "SERVER_ERROR", description: "Internal server error" } });
    }
};