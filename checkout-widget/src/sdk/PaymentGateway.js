import './styles.css';

class PaymentGateway {
    constructor(options) {
        // 1. Validate required merchant options
        if (!options.key || !options.orderId) {
            throw new Error("API Key and Order ID are required.");
        }

        this.options = options;
        this.modal = null;
        this.messageListener = null;
    }

    open() {
        // 2. Create the modal overlay
        this.modal = document.createElement('div');
        this.modal.id = 'pg-modal-overlay';
        this.modal.className = 'pg-modal-overlay'; 

        // 3. Create the secure iframe
        const iframe = document.createElement('iframe');
        // Pointing to your React Frontend on Port 3001
        iframe.src = `http://localhost:3001/checkout?order_id=${this.options.orderId}&key=${this.options.key}`;
        
        // 4. MANDATORY: Set testing attribute
        iframe.setAttribute('data-test-id', 'payment-iframe');
        iframe.className = 'pg-iframe-container'; 

        this.modal.appendChild(iframe);
        document.body.appendChild(this.modal);

        // 5. Secure Cross-Origin listener
        this.messageListener = (event) => {
            // Verify origin is your React app
            if (event.origin !== "http://localhost:3001") return;

            const { type, data } = event.data;

            if (type === 'payment.success') {
                this.options.onSuccess?.(data); 
                this.close();
            } else if (type === 'payment.failed') {
                this.options.onFailure?.(data); 
            } else if (type === 'close_modal') {
                this.close();
            }
        };

        window.addEventListener('message', this.messageListener);
    }

    close() {
        // 6. Cleanup DOM and listeners
        if (this.modal) {
            document.body.removeChild(this.modal);
            this.modal = null;
        }
        if (this.messageListener) {
            window.removeEventListener('message', this.messageListener);
        }
        this.options.onClose?.(); 
    }
}

// 7. Explicitly attach to window for Webpack 'library' compatibility
window.PaymentGateway = PaymentGateway;

// 8. Export as default for Webpack 'export: default' config
export default PaymentGateway;