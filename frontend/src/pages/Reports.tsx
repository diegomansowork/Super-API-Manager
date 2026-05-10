import { useState, useEffect } from 'react'
import { FileText, Download, RefreshCw, GitBranch, Globe, Layers } from 'lucide-react'
import { reportApi } from '../api/client'
import type { MultiGatewayTypeRow, SharedEndpointGroup, MultiVersionGroup } from '../types'
import clsx from 'clsx'

type TabId = 'multigw' | 'shared' | 'multiversion'
type SharedMode = 'ALL' | 'SAME_VERSION' | 'NON_PUBLISHED'

const STATUS_COLORS: Record<string, string> = {
  PUBLISHED:  'bg-green-100 text-green-700',
  CREATED:    'bg-blue-100 text-blue-700',
  DEPRECATED: 'bg-yellow-100 text-yellow-700',
  RETIRED:    'bg-red-100 text-red-700',
  BLOCKED:    'bg-gray-100 text-gray-600',
  PROTOTYPED: 'bg-violet-100 text-violet-700',
}

function statusBadge(s?: string) {
  if (!s) return null
  return (
    <span className={clsx('text-xs px-2 py-0.5 rounded-full font-medium', STATUS_COLORS[s] ?? 'bg-gray-100 text-gray-600')}>
      {s}
    </span>
  )
}

// ── PDF export ────────────────────────────────────────────────────────────────

