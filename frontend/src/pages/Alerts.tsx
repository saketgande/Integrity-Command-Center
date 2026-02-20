import { useState, useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { alertsApi } from '../services/api'
import { useAlertNotifications } from '../hooks/useSSE'
import { 
  AlertTriangle, 
  RefreshCw,
  ChevronDown,
  ChevronUp,
  DollarSign,
  Building,
  User,
  Brain,
  Shield,
  Activity,
  AlertCircle
} from 'lucide-react'

interface GroupedTransaction {
  transactionId: string
  alertCount: number
  maxRiskScore: number
  severities: string
  alertTypes: string
  latestAlertTime: string
  firstAlertTime: string
  invoiceNumber: string
  amount: number
  currency: string
  transactionType: string
  transactionStatus: string
  vendorName: string
  employeeName: string
  overallSeverity: 'critical' | 'high' | 'medium' | 'low'
}

interface Alert {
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
  narrative?: string
  narrativeGeneratedBy?: string
}

const Alerts = () => {
  const queryClient = useQueryClient()
  const [expandedTransactions, setExpandedTransactions] = useState<Set<string>>(new Set())
  const [expandedNarratives, setExpandedNarratives] = useState<Set<string>>(new Set())

  // Real-time notifications via SSE
  const { latestAlert, status: sseStatus } = useAlertNotifications()

  // Fetch grouped transactions
  const { data: groupedData, isLoading, refetch } = useQuery({
    queryKey: ['alerts', 'grouped'],
    queryFn: async () => {
      const response = await alertsApi.getGroupedByTransaction(100)
      return response.data as GroupedTransaction[]
    },
    refetchInterval: 60000,
    refetchIntervalInBackground: false,
  })

  // Fetch overall stats
  const { data: statsData } = useQuery({
    queryKey: ['alerts', 'stats'],
    queryFn: async () => {
      const response = await alertsApi.getGroupedStats()
      return response.data as {
        flaggedTransactions: number
        totalAlerts: number
        criticalCount: number
        highCount: number
      }
    },
    refetchInterval: 60000,
    refetchIntervalInBackground: false,
  })

  const [transactionAlerts, setTransactionAlerts] = useState<Record<string, Alert[]>>({})

  // Invalidate queries when new alert received via SSE
  useEffect(() => {
    if (latestAlert) {
      queryClient.invalidateQueries({ queryKey: ['alerts'] })
    }
  }, [latestAlert, queryClient])

  // When SSE reconnects, refetch data
  useEffect(() => {
    if (sseStatus === 'connected') {
      queryClient.invalidateQueries({ queryKey: ['alerts'] })
    }
  }, [sseStatus, queryClient])

  const toggleTransaction = async (transactionId: string) => {
    const newExpanded = new Set(expandedTransactions)
    
    if (newExpanded.has(transactionId)) {
      newExpanded.delete(transactionId)
    } else {
      newExpanded.add(transactionId)
      
      // Fetch alerts for this transaction if not already loaded
      if (!transactionAlerts[transactionId]) {
        try {
          const response = await alertsApi.getByTransaction(transactionId)
          setTransactionAlerts(prev => ({
            ...prev,
            [transactionId]: response.data
          }))
        } catch (error) {
          console.error('Failed to fetch alerts:', error)
        }
      }
    }
    
    setExpandedTransactions(newExpanded)
  }

  const toggleNarrative = (alertId: string) => {
    const newExpanded = new Set(expandedNarratives)
    if (newExpanded.has(alertId)) {
      newExpanded.delete(alertId)
    } else {
      newExpanded.add(alertId)
    }
    setExpandedNarratives(newExpanded)
  }

  const getSeverityColor = (severity: string) => {
    switch (severity.toLowerCase()) {
      case 'critical':
        return { bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-700', badge: 'bg-red-100 text-red-800' }
      case 'high':
        return { bg: 'bg-orange-50', border: 'border-orange-200', text: 'text-orange-700', badge: 'bg-orange-100 text-orange-800' }
      case 'medium':
        return { bg: 'bg-yellow-50', border: 'border-yellow-200', text: 'text-yellow-700', badge: 'bg-yellow-100 text-yellow-800' }
      default:
        return { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-700', badge: 'bg-blue-100 text-blue-800' }
    }
  }

  const transactions = groupedData || []
  const totalTransactions = statsData?.flaggedTransactions || transactions.length
  const totalViolations = statsData?.totalAlerts || transactions.reduce((sum, t) => sum + t.alertCount, 0)

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Fraud Alerts</h1>
              <p className="mt-1 text-sm text-gray-500">
                {totalTransactions} flagged transactions • {totalViolations} total alerts
              </p>
            </div>
            
            <div className="flex items-center gap-3">
              <button
                onClick={() => refetch()}
                className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors shadow-sm"
              >
                <RefreshCw className="w-4 h-4 text-gray-600" />
                <span className="text-sm font-medium text-gray-700">Refresh</span>
              </button>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-orange-50 rounded-lg">
                <AlertTriangle className="w-5 h-5 text-orange-600" />
              </div>
              <p className="text-sm text-gray-500">Total Flagged</p>
            </div>
            <p className="text-2xl font-bold text-gray-900">{totalTransactions}</p>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-red-50 rounded-lg">
                <AlertCircle className="w-5 h-5 text-red-600" />
              </div>
              <p className="text-sm text-gray-500">Critical Alerts</p>
            </div>
            <p className="text-2xl font-bold text-gray-900">{statsData?.criticalCount || 0}</p>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-blue-50 rounded-lg">
                <Activity className="w-5 h-5 text-blue-600" />
              </div>
              <p className="text-sm text-gray-500">Total Violations</p>
            </div>
            <p className="text-2xl font-bold text-gray-900">{totalViolations}</p>
          </div>
        </div>

        {/* Alerts List */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900">Flagged Transactions</h3>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <RefreshCw className="w-8 h-8 text-gray-400 animate-spin" />
            </div>
          ) : transactions.length === 0 ? (
            <div className="text-center py-12">
              <Shield className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">No alerts found</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {transactions.map((transaction) => {
                const isExpanded = expandedTransactions.has(transaction.transactionId)
                const alerts = transactionAlerts[transaction.transactionId] || []
                const colors = getSeverityColor(transaction.overallSeverity)

                return (
                  <div key={transaction.transactionId} className="hover:bg-gray-50 transition-colors">
                    {/* Transaction Summary */}
                    <div
                      className="px-6 py-4 cursor-pointer"
                      onClick={() => toggleTransaction(transaction.transactionId)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4 flex-1">
                          {/* Expand Icon */}
                          <div className="flex-shrink-0">
                            {isExpanded ? (
                              <ChevronUp className="w-5 h-5 text-gray-400" />
                            ) : (
                              <ChevronDown className="w-5 h-5 text-gray-400" />
                            )}
                          </div>

                          {/* Transaction Info */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-3 mb-2">
                              <span className="text-sm font-semibold text-gray-900">
                                {transaction.invoiceNumber}
                              </span>
                              <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${colors.badge}`}>
                                {transaction.overallSeverity}
                              </span>
                              <span className="text-xs text-gray-500">
                                {transaction.alertCount} {transaction.alertCount === 1 ? 'alert' : 'alerts'}
                              </span>
                            </div>
                            <div className="flex items-center gap-4 text-sm text-gray-600">
                              <span className="flex items-center gap-1">
                                <DollarSign className="w-4 h-4" />
                                {transaction.currency} {transaction.amount.toLocaleString()}
                              </span>
                              <span className="flex items-center gap-1">
                                <Building className="w-4 h-4" />
                                {transaction.vendorName}
                              </span>
                              <span className="flex items-center gap-1">
                                <User className="w-4 h-4" />
                                {transaction.employeeName}
                              </span>
                            </div>
                          </div>

                          {/* Risk Score */}
                          <div className="flex-shrink-0">
                            <div className="text-right">
                              <p className="text-2xl font-bold text-gray-900">
                                {Math.round(transaction.maxRiskScore)}
                              </p>
                              <p className="text-xs text-gray-500">Risk Score</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Expanded Alert Details */}
                    {isExpanded && (
                      <div className="px-6 pb-6 pt-2">
                        <div className="pl-9 space-y-3">
                          {alerts.length === 0 ? (
                            <div className="flex items-center justify-center py-4 text-gray-400">
                              <RefreshCw className="w-5 h-5 animate-spin mr-2" />
                              Loading alerts...
                            </div>
                          ) : (
                            alerts.map((alert) => {
                              const alertColors = getSeverityColor(alert.severity)
                              const isNarrativeExpanded = expandedNarratives.has(alert.alertId)

                              return (
                                <div
                                  key={alert.alertId}
                                  className={`p-4 rounded-lg border ${alertColors.border} ${alertColors.bg}`}
                                >
                                  <div className="flex items-start justify-between mb-2">
                                    <div className="flex-1">
                                      <div className="flex items-center gap-2 mb-1">
                                        <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${alertColors.badge}`}>
                                          {alert.severity}
                                        </span>
                                        <span className="text-sm font-semibold text-gray-900">
                                          {alert.title}
                                        </span>
                                      </div>
                                      <p className="text-sm text-gray-600 mb-2">{alert.description}</p>
                                      <div className="flex items-center gap-4 text-xs text-gray-500">
                                        <span>Agent: {alert.agentType}</span>
                                        <span>Type: {alert.alertType}</span>
                                        <span>Score: {alert.riskScore}</span>
                                      </div>
                                    </div>
                                  </div>

                                  {/* AI Narrative */}
                                  {alert.narrative && (
                                    <div className="mt-3 pt-3 border-t border-gray-200">
                                      <button
                                        onClick={() => toggleNarrative(alert.alertId)}
                                        className="flex items-center gap-2 text-sm font-medium text-emerald-700 hover:text-emerald-800"
                                      >
                                        <Brain className="w-4 h-4" />
                                        AI Analysis
                                        {isNarrativeExpanded ? (
                                          <ChevronUp className="w-4 h-4" />
                                        ) : (
                                          <ChevronDown className="w-4 h-4" />
                                        )}
                                      </button>
                                      {isNarrativeExpanded && (
                                        <div className="mt-2 p-3 bg-white rounded-lg text-sm text-gray-700 border border-gray-200">
                                          {alert.narrative}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              )
                            })
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default Alerts
