import * as db from '../db.js';

export const getWebhookLogs = async (req, res) => {
    // 1. Extract pagination parameters with defaults
    const limit = parseInt(req.query.limit) || 10;
    const offset = parseInt(req.query.offset) || 0;
    const merchant_id = req.merchant.id;

    try {
        // 2. Fetch logs for the authenticated merchant
        const logsQuery = `
            SELECT id, event, status, attempts, response_code, created_at, last_attempt_at
            FROM webhook_logs
            WHERE merchant_id = $1
            ORDER BY created_at DESC
            LIMIT $2 OFFSET $3
        `;
        const logsRes = await db.query(logsQuery, [merchant_id, limit, offset]);

        // 3. Get total count for pagination metadata
        const countRes = await db.query(
            'SELECT COUNT(*) FROM webhook_logs WHERE merchant_id = $1', 
            [merchant_id]
        );
        const total = parseInt(countRes.rows[0].count);

        // 4. Return response in the required format
        res.status(200).json({
            data: logsRes.rows,
            total,
            limit,
            offset
        });

    } catch (error) {
        console.error("Webhook Logs Error:", error);
        res.status(500).json({ error: { code: "SERVER_ERROR", description: "Internal server error" } });
    }
};