import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Add token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Alert types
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
  ruleViolations: Record<string, any>
  status: 'open' | 'investigating' | 'resolved' | 'false_positive'
  assignedTo?: string
  createdAt: string
  updatedAt?: string
}

export interface Case {
  caseId: string
  alertIds: string[]
  title: string
  status: string
  priority: string
  assignedTo: string
  createdAt: string
  narrative?: string
}

export interface Transaction {
  transactionId: string
  transactionType: string
  invoiceNumber: string
  amount: number
  currency: string
  vendorId: string
  employeeId: string
  status: string
  createdAt: string
}

// API Methods
export const alertsApi = {
  getAll: () => api.get<Alert[]>('/alerts'),
  getById: (id: string) => api.get<Alert>(`/alerts/${id}`),
  getRecent: (limit: number = 50) => api.get<Alert[]>(`/alerts/recent?limit=${limit}`),
  getBySeverity: (severity: string) => api.get<Alert[]>(`/alerts/severity/${severity}`),
  getGroupedByTransaction: (limit: number = 100, dataType?: 'structured' | 'unstructured') =>
    api.get(`/alerts/grouped-by-transaction`, { params: { limit, ...(dataType && { dataType }) } }),
  getGroupedStats: () => api.get(`/alerts/grouped-stats`),
  getByTransaction: (transactionId: string) => api.get(`/alerts/by-transaction/${transactionId}`),
  updateStatus: (id: string, status: string) => api.patch(`/alerts/${id}/status`, { status }),
}

export const casesApi = {
  getAll: (status?: string, offset?: number, limit?: number) => 
    api.get('/cases', { params: { status: status || 'all', offset: offset || 0, limit: limit || 50 } }),
  getById: (id: string) => api.get(`/cases/${id}`),
  getStats: () => api.get('/cases/stats'),
  create: (data: Partial<Case>) => api.post<Case>('/cases', data),
  update: (id: string, data: Partial<Case>) => api.put<Case>(`/cases/${id}`, data),
  assign: (caseId: string, assignToId: string, assignedById?: string) => 
    api.post(`/cases/${caseId}/assign`, { assignToId, assignedById }),
  updateStatus: (caseId: string, status: string) => 
    api.put(`/cases/${caseId}/status`, { status }),
}

export interface Employee {
  employeeId: string
  employeeCode: string
  firstName: string
  lastName: string
  fullName: string
  email: string
  department: string
  position: string
  status: string
}

export const employeesApi = {
  getAll: () => api.get('/employees'),
  getFraudAnalysts: () => api.get('/employees/fraud-analysts'),
  getById: (id: string) => api.get(`/employees/${id}`),
}

export interface FraudDetailTransaction {
  transactionId: string
  transactionType: string
  invoiceNumber: string | null
  amount: number
  currency: string
  description: string | null
  category: string | null
  transactionStatus: string
  createdAt: string
  approvedAt: string | null
  metadata: Record<string, unknown> | null
  vendorId: string | null
  vendorName: string | null
  vendorCode: string | null
  employeeId: string | null
  employeeName: string | null
  employeeDepartment: string | null
  createdByName: string | null
  approvedByName: string | null
}

export interface FraudDetailAlert {
  alertId: string
  agentType: string
  alertType: string
  title: string
  severity: string
  riskScore: number
  description: string | null
  ruleViolations: Record<string, unknown> | null
  status: string
  createdAt: string
  narrative: string | null
  narrativeGeneratedBy: string | null
}

export interface FraudDetailDocument {
  documentId: string
  fileName: string
  fileType: string | null
  fileSize: number | null
  extractedText: string | null
  ocrStatus: string | null
  createdAt: string
}

export interface CompositeScore {
  score: number
  severity: string
  breakdown: {
    criticalScore: number
    highRiskScore: number
    mlAnomalyScore: number
    predictiveScore: number
    baseScore: number
    bonusPoints: number
    detectionCount: number
    hasCriticalFraud: boolean
    ruleAndMlAgreement: boolean
  }
}

export interface FraudDetailResponse {
  transaction: FraudDetailTransaction
  alerts: FraudDetailAlert[]
  documents: FraudDetailDocument[]
  compositeScore?: CompositeScore
}

export const transactionsApi = {
  getById: (id: string) => api.get<Transaction>(`/transactions/${id}`),
  getRecent: (limit: number = 100) => api.get<Transaction[]>(`/transactions/recent?limit=${limit}`),
  getFraudDetail: (id: string) => api.get<FraudDetailResponse>(`/transactions/${id}/fraud-detail`),
  getDocumentOnlyList: (limit: number = 200) =>
    api.get<GroupedTransactionItem[]>(`/transactions/document-only-list`, { params: { limit } }),
}

export interface GroupedTransactionItem {
  transactionId: string
  alertCount?: number
  maxRiskScore?: number
  severities?: string
  alertTypes?: string
  latestAlertTime?: string
  firstAlertTime?: string
  invoiceNumber?: string | null
  amount?: number | null
  currency?: string
  transactionType?: string
  transactionStatus?: string
  vendorName?: string | null
  employeeName?: string | null
  overallSeverity?: string
}

export const analyticsApi = {
  getMetrics: (timeRange?: string) => 
    api.get('/analytics/metrics', { params: { timeRange: timeRange || '24h' } }),
  getHourlyData: (timeRange?: string) => 
    api.get('/analytics/hourly', { params: { timeRange: timeRange || '24h' } }),
  getTopAlertTypes: (timeRange?: string) => 
    api.get('/analytics/alert-types', { params: { timeRange: timeRange || '24h' } }),
  getVerificationStatus: () => api.get('/analytics/verification-status'),
  getTrends: (timeRange?: string) => 
    api.get('/analytics/trends', { params: { timeRange: timeRange || '7d' } }),
}

export const statsApi = {
  getDashboardStats: () => api.get('/stats'),
}

export default api
