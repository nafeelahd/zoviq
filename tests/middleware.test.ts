import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { middleware } from '@/middleware'

type CookieToSet = { name: string; value: string; options?: Record<string, unknown> }
type CookieMethods = { setAll: (cookies: CookieToSet[]) => void }

const { getUser, createServerClient } = vi.hoisted(() => ({
  getUser: vi.fn(),
  createServerClient: vi.fn(),
}))

vi.mock('@supabase/ssr', () => ({ createServerClient }))

const request = (path: string) => new NextRequest(new URL(path, 'https://zoviq.test'))
const isRedirectToLogin = (response: Response) =>
  response.status === 307 && new URL(response.headers.get('location')!).pathname === '/auth/login'

describe('middleware', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    getUser.mockReset()
    createServerClient.mockReset()
    createServerClient.mockImplementation(() => ({ auth: { getUser } }))
  })

  it('lets the login API through without checking the session', async () => {
    const response = await middleware(request('/api/auth/login'))
    expect(response.status).toBe(200)
    expect(createServerClient).not.toHaveBeenCalled()
  })

  it.each(['/', '/auth/login', '/auth/signup', '/api/call', '/feedback', '/profiles-public'])(
    'does not check the session on the public path %s',
    async path => {
      const response = await middleware(request(path))
      expect(response.status).toBe(200)
      expect(createServerClient).not.toHaveBeenCalled()
    }
  )

  it.each(['/feed', '/messages', '/profile/someone', '/settings/change-password'])(
    'redirects a signed-out visitor from %s to the login page',
    async path => {
      getUser.mockResolvedValue({ data: { user: null }, error: null })
      const response = await middleware(request(`${path}?next=1`))
      expect(isRedirectToLogin(response)).toBe(true)
      expect(new URL(response.headers.get('location')!).search).toBe('')
    }
  )

  it('lets a signed-in user through to a protected page', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null })
    const response = await middleware(request('/feed'))
    expect(response.status).toBe(200)
    expect(response.headers.get('location')).toBeNull()
  })

  it('does not log the user out when Supabase returns a verification error', async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: new Error('Auth service unavailable') })
    const response = await middleware(request('/feed'))
    expect(isRedirectToLogin(response)).toBe(false)
    expect(response.status).toBe(200)
  })

  it('does not log the user out when the session check throws', async () => {
    getUser.mockRejectedValue(new Error('network down'))
    const response = await middleware(request('/groups'))
    expect(isRedirectToLogin(response)).toBe(false)
    expect(response.status).toBe(200)
  })

  it('keeps refreshed session cookies on the response', async () => {
    createServerClient.mockImplementation((_url: string, _key: string, options: { cookies: CookieMethods }) => ({
      auth: {
        getUser: async () => {
          options.cookies.setAll([{ name: 'sb-session', value: 'refreshed', options: { path: '/' } }])
          return { data: { user: { id: 'user-1' } }, error: null }
        },
      },
    }))
    const response = await middleware(request('/feed'))
    expect(response.headers.get('set-cookie')).toContain('sb-session=refreshed')
  })

  it('carries cookies cleared by Supabase onto the login redirect', async () => {
    createServerClient.mockImplementation((_url: string, _key: string, options: { cookies: CookieMethods }) => ({
      auth: {
        getUser: async () => {
          options.cookies.setAll([{ name: 'sb-session', value: '', options: { path: '/', maxAge: 0 } }])
          return { data: { user: null }, error: null }
        },
      },
    }))
    const response = await middleware(request('/feed'))
    expect(isRedirectToLogin(response)).toBe(true)
    expect(response.headers.get('set-cookie')).toContain('sb-session=')
  })
})
