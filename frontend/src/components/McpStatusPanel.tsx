import React, { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  X,
  Plug,
  RefreshCw,
  ShieldAlert,
  ExternalLink,
  CheckCircle2,
  KeyRound,
  Play,
  Database,
} from 'lucide-react'
import { api } from '../api/client'
import { McpTool } from '../types'
import { useApp } from '../context/McpContext'
import { useToast } from '../context/ToastContext'

export const McpStatusPanel: React.FC = () => {
  const { status, panelOpen, setPanelOpen, refreshStatus } = useApp()
  const { notify } = useToast()

  const [tools, setTools] = useState<McpTool[]>([])
  const [toolsSource, setToolsSource] = useState<string>('documented_reference')
  const [busy, setBusy] = useState(false)
  const [oauthInfo, setOauthInfo] = useState<any>(null)
  const [testOutput, setTestOutput] = useState<any>(null)

  useEffect(() => {
    if (!panelOpen) return
    refreshStatus()
    api.getMcpTools().then((res) => {
      setTools(res.tools || [])
      setToolsSource(res.source)
    }).catch(() => {})
  }, [panelOpen, refreshStatus])

  const handleProbe = async () => {
    setBusy(true)
    try {
      const res = await api.probeMcp()
      setTestOutput(res)
      await refreshStatus()
      notify('MCP endpoint probed', res.probe?.message || 'Status refreshed.', 'info')
    } catch (err: any) {
      notify('Probe failed', err?.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleInitOAuth = async () => {
    setBusy(true)
    try {
      const res = await api.initMcpOAuth()
      setOauthInfo(res)
      notify('OAuth 2.1 + PKCE ready', 'Authorization URL generated with S256 challenge.', 'info')
    } catch (err: any) {
      notify('OAuth init error', err?.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleToggleDemo = async (enable: boolean) => {
    await api.toggleMcpDemo(enable)
    await refreshStatus()
    notify(enable ? 'Demo Mode enabled' : 'Demo Mode toggled off', 'MCP status updated.', 'info')
  }

  const handleTestTool = async (toolName: string) => {
    setBusy(true)
    try {
      const res = await api.invokeMcpTool(toolName, { query: 'biryani' }, false)
      setTestOutput(res)
      notify(`Invoked ${toolName}`, res.source || 'Completed', res.blocked ? 'warning' : 'info')
    } catch (err: any) {
      notify('Tool call failed', err?.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const badgeTone =
    status?.color === 'green'
      ? 'bg-savings-50 text-savings-700 border-savings-200'
      : status?.color === 'red'
      ? 'bg-red-50 text-red-700 border-red-200'
      : 'bg-swiggy-50 text-swiggy-700 border-swiggy-200'

  const dotTone =
    status?.color === 'green'
      ? 'bg-savings-500'
      : status?.color === 'red'
      ? 'bg-red-500'
      : 'bg-swiggy-500'

  return (
    <AnimatePresence>
      {panelOpen && (
        <div className="fixed inset-0 z-[75] flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPanelOpen(false)}
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="relative z-10 w-full max-w-lg bg-canvas h-full shadow-2xl border-l border-borderSoft flex flex-col"
          >
            <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-borderSoft">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-swiggy-50 text-swiggy-600 flex items-center justify-center">
                  <Plug className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-ink">Swiggy Food MCP Inspector</h2>
                  <p className="text-[11px] text-muted">Streamable HTTP · OAuth 2.1 with PKCE</p>
                </div>
              </div>
              <button
                onClick={() => setPanelOpen(false)}
                className="p-2 rounded-xl hover:bg-stone-100 text-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Status Card */}
              <div className="card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className={`pill border ${badgeTone}`}>
                    <span className={`h-2 w-2 rounded-full ${dotTone}`} />
                    {status?.label || 'Demo Mode'}
                  </span>
                  <span className="text-[11px] text-muted font-medium">
                    Source: {toolsSource === 'live_tools_list' ? 'Live tools/list' : 'Reference Spec'}
                  </span>
                </div>
                <p className="text-xs text-charcoal leading-relaxed">{status?.message}</p>

                <div className="grid grid-cols-2 gap-2 text-[11px] bg-stone-50 rounded-xl p-3 border border-borderSoft">
                  <div>
                    <p className="text-muted">Endpoint</p>
                    <p className="font-mono font-semibold text-ink truncate">{status?.endpoint}</p>
                  </div>
                  <div>
                    <p className="text-muted">Auth Flow</p>
                    <p className="font-semibold text-ink">OAuth 2.1 + PKCE (S256)</p>
                  </div>
                  <div>
                    <p className="text-muted">Transport</p>
                    <p className="font-semibold text-ink">Streamable HTTP</p>
                  </div>
                  <div>
                    <p className="text-muted">Backend Token</p>
                    <p className="font-semibold text-ink">{status?.has_token ? 'Configured' : 'Not configured'}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button onClick={handleProbe} disabled={busy} className="btn-secondary !py-2 !px-3 !text-xs">
                    <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
                    Probe Endpoint
                  </button>
                  <button onClick={handleInitOAuth} disabled={busy} className="btn-primary !py-2 !px-3 !text-xs">
                    <KeyRound className="h-3.5 w-3.5" />
                    Generate OAuth PKCE
                  </button>
                  <button
                    onClick={() => handleToggleDemo(!status?.force_demo)}
                    className="btn-secondary !py-2 !px-3 !text-xs"
                  >
                    <Database className="h-3.5 w-3.5" />
                    {status?.force_demo ? 'Exit Force Demo' : 'Force Demo Mode'}
                  </button>
                </div>
              </div>

              {/* OAuth PKCE Details */}
              {oauthInfo && (
                <div className="card p-4 space-y-2.5 border-swiggy-200 bg-swiggy-50/40">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-ink flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 text-savings-500" />
                      OAuth 2.1 PKCE Request Ready
                    </h3>
                    <span className="pill bg-white text-charcoal border border-borderSoft">S256</span>
                  </div>
                  <p className="text-[11px] text-muted leading-relaxed">{oauthInfo.note}</p>
                  <div className="text-[11px] font-mono bg-white rounded-xl p-2.5 border border-borderSoft break-all space-y-1">
                    <div><span className="text-muted">client_id:</span> {oauthInfo.client_id}</div>
                    <div><span className="text-muted">challenge:</span> {oauthInfo.code_challenge_preview}</div>
                    <div><span className="text-muted">redirect:</span> {oauthInfo.redirect_uri}</div>
                  </div>
                  <a
                    href={oauthInfo.authorization_url}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-primary w-full !py-2 !text-xs"
                  >
                    Open Swiggy OAuth Sign-In
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}

              {/* Safety Rule Notice */}
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Safety guardrail:</strong> Real order placement (`place_food_order`) is permanently blocked in this prototype. Mutating cart actions require explicit confirmation.
                </span>
              </div>

              {/* Tools Discovery List */}
              <div className="card p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-ink uppercase tracking-wider">
                    Food MCP Tools ({tools.length})
                  </h3>
                  <span className="text-[10px] text-muted">
                    {toolsSource === 'live_tools_list' ? 'Verified via tools/list' : 'Documented reference'}
                  </span>
                </div>
                <div className="space-y-2">
                  {tools.map((t) => (
                    <div
                      key={t.name}
                      className="rounded-xl border border-borderSoft bg-stone-50/60 p-2.5 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <code className="text-xs font-bold text-charcoal">{t.name}</code>
                          {t.mutating && (
                            <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                              confirm
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-muted mt-0.5 leading-snug">{t.description}</p>
                      </div>
                      <button
                        onClick={() => handleTestTool(t.name)}
                        disabled={busy}
                        className="p-1.5 rounded-lg border border-borderSoft bg-white hover:bg-swiggy-50 hover:text-swiggy-600 text-muted shrink-0"
                        title={`Test ${t.name}`}
                      >
                        <Play className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Output Inspector */}
              {testOutput && (
                <div className="card p-4 space-y-2">
                  <h3 className="text-xs font-bold text-ink">Last MCP Response</h3>
                  <pre className="text-[11px] font-mono bg-charcoal text-stone-100 rounded-xl p-3 overflow-x-auto max-h-48">
                    {JSON.stringify(testOutput, null, 2)}
                  </pre>
                </div>
              )}

              {/* Docs Links */}
              <div className="flex flex-wrap gap-3 text-xs pt-1 pb-4">
                <a
                  href="https://mcp.swiggy.com/builders/docs/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-swiggy-600 font-semibold hover:underline"
                >
                  Swiggy MCP Docs <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href="https://github.com/Swiggy/swiggy-mcp-server-manifest"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-swiggy-600 font-semibold hover:underline"
                >
                  GitHub Manifest <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  )
}
