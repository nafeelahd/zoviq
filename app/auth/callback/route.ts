import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { friendlyAuthError, parseEmailLinkType, safeNextPath } from '@/lib/authRedirect'

/**
 * Every auth email lands here: sign-up confirmation and password reset.
 *
 * Two link styles are handled:
 * - `?code=...` (PKCE, the default `{{ .ConfirmationURL }}` template). This
 *   only works in the browser the email was requested from, because the code
 *   verifier lives in that browser's cookies.
 * - `?token_hash=...&type=...` (custom template). This works on any device,
 *   e.g. sign up on a laptop and open the email on a phone.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const tokenHash = searchParams.get('token_hash')
  const type = parseEmailLinkType(searchParams.get('type'))
  const isRecovery = type === 'recovery' || searchParams.get('next') === '/auth/reset-password'
  const next = safeNextPath(searchParams.get('next'), isRecovery ? '/auth/reset-password' : '/feed')

  const fail = (message: string | null) => {
    const target = new URL(isRecovery ? '/auth/forgot-password' : '/auth/login', origin)
    target.searchParams.set('error', friendlyAuthError(message || 'Could not confirm your email. Please try again.'))
    return NextResponse.redirect(target)
  }

  // Supabase puts errors such as an expired link straight on the redirect.
  const linkError = searchParams.get('error_description') || searchParams.get('error')
  if (linkError) return fail(linkError)

  const supabase = createClient()

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
    if (error) return fail(error.message)
    return NextResponse.redirect(new URL(next, origin))
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (error) {
      // For sign-ups the address is already confirmed by the time Supabase
      // redirects here, so a missing code verifier (link opened in another
      // browser) only means there's no session yet: send them to sign in.
      if (!isRecovery && /code verifier|code_verifier/i.test(error.message)) {
        const target = new URL('/auth/login', origin)
        target.searchParams.set('message', 'Your email is confirmed. Please sign in.')
        return NextResponse.redirect(target)
      }
      return fail(error.message)
    }
    return NextResponse.redirect(new URL(next, origin))
  }

  return fail(null)
}