async function exportPdf(
  title: string,
  subtitle: string,
  headers: string[],
  rows: (string | undefined | null)[][],
  orientation: 'portrait' | 'landscape' = 'landscape'
) {
  const { default: jsPDF } = await import('jspdf')
  const { default: autoTable } = await import('jspdf-autotable')

  const doc = new jsPDF({ orientation, unit: 'mm', format: 'a4' })

  doc.setFontSize(16)
  doc.setFont('helvetica', 'bold')
  doc.text(title, 14, 18)

  doc.setFontSize(9)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(120)
  doc.text(subtitle, 14, 25)
  doc.text(`Exported: ${new Date().toLocaleString()}`, 14, 30)
  doc.setTextColor(0)

  autoTable(doc, {
    head: [headers],
    body: rows.map(r => r.map(c => c ?? '')),
    startY: 36,
    headStyles: { fillColor: [37, 99, 235], fontSize: 9, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 14, right: 14 },
  })

  doc.save(title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.pdf')
}

// ── Report 1 ─────────────────────────────────────────────────────────────────

function Report1({ data, loading, onRefresh }: {
  data: MultiGatewayTypeRow[]
  loading: boolean
  onRefresh: () => void
}) {
  function handleExport() {
    exportPdf(
      'APIs in Multiple Gateways',
      `${data.length} API(s) deployed across more than one gateway`,
      ['API Name', 'Context', 'Version', 'Status', 'Gateways'],
      data.map(r => [r.name, r.context, r.version, r.status, r.gateways.join(', ')])
    )
  }

  return (
    <div>
      <ReportHeader
        icon={<GitBranch className="w-5 h-5 text-violet-600" />}
        title="APIs in Multiple Gateways"
        description="APIs deployed across more than one gateway (by gateway label/name)."
        count={data.length}
        loading={loading}
        onRefresh={onRefresh}
        onExport={data.length > 0 ? handleExport : undefined}
      />
      {data.length === 0 && !loading ? (
        <Empty text="No APIs are deployed in more than one gateway." />
      ) : (
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-gray-50 text-left">
              <Th>API Name</Th>
              <Th>Context</Th>
              <Th>Version</Th>
              <Th>Status</Th>
              <Th>Gateways</Th>
            </tr>
          </thead>
          <tbody>
            {data.map((row, i) => (
              <tr key={i} className="border-t border-gray-100 hover:bg-gray-50">
                <Td className="font-medium">{row.name}</Td>
                <Td className="font-mono text-xs text-gray-500">{row.context}</Td>
                <Td>{row.version}</Td>
                <Td>{statusBadge(row.status)}</Td>
                <Td>
                  <div className="flex flex-wrap gap-1">
                    {row.gateways.map((gw, j) => (
                      <span key={j} className="text-xs bg-violet-100 text-violet-700 px-2 py-0.5 rounded-full border border-violet-200">{gw}</span>
                    ))}
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

// ── Report 2 ─────────────────────────────────────────────────────────────────

function Report2({ data, loading, mode, onModeChange, onRefresh }: {
  data: SharedEndpointGroup[]
  loading: boolean
  mode: SharedMode
  onModeChange: (m: SharedMode) => void
  onRefresh: () => void
}) {
  const modeLabels: Record<SharedMode, string> = {
    ALL:           'All APIs',
    SAME_VERSION:  'Same version only',
    NON_PUBLISHED: 'Includes non-published',
  }

  function handleExport() {
    const rows: (string | undefined)[][] = []
    data.forEach(g => {
      g.apis.forEach((api, i) => {
        rows.push([
          i === 0 ? g.endpoint : '',
          api.name,
          api.context,
          api.version,
          api.status,
        ])
      })
      rows.push(['', '', '', '', '']) // spacer
    })
    exportPdf(
      'APIs with Shared Endpoints',
      `Filter: ${modeLabels[mode]} — ${data.length} endpoint group(s)`,
      ['Endpoint', 'API Name', 'Context', 'Version', 'Status'],
      rows
    )
  }

  return (
    <div>
      <ReportHeader
        icon={<Globe className="w-5 h-5 text-orange-500" />}
        title="APIs with the Same Endpoint"
        description="Multiple APIs pointing to the same backend production endpoint."
        count={data.length}
        loading={loading}
        onRefresh={onRefresh}
        onExport={data.length > 0 ? handleExport : undefined}
        controls={
          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-600 font-medium shrink-0">Filter:</label>
            <select
              value={mode}
              onChange={e => onModeChange(e.target.value as SharedMode)}
              className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              {(Object.entries(modeLabels) as [SharedMode, string][]).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </div>
        }
      />
      {data.length === 0 && !loading ? (
        <Empty text="No shared endpoints found with the selected filter." />
      ) : (
        <div className="space-y-4">
          {data.map((group, gi) => (
            <div key={gi} className="border border-orange-200 rounded-xl overflow-hidden">
              <div className="bg-orange-50 px-4 py-2 flex items-center justify-between">
                <code className="text-xs font-mono text-orange-800 break-all">{group.endpoint}</code>
                <span className="ml-3 shrink-0 text-xs bg-orange-200 text-orange-800 px-2 py-0.5 rounded-full font-semibold">
                  {group.apis.length} APIs
                </span>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 text-left">
                    <Th>API Name</Th>
                    <Th>Context</Th>
                    <Th>Version</Th>
                    <Th>Status</Th>
                  </tr>
                </thead>
                <tbody>
                  {group.apis.map((api, i) => (
                    <tr key={i} className="border-t border-gray-100 hover:bg-gray-50">
                      <Td className="font-medium">{api.name}</Td>
                      <Td className="font-mono text-xs text-gray-500">{api.context}</Td>
                      <Td>{api.version}</Td>
                      <Td>{statusBadge(api.status)}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Report 3 ─────────────────────────────────────────────────────────────────

function Report3({ data, loading, onRefresh }: {
  data: MultiVersionGroup[]
  loading: boolean
  onRefresh: () => void
}) {
  function handleExport() {
    const rows: (string | undefined)[][] = []
    data.forEach(g => {
      g.versions.forEach((v, i) => {
        rows.push([
          i === 0 ? g.apiName : '',
          v.name,
          v.context,
          v.version,
          v.status,
        ])
      })
      rows.push(['', '', '', '', ''])
    })
    exportPdf(
      'APIs with More Than 2 Versions',
      `${data.length} API(s) with 3+ active versions`,
      ['API Name (group)', 'API Name', 'Context', 'Version', 'Status'],
      rows
    )
  }

  return (
    <div>
      <ReportHeader
        icon={<Layers className="w-5 h-5 text-blue-600" />}
        title="APIs with More Than 2 Versions"
        description="API names that have 3 or more version entries in the active environment."
        count={data.length}
        loading={loading}
        onRefresh={onRefresh}
        onExport={data.length > 0 ? handleExport : undefined}
      />
      {data.length === 0 && !loading ? (
        <Empty text="No APIs with more than 2 versions found." />
      ) : (
        <div className="space-y-4">
          {data.map((group, gi) => (
            <div key={gi} className="border border-blue-200 rounded-xl overflow-hidden">
              <div className="bg-blue-50 px-4 py-2 flex items-center justify-between">
                <span className="font-semibold text-sm text-blue-900">{group.apiName}</span>
                <span className="text-xs bg-blue-200 text-blue-800 px-2 py-0.5 rounded-full font-semibold">
                  {group.versions.length} versions
                </span>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 text-left">
                    <Th>Context</Th>
                    <Th>Version</Th>
                    <Th>Status</Th>
                  </tr>
                </thead>
                <tbody>
                  {group.versions.map((v, i) => (
                    <tr key={i} className="border-t border-gray-100 hover:bg-gray-50">
                      <Td className="font-mono text-xs text-gray-500">{v.context}</Td>
                      <Td className="font-medium">{v.version}</Td>
                      <Td>{statusBadge(v.status)}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function Reports() {
  const [tab, setTab] = useState<TabId>('multigw')
  const [loading, setLoading] = useState(false)

  const [multiGwData, setMultiGwData] = useState<MultiGatewayTypeRow[]>([])
  const [sharedData, setSharedData] = useState<SharedEndpointGroup[]>([])
  const [sharedMode, setSharedMode] = useState<SharedMode>('ALL')
  const [multiVerData, setMultiVerData] = useState<MultiVersionGroup[]>([])

  useEffect(() => { load(tab) }, [tab])
  useEffect(() => {
    if (tab === 'shared') loadShared(sharedMode)
  }, [sharedMode])

  async function load(t: TabId) {
    setLoading(true)
    try {
      if (t === 'multigw')     setMultiGwData(await reportApi.multiGatewayType())
      if (t === 'shared')      setSharedData(await reportApi.sharedEndpoints(sharedMode))
      if (t === 'multiversion') setMultiVerData(await reportApi.multiVersion())
    } catch {/* ignore - no active env */} finally {
      setLoading(false)
    }
  }

  async function loadShared(mode: SharedMode) {
    setLoading(true)
    try { setSharedData(await reportApi.sharedEndpoints(mode)) }
    catch {} finally { setLoading(false) }
  }

  const tabs: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: 'multigw',      label: 'Multiple Gateways',   icon: <GitBranch className="w-4 h-4" /> },
    { id: 'shared',       label: 'Shared Endpoints',    icon: <Globe className="w-4 h-4" /> },
    { id: 'multiversion', label: 'Multiple Versions',   icon: <Layers className="w-4 h-4" /> },
  ]

  return (
    <div className="p-6 max-w-6xl">
      <div className="flex items-center gap-3 mb-6">
        <FileText className="w-6 h-6 text-gray-600" />
        <div>
          <h1 className="text-2xl font-bold">Reports</h1>
          <p className="text-gray-500 text-sm mt-0.5">Exportable API analysis reports for the active environment</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 bg-gray-100 rounded-xl p-1 w-fit">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={clsx(
              'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all',
              tab === t.id
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            )}>
            {t.icon}{t.label}
          </button>
        ))}
      </div>

      {/* Report content */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="p-6">
          {loading && (
            <div className="flex items-center justify-center py-16 text-gray-400 gap-2">
              <RefreshCw className="w-5 h-5 animate-spin" />
              <span className="text-sm">Loading report data…</span>
            </div>
          )}
          {!loading && tab === 'multigw' && (
            <Report1 data={multiGwData} loading={loading} onRefresh={() => load('multigw')} />
          )}
          {!loading && tab === 'shared' && (
            <Report2
              data={sharedData} loading={loading} mode={sharedMode}
              onModeChange={m => { setSharedMode(m) }}
              onRefresh={() => loadShared(sharedMode)}
            />
          )}
          {!loading && tab === 'multiversion' && (
            <Report3 data={multiVerData} loading={loading} onRefresh={() => load('multiversion')} />
          )}
        </div>
      </div>
    </div>
  )
}

// ── Shared sub-components ─────────────────────────────────────────────────────

function ReportHeader({ icon, title, description, count, loading, onRefresh, onExport, controls }: {
  icon: React.ReactNode
  title: string
  description: string
  count: number
  loading: boolean
  onRefresh: () => void
  onExport?: () => void
  controls?: React.ReactNode
}) {
  return (
    <div className="flex items-start justify-between gap-4 mb-5">
      <div className="flex items-start gap-3">
        <div className="mt-0.5">{icon}</div>
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-semibold text-gray-900">{title}</h2>
            <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{count} results</span>
          </div>
          <p className="text-xs text-gray-400 mt-0.5">{description}</p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {controls}
        <button onClick={onRefresh} disabled={loading}
          className="p-2 hover:bg-gray-100 rounded-lg text-gray-400 hover:text-gray-700" title="Refresh">
          <RefreshCw className={clsx('w-4 h-4', loading && 'animate-spin')} />
        </button>
        {onExport && (
          <button onClick={onExport}
            className="flex items-center gap-2 bg-blue-600 text-white px-3 py-1.5 rounded-lg hover:bg-blue-700 text-sm font-medium">
            <Download className="w-4 h-4" />
            Export PDF
          </button>
        )}
      </div>
    </div>
  )
}

function Th({ children }: { children?: React.ReactNode }) {
  return <th className="px-4 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">{children}</th>
}

function Td({ children, className }: { children?: React.ReactNode; className?: string }) {
  return <td className={clsx('px-4 py-2.5 text-gray-700', className)}>{children}</td>
}

function Empty({ text }: { text: string }) {
  return (
    <div className="flex items-center justify-center py-16 text-gray-400">
      <p className="text-sm">{text}</p>
    </div>
  )
}
