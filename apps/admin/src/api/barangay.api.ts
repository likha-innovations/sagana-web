import { api } from '@sagana/shared/api/client'
import { createLogger } from '@sagana/shared/lib/logger'
import type {
  BarangayCodeResponse,
  RotateBarangayCodeResponse,
} from '@/types/barangay'

const logger = createLogger('BarangayApi')

export const barangayApi = {
  getCode: async (): Promise<BarangayCodeResponse> => {
    logger.debug('Fetching barangay code')
    return api.get<BarangayCodeResponse>('/barangays/code')
  },
  rotateCode: async (): Promise<RotateBarangayCodeResponse> => {
    logger.info('Rotating barangay code')
    return api.post<RotateBarangayCodeResponse>('/barangays/code/rotate')
  },
}
