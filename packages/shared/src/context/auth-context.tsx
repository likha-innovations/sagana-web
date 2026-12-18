import { useState, useEffect, useCallback, useMemo, useRef, type ReactNode } from 'react'
import { useAuth, useUser, useClerk, useSession } from '@clerk/react'
import { useSignIn } from '@clerk/react/legacy'
import {
  type User,
  type UserRole,
  type UpdateProfileInput,
  signInSchema,
  verifyCodeSchema,
  resetPasswordRequestSchema,
  resetPasswordConfirmSchema,
} from '../types/auth'
import { userApi } from '../api/user.api'
import { ApiError } from '../types/api'
import { setAuthTokenGetter } from '../lib/auth-token'
import { createLogger } from '../lib/logger'
import {
  clearSessionPersistence,
  requireKeepSignedInPersistence,
  shouldExpireSessionOnBoot,
} from '../lib/session-persistence'
import {
  extractClerkErrorMessage,
  isClerkIdentifierNotFoundError,
  isClerkSessionExistsError,
} from '../lib/password-reset'

import { AuthContext, type AuthContextType, type ResetPrepStatus } from './auth-context-instance'

const logger = createLogger('AuthContext')

const SUSPENDED_ACCOUNT_MESSAGE =
  'Your account has been suspended. Contact your administrator.'

function isSuspendedApiError(err: unknown): boolean {
  return err instanceof ApiError && err.statusCode === 403 && /suspended/i.test(err.message)
}

function isClerkBannedError(err: unknown): boolean {
  const clerkErr = err as {
    message?: string
    errors?: Array<{ code?: string; message?: string; longMessage?: string }>
  }
  const hasBannedCode = clerkErr?.errors?.some(
    (e) =>
      e.code === 'user_banned' ||
      /banned|suspended/i.test(e.message || '') ||
      /banned|suspended/i.test(e.longMessage || '')
  )
  return Boolean(hasBannedCode || /banned|suspended/i.test(clerkErr?.message || ''))
}

export type { ResetPrepStatus }

export interface AuthProviderProps {
  children: ReactNode
  allowedRoles?: readonly UserRole[]
}

