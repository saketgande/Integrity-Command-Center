import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { analyticsApi } from '../services/api'
import { 
  BarChart3, 
  TrendingUp, 
  TrendingDown, 
  Activity,
  AlertCircle,
  CheckCircle,
  Clock,
  RefreshCw
} from 'lucide-react'

interface MetricCard {
  title: string
  value: string
  change?: string
  trend?: 'up' | 'down'
  icon: any
  color: string
}

const Analytics = () => {
  const [timeRange, setTimeRange] = useState('24h')

  // Fetch metrics
  const { data: metricsData, refetch: refetchMetrics } = useQuery({
    queryKey: ['analytics', 'metrics', timeRange],
    queryFn: async () => {
      const response = await analyticsApi.getMetrics(timeRange)
      return response.data
    },
    refetchInterval: 30000, // Refresh every 30 seconds
  })

  // Fetch hourly data
  const { data: hourlyResponse } = useQuery({
    queryKey: ['analytics', 'hourly', timeRange],
    queryFn: async () => {
      const response = await analyticsApi.getHourlyData(timeRange)
      return response.data
    },
    refetchInterval: 30000,
  })

  // Fetch alert types
  const { data: alertTypesResponse } = useQuery({
    queryKey: ['analytics', 'alert-types', timeRange],
    queryFn: async () => {
      const response = await analyticsApi.getTopAlertTypes(timeRange)
      return response.data
    },
    refetchInterval: 30000,
  })

  // Fetch verification status
  const { data: verificationResponse } = useQuery({
    queryKey: ['analytics', 'verification'],
    queryFn: async () => {
      const response = await analyticsApi.getVerificationStatus()
      return response.data
    },
    refetchInterval: 30000,
  })

  const metrics = metricsData || {}
  const hourlyData = hourlyResponse?.hourlyData || []
  const topAlertTypes = alertTypesResponse?.topAlertTypes || []
  const verificationStatus = verificationResponse?.verificationStatus || {}

  // Map API response to chart data (API now returns: resolved, critical, open_alerts)
  const chartData = hourlyData.map((item: any) => ({
    hour: item.hour,
    resolved: Number(item.resolved || 0),
    critical: Number(item.critical || 0),
    open: Number(item.open_alerts || 0),
  }))

  const metricCards: MetricCard[] = [
    {
      title: 'Total Transactions',
      value: (metrics.totalTransactions || 0).toLocaleString(),
      icon: Activity,
      color: 'blue'
    },
    {
      title: 'Unusual Transactions',
      value: (metrics.unusualTransactions || 0).toLocaleString(),
      icon: AlertCircle,
      color: 'red'
    },
    {
      title: 'Verified as Valid',
      value: (metrics.verifiedValid || 0).toLocaleString(),
      icon: CheckCircle,
      color: 'green'
    },
    {
      title: 'Avg Processing Time',
      value: `~${Math.round(metrics.avgProcessingSeconds || 0)}s`,
      icon: Clock,
      color: 'purple'
    }
  ]

  const formatHour = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-gray-900">Analytics & Reports</h2>
          <p className="text-gray-600 mt-2">Fraud detection metrics and insights</p>
        </div>
        <div className="flex items-center space-x-3">
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          >
            <option value="24h">Last 24 Hours</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
          </select>
          <button
            onClick={() => refetchMetrics()}
            className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {metricCards.map((metric) => (
          <div key={metric.title} className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <div className={`w-12 h-12 bg-${metric.color}-100 rounded-lg flex items-center justify-center`}>
                <metric.icon className={`w-6 h-6 text-${metric.color}-600`} />
              </div>
              {metric.change && metric.trend && (
                <div className={`flex items-center space-x-1 text-sm font-semibold ${
                  metric.trend === 'up' ? 'text-green-600' : 'text-red-600'
                }`}>
                  {metric.trend === 'up' ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                  <span>{metric.change}</span>
                </div>
              )}
            </div>
            <p className="text-sm font-medium text-gray-600">{metric.title}</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">{metric.value}</p>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Hourly Transaction Chart */}
          <div className="lg:col-span-2 bg-white rounded-xl shadow-sm p-6 border border-gray-100">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-bold text-gray-900">Alert Activity by Hour</h3>
              <p className="text-sm text-gray-600 mt-1">Resolved, Critical, and Open alerts</p>
            </div>
            <div className="flex items-center space-x-4 text-sm">
              <div className="flex items-center">
                <div className="w-3 h-3 rounded-full mr-2" style={{ backgroundColor: '#10b981' }}></div>
                <span className="text-gray-600">Resolved</span>
              </div>
              <div className="flex items-center">
                <div className="w-3 h-3 rounded-full mr-2" style={{ backgroundColor: '#ef4444' }}></div>
                <span className="text-gray-600">Critical</span>
              </div>
              <div className="flex items-center">
                <div className="w-3 h-3 rounded-full mr-2" style={{ backgroundColor: '#f97316' }}></div>
                <span className="text-gray-600">Open</span>
              </div>
            </div>
          </div>
          
          {/* Simple Bar Chart - Horizontal */}
          {chartData.length > 0 ? (
            <div className="space-y-2">
              {chartData.slice(0, 12).reverse().map((data: any, index: number) => {
                const maxValue = Math.max(...chartData.map((d: any) => d.resolved + d.critical + d.open))
                const resolved = Number(data.resolved || 0)
                const critical = Number(data.critical || 0)
                const open = Number(data.open || 0)
                const total = resolved + critical + open
                
                const resolvedPct = maxValue > 0 ? (resolved / maxValue) * 100 : 0
                const criticalPct = maxValue > 0 ? (critical / maxValue) * 100 : 0
                const openPct = maxValue > 0 ? (open / maxValue) * 100 : 0
                
                return (
                  <div key={index} className="flex items-center space-x-3">
                    <span className="text-xs text-gray-600 w-16 text-right font-medium">{formatHour(data.hour)}</span>
                    <div className="flex-1 flex h-8 rounded overflow-hidden" style={{ backgroundColor: '#f3f4f6' }}>
                      {open > 0 && (
                        <div 
                          className="flex items-center justify-center text-white text-xs font-bold transition-all hover:opacity-80"
                          style={{ 
                            width: `${openPct}%`,
                            backgroundColor: '#f97316',
                            minWidth: open > 0 ? '2px' : '0px'
                          }}
                          title={`Open: ${open}`}
                        >
                          {open > 50 ? open : ''}
                        </div>
                      )}
                      {critical > 0 && (
                        <div 
                          className="flex items-center justify-center text-white text-xs font-bold transition-all hover:opacity-80"
                          style={{ 
                            width: `${criticalPct}%`,
                            backgroundColor: '#ef4444',
                            minWidth: critical > 0 ? '2px' : '0px'
                          }}
                          title={`Critical: ${critical}`}
                        >
                          {critical > 20 ? critical : ''}
                        </div>
                      )}
                      {resolved > 0 && (
                        <div 
                          className="flex items-center justify-center text-white text-xs font-bold transition-all hover:opacity-80"
                          style={{ 
                            width: `${resolvedPct}%`,
                            backgroundColor: '#10b981',
                            minWidth: resolved > 0 ? '2px' : '0px'
                          }}
                          title={`Resolved: ${resolved}`}
                        >
                          {resolved > 20 ? resolved : ''}
                        </div>
                      )}
                    </div>
                    <span className="text-xs font-bold text-gray-800 w-16">{total}</span>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-gray-400">
              <p>No data available for the selected time range</p>
            </div>
          )}
        </div>

        {/* Top Alert Types */}
        <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
          <h3 className="text-lg font-bold text-gray-900 mb-6">Top Alert Types</h3>
          {topAlertTypes.length > 0 ? (
            <div className="space-y-4">
              {topAlertTypes.map((alert: any) => (
                <div key={alert.alert_type}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-gray-700 capitalize">
                      {alert.alert_type?.replace(/_/g, ' ')}
                    </span>
                    <span className="text-sm font-bold text-gray-900">{alert.count}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-gradient-to-r from-blue-500 to-blue-600 h-2 rounded-full"
                      style={{ width: `${alert.percentage || 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center text-gray-400 py-8">
              <p>No alert types data available</p>
            </div>
          )}
        </div>
      </div>

      {/* Today's Verification Status */}
      <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-lg font-bold text-gray-900">Today's Verification Status</h3>
            <p className="text-sm text-gray-600 mt-1">Alert verification breakdown</p>
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {/* Verification Circle */}
          <div className="flex items-center justify-center">
            <div className="relative w-40 h-40">
              {/* Simplified donut chart */}
              <svg className="w-full h-full transform -rotate-90">
                <circle
                  cx="80"
                  cy="80"
                  r="70"
                  fill="none"
                  stroke="#E5E7EB"
                  strokeWidth="20"
                />
                <circle
                  cx="80"
                  cy="80"
                  r="70"
                  fill="none"
                  stroke="#3B82F6"
                  strokeWidth="20"
                  strokeDasharray={`${((verificationStatus.verified_valid || 0) / Math.max(verificationStatus.total || 1, 1)) * 440} 440`}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center">
                  <p className="text-2xl font-bold text-gray-900">
                    {Math.round(verificationStatus.verifiedValidPercent || 0)}%
                  </p>
                  <p className="text-xs text-gray-600">Verified</p>
                </div>
              </div>
            </div>
          </div>
          
          {/* Stats */}
          <div className="col-span-3 grid grid-cols-3 gap-6">
            <div className="bg-blue-50 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-medium text-blue-900">Verified as Valid</p>
                <CheckCircle className="w-5 h-5 text-blue-600" />
              </div>
              <p className="text-3xl font-bold text-blue-900">
                {verificationStatus.verified_valid || 0}
              </p>
            </div>
            
            <div className="bg-orange-50 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-medium text-orange-900">Unassigned</p>
                <Clock className="w-5 h-5 text-orange-600" />
              </div>
              <p className="text-3xl font-bold text-orange-900">
                {verificationStatus.unassigned || 0}
              </p>
            </div>
            
            <div className="bg-red-50 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-medium text-red-900">Confirmed Fraud</p>
                <AlertCircle className="w-5 h-5 text-red-600" />
              </div>
              <p className="text-3xl font-bold text-red-900">
                {verificationStatus.confirmed_fraud || 0}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Detection Rate Card */}
      <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl shadow-lg p-8 text-white">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-blue-100 text-sm font-medium mb-2">FRAUD DETECTION RATE</p>
            <p className="text-5xl font-bold">{metrics.fraudRate?.toFixed(2) || '0.00'}%</p>
            <p className="text-blue-100 mt-2">
              {metrics.unusualTransactions || 0} fraudulent out of {metrics.totalTransactions || 0} total transactions
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-6">
            <BarChart3 className="w-16 h-16" />
          </div>
        </div>
      </div>
    </div>
  )
}

export default Analytics
