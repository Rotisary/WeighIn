import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, type ReactNode } from 'react'
import { useNavigate } from 'react-router'

import { getCurrentUser, login } from '@/api/auth'
import { setSessionExpiredHandler } from '@/api/client'

import { clearTokens, hasSession, setTokens } from './tokens'
import { AuthContext, CURRENT_USER_KEY, type AuthContextValue, type SignOutReason } from './useAuth'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const currentUser = useQuery({
    queryKey: CURRENT_USER_KEY,
    queryFn: getCurrentUser,
    enabled: hasSession(),
    staleTime: 5 * 60 * 1000,
  })

  const signOut = useCallback(
    (reason?: SignOutReason) => {
      clearTokens()
      queryClient.clear()
      navigate(reason ? `/login?reason=${reason}` : '/login', { replace: true })
    },
    [navigate, queryClient],
  )

  const signIn = useCallback(
    async (email: string, password: string) => {
      setTokens(await login(email, password))
      return queryClient.fetchQuery({ queryKey: CURRENT_USER_KEY, queryFn: getCurrentUser })
    },
    [queryClient],
  )

  useEffect(() => {
    setSessionExpiredHandler(() => signOut('expired'))
    return () => setSessionExpiredHandler(null)
  }, [signOut])

  const { refetch } = currentUser
  const value = useMemo<AuthContextValue>(
    () => ({
      user: currentUser.data,
      isLoadingUser: hasSession() && currentUser.isPending,
      userError: currentUser.error,
      reloadUser: () => void refetch(),
      signIn,
      signOut,
    }),
    [currentUser.data, currentUser.isPending, currentUser.error, refetch, signIn, signOut],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
