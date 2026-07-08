// Shared recharts theme for all dashboard charts
export const COLORS = {
  brand: '#3ECF8E',
  indigo: '#6366f1',
  amber: '#f59e0b',
  rose: '#f43f5e',
  cyan: '#06b6d4',
  violet: '#8b5cf6',
  orange: '#fb923c',
}

// Assign a stable color to each client_id / node_id
const COLOR_PALETTE = Object.values(COLORS)
const colorMap = {}
export function getColor(key) {
  if (!colorMap[key]) {
    colorMap[key] = COLOR_PALETTE[Object.keys(colorMap).length % COLOR_PALETTE.length]
  }
  return colorMap[key]
}

export const CHART_DEFAULTS = {
  grid: { strokeDasharray: '3 3', stroke: '#1e1e1e', vertical: false },
  axis: { stroke: '#3a3a3a', tick: { fontSize: 10, fill: '#52525b' } },
  tooltip: {
    contentStyle: {
      backgroundColor: '#111111',
      border: '1px solid #262626',
      borderRadius: '8px',
      fontSize: '11px',
      color: '#e2e8f0',
      boxShadow: '0 4px 16px rgba(0,0,0,0.6)',
    },
    labelStyle: { color: '#a1a1aa', marginBottom: '4px' },
    cursor: { fill: 'rgba(255,255,255,0.03)' },
  },
}
