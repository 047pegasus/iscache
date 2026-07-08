import { useState, useEffect, useCallback } from 'react'
const DAEMON = typeof window !== 'undefined' && window.__DAEMON_URL__
  ? window.__DAEMON_URL__ : 'http://localhost:6380'

export function useDaemonData(interval = 5000) {
  const [state, setState] = useState({
    summary: null, apps: [], metrics: {}, error: null, loading: true
  })

  // Fetch all metrics (GET /metrics returns all client_ids including historical)
  const fetchAll = useCallback(async () => {
    try {
      const [sr, ar, mr] = await Promise.all([
        fetch(`${DAEMON}/summary`),
        fetch(`${DAEMON}/apps`),
        fetch(`${DAEMON}/metrics`)   // GET all historical metrics at once
      ])
      if (!sr.ok || !ar.ok) throw new Error('Daemon unreachable')
      const [summary, apps, metrics] = await Promise.all([sr.json(), ar.json(), mr.ok ? mr.json() : {}])
      setState({ summary, apps, metrics, error: null, loading: false })
    } catch (e) {
      setState(prev => ({
        ...prev, error: e.message, loading: false,
        apps: prev.apps.map(a => ({ ...a, status: 'stale' }))
      }))
    }
  }, [])

  useEffect(() => {
    let es = null
    let timer = null

    const connectSSE = () => {
      try {
        es = new EventSource(`${DAEMON}/stream`)
        es.onmessage = (e) => {
          try {
            const { summary, apps } = JSON.parse(e.data)
            setState(prev => ({ ...prev, summary, apps, error: null, loading: false }))
          } catch {}
        }
        es.onerror = () => {
          setState(prev => ({
            ...prev, error: 'Connection lost',
            apps: prev.apps.map(a => ({ ...a, status: 'stale' }))
          }))
          fetchAll()
        }
      } catch (e) {
        setState(prev => ({ ...prev, error: String(e), loading: false }))
      }
    }

    connectSSE()
    fetchAll()
    timer = setInterval(fetchAll, interval)

    return () => {
      if (es) { es.close(); es = null }
      clearInterval(timer)
    }
  }, [interval, fetchAll])

  return state
}
