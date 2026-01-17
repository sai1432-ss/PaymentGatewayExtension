import * as db from '../db.js';
import { webhookQueue } from '../queue.js';

export const retryWebhook = async (req, res) => {
    const { webhook_id } = req.params;
    const merchant_id = req.merchant.id;

    try {
        // 1. Verify the webhook log exists and belongs to the merchant
        const logRes = await db.query(
            'SELECT * FROM webhook_logs WHERE id = $1 AND merchant_id = $2',
            [webhook_id, merchant_id]
        );

        if (logRes.rows.length === 0) {
            return res.status(404).json({ error: { code: "NOT_FOUND", description: "Webhook log not found" } });
        }

        const log = logRes.rows[0];

        // 2. Reset the attempt count and set status to 'pending' in the database
        await db.query(
            'UPDATE webhook_logs SET attempts = 0, status = $1, updated_at = NOW() WHERE id = $2',
            ['pending', webhook_id]
        );

        // 3. Enqueue the DeliverWebhookJob with the original payload
        await webhookQueue.add('deliver-webhook', {
            merchantId: log.merchant_id,
            eventType: log.event,
            payload: log.payload
        });

        // 4. Return the required 200 OK response
        res.status(200).json({
            id: log.id,
            status: "pending",
            message: "Webhook retry scheduled"
        });

    } catch (error) {
        console.error("Manual Webhook Retry Error:", error);
        res.status(500).json({ error: { code: "SERVER_ERROR", description: "Internal server error" } });
    }
};