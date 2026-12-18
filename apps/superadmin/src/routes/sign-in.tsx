import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react'
import saganaLogo from '@sagana/ui/assets/sagana-logo.png'
import { useAuthContext } from '@sagana/shared/hooks/use-auth-context'
import { SessionPersistenceError } from '@sagana/shared/lib/session-persistence'
import { createLogger } from '@sagana/shared/lib/logger'
import { stripEmoji } from '@sagana/shared/lib/utils'

const logger = createLogger('SuperadminSignIn')

export function SignInPage() {
  const navigate = useNavigate()
  const { signIn, isLoaded, isSignedIn, role } = useAuthContext()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [keepSignedIn, setKeepSignedIn] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  if (!isLoaded) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  if (isLoaded && isSignedIn && role === 'superadmin') {
    return <Navigate to="/superadmin" replace />
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    if (!email.trim() || !password) {
      const msg = 'Please enter your credentials'
      setErrorMessage(msg)
      toast.error(msg)
      return
    }

    setIsSubmitting(true)
    setErrorMessage(null)

    try {
      await signIn(email.trim(), password, keepSignedIn)
      toast.success('Signed in successfully.')
      navigate('/superadmin', { replace: true })
    } catch (err: unknown) {
      logger.warn('Sign-in failed:', err)
      if (err instanceof SessionPersistenceError) {
        setErrorMessage(err.message)
        toast.error(err.message)
        return
      }
      const rawMessage = (err as Error)?.message || ''
      const msg = /suspended|banned/i.test(rawMessage)
        ? 'Your account has been suspended. Contact your administrator.'
        : /too many/i.test(rawMessage)
          ? 'Too many failed attempts, you may try again later'
          : 'Incorrect credentials, try again'
      setErrorMessage(msg)
      toast.error(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  const hasError = Boolean(errorMessage)

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col lg:grid lg:grid-cols-2">
      <div
        className="relative shrink-0 lg:shrink lg:block"
        style={{ background: 'linear-gradient(to bottom, #C9E752, #518251)' }}
      >
        <div className="p-6 sm:p-8 lg:p-16">
          <img
            src={saganaLogo}
            alt="SAGANA"
            className="w-36 sm:w-60 h-auto brightness-0 invert"
          />
        </div>
      </div>

      <div className="bg-page flex-1 flex items-center justify-center p-5 sm:p-6 overflow-y-auto">
        <div className="w-full max-w-105 rounded-[28px] bg-[#FDFCF7] p-8 sm:p-10 shadow-[0_12px_32px_rgba(65,65,65,0.08)]">
          <h1 className="text-foreground font-bold text-2xl sm:text-[28px] leading-tight tracking-tight">
            Superadmin Sign In
          </h1>
          <p className="text-text-email text-sm mt-2 leading-relaxed">
            Sign in to the SAGANA Superadmin Console.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
            <div>
              <label htmlFor="superadmin-email" className="sr-only">
                Email address
              </label>
              <input
                id="superadmin-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(stripEmoji(e.target.value))
                  if (hasError) setErrorMessage(null)
                }}
                placeholder="Email address"
                autoComplete="email"
                disabled={isSubmitting}
                aria-invalid={hasError}
                className={`w-full h-13 rounded-2xl bg-[#FDFCF7] px-4.5 text-sm outline-none transition-all disabled:opacity-50 ${
                  hasError
                    ? 'border-2 border-red-500 text-red-600'
                    : 'border border-border text-foreground focus:border-primary focus:ring-1 focus:ring-primary/20'
                }`}
              />
            </div>

            <div className="relative">
              <label htmlFor="superadmin-password" className="sr-only">
                Password
              </label>
              <input
                id="superadmin-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(stripEmoji(e.target.value))
                  if (hasError) setErrorMessage(null)
                }}
                placeholder="Password"
                autoComplete="current-password"
                disabled={isSubmitting}
                aria-invalid={hasError}
                className={`w-full h-13 rounded-2xl bg-[#FDFCF7] px-4.5 pr-12 text-sm outline-none transition-all disabled:opacity-50 ${
                  hasError
                    ? 'border-2 border-red-500 text-red-600'
                    : 'border border-border text-foreground focus:border-primary focus:ring-1 focus:ring-primary/20'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-0 top-0 flex h-13 w-12 items-center justify-center text-text-secondary hover:text-foreground cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
              </button>
            </div>

            {errorMessage && (
              <div role="alert" className="flex items-center gap-1.5 text-sm font-semibold text-red-600">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <label className="flex items-center gap-2.5 cursor-pointer select-none pt-1">
              <input
                type="checkbox"
                checked={keepSignedIn}
                onChange={(e) => setKeepSignedIn(e.target.checked)}
                className="h-5 w-5 rounded border border-border accent-primary cursor-pointer"
              />
              <span className="text-text-email text-xs sm:text-sm">Keep me signed in</span>
            </label>

            <button
              type="submit"
              disabled={isSubmitting || !isLoaded}
              className="w-full h-12 rounded-full bg-primary hover:bg-[#627920] text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                'Sign in'
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
