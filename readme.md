

This is a high-performance, asynchronous Payment Gateway System built to handle secure transactions and automated webhook deliveries. The system utilizes a Dockerized architecture featuring a Node.js backend, Redis-backed job queues for asynchronous processing, and a PostgreSQL database for reliable data persistence. It includes an embeddable JavaScript SDK for seamless merchant integration.

Docker Desktop installed and running.

Node.js (v18+) for local SDK development.

🚀 Getting Started

1. Start the Infrastructure

From the root directory, run the following command to build and start the database, cache, API, and workers:

Bash

docker-compose up --build -d

2. Initialize the SDK

To build the checkout widget, navigate to the widget directory and run the bundler:

Bash

cd checkout-widget

npx webpack

Next Step: Open the merchant-test.html file in your browser, click "Pay Now", and complete the payment simulation.

🔒 Authentication Headers

All API requests must include the following headers for authentication:

X-Api-Key: key_test_abc123

X-Api-Secret: secret_test_xyz789

Content-Type: application/json

📑 API Reference

1. Orders

Create an Order

POST http://localhost:8000/api/v1/orders

Body:

JSON

{ 
    "amount": 50000, 
    "currency": "INR", 
    "receipt": "receipt_123", 
    "notes": { "customer_name": "ABCD" }    
}
2. Payments

Create a Payment

POST http://localhost:8000/api/v1/payments

Body:

JSON

{
  "order_id": "order_015e7a92b6421ad0",
  "method": "upi",  
  "vpa": "user@paytm"
}
Capture a Payment

POST http://localhost:8000/api/v1/payments/{payment_id}/capture

Refund a Payment

POST http://localhost:8000/api/v1/payments/{payment_id}/refunds

3. Webhooks & Background Jobs

List Webhook Logs

GET http://localhost:8000/api/v1/webhooks?limit=5&offset=0

Retry a Webhook

POST http://localhost:8000/api/v1/webhooks/{webhooks_id}/retry

Check Job Status

GET http://localhost:8000/api/v1/test/jobs/status


🔄 Webhook Integration

To test real-time notifications, configure your merchant URL to point to a service like Webhook.site.

Test Webhook URL: https://webhook.site/94de075a-c926-4b57-a7a8-9ab5b201fd14

The system will send an HMAC-SHA256 signature in the X-Webhook-Signature header to verify the authenticity of the payload.