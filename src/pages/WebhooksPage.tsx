import React, { useState, useEffect } from 'react';

interface WebhookLog {
  id: string;
  event: string;
  status: 'success' | 'failed' | 'pending';
  attempts: number;
  lastAttempt: string;
  responseCode: number;
}

const WebhooksPage: React.FC = () => {
  const [webhookUrl, setWebhookUrl] = useState<string>("");
  const [logs, setLogs] = useState<WebhookLog[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // 1. Fetch data from backend on load
  useEffect(() => {
    fetchLogs();
  }, []);

  const fetchLogs = async () => {
    try {
      const response = await fetch('http://localhost:8000/api/v1/public/webhooks/logs');
      const data = await response.json();
      setLogs(data); // Expects array of logs
    } catch (error) {
      console.error("Failed to fetch logs", error);
    }
  };

  // 2. Handle Save Configuration
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await fetch('http://localhost:8000/api/v1/public/webhooks/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ webhook_url: webhookUrl })
      });
      alert("Configuration saved successfully!");
    } catch (error) {
      alert("Failed to save configuration");
    } finally {
      setIsLoading(false);
    }
  };

  // 3. Handle Send Test Webhook
  const handleTestWebhook = async () => {
    try {
      const res = await fetch('http://localhost:8000/api/v1/public/webhooks/test', {
        method: 'POST'
      });
      if (res.ok) {
        alert("Test webhook enqueued!");
        setTimeout(fetchLogs, 2000); // Refresh table after 2 seconds to see the new log
      }
    } catch (error) {
      console.error("Test failed", error);
    }
  };

  // 4. Handle Retry
  const handleRetry = async (webhookId: string) => {
    try {
      await fetch(`http://localhost:8000/api/v1/public/webhooks/${webhookId}/retry`, {
        method: 'POST'
      });
      alert("Retry scheduled!");
      fetchLogs();
    } catch (error) {
      console.error("Retry failed", error);
    }
  };

  return (
    <div className="p-8" data-test-id="webhook-config">
      <h2 className="text-2xl font-bold mb-6 text-gray-800">Webhook Configuration</h2>

      <section className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 mb-10">
        <form data-test-id="webhook-config-form" onSubmit={handleSave}>
          <div className="mb-6">
            <label className="block text-sm font-semibold text-gray-700 mb-2">Webhook URL</label>
            <input 
              type="url" 
              data-test-id="webhook-url-input"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://yoursite.com/webhook"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
              required
            />
          </div>

          <div className="mb-8">
            <label className="block text-sm font-semibold text-gray-700 mb-2">Webhook Secret</label>
            <div className="flex items-center gap-3">
              <span className="font-mono text-sm bg-gray-50 px-3 py-2 border border-dashed border-gray-300 rounded text-gray-600" data-test-id="webhook-secret">
                whsec_test_abc123
              </span>
              <button type="button" data-test-id="regenerate-secret-button" className="text-sm font-medium text-indigo-600 hover:text-indigo-800">
                Regenerate
              </button>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button 
              type="submit" 
              disabled={isLoading}
              data-test-id="save-webhook-button" 
              className="bg-indigo-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-indigo-700 disabled:bg-indigo-300 transition-colors"
            >
              {isLoading ? "Saving..." : "Save Configuration"}
            </button>
            <button 
              type="button" 
              onClick={handleTestWebhook}
              data-test-id="test-webhook-button" 
              className="px-6 py-2 border border-gray-300 rounded-lg font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Send Test Webhook
            </button>
          </div>
        </form>
      </section>

      <h3 className="text-xl font-bold mb-4 text-gray-800">Webhook Logs</h3>
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-left border-collapse" data-test-id="webhook-logs-table">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="p-4 text-sm font-semibold text-gray-600">Event</th>
              <th className="p-4 text-sm font-semibold text-gray-600">Status</th>
              <th className="p-4 text-sm font-semibold text-gray-600">Attempts</th>
              <th className="p-4 text-sm font-semibold text-gray-600">Last Attempt</th>
              <th className="p-4 text-sm font-semibold text-gray-600">Response Code</th>
              <th className="p-4 text-sm font-semibold text-gray-600">Actions</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors" data-test-id="webhook-log-item" data-webhook-id={log.id}>
                <td className="p-4 text-sm" data-test-id="webhook-event">{log.event}</td>
                <td className="p-4 text-sm">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${log.status === 'success' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`} data-test-id="webhook-status">
                    {log.status}
                  </span>
                </td>
                <td className="p-4 text-sm" data-test-id="webhook-attempts">{log.attempts}</td>
                <td className="p-4 text-sm text-gray-500" data-test-id="webhook-last-attempt">{log.lastAttempt}</td>
                <td className="p-4 text-sm font-mono text-gray-600" data-test-id="webhook-response-code">{log.responseCode}</td>
                <td className="p-4 text-sm">
                  <button 
                    onClick={() => handleRetry(log.id)}
                    data-test-id="retry-webhook-button" 
                    data-webhook-id={log.id}
                    className="text-indigo-600 hover:text-indigo-800 font-medium"
                  >
                    Retry
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default WebhooksPage;