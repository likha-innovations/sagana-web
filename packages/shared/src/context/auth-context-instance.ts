import { createContext } from 'react'
import type {
  User,
  UserRole,
  UpdateProfileInput,
} from '../types/auth'

export type ResetPrepStatus = 'idle' | 'pending' | 'sent' | 'failed'

export interface AuthContextType {
  isSignedIn: boolean
  isLoaded: boolean
  isPendingPasswordChange: boolean
  resetPrepStatus: ResetPrepStatus
  resetPrepError: string | null
  clearResetPrep: () => void
  user: User | null
  role: UserRole
  getToken: () => Promise<string | null>
  signIn: (
    email: string,
    password: string,
    keepSignedIn?: boolean
  ) => Promise<{ requiresPasswordChange: boolean }>
  requestPasswordReset: (email: string) => Promise<void>
  preparePasswordReset: (email: string) => Promise<void>
  verifyPasswordResetCode: (code: string) => Promise<void>
  resetPassword: (newPassword: string, code?: string) => Promise<void>
  verifyCurrentPassword: (currentPassword: string) => Promise<void>
  updatePassword: (currentPassword: string, newPassword: string) => Promise<void>
  changeAdminPassword: (newPassword: string, currentPassword?: string) => Promise<User>
  updateProfile: (data: UpdateProfileInput) => Promise<User>
  signOut: (options?: { skipRedirect?: boolean }) => Promise<void>
}

export const AuthContext = createContext<AuthContextType | null>(null)
