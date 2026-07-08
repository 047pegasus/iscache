import { useState, useCallback, useRef, useEffect } from 'react'
import { Responsive } from 'react-grid-layout'
import 'react-grid-layout/css/styles.css'
import 'react-resizable/css/styles.css'
import { useDaemonData } from './hooks/useDaemonData'
import Header from './components/Header'
import Toast from './components/ErrorBanner'
import OverviewPanel from './components/OverviewPanel'
import { HitRateChart, OpsChart, PerClientHitsChart } from './components/Charts'
import EvictionChart from './components/EvictionChart'
import SummaryPieChart from './components/SummaryPieChart'
import OpsRadarChart from './components/OpsRadarChart'
import RadialProgressChart from './components/RadialProgressChart'
import AppsSelector from './components/AppsSelector'

const STORAGE_KEY = 'iscache-grid-v6'

// Default layout — source of truth for w, h, minW, minH
const DEFAULT_LG = [
  { i: 'hit-rate',   x: 0,  y: 0,  w: 8,  h: 9,  minW: 4, minH: 7 },
  { i: 'ops',        x: 8,  y: 0,  w: 8,  h: 9,  minW: 4, minH: 7 },
  { i: 'per-client', x: 0,  y: 9,  w: 8,  h: 9,  minW: 4, minH: 7 },
  { i: 'evictions',  x: 8,  y: 9,  w: 8,  h: 9,  minW: 4, minH: 7 },
  { i: 'pie',        x: 0,  y: 18, w: 5,  h: 11, minW: 3, minH: 8 },
  { i: 'radar',      x: 5,  y: 18, w: 6,  h: 11, minW: 3, minH: 8 },
  { i: 'radial',     x: 11, y: 18, w: 5,  h: 11, minW: 3, minH: 8 },
  { i: 'apps',       x: 0,  y: 29, w: 16, h: 11, minW: 16, minH: 7, isDraggable: false, isResizable: false },
]

const DEFAULT_SIZES = Object.fromEntries(
  DEFAULT_LG.map(item => [item.i, { w: item.w, h: item.h, minW: item.minW, minH: item.minH, isDraggable: item.isDraggable, isResizable: item.isResizable }])
)

// Merge saved positions with DEFAULT sizes so w/h are never wrong
function mergeWithDefaults(savedItems) {
  if (!Array.isArray(savedItems)) return DEFAULT_LG
  return savedItems.map(saved => {
    const def = DEFAULT_SIZES[saved.i]
    if (!def) return saved
    const item = {
      ...saved,
      // Always use default dimensions — only preserve x/y position from saved
      w: def.w, h: def.h, minW: def.minW, minH: def.minH,
    }
    if (def.isDraggable !== undefined) item.isDraggable = def.isDraggable
    if (def.isResizable !== undefined) item.isResizable = def.isResizable
    return item
  })
}

function loadLayouts() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed.lg) {
        return { ...parsed, lg: mergeWithDefaults(parsed.lg) }
      }
    }
  } catch {}
  return { lg: DEFAULT_LG }
}

// Reliable width: measure immediately on mount, update on resize
function useWidth() {
  const ref = useRef(null)
  const [width, setWidth] = useState(1280)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const w = el.getBoundingClientRect().width
      if (w > 0) setWidth(w)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return { ref, width }
}

// Grid remounts when editMode changes — this is the ONLY reliable way to
// toggle isDraggable/isResizable in react-grid-layout
function Grid({ children, layouts, onLayoutChange, editMode }) {
  const { ref, width } = useWidth()
  const mountedRef = useRef(false)
  return (
    <div ref={ref} style={{ width: '100%' }}>
      <Responsive
        key={String(editMode)}
        width={width}
        layouts={layouts}
        onLayoutChange={(_, allLayouts) => {
          // Skip the first auto-fire on mount — only save user-initiated changes
          if (!mountedRef.current) { mountedRef.current = true; return }
          onLayoutChange(allLayouts)
        }}
        breakpoints={{ lg: 1200, md: 996, sm: 768 }}
        cols={{ lg: 16, md: 12, sm: 6 }}
        rowHeight={30}
        isDraggable={editMode}
        isResizable={editMode}
        draggableHandle=".drag-handle"
        margin={[12, 12]}
        containerPadding={[0, 0]}
        compactType={null}
        useCSSTransforms
        allowOverlap={false}
      >
        {children}
      </Responsive>
    </div>
  )
}

function Tile({ editMode, children }) {
  return (
    <div className={`flex flex-col h-full ${editMode ? 'ring-1 ring-brand/25 rounded-xl' : ''}`}>
      {editMode && (
        <div className="drag-handle flex items-center justify-center h-5 cursor-grab active:cursor-grabbing shrink-0 bg-surface-2/40 rounded-t-xl border-b border-border/40">
          <div className="flex gap-0.5">
            {[...Array(6)].map((_, i) => <span key={i} className="w-1 h-1 rounded-full bg-border" />)}
          </div>
        </div>
      )}
      <div className="flex-1 min-h-0 overflow-hidden">
        {children}
      </div>
    </div>
  )
}

