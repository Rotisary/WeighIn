// The two JWT tokens are the only things WeighIn keeps in localStorage
// (project-plan decision 16). Never log them.
const ACCESS_KEY = 'weighin.accessToken'
const REFRESH_KEY = 'weighin.refreshToken'

export interface TokenPair {
  access: string
  refresh: string
}

export function getAccessToken(): string | null {
  return localStorage.getItem(ACCESS_KEY)
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_KEY)
}

export function hasSession(): boolean {
  return getRefreshToken() !== null
}

export function setTokens(tokens: TokenPair): void {
  localStorage.setItem(ACCESS_KEY, tokens.access)
  localStorage.setItem(REFRESH_KEY, tokens.refresh)
}

export function setAccessToken(access: string): void {
  localStorage.setItem(ACCESS_KEY, access)
}

export function clearTokens(): void {
  localStorage.removeItem(ACCESS_KEY)
  localStorage.removeItem(REFRESH_KEY)
}
