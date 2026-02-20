import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { casesApi, employeesApi, type Employee } from '../services/api'
import { 
  Briefcase, 
  Search, 
  Filter, 
  User, 
  Clock,
  CheckCircle,
  AlertCircle,
  Eye,
  FileText,
  RefreshCw,
  UserPlus
} from 'lucide-react'

interface Case {
  case_id: string
  case_number: string
  title: string
  description: string
  status: string
  priority: number
  assigned_to: string | null
  assigned_to_name?: string
  case_type?: string
  narrative: string
  created_at: string
  updated_at: string
  alert_count: number
  critical_alerts: number
  high_alerts: number
  assignment_reason?: string
  specialization_type?: string
}

const Cases = () => {
  const [filter, setFilter] = useState<string>('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [assigningCaseId, setAssigningCaseId] = useState<string | null>(null)
  const queryClient = useQueryClient()

  // Fetch cases from API
  const { data: casesData, isLoading, refetch } = useQuery({
    queryKey: ['cases', filter],
    queryFn: async () => {
      const response = await casesApi.getAll(filter, 0, 100)
      return response.data
    },
    refetchInterval: 10000, // Refetch every 10 seconds
    refetchIntervalInBackground: true, // Keep refetching even when tab is not active
  })

  // Fetch fraud analysts
  const { data: analystsData } = useQuery({
    queryKey: ['fraud-analysts'],
    queryFn: async () => {
      const response = await employeesApi.getFraudAnalysts()
      return response.data
    },
  })

  // Assignment mutation
  const assignMutation = useMutation({
    mutationFn: ({ caseId, analystId }: { caseId: string; analystId: string }) =>
      casesApi.assign(caseId, analystId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cases'] })
      queryClient.invalidateQueries({ queryKey: ['cases', 'stats'] })
      setAssigningCaseId(null)
    },
  })

  // Fetch case stats
  const { data: statsData } = useQuery({
    queryKey: ['cases', 'stats'],
    queryFn: async () => {
      const response = await casesApi.getStats()
      return response.data
    },
    refetchInterval: 10000,
    refetchIntervalInBackground: true,
  })

  const cases: Case[] = casesData?.cases || []
  const stats = statsData || {}

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'open':
      case 'investigation_opened':
        return 'bg-blue-100 text-blue-800'
      case 'investigating':
      case 'in_peer_review':
        return 'bg-yellow-100 text-yellow-800'
      case 'resolved':
      case 'complete':
        return 'bg-green-100 text-green-800'
      case 'closed':
      case 'confirmed_unusual':
        return 'bg-red-100 text-red-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'open':
      case 'investigation_opened':
        return <Eye className="w-4 h-4" />
      case 'investigating':
      case 'in_peer_review':
        return <Clock className="w-4 h-4" />
      case 'resolved':
      case 'complete':
        return <CheckCircle className="w-4 h-4" />
      case 'closed':
      case 'confirmed_unusual':
        return <AlertCircle className="w-4 h-4" />
      default:
        return <FileText className="w-4 h-4" />
    }
  }

  const getPriorityColor = (priority: number | string) => {
    // Handle numeric priorities (1-5)
    if (typeof priority === 'number') {
      if (priority >= 4) return 'text-red-600'      // Critical/High (4-5)
      if (priority === 3) return 'text-yellow-600'  // Medium (3)
      return 'text-green-600'                        // Low (1-2)
    }
    
    // Handle string priorities
    switch (priority?.toLowerCase()) {
      case 'critical':
      case 'high':
        return 'text-red-600'
      case 'medium':
        return 'text-yellow-600'
      case 'low':
        return 'text-green-600'
      default:
        return 'text-gray-600'
    }
  }

  const getPriorityLabel = (priority: number | string) => {
    if (typeof priority === 'number') {
      if (priority === 5) return 'Critical'
      if (priority === 4) return 'High'
      if (priority === 3) return 'Medium'
      if (priority === 2) return 'Low'
      if (priority === 1) return 'Very Low'
      return `P${priority}`
    }
    return String(priority)
  }

  const filteredCases = cases.filter(c => {
    const matchesSearch = 
      c.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.case_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.description?.toLowerCase().includes(searchTerm.toLowerCase())
    return matchesSearch
  })

  const statCards = [
    { 
      label: 'Total Cases', 
      value: stats.total || 0, 
      color: 'blue', 
      icon: Briefcase 
    },
    { 
      label: 'Open', 
      value: stats.byStatus?.open || 0, 
      color: 'yellow', 
      icon: Eye 
    },
    { 
      label: 'Investigating', 
      value: stats.byStatus?.investigating || 0, 
      color: 'purple', 
      icon: Clock 
    },
    { 
      label: 'Resolved', 
      value: stats.byStatus?.resolved || 0, 
      color: 'green', 
      icon: CheckCircle 
    },
  ]

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-gray-900">Investigation Cases</h2>
          <p className="text-gray-600 mt-2">Track and manage fraud investigation cases</p>
        </div>
        <button
          onClick={() => refetch()}
          className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat) => (
          <div key={stat.label} className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">{stat.label}</p>
                <p className="text-3xl font-bold text-gray-900 mt-2">{stat.value}</p>
              </div>
              <div className={`w-12 h-12 bg-${stat.color}-100 rounded-lg flex items-center justify-center`}>
                <stat.icon className={`w-6 h-6 text-${stat.color}-600`} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Search and Filter */}
      <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between space-y-4 md:space-y-0">
          <div className="flex-1 max-w-lg">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                type="text"
                placeholder="Search by case ID, title, or description..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <Filter className="w-5 h-5 text-gray-400" />
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">All Statuses</option>
              <option value="open">Open</option>
              <option value="investigating">Investigating</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
          </div>
        </div>
      </div>

      {/* Cases Table */}
      <div className="bg-white rounded-xl shadow-sm border-2 border-gray-300 overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-gray-500">
            <RefreshCw className="w-16 h-16 mx-auto mb-4 opacity-30 animate-spin" />
            <p className="text-lg font-medium">Loading cases...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead className="bg-gray-50 border-b-2 border-gray-300">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-300">Case ID</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-300">Title</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-300">Assigned To</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-300">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-300">Priority</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-300">Alerts</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y-2 divide-gray-300">
                {filteredCases.map((caseItem) => (
                  <tr key={caseItem.case_id} className="hover:bg-gray-50 cursor-pointer transition border-b border-gray-300">
                    <td className="px-4 py-3 border-r border-gray-300">
                      <div className="flex items-center">
                        <span className={`text-sm font-bold ${getPriorityColor(caseItem.priority)}`}>
                          {caseItem.case_number}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 border-r border-gray-300">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{caseItem.title}</p>
                        <p className="text-xs text-gray-500 mt-1 max-w-xs truncate">{caseItem.description}</p>
                      </div>
                    </td>
                    <td className="px-4 py-3 border-r border-gray-300">
                      <div className="flex items-center space-x-2">
                        {caseItem.assigned_to ? (
                          <div className="flex flex-col">
                            <div className="flex items-center space-x-2">
                              <User className="w-4 h-4 text-green-500" />
                              <span className="text-sm text-gray-900 font-medium">
                                {caseItem.assigned_to_name || 'Assigned'}
                              </span>
                            </div>
                            {caseItem.specialization_type && (
                              <span className="text-xs text-gray-500 ml-6">
                                {caseItem.specialization_type.replace(/_/g, ' ')}
                              </span>
                            )}
                            {caseItem.case_type && (
                              <span className="text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded mt-1 ml-6 inline-block">
                                {caseItem.case_type.replace(/_/g, ' ')}
                              </span>
                            )}
                          </div>
                        ) : assigningCaseId === caseItem.case_id ? (
                          <select
                            className="text-sm border border-blue-300 rounded px-2 py-1 focus:ring-2 focus:ring-blue-500"
                            onChange={(e) => {
                              if (e.target.value) {
                                assignMutation.mutate({
                                  caseId: caseItem.case_id,
                                  analystId: e.target.value,
                                })
                              }
                            }}
                            autoFocus
                            onBlur={() => setAssigningCaseId(null)}
                          >
                            <option value="">Select analyst...</option>
                            {(analystsData?.analysts || []).map((analyst: Employee) => (
                              <option key={analyst.employeeId} value={analyst.employeeId}>
                                {analyst.fullName} - {analyst.position}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <button
                            onClick={() => setAssigningCaseId(caseItem.case_id)}
                            className="flex items-center space-x-1 text-blue-600 hover:text-blue-800 transition"
                          >
                            <UserPlus className="w-4 h-4" />
                            <span className="text-sm font-medium">Assign</span>
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 border-r border-gray-300">
                      <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(caseItem.status)}`}>
                        {getStatusIcon(caseItem.status)}
                        <span className="ml-1 capitalize">{caseItem.status?.replace(/_/g, ' ')}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3 border-r border-gray-300">
                      <span className={`text-sm font-semibold ${getPriorityColor(caseItem.priority)}`}>
                        {getPriorityLabel(caseItem.priority)}
                      </span>
                    </td>
                    <td className="px-4 py-3 border-r border-gray-300">
                      <div className="text-sm text-gray-900">
                        <span className="font-bold">{caseItem.alert_count || 0}</span>
                        {(caseItem.critical_alerts > 0 || caseItem.high_alerts > 0) && (
                          <span className="text-xs text-gray-500 ml-2">
                            ({caseItem.critical_alerts} critical, {caseItem.high_alerts} high)
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-sm text-gray-600">{formatDate(caseItem.created_at)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        
        {!isLoading && filteredCases.length === 0 && (
          <div className="p-12 text-center text-gray-500">
            <Briefcase className="w-16 h-16 mx-auto mb-4 opacity-30" />
            <p className="text-lg font-medium">No cases found</p>
            <p className="text-sm mt-1">Try adjusting your search or filter criteria</p>
          </div>
        )}
      </div>
    </div>
  )
}

export default Cases
