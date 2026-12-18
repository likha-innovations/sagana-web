import { useEffect, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { AlertCircle, Eye, EyeOff, KeyRound, Loader2, LogOut } from 'lucide-react'
import { useAuthContext } from '@sagana/shared/hooks/use-auth-context'
import { PasswordChecklist } from '@/components/auth/password-checklist'
import { isPasswordValid } from '@sagana/shared/lib/password-reset'
import { createLogger } from '@sagana/shared/lib/logger'
import { stripEmoji } from '@sagana/shared/lib/utils'

const logger = createLogger('ChangePasswordModal')

const ERROR_RED = '#D92D20'

export function ChangePasswordModal({ isOpen }: { isOpen: boolean }) {
  const { user, changeAdminPassword, signOut } = useAuthContext()

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const [newPasswordError, setNewPasswordError] = useState(false)
  const [confirmPasswordError, setConfirmPasswordError] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = ''
    }
  }, [isOpen])

  if (!isOpen) return null

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    if (!newPassword || !confirmPassword) {
      setNewPasswordError(!newPassword)
      setConfirmPasswordError(!confirmPassword)
      setErrorMessage('Please enter and confirm your new password')
      return
    }

    if (!isPasswordValid(newPassword)) {
      setNewPasswordError(true)
      setConfirmPasswordError(false)
      setErrorMessage("Password doesn't meet requirements")
      return
    }

    if (newPassword !== confirmPassword) {
      setNewPasswordError(false)
      setConfirmPasswordError(true)
      setErrorMessage("Passwords don't match")
      return
    }

    setIsSubmitting(true)
    setNewPasswordError(false)
    setConfirmPasswordError(false)
    setErrorMessage(null)

    try {
      await changeAdminPassword(newPassword)
      toast.success('Password updated. Welcome to the Sagana Admin Dashboard.')
    } catch (err: unknown) {
      logger.warn('Failed to change admin password:', err)
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Unable to update password. Please try again.'
      setErrorMessage(message)
      setNewPasswordError(true)
    } finally {
      setIsSubmitting(false)
    }
  }

  const inputClassName = (hasError: boolean) =>
    hasError
      ? 'border-2 border-red-500 placeholder:text-red-400 text-red-600 focus:border-red-500 focus:ring-1 focus:ring-red-500/20'
      : 'border border-border placeholder:text-text-secondary text-foreground focus:border-primary focus:ring-1 focus:ring-primary/20'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-password-modal-title"
    >
      <div className="relative w-full max-w-120 rounded-[22px] sm:rounded-[28px] bg-[#F8F7F2] shadow-2xl animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center gap-3 border-b border-border/70 px-5 sm:px-8 py-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-primary">
            <KeyRound className="h-4.5 w-4.5" />
          </span>
          <h2 id="change-password-modal-title" className="text-base font-bold text-foreground">
            Set your new password
          </h2>
        </div>

        <div className="px-5 sm:px-8 py-5 sm:py-6">
          <p className="text-text-email text-sm leading-relaxed">
            First sign-in required. Create a new password to unlock your admin dashboard.
            {user?.email ? (
              <>
                {' '}
                Signed in as{' '}
                <span className="font-semibold text-foreground break-all">{user.email}</span>.
              </>
            ) : null}
          </p>

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="modal-new-password" className="sr-only">
                New password
              </label>
              <div className="relative">
                <input
                  id="modal-new-password"
                  type={showNewPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(stripEmoji(e.target.value))
                    if (newPasswordError) setNewPasswordError(false)
                    if (errorMessage) setErrorMessage(null)
                  }}
                  placeholder="New password"
                  autoComplete="new-password"
                  disabled={isSubmitting}
                  aria-invalid={newPasswordError}
                  style={newPasswordError ? { borderColor: ERROR_RED } : undefined}
                  className={`w-full h-13 bg-[#FDFCF7] rounded-2xl px-4.5 pr-12 text-sm outline-none transition-all disabled:opacity-50 disabled:cursor-not-allowed ${inputClassName(newPasswordError)}`}
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute right-0 top-0 h-13 w-12 flex items-center justify-center text-text-secondary hover:text-foreground cursor-pointer"
                  aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                >
                  {showNewPassword ? (
                    <EyeOff className="w-4.5 h-4.5" />
                  ) : (
                    <Eye className="w-4.5 h-4.5" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="modal-confirm-password" className="sr-only">
                Confirm new password
              </label>
              <div className="relative">
                <input
                  id="modal-confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(stripEmoji(e.target.value))
                    if (confirmPasswordError) setConfirmPasswordError(false)
                    if (errorMessage) setErrorMessage(null)
                  }}
                  placeholder="Confirm new password"
                  autoComplete="new-password"
                  disabled={isSubmitting}
                  aria-invalid={confirmPasswordError}
                  style={confirmPasswordError ? { borderColor: ERROR_RED } : undefined}
                  className={`w-full h-13 bg-[#FDFCF7] rounded-2xl px-4.5 pr-12 text-sm outline-none transition-all disabled:opacity-50 disabled:cursor-not-allowed ${inputClassName(confirmPasswordError)}`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-0 top-0 h-13 w-12 flex items-center justify-center text-text-secondary hover:text-foreground cursor-pointer"
                  aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                >
                  {showConfirmPassword ? (
                    <EyeOff className="w-4.5 h-4.5" />
                  ) : (
                    <Eye className="w-4.5 h-4.5" />
                  )}
                </button>
              </div>
            </div>

            {errorMessage && (
              <div
                id="change-password-modal-error"
                role="alert"
                className="flex items-center gap-1.5 pt-0.5 text-sm font-semibold text-red-600"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <PasswordChecklist password={newPassword} hasError={newPasswordError} />

            <button
              id="change-password-modal-submit"
              type="submit"
              disabled={isSubmitting}
              className="w-full h-12 bg-primary hover:bg-[#627920] active:bg-[#566d1b] text-white font-semibold rounded-full mt-4 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer text-sm"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Updating password...
                </>
              ) : (
                'Update password'
              )}
            </button>

            <button
              type="button"
              onClick={() => void signOut()}
              disabled={isSubmitting}
              className="w-full h-11 text-text-email hover:text-foreground font-semibold rounded-full transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer text-xs sm:text-sm"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
