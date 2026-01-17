-- seed: seed_merchant.sql

INSERT INTO merchants (
    id, 
    name, 
    email, 
    api_key, 
    api_secret,
    webhook_secret -- Added column
) VALUES (
    '550e8400-e29b-41d4-a716-446655440000', 
    'Test Merchant', 
    'test@example.com', 
    'key_test_abc123', 
    'secret_test_xyz789',
    'whsec_test_abc123'
) 
