// backend/queue.js
import { Queue } from 'bullmq';
import Redis from 'ioredis';

const connection = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
    maxRetriesPerRequest: null
});

export const paymentQueue = new Queue('payment-queue', { connection });

// NEW: Webhook Queue for Deliverable 2
export const webhookQueue = new Queue('webhook-queue', { connection });
export const refundQueue = new Queue('refund-queue', { connection });