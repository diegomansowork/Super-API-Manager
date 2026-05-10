import { useState, useEffect } from 'react'
import {
  BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer
} from 'recharts'
import { RefreshCw, Layers, CheckCircle, AlertTriangle, XCircle, Maximize2, X, GitBranch } from 'lucide-react'
import { dashboardApi, syncApi, environmentApi } from '../api/client'
import type { DashboardSummary, LabelCount, SharedEndpoint, Environment, MultiGatewayTypeEntry } from '../types'
import clsx from 'clsx'

const PALETTE = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#84cc16']

const LIFECYCLE_COLORS: Record<string, string> = {
  PUBLISHED:  '#10b981',
  CREATED:    '#3b82f6',
  DEPRECATED: '#f59e0b',
  RETIRED:    '#ef4444',
  BLOCKED:    '#6b7280',
  PROTOTYPED: '#8b5cf6',
}

type ChartId = 'gateway' | 'lifecycle' | 'versions' | 'shared' | 'multigw'

export default function Dashboard() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [byGateway, setByGateway] = useState<LabelCount[]>([])
  const [byLifecycle, setByLifecycle] = useState<LabelCount[]>([])
  const [byVersions, setByVersions] = useState<LabelCount[]>([])
  const [sharedEndpoints, setSharedEndpoints] = useState<SharedEndpoint[]>([])
  const [multiGw, setMultiGw] = useState<MultiGatewayTypeEntry[]>([])
  const [activeEnv, setActiveEnv] = useState<Environment | null>(null)
  const [loading, setLoading] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [syncMsg, setSyncMsg] = useState<string | null>(null)
  const [hasActiveEnv, setHasActiveEnv] = useState(true)
  const [maximized, setMaximized] = useState<ChartId | null>(null)

  useEffect(() => { loadAll() }, [])

  async function loadAll() {
    setLoading(true)
    try {
      let envData: Environment | null = null
      try { envData = await environmentApi.active() } catch { envData = null }
      if (!envData) { setHasActiveEnv(false); setLoading(false); return }
      setHasActiveEnv(true)
      setActiveEnv(envData)

      const [s, gw, lc, ver, se, mgw] = await Promise.allSettled([
        dashboardApi.summary(),
        dashboardApi.apisByGateway(),
        dashboardApi.apisByLifecycle(),
        dashboardApi.versionsByApi(),
        dashboardApi.sharedEndpoints(),
        dashboardApi.multiGatewayType(),
      ])
      if (s.status === 'fulfilled') setSummary(s.value)
      if (gw.status === 'fulfilled') setByGateway(gw.value)
      if (lc.status === 'fulfilled') setByLifecycle(lc.value)
      if (ver.status === 'fulfilled') setByVersions(ver.value)
      if (se.status === 'fulfilled') setSharedEndpoints(se.value)
      if (mgw.status === 'fulfilled') setMultiGw(mgw.value)
    } finally {
      setLoading(false)
    }
  }

  async function syncNow() {
    setSyncing(true); setSyncMsg(null)
    try {
      const r = await syncApi.syncActive()
      setSyncMsg(r.message)
      await loadAll()
    } catch (e: any) {
      setSyncMsg(e?.response?.data?.message || 'Sync failed')
    } finally {
      setSyncing(false)
    }
  }

  // ── Chart content renderers (height-aware) ────────────────────────────────

  function gatewayChart(h: number) {
    return byGateway.length === 0 ? <Empty /> : (
      <ResponsiveContainer width="100%" height={h}>
        <BarChart data={byGateway} margin={{ top: 4, right: 16, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis dataKey="label" tick={{ fontSize: 12 }} />
          <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
          <Tooltip />
          <Bar dataKey="count" radius={[4, 4, 0, 0]}>
            {byGateway.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    )
  }

  function lifecycleChart(h: number) {
    return byLifecycle.length === 0 ? <Empty /> : (
      <ResponsiveContainer width="100%" height={h}>
        <PieChart>
          <Pie data={byLifecycle} dataKey="count" nameKey="label" cx="50%" cy="50%"
            outerRadius={Math.floor(h * 0.38)} label={({ label, count }) => `${label}: ${count}`} labelLine={false}>
            {byLifecycle.map((entry, i) => (
              <Cell key={i} fill={LIFECYCLE_COLORS[entry.label] ?? PALETTE[i % PALETTE.length]} />
            ))}
          </Pie>
          <Tooltip />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    )
  }

  function versionsChart(h: number) {
    const data = byVersions.filter(d => d.count > 1).slice(0, 25)
    return data.length === 0 ? (
      <div className="flex items-center justify-center h-48 text-green-600 gap-2">
        <CheckCircle className="w-5 h-5" />
        <span className="text-sm font-medium">No APIs with multiple versions</span>
      </div>
    ) : (
      <ResponsiveContainer width="100%" height={h}>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 80, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 12 }} allowDecimals={false} />
          <YAxis type="category" dataKey="label" tick={{ fontSize: 11 }} width={80} />
          <Tooltip />
          <Bar dataKey="count" radius={[0, 4, 4, 0]}>
            {data.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    )
  }

  function sharedChart() {
    return sharedEndpoints.length === 0 ? (
      <div className="flex items-center justify-center h-48 text-green-600 gap-2">
        <CheckCircle className="w-5 h-5" />
        <span className="text-sm font-medium">No shared endpoints found</span>
      </div>
    ) : (
      <div className="overflow-auto max-h-64 space-y-3">
        {sharedEndpoints.map((se, i) => (
          <div key={i} className="border border-orange-200 bg-orange-50 rounded-lg p-3">
            <div className="flex items-center justify-between mb-1">
              <code className="text-xs font-mono text-orange-800 break-all">{se.endpoint}</code>
              <span className="ml-2 shrink-0 text-xs bg-orange-200 text-orange-800 px-2 py-0.5 rounded-full font-semibold">
                {se.count} APIs
              </span>
            </div>
            <div className="flex flex-wrap gap-1 mt-2">
              {se.apiNames.map((name, j) => (
                <span key={j} className="text-xs bg-white border border-orange-200 text-orange-700 px-2 py-0.5 rounded">{name}</span>
              ))}
            </div>
          </div>
        ))}
      </div>
    )
  }

  function multiGwChart() {
    return multiGw.length === 0 ? (
      <div className="flex items-center justify-center h-48 text-green-600 gap-2">
        <CheckCircle className="w-5 h-5" />
        <span className="text-sm font-medium">No APIs are deployed in more than one gateway</span>
      </div>
    ) : (
      <div className="overflow-auto max-h-64 space-y-2">
        {multiGw.map((api, i) => (
          <div key={i} className="border border-violet-200 bg-violet-50 rounded-lg p-3 flex items-start gap-3">
            <GitBranch className="w-4 h-4 text-violet-500 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-medium text-sm text-violet-900">{api.name}</span>
                <span className="text-xs text-violet-600">v{api.version}</span>
                {api.status && (
                  <span className="text-xs bg-white border border-violet-200 text-violet-700 px-1.5 py-0.5 rounded">
                    {api.status}
                  </span>
                )}
              </div>
              {api.context && (
                <div className="text-xs text-violet-500 mt-0.5 font-mono">{api.context}</div>
              )}
              <div className="flex gap-1 mt-1.5 flex-wrap">
                {api.gateways.map((gw, j) => (
                  <span key={j} className="text-xs bg-violet-100 text-violet-700 px-2 py-0.5 rounded-full border border-violet-200">
                    {gw}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    )
  }

  function renderContent(id: ChartId, height: number) {
    switch (id) {
      case 'gateway':   return gatewayChart(height)
      case 'lifecycle': return lifecycleChart(height)
      case 'versions':  return versionsChart(height)
      case 'shared':    return sharedChart()
      case 'multigw':   return multiGwChart()
    }
  }

  // ── Maximize modal ────────────────────────────────────────────────────────

  const chartMeta: Record<ChartId, { title: string; subtitle: string }> = {
    gateway:   { title: 'APIs per Gateway',              subtitle: 'Number of APIs deployed to each gateway' },
    lifecycle: { title: 'APIs by Lifecycle State',       subtitle: 'Distribution across lifecycle states' },
    versions:  { title: 'API Version Count',             subtitle: 'APIs with more than one active version' },
    shared:    { title: 'Shared Endpoints',              subtitle: 'APIs pointing to the same backend endpoint' },
    multigw:   { title: 'APIs in Multiple Gateways',      subtitle: 'APIs deployed across more than one gateway label' },
  }

  if (!hasActiveEnv) {
    return (
      <div className="p-6 flex items-center justify-center h-full">
        <div className="text-center">
          <Layers className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-600 font-medium">No active environment</p>
          <p className="text-gray-400 text-sm mt-1">Go to Configuration to add and activate an environment.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6">
      {/* Maximize modal */}
      {maximized && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-6"
          onClick={() => setMaximized(null)}>
          <div className="bg-white rounded-2xl w-full max-w-5xl max-h-[90vh] overflow-auto shadow-2xl"
            onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <div>
                <h2 className="text-lg font-bold text-gray-900">{chartMeta[maximized].title}</h2>
                <p className="text-xs text-gray-400">{chartMeta[maximized].subtitle}</p>
              </div>
              <button onClick={() => setMaximized(null)}
                className="p-2 hover:bg-gray-100 rounded-lg text-gray-400 hover:text-gray-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6">
              {renderContent(maximized, 480)}
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          {activeEnv && (
            <p className="text-gray-500 text-sm mt-1">
              Environment: <span className="font-medium text-gray-700">{activeEnv.name}</span>
              {activeEnv.lastSyncAt && (
                <span className="ml-2 text-gray-400">· Last sync: {new Date(activeEnv.lastSyncAt).toLocaleString()}</span>
              )}
            </p>
          )}
        </div>
        <div className="flex items-center gap-3">
          {syncMsg && (
            <span className="text-sm text-gray-600 bg-gray-100 px-3 py-1.5 rounded-lg">{syncMsg}</span>
          )}
          <button onClick={syncNow} disabled={syncing || loading}
            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-60 text-sm font-medium">
            <RefreshCw className={clsx('w-4 h-4', (syncing || loading) && 'animate-spin')} />
            {syncing ? 'Syncing…' : 'Sync Now'}
          </button>
        </div>
      </div>

      {/* Summary cards */}
      {summary && (
        <div className="grid grid-cols-5 gap-4 mb-6">
          <StatCard label="Total APIs"          value={summary.totalApis}              icon={Layers}        color="blue" />
          <StatCard label="Deployed"            value={summary.deployedApis}           icon={CheckCircle}   color="green" />
          <StatCard label="Deprecated"          value={summary.deprecatedApis}         icon={AlertTriangle} color="yellow" />
          <StatCard label="Retired"             value={summary.retiredApis}            icon={XCircle}       color="red" />
          <StatCard label="Multi-Gateway"        value={summary.multiGatewayTypeApis ?? 0} icon={GitBranch} color="violet" />
        </div>
      )}

      {/* Charts grid — 2 cols */}
      <div className="grid grid-cols-2 gap-6 mb-6">
        <ChartCard id="gateway"   meta={chartMeta} onMaximize={setMaximized}>
          {gatewayChart(260)}
        </ChartCard>
        <ChartCard id="lifecycle" meta={chartMeta} onMaximize={setMaximized}>
          {lifecycleChart(260)}
        </ChartCard>
        <ChartCard id="versions"  meta={chartMeta} onMaximize={setMaximized}>
          {versionsChart(260)}
        </ChartCard>
        <ChartCard id="shared"    meta={chartMeta} onMaximize={setMaximized}>
          {sharedChart()}
        </ChartCard>
      </div>

      {/* Full-width multi-gateway-type chart */}
      <ChartCard id="multigw" meta={chartMeta} onMaximize={setMaximized} fullWidth>
        {multiGwChart()}
      </ChartCard>
    </div>
  )
}

// ── Sub-components ────────────────────────────────────────────────────────────

function StatCard({ label, value, icon: Icon, color }: {
  label: string; value: number; icon: React.ComponentType<any>; color: string
}) {
  const colors: Record<string, string> = {
    blue:   'bg-blue-50 text-blue-600',
    green:  'bg-green-50 text-green-600',
    yellow: 'bg-yellow-50 text-yellow-600',
    red:    'bg-red-50 text-red-600',
    violet: 'bg-violet-50 text-violet-600',
  }
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 flex items-center gap-4">
      <div className={clsx('p-3 rounded-lg shrink-0', colors[color])}>
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <p className="text-2xl font-bold">{value}</p>
        <p className="text-sm text-gray-500">{label}</p>
      </div>
    </div>
  )
}

function ChartCard({ id, meta, onMaximize, fullWidth, children }: {
  id: ChartId
  meta: Record<ChartId, { title: string; subtitle: string }>
  onMaximize: (id: ChartId) => void
  fullWidth?: boolean
  children: React.ReactNode
}) {
  return (
    <div className={clsx('bg-white rounded-xl border border-gray-200 p-5', fullWidth && 'col-span-2')}>
      <div className="flex items-start justify-between mb-1">
        <div>
          <h3 className="font-semibold text-gray-900">{meta[id].title}</h3>
          <p className="text-xs text-gray-400 mb-3">{meta[id].subtitle}</p>
        </div>
        <button onClick={() => onMaximize(id)}
          title="Expand chart"
          className="p-1.5 hover:bg-gray-100 rounded-lg text-gray-300 hover:text-gray-600 shrink-0 ml-2">
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>
      {children}
    </div>
  )
}

function Empty() {
  return (
    <div className="flex items-center justify-center h-48 text-gray-400 text-sm">
      No data — sync an environment first
    </div>
  )
}
