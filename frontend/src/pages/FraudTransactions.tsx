import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { alertsApi, transactionsApi } from '../services/api'
import type { FraudDetailResponse, FraudDetailAlert } from '../services/api'
import {
  FileText,
  AlertTriangle,
  Database,
  FileSearch,
  MessageSquare,
} from 'lucide-react'

// All fraud types the system can detect (from README / agents)
const ALL_FRAUD_TYPES: { key: string; label: string; source: string }[] = [
  { key: 'duplicate_invoice', label: 'Duplicate Invoice', source: 'Compliance Agent' },
  { key: 'policy_violation', label: 'Policy Violation', source: 'Compliance Agent' },
  { key: 'sod_violation', label: 'SoD Violation', source: 'Compliance Agent' },
  { key: 'fast_approval', label: 'Fast Approval', source: 'Compliance Agent' },
  { key: 'three_way_mismatch', label: 'Three-Way Mismatch', source: 'Compliance Agent' },
  { key: 'ml_fraud_prediction', label: 'ML Fraud Prediction', source: 'Fraud Detection Agent' },
  { key: 'duplicate_document', label: 'Duplicate Document', source: 'Fraud Detection Agent' },
  { key: 'isolation_forest_anomaly', label: 'Isolation Forest Anomaly', source: 'ML Service' },
]

interface GroupedItem {
  transactionId: string
  alertCount: number
  maxRiskScore: number
  severities: string
  alertTypes: string
  latestAlertTime: string
  firstAlertTime: string
  invoiceNumber: string | null
  amount: number
  currency: string
  transactionType: string
  transactionStatus: string
  vendorName: string | null
  employeeName: string | null
  overallSeverity: string
  compositeScore?: number
  compositeSeverity?: string
  compositeBreakdown?: {
    critical: number
    highRisk: number
    mlAnomaly: number
    predictive: number
    baseScore: number
    bonusPercent: number
    detectionCount: number
    ruleAndMlAgreement: boolean
  }
}

