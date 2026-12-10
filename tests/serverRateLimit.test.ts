import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { checkRateLimit } from '@/lib/serverRateLimit'

const { rpc, createClient } = vi.hoisted(() => ({
  rpc: vi.fn(),
  createClient: vi.fn(),
}))

vi.mock('@supabase/supabase-js', () => ({ createClient }))

describe('checkRateLimit', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    rpc.mockReset()
    createClient.mockReset()
    createClient.mockReturnValue({ rpc })
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://project.supabase.test')
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service-role-key')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('consumes a per-user, per-action bucket with the service-role client', async () => {
    rpc.mockResolvedValue({ data: true, error: null })
    await expect(checkRateLimit('user-1', 'call-notify', 5, 60)).resolves.toBe('allowed')
    expect(createClient).toHaveBeenCalledWith(
      'https://project.supabase.test',
      'service-role-key',
      expect.objectContaining({ auth: { autoRefreshToken: false, persistSession: false } })
    )
    expect(rpc).toHaveBeenCalledWith('consume_api_rate_limit', {
      p_bucket_key: 'call-notify:user-1',
      p_max_requests: 5,
      p_window_seconds: 60,
    })
  })

  it('reports limited when the bucket is full', async () => {
    rpc.mockResolvedValue({ data: false, error: null })
    await expect(checkRateLimit('user-1', 'push-send', 30, 60)).resolves.toBe('limited')
  })

  it('fails closed when the database call errors', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'function does not exist' } })
    await expect(checkRateLimit('user-1', 'call', 10, 60)).resolves.toBe('unavailable')
  })

  it('fails closed when the database returns something unexpected', async () => {
    rpc.mockResolvedValue({ data: 'yes', error: null })
    await expect(checkRateLimit('user-1', 'call', 10, 60)).resolves.toBe('unavailable')
  })

  it('fails closed without calling Supabase when server credentials are missing', async () => {
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '')
    await expect(checkRateLimit('user-1', 'call', 10, 60)).resolves.toBe('unavailable')
    expect(createClient).not.toHaveBeenCalled()
  })
})
