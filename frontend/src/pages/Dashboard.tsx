import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { alertsApi, statsApi, analyticsApi } from '../services/api'
import { 
  AlertCircle, 
  Wifi, 
  WifiOff, 
  TrendingUp, 
  FileWarning, 
  ArrowRight,
  Shield,
  Activity,
  CheckCircle,
  XCircle,
  Clock
} from 'lucide-react'
import { useAlertNotifications } from '../hooks/useSSE'

interface Stats {
  totalTransactions: number
  unusualTransactions: number
  verifiedValid: number
  confirmedFraud: number
  unassigned: number
}

const Dashboard = () => {
  const queryClient = useQueryClient()
  const [stats, setStats] = useState<Stats>({
    totalTransactions: 0,
    unusualTransactions: 0,
    verifiedValid: 0,
    confirmedFraud: 0,
    unassigned: 0,
  })

  // Real-time notifications via SSE
  const { latestAlert, status: sseStatus } = useAlertNotifications()

  const { data: recentAlerts } = useQuery({
    queryKey: ['alerts', 'recent'],
    queryFn: async () => {
      const response = await alertsApi.getRecent(10)
      return response.data
    },
    refetchInterval: 30000,
  })

  // Fetch real stats from backend
  const { data: statsData } = useQuery({
    queryKey: ['stats', 'dashboard'],
    queryFn: async () => {
      const response = await statsApi.getDashboardStats()
      return response.data
    },
    refetchInterval: 10000,
  })

  // Fetch fraud types for bar chart
  const { data: fraudTypesData } = useQuery({
    queryKey: ['analytics', 'alert-types', '24h'],
    queryFn: async () => {
      const response = await analyticsApi.getTopAlertTypes('24h')
      return response.data
    },
    refetchInterval: 30000,
  })

  // When new alert received via SSE, invalidate queries to refresh data
  useEffect(() => {
    if (latestAlert) {
      queryClient.invalidateQueries({ queryKey: ['alerts'] })
      queryClient.invalidateQueries({ queryKey: ['stats'] })
      queryClient.invalidateQueries({ queryKey: ['analytics'] })
    }
  }, [latestAlert, queryClient])

  // When SSE reconnects, refetch data
  useEffect(() => {
    if (sseStatus === 'connected') {
      queryClient.invalidateQueries({ queryKey: ['alerts'] })
      queryClient.invalidateQueries({ queryKey: ['stats'] })
      queryClient.invalidateQueries({ queryKey: ['analytics'] })
    }
  }, [sseStatus, queryClient])

  // Update stats when data is fetched
  useEffect(() => {
    if (statsData) {
      setStats({
        totalTransactions: statsData.totalTransactions || 0,
        unusualTransactions: statsData.unusualTransactions || 0,
        verifiedValid: statsData.verifiedValid || 0,
        confirmedFraud: statsData.confirmedFraud || 0,
        unassigned: statsData.unassigned || 0,
      })
    }
  }, [statsData])

  const fraudTypes = fraudTypesData?.topAlertTypes || []
  const fraudRate = stats.totalTransactions > 0 ? (stats.unusualTransactions / stats.totalTransactions * 100).toFixed(1) : '0'

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
              <p className="mt-1 text-sm text-gray-500">Monitor fraud detection and transaction analysis in real-time</p>
            </div>
            
            {/* Connection Status */}
            <div className="flex items-center gap-2 px-4 py-2 bg-white rounded-lg border border-gray-200 shadow-sm">
              {sseStatus === 'connected' ? (
                <>
                  <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
                  <Wifi className="w-4 h-4 text-emerald-600" />
                  <span className="text-sm font-medium text-emerald-700">Live</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-4 h-4 text-gray-400" />
                  <span className="text-sm font-medium text-gray-500">Connecting...</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Metric Cards */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 mb-8">
          {/* Total Transactions */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-emerald-50 rounded-lg">
                <Activity className="w-6 h-6 text-emerald-600" />
              </div>
              <div className="flex items-center text-emerald-600 text-sm font-medium">
                <TrendingUp className="w-4 h-4 mr-1" />
                +12%
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-2xl font-bold text-gray-900">{stats.totalTransactions.toLocaleString()}</p>
              <p className="text-sm text-gray-500">Total Transactions</p>
            </div>
          </div>

          {/* Flagged Transactions */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-orange-50 rounded-lg">
                <AlertCircle className="w-6 h-6 text-orange-600" />
              </div>
              <div className="flex items-center text-orange-600 text-sm font-medium">
                {fraudRate}%
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-2xl font-bold text-gray-900">{stats.unusualTransactions.toLocaleString()}</p>
              <p className="text-sm text-gray-500">Flagged Transactions</p>
            </div>
          </div>

          {/* Confirmed Fraud */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-red-50 rounded-lg">
                <XCircle className="w-6 h-6 text-red-600" />
              </div>
              <div className="flex items-center text-red-600 text-sm font-medium">
                Critical
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-2xl font-bold text-gray-900">{stats.confirmedFraud.toLocaleString()}</p>
              <p className="text-sm text-gray-500">Confirmed Fraud</p>
            </div>
          </div>

          {/* Pending Review */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-blue-50 rounded-lg">
                <Clock className="w-6 h-6 text-blue-600" />
              </div>
              <div className="flex items-center text-blue-600 text-sm font-medium">
                Pending
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-2xl font-bold text-gray-900">{stats.unassigned.toLocaleString()}</p>
              <p className="text-sm text-gray-500">Awaiting Review</p>
            </div>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          {/* Fraud Analytics Chart */}
          <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-gray-900">Fraud Detection Analytics</h3>
              <span className="inline-flex items-center gap-2 text-sm text-emerald-600 font-medium">
                <div className="w-2 h-2 bg-emerald-500 rounded-full"></div>
                Last 24 Hours
              </span>
            </div>
            
            {/* Bar Chart */}
            <div className="space-y-4">
              {fraudTypes.length > 0 ? (
                fraudTypes.slice(0, 7).map((type: any, index: number) => {
                  const maxCount = Math.max(...fraudTypes.map((t: any) => t.count))
                  const percentage = (type.count / maxCount) * 100
                  
                  return (
                    <div key={index} className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-gray-700">{type.alertType}</span>
                        <span className="text-gray-900 font-semibold">{type.count}</span>
                      </div>
                      <div className="w-full bg-gray-100 rounded-full h-3 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-emerald-500 to-emerald-600 rounded-full transition-all duration-500"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  )
                })
              ) : (
                <div className="text-center py-12 text-gray-400">
                  <Activity className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>No fraud data available</p>
                </div>
              )}
            </div>

            {/* Average & Peak */}
            {fraudTypes.length > 0 && (
              <div className="flex items-center justify-between mt-6 pt-6 border-t border-gray-100">
                <div className="text-sm">
                  <span className="text-gray-500">Average: </span>
                  <span className="font-semibold text-gray-900">
                    {(fraudTypes.reduce((sum: number, t: any) => sum + t.count, 0) / fraudTypes.length).toFixed(0)}
                  </span>
                </div>
                <div className="text-sm">
                  <span className="text-gray-500">Peak: </span>
                  <span className="font-semibold text-gray-900">
                    {Math.max(...fraudTypes.map((t: any) => t.count))}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Recent Alerts Sidebar */}
          <div className="space-y-6">
            {/* Quick Actions */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
              <div className="space-y-3">
                <Link
                  to="/fraud-transactions"
                  className="flex items-center justify-between p-3 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-emerald-500 rounded-lg">
                      <Shield className="w-4 h-4 text-white" />
                    </div>
                    <span className="text-sm font-medium text-gray-900">View Fraud Transactions</span>
                  </div>
                  <ArrowRight className="w-4 h-4 text-emerald-600 group-hover:translate-x-1 transition-transform" />
                </Link>

                <Link
                  to="/cases"
                  className="flex items-center justify-between p-3 rounded-lg bg-gray-50 border border-gray-200 hover:bg-gray-100 transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-gray-500 rounded-lg">
                      <FileWarning className="w-4 h-4 text-white" />
                    </div>
                    <span className="text-sm font-medium text-gray-900">Manage Cases</span>
                  </div>
                  <ArrowRight className="w-4 h-4 text-gray-600 group-hover:translate-x-1 transition-transform" />
                </Link>
              </div>
            </div>

            {/* Recent Alerts */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent Alerts</h3>
              <div className="space-y-3">
                {recentAlerts && recentAlerts.slice(0, 5).map((alert: any) => (
                  <div key={alert.alertId} className="flex items-start gap-3 p-3 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors">
                    <div className={`p-2 rounded-lg ${
                      alert.severity === 'critical' ? 'bg-red-100' :
                      alert.severity === 'high' ? 'bg-orange-100' :
                      'bg-yellow-100'
                    }`}>
                      <AlertCircle className={`w-4 h-4 ${
                        alert.severity === 'critical' ? 'text-red-600' :
                        alert.severity === 'high' ? 'text-orange-600' :
                        'text-yellow-600'
                      }`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{alert.alertType}</p>
                      <p className="text-xs text-gray-500 mt-1">Score: {alert.riskScore}</p>
                    </div>
                  </div>
                ))}
                {(!recentAlerts || recentAlerts.length === 0) && (
                  <div className="text-center py-6 text-gray-400">
                    <CheckCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No recent alerts</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Transaction Overview */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-6">Transaction Distribution</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Pie Chart Visual */}
            <div className="flex items-center justify-center">
              <div className="relative w-48 h-48">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                  {(() => {
                    const total = stats.totalTransactions
                    const flagged = stats.unusualTransactions
                    const clean = total - flagged
                    const flaggedPercent = total > 0 ? (flagged / total) * 100 : 0
                    const cleanPercent = total > 0 ? (clean / total) * 100 : 100
                    
                    const radius = 40
                    const circumference = 2 * Math.PI * radius
                    const flaggedDash = (flaggedPercent / 100) * circumference
                    const cleanDash = (cleanPercent / 100) * circumference
                    
                    return (
                      <>
                        <circle
                          cx="50"
                          cy="50"
                          r={radius}
                          fill="none"
                          stroke="#10b981"
                          strokeWidth="20"
                          strokeDasharray={`${cleanDash} ${circumference}`}
                          strokeDashoffset="0"
                        />
                        <circle
                          cx="50"
                          cy="50"
                          r={radius}
                          fill="none"
                          stroke="#f97316"
                          strokeWidth="20"
                          strokeDasharray={`${flaggedDash} ${circumference}`}
                          strokeDashoffset={`-${cleanDash}`}
                        />
                      </>
                    )
                  })()}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <div className="text-3xl font-bold text-gray-900">{stats.totalTransactions.toLocaleString()}</div>
                  <div className="text-sm text-gray-500">Total</div>
                </div>
              </div>
            </div>

            {/* Legend */}
            <div className="flex flex-col justify-center space-y-4">
              <div className="flex items-center justify-between p-4 bg-emerald-50 rounded-lg border border-emerald-200">
                <div className="flex items-center gap-3">
                  <div className="w-4 h-4 rounded-full bg-emerald-500"></div>
                  <span className="text-sm font-medium text-gray-700">Clean Transactions</span>
                </div>
                <span className="text-lg font-bold text-gray-900">
                  {(stats.totalTransactions - stats.unusualTransactions).toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between p-4 bg-orange-50 rounded-lg border border-orange-200">
                <div className="flex items-center gap-3">
                  <div className="w-4 h-4 rounded-full bg-orange-500"></div>
                  <span className="text-sm font-medium text-gray-700">Flagged Transactions</span>
                </div>
                <span className="text-lg font-bold text-gray-900">
                  {stats.unusualTransactions.toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Dashboard