const FraudTransactions = () => {
  const [selectedTransactionId, setSelectedTransactionId] = useState<string | null>(null)

  const { data: structuredData, isLoading: loadingStructured } = useQuery({
    queryKey: ['alerts', 'grouped', 'structured'],
    queryFn: async () => {
      const response = await alertsApi.getGroupedByTransaction(200, 'structured')
      return (response.data as GroupedItem[]) || []
    },
    refetchInterval: 15000,
  })

  const { data: unstructuredData, isLoading: loadingUnstructured } = useQuery({
    queryKey: ['alerts', 'grouped', 'unstructured'],
    queryFn: async () => {
      const response = await alertsApi.getGroupedByTransaction(200, 'unstructured')
      return (response.data as GroupedItem[]) || []
    },
    refetchInterval: 15000,
  })

  const { data: detail, isLoading: loadingDetail, isError, error, refetch } = useQuery({
    queryKey: ['transactions', 'fraud-detail', selectedTransactionId],
    queryFn: async () => {
      const id = typeof selectedTransactionId === 'string' ? selectedTransactionId : String(selectedTransactionId)
      const response = await transactionsApi.getFraudDetail(id)
      return response.data as FraudDetailResponse
    },
    enabled: !!selectedTransactionId,
    retry: 1,
  })

  const structuredList = structuredData || []
  const unstructuredList = unstructuredData || []
  const selectedItem = [...structuredList, ...unstructuredList].find((t) => t.transactionId === selectedTransactionId)

  // Build fraud types table: detected vs not, risk per type, total
  const alertsByType = (detail?.alerts || []).reduce(
    (acc, a) => {
      const t = a.alertType
      if (!acc[t]) acc[t] = { riskScore: a.riskScore, alert: a }
      else if (a.riskScore > (acc[t].riskScore ?? 0)) acc[t] = { riskScore: a.riskScore, alert: a }
      return acc
    },
    {} as Record<string, { riskScore: number; alert: FraudDetailAlert }>
  )
  const totalRiskScore =
    detail?.alerts?.length
      ? Math.max(...detail.alerts.map((a) => a.riskScore ?? 0), 0)
      : selectedItem?.maxRiskScore ?? 0

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Fraud Transactions</h1>
        <p className="mt-1 text-sm text-gray-500">
          Frauds detected in structured data vs unstructured data (documents).
        </p>
      </div>

      {/* Two tables: Structured frauds and Unstructured frauds */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Table 1: Structured Data Frauds */}
        <div className="rounded-lg border-2 border-blue-200 bg-white shadow-sm flex flex-col max-h-[600px]">
          <div className="border-b-2 border-blue-200 bg-blue-50 px-4 py-3 flex items-center gap-2 flex-shrink-0">
            <Database className="h-5 w-5 text-blue-600" />
            <h2 className="text-lg font-semibold text-blue-900">Structured Data Frauds</h2>
            <span className="ml-auto rounded-full bg-blue-600 px-2.5 py-0.5 text-xs font-semibold text-white">
              {structuredList.length}
            </span>
          </div>
          <div className="overflow-auto flex-1">
            {loadingStructured ? (
              <div className="p-8 text-center text-sm text-gray-500">Loading…</div>
            ) : structuredList.length === 0 ? (
              <div className="p-8 text-center text-sm text-gray-500">No frauds detected in structured data</div>
            ) : (
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500">
                      Invoice
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500">
                      Vendor
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wide text-gray-500">
                      Amount
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-medium uppercase tracking-wide text-gray-500">
                      Risk
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500">
                      Fraud Types
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {structuredList.map((item) => (
                    <tr
                      key={item.transactionId}
                      onClick={() => setSelectedTransactionId(String(item.transactionId))}
                      className={`cursor-pointer transition-colors hover:bg-blue-50 ${
                        selectedTransactionId === item.transactionId ? 'bg-blue-100' : ''
                      }`}
                    >
                      <td className="px-4 py-3 text-sm">
                        <div className="font-medium text-gray-900">{item.invoiceNumber || '—'}</div>
                        <div className="text-xs text-gray-500">{item.transactionType}</div>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-700">
                        {item.vendorName || '—'}
                      </td>
                      <td className="px-4 py-3 text-right text-sm font-medium text-gray-900">
                        {item.amount?.toLocaleString()} {item.currency}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                          item.overallSeverity === 'critical'
                            ? 'bg-red-100 text-red-800'
                            : item.overallSeverity === 'high'
                            ? 'bg-orange-100 text-orange-800'
                            : 'bg-yellow-100 text-yellow-800'
                        }`} title="Max risk score from all fraud types. Click to see weighted composite score.">
                          {item.maxRiskScore}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-600">
                        <div className="max-w-[200px] truncate">{item.alertTypes || '—'}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Table 2: Unstructured Data Frauds */}
        <div className="rounded-lg border-2 border-purple-200 bg-white shadow-sm flex flex-col max-h-[600px]">
          <div className="border-b-2 border-purple-200 bg-purple-50 px-4 py-3 flex items-center gap-2 flex-shrink-0">
            <FileSearch className="h-5 w-5 text-purple-600" />
            <h2 className="text-lg font-semibold text-purple-900">Unstructured Data Frauds</h2>
            <span className="ml-auto rounded-full bg-purple-600 px-2.5 py-0.5 text-xs font-semibold text-white">
              {unstructuredList.length}
            </span>
          </div>
          <div className="overflow-auto flex-1">
            {loadingUnstructured ? (
              <div className="p-8 text-center text-sm text-gray-500">Loading…</div>
            ) : unstructuredList.length === 0 ? (
              <div className="p-8 text-center text-sm text-gray-500">No frauds detected in unstructured data</div>
            ) : (
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500">
                      Invoice
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500">
                      Vendor
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wide text-gray-500">
                      Amount
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-medium uppercase tracking-wide text-gray-500" title="Max risk score from all fraud types">
                      Risk
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500">
                      Fraud Types
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {unstructuredList.map((item) => (
                    <tr
                      key={item.transactionId}
                      onClick={() => setSelectedTransactionId(String(item.transactionId))}
                      className={`cursor-pointer transition-colors hover:bg-purple-50 ${
                        selectedTransactionId === item.transactionId ? 'bg-purple-100' : ''
                      }`}
                    >
                      <td className="px-4 py-3 text-sm">
                        <div className="font-medium text-gray-900">{item.invoiceNumber || '—'}</div>
                        <div className="text-xs text-gray-500">{item.transactionType}</div>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-700">
                        {item.vendorName || '—'}
                      </td>
                      <td className="px-4 py-3 text-right text-sm font-medium text-gray-900">
                        {item.amount?.toLocaleString()} {item.currency}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                          item.overallSeverity === 'critical'
                            ? 'bg-red-100 text-red-800'
                            : item.overallSeverity === 'high'
                            ? 'bg-orange-100 text-orange-800'
                            : 'bg-yellow-100 text-yellow-800'
                        }`} title="Max risk score from all fraud types. Click to see weighted composite score.">
                          {item.maxRiskScore}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-600">
                        <div className="max-w-[200px] truncate">{item.alertTypes || '—'}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {/* Detail section (full width below tables) */}
      {selectedTransactionId && (
        <div className="space-y-6">
          {loadingDetail ? (
            <div className="rounded-lg border border-gray-200 bg-white p-8 text-center text-gray-500">
              Loading fraud detail…
            </div>
          ) : isError ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-8 text-center">
              <p className="text-sm font-medium text-red-800">Failed to load transaction detail.</p>
              <p className="mt-1 text-xs text-red-600">
                {error instanceof Error ? error.message : 'Network or server error. Is the API gateway running on port 8080?'}
              </p>
              <button
                type="button"
                onClick={() => refetch()}
                className="mt-4 rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
              >
                Retry
              </button>
            </div>
          ) : !detail ? (
            <div className="rounded-lg border border-gray-200 bg-white p-8 text-center text-gray-500">
              Could not load detail for this transaction.
            </div>
          ) : (
            <div className="space-y-4">
              {/* Legacy document-only: no transaction row so agents never ran (old data only; new generator does not create these) */}
              {detail.transaction?.transactionStatus === 'unknown' && !detail.alerts?.length && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                  <p className="font-medium">Legacy document-only record</p>
                  <p className="mt-1 text-amber-700">
                    This item has only a document and no transaction row, so agents did not run fraud checks. New data is generated as transactions (with optional invoice documents); all of those are fraud-checked.
                  </p>
                </div>
              )}

              {/* Composite Fraud Score */}
              {detail.compositeScore && detail.compositeScore.score > 0 && (
                <div className={`rounded-xl border-2 p-6 shadow-lg ${
                  detail.compositeScore.severity === 'critical' ? 'border-red-500 bg-gradient-to-br from-red-50 to-red-100' :
                  detail.compositeScore.severity === 'high' ? 'border-orange-500 bg-gradient-to-br from-orange-50 to-orange-100' :
                  detail.compositeScore.severity === 'medium' ? 'border-yellow-500 bg-gradient-to-br from-yellow-50 to-yellow-100' :
                  'border-blue-500 bg-gradient-to-br from-blue-50 to-blue-100'
                }`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className={`flex h-20 w-20 items-center justify-center rounded-full text-3xl font-bold ${
                        detail.compositeScore.severity === 'critical' ? 'bg-red-600 text-white' :
                        detail.compositeScore.severity === 'high' ? 'bg-orange-600 text-white' :
                        detail.compositeScore.severity === 'medium' ? 'bg-yellow-600 text-white' :
                        'bg-blue-600 text-white'
                      }`}>
                        {Math.round(detail.compositeScore.score)}
                      </div>
                      <div>
                        <h3 className="text-2xl font-bold text-gray-900">Overall Fraud Score</h3>
                        <p className={`text-sm font-semibold uppercase tracking-wide ${
                          detail.compositeScore.severity === 'critical' ? 'text-red-700' :
                          detail.compositeScore.severity === 'high' ? 'text-orange-700' :
                          detail.compositeScore.severity === 'medium' ? 'text-yellow-700' :
                          'text-blue-700'
                        }`}>
                          {detail.compositeScore.severity} Risk
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium text-gray-600">Weighted Composite Score</p>
                      <p className="mt-1 text-xs text-gray-500">
                        {detail.compositeScore.breakdown.detectionCount} fraud type(s) detected
                      </p>
                      {detail.compositeScore.breakdown.ruleAndMlAgreement && (
                        <p className="mt-1 text-xs font-semibold text-green-700">
                          ✓ Rule-based + ML agreement
                        </p>
                      )}
                    </div>
                  </div>
                  
                  {/* Score Breakdown */}
                  <details className="mt-4">
                    <summary className="cursor-pointer text-sm font-medium text-gray-700 hover:text-gray-900">
                      Score Calculation
                    </summary>
                    <div className="mt-3 space-y-3 text-sm">
                      <div className="rounded bg-white/80 p-3">
                        <p className="font-semibold text-gray-700 mb-2">Individual Scores by Category:</p>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="flex justify-between">
                            <span className="text-gray-600">Critical Fraud:</span>
                            <span className="font-semibold">{detail.compositeScore.breakdown.criticalScore || 0}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">High-Risk Patterns:</span>
                            <span className="font-semibold">{detail.compositeScore.breakdown.highRiskScore || 0}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">ML Anomaly:</span>
                            <span className="font-semibold">{detail.compositeScore.breakdown.mlAnomalyScore || 0}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">Predictive ML:</span>
                            <span className="font-semibold">{detail.compositeScore.breakdown.predictiveScore || 0}</span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="rounded bg-blue-50 p-3 border border-blue-200">
                        <p className="font-semibold text-blue-900">Formula: MAX(all scores) + context bonuses</p>
                        <div className="mt-2 space-y-1 text-xs text-blue-800">
                          <div className="flex justify-between">
                            <span>Base Score (worst fraud detected):</span>
                            <span className="font-bold">{detail.compositeScore.breakdown.baseScore}</span>
                          </div>
                          {detail.compositeScore.breakdown.bonusPoints > 0 && (
                            <>
                              <div className="flex justify-between">
                                <span>Context Bonuses (capped at +20):</span>
                                <span className="font-bold text-green-700">+{detail.compositeScore.breakdown.bonusPoints}</span>
                              </div>
                              <div className="ml-4 space-y-0.5 text-[11px]">
                                {detail.compositeScore.breakdown.detectionCount >= 2 && (
                                  <div>• {detail.compositeScore.breakdown.detectionCount} fraud types: +{detail.compositeScore.breakdown.detectionCount >= 3 ? '10' : '5'}</div>
                                )}
                                {detail.compositeScore.breakdown.ruleAndMlAgreement && (
                                  <div>• Rule + ML agreement: +10</div>
                                )}
                                {detail.compositeScore.breakdown.hasCriticalFraud && (
                                  <div>• Critical fraud detected: +15</div>
                                )}
                              </div>
                            </>
                          )}
                          <div className="flex justify-between border-t border-blue-300 pt-1 mt-2">
                            <span className="font-bold">Final Overall Score:</span>
                            <span className="font-bold text-lg">{Math.round(detail.compositeScore.score)}</span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="rounded bg-gray-50 p-3 text-xs text-gray-700">
                        <p className="font-semibold mb-1">What This Score Means:</p>
                        <div className="space-y-0.5">
                          <div><span className="font-bold text-red-700">75-100 (Critical):</span> Immediate action required</div>
                          <div><span className="font-bold text-orange-700">60-74 (High):</span> Manual review required</div>
                          <div><span className="font-bold text-yellow-700">40-59 (Medium):</span> Review if time permits</div>
                          <div><span className="font-bold text-blue-700">1-39 (Low):</span> Monitor only</div>
                        </div>
                      </div>
                    </div>
                  </details>
                </div>
              )}

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              {/* Place 1: Structured data (fraud types + transaction fields) */}
              <div className="flex flex-col space-y-4 rounded-xl border-2 border-blue-200 bg-blue-50/30 p-4 shadow-sm">
                <div className="flex items-center gap-2 border-b-2 border-blue-200 pb-3">
                  <Database className="h-6 w-6 text-blue-600" />
                  <h2 className="text-lg font-semibold text-blue-900">Structured Data</h2>
                </div>

                <div className="space-y-4">
                  {/* Fraud types & risk score */}
                  <div className="rounded-lg border border-blue-100 bg-white">
                    <div className="flex items-center gap-2 border-b border-blue-100 px-3 py-2">
                      <AlertTriangle className="h-4 w-4 text-amber-500" />
                      <span className="text-sm font-medium text-gray-700">Fraud types & risk score</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-gray-200 text-sm">
                        <thead>
                          <tr className="bg-gray-50">
                            <th className="px-3 py-1.5 text-left text-xs font-medium uppercase text-gray-500">Type</th>
                            <th className="px-3 py-1.5 text-left text-xs font-medium uppercase text-gray-500">Source</th>
                            <th className="px-3 py-1.5 text-center text-xs font-medium uppercase text-gray-500">Detected</th>
                            <th className="px-3 py-1.5 text-right text-xs font-medium uppercase text-gray-500">Score</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 bg-white">
                          {ALL_FRAUD_TYPES.map((ft) => {
                            const found = alertsByType[ft.key]
                            const detected = !!found
                            return (
                              <tr key={ft.key} className={detected ? 'bg-amber-50/50' : ''}>
                                <td className="px-3 py-1.5 font-medium text-gray-900">{ft.label}</td>
                                <td className="px-3 py-1.5 text-xs text-gray-500">{ft.source}</td>
                                <td className="px-3 py-1.5 text-center">
                                  {detected ? (
                                    <span className="rounded bg-green-100 px-1.5 py-0.5 text-xs font-medium text-green-800">Yes</span>
                                  ) : (
                                    <span className="rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-600">No</span>
                                  )}
                                </td>
                                <td className="px-3 py-1.5 text-right tabular-nums">
                                  {detected ? <span className="font-medium text-amber-700">{found.riskScore}</span> : <span className="text-gray-400">—</span>}
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                    <div className="flex justify-between border-t border-gray-100 bg-gray-50 px-3 py-2 text-sm">
                      <span className="font-medium text-gray-700">Total / max risk score</span>
                      <span className="rounded bg-gray-900 px-2 py-0.5 font-semibold text-white">{totalRiskScore}</span>
                    </div>
                  </div>

                  {/* Transaction fields */}
                  <div className="rounded-lg border border-blue-100 bg-white">
                    <div className="border-b border-blue-100 px-3 py-2 text-sm font-medium text-gray-700">Transaction fields</div>
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-gray-200 text-sm">
                        <tbody className="divide-y divide-gray-100">
                          {[
                            { label: 'Transaction ID', value: detail.transaction?.transactionId ?? '—' },
                            { label: 'Invoice Number', value: detail.transaction?.invoiceNumber ?? '—' },
                            { label: 'Amount', value: detail.transaction?.amount != null && detail.transaction?.currency != null ? `${detail.transaction.amount} ${detail.transaction.currency}` : '—' },
                            { label: 'Type', value: detail.transaction?.transactionType ?? '—' },
                            { label: 'Status', value: detail.transaction?.transactionStatus ?? '—' },
                            { label: 'Vendor', value: detail.transaction?.vendorName ?? '—' },
                            { label: 'Employee', value: detail.transaction?.employeeName ?? '—' },
                            { label: 'Department', value: detail.transaction?.employeeDepartment ?? '—' },
                            { label: 'Created', value: detail.transaction?.createdAt ? new Date(detail.transaction.createdAt).toLocaleString() : '—' },
                            { label: 'Approved', value: detail.transaction?.approvedAt ? new Date(detail.transaction.approvedAt).toLocaleString() : '—' },
                            { label: 'Created By', value: detail.transaction?.createdByName ?? '—' },
                            { label: 'Approved By', value: detail.transaction?.approvedByName ?? '—' },
                            { label: 'Category', value: detail.transaction?.category ?? '—' },
                            { label: 'Description', value: detail.transaction?.description ?? '—' },
                          ].map((row) => (
                            <tr key={row.label}>
                              <td className="w-32 px-3 py-1.5 text-xs font-medium text-gray-500">{row.label}</td>
                              <td className="px-3 py-1.5 text-gray-900 break-all">{row.value}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>

              {/* Place 2: Unstructured data (documents + narratives) */}
              <div className="flex flex-col rounded-xl border-2 border-purple-200 bg-purple-50/30 p-4 shadow-sm">
                <div className="flex items-center gap-2 border-b-2 border-purple-200 pb-3">
                  <FileSearch className="h-6 w-6 text-purple-600" />
                  <h2 className="text-lg font-semibold text-purple-900">Unstructured Data</h2>
                </div>

                <div className="mt-2 flex-1 space-y-4 overflow-y-auto">
                  {/* Documents & OCR */}
                  <div>
                    <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase text-purple-600">
                      <FileText className="h-4 w-4" />
                      Documents & OCR text
                    </h3>
                    {!detail.documents?.length ? (
                      <p className="rounded-lg border border-purple-100 bg-white px-3 py-2 text-sm text-gray-500">
                        No documents linked to this transaction.
                      </p>
                    ) : (
                      <ul className="space-y-3">
                        {detail.documents.map((doc) => (
                          <li key={doc.documentId} className="rounded-lg border border-purple-100 bg-white p-3">
                            <p className="text-sm font-medium text-gray-900">
                              {doc.fileName}
                              {doc.fileType && <span className="ml-1 text-gray-500">({doc.fileType})</span>}
                            </p>
                            {doc.extractedText ? (
                              <pre className="mt-2 max-h-44 overflow-y-auto whitespace-pre-wrap rounded border border-gray-100 bg-gray-50 p-2 text-xs text-gray-700">
                                {doc.extractedText}
                              </pre>
                            ) : (
                              <p className="mt-1 text-xs text-gray-500">No extracted text (OCR: {doc.ocrStatus ?? 'pending'})</p>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Risk narratives */}
                  <div>
                    <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase text-purple-600">
                      <MessageSquare className="h-4 w-4" />
                      Risk narratives (AI)
                    </h3>
                    {!detail.alerts?.some((a) => a.narrative) ? (
                      <p className="rounded-lg border border-purple-100 bg-white px-3 py-2 text-sm text-gray-500">
                        No risk narratives generated for this transaction.
                      </p>
                    ) : (
                      <ul className="space-y-3">
                        {detail.alerts
                          .filter((a) => a.narrative)
                          .map((a) => (
                            <li key={a.alertId} className="rounded-lg border border-purple-100 bg-white p-3">
                              <p className="text-xs font-medium text-gray-600">
                                {a.alertType} · {a.severity} (score: {a.riskScore})
                                {a.narrativeGeneratedBy && ` · ${a.narrativeGeneratedBy}`}
                              </p>
                              <p className="mt-1 text-sm text-gray-800">{a.narrative}</p>
                            </li>
                          ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
          )}
        </div>
      )}
    </div>
  )
}

export default FraudTransactions
