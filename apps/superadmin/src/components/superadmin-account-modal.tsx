import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
} from 'react'
import { useSession, useUser } from '@clerk/react'
import {
  AlertCircle,
  Check,
  ChevronLeft,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  Pencil,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuthContext } from '@sagana/shared/hooks/use-auth-context'
import { useDialogFocus } from '@sagana/shared/hooks/use-dialog-focus'
import {
  applyOtpChange,
  extractClerkErrorMessage,
  isPasswordValid,
  PASSWORD_RULES,
} from '@sagana/shared/lib/password-reset'
import { getInitials, stripEmoji } from '@sagana/shared/lib/utils'
import { updateProfileSchema } from '@sagana/shared/types/auth'
import { resolveAdminNameParts } from '@/types/admin'
import {
  sanitizePasswordInput,
  sanitizePersonNameInput,
} from '@/lib/input-validation'
import { ActionConfirmModal } from './confirm-modals'

type ModalView =
  | 'profile'
  | 'edit_name'
  | 'current_password'
  | 'email_otp'
  | 'new_password'

interface SuperadminAccountModalProps {
  isOpen: boolean
  initialView?: ModalView
  onClose: () => void
}

const EMPTY_OTP = ['', '', '', '', '', '']

function SuperadminAccountModalContent({
  initialView = 'profile',
  onClose,
}: {
  initialView?: ModalView
  onClose: () => void
}) {
  const {
    user,
    signOut,
    verifyCurrentPassword,
    updatePassword,
    updateProfile,
  } = useAuthContext()
  const { user: clerkUser } = useUser()
  const { session } = useSession()

  const initialParts = resolveAdminNameParts({
    firstName: user?.firstName ?? clerkUser?.firstName,
    lastName: user?.lastName ?? clerkUser?.lastName,
    fullName: user?.fullName ?? clerkUser?.fullName,
  })

  const [view, setView] = useState<ModalView>(initialView)
  const [savedFirstName, setSavedFirstName] = useState(initialParts.firstName)
  const [savedLastName, setSavedLastName] = useState(initialParts.lastName)
  const [firstName, setFirstName] = useState(initialParts.firstName)
  const [lastName, setLastName] = useState(initialParts.lastName)
  const [isSavingName, setIsSavingName] = useState(false)
  const [showUnsavedConfirm, setShowUnsavedConfirm] = useState(false)
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)

  // Password flow state
  const [currentPassword, setCurrentPassword] = useState('')
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [currentPasswordError, setCurrentPasswordError] = useState<string | null>(null)
  const [isVerifyingPassword, setIsVerifyingPassword] = useState(false)

  const [otp, setOtp] = useState<string[]>(EMPTY_OTP)
  const [otpError, setOtpError] = useState<string | null>(null)
  const [isSendingOtp, setIsSendingOtp] = useState(false)
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false)
  const [verifiedViaOtp, setVerifiedViaOtp] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const otpRefs = useRef<(HTMLInputElement | null)[]>([])

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false)

  const dialogRef = useRef<HTMLDivElement>(null)

  const fullName =
    [savedFirstName, savedLastName].filter(Boolean).join(' ') || 'Superadmin'
  const emailAddress =
    user?.email || clerkUser?.primaryEmailAddress?.emailAddress || 'No email on file'
  const initials = getInitials(fullName, 'SA')

  const hasUnsavedNameChanges =
    view === 'edit_name' &&
    (firstName.trim() !== savedFirstName.trim() ||
      lastName.trim() !== savedLastName.trim())

  const isNameFormValid =
    firstName.trim().length > 0 && lastName.trim().length > 0

  const requestCloseOrBack = (actionAfterDiscard: () => void) => {
    if (hasUnsavedNameChanges) {
      setShowUnsavedConfirm(true)
      return
    }
    actionAfterDiscard()
  }

  useDialogFocus({
    isOpen: !showUnsavedConfirm && !showLogoutConfirm,
    dialogRef,
    onClose: () => requestCloseOrBack(onClose),
  })

  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000)
    return () => clearTimeout(timer)
  }, [resendCooldown])

  const resetPasswordFlow = () => {
    setCurrentPassword('')
    setShowCurrentPassword(false)
    setCurrentPasswordError(null)
    setOtp(EMPTY_OTP)
    setOtpError(null)
    setVerifiedViaOtp(false)
    setNewPassword('')
    setConfirmPassword('')
    setShowNewPassword(false)
    setShowConfirmPassword(false)
    setPasswordError(null)
  }

  const handleNameChange = (
    setter: (val: string) => void,
    raw: string
  ) => {
    setter(sanitizePersonNameInput(raw))
  }

  const handleNamePaste = (
    e: ClipboardEvent<HTMLInputElement>,
    setter: (val: string) => void
  ) => {
    e.preventDefault()
    const pasted = e.clipboardData.getData('text')
    setter(sanitizePersonNameInput(pasted))
  }

  const handlePasswordPaste = (
    e: ClipboardEvent<HTMLInputElement>,
    setter: (val: string) => void,
    clearError?: () => void
  ) => {
    e.preventDefault()
    const pasted = e.clipboardData.getData('text')
    setter(sanitizePasswordInput(pasted))
    clearError?.()
  }

  const handleSaveName = async (e: FormEvent) => {
    e.preventDefault()
    const trimmedFirst = firstName.trim()
    const trimmedLast = lastName.trim()
    if (!trimmedFirst || !trimmedLast) return

    const parsed = updateProfileSchema.safeParse({
      firstName: trimmedFirst,
      lastName: trimmedLast,
    })
    if (!parsed.success) {
      toast.error(
        parsed.error.issues[0]?.message ||
          'First and last names must be at least 2 characters'
      )
      return
    }

    try {
      setIsSavingName(true)
      await updateProfile(parsed.data)
      if (clerkUser) {
        await clerkUser.update({
          firstName: trimmedFirst,
          lastName: trimmedLast,
        })
      }
      setSavedFirstName(trimmedFirst)
      setSavedLastName(trimmedLast)
      setFirstName(trimmedFirst)
      setLastName(trimmedLast)
      setView('profile')
      toast.success('Name updated successfully')
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to update superadmin name'
      )
    } finally {
      setIsSavingName(false)
    }
  }

  const handleVerifyOldPassword = async (e: FormEvent) => {
    e.preventDefault()
    if (!currentPassword) {
      setCurrentPasswordError('Please enter your old password')
      return
    }
    try {
      setIsVerifyingPassword(true)
      setCurrentPasswordError(null)
      await verifyCurrentPassword(currentPassword)
      setVerifiedViaOtp(false)
      setView('new_password')
    } catch (err: unknown) {
      const msg = extractClerkErrorMessage(err, 'Old password is incorrect')
      setCurrentPasswordError(
        /incorrect|password|invalid/i.test(msg) ? 'Old password is incorrect' : msg
      )
    } finally {
      setIsVerifyingPassword(false)
    }
  }

  const sendEmailOtp = async () => {
    if (!session || !clerkUser?.primaryEmailAddressId) {
      toast.error('Active email session unavailable for OTP verification')
      return
    }

    try {
      setIsSendingOtp(true)
      setOtpError(null)
      await session.startVerification({ level: 'first_factor' })
      await session.prepareFirstFactorVerification({
        strategy: 'email_code',
        emailAddressId: clerkUser.primaryEmailAddressId,
      })
      setOtp(EMPTY_OTP)
      setResendCooldown(60)
      setView('email_otp')
      toast.success(`Verification code sent to ${emailAddress}`)
      setTimeout(() => otpRefs.current[0]?.focus(), 100)
    } catch (err: unknown) {
      const msg = extractClerkErrorMessage(
        err,
        'Unable to send verification code to your email'
      )
      setOtpError(msg)
      toast.error(msg)
    } finally {
      setIsSendingOtp(false)
    }
  }

  const handleVerifyEmailOtp = async (e: FormEvent) => {
    e.preventDefault()
    const code = otp.join('').trim()
    if (!/^\d{6}$/.test(code)) {
      setOtpError('Please enter the 6-digit verification code')
      return
    }
    if (!session) {
      setOtpError('Session expired. Please sign in again.')
      return
    }

    try {
      setIsVerifyingOtp(true)
      setOtpError(null)
      const result = await session.attemptFirstFactorVerification({
        strategy: 'email_code',
        code,
      })
      if (result.status !== 'complete') {
        setOtpError('Verification incomplete. Please check your code.')
        return
      }
      setVerifiedViaOtp(true)
      setView('new_password')
    } catch (err: unknown) {
      setOtpError(extractClerkErrorMessage(err, 'Invalid or expired OTP code'))
    } finally {
      setIsVerifyingOtp(false)
    }
  }

  const handleUpdatePassword = async (e: FormEvent) => {
    e.preventDefault()
    if (!newPassword || !confirmPassword) {
      setPasswordError('Please enter and confirm your new password')
      return
    }
    if (!isPasswordValid(newPassword)) {
      setPasswordError("New password doesn't meet the requirements")
      return
    }
    if (!verifiedViaOtp && newPassword === currentPassword) {
      setPasswordError('New password must be different from old password')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords don't match")
      return
    }

    try {
      setIsUpdatingPassword(true)
      setPasswordError(null)
      if (verifiedViaOtp) {
        if (!clerkUser) throw new Error('User session is not loaded')
        await clerkUser.updatePassword({
          newPassword,
          signOutOfOtherSessions: true,
        })
      } else {
        await updatePassword(currentPassword, newPassword)
      }
      resetPasswordFlow()
      setView('profile')
      toast.success('Password updated successfully')
    } catch (err: unknown) {
      const msg = extractClerkErrorMessage(
        err,
        'Failed to update password. Please try again.'
      )
      setPasswordError(msg)
    } finally {
      setIsUpdatingPassword(false)
    }
  }

  const handleLogoutConfirm = async () => {
    setShowLogoutConfirm(false)
    onClose()
    await signOut()
  }

  const headerTitle =
    view === 'edit_name'
      ? 'Edit Name'
      : view === 'current_password' || view === 'email_otp' || view === 'new_password'
        ? 'Change Password'
        : 'Superadmin Account'

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
      >
        <div
          className="fixed inset-0"
          onClick={() => requestCloseOrBack(onClose)}
          aria-hidden="true"
        />

        <div
          ref={dialogRef}
          inert={showUnsavedConfirm || showLogoutConfirm}
          tabIndex={-1}
          className="relative w-full max-w-125 max-h-[90vh] overflow-y-auto rounded-[22px] sm:rounded-[28px] bg-[#F8F7F2] shadow-2xl animate-in zoom-in-95 duration-200 outline-none"
        >
          <div className="flex items-center justify-between gap-3 px-5 sm:px-8 py-4 sm:py-5 border-b border-border">
            <div className="flex items-center gap-2.5">
              {view !== 'profile' && (
                <button
                  type="button"
                  onClick={() =>
                    requestCloseOrBack(() => {
                      if (view === 'edit_name') {
                        setFirstName(savedFirstName)
                        setLastName(savedLastName)
                      } else if (view === 'new_password') {
                        setPasswordError(null)
                        setView(verifiedViaOtp ? 'email_otp' : 'current_password')
                        return
                      } else {
                        resetPasswordFlow()
                      }
                      setView('profile')
                    })
                  }
                  className="flex h-9.5 w-9.5 items-center justify-center rounded-[14px] border border-border bg-transparent text-foreground hover:bg-black/5 transition-colors cursor-pointer"
                  aria-label="Back"
                >
                  <ChevronLeft className="h-4.5 w-4.5 stroke-[2.2]" />
                </button>
              )}
              <h2 className="text-base font-bold text-foreground">{headerTitle}</h2>
            </div>

            <button
              type="button"
              onClick={() => requestCloseOrBack(onClose)}
              className="flex h-9.5 w-9.5 items-center justify-center rounded-[14px] border border-border bg-transparent text-foreground hover:bg-black/5 transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="h-4.5 w-4.5 stroke-[2.2]" />
            </button>
          </div>

          {view === 'profile' && (
            <div className="px-5 sm:px-8 pt-6 pb-8 space-y-5">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-linear-to-b from-[#C9E752] to-positive text-sm font-bold text-white shadow-xs">
                  {initials}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-foreground truncate">{fullName}</p>
                  <p className="text-xs text-text-email truncate">Superadmin</p>
                </div>
              </div>

              <div className="space-y-3.5">
                <div>
                  <span className="block text-xs font-bold text-foreground mb-1.5">
                    Full Name
                  </span>
                  <div className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center text-xs text-foreground truncate">
                    {fullName}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-bold text-foreground mb-1.5">
                    Email Address
                  </span>
                  <div className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center text-xs text-foreground truncate">
                    {emailAddress}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setFirstName(savedFirstName)
                    setLastName(savedLastName)
                    setView('edit_name')
                  }}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[14px] border border-border bg-transparent px-3.5 text-xs font-bold text-foreground hover:bg-black/5 transition-colors cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Edit Name</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    resetPasswordFlow()
                    setView('current_password')
                  }}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[14px] border border-border bg-transparent px-3.5 text-xs font-bold text-foreground hover:bg-black/5 transition-colors cursor-pointer"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>Password</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowLogoutConfirm(true)}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[14px] border border-[#E53E3E] bg-transparent px-3.5 text-xs font-bold text-[#E53E3E] hover:bg-[#E53E3E]/5 transition-colors cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Log out</span>
                </button>
              </div>
            </div>
          )}

          {view === 'edit_name' && (
            <form onSubmit={(e) => void handleSaveName(e)} className="px-5 sm:px-8 pt-6 pb-8 space-y-4">
              <div>
                <label
                  htmlFor="superadmin-first-name"
                  className="block text-xs font-bold text-foreground mb-1.5"
                >
                  First Name
                </label>
                <input
                  id="superadmin-first-name"
                  type="text"
                  value={firstName}
                  onChange={(e) => handleNameChange(setFirstName, e.target.value)}
                  onPaste={(e) => handleNamePaste(e, setFirstName)}
                  placeholder="Enter first name"
                  className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 text-xs text-foreground placeholder:text-text-secondary outline-none transition-all focus:border-primary focus:ring-1 focus:ring-primary/20"
                />
              </div>

              <div>
                <label
                  htmlFor="superadmin-last-name"
                  className="block text-xs font-bold text-foreground mb-1.5"
                >
                  Last Name
                </label>
                <input
                  id="superadmin-last-name"
                  type="text"
                  value={lastName}
                  onChange={(e) => handleNameChange(setLastName, e.target.value)}
                  onPaste={(e) => handleNamePaste(e, setLastName)}
                  placeholder="Enter last name"
                  className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 text-xs text-foreground placeholder:text-text-secondary outline-none transition-all focus:border-primary focus:ring-1 focus:ring-primary/20"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    requestCloseOrBack(() => {
                      setFirstName(savedFirstName)
                      setLastName(savedLastName)
                      setView('profile')
                    })
                  }
                  disabled={isSavingName}
                  className="h-10 rounded-[14px] border border-border bg-transparent px-5 text-xs font-semibold text-foreground hover:bg-black/5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!isNameFormValid || !hasUnsavedNameChanges || isSavingName}
                  className="inline-flex h-10 items-center gap-1.5 rounded-[14px] bg-primary px-5 text-xs font-semibold text-white hover:bg-[#627515] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSavingName ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                      <span>Save Changes</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {view === 'current_password' && (
            <form
              onSubmit={(e) => void handleVerifyOldPassword(e)}
              className="px-5 sm:px-8 pt-6 pb-8 space-y-5"
              noValidate
            >
              <div>
                <h3 className="text-base font-bold text-foreground">
                  Verify Old Password
                </h3>
                <p className="mt-1 text-xs text-text-email leading-relaxed">
                  Enter your old password or verify via email OTP before choosing a new password.
                </p>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="superadmin-old-password"
                  className="block text-xs font-bold text-foreground mb-1.5"
                >
                  Old Password
                </label>
                <div className="relative">
                  <input
                    id="superadmin-old-password"
                    type={showCurrentPassword ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => {
                      setCurrentPassword(sanitizePasswordInput(e.target.value))
                      if (currentPasswordError) setCurrentPasswordError(null)
                    }}
                    onPaste={(e) =>
                      handlePasswordPaste(e, setCurrentPassword, () =>
                        setCurrentPasswordError(null)
                      )
                    }
                    placeholder="Enter old password"
                    autoComplete="current-password"
                    disabled={isVerifyingPassword || isSendingOtp}
                    className={`h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] bg-transparent px-4 pr-11 text-xs outline-none transition-all disabled:opacity-50 ${
                      currentPasswordError
                        ? 'border-2 border-red-500 text-red-600'
                        : 'border border-border text-foreground focus:border-primary focus:ring-1 focus:ring-primary/20'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPassword((prev) => !prev)}
                    className="absolute right-0 top-0 flex h-11 sm:h-12 w-11 items-center justify-center text-text-secondary hover:text-foreground cursor-pointer"
                    aria-label={showCurrentPassword ? 'Hide password' : 'Show password'}
                  >
                    {showCurrentPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>

                {currentPasswordError && (
                  <div
                    role="alert"
                    className="flex items-center gap-1.5 text-xs font-semibold text-red-600"
                  >
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>{currentPasswordError}</span>
                  </div>
                )}

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => void sendEmailOtp()}
                    disabled={isSendingOtp || isVerifyingPassword}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline cursor-pointer disabled:opacity-50"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>
                      {isSendingOtp
                        ? 'Sending code...'
                        : 'Forgot password? Verify with Email OTP'}
                    </span>
                  </button>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isVerifyingPassword || !currentPassword}
                  className="inline-flex h-10 min-w-28 items-center justify-center gap-2 rounded-[14px] bg-primary px-5 text-xs font-bold text-white hover:bg-[#627515] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isVerifyingPassword ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Verifying...</span>
                    </>
                  ) : (
                    <span>Continue</span>
                  )}
                </button>
              </div>
            </form>
          )}

          {view === 'email_otp' && (
            <form
              onSubmit={(e) => void handleVerifyEmailOtp(e)}
              className="px-5 sm:px-8 pt-6 pb-8 space-y-5"
              noValidate
            >
              <div>
                <h3 className="text-base font-bold text-foreground">
                  Email OTP Verification
                </h3>
                <p className="mt-1 text-xs text-text-email leading-relaxed">
                  Enter the 6-digit verification code sent to{' '}
                  <span className="font-semibold text-foreground">{emailAddress}</span>.
                </p>
              </div>

              <div className="flex items-center justify-between gap-2">
                {otp.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => {
                      otpRefs.current[index] = el
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={digit}
                    aria-label={`Verification code digit ${index + 1}`}
                    onChange={(e) => {
                      const { nextOtp, focusIndex } = applyOtpChange(
                        otp,
                        index,
                        stripEmoji(e.target.value)
                      )
                      setOtp(nextOtp)
                      if (otpError) setOtpError(null)
                      if (focusIndex !== null) {
                        otpRefs.current[focusIndex]?.focus()
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Backspace' && !otp[index] && index > 0) {
                        otpRefs.current[index - 1]?.focus()
                      }
                    }}
                    className="h-12 w-11 sm:w-12 rounded-[14px] border border-border bg-transparent text-center text-sm font-bold text-foreground outline-none transition-all focus:border-primary focus:ring-1 focus:ring-primary/20"
                  />
                ))}
              </div>

              {otpError && (
                <div
                  role="alert"
                  className="flex items-center gap-1.5 text-xs font-semibold text-red-600"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{otpError}</span>
                </div>
              )}

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => void sendEmailOtp()}
                  disabled={resendCooldown > 0 || isSendingOtp}
                  className="text-xs font-semibold text-primary hover:underline cursor-pointer disabled:opacity-50 disabled:no-underline"
                >
                  {resendCooldown > 0
                    ? `Resend code in ${resendCooldown}s`
                    : 'Resend code'}
                </button>

                <button
                  type="submit"
                  disabled={isVerifyingOtp || otp.join('').length !== 6}
                  className="inline-flex h-10 min-w-28 items-center justify-center gap-2 rounded-[14px] bg-primary px-5 text-xs font-bold text-white hover:bg-[#627515] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isVerifyingOtp ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Verifying...</span>
                    </>
                  ) : (
                    <span>Verify Code</span>
                  )}
                </button>
              </div>
            </form>
          )}

          {view === 'new_password' && (
            <form
              onSubmit={(e) => void handleUpdatePassword(e)}
              className="px-5 sm:px-8 pt-6 pb-8 space-y-4"
              noValidate
            >
              <div>
                <h3 className="text-base font-bold text-foreground">
                  Set New Password
                </h3>
                <p className="mt-1 text-xs text-text-email leading-relaxed">
                  Choose a strong new password (no spaces or emojis).
                </p>
              </div>

              <div className="space-y-3">
                <div className="relative">
                  <input
                    id="superadmin-new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(sanitizePasswordInput(e.target.value))
                      if (passwordError) setPasswordError(null)
                    }}
                    onPaste={(e) =>
                      handlePasswordPaste(e, setNewPassword, () =>
                        setPasswordError(null)
                      )
                    }
                    placeholder="New password"
                    autoComplete="new-password"
                    disabled={isUpdatingPassword}
                    className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 pr-11 text-xs text-foreground placeholder:text-text-secondary outline-none transition-all focus:border-primary focus:ring-1 focus:ring-primary/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    className="absolute right-0 top-0 flex h-11 sm:h-12 w-11 items-center justify-center text-text-secondary hover:text-foreground cursor-pointer"
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                  >
                    {showNewPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>

                <div className="relative">
                  <input
                    id="superadmin-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(sanitizePasswordInput(e.target.value))
                      if (passwordError) setPasswordError(null)
                    }}
                    onPaste={(e) =>
                      handlePasswordPaste(e, setConfirmPassword, () =>
                        setPasswordError(null)
                      )
                    }
                    placeholder="Confirm new password"
                    autoComplete="new-password"
                    disabled={isUpdatingPassword}
                    className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 pr-11 text-xs text-foreground placeholder:text-text-secondary outline-none transition-all focus:border-primary focus:ring-1 focus:ring-primary/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="absolute right-0 top-0 flex h-11 sm:h-12 w-11 items-center justify-center text-text-secondary hover:text-foreground cursor-pointer"
                    aria-label={
                      showConfirmPassword ? 'Hide password' : 'Show password'
                    }
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {passwordError && (
                <div
                  role="alert"
                  className="flex items-center gap-1.5 text-xs font-semibold text-red-600"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{passwordError}</span>
                </div>
              )}

              <ul className="space-y-1.5 pt-1 pl-1" aria-label="Password requirements">
                {PASSWORD_RULES.map((rule) => {
                  const valid = rule.test(newPassword)
                  return (
                    <li key={rule.id} className="flex items-center gap-2 text-xs">
                      {valid ? (
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary/20 text-primary">
                          <Check className="h-2.5 w-2.5 stroke-[3]" />
                        </span>
                      ) : (
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                          <span className="h-1.5 w-1.5 rounded-full bg-text-secondary" />
                        </span>
                      )}
                      <span
                        className={
                          valid ? 'text-primary font-medium' : 'text-text-email'
                        }
                      >
                        {rule.label}
                      </span>
                    </li>
                  )
                })}
              </ul>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={
                    isUpdatingPassword ||
                    !isPasswordValid(newPassword) ||
                    newPassword !== confirmPassword ||
                    (!verifiedViaOtp && newPassword === currentPassword)
                  }
                  className="inline-flex h-10 min-w-28 items-center justify-center gap-2 rounded-[14px] bg-primary px-5 text-xs font-bold text-white hover:bg-[#627515] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isUpdatingPassword ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Updating...</span>
                    </>
                  ) : (
                    <span>Update Password</span>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      <ActionConfirmModal
        isOpen={showUnsavedConfirm}
        title="Unsaved changes"
        message="Do you want to leave? Changes won't be saved."
        confirmLabel="Yes"
        cancelLabel="Decline"
        tone="warning"
        onConfirm={() => {
          setShowUnsavedConfirm(false)
          setFirstName(savedFirstName)
          setLastName(savedLastName)
          onClose()
        }}
        onCancel={() => setShowUnsavedConfirm(false)}
      />

      <ActionConfirmModal
        isOpen={showLogoutConfirm}
        title="Log out of this account?"
        message="Your current session will end and you will be returned to the sign-in screen."
        confirmLabel="Yes, log out"
        cancelLabel="Cancel"
        tone="danger"
        icon={LogOut}
        onConfirm={handleLogoutConfirm}
        onCancel={() => setShowLogoutConfirm(false)}
      />
    </>
  )
}

export function SuperadminAccountModal({
  isOpen,
  initialView = 'profile',
  onClose,
}: SuperadminAccountModalProps) {
  if (!isOpen) return null
  return (
    <SuperadminAccountModalContent
      key={initialView}
      initialView={initialView}
      onClose={onClose}
    />
  )
}
