-- seed: seed_merchant.sql

-- 1. Insert Merchant
INSERT INTO merchants (
    id, 
    name, 
    email, 
    api_key, 
    api_secret,
    webhook_url,
    webhook_secret
) VALUES (
    '550e8400-e29b-41d4-a716-446655440000', 
    'Test Merchant', 
    'test@example.com', 
    'key_test_abc123', 
    'secret_test_xyz789',
    'https://webhook.site/94de075a-c926-4b57-a7a8-9ab5b201fd14',
    'whsec_test_abc123'
);

-- 2. Insert Sample Order for SDK Testing
INSERT INTO orders (
    id,
    merchant_id,
    amount,
    currency,
    receipt,
    status,
    notes,
    created_at
) VALUES (
    'order_015e7a92b6421ad0',
    '550e8400-e29b-41d4-a716-446655440000',
    50000,
    'INR',
    'receipt_123',
    'created',
    '{"customer_name": "ABCD"}',
    NOW()
);