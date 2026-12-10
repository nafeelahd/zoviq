import { describe, expect, it } from 'vitest'
import { isSameOriginRequest, isValidPushEndpoint, readJsonBody } from '@/lib/security'

const url = 'https://zoviq.test/api/push/subscribe'

describe('isSameOriginRequest', () => {
  it('accepts a request whose Origin matches the app', () => {
    expect(isSameOriginRequest(new Request(url, { headers: { origin: 'https://zoviq.test' } }))).toBe(true)
  })

  it('rejects a request from another origin', () => {
    expect(isSameOriginRequest(new Request(url, { headers: { origin: 'https://evil.test' } }))).toBe(false)
  })

  it('rejects a lookalike origin on a different port or scheme', () => {
    expect(isSameOriginRequest(new Request(url, { headers: { origin: 'https://zoviq.test:8443' } }))).toBe(false)
    expect(isSameOriginRequest(new Request(url, { headers: { origin: 'http://zoviq.test' } }))).toBe(false)
  })

  it('prefers Origin over Referer when both are sent', () => {
    const request = new Request(url, {
      headers: { origin: 'https://evil.test', referer: 'https://zoviq.test/feed' },
    })
    expect(isSameOriginRequest(request)).toBe(false)
  })

  it('falls back to the Referer when there is no Origin', () => {
    expect(isSameOriginRequest(new Request(url, { headers: { referer: 'https://zoviq.test/settings' } }))).toBe(true)
    expect(isSameOriginRequest(new Request(url, { headers: { referer: 'https://evil.test/zoviq.test' } }))).toBe(false)
  })

  it('rejects a request with neither header', () => {
    expect(isSameOriginRequest(new Request(url))).toBe(false)
  })
})

describe('readJsonBody', () => {
  const post = (body: string, headers: Record<string, string> = {}) =>
    new Request(url, { method: 'POST', body, headers })

  it('parses a JSON body within the size limit', async () => {
    await expect(readJsonBody<{ a: number }>(post('{"a":1}'), 100)).resolves.toEqual({ a: 1 })
  })

  it('rejects a body larger than the limit', async () => {
    await expect(readJsonBody(post(JSON.stringify({ text: 'x'.repeat(200) })), 100)).resolves.toBeNull()
  })

  it('counts bytes, not characters, against the limit', async () => {
    const body = JSON.stringify({ text: '🎙️'.repeat(20) })
    expect(body.length).toBeLessThan(100)
    await expect(readJsonBody(post(body), 100)).resolves.toBeNull()
  })

  it('rejects early when Content-Length is over the limit', async () => {
    await expect(readJsonBody(post('{}', { 'content-length': '5000' }), 100)).resolves.toBeNull()
  })

  it('returns null for invalid JSON', async () => {
    await expect(readJsonBody(post('{not json'), 100)).resolves.toBeNull()
  })
})

describe('isValidPushEndpoint', () => {
  it.each([
    'https://fcm.googleapis.com/fcm/send/abc',
    'https://web.push.apple.com/QGt',
    'https://updates.push.services.mozilla.com/wpush/v2/abc',
    'https://wns2-par02p.notify.windows.com/w/?token=abc',
  ])('accepts the browser push service %s', endpoint => {
    expect(isValidPushEndpoint(endpoint)).toBe(true)
  })

  it.each([
    ['plain http', 'http://fcm.googleapis.com/fcm/send/abc'],
    ['an untrusted host', 'https://example.com/push'],
    ['a lookalike host', 'https://fcm.googleapis.com.evil.test/push'],
    ['a suffix trick', 'https://evilnotify.windows.com/push'],
    ['embedded credentials', 'https://user:pass@fcm.googleapis.com/fcm/send/abc'],
    ['a custom port', 'https://fcm.googleapis.com:8443/fcm/send/abc'],
    ['an internal address', 'https://169.254.169.254/latest/meta-data'],
    ['a value that is not a URL', 'not a url'],
  ])('rejects %s', (_label, endpoint) => {
    expect(isValidPushEndpoint(endpoint)).toBe(false)
  })
})