export default function App() {
  const [pollInterval, setPollInterval] = useState(5000)
  const { summary, apps, metrics, error } = useDaemonData(pollInterval)
  const ts = error ? null : new Date().toLocaleTimeString()
  const [selectedIds, setSelectedIds] = useState([])
  const [editMode, setEditMode] = useState(false)
  const [layouts, setLayouts] = useState(loadLayouts)

  const onLayoutChange = useCallback((allLayouts) => {
    // Merge sizes from DEFAULT before saving so positions never corrupt dimensions
    const merged = { ...allLayouts }
    if (merged.lg) merged.lg = mergeWithDefaults(merged.lg)
    setLayouts(merged)
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(merged)) } catch {}
  }, [])

  const resetLayout = () => {
    const fresh = { lg: DEFAULT_LG }
    setLayouts(fresh)
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh)) } catch {}
  }

  const activeIds = selectedIds.length > 0 ? selectedIds : Object.keys(metrics)
  const filteredMetrics = Object.fromEntries(
    Object.entries(metrics).filter(([id]) => activeIds.includes(id))
  )

  const filteredSummary = selectedIds.length === 0
    ? (summary ? { ...summary, retention_hours: null } : null)
    : (() => {
        let h=0,m=0,ev=0,g=0,s=0,d=0,lru=0,lfu=0,ttl=0
        for (const buckets of Object.values(filteredMetrics))
          for (const b of buckets) {
            h+=b.hits; m+=b.misses; ev+=b.evictions
            g+=b.gets; s+=b.sets; d+=b.dels
            lru+=b.evictions_lru||0; lfu+=b.evictions_lfu||0; ttl+=b.evictions_ttl||0
          }
        return {
          total_hits:h, total_misses:m, total_evictions:ev,
          total_gets:g, total_sets:s, total_dels:d,
          total_evictions_lru:lru, total_evictions_lfu:lfu, total_evictions_ttl:ttl,
          connected_apps_count: summary?.connected_apps_count ?? 0,
          retention_hours: selectedIds.length === 1 ? (summary?.retention_hours ?? null) : null,
        }
      })()

  const hasSummaryData = !!(filteredSummary && (
    (filteredSummary.total_hits + filteredSummary.total_misses) > 0 ||
    filteredSummary.total_evictions > 0
  ))
  const hasMetricsData = Object.keys(filteredMetrics).length > 0

  const tileMap = {
    'hit-rate':   hasMetricsData ? <HitRateChart metrics={filteredMetrics} apps={apps} /> : null,
    'ops':        hasMetricsData ? <OpsChart metrics={filteredMetrics} apps={apps} /> : null,
    'per-client': hasMetricsData ? <PerClientHitsChart metrics={filteredMetrics} apps={apps} /> : null,
    'evictions':  hasMetricsData ? <EvictionChart metrics={filteredMetrics} /> : null,
    'pie':        hasSummaryData ? <SummaryPieChart summary={filteredSummary} /> : null,
    'radar':      hasSummaryData ? <OpsRadarChart summary={filteredSummary} /> : null,
    'radial':     hasSummaryData ? <RadialProgressChart summary={filteredSummary} /> : null,
    'apps': <AppsSelector apps={apps} selectedIds={selectedIds} onSelectionChange={setSelectedIds} />,
  }

  const activeTileIds = new Set(
    Object.entries(tileMap).filter(([, v]) => v !== null).map(([k]) => k)
  )
  // Build active layouts — always use mergeWithDefaults so dimensions are correct
  const activeLayoutsLg = mergeWithDefaults(
    (layouts.lg || DEFAULT_LG).filter(item => activeTileIds.has(item.i))
  )
  const activeLayouts = { ...layouts, lg: activeLayoutsLg }
  const activeTiles = Object.entries(tileMap).filter(([, v]) => v !== null)

  // Empty state
  if (!hasMetricsData && !hasSummaryData && apps.length === 0 && !error) {
    return (
      <div className="min-h-screen bg-surface-0 flex flex-col">
        <Header lastUpdated={ts} pollInterval={pollInterval} onPollChange={setPollInterval}
          editMode={editMode} onToggleEdit={() => setEditMode(e => !e)} onResetLayout={resetLayout} />
        <main className="flex-1 flex flex-col px-6 py-6" style={{ maxWidth: 1600, margin: '0 auto', width: '100%' }}>
          <OverviewPanel summary={filteredSummary} />
          <div className="flex-1 flex flex-col items-center justify-center gap-4 py-16">
            <div className="w-14 h-14 rounded-2xl bg-surface-1 border border-border flex items-center justify-center">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3ECF8E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/>
                <rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>
              </svg>
            </div>
            <p className="text-sm font-medium text-white">Waiting for metrics</p>
            <p className="text-xs text-fg-subtle max-w-xs text-center">
              Call <code className="text-brand font-mono">connect_telemetry(client, "app")</code> to stream metrics here.
            </p>
          </div>
          <AppsSelector apps={apps} selectedIds={selectedIds} onSelectionChange={setSelectedIds} />
        </main>
        <Toast error={error} />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-surface-0 flex flex-col">
      <Header lastUpdated={ts} pollInterval={pollInterval} onPollChange={setPollInterval}
        editMode={editMode} onToggleEdit={() => setEditMode(e => !e)} onResetLayout={resetLayout} />
      <main className="flex-1 px-4 py-6" style={{ maxWidth: 1600, margin: '0 auto', width: '100%' }}>
        <OverviewPanel summary={filteredSummary} />
        <Grid layouts={activeLayouts} onLayoutChange={onLayoutChange} editMode={editMode}>
          {activeTiles.map(([key, content]) => (
            <div key={key}>
              <Tile editMode={editMode}>{content}</Tile>
            </div>
          ))}
        </Grid>
      </main>
      <Toast error={error} />
    </div>
  )
}
