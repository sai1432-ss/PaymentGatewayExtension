import { Worker } from 'bullmq';
import Redis from 'ioredis';
import axios from 'axios';
import crypto from 'crypto';
import * as db from '../db.js';

const connection = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
    maxRetriesPerRequest: null
});

const getRetryDelay = (attemptsMade) => {
    const isTest = process.env.WEBHOOK_RETRY_INTERVALS_TEST === 'true';
    const testIntervals = [0, 5000, 10000, 15000, 20000];
    const prodIntervals = [0, 60000, 300000, 1800000, 7200000];
    return isTest ? testIntervals[attemptsMade] : prodIntervals[attemptsMade];
};

export const webhookWorker = new Worker('webhook-queue', async (job) => {
    const { merchantId, eventType, payload } = job.data;

    console.log(`[Job ${job.id}] Attempting webhook delivery for: ${eventType}`);

    // 1. Fetch merchant credentials
    const merchantRes = await db.query(
        'SELECT webhook_url, webhook_secret FROM merchants WHERE id = $1', 
        [merchantId]
    );
    const merchant = merchantRes.rows[0];

    if (!merchant?.webhook_url || !merchant?.webhook_secret) {
        console.log(`[Job ${job.id}] Skipping: No URL/Secret for merchant ${merchantId}`);
        return;
    }

    // 2. Wrap payload in the mandatory specification format
    const wrappedPayload = {
        event: eventType,
        timestamp: Math.floor(Date.now() / 1000), // Unix timestamp
        data: {
            // Nest resource under 'payment' or 'refund' based on event type
            [eventType.startsWith('payment') ? 'payment' : 'refund']: payload 
        }
    };

    // 3. Generate HMAC-SHA256 signature from the JSON body
    const body = JSON.stringify(wrappedPayload);
    const signature = crypto
        .createHmac('sha256', merchant.webhook_secret) // Use merchant's secret as key
        .update(body) // Sign the exact string representation of the payload
        .digest('hex'); // Encode as a hexadecimal string

    let statusCode = null;
    let responseBody = null;
    let deliveryStatus = 'failed';

    try {
        // 4. Send HTTP POST with custom signature header
        const response = await axios.post(merchant.webhook_url, body, {
            headers: {
                'Content-Type': 'application/json',
                'X-Webhook-Signature': signature //
            },
            timeout: 5000 
        });

        statusCode = response.status;
        responseBody = JSON.stringify(response.data);
        deliveryStatus = 'success';
    } catch (error) {
        statusCode = error.response?.status || 500;
        responseBody = error.message;
    }

    // 5. Log the attempt for merchant auditing
    await db.query(`
        INSERT INTO webhook_logs (merchant_id, event, payload, status, response_code, response_body, attempts, last_attempt_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
    `, [merchantId, eventType, wrappedPayload, deliveryStatus, statusCode, responseBody, job.attemptsMade + 1]);

    // 6. Handle retries up to 5 total attempts
    if (deliveryStatus === 'failed') {
        if (job.attemptsMade < 4) {
            console.log(`[Job ${job.id}] Attempt ${job.attemptsMade + 1} failed. Retrying...`);
            throw new Error(`Delivery failed to ${merchant.webhook_url}.`);
        } else {
            console.log(`[Job ${job.id}] Max retries (5) reached.`);
        }
    } else {
        console.log(`[Job ${job.id}] Webhook delivered successfully.`);
    }

}, { 
    connection,
    settings: {
        // Apply backoff strategy based on test or prod mode
        backoffStrategy: (attemptsMade) => {
            return getRetryDelay(attemptsMade);
        }
    }
});