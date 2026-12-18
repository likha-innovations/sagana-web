import { useContext } from 'react'
import { SocketContext } from '../context/socket-context-instance'

export function useSocketContext() {
  return useContext(SocketContext)
}
