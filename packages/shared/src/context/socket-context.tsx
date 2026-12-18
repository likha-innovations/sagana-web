import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Socket } from 'socket.io-client'
import { useQueryClient, type QueryKey } from '@tanstack/react-query'
import { connectSocket, disconnectSocket } from '../lib/socket'
import { useAuthContext } from '../hooks/use-auth-context'
import { createLogger } from '../lib/logger'
import {
  SocketContext,
  type MachineStatusPayload,
  type TelemetryPayload,
} from './socket-context-instance'

const logger = createLogger('SocketContext')

export type { MachineStatusPayload, TelemetryPayload }

export interface SocketProviderProps {
  children: ReactNode
  invalidateKeys?: readonly QueryKey[]
}

const EMPTY_KEYS: readonly QueryKey[] = []

export function SocketProvider({ children, invalidateKeys = EMPTY_KEYS }: SocketProviderProps) {
  const queryClient = useQueryClient()
  const { isSignedIn, isLoaded, isPendingPasswordChange } = useAuthContext()
  const [socketState, setSocketState] = useState<Socket | null>(null)
  const [isConnected, setIsConnected] = useState(false)
  const [lastTelemetry, setLastTelemetry] = useState<TelemetryPayload | null>(null)
  const [lastStatus, setLastStatus] = useState<MachineStatusPayload | null>(null)
  const [lastUpdateTimestamp, setLastUpdateTimestamp] = useState<number>(0)
  const invalidateKeysRef = useRef(invalidateKeys)

  useEffect(() => {
    invalidateKeysRef.current = invalidateKeys
  }, [invalidateKeys])

  useEffect(() => {
    if (!isLoaded || !isSignedIn || isPendingPasswordChange) {
      disconnectSocket()
      return
    }

    let isMounted = true
    const socket = connectSocket()

    let lastThrottle = 0
    let throttleTimeout: ReturnType<typeof setTimeout> | null = null

    const invalidateAll = () => {
      for (const queryKey of invalidateKeysRef.current) {
        void queryClient.invalidateQueries({ queryKey })
      }
    }

    const notifyUpdate = () => {
      const now = Date.now()
      if (now - lastThrottle > 2000) {
        lastThrottle = now
        if (isMounted) {
          setLastUpdateTimestamp(now)
          invalidateAll()
        }
      } else if (!throttleTimeout) {
        throttleTimeout = setTimeout(() => {
          throttleTimeout = null
          lastThrottle = Date.now()
          if (isMounted) {
            setLastUpdateTimestamp(Date.now())
            invalidateAll()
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
