import { useState, useEffect, useCallback } from 'react'
import { RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react'
import { logApi, environmentApi } from '../api/client'
import type { SyncLog, Page, Environment } from '../types'
import clsx from 'clsx'

const LEVEL_STYLE: Record<string, string> = {
  INFO:  'bg-blue-100 text-blue-700',
  WARN:  'bg-yellow-100 text-yellow-700',
  ERROR: 'bg-red-100 text-red-700',
}

export default function Logs() {
  const [page, setPage] = useState<Page<SyncLog> | null>(null)
  const [currentPage, setCurrentPage] = useState(0)
  const [environments, setEnvironments] = useState<Environment[]>([])
  const [envFilter, setEnvFilter] = useState<number | undefined>()
  const [loading, setLoading] = useState(false)
  const [expanded, setExpanded] = useState<number | null>(null)

  useEffect(() => {
    environmentApi.list().then(setEnvironments).catch(() => {})
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await logApi.list(currentPage, 50, envFilter)
      setPage(data)
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [currentPage, envFilter])

  useEffect(() => { load() }, [load])

  function fmt(iso: string) {
    return new Date(iso).toLocaleString()
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Communication Logs</h1>
          <p className="text-gray-500 text-sm mt-1">All HTTP requests made to WSO2 APIM</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={envFilter ?? ''}
            onChange={e => { setEnvFilter(e.target.value ? Number(e.target.value) : undefined); setCurrentPage(0) }}>
            <option value="">All environments</option>
            {environments.map(env => <option key={env.id} value={env.id}>{env.name}</option>)}
          </select>
          <button onClick={load} disabled={loading}
            className="flex items-center gap-2 border border-gray-300 rounded-lg px-3 py-2 text-sm hover:bg-gray-50 disabled:opacity-60">
            <RefreshCw className={clsx('w-4 h-4', loading && 'animate-spin')} />
            Refresh
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
              <th className="px-4 py-3 w-40">Timestamp</th>
              <th className="px-4 py-3 w-16">Level</th>
              <th className="px-4 py-3 w-16">Method</th>
              <th className="px-4 py-3 w-14">Status</th>
              <th className="px-4 py-3">Message / URL</th>
              <th className="px-4 py-3 w-20">Duration</th>
            </tr>
          </thead>
          <tbody>
            {page?.content.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-gray-400">No logs found</td>
              </tr>
            )}
            {page?.content.map(log => (
              <>
                <tr key={log.id}
                  onClick={() => setExpanded(expanded === log.id ? null : log.id)}
                  className="border-b border-gray-100 hover:bg-gray-50 cursor-pointer transition-colors">
                  <td className="px-4 py-2 text-gray-500 whitespace-nowrap">{fmt(log.timestamp)}</td>
                  <td className="px-4 py-2">
                    <span className={clsx('text-xs px-2 py-0.5 rounded-full font-medium', LEVEL_STYLE[log.level] ?? 'bg-gray-100 text-gray-600')}>
                      {log.level}
                    </span>
                  </td>
                  <td className="px-4 py-2 font-mono text-xs text-gray-600">{log.httpMethod ?? '—'}</td>
                  <td className="px-4 py-2">
                    {log.statusCode ? (
                      <span className={clsx('text-xs font-mono font-semibold',
                        log.statusCode < 300 ? 'text-green-600' : log.statusCode < 500 ? 'text-yellow-600' : 'text-red-600')}>
                        {log.statusCode}
                      </span>
                    ) : '—'}
                  </td>
                  <td className="px-4 py-2 max-w-0">
                    <div className="truncate">{log.message}</div>
                    {log.url && <div className="truncate text-xs text-gray-400 font-mono">{log.url}</div>}
                  </td>
                  <td className="px-4 py-2 text-gray-400 whitespace-nowrap">
                    {log.durationMs != null ? `${log.durationMs}ms` : '—'}
                  </td>
                </tr>
                {expanded === log.id && log.responseBody && (
                  <tr key={`${log.id}-body`} className="bg-gray-50">
                    <td colSpan={6} className="px-4 py-3">
                      <pre className="text-xs text-gray-700 bg-gray-100 rounded p-3 overflow-auto max-h-48 whitespace-pre-wrap font-mono">
                        {log.responseBody}
                      </pre>
                    </td>
                  </tr>
                )}
              </>
            ))}
          </tbody>
        </table>

        {/* Pagination */}
        {page && page.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 text-sm">
            <span className="text-gray-500">
              Page {page.number + 1} of {page.totalPages} · {page.totalElements} total
            </span>
            <div className="flex gap-2">
              <button onClick={() => setCurrentPage(p => p - 1)} disabled={page.number === 0}
                className="p-1 rounded hover:bg-gray-100 disabled:opacity-40">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button onClick={() => setCurrentPage(p => p + 1)} disabled={page.number >= page.totalPages - 1}
                className="p-1 rounded hover:bg-gray-100 disabled:opacity-40">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
