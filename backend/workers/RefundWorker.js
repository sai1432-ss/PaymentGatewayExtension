import { Worker } from 'bullmq';
import Redis from 'ioredis';
import * as db from '../db.js';
import { webhookQueue } from '../queue.js';

const connection = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: null });

export const refundWorker = new Worker('refund-queue', async (job) => {
    const { refundId } = job.data;
    console.log(`[Job ${job.id}] Starting processing for refund: ${refundId}`);

    try {
        // 1. Fetch refund record from database
        const refundRes = await db.query('SELECT * FROM refunds WHERE id = $1', [refundId]);
        const refund = refundRes.rows[0];
        if (!refund) throw new Error("Refund record not found");

        // 2. Verify payment is in a refundable state
        const paymentRes = await db.query('SELECT * FROM payments WHERE id = $1', [refund.payment_id]);
        const payment = paymentRes.rows[0];

        // Step 2a: Payment status must be 'success'
        if (payment.status !== 'success' && payment.status !== 'partially_refunded') {
            throw new Error("Only successful or partially refunded payments can be refunded");
        }

        // Step 2b: Verify total refunded amount does not exceed payment amount
        // We sum all 'processed' refunds for this payment, excluding the current one
        const totalRefundedRes = await db.query(
            'SELECT SUM(amount) FROM refunds WHERE payment_id = $1 AND status = $2 AND id != $3',
            [payment.id, 'processed', refundId]
        );
        const alreadyRefunded = parseInt(totalRefundedRes.rows[0].sum || 0);
        
        if (alreadyRefunded + refund.amount > payment.amount) {
            throw new Error(`Refund of ${refund.amount} would exceed original payment of ${payment.amount} (Already refunded: ${alreadyRefunded})`);
        }

        // 3. Simulate refund processing delay: 3-5 seconds (random)
        const delay = Math.floor(Math.random() * (5000 - 3000 + 1) + 3000);
        await new Promise(resolve => setTimeout(resolve, delay));

        // 4. Update refund status in database
        await db.query(
            'UPDATE refunds SET status = $1, processed_at = NOW() WHERE id = $2',
            ['processed', refundId]
        );

        // 5. Update payment record to reflect refund status
        const newTotalRefunded = alreadyRefunded + refund.amount;
        if (newTotalRefunded === payment.amount) {
            // Full Refund
            await db.query('UPDATE payments SET status = $1 WHERE id = $2', ['refunded', payment.id]);
        } else {
            // Partial Refund
            await db.query('UPDATE payments SET status = $1 WHERE id = $2', ['partially_refunded', payment.id]);
        }

        // 6. Enqueue webhook delivery job for 'refund.processed' event
        await webhookQueue.add('deliver-webhook', {
            merchantId: refund.merchant_id,
            eventType: 'refund.processed',
            payload: { 
                ...refund, 
                status: 'processed',
                processed_at: new Date().toISOString()
            }
        }, {
            attempts: 5, // Requirement: 5 attempts
            backoff: {
                type: 'exponential',
                delay: process.env.WEBHOOK_RETRY_INTERVALS_TEST === 'true' ? 5000 : 60000 
                // Test mode uses 5s; production uses 1m initial delay
            }
        });

        console.log(`[Job ${job.id}] Refund ${refundId} processed successfully.`);

    } catch (error) {
        console.error(`[Job ${job.id}] Error processing refund ${refundId}:`, error.message);
        throw error; // Let BullMQ handle retries for transient errors
    }

}, { connection });