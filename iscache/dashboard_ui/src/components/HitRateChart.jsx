import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'

export default function HitRateChart({ metrics }) {
  const byMinute = {}
  
  for (const buckets of Object.values(metrics)) {
    for (const b of buckets) {
      if (!byMinute[b.minute]) {
        byMinute[b.minute] = { hits: 0, misses: 0 }
      }
      byMinute[b.minute].hits += b.hits
      byMinute[b.minute].misses += b.misses
    }
  }

  const data = Object.entries(byMinute)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([minute, v]) => ({
      time: minute.slice(11),
      rate: v.hits + v.misses === 0 ? 0 : +(v.hits / (v.hits + v.misses) * 100).toFixed(1)
    }))

  return (
    <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
      <h2 className="text-base font-semibold mb-4 text-slate-200">Hit Rate % (per minute)</h2>
      {data.length === 0 ? (
        <p className="text-slate-500 text-sm text-center py-8">No data yet</p>
      ) : (
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey="time" stroke="#64748b" tick={{ fontSize: 11 }} />
            <YAxis domain={[0, 100]} stroke="#64748b" tick={{ fontSize: 11 }} unit="%" />
            <Tooltip
              formatter={v => [`${v}%`, 'Hit Rate']}
              contentStyle={{
                background: '#1e293b',
                border: '1px solid #475569',
                borderRadius: '8px'
              }}
            />
            <Line
              type="monotone"
              dataKey="rate"
              stroke="#6366f1"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4 }}
            />
          </LineChart>
        </ResponsiveContainer>
      )}
    </div>
  )
}