export function AuthProvider({ children, allowedRoles = ['admin'] }: AuthProviderProps) {
  const clerk = useClerk()
  const { isSignedIn, isLoaded: authLoaded, signOut: clerkSignOut, getToken } = useAuth()
  const { session } = useSession()
  const { user: clerkUser, isLoaded: userLoaded } = useUser()
  const { signIn: clerkSignIn, setActive: setSignInActive, isLoaded: signInLoaded } = useSignIn()

  const [isActionLoading, setIsActionLoading] = useState(false)
  const [resetPrepStatus, setResetPrepStatus] = useState<ResetPrepStatus>('idle')
  const [resetPrepError, setResetPrepError] = useState<string | null>(null)
  const [bootSignOutError, setBootSignOutError] = useState(false)
  const [dbUser, setDbUser] = useState<User | null>(null)
  const [isProfileFetched, setIsProfileFetched] = useState(false)
  const isExpiringBootSessionRef = useRef(false)
  const isUnregisteredResetAttemptRef = useRef(false)

  const needsSessionExpiry = Boolean(authLoaded && isSignedIn && shouldExpireSessionOnBoot())

  useEffect(() => {
    setAuthTokenGetter(getToken)
  }, [getToken])

  const expireBootSession = useCallback(() => {
    if (isExpiringBootSessionRef.current) return
    isExpiringBootSessionRef.current = true
    setBootSignOutError(false)
    logger.info('Expiring non-persistent session after browser/tab restart')
    void clerkSignOut(() => {})
      .then(() => {
        clearSessionPersistence()
        setDbUser(null)
        setIsProfileFetched(false)
      })
      .catch((err) => {
        logger.warn('Failed to expire non-persistent session on boot', err)
        setBootSignOutError(true)
      })
      .finally(() => {
        isExpiringBootSessionRef.current = false
      })
  }, [clerkSignOut])

  useEffect(() => {
    if (!needsSessionExpiry || bootSignOutError) {
      return
    }
    expireBootSession()
  }, [needsSessionExpiry, bootSignOutError, expireBootSession])

  useEffect(() => {
    let isMounted = true
    if (!isSignedIn || needsSessionExpiry) {
      return
    }

    const fetchProfile = async () => {
      try {
        const profile = await userApi.getProfile()
        if (isMounted) {
          setDbUser(profile)
        }
      } catch (err) {
        logger.warn('Failed to fetch DB user profile from /me', err)
        if (isSuspendedApiError(err)) {
          logger.warn('Signed-in user is suspended; clearing session')
          await clerkSignOut(() => {})
          clearSessionPersistence()
          if (isMounted) {
            setDbUser(null)
          }
        }
      } finally {
        if (isMounted) {
          setIsProfileFetched(true)
        }
      }
    }

    void fetchProfile()
    return () => {
      isMounted = false
    }
  }, [isSignedIn, needsSessionExpiry, getToken, clerkSignOut])

  const isLoaded =
    authLoaded &&
    userLoaded &&
    signInLoaded &&
    !isActionLoading &&
    !needsSessionExpiry &&
    (!isSignedIn || isProfileFetched)

  const user: User | null = useMemo(() => {
    if (!clerkUser) return null
    const unsafeMeta = (clerkUser.unsafeMetadata || {}) as Record<string, unknown>
    const publicMeta = (clerkUser.publicMetadata || {}) as Record<string, unknown>

    const role = (dbUser?.role || publicMeta.role || unsafeMeta.role || 'operator') as UserRole

    const firstName =
      dbUser?.firstName?.trim() ||
      clerkUser.firstName?.trim() ||
      null
    const lastName =
      dbUser?.lastName?.trim() ||
      clerkUser.lastName?.trim() ||
      null
    const fullName =
      [firstName, lastName].filter(Boolean).join(' ') ||
      dbUser?.fullName ||
      clerkUser.fullName ||
      null

    const status =
      dbUser?.status ||
      (typeof publicMeta.status === 'string' ? publicMeta.status : null) ||
      'active'

    return {
      id: clerkUser.id,
      firstName,
      lastName,
      fullName,
      email: clerkUser.primaryEmailAddress?.emailAddress || '',
      contactNumber: (dbUser?.contactNumber || (unsafeMeta.contactNumber as string)) || null,
      location:
        (dbUser?.location || dbUser?.barangay?.name || (unsafeMeta.location as string)) || null,
      barangayId: dbUser?.barangayId ?? null,
      barangay: dbUser?.barangay ?? null,
      role,
      status,
    }
  }, [clerkUser, dbUser])

  const role: UserRole = user?.role || 'operator'
  const isPendingPasswordChange = Boolean(
    isSignedIn && user?.role && allowedRoles.includes(user.role) && user?.status === 'pending'
  )

  const withCleanClerkSession = useCallback(
    async <T,>(fn: () => Promise<T>): Promise<T> => {
      try {
        return await fn()
      } catch (err: unknown) {
        if (!isClerkSessionExistsError(err)) throw err
        logger.warn('Clearing stale Clerk session before retrying auth action')
        await clerkSignOut(() => {})
        clearSessionPersistence()
        return fn()
      }
    },
    [clerkSignOut]
  )

  const signIn = useCallback(
    async (email: string, password: string, keepSignedIn = false) => {
      logger.info(`Initiating sign in for ${email}`)
      setIsActionLoading(true)

      try {
        if (!clerkSignIn) {
          throw new Error('Sign-in service is currently initializing. Please try again.')
        }

        const validated = signInSchema.parse({ email, password })

        let attempt = await withCleanClerkSession(() =>
          clerkSignIn.create({
            identifier: validated.email,
            password: validated.password,
          })
        )

        if (attempt.status === 'needs_first_factor') {
          attempt = await clerkSignIn.attemptFirstFactor({
            strategy: 'password',
            password: validated.password,
          })
        }

        if (attempt.status === 'complete') {
          logger.info(`Sign in complete for ${email}`)

          requireKeepSignedInPersistence(keepSignedIn)
          await setSignInActive({ session: attempt.createdSessionId })

          let verifiedRole: string | null = null
          let verifiedStatus: string | null = null

          try {
            setAuthTokenGetter(getToken)
            const profile = await userApi.getProfile()
            if (profile) {
              setDbUser(profile)
              setIsProfileFetched(true)
              verifiedRole = profile.role
              verifiedStatus = profile.status
            }
          } catch (profileErr) {
            logger.warn('Failed to fetch DB user profile from /me during sign in', profileErr)
            if (isSuspendedApiError(profileErr)) {
              verifiedStatus = 'suspended'
            }
          }

          if (!verifiedRole || !verifiedStatus) {
            const session = clerk.client?.sessions?.find((s) => s.id === attempt.createdSessionId)
            const sessionUser = session?.user || clerk.user
            const publicMeta = (sessionUser?.publicMetadata || {}) as Record<string, unknown>
            const unsafeMeta = (sessionUser?.unsafeMetadata || {}) as Record<string, unknown>
            if (!verifiedRole) {
              verifiedRole = (publicMeta.role || unsafeMeta.role) as string | null
            }
            if (!verifiedStatus && typeof publicMeta.status === 'string') {
              verifiedStatus = publicMeta.status
            }
          }

          if (verifiedStatus === 'suspended') {
            logger.warn(`User ${email} is suspended. Rejecting sign-in.`)
            await clerkSignOut(() => {})
            clearSessionPersistence()
            setDbUser(null)
            setIsProfileFetched(false)
            throw new Error(SUSPENDED_ACCOUNT_MESSAGE)
          }

          if (verifiedRole && !allowedRoles.includes(verifiedRole as UserRole)) {
            logger.warn(
              `User ${email} has role '${verifiedRole}', expected one of [${allowedRoles.join(', ')}]. Rejecting sign-in.`
            )
            await clerkSignOut(() => {})
            clearSessionPersistence()
            setDbUser(null)
            setIsProfileFetched(false)
            throw new Error('Incorrect credentials, try again')
          }

          return { requiresPasswordChange: verifiedStatus === 'pending' }
        }

        logger.warn(`Sign in incomplete, status: ${attempt.status}`)
        throw new Error(
          `Sign-in incomplete (status: ${attempt.status}). Please check your credentials.`
        )
      } catch (err: unknown) {
        logger.error(`Sign in error for ${email}`, err)
        if (isClerkBannedError(err)) {
          throw new Error(SUSPENDED_ACCOUNT_MESSAGE, { cause: err })
        }
        throw err
      } finally {
        setIsActionLoading(false)
      }
    },
    [clerkSignIn, setSignInActive, clerk, getToken, clerkSignOut, withCleanClerkSession, allowedRoles]
  )

  const requestPasswordReset = useCallback(
    async (email: string) => {
      const signInResource = clerk.client?.signIn ?? clerkSignIn
      if (!signInResource) {
        throw new Error('Password reset service is currently initializing. Please try again.')
      }

      isUnregisteredResetAttemptRef.current = false
      const validated = resetPasswordRequestSchema.parse({ email })
      try {
        await withCleanClerkSession(() =>
          signInResource.create({
            strategy: 'reset_password_email_code',
            identifier: validated.email,
          })
        )
        logger.info(`Password reset email sent to ${validated.email}`)
      } catch (err: unknown) {
        if (!isClerkIdentifierNotFoundError(err)) throw err
        // Suppress non-existent account errors so reset flow proceeds to OTP step without leaking account existence.
        isUnregisteredResetAttemptRef.current = true
        logger.info(`Password reset OTP flow simulated for unregistered identifier: ${validated.email}`)
      }
    },
    [clerk, clerkSignIn, withCleanClerkSession]
  )

  const verifyPasswordResetCode = useCallback(
    async (code: string) => {
      const signInResource = clerk.client?.signIn ?? clerkSignIn
      if (!signInResource) {
        throw new Error('Password reset service is currently initializing. Please try again.')
      }

      const validated = verifyCodeSchema.parse({ code })
      if (isUnregisteredResetAttemptRef.current) {
        throw new Error('Incorrect one-time code')
      }

      const result = await signInResource.attemptFirstFactor({
        strategy: 'reset_password_email_code',
        code: validated.code,
      })

      if (result.status !== 'needs_new_password' && result.status !== 'complete') {
        logger.warn('Password reset code verification returned unexpected status', result.status)
        throw new Error(
          result.status ? `Verification failed with status: ${result.status}` : 'Verification failed'
        )
      }

      logger.info('Password reset code verified successfully')
    },
    [clerk, clerkSignIn]
  )

  const resetPassword = useCallback(
    async (newPassword: string, code?: string) => {
      const signInResource = clerk.client?.signIn ?? clerkSignIn
      if (!signInResource) {
        throw new Error('Password reset service is currently initializing. Please try again.')
      }

      if (isUnregisteredResetAttemptRef.current) {
        throw new Error('Incorrect one-time code')
      }

      const trimmedCode = code?.trim()
      let result

      if (signInResource.status === 'needs_new_password') {
        result = await signInResource.resetPassword({ password: newPassword })
      } else if (trimmedCode) {
        const validated = resetPasswordConfirmSchema.parse({
          code: trimmedCode,
          password: newPassword,
        })
        result = await signInResource.attemptFirstFactor({
          strategy: 'reset_password_email_code',
          code: validated.code,
          password: validated.password,
        })
      } else {
        result = await signInResource.resetPassword({ password: newPassword })
      }

      if (result.status !== 'complete') {
        logger.warn('Password reset incomplete', result.status)
        throw new Error('Password reset incomplete. Please try again.')
      }

      // ponytail: clear Clerk's auto-created session so web renders 'You are all set!' and verifies admin role on /sign-in
      if (result.createdSessionId) {
        try {
          await clerkSignOut(() => {}, { sessionId: result.createdSessionId })
        } catch (signOutErr) {
          logger.warn('Failed to clear password-reset session by ID, signing out client', signOutErr)
          await clerkSignOut(() => {})
        }
      } else {
        await clerkSignOut(() => {})
      }
      clearSessionPersistence()
      setDbUser(null)
      setIsProfileFetched(false)

      logger.info('Password reset complete')
    },
    [clerk, clerkSignIn, clerkSignOut]
  )

  const verifyCurrentPassword = useCallback(
    async (currentPassword: string) => {
      if (!session) {
        throw new Error('Active session not found. Please sign in again.')
      }

      await session.startVerification({ level: 'first_factor' })
      const verification = await session.attemptFirstFactorVerification({
        strategy: 'password',
        password: currentPassword,
      })

      if (verification.status !== 'complete') {
        throw new Error('Current password verification incomplete')
      }
    },
    [session]
  )

  const updatePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (!clerkUser) {
        throw new Error('User session is not loaded')
      }

      await clerkUser.updatePassword({
        currentPassword,
        newPassword,
        signOutOfOtherSessions: true,
      })
      logger.info('Password updated successfully for active user')
    },
    [clerkUser]
  )

  const changeAdminPassword = useCallback(
    async (newPassword: string, currentPassword?: string) => {
      const updated = await userApi.changeAdminPassword({
        newPassword,
        ...(currentPassword ? { currentPassword } : {}),
      })
      setDbUser(updated)
      setIsProfileFetched(true)
      try {
        await clerkUser?.reload()
      } catch (reloadErr) {
        logger.warn('Failed to reload Clerk user after password change', reloadErr)
      }
      return updated
    },
    [clerkUser]
  )

  const updateProfile = useCallback(async (data: UpdateProfileInput) => {
    const updated = await userApi.updateProfile(data)
    setDbUser(updated)
    return updated
  }, [])

  const signOut = useCallback(
    async (options?: { skipRedirect?: boolean }) => {
      logger.info('Signing out active user session')
      try {
        // ponytail: passing a callback suppresses Clerk's default redirect to '/' (-> '/sign-in')
        if (options?.skipRedirect) {
          await clerkSignOut(() => {})
        } else {
          await clerkSignOut()
        }
        clearSessionPersistence()
        setDbUser(null)
        setIsProfileFetched(false)
      } catch (err) {
        logger.error('Error during sign out', err)
        throw err
      }
    },
    [clerkSignOut]
  )

  const clearResetPrep = useCallback(() => {
    setResetPrepStatus('idle')
    setResetPrepError(null)
  }, [])

  const preparePasswordReset = useCallback(
    async (email: string) => {
      setResetPrepStatus('pending')
      setResetPrepError(null)
      try {
        await clerkSignOut(() => {})
        clearSessionPersistence()
        setDbUser(null)
        setIsProfileFetched(false)
        await requestPasswordReset(email)
        setResetPrepStatus('sent')
      } catch (err: unknown) {
        const message = extractClerkErrorMessage(
          err,
          'Unable to send verification code. Please try again.'
        )
        setResetPrepStatus('failed')
        setResetPrepError(message)
        throw err
      }
    },
    [clerkSignOut, requestPasswordReset]
  )

  const value = useMemo<AuthContextType>(
    () => ({
      isSignedIn: !!isSignedIn,
      isLoaded,
      isPendingPasswordChange,
      resetPrepStatus,
      resetPrepError,
      clearResetPrep,
      user,
      role,
      getToken,
      signIn,
      requestPasswordReset,
      preparePasswordReset,
      verifyPasswordResetCode,
      resetPassword,
      verifyCurrentPassword,
      updatePassword,
      changeAdminPassword,
      updateProfile,
      signOut,
    }),
    [
      isSignedIn,
      isLoaded,
      isPendingPasswordChange,
      resetPrepStatus,
      resetPrepError,
      clearResetPrep,
      user,
      role,
      getToken,
      signIn,
      requestPasswordReset,
      preparePasswordReset,
      verifyPasswordResetCode,
      resetPassword,
      verifyCurrentPassword,
      updatePassword,
      changeAdminPassword,
      updateProfile,
      signOut,
    ]
  )

  if (needsSessionExpiry && bootSignOutError) {
    return (
      <div className="flex h-screen items-center justify-center bg-page p-6 text-center">
        <div className="max-w-sm rounded-2xl border border-border bg-[#FDFCF7] p-6 shadow-card space-y-3">
          <h2 className="text-base font-bold text-foreground">Session expired</h2>
          <p className="text-xs text-text-email">
            We couldn&apos;t sign out your previous session automatically. Retry to continue to sign in.
          </p>
          <button
            type="button"
            onClick={expireBootSession}
            className="h-10 rounded-full bg-primary px-5 text-xs font-semibold text-white hover:bg-[#627920] cursor-pointer"
          >
            Retry sign out
          </button>
        </div>
      </div>
    )
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
