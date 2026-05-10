import { useState, useEffect, useCallback, useRef } from 'react'
import { Search, ChevronUp, ChevronDown, ChevronsUpDown, ChevronLeft, ChevronRight, ExternalLink, X } from 'lucide-react'
import { apiInfoApi } from '../api/client'
import type { Page, ApiInfo } from '../types'
import clsx from 'clsx'

const LIFECYCLE_STYLE: Record<string, string> = {
  PUBLISHED:  'bg-green-100 text-green-700',
  CREATED:    'bg-blue-100 text-blue-700',
  DEPRECATED: 'bg-yellow-100 text-yellow-700',
  RETIRED:    'bg-red-100 text-red-700',
  BLOCKED:    'bg-gray-200 text-gray-600',
  PROTOTYPED: 'bg-purple-100 text-purple-700',
}

const PAGE_SIZES = [25, 50, 100]

type SortField = 'name' | 'version' | 'lifeCycleStatus' | 'throttlingPolicy' | 'productionEndpoint' | 'syncedAt'

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return debounced
}

export default function Apis() {
  const [data, setData] = useState<Page<ApiInfo> | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [lifecycleFilter, setLifecycleFilter] = useState('')
  const [gatewayFilter, setGatewayFilter] = useState('')
  const [sortBy, setSortBy] = useState<SortField>('name')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(25)

  const [availableGateways, setAvailableGateways] = useState<string[]>([])
  const [availableStatuses, setAvailableStatuses] = useState<string[]>([])
  const [expandedRow, setExpandedRow] = useState<number | null>(null)

  const debouncedSearch = useDebounce(search, 300)
  const isFirstRender = useRef(true)

  // Reset to page 0 whenever filters/sort change
  useEffect(() => {
    if (isFirstRender.current) { isFirstRender.current = false; return }
    setPage(0)
  }, [debouncedSearch, lifecycleFilter, gatewayFilter, sortBy, sortDir, pageSize])

  useEffect(() => {
    load()
  }, [debouncedSearch, lifecycleFilter, gatewayFilter, sortBy, sortDir, page, pageSize])

  useEffect(() => {
    apiInfoApi.filterGateways().then(setAvailableGateways).catch(() => {})
    apiInfoApi.filterStatuses().then(setAvailableStatuses).catch(() => {})
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await apiInfoApi.list({
        page,
        size: pageSize,
        search: debouncedSearch || undefined,
        lifecycleStatus: lifecycleFilter || undefined,
        gateway: gatewayFilter || undefined,
        sortBy,
        sortDir,
      })
      setData(result)
    } catch (e: any) {
      setError(e?.response?.data?.error || 'Failed to load APIs')
    } finally {
      setLoading(false)
    }
  }, [debouncedSearch, lifecycleFilter, gatewayFilter, sortBy, sortDir, page, pageSize])

  function handleSort(field: SortField) {
    if (sortBy === field) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    } else {
      setSortBy(field)
      setSortDir('asc')
    }
  }

  function clearFilters() {
    setSearch('')
    setLifecycleFilter('')
    setGatewayFilter('')
  }

  const hasFilters = search || lifecycleFilter || gatewayFilter
  const total = data?.totalElements ?? 0

  return (
    <div className="p-6 flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-2xl font-bold">APIs</h1>
          <p className="text-gray-500 text-sm mt-1">
            {loading ? 'Loading…' : `${total.toLocaleString()} API${total !== 1 ? 's' : ''} found`}
          </p>
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        {/* Search */}
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
          <input
            className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Search name, version, endpoint, status…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          {search && (
            <button onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Lifecycle filter */}
        <select
          value={lifecycleFilter}
          onChange={e => setLifecycleFilter(e.target.value)}
          className="text-sm border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
          <option value="">All statuses</option>
          {availableStatuses.map(s => <option key={s} value={s}>{s}</option>)}
        </select>

        {/* Gateway filter */}
        <select
          value={gatewayFilter}
          onChange={e => setGatewayFilter(e.target.value)}
          className="text-sm border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
          <option value="">All gateways</option>
          {availableGateways.map(g => <option key={g} value={g}>{g}</option>)}
        </select>

        {/* Page size */}
        <div className="flex items-center gap-2 ml-auto">
          <span className="text-sm text-gray-500">Per page:</span>
          <div className="flex rounded-lg border border-gray-300 overflow-hidden">
            {PAGE_SIZES.map(s => (
              <button key={s} onClick={() => setPageSize(s)}
                className={clsx('px-3 py-1.5 text-sm transition-colors',
                  pageSize === s ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50')}>
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Clear filters */}
        {hasFilters && (
          <button onClick={clearFilters}
            className="flex items-center gap-1 text-sm text-red-500 hover:text-red-700 border border-red-200 rounded-lg px-3 py-2">
            <X className="w-3.5 h-3.5" />Clear
          </button>
        )}
      </div>

      {error && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden flex-1 flex flex-col">
        <div className="overflow-auto flex-1">
          <table className="w-full text-sm min-w-[900px]">
            <thead className="sticky top-0 z-10">
              <tr className="bg-gray-50 border-b border-gray-200 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                <SortableHeader field="name" current={sortBy} dir={sortDir} onSort={handleSort} className="pl-4 w-56">
                  Name / Context
                </SortableHeader>
                <SortableHeader field="version" current={sortBy} dir={sortDir} onSort={handleSort} className="w-24">
                  Version
                </SortableHeader>
                <SortableHeader field="lifeCycleStatus" current={sortBy} dir={sortDir} onSort={handleSort} className="w-32">
                  Status
                </SortableHeader>
                <SortableHeader field="throttlingPolicy" current={sortBy} dir={sortDir} onSort={handleSort} className="w-36">
                  Throttling
                </SortableHeader>
                <th className="px-3 py-3 w-40">Gateways</th>
                <SortableHeader field="productionEndpoint" current={sortBy} dir={sortDir} onSort={handleSort} className="pr-4">
                  Production Endpoint
                </SortableHeader>
              </tr>
            </thead>
            <tbody>
              {loading && !data && (
                <tr><td colSpan={6} className="px-4 py-16 text-center text-gray-400">Loading…</td></tr>
              )}
              {!loading && data?.content.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-16 text-center text-gray-400">
                  No APIs match the current filters.
                </td></tr>
              )}
              {data?.content.map(api => (
                <>
                  <tr
                    key={api.id}
                    onClick={() => setExpandedRow(expandedRow === api.id ? null : api.id)}
                    className={clsx(
                      'border-b border-gray-100 cursor-pointer transition-colors',
                      expandedRow === api.id ? 'bg-blue-50' : 'hover:bg-gray-50',
                      loading && 'opacity-60'
                    )}>
                    {/* Name + context */}
                    <td className="px-4 py-3 w-56">
                      <div className="font-medium text-gray-900 truncate max-w-[200px]" title={api.name}>
                        {api.name}
                      </div>
                      {api.context && (
                        <div className="text-xs text-gray-400 font-mono truncate max-w-[200px]" title={api.context}>
                          {api.context}
                        </div>
                      )}
                    </td>
                    {/* Version */}
                    <td className="px-3 py-3 text-gray-600 font-mono">{api.version}</td>
                    {/* Status */}
                    <td className="px-3 py-3">
                      {api.lifeCycleStatus ? (
                        <span className={clsx('text-xs px-2 py-0.5 rounded-full font-medium whitespace-nowrap',
                          LIFECYCLE_STYLE[api.lifeCycleStatus] ?? 'bg-gray-100 text-gray-600')}>
                          {api.lifeCycleStatus}
                        </span>
                      ) : '—'}
                    </td>
                    {/* Throttling */}
                    <td className="px-3 py-3 text-gray-600 text-xs truncate max-w-[130px]" title={api.throttlingPolicy ?? ''}>
                      {api.throttlingPolicy ?? '—'}
                    </td>
                    {/* Gateways */}
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-1">
                        {api.deployments?.length > 0
                          ? api.deployments.map(d => (
                              <span key={d.id}
                                className="text-xs bg-indigo-50 text-indigo-700 border border-indigo-200 px-1.5 py-0.5 rounded whitespace-nowrap">
                                {d.gatewayName}
                              </span>
                            ))
                          : <span className="text-xs text-gray-400">Not deployed</span>
                        }
                      </div>
                    </td>
                    {/* Endpoint */}
                    <td className="px-3 py-3 pr-4 max-w-0">
                      {api.productionEndpoint ? (
                        <div className="flex items-center gap-1 group">
                          <span className="text-xs font-mono text-gray-600 truncate" title={api.productionEndpoint}>
                            {api.productionEndpoint}
                          </span>
                          <a href={api.productionEndpoint} target="_blank" rel="noreferrer"
                            onClick={e => e.stopPropagation()}
                            className="shrink-0 text-gray-300 group-hover:text-blue-500 transition-colors">
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      ) : (
                        <span className="text-gray-400 text-xs">—</span>
                      )}
                    </td>
                  </tr>

                  {/* Expanded row */}
                  {expandedRow === api.id && (
                    <tr key={`${api.id}-expanded`} className="bg-blue-50 border-b border-blue-100">
                      <td colSpan={6} className="px-4 py-3">
                        <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
                          <Detail label="APIM ID" value={api.apimId} mono />
                          <Detail label="Context" value={api.context} mono />
                          <Detail label="Production Endpoint" value={api.productionEndpoint} mono />
                          <Detail label="Throttling Policy" value={api.throttlingPolicy} />
                          <Detail label="Last Synced"
                            value={api.syncedAt ? new Date(api.syncedAt).toLocaleString() : undefined} />
                          <div>
                            <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Gateways</span>
                            <div className="flex flex-wrap gap-1 mt-1">
                              {api.deployments?.length > 0
                                ? api.deployments.map(d => (
                                    <span key={d.id} className="text-xs bg-white border border-indigo-200 text-indigo-700 px-2 py-0.5 rounded">
                                      {d.gatewayName}{d.gatewayType ? ` (${d.gatewayType})` : ''}
                                    </span>
                                  ))
                                : <span className="text-xs text-gray-400">Not deployed to any gateway</span>
                              }
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {data && data.totalPages > 0 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 bg-gray-50 shrink-0">
            <span className="text-sm text-gray-500">
              {total === 0 ? '0 results' : (
                <>
                  Showing {page * pageSize + 1}–{Math.min((page + 1) * pageSize, total)} of {total.toLocaleString()}
                </>
              )}
            </span>
            <div className="flex items-center gap-1">
              <PageBtn onClick={() => setPage(0)} disabled={page === 0} label="«" />
              <PageBtn onClick={() => setPage(p => p - 1)} disabled={page === 0} label="‹" />
              {pageWindow(page, data.totalPages).map((p, i) =>
                p === '…'
                  ? <span key={`ellipsis-${i}`} className="px-2 text-gray-400">…</span>
                  : <button key={p} onClick={() => setPage(p as number)}
                      className={clsx('w-8 h-8 text-sm rounded',
                        p === page ? 'bg-blue-600 text-white font-medium' : 'text-gray-600 hover:bg-gray-100')}>
                      {(p as number) + 1}
                    </button>
              )}
              <PageBtn onClick={() => setPage(p => p + 1)} disabled={page >= data.totalPages - 1} label="›" />
              <PageBtn onClick={() => setPage(data.totalPages - 1)} disabled={page >= data.totalPages - 1} label="»" />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ── Sub-components ────────────────────────────────────────────────────────────

function SortableHeader({ field, current, dir, onSort, children, className }: {
  field: SortField; current: SortField; dir: 'asc' | 'desc'
  onSort: (f: SortField) => void; children: React.ReactNode; className?: string
}) {
  const active = field === current
  return (
    <th className={clsx('px-3 py-3 select-none', className)}>
      <button onClick={() => onSort(field)}
        className="flex items-center gap-1 hover:text-gray-800 transition-colors group">
        {children}
        <span className={clsx('transition-colors', active ? 'text-blue-500' : 'text-gray-300 group-hover:text-gray-400')}>
          {active
            ? dir === 'asc' ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />
            : <ChevronsUpDown className="w-3.5 h-3.5" />
          }
        </span>
      </button>
    </th>
  )
}

function PageBtn({ onClick, disabled, label }: { onClick: () => void; disabled: boolean; label: string }) {
  return (
    <button onClick={onClick} disabled={disabled}
      className="w-8 h-8 text-sm rounded text-gray-600 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-default">
      {label}
    </button>
  )
}

function Detail({ label, value, mono }: { label: string; value?: string | null; mono?: boolean }) {
  return (
    <div>
      <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">{label}</span>
      <p className={clsx('mt-0.5 break-all', mono ? 'text-xs font-mono text-gray-700' : 'text-sm text-gray-700')}>
        {value || <span className="text-gray-400">—</span>}
      </p>
    </div>
  )
}

function pageWindow(current: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i)
  const pages: (number | '…')[] = []
  const add = (n: number) => { if (!pages.includes(n)) pages.push(n) }
  add(0)
  if (current > 2) pages.push('…')
  for (let i = Math.max(1, current - 1); i <= Math.min(total - 2, current + 1); i++) add(i)
  if (current < total - 3) pages.push('…')
  add(total - 1)
  return pages
}
