import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { getHealth } from './controllers/HealthController.js';
import { createOrder } from './controllers/OrderController.js';
import { authenticateMerchant } from './middleware/auth.js';
import { getOrder } from './controllers/GetOrderController.js';
import { createPayment } from './controllers/CreatePaymentController.js';
import { getPayment } from './controllers/GetPaymentController.js';
import { getTestMerchant } from './controllers/TestController.js';
import { getTransactions } from './controllers/TransactionController.js'; 
import { getPublicOrder } from './controllers/PublicOrderController.js';
import { createPublicPayment } from './controllers/PublicPaymentController.js';
import { getPublicPaymentStatus } from './controllers/PublicGetPaymentController.js';
import { createRefund } from './controllers/RefundController.js';
import { capturePayment } from './controllers/CapturePaymentController.js';
import { getRefund } from './controllers/GetRefundController.js';
import { getWebhookLogs } from './controllers/WebhookLogsController.js';
import { retryWebhook } from './controllers/RetryWebhookController.js';
import { getJobStatus } from './controllers/JobStatusController.js';
import { 
    getPublicWebhookLogs, 
    sendTestWebhook, 
    retryPublicWebhook 
} from './controllers/PublicWebhookController.js';

// Import shared queues for monitoring
import { paymentQueue, webhookQueue, refundQueue } from './queue.js';

// Initialize Workers (Ensures they start listening for jobs)
import './workers/PaymentWorker.js';
import './workers/WebhookWorker.js';
import './workers/RefundWorker.js';

// Load environment variables
dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// --- Public Routes ---
app.get('/health', getHealth);
app.get('/api/v1/test/merchant', getTestMerchant);
app.get('/api/v1/orders/:order_id/public', getPublicOrder);
app.post('/api/v1/payments/public', createPublicPayment);
app.get('/api/v1/payments/:payment_id/status', getPublicPaymentStatus);

// --- Protected Routes (Merchant Only) ---
app.post('/api/v1/orders', authenticateMerchant, createOrder);
app.get('/api/v1/orders/:order_id', authenticateMerchant, getOrder);
app.post('/api/v1/payments', authenticateMerchant, createPayment);
app.get('/api/v1/payments/:payment_id', authenticateMerchant, getPayment);
app.get('/api/v1/transactions', authenticateMerchant, getTransactions);
app.post('/api/v1/payments/:payment_id/refunds', authenticateMerchant, createRefund);
app.post('/api/v1/payments/:payment_id/capture', authenticateMerchant, capturePayment);
app.get('/api/v1/refunds/:refund_id', authenticateMerchant, getRefund);
app.get('/api/v1/webhooks', authenticateMerchant, getWebhookLogs);
app.post('/api/v1/webhooks/:webhook_id/retry', authenticateMerchant, retryWebhook);
app.get('/api/v1/test/jobs/status', getJobStatus);

// --- Webhook Extension Public Routes ---
app.get('/api/v1/public/webhooks/logs', getPublicWebhookLogs);
app.post('/api/v1/public/webhooks/test', sendTestWebhook);
app.post('/api/v1/public/webhooks/:webhook_id/retry', retryPublicWebhook);
// --- Diagnostic Routes (Production Requirement) ---
// Provides real-time visibility into your background jobs
app.get('/api/v1/admin/queues', async (req, res) => {
    try {
        const [pStatus, wStatus, rStatus] = await Promise.all([
            paymentQueue.getJobCounts(),
            webhookQueue.getJobCounts(),
            refundQueue.getJobCounts()
        ]);
        
        res.json({
            payments: pStatus,
            webhooks: wStatus,
            refunds: rStatus
        });
    } catch (error) {
        res.status(500).json({ error: "Failed to fetch queue status" });
    }
});

const PORT = process.env.PORT || 8000;

app.listen(PORT, () => {
    console.log(`🚀 Server running at http://localhost:${PORT}`);
});