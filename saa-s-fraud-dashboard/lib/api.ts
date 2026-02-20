// API service to connect to existing Integrity Command Center backend
// Empty string uses Next.js proxy (no CORS issues)
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || ''

export interface Stats {
  totalTransactions: number
  unusualTransactions: number
  verifiedValid: number
  confirmedFraud: number
  unassigned: number
  totalAlerts: number
}

export interface Alert {
  alertId: string
  agentType: string
  alertType: string
  title: string
  severity: 'low' | 'medium' | 'high' | 'critical'
  riskScore: number
  description: string
  entityId: string
  entityType: string
  status: string
  createdAt: string
}

export interface AlertType {
  alert_type: string
  count: number
  percentage?: number
}

export interface CaseStats {
  total: number
  byStatus: Record<string, number>
}

// API client
class ApiClient {
  private baseUrl: string

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl
  }

  private async fetch<T>(endpoint: string, options?: RequestInit): Promise<T> {
    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
    })

    if (!response.ok) {
      throw new Error(`API error: ${response.statusText}`)
    }

    return response.json()
  }

  // Stats endpoints
  async getStats(): Promise<Stats> {
    return this.fetch<Stats>('/api/stats')
  }

  // Alerts endpoints
  async getRecentAlerts(limit: number = 10): Promise<Alert[]> {
    return this.fetch<Alert[]>(`/api/alerts/recent?limit=${limit}`)
  }

  async getAlertsByTimeRange(hours: number = 24): Promise<Alert[]> {
    return this.fetch<Alert[]>(`/api/alerts/recent?limit=1000`)
  }

  async getAlertTypes(timeRange: string = '24h'): Promise<AlertType[]> {
    const data = await this.fetch<{ topAlertTypes: AlertType[] }>(
      `/api/analytics/alert-types?timeRange=${timeRange}`
    )
    return data.topAlertTypes || []
  }

  // Cases endpoints
  async getCaseStats(): Promise<CaseStats> {
    return this.fetch<CaseStats>('/api/cases/stats')
  }

  // Vendor risk (if endpoint exists)
  async getHighRiskVendors(): Promise<any[]> {
    try {
      return this.fetch<any[]>('/api/vendors/high-risk')
    } catch {
      // Fallback if endpoint doesn't exist
      return []
    }
  }
}

export const apiClient = new ApiClient(API_BASE_URL)

// Helper functions for data transformation
export function calculateFraudRate(stats: Stats): number {
  if (stats.totalTransactions === 0) return 0
  return (stats.unusualTransactions / stats.totalTransactions) * 100
}

export function getSeverityColor(severity: string): string {
  switch (severity.toLowerCase()) {
    case 'critical':
      return 'destructive'
    case 'high':
      return 'warning'
    case 'medium':
      return 'secondary'
    default:
      return 'muted'
  }
}

export function formatAlertType(alertType: string): string {
  return alertType
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}
