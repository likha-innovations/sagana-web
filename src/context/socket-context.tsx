import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { Socket } from 'socket.io-client'
import { useQueryClient } from '@tanstack/react-query'
import { connectSocket, disconnectSocket } from '@/lib/socket'
import { useAuthContext } from './auth-context'
import { createLogger } from '@/lib/logger'
import { machineKeys } from '@/hooks/use-machines'
import { batchKeys } from '@/hooks/use-batches'
import { dashboardKeys } from '@/hooks/use-dashboard-data'
import { operatorKeys } from '@/hooks/use-operators'

const logger = createLogger('SocketContext')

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

interface SocketContextType {
  socket: Socket | null
  isConnected: boolean
  lastTelemetry: TelemetryPayload | null
  lastStatus: MachineStatusPayload | null
  lastUpdateTimestamp: number
}

const SocketContext = createContext<SocketContextType>({
  socket: null,
  isConnected: false,
  lastTelemetry: null,
  lastStatus: null,
  lastUpdateTimestamp: 0,
})

export function SocketProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const { isSignedIn, isLoaded, isPendingPasswordChange } = useAuthContext()
  const [socketState, setSocketState] = useState<Socket | null>(null)
  const [isConnected, setIsConnected] = useState(false)
  const [lastTelemetry, setLastTelemetry] = useState<TelemetryPayload | null>(null)
  const [lastStatus, setLastStatus] = useState<MachineStatusPayload | null>(null)
  const [lastUpdateTimestamp, setLastUpdateTimestamp] = useState<number>(0)

  useEffect(() => {
    if (!isLoaded || !isSignedIn || isPendingPasswordChange) {
      disconnectSocket()
      return
    }

    let isMounted = true
    const socket = connectSocket()

    let lastThrottle = 0
    let throttleTimeout: ReturnType<typeof setTimeout> | null = null

    const notifyUpdate = () => {
      const now = Date.now()
      if (now - lastThrottle > 2000) {
        lastThrottle = now
        if (isMounted) {
          setLastUpdateTimestamp(now)
          void queryClient.invalidateQueries({ queryKey: machineKeys.all })
          void queryClient.invalidateQueries({ queryKey: batchKeys.all })
          void queryClient.invalidateQueries({ queryKey: dashboardKeys.all })
          void queryClient.invalidateQueries({ queryKey: operatorKeys.all })
        }
      } else if (!throttleTimeout) {
        throttleTimeout = setTimeout(() => {
          throttleTimeout = null
          lastThrottle = Date.now()
          if (isMounted) {
            setLastUpdateTimestamp(Date.now())
            void queryClient.invalidateQueries({ queryKey: machineKeys.all })
            void queryClient.invalidateQueries({ queryKey: batchKeys.all })
            void queryClient.invalidateQueries({ queryKey: dashboardKeys.all })
            void queryClient.invalidateQueries({ queryKey: operatorKeys.all })
          }
        }, 2000)
      }
    }

    const handleConnect = () => {
      if (isMounted) {
        setSocketState(socket)
        setIsConnected(true)
        logger.info(`WebSocket connected (id: ${socket.id})`)
        notifyUpdate()
      }
    }

    const handleDisconnect = (reason: string) => {
      if (isMounted) {
        setIsConnected(false)
        logger.warn(`WebSocket disconnected: ${reason}`)
      }
    }

    const handleConnectError = (err: Error) => {
      logger.warn(`WebSocket connect_error: ${err.message}`)
    }

    const handleTelemetry = (data: TelemetryPayload) => {
      if (isMounted) {
        setLastTelemetry(data)
        notifyUpdate()
      }
    }

    const handleStatus = (data: MachineStatusPayload) => {
      if (isMounted) {
        logger.info(`📥 Received status event: ${data.macAddress} → ${data.status}`)
        setLastStatus(data)
        notifyUpdate()
      }
    }

    const handleRealtimeDomainUpdate = (eventName: string) => {
      if (isMounted) {
        logger.info(`📥 Received ${eventName} event → triggering data refresh`)
        notifyUpdate()
      }
    }

    const handleMachineAdded = () => handleRealtimeDomainUpdate('machine_added')
    const handleMachineUpdated = () => handleRealtimeDomainUpdate('machine_updated')
    const handleMachineRemoved = () => handleRealtimeDomainUpdate('machine_removed')
    const handleAutomationLog = () => handleRealtimeDomainUpdate('automation_log')
    const handleNotification = () => handleRealtimeDomainUpdate('notification')
    const handleDashboardUpdate = () => handleRealtimeDomainUpdate('dashboard:update')

    socket.on('connect', handleConnect)
    socket.on('disconnect', handleDisconnect)
    socket.on('connect_error', handleConnectError)
    socket.on('telemetry', handleTelemetry)
    socket.on('status', handleStatus)
    socket.on('machine_added', handleMachineAdded)
    socket.on('machine_updated', handleMachineUpdated)
    socket.on('machine_removed', handleMachineRemoved)
    socket.on('automation_log', handleAutomationLog)
    socket.on('notification', handleNotification)
    socket.on('dashboard:update', handleDashboardUpdate)

    return () => {
      isMounted = false
      if (throttleTimeout) clearTimeout(throttleTimeout)
      socket.off('connect', handleConnect)
      socket.off('disconnect', handleDisconnect)
      socket.off('connect_error', handleConnectError)
      socket.off('telemetry', handleTelemetry)
      socket.off('status', handleStatus)
      socket.off('machine_added', handleMachineAdded)
      socket.off('machine_updated', handleMachineUpdated)
      socket.off('machine_removed', handleMachineRemoved)
      socket.off('automation_log', handleAutomationLog)
      socket.off('notification', handleNotification)
      socket.off('dashboard:update', handleDashboardUpdate)
    }
  }, [isLoaded, isSignedIn, isPendingPasswordChange, queryClient])

  return (
    <SocketContext.Provider
      value={{
        socket: isSignedIn ? socketState : null,
        isConnected: isSignedIn ? isConnected : false,
        lastTelemetry,
        lastStatus,
        lastUpdateTimestamp,
      }}
    >
      {children}
    </SocketContext.Provider>
  )
}

export function useSocketContext() {
  return useContext(SocketContext)
}
