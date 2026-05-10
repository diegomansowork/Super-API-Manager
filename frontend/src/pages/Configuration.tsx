import { useState, useEffect, useRef } from 'react'
import { Plus, Trash2, CheckCircle, RefreshCw, Eye, EyeOff, KeyRound, User, Wand2, ChevronDown, ChevronUp, CircleCheck, CircleX, ShieldCheck, Upload, X, Globe } from 'lucide-react'
import { environmentApi, syncApi, dcrApi, certificateApi, proxyApi } from '../api/client'
import type { AuthType, Environment, ProxySettings, SyncResult, TrustedCertificate } from '../types'
import clsx from 'clsx'

const DEFAULT_ENV: Environment = {
  name: '', host: '', port: 9443,
  clientId: '', clientSecret: '',
  authType: 'CLIENT_CREDENTIALS', adminUsername: '', adminPassword: '',
  apiVersion: 'v4', apimVersion: '4.2.0',
  sslVerificationDisabled: true, active: false
}

function apimVersionToApiVersion(apimVersion: string): string {
  if (apimVersion === '4.0.0') return 'v2'
  if (apimVersion === '4.1.0') return 'v3'
  return 'v4'
}

export default function Configuration() {
  const [environments, setEnvironments] = useState<Environment[]>([])
  const [apimVersions, setApimVersions] = useState<string[]>([])
  const [editing, setEditing] = useState<Environment | null>(null)
  const [isNew, setIsNew] = useState(false)
  const [syncing, setSyncing] = useState<number | null>(null)
  const [syncResult, setSyncResult] = useState<SyncResult | null>(null)
  const [showSecret, setShowSecret] = useState(false)
  const [showAdminPass, setShowAdminPass] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // DCR helper state
  const [dcrOpen, setDcrOpen] = useState(false)
  const [dcrUsername, setDcrUsername] = useState('')
  const [dcrPassword, setDcrPassword] = useState('')
  const [showDcrPass, setShowDcrPass] = useState(false)
  const [dcrLoading, setDcrLoading] = useState(false)
  const [dcrResult, setDcrResult] = useState<{ ok: boolean; msg: string } | null>(null)

  // Proxy settings state
  const [proxy, setProxy] = useState<ProxySettings>({ enabled: false })
  const [showProxyPass, setShowProxyPass] = useState(false)
  const [proxySaving, setProxySaving] = useState(false)
  const [proxyMsg, setProxyMsg] = useState<{ ok: boolean; text: string } | null>(null)

  // Certificate management state
  const [certs, setCerts] = useState<TrustedCertificate[]>([])
  const [certAlias, setCertAlias] = useState('')
  const [certPem, setCertPem] = useState('')
  const [certSaving, setCertSaving] = useState(false)
  const [certError, setCertError] = useState<string | null>(null)
  const [certSuccess, setCertSuccess] = useState<string | null>(null)
  const [certAddOpen, setCertAddOpen] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    load()
    loadCerts()
    loadProxy()
    environmentApi.apimVersions().then(setApimVersions).catch(() => {})
  }, [])

  async function load() {
    try {
      setEnvironments(await environmentApi.list())
    } catch {
      setError('Failed to load environments')
    }
  }

  async function loadProxy() {
    try { setProxy(await proxyApi.get()) } catch {}
  }

  async function saveProxy() {
    setProxySaving(true)
    setProxyMsg(null)
    try {
      await proxyApi.save(proxy)
      setProxyMsg({ ok: true, text: 'Proxy settings saved. Takes effect on next sync.' })
    } catch (e: any) {
      setProxyMsg({ ok: false, text: e?.response?.data?.error || 'Save failed' })
    } finally {
      setProxySaving(false)
    }
  }

  async function loadCerts() {
    try {
      setCerts(await certificateApi.list())
    } catch {}
  }

  async function addCert() {
    setCertError(null)
    setCertSuccess(null)
    if (!certAlias.trim()) { setCertError('Alias is required'); return }
    if (!certPem.trim()) { setCertError('PEM certificate content is required'); return }
    setCertSaving(true)
    try {
      await certificateApi.add({ alias: certAlias.trim(), pemContent: certPem.trim() })
      setCertAlias('')
      setCertPem('')
      setCertSuccess('Certificate added successfully')
      setCertAddOpen(false)
      await loadCerts()
    } catch (e: any) {
      setCertError(e?.response?.data?.error || e?.message || 'Failed to add certificate')
    } finally {
      setCertSaving(false)
    }
  }

  async function deleteCert(id: number, alias: string) {
    if (!confirm(`Remove certificate "${alias}"?`)) return
    try {
      await certificateApi.delete(id)
      await loadCerts()
    } catch {
      setCertError('Failed to delete certificate')
    }
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = ev => {
      setCertPem(ev.target?.result as string)
      if (!certAlias) setCertAlias(file.name.replace(/\.(pem|crt|cer)$/i, ''))
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  function startNew() {
    setEditing({ ...DEFAULT_ENV })
    setIsNew(true)
    setSyncResult(null)
    setError(null)
    setShowSecret(false)
    setShowAdminPass(false)
    resetDcr()
  }

  function startEdit(env: Environment) {
    setEditing({ ...env })
    setIsNew(false)
    setSyncResult(null)
    setError(null)
    setShowSecret(false)
    setShowAdminPass(false)
    resetDcr()
  }

  function resetDcr() {
    setDcrOpen(false)
    setDcrUsername('')
    setDcrPassword('')
    setShowDcrPass(false)
    setDcrResult(null)
  }

  async function runDcr() {
    if (!editing) return
    if (!editing.host || !editing.host.trim()) {
      setDcrResult({ ok: false, msg: 'Fill in Host before registering' })
      return
    }
    setDcrLoading(true)
    setDcrResult(null)
    try {
      const result = await dcrApi.register({
        host: editing.host,
        port: editing.port,
        adminUsername: dcrUsername,
        adminPassword: dcrPassword,
        sslVerificationDisabled: editing.sslVerificationDisabled,
      })
      setEditing({ ...editing, clientId: result.clientId, clientSecret: result.clientSecret })
      setDcrResult({ ok: true, msg: `Registered as "${result.clientName}" — credentials auto-filled below.` })
    } catch (e: any) {
      const msg = e?.response?.data?.error || e?.message || 'Registration failed'
      setDcrResult({ ok: false, msg })
    } finally {
      setDcrLoading(false)
    }
  }

  async function save() {
    if (!editing) return
    setSaving(true)
    setError(null)
    try {
      if (isNew) {
        await environmentApi.create(editing)
      } else {
        await environmentApi.update(editing.id!, editing)
      }
      setEditing(null)
      await load()
    } catch (e: any) {
      setError(e?.response?.data?.message || 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  async function activate(id: number) {
    try {
      await environmentApi.activate(id)
      await load()
    } catch {
      setError('Failed to activate environment')
    }
  }

  async function remove(id: number) {
    if (!confirm('Delete this environment and all its synced data?')) return
    try {
      await environmentApi.delete(id)
      if (editing?.id === id) setEditing(null)
      await load()
    } catch {
      setError('Failed to delete environment')
    }
  }

  async function sync(id: number) {
    setSyncing(id)
    setSyncResult(null)
    setError(null)
    try {
      const result = await syncApi.syncById(id)
      setSyncResult(result)
      await load()
    } catch (e: any) {
      setError(e?.response?.data?.message || 'Sync failed')
    } finally {
      setSyncing(null)
    }
  }

  function setAuthType(type: AuthType) {
    if (!editing) return
    setEditing({ ...editing, authType: type })
  }

  const isPasswordGrant = editing?.authType === 'PASSWORD_GRANT'

  return (
    <div className="p-6 max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Configuration</h1>
          <p className="text-gray-500 text-sm mt-1">Manage WSO2 APIM environments and synchronization</p>
        </div>
        <button onClick={startNew}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm font-medium">
          <Plus className="w-4 h-4" /> Add Environment
        </button>
      </div>

      {error && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      {syncResult && (() => {
        const failed = syncResult.total === 0 && syncResult.errors > 0
        const partial = syncResult.errors > 0 && syncResult.total > 0
        return (
          <div className={clsx('mb-4 px-4 py-3 rounded-lg text-sm border',
            failed ? 'bg-red-50 border-red-200 text-red-800'
              : partial ? 'bg-yellow-50 border-yellow-200 text-yellow-800'
              : 'bg-green-50 border-green-200 text-green-800')}>
            <strong>{failed ? 'Sync failed' : partial ? 'Sync complete with errors' : 'Sync complete'}</strong>
            {' — '}{syncResult.message}
          </div>
        )
      })()}

      {/* Environment list */}
      <div className="space-y-3 mb-6">
        {environments.length === 0 && (
          <div className="text-center py-12 bg-white rounded-xl border border-dashed border-gray-300">
            <p className="text-gray-400 text-sm">No environments configured. Add one to get started.</p>
          </div>
        )}
        {environments.map(env => (
          <div key={env.id}
            className={clsx('bg-white rounded-xl border p-4 flex items-center gap-4',
              env.active ? 'border-blue-300 ring-1 ring-blue-200' : 'border-gray-200')}>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold">{env.name}</span>
                {env.active && (
                  <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">Active</span>
                )}
                <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">APIM {env.apimVersion}</span>
                <AuthBadge authType={env.authType} adminUsername={env.adminUsername} />
              </div>
              <div className="text-sm text-gray-500 mt-1">
                {env.host}:{env.port} · Publisher API {env.apiVersion}
                {env.lastSyncAt && (
                  <span className="ml-2 text-gray-400">
                    · Last sync: {new Date(env.lastSyncAt).toLocaleString()}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {!env.active && (
                <button onClick={() => activate(env.id!)}
                  className="text-xs text-blue-600 hover:text-blue-800 border border-blue-300 hover:border-blue-500 rounded px-2 py-1">
                  Set Active
                </button>
              )}
              <button onClick={() => startEdit(env)}
                className="text-xs text-gray-600 hover:text-gray-900 border border-gray-300 rounded px-2 py-1">
                Edit
              </button>
              <button onClick={() => sync(env.id!)}
                disabled={syncing === env.id}
                className="flex items-center gap-1 text-xs text-white bg-green-600 hover:bg-green-700 disabled:opacity-60 rounded px-2 py-1">
                <RefreshCw className={clsx('w-3 h-3', syncing === env.id && 'animate-spin')} />
                {syncing === env.id ? 'Syncing…' : 'Sync'}
              </button>
              <button onClick={() => remove(env.id!)}
                className="text-red-400 hover:text-red-600 p-1">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* ── Outbound Proxy ── */}
      <div className="mt-8">
        <div className="flex items-center gap-2 mb-4">
          <Globe className="w-5 h-5 text-indigo-600" />
          <div>
            <h2 className="text-lg font-semibold">Outbound Proxy</h2>
            <p className="text-gray-500 text-xs mt-0.5">Required when the app cannot reach APIM directly (corporate network, firewall)</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <label className="flex items-center gap-3 mb-5 cursor-pointer">
            <div
              onClick={() => setProxy(p => ({ ...p, enabled: !p.enabled }))}
              className={clsx(
                'relative w-10 h-6 rounded-full transition-colors',
                proxy.enabled ? 'bg-indigo-600' : 'bg-gray-300'
              )}>
              <span className={clsx(
                'absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform',
                proxy.enabled ? 'translate-x-5' : 'translate-x-1'
              )} />
            </div>
            <span className="text-sm font-medium text-gray-700">
              {proxy.enabled ? 'Proxy enabled' : 'Proxy disabled'}
            </span>
          </label>

          {proxy.enabled && (
            <>
              <div className="grid grid-cols-3 gap-4 mb-4">
                <div className="col-span-2">
                  <Field label="Proxy Host *">
                    <input className={input} value={proxy.host ?? ''}
                      onChange={e => setProxy(p => ({ ...p, host: e.target.value }))}
                      placeholder="proxy.example.com" />
                  </Field>
                </div>
                <Field label="Port">
                  <input className={input} type="number" value={proxy.port ?? 8080}
                    onChange={e => setProxy(p => ({ ...p, port: Number(e.target.value) }))} />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-4 mb-4">
                <Field label="Username (optional)">
                  <input className={input} value={proxy.username ?? ''}
                    onChange={e => setProxy(p => ({ ...p, username: e.target.value }))}
                    placeholder="proxy-user" autoComplete="off" />
                </Field>
                <Field label="Password (optional)">
                  <PasswordField
                    value={proxy.password ?? ''}
                    show={showProxyPass}
                    onToggle={() => setShowProxyPass(s => !s)}
                    onChange={v => setProxy(p => ({ ...p, password: v }))}
                    placeholder="proxy password"
                  />
                </Field>
              </div>
              <Field label="No-proxy hosts (optional)">
                <input className={input} value={proxy.noProxy ?? ''}
                  onChange={e => setProxy(p => ({ ...p, noProxy: e.target.value }))}
                  placeholder="localhost|127.*|internal.example.com" />
                <p className="text-xs text-gray-400 mt-1">Pipe-separated patterns to bypass proxy (regex supported)</p>
              </Field>
            </>
          )}

          <div className="flex items-center gap-3 mt-4">
            <button onClick={saveProxy} disabled={proxySaving}
              className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 disabled:opacity-60 text-sm font-medium">
              <CheckCircle className="w-4 h-4" />
              {proxySaving ? 'Saving…' : 'Save Proxy Settings'}
            </button>
            {proxyMsg && (
              <div className={clsx('flex items-center gap-1.5 text-sm',
                proxyMsg.ok ? 'text-green-700' : 'text-red-600')}>
                {proxyMsg.ok
                  ? <CircleCheck className="w-4 h-4 shrink-0" />
                  : <CircleX className="w-4 h-4 shrink-0" />}
                {proxyMsg.text}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Trusted Certificates ── */}
      <div className="mt-8">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-teal-600" />
            <div>
              <h2 className="text-lg font-semibold">Trusted Certificates</h2>
              <p className="text-gray-500 text-xs mt-0.5">Add CA certificates for environments with custom/private PKI</p>
            </div>
          </div>
          <button
            onClick={() => { setCertAddOpen(o => !o); setCertError(null); setCertSuccess(null) }}
            className="flex items-center gap-2 bg-teal-600 text-white px-3 py-1.5 rounded-lg hover:bg-teal-700 text-sm font-medium">
            {certAddOpen ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {certAddOpen ? 'Cancel' : 'Add Certificate'}
          </button>
        </div>

        {certError && (
          <div className="mb-3 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{certError}</div>
        )}
        {certSuccess && (
          <div className="mb-3 bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg text-sm flex items-center gap-2">
            <CircleCheck className="w-4 h-4 shrink-0" />{certSuccess}
          </div>
        )}

        {certAddOpen && (
          <div className="bg-white rounded-xl border border-teal-200 p-5 mb-4">
            <div className="grid grid-cols-2 gap-4 mb-4">
              <Field label="Alias *">
                <input className={input} value={certAlias}
                  onChange={e => setCertAlias(e.target.value)}
                  placeholder="my-ca-cert" />
              </Field>
              <Field label="">
                <div className="mt-6">
                  <input ref={fileInputRef} type="file" accept=".pem,.crt,.cer" className="hidden"
                    onChange={handleFileUpload} />
                  <button type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-2 text-sm text-teal-700 border border-teal-300 rounded-lg px-3 py-2 hover:bg-teal-50">
                    <Upload className="w-4 h-4" /> Upload .pem / .crt file
                  </button>
                </div>
              </Field>
            </div>
            <Field label="PEM Certificate *">
              <textarea
                className={clsx(input, 'font-mono text-xs h-36 resize-y')}
                value={certPem}
                onChange={e => setCertPem(e.target.value)}
                placeholder={'-----BEGIN CERTIFICATE-----\n...\n-----END CERTIFICATE-----'}
              />
            </Field>
            <div className="flex gap-2 mt-3">
              <button onClick={addCert} disabled={certSaving}
                className="flex items-center gap-2 bg-teal-600 text-white px-4 py-2 rounded-lg hover:bg-teal-700 disabled:opacity-60 text-sm font-medium">
                <CheckCircle className="w-4 h-4" />
                {certSaving ? 'Adding…' : 'Add Certificate'}
              </button>
            </div>
          </div>
        )}

        {certs.length === 0 ? (
          <div className="text-center py-10 bg-white rounded-xl border border-dashed border-gray-300">
            <ShieldCheck className="w-8 h-8 text-gray-300 mx-auto mb-2" />
            <p className="text-gray-400 text-sm">No custom certificates. The JVM default CA bundle is used.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {certs.map(cert => (
              <div key={cert.id} className="bg-white rounded-xl border border-gray-200 px-4 py-3 flex items-center gap-4">
                <ShieldCheck className="w-5 h-5 text-teal-500 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">{cert.alias}</span>
                    {cert.expiresAt && (() => {
                      const expired = new Date(cert.expiresAt) < new Date()
                      return (
                        <span className={clsx('text-xs px-2 py-0.5 rounded-full',
                          expired ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700')}>
                          {expired ? 'Expired' : 'Valid'} · {cert.expiresAt}
                        </span>
                      )
                    })()}
                  </div>
                  {cert.subject && (
                    <div className="text-xs text-gray-400 mt-0.5 truncate" title={cert.subject}>
                      Subject: {cert.subject}
                    </div>
                  )}
                  {cert.issuer && cert.issuer !== cert.subject && (
                    <div className="text-xs text-gray-400 truncate" title={cert.issuer}>
                      Issuer: {cert.issuer}
                    </div>
                  )}
                </div>
                <button onClick={() => deleteCert(cert.id, cert.alias)}
                  className="text-red-400 hover:text-red-600 p-1 shrink-0">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Editor form */}
      {editing && (
        <div className="bg-white rounded-xl border border-blue-300 p-6">
          <h2 className="font-semibold text-lg mb-5">{isNew ? 'New Environment' : 'Edit Environment'}</h2>

          {/* ── Connection ── */}
          <SectionLabel>Connection</SectionLabel>
          <div className="grid grid-cols-2 gap-4 mb-6">
            <Field label="Name *">
              <input className={input} value={editing.name}
                onChange={e => setEditing({ ...editing, name: e.target.value })} placeholder="Production" />
            </Field>
            <Field label="APIM Version">
              <select className={input} value={editing.apimVersion}
                onChange={e => {
                  const v = e.target.value
                  setEditing({ ...editing, apimVersion: v, apiVersion: apimVersionToApiVersion(v) })
                }}>
                {apimVersions.map(v => <option key={v} value={v}>{v}</option>)}
              </select>
            </Field>
            <Field label="Host *">
              <input className={input} value={editing.host}
                onChange={e => setEditing({ ...editing, host: e.target.value })} placeholder="apim.example.com" />
            </Field>
            <Field label="Port">
              <input className={input} type="number" value={editing.port}
                onChange={e => setEditing({ ...editing, port: Number(e.target.value) })} />
            </Field>
            <Field label="Publisher API Version">
              <input className={clsx(input, 'bg-gray-50 text-gray-500 cursor-default')} value={editing.apiVersion} readOnly />
            </Field>
            <Field label="">
              <label className="flex items-center gap-2 mt-6 cursor-pointer">
                <input type="checkbox" checked={editing.sslVerificationDisabled}
                  onChange={e => setEditing({ ...editing, sslVerificationDisabled: e.target.checked })}
                  className="rounded accent-blue-600" />
                <span className="text-sm text-gray-700">Disable SSL verification (self-signed certs)</span>
              </label>
            </Field>
          </div>

          {/* ── Authentication ── */}
          <SectionLabel>Authentication</SectionLabel>

          {/* Auth type toggle */}
          <div className="flex gap-3 mb-4">
            <AuthTypeOption
              id="auth-cc"
              selected={editing.authType === 'CLIENT_CREDENTIALS'}
              onClick={() => setAuthType('CLIENT_CREDENTIALS')}
              icon={<KeyRound className="w-4 h-4" />}
              title="Client Credentials"
              description="OAuth2 service account (grant_type=client_credentials)"
            />
            <AuthTypeOption
              id="auth-pw"
              selected={editing.authType === 'PASSWORD_GRANT'}
              onClick={() => setAuthType('PASSWORD_GRANT')}
              icon={<User className="w-4 h-4" />}
              title="Password Grant"
              description="Admin user account (grant_type=password)"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Field label="Client ID *">
              <input className={input} value={editing.clientId}
                onChange={e => setEditing({ ...editing, clientId: e.target.value })}
                placeholder="OAuth2 application client ID" />
            </Field>
            <Field label="Client Secret *">
              <PasswordField
                value={editing.clientSecret}
                show={showSecret}
                onToggle={() => setShowSecret(s => !s)}
                onChange={v => setEditing({ ...editing, clientSecret: v })}
                placeholder="OAuth2 application client secret"
              />
            </Field>

            {isPasswordGrant && (
              <>
                <Field label="Admin Username *">
                  <input className={input} value={editing.adminUsername ?? ''}
                    onChange={e => setEditing({ ...editing, adminUsername: e.target.value })}
                    placeholder="admin" autoComplete="off" />
                </Field>
                <Field label="Admin Password *">
                  <PasswordField
                    value={editing.adminPassword ?? ''}
                    show={showAdminPass}
                    onToggle={() => setShowAdminPass(s => !s)}
                    onChange={v => setEditing({ ...editing, adminPassword: v })}
                    placeholder="Admin password"
                  />
                </Field>
              </>
            )}
          </div>

          {/* ── DCR Helper ── */}
          <div className="mt-6 border border-dashed border-gray-300 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => { setDcrOpen(o => !o); setDcrResult(null) }}
              className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 hover:bg-gray-100 transition-colors text-left">
              <div className="flex items-center gap-2">
                <Wand2 className="w-4 h-4 text-violet-500" />
                <span className="text-sm font-medium text-gray-700">Dynamic Client Registration (DCR) Helper</span>
                <span className="text-xs text-gray-400">— obtain credentials automatically</span>
              </div>
              {dcrOpen ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
            </button>

            {dcrOpen && (
              <div className="px-4 py-4 bg-white border-t border-dashed border-gray-200">
                <p className="text-xs text-gray-500 mb-3">
                  Calls <code className="bg-gray-100 px-1 rounded">/client-registration/v0.17/register</code> with your
                  admin credentials. On success, <strong>Client ID</strong> and <strong>Client Secret</strong> above are filled automatically.
                  Admin credentials are used only for this request and <strong>never stored</strong>.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Admin Username">
                    <input
                      className={input}
                      value={dcrUsername}
                      onChange={e => setDcrUsername(e.target.value)}
                      placeholder="admin"
                      autoComplete="off"
                    />
                  </Field>
                  <Field label="Admin Password">
                    <PasswordField
                      value={dcrPassword}
                      show={showDcrPass}
                      onToggle={() => setShowDcrPass(s => !s)}
                      onChange={setDcrPassword}
                      placeholder="Admin password"
                    />
                  </Field>
                </div>
                <div className="flex items-center gap-3 mt-3">
                  <button
                    type="button"
                    onClick={runDcr}
                    disabled={dcrLoading || !dcrUsername || !dcrPassword}
                    className="flex items-center gap-2 bg-violet-600 text-white px-4 py-2 rounded-lg hover:bg-violet-700 disabled:opacity-50 text-sm font-medium">
                    <Wand2 className={clsx('w-4 h-4', dcrLoading && 'animate-pulse')} />
                    {dcrLoading ? 'Registering…' : 'Register Client'}
                  </button>
                  {dcrResult && (
                    <div className={clsx('flex items-start gap-1.5 text-sm', dcrResult.ok ? 'text-green-700' : 'text-red-600')}>
                      {dcrResult.ok
                        ? <CircleCheck className="w-4 h-4 shrink-0 mt-0.5" />
                        : <CircleX className="w-4 h-4 shrink-0 mt-0.5" />
                      }
                      <span>{dcrResult.msg}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex gap-2 mt-4">
            <button onClick={save} disabled={saving}
              className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-60 text-sm font-medium">
              <CheckCircle className="w-4 h-4" />
              {saving ? 'Saving…' : 'Save'}
            </button>
            <button onClick={() => { setEditing(null); setError(null) }}
              className="px-4 py-2 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50">
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Sub-components ────────────────────────────────────────────────────────────

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{children}</span>
      <div className="flex-1 border-t border-gray-100" />
    </div>
  )
}

function AuthTypeOption({ id, selected, onClick, icon, title, description }: {
  id: string; selected: boolean; onClick: () => void
  icon: React.ReactNode; title: string; description: string
}) {
  return (
    <button id={id} type="button" onClick={onClick}
      className={clsx(
        'flex-1 flex items-start gap-3 p-3 rounded-lg border text-left transition-all',
        selected
          ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-300'
          : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
      )}>
      <div className={clsx('mt-0.5 shrink-0', selected ? 'text-blue-600' : 'text-gray-400')}>
        {icon}
      </div>
      <div>
        <div className={clsx('text-sm font-medium', selected ? 'text-blue-700' : 'text-gray-700')}>{title}</div>
        <div className="text-xs text-gray-400 mt-0.5">{description}</div>
      </div>
      <div className={clsx(
        'ml-auto mt-0.5 w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center',
        selected ? 'border-blue-500 bg-blue-500' : 'border-gray-300'
      )}>
        {selected && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
      </div>
    </button>
  )
}

function AuthBadge({ authType, adminUsername }: { authType?: string; adminUsername?: string }) {
  if (authType === 'PASSWORD_GRANT') {
    return (
      <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full flex items-center gap-1">
        <User className="w-3 h-3" />
        {adminUsername ? adminUsername : 'Password Grant'}
      </span>
    )
  }
  return (
    <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full flex items-center gap-1">
      <KeyRound className="w-3 h-3" />
      Client Credentials
    </span>
  )
}

function PasswordField({ value, show, onToggle, onChange, placeholder }: {
  value: string; show: boolean; onToggle: () => void
  onChange: (v: string) => void; placeholder?: string
}) {
  return (
    <div className="relative">
      <input className={clsx(input, 'pr-9')}
        type={show ? 'text' : 'password'}
        value={value}
        placeholder={placeholder}
        onChange={e => onChange(e.target.value)}
        autoComplete="new-password" />
      <button type="button" onClick={onToggle}
        className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
        {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      {label && <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>}
      {children}
    </div>
  )
}

const input = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent'
