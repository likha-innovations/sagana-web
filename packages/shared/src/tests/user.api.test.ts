import { api } from '../api/client'
import { userApi } from '../api/user.api'
import { updateProfileSchema, changeAdminPasswordSchema } from '../types/auth'

jest.mock('../api/client', () => ({
  api: {
    get: jest.fn(),
    patch: jest.fn(),
    post: jest.fn(),
  },
}))

describe('user.api & updateProfileSchema', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('sends firstName and lastName to PATCH /me', async () => {
    const updatedUser = {
      id: 'user_1',
      fullName: 'Maria Santos',
      email: 'maria@example.com',
      role: 'admin',
      status: 'active',
    }
    jest.mocked(api.patch).mockResolvedValueOnce(updatedUser)

    const result = await userApi.updateProfile({
      firstName: 'Maria',
      lastName: 'Santos',
    })

    expect(api.patch).toHaveBeenCalledWith('/me', {
      firstName: 'Maria',
      lastName: 'Santos',
    })
    expect(result).toEqual(updatedUser)
  })

  it('validates firstName and lastName length to match backend DTO', () => {
    expect(
      updateProfileSchema.safeParse({ firstName: 'Maria', lastName: 'Santos' }).success
    ).toBe(true)
    expect(
      updateProfileSchema.safeParse({ firstName: 'M', lastName: 'Santos' }).success
    ).toBe(false)
    expect(
      updateProfileSchema.safeParse({ firstName: 'Maria', lastName: '' }).success
    ).toBe(false)
  })

  it('sends newPassword to POST /admin/change-password', async () => {
    const activatedAdmin = {
      id: 'user_1',
      fullName: 'Maria Santos',
      email: 'maria@example.com',
      role: 'admin',
      status: 'active',
    }
    jest.mocked(api.post).mockResolvedValueOnce(activatedAdmin)

    const result = await userApi.changeAdminPassword({
      newPassword: 'NewStrongPassword123!',
    })

    expect(api.post).toHaveBeenCalledWith('/admin/change-password', {
      newPassword: 'NewStrongPassword123!',
    })
    expect(result).toEqual(activatedAdmin)
  })

  it('validates changeAdminPasswordSchema to match backend DTO', () => {
    expect(
      changeAdminPasswordSchema.safeParse({
        newPassword: 'NewStrongPassword123!',
      }).success
    ).toBe(true)
    expect(
      changeAdminPasswordSchema.safeParse({
        currentPassword: 'TempPass123!',
        newPassword: 'NewStrongPassword123!',
      }).success
    ).toBe(true)
    expect(
      changeAdminPasswordSchema.safeParse({
        currentPassword: '',
        newPassword: 'NewStrongPassword123!',
      }).success
    ).toBe(false)
    expect(
      changeAdminPasswordSchema.safeParse({
        newPassword: 'short',
      }).success
    ).toBe(false)
  })
})
