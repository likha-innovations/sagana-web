import { createContext } from 'react'
import type { Socket } from 'socket.io-client'

export interface TelemetryPayload {
  machineId: string
  macAddress: string
  name: string
  barangayId: string
  timestamp: string
  bme280?: {
    temp: number
    humidity: number
    pressure: number
  }
  ds18b20?: {
    probe1: number
    probe2: number
    probe3: number
  }
  scd41?: {
    co2: number
  }
  o2?: number
  moisture?: {
    sensor1: number
    sensor2: number
  }
  [key: string]: unknown
}

export interface MachineStatusPayload {
  machineId: string
  macAddress: string
  status: 'active' | 'offline' | 'online'
}

export interface SocketContextType {
  socket: Socket | null
  isConnected: boolean
  lastTelemetry: TelemetryPayload | null
  lastStatus: MachineStatusPayload | null
  lastUpdateTimestamp: number
}

export const SocketContext = createContext<SocketContextType>({
  socket: null,
  isConnected: false,
  lastTelemetry: null,
  lastStatus: null,
  lastUpdateTimestamp: 0,
})
