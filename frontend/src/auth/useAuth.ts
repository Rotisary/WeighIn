import { createContext, useContext } from 'react'

import type { User } from '@/api/auth'

export type SignOutReason = 'expired'

export interface AuthContextValue {
  /** The signed-in user, from the ["auth", "me"] query. */
  user: User | undefined
  isLoadingUser: boolean
  userError: Error | null
  reloadUser: () => void
  signIn: (email: string, password: string) => Promise<User>
  signOut: (reason?: SignOutReason) => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (value === null) {
    throw new Error('useAuth must be used inside <AuthProvider>')
  }
  return value
}

export const CURRENT_USER_KEY = ['auth', 'me'] as const
