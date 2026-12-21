import React, { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { api } from '../api/client'
import { User } from '../types'

interface AuthContextValue {
  user: User | null
  demoUsers: User[]
  loading: boolean
  activeCampus: string
  setActiveCampus: (campus: string) => void
  loginAs: (payload: Partial<User> & { email: string }) => Promise<User>
  switchUser: (u: User) => void
  refreshUser: () => Promise<void>
  updateProfile: (payload: Partial<User>) => Promise<User>
  authModalOpen: boolean
  setAuthModalOpen: (open: boolean) => void
}

const STORAGE_KEY = 'swiggy_campus_user_id'

const AuthContext = createContext<AuthContextValue | null>(null)

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null)
  const [demoUsers, setDemoUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [activeCampus, setActiveCampus] = useState('Bennett University, Greater Noida')
  const [authModalOpen, setAuthModalOpen] = useState(false)

  useEffect(() => {
    let mounted = true
    async function init() {
      try {
        const users = await api.listDemoUsers()
        if (!mounted) return
        setDemoUsers(users)
        const savedId = Number(localStorage.getItem(STORAGE_KEY) || 0)
        if (savedId) {
          try {
            const existing = await api.getProfile(savedId)
            if (mounted) {
              setUser(existing)
              setActiveCampus(existing.college)
              setLoading(false)
              return
            }
          } catch {
            // fallback to first demo user
          }
        }
        if (users.length > 0 && mounted) {
          setUser(users[0])
          setActiveCampus(users[0].college)
          localStorage.setItem(STORAGE_KEY, String(users[0].id))
        }
      } catch (e) {
        console.error('Failed to initialize demo auth:', e)
      } finally {
        if (mounted) setLoading(false)
      }
    }
    init()
    return () => {
      mounted = false
    }
  }, [])

  const loginAs = useCallback(async (payload: Partial<User> & { email: string }) => {
    const logged = await api.demoLogin(payload)
    setUser(logged)
    setActiveCampus(logged.college)
    localStorage.setItem(STORAGE_KEY, String(logged.id))
    const users = await api.listDemoUsers()
    setDemoUsers(users)
    return logged
  }, [])

  const switchUser = useCallback((u: User) => {
    setUser(u)
    setActiveCampus(u.college)
    localStorage.setItem(STORAGE_KEY, String(u.id))
  }, [])

  const refreshUser = useCallback(async () => {
    if (!user) return
    const updated = await api.getProfile(user.id)
    setUser(updated)
  }, [user])

  const updateProfile = useCallback(
    async (payload: Partial<User>) => {
      if (!user) throw new Error('No user active')
      const updated = await api.updateProfile(user.id, payload)
      setUser(updated)
      setActiveCampus(updated.college)
      return updated
    },
    [user]
  )

  return (
    <AuthContext.Provider
      value={{
        user,
        demoUsers,
        loading,
        activeCampus,
        setActiveCampus,
        loginAs,
        switchUser,
        refreshUser,
        updateProfile,
        authModalOpen,
        setAuthModalOpen,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
