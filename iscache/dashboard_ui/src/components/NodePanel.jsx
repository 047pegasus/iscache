export default function NodePanel({ apps }) {
  if (!apps.length) return null

  return (
    <div className="bg-slate-800 rounded-xl border border-slate-700 mb-6">
      <div className="px-6 py-4 border-b border-slate-700">
        <h2 className="text-base font-semibold">Node Distribution</h2>
      </div>
      <div className="p-6 space-y-4">
        {apps.map(app => (
          <div key={app.client_id}>
            <p className="text-sm text-slate-400 mb-2 font-medium">
              {app.app_name} <span className="text-slate-600">·</span> {app.hostname}
            </p>
            <div className="flex flex-wrap gap-2">
              {app.node_list?.map(nodeId => (
                <div
                  key={nodeId}
                  className="bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-sm flex items-center gap-2"
                >
                  <span className="w-2 h-2 rounded-full bg-indigo-400" />
                  <span className="font-mono text-slate-200">{nodeId}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
