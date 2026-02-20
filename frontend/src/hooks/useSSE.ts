import { useEffect, useState, useCallback } from 'react'

interface SSEOptions {
  onMessage?: (event: MessageEvent) => void
  onError?: (error: Event) => void
  onOpen?: () => void
  enabled?: boolean
}

/**
 * Custom hook for Server-Sent Events (SSE) connection
 * 
 * Usage:
 * const { data, status, error } = useSSE('/api/notifications/stream', {
 *   onMessage: (event) => console.log('New notification:', event.data)
 * })
 */
export function useSSE<T = any>(url: string, options: SSEOptions = {}) {
  const [data, setData] = useState<T | null>(null)
  const [status, setStatus] = useState<'connecting' | 'connected' | 'disconnected' | 'error'>('disconnected')
  const [error, setError] = useState<string | null>(null)
  const { onMessage, onError, onOpen, enabled = true } = options

  const connect = useCallback(() => {
    if (!enabled) return null

    setStatus('connecting')
    setError(null)

    const eventSource = new EventSource(url)

    eventSource.onopen = () => {
      console.log(`SSE connected to ${url}`)
      setStatus('connected')
      setError(null)
      onOpen?.()
    }

    eventSource.onmessage = (event) => {
      try {
        const parsedData = JSON.parse(event.data)
        setData(parsedData)
        onMessage?.(event)
      } catch (e) {
        console.error('Error parsing SSE data:', e)
      }
    }

    eventSource.onerror = (err) => {
      console.error('SSE error:', err)
      setStatus('error')
      setError('Connection error')
      onError?.(err)
      
      // Reconnect after 3 seconds
      setTimeout(() => {
        if (eventSource.readyState === EventSource.CLOSED) {
          console.log('Attempting to reconnect SSE...')
          connect()
        }
      }, 3000)
    }

    // Handle specific event types
    eventSource.addEventListener('alert_created', (event) => {
      try {
        const alertData = JSON.parse(event.data)
        console.log('New alert created:', alertData)
        setData(alertData as T)
      } catch (e) {
        console.error('Error parsing alert_created event:', e)
      }
    })

    eventSource.addEventListener('alert_updated', (event) => {
      try {
        const alertData = JSON.parse(event.data)
        console.log('Alert updated:', alertData)
        setData(alertData as T)
      } catch (e) {
        console.error('Error parsing alert_updated event:', e)
      }
    })

    eventSource.addEventListener('narrative_created', (event) => {
      try {
        const narrativeData = JSON.parse(event.data)
        console.log('Narrative created:', narrativeData)
        setData(narrativeData as T)
      } catch (e) {
        console.error('Error parsing narrative_created event:', e)
      }
    })

    eventSource.addEventListener('high_risk_transaction', (event) => {
      try {
        const transactionData = JSON.parse(event.data)
        console.log('High-risk transaction detected:', transactionData)
        setData(transactionData as T)
      } catch (e) {
        console.error('Error parsing high_risk_transaction event:', e)
      }
    })

    return eventSource
  }, [url, enabled, onMessage, onError, onOpen])

  useEffect(() => {
    const eventSource = connect()

    return () => {
      if (eventSource) {
        console.log('Closing SSE connection')
        eventSource.close()
        setStatus('disconnected')
      }
    }
  }, [connect])

  return { data, status, error }
}

/**
 * Hook specifically for alert notifications.
 * Clears in-memory alerts when the stream disconnects so old data doesn't
 * persist or add up when the process is stopped and restarted.
 */
export function useAlertNotifications() {
  const [alerts, setAlerts] = useState<any[]>([])
  const [latestAlert, setLatestAlert] = useState<any | null>(null)

  const { status, error } = useSSE('/api/notifications/stream', {
    onMessage: (event) => {
      if (event.type === 'alert_created' || event.type === 'alert_updated') {
        try {
          const alertData = JSON.parse(event.data)
          setLatestAlert(alertData)
          setAlerts((prev) => [alertData, ...prev].slice(0, 50)) // Keep last 50
        } catch (e) {
          console.error('Error parsing alert notification:', e)
        }
      }
    },
    onOpen: () => {
      console.log('Alert notification stream connected')
    },
  })

  // Clear in-memory alerts when stream disconnects so we don't show or
  // accumulate old data after stopping/restarting the process
  useEffect(() => {
    if (status === 'disconnected' || status === 'error') {
      setAlerts([])
      setLatestAlert(null)
    }
  }, [status])

  return { alerts, latestAlert, status, error }
}

export default useSSE
