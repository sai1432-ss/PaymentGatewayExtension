import * as db from '../db.js';
import { webhookQueue } from '../queue.js';
import crypto from 'crypto';

// Hardcoded for public testing - Replace with a real test merchant ID from your database
const TEST_MERCHANT_ID = '550e8400-e29b-41d4-a716-446655440000'; 

// 1. Fetch Webhook Logs for the Dashboard Table
export const getPublicWebhookLogs = async (req, res) => {
    try {
        const logsQuery = `
            SELECT id, event, status, attempts, response_code as "responseCode", 
                   last_attempt_at as "lastAttempt"
            FROM webhook_logs
            WHERE merchant_id = $1
            ORDER BY created_at DESC
            LIMIT 10
        `;
        const logsRes = await db.query(logsQuery, [TEST_MERCHANT_ID]);

        res.status(200).json(logsRes.rows);
    } catch (error) {
        console.error("Public Logs Error:", error);
        res.status(500).json({ error: "Failed to fetch logs" });
    }
};

// 2. Send Test Webhook
export const sendTestWebhook = async (req, res) => {
    try {
        const testPayload = {
            id: `test_${crypto.randomBytes(4).toString('hex')}`,
            event: "test.webhook",
            created_at: new Date().toISOString(),
            data: { message: "This is a test notification from your Payment Gateway." }
        };

        // Add to existing queue for processing
        await webhookQueue.add('deliver-webhook', {
            merchantId: TEST_MERCHANT_ID,
            eventType: 'test.webhook',
            payload: testPayload
        });

        res.status(200).json({ message: "Test webhook enqueued successfully" });
    } catch (error) {
        console.error("Test Webhook Error:", error);
        res.status(500).json({ error: "Failed to trigger test webhook" });
    }
};

// 3. Retry a specific Webhook from the table
export const retryPublicWebhook = async (req, res) => {
    const { webhook_id } = req.params;

    try {
        const logRes = await db.query(
            'SELECT * FROM webhook_logs WHERE id = $1 AND merchant_id = $2',
            [webhook_id, TEST_MERCHANT_ID]
        );

        if (logRes.rows.length === 0) {
            return res.status(404).json({ error: "Webhook log not found" });
        }

        const log = logRes.rows[0];

        // Reset status for worker to pick up
        await db.query(
            'UPDATE webhook_logs SET attempts = 0, status = $1, updated_at = NOW() WHERE id = $2',
            ['pending', webhook_id]
        );

        await webhookQueue.add('deliver-webhook', {
            merchantId: log.merchant_id,
            eventType: log.event,
            payload: log.payload
        });

        res.status(200).json({ status: "pending", message: "Retry scheduled" });
    } catch (error) {
        console.error("Public Retry Error:", error);
        res.status(500).json({ error: "Internal server error" });
    }
};