'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import AuthShell from '@/components/auth/AuthShell'
import AuthNotice from '@/components/auth/AuthNotice'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    // The email callback lands here with a message or an error to show.
    const params = new URLSearchParams(window.location.search)
    const linkError = params.get('error')
    const linkMessage = params.get('message')
    if (linkError) setError(linkError)
    if (linkMessage) setNotice(linkMessage)
  }, [])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true); setError('')
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15000)
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
        signal: controller.signal,
      })
      const result = await response.json() as { error?: string }
      if (!response.ok) {
        setError(result.error || 'Could not sign in. Please try again.')
        setLoading(false)
        return
      }
      window.location.replace('/feed')
    } catch (error) {
      console.error('Could not sign in:', error)
      setError(error instanceof Error && error.name === 'AbortError'
        ? 'Sign-in timed out. Check your connection and try again.'
        : 'Could not reach the sign-in service. Check your connection and try again.')
      setLoading(false)
    } finally {
      clearTimeout(timeout)
    }
  }

  return (
    <AuthShell>
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="auth-mark w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center shadow-lg" style={{ background: 'linear-gradient(135deg, #6366F1, #EC4899)' }}>
            <svg width="32" height="32" viewBox="0 0 100 100" fill="none">
              <polygon points="22,20 78,20 78,38 44,62 78,62 78,80 22,80 22,62 56,38 22,38" fill="white"/>
            </svg>
          </div>
          <h1 className="auth-title text-4xl font-extrabold mb-1" style={{ background: 'linear-gradient(135deg, #6366F1, #EC4899)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Zoviq</h1>
          <p className="auth-sub text-sm" style={{ color: '#6B7280' }}>Welcome back! Sign in to continue</p>
        </div>

        <div className="auth-card rounded-3xl p-8">
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1.5" style={{ color: '#374151' }}>Email</label>
              <input type="email" required value={email} onChange={e => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-4 py-3 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent transition"
                style={{ borderColor: '#E5E7EB', background: '#FAFAFA' }} />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-sm font-medium" style={{ color: '#374151' }}>Password</label>
                <Link href="/auth/forgot-password" className="text-xs font-medium hover:underline" style={{ color: '#6366F1' }}>Forgot password?</Link>
              </div>
              <input type="password" required value={password} onChange={e => setPassword(e.target.value)}
                placeholder="Your password"
                className="w-full px-4 py-3 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent transition"
                style={{ borderColor: '#E5E7EB', background: '#FAFAFA' }} />
            </div>

            {notice && !error && <AuthNotice type="success">{notice}</AuthNotice>}
            {error && <AuthNotice>{error}</AuthNotice>}

            <button type="submit" disabled={loading}
              className="w-full text-white font-semibold py-3.5 rounded-xl text-sm transition disabled:opacity-50 shadow-md hover:shadow-lg"
              style={{ background: 'linear-gradient(135deg, #6366F1, #EC4899)' }}>
              {loading ? <><span className="spinner mr-2" aria-hidden="true" />Signing in</> : 'Sign in'}
            </button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm" style={{ color: '#6B7280' }}>
              Don&apos;t have an account?{' '}
              <Link href="/auth/signup" className="font-semibold hover:underline" style={{ color: '#6366F1' }}>Create one</Link>
            </p>
          </div>
        </div>

        <p className="text-center text-xs mt-6" style={{ color: '#9CA3AF' }}>Your world. Your moment.</p>
      </div>
    </AuthShell>
  )
}