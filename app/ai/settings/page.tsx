export default async function AISettingsPage() {
  return (
    <div className="p-8 max-w-md mx-auto">
      <h2 className="text-2xl font-bold mb-4">AI Provider Settings</h2>
      <p className="mb-4">
        The AI framework is available via API endpoints.<br/>
        <code>POST /api/ai/register-key</code> to register your key.<br/>
        <code>POST /api/ai/chat</code> to send messages.<br/>
        <code>GET /api/ai/configs</code> to view your configuration.
      </p>
      <div className="mt-6">
        <a href="/dashboard" className="btn btn-primary">
          Go to Dashboard
        </a>
      </div>
    </div>
  )
}