// This triggers the 'onSuccess' function in the merchant's code
window.parent.postMessage({
    type: 'payment.success',
    data: { 
        payment_id: "pay_H8sK3jD9s2L1pQr", 
        status: "success" 
    }
}, "http://merchant-site.com"); // Replace with merchant's origin for security