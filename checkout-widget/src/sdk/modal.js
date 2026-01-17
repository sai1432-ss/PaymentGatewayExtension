export const createModal = (iframeUrl) => {
    const overlay = document.createElement('div');
    overlay.className = 'pg-modal-overlay';
    overlay.id = 'pg-modal';

    overlay.innerHTML = `
        <div class="pg-iframe-container">
            <iframe 
                src="${iframeUrl}" 
                data-test-id="payment-iframe"
                style="width:100%; height:100%; border:none;"
            ></iframe>
        </div>
    `;
    return overlay;
};