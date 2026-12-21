import React, { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { api } from '../api/client'
import { McpStatus } from '../types'

interface McpContextValue {
  status: McpStatus | null
  panelOpen: boolean
  setPanelOpen: (open: boolean) => void
  refreshStatus: () => Promise<void>
  activeDropId: number | null
  openDropDrawer: (dropId: number) => void
  closeDropDrawer: () => void
  globalSearch: string
  setGlobalSearch: (q: string) => void
  dataVersion: number
  bumpDataVersion: () => void
}

const McpContext = createContext<McpContextValue | null>(null)

export const McpProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [status, setStatus] = useState<McpStatus | null>(null)
  const [panelOpen, setPanelOpen] = useState(false)
  const [activeDropId, setActiveDropId] = useState<number | null>(null)
  const [globalSearch, setGlobalSearch] = useState('')
  const [dataVersion, setDataVersion] = useState(0)

  const refreshStatus = useCallback(async () => {
    try {
      const s = await api.getMcpStatus()
      setStatus(s)
    } catch {
      setStatus({
        status: 'disconnected',
        label: 'Disconnected',
        color: 'red',
        endpoint: 'https://mcp.swiggy.com/food',
        docs_url: 'https://mcp.swiggy.com/builders/docs/',
        github_manifest: 'https://github.com/Swiggy/swiggy-mcp-server-manifest',
        transport: 'Streamable HTTP',
        auth_protocol: 'OAuth 2.1 + PKCE',
        has_token: false,
        force_demo: false,
        session_initialized: false,
        tools_count: 8,
        tools_source: 'documented_reference',
        message: 'Backend MCP endpoint currently unreachable.',
        oauth_metadata_discovered: false,
      })
    }
  }, [])

  useEffect(() => {
    refreshStatus()
  }, [refreshStatus])

  const openDropDrawer = useCallback((dropId: number) => {
    setActiveDropId(dropId)
  }, [])

  const closeDropDrawer = useCallback(() => {
    setActiveDropId(null)
  }, [])

  const bumpDataVersion = useCallback(() => {
    setDataVersion((v) => v + 1)
  }, [])

  return (
    <McpContext.Provider
      value={{
        status,
        panelOpen,
        setPanelOpen,
        refreshStatus,
        activeDropId,
        openDropDrawer,
        closeDropDrawer,
        globalSearch,
        setGlobalSearch,
        dataVersion,
        bumpDataVersion,
      }}
    >
      {children}
    </McpContext.Provider>
  )
}

export function useApp() {
  const ctx = useContext(McpContext)
  if (!ctx) throw new Error('useApp must be used within McpProvider')
  return ctx
}
