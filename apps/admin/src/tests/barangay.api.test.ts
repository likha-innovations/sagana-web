import { barangayApi } from '@/api/barangay.api'
import { api } from '@sagana/shared/api/client'

jest.mock('@sagana/shared/api/client', () => ({
  api: {
    get: jest.fn(),
    post: jest.fn(),
  },
}))

describe('barangay.api', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('fetches current barangay code from GET /barangays/code', async () => {
    jest.mocked(api.get).mockResolvedValueOnce({ code: 'X4XIOQ' })

    const res = await barangayApi.getCode()
    expect(api.get).toHaveBeenCalledWith('/barangays/code')
    expect(res).toEqual({ code: 'X4XIOQ' })
  })

  it('rotates barangay code via POST /barangays/code/rotate', async () => {
    jest.mocked(api.post).mockResolvedValueOnce({ code: 'K9M2P4' })

    const res = await barangayApi.rotateCode()
    expect(api.post).toHaveBeenCalledWith('/barangays/code/rotate')
    expect(res).toEqual({ code: 'K9M2P4' })
  })
})
