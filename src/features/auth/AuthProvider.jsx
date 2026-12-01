import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api, setUnauthorizedHandler, tokenStore } from '@/lib/api-client'
import { can as canDo } from '@/lib/permissions'

const AuthContext = createContext(null)
const USER_KEY = 'tvi.auth.user'

export function AuthProvider({ children }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem(USER_KEY)
    return raw && tokenStore.get() ? JSON.parse(raw) : null
  })

  const clearSession = useCallback(() => {
    tokenStore.clear()
    localStorage.removeItem(USER_KEY)
    setUser(null)
    queryClient.clear()
  }, [queryClient])

  useEffect(() => {
    setUnauthorizedHandler(clearSession)
  }, [clearSession])

  const login = useCallback(async (email, password) => {
    const { token, user: signedIn } = await api.post('/auth/login', { email, password })
    tokenStore.set(token)
    localStorage.setItem(USER_KEY, JSON.stringify(signedIn))
    queryClient.clear()
    setUser(signedIn)
    return signedIn
  }, [queryClient])

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout')
    } finally {
      clearSession()
    }
  }, [clearSession])

  const value = useMemo(
    () => ({ user, login, logout, can: (permission) => canDo(user, permission) }),
    [user, login, logout],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

/** Render children only when the signed-in user has the permission. */
export function Can({ permission, children, fallback = null }) {
  const { can } = useAuth()
  return can(permission) ? children : fallback
}
