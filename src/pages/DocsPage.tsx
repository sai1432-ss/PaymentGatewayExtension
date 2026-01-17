import React, { useState, useEffect } from 'react';

interface MerchantKeys {
  apiKey: string;
  apiSecret: string;
}

const DocsPage: React.FC = () => {
  const [keys, setKeys] = useState<MerchantKeys>({ apiKey: 'loading...', apiSecret: 'loading...' });

  useEffect(() => {
    // Fetch merchant credentials from your public test endpoint
    fetch('http://localhost:8000/api/v1/test/merchant')
      .then(res => res.json())
      .then(data => setKeys({
        apiKey: data.apiKey || 'key_test_abc123',
        apiSecret: data.apiSecret || 'secret_test_xyz789'
      }))
      .catch(() => setKeys({ apiKey: 'key_test_abc123', apiSecret: 'secret_test_xyz789' }));
  }, []);

  return (
    <div className="p-8 max-w-4xl" data-test-id="api-docs">
      <h2 className="text-2xl font-bold mb-6">Integration Guide</h2>

      {/* 1. Create Order Snippet */}
      <section className="mb-10" data-test-id="section-create-order">
        <h3 className="text-lg font-semibold mb-3">1. Create Order (Backend)</h3>
        <p className="text-gray-600 mb-4 text-sm">Call this from your server to initialize a transaction.</p>
        <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto text-sm" data-test-id="code-snippet-create-order">
{`curl -X POST http://localhost:8000/api/v1/orders \\
  -H "X-Api-Key: ${keys.apiKey}" \\
  -H "X-Api-Secret: ${keys.apiSecret}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "amount": 50000,
    "currency": "INR",
    "receipt": "receipt_123"
  }'`}
        </pre>
      </section>

      {/* 2. SDK Integration Snippet */}
      <section className="mb-10" data-test-id="section-sdk-integration">
        <h3 className="text-lg font-semibold mb-3">2. SDK Integration (Frontend)</h3>
        <p className="text-gray-600 mb-4 text-sm">Include our script and initialize the checkout modal.</p>
        <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto text-sm" data-test-id="code-snippet-sdk">
{`<script src="http://localhost:3001/checkout.js"></script>
<script>
  const checkout = new PaymentGateway({
    key: '${keys.apiKey}',
    orderId: 'order_xyz',
    onSuccess: (response) => {
      console.log('Payment ID:', response.paymentId);
    }
  });
  checkout.open();
</script>`}
        </pre>
      </section>

      {/* 3. Webhook Verification Snippet */}
      <section className="mb-10" data-test-id="section-webhook-verification">
        <h3 className="text-lg font-semibold mb-3">3. Verify Webhook Signature</h3>
        <p className="text-gray-600 mb-4 text-sm">Use Node.js crypto to verify the X-Webhook-Signature header.</p>
        <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto text-sm" data-test-id="code-snippet-webhook">
{`const crypto = require('crypto');

function verifyWebhook(payload, signature, secret) {
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(JSON.stringify(payload))
    .digest('hex');

  return signature === expectedSignature;
}`}
        </pre>
      </section>
    </div>
  );
};

export default DocsPage;