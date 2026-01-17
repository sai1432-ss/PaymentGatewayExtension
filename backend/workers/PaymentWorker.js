import { Worker } from 'bullmq';
import Redis from 'ioredis';
import * as db from '../db.js';
import { webhookQueue } from '../queue.js'; // Import the new webhook queue

const connection = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
    maxRetriesPerRequest: null
});

export const paymentWorker = new Worker('payment-queue', async (job) => {
    const { paymentId } = job.data;
    console.log(`[Job ${job.id}] Starting processing for payment: ${paymentId}`);

    try {
        // 1. Fetch payment record
        const res = await db.query('SELECT * FROM payments WHERE id = $1', [paymentId]);
        const payment = res.rows[0];
        if (!payment) throw new Error("Payment not found");

        // 2. Simulate processing delay (5-10s or Test Mode)
        let delay = Math.floor(Math.random() * (10000 - 5000 + 1) + 5000); 
        if (process.env.TEST_MODE === 'true') {
            delay = parseInt(process.env.TEST_PROCESSING_DELAY) || 1000;
        }
        await new Promise(resolve => setTimeout(resolve, delay));

        // 3. Determine outcome based on method-specific success rates
        let isSuccess;
        if (process.env.TEST_MODE === 'true') {
            isSuccess = process.env.TEST_PAYMENT_SUCCESS !== 'false';
        } else {
            const rate = payment.method === 'upi' ? 0.90 : 0.95;
            isSuccess = Math.random() < rate;
        }

        // 4. Update database status
        if (isSuccess) {
            await db.query('UPDATE payments SET status = $1, updated_at = NOW() WHERE id = $2', ['success', paymentId]);
            await db.query('UPDATE orders SET status = $1 WHERE id = $2', ['paid', payment.order_id]);
        } else {
            await db.query(
                'UPDATE payments SET status = $1, error_code = $2, error_description = $3, updated_at = NOW() WHERE id = $4',
                ['failed', 'PAYMENT_FAILED', 'Transaction declined by bank', paymentId]
            );
        }

        // 5. ENQUEUE WEBHOOK DELIVERY JOB
        // This triggers the 2nd job to notify the merchant of the payment result
        const updatedPaymentRes = await db.query('SELECT * FROM payments WHERE id = $1', [paymentId]);
        const updatedPayment = updatedPaymentRes.rows[0];

        await webhookQueue.add('deliver-webhook', {
            merchantId: updatedPayment.merchant_id,
            eventType: isSuccess ? 'payment.success' : 'payment.failed',
            payload: updatedPayment // Include full payment data in payload
        }, {
            attempts: 5, // Requirement: 5 total delivery attempts
            backoff: {
                type: 'exponential',
                delay: 1000 // Initial 1s delay for exponential backoff
            }
        });

        console.log(`[Job ${job.id}] Payment ${paymentId} processed and webhook enqueued.`);

    } catch (error) {
        console.error(`[Job ${job.id}] Error processing payment ${paymentId}:`, error.message);
        throw error;
    }
}, { connection });