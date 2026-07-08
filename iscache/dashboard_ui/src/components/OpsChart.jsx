import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'

export default function OpsChart({ metrics }) {
  const byMinute = {}
  
  for (const buckets of Object.values(metrics)) {
    for (const b of buckets) {
      if (!byMinute[b.minute]) {
        byMinute[b.minute] = { GET: 0, SET: 0, DEL: 0 }
      }
      byMinute[b.minute].GET += b.gets
      byMinute[b.minute].SET += b.sets
      byMinute[b.minute].DEL += b.dels
    }
  }

  const data = Object.entries(byMinute)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([minute, v]) => ({
      time: minute.slice(11),
      ...v
    }))

  return (
    <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
      <h2 className="text-base font-semibold mb-4 text-slate-200">Operations per Minute</h2>
      {data.length === 0 ? (
        <p className="text-slate-500 text-sm text-center py-8">No data yet</p>
      ) : (
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey="time" stroke="#64748b" tick={{ fontSize: 11 }} />
            <YAxis stroke="#64748b" tick={{ fontSize: 11 }} />
            <Tooltip
              contentStyle={{
                background: '#1e293b',
                border: '1px solid #475569',
                borderRadius: '8px'
              }}
            />
            <Legend />
            <Bar dataKey="GET" fill="#22c55e" radius={[3, 3, 0, 0]} />
            <Bar dataKey="SET" fill="#6366f1" radius={[3, 3, 0, 0]} />
            <Bar dataKey="DEL" fill="#ef4444" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  )
}
