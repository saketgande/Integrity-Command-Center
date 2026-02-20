"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { TopNavbar } from "@/components/dashboard/top-navbar"
import { LeftSidebar } from "@/components/dashboard/left-sidebar"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { formatAlertType } from "@/lib/api"
import { formatDistanceToNow, format } from "date-fns"
import {
  ArrowLeft,
  ShieldAlert,
  AlertTriangle,
  FileText,
  Users,
  Building2,
  DollarSign,
  Calendar,
  Eye,
  Download,
  CheckCircle2,
  XCircle,
  Brain,
  Activity
} from "lucide-react"
import { cn } from "@/lib/utils"

interface AlertDetail {
  alertId: string
  agentType: string
  alertType: string
  title: string
  severity: string
  riskScore: number
  description: string
  entityId: string
  entityType: string
  ruleViolations?: any
  status: string
  createdAt: string
  narrative?: string
  narrativeGeneratedBy?: string
}

interface TransactionDetail {
  transactionId: string
  transactionType: string
  invoiceNumber: string
  amount: number
  currency: string
  description: string
  category?: string
  transactionStatus: string
  createdAt: string
  approvedAt?: string
  vendorId?: string
  vendorName?: string
  vendorCode?: string
  employeeId?: string
  employeeName?: string
  employeeDepartment?: string
  createdByName?: string
  approvedByName?: string
  metadata?: any
}

interface Document {
  documentId: string
  fileName: string
  fileType: string
  fileSize: number
  extractedText: string
  ocrStatus: string
  createdAt: string
}

interface FraudDetail {
  transaction: TransactionDetail
  alerts: AlertDetail[]
  documents: Document[]
  compositeScore: {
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
}

export default function AlertDetailPage() {
  const params = useParams()
  const router = useRouter()
  const alertId = params.id as string

  const [alertData, setAlertData] = useState<AlertDetail | null>(null)
  const [fraudDetail, setFraudDetail] = useState<FraudDetail | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchAlertDetail = async () => {
      try {
        // Fetch alert details
        const alertResponse = await fetch(`/api/alerts/${alertId}`)
        const alert = await alertResponse.json()
        setAlertData(alert)

        // Fetch full fraud details for the transaction
        if (alert.entityType === 'transaction') {
          const fraudResponse = await fetch(`/api/transactions/${alert.entityId}/fraud-detail`)
          const fraud = await fraudResponse.json()
          setFraudDetail(fraud)
        }
      } catch (error) {
        console.error('Failed to fetch alert details:', error)
      } finally {
        setLoading(false)
      }
    }

    if (alertId) {
      fetchAlertDetail()
    }
  }, [alertId])

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <TopNavbar />
        <div className="flex flex-1">
          <LeftSidebar />
          <main className="flex-1 flex items-center justify-center">
            <div className="text-sm text-muted-foreground">Loading alert details...</div>
          </main>
        </div>
      </div>
    )
  }

  if (!alertData) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <TopNavbar />
        <div className="flex flex-1">
          <LeftSidebar />
          <main className="flex-1 flex items-center justify-center">
            <div className="text-sm text-muted-foreground">Alert not found</div>
          </main>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <TopNavbar />
      <div className="flex flex-1">
        <LeftSidebar />
        <main className="flex-1 overflow-auto">
          <div className="flex flex-col gap-6 p-6">
            {/* Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <Button variant="ghost" size="sm" onClick={() => router.back()}>
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back
                </Button>
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                    Alert Details
                  </h1>
                  <p className="text-sm text-muted-foreground">
                    {formatAlertType(alertData.alertType)} - {alertId.slice(0, 8)}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm">
                  <Download className="mr-2 h-4 w-4" />
                  Export
                </Button>
                <Button size="sm">
                  Take Action
                </Button>
              </div>
            </div>

            {/* Alert Overview */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Severity
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Badge
                    className={cn(
                      "text-sm font-semibold uppercase",
                      alertData.severity === "critical" && "bg-destructive",
                      alertData.severity === "high" && "bg-warning",
                      alertData.severity === "medium" && "bg-chart-2"
                    )}
                  >
                    {alertData.severity}
                  </Badge>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Risk Score
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className={cn(
                    "text-3xl font-bold",
                    alertData.riskScore >= 80 && "text-destructive",
                    alertData.riskScore >= 60 && alertData.riskScore < 80 && "text-warning",
                    alertData.riskScore < 60 && "text-chart-2"
                  )}>
                    {Math.round(alertData.riskScore)}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Status
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Badge variant="outline" className="text-sm capitalize">
                    {alertData.status}
                  </Badge>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Created
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-sm font-medium">
                    {formatDistanceToNow(new Date(alertData.createdAt), { addSuffix: true })}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {format(new Date(alertData.createdAt), 'MMM d, yyyy HH:mm')}
                  </p>
                </CardContent>
              </Card>
            </div>

            <Tabs defaultValue="overview" className="space-y-4">
              <TabsList>
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="transaction">Transaction Details</TabsTrigger>
                <TabsTrigger value="fraud-analysis">Fraud Analysis</TabsTrigger>
                <TabsTrigger value="documents">Documents</TabsTrigger>
                <TabsTrigger value="timeline">Timeline</TabsTrigger>
              </TabsList>

              {/* Overview Tab */}
              <TabsContent value="overview" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <ShieldAlert className="h-5 w-5" />
                      Alert Information
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">Alert ID</p>
                        <p className="text-sm font-mono mt-1">{alertData.alertId}</p>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">Alert Type</p>
                        <p className="text-sm mt-1">{formatAlertType(alertData.alertType)}</p>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">Agent Type</p>
                        <p className="text-sm mt-1 capitalize">{alertData.agentType}</p>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">Entity Type</p>
                        <p className="text-sm mt-1 capitalize">{alertData.entityType}</p>
                      </div>
                    </div>
                    <Separator />
                    <div>
                      <p className="text-sm font-medium text-muted-foreground mb-2">Description</p>
                      <p className="text-sm">{alertData.description}</p>
                    </div>
                  </CardContent>
                </Card>

                {/* AI Narrative */}
                {alertData.narrative && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Brain className="h-5 w-5 text-primary" />
                        AI-Generated Narrative
                      </CardTitle>
                      <Badge variant="outline" className="text-xs">
                        Generated by {alertData.narrativeGeneratedBy}
                      </Badge>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm leading-relaxed">{alertData.narrative}</p>
                    </CardContent>
                  </Card>
                )}

                {/* Composite Fraud Score */}
                {fraudDetail?.compositeScore && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Activity className="h-5 w-5 text-destructive" />
                        Composite Fraud Score
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex items-center gap-4">
                        <div className={cn(
                          "text-5xl font-bold",
                          fraudDetail.compositeScore.score >= 75 && "text-destructive",
                          fraudDetail.compositeScore.score >= 60 && fraudDetail.compositeScore.score < 75 && "text-warning",
                          fraudDetail.compositeScore.score < 60 && "text-chart-2"
                        )}>
                          {fraudDetail.compositeScore.score}
                        </div>
                        <div>
                          <Badge className={cn(
                            "text-sm uppercase",
                            fraudDetail.compositeScore.severity === "critical" && "bg-destructive",
                            fraudDetail.compositeScore.severity === "high" && "bg-warning"
                          )}>
                            {fraudDetail.compositeScore.severity}
                          </Badge>
                          <p className="text-xs text-muted-foreground mt-1">
                            Based on {fraudDetail.compositeScore.breakdown.detectionCount} detection(s)
                          </p>
                        </div>
                      </div>
                      <Separator />
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-xs text-muted-foreground">Base Score</p>
                          <p className="text-xl font-bold">{fraudDetail.compositeScore.breakdown.baseScore}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Bonus Points</p>
                          <p className="text-xl font-bold text-warning">+{fraudDetail.compositeScore.breakdown.bonusPoints}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Critical Fraud Score</p>
                          <p className="text-lg font-semibold">{fraudDetail.compositeScore.breakdown.criticalScore}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">High Risk Score</p>
                          <p className="text-lg font-semibold">{fraudDetail.compositeScore.breakdown.highRiskScore}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">ML Anomaly Score</p>
                          <p className="text-lg font-semibold">{fraudDetail.compositeScore.breakdown.mlAnomalyScore}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Predictive Score</p>
                          <p className="text-lg font-semibold">{fraudDetail.compositeScore.breakdown.predictiveScore}</p>
                        </div>
                      </div>
                      <Separator />
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          {fraudDetail.compositeScore.breakdown.hasCriticalFraud ? (
                            <CheckCircle2 className="h-4 w-4 text-destructive" />
                          ) : (
                            <XCircle className="h-4 w-4 text-muted-foreground" />
                          )}
                          <span className="text-sm">Critical Fraud Pattern Detected</span>
                        </div>
                        <div className="flex items-center gap-2">
                          {fraudDetail.compositeScore.breakdown.ruleAndMlAgreement ? (
                            <CheckCircle2 className="h-4 w-4 text-warning" />
                          ) : (
                            <XCircle className="h-4 w-4 text-muted-foreground" />
                          )}
                          <span className="text-sm">Rule & ML Agreement</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 text-primary" />
                          <span className="text-sm">
                            Multiple Detection Types ({fraudDetail.compositeScore.breakdown.detectionCount})
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </TabsContent>

              {/* Transaction Details Tab */}
              <TabsContent value="transaction" className="space-y-4">
                {fraudDetail?.transaction ? (
                  <>
                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <FileText className="h-5 w-5" />
                          Transaction Information
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <p className="text-sm font-medium text-muted-foreground">Transaction ID</p>
                            <p className="text-sm font-mono mt-1">{fraudDetail.transaction.transactionId}</p>
                          </div>
                          <div>
                            <p className="text-sm font-medium text-muted-foreground">Type</p>
                            <Badge variant="outline" className="mt-1">
                              {fraudDetail.transaction.transactionType}
                            </Badge>
                          </div>
                          <div>
                            <p className="text-sm font-medium text-muted-foreground">Invoice Number</p>
                            <p className="text-sm font-medium mt-1">{fraudDetail.transaction.invoiceNumber}</p>
                          </div>
                          <div>
                            <p className="text-sm font-medium text-muted-foreground">Amount</p>
                            <div className="flex items-baseline gap-1 mt-1">
                              <DollarSign className="h-4 w-4 text-muted-foreground" />
                              <p className="text-lg font-bold">
                                {fraudDetail.transaction.amount.toLocaleString(undefined, {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2
                                })}
                              </p>
                              <span className="text-xs text-muted-foreground">
                                {fraudDetail.transaction.currency}
                              </span>
                            </div>
                          </div>
                          <div>
                            <p className="text-sm font-medium text-muted-foreground">Status</p>
                            <Badge
                              variant={fraudDetail.transaction.transactionStatus === 'rejected' ? 'destructive' : 'default'}
                              className="mt-1 capitalize"
                            >
                              {fraudDetail.transaction.transactionStatus}
                            </Badge>
                          </div>
                          <div>
                            <p className="text-sm font-medium text-muted-foreground">Created</p>
                            <p className="text-sm mt-1">
                              {format(new Date(fraudDetail.transaction.createdAt), 'MMM d, yyyy HH:mm')}
                            </p>
                          </div>
                        </div>
                        <Separator />
                        <div>
                          <p className="text-sm font-medium text-muted-foreground mb-2">Description</p>
                          <p className="text-sm">{fraudDetail.transaction.description}</p>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Vendor Information */}
                    {fraudDetail.transaction.vendorName && (
                      <Card>
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2">
                            <Building2 className="h-5 w-5" />
                            Vendor Information
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <p className="text-sm font-medium text-muted-foreground">Vendor Name</p>
                              <p className="text-sm font-semibold mt-1">{fraudDetail.transaction.vendorName}</p>
                            </div>
                            <div>
                              <p className="text-sm font-medium text-muted-foreground">Vendor Code</p>
                              <p className="text-sm font-mono mt-1">{fraudDetail.transaction.vendorCode}</p>
                            </div>
                            <div>
                              <p className="text-sm font-medium text-muted-foreground">Vendor ID</p>
                              <p className="text-sm font-mono mt-1">{fraudDetail.transaction.vendorId?.slice(0, 12)}...</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    )}

                    {/* Employee Information */}
                    {fraudDetail.transaction.employeeName && (
                      <Card>
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2">
                            <Users className="h-5 w-5" />
                            Employee Information
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <p className="text-sm font-medium text-muted-foreground">Employee Name</p>
                              <p className="text-sm font-semibold mt-1">{fraudDetail.transaction.employeeName}</p>
                            </div>
                            <div>
                              <p className="text-sm font-medium text-muted-foreground">Department</p>
                              <p className="text-sm mt-1">{fraudDetail.transaction.employeeDepartment}</p>
                            </div>
                            <div>
                              <p className="text-sm font-medium text-muted-foreground">Created By</p>
                              <p className="text-sm mt-1">{fraudDetail.transaction.createdByName || 'N/A'}</p>
                            </div>
                            <div>
                              <p className="text-sm font-medium text-muted-foreground">Approved By</p>
                              <p className="text-sm mt-1">{fraudDetail.transaction.approvedByName || 'Not Approved'}</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    )}
                  </>
                ) : (
                  <Card>
                    <CardContent className="py-12 text-center">
                      <p className="text-sm text-muted-foreground">
                        No transaction details available for this alert
                      </p>
                    </CardContent>
                  </Card>
                )}
              </TabsContent>

              {/* Fraud Analysis Tab */}
              <TabsContent value="fraud-analysis" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5 text-warning" />
                      All Detected Fraud Patterns
                    </CardTitle>
                    <p className="text-sm text-muted-foreground">
                      {fraudDetail?.alerts.length || 0} fraud indicator(s) detected for this transaction
                    </p>
                  </CardHeader>
                  <CardContent>
                    {fraudDetail?.alerts && fraudDetail.alerts.length > 0 ? (
                      <div className="space-y-3">
                        {fraudDetail.alerts.map((alert) => (
                          <div
                            key={alert.alertId}
                            className="rounded-lg border border-border p-4 space-y-3"
                          >
                            <div className="flex items-start justify-between">
                              <div>
                                <div className="flex items-center gap-2 mb-1">
                                  <h4 className="text-sm font-semibold">
                                    {formatAlertType(alert.alertType)}
                                  </h4>
                                  <Badge
                                    className={cn(
                                      "text-xs",
                                      alert.severity === "critical" && "bg-destructive",
                                      alert.severity === "high" && "bg-warning"
                                    )}
                                  >
                                    {alert.severity}
                                  </Badge>
                                </div>
                                <p className="text-xs text-muted-foreground">{alert.description}</p>
                              </div>
                              <div className={cn(
                                "text-2xl font-bold",
                                alert.riskScore >= 80 && "text-destructive",
                                alert.riskScore >= 60 && alert.riskScore < 80 && "text-warning"
                              )}>
                                {Math.round(alert.riskScore)}
                              </div>
                            </div>

                            {alert.narrative && (
                              <>
                                <Separator />
                                <div>
                                  <p className="text-xs font-medium text-muted-foreground mb-1">
                                    AI Analysis
                                  </p>
                                  <p className="text-xs leading-relaxed text-foreground/90">
                                    {alert.narrative}
                                  </p>
                                </div>
                              </>
                            )}

                            {alert.ruleViolations && (
                              <>
                                <Separator />
                                <div>
                                  <p className="text-xs font-medium text-muted-foreground mb-2">
                                    Rule Violations
                                  </p>
                                  <pre className="text-xs bg-muted p-3 rounded-md overflow-x-auto">
                                    {JSON.stringify(
                                      typeof alert.ruleViolations === 'string' 
                                        ? JSON.parse(alert.ruleViolations)
                                        : alert.ruleViolations.value 
                                          ? JSON.parse(alert.ruleViolations.value)
                                          : alert.ruleViolations,
                                      null,
                                      2
                                    )}
                                  </pre>
                                </div>
                              </>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-8 text-sm text-muted-foreground">
                        No fraud patterns detected
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Rule Violations Detail */}
                {alertData.ruleViolations && (
                  <Card>
                    <CardHeader>
                      <CardTitle>Policy Rule Details</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <pre className="text-xs bg-muted p-4 rounded-md overflow-x-auto">
                        {JSON.stringify(
                          typeof alertData.ruleViolations === 'string'
                            ? JSON.parse(alertData.ruleViolations)
                            : alertData.ruleViolations.value
                              ? JSON.parse(alertData.ruleViolations.value)
                              : alertData.ruleViolations,
                          null,
                          2
                        )}
                      </pre>
                    </CardContent>
                  </Card>
                )}
              </TabsContent>

              {/* Documents Tab */}
              <TabsContent value="documents" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <FileText className="h-5 w-5" />
                      Associated Documents
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {fraudDetail?.documents && fraudDetail.documents.length > 0 ? (
                      <div className="space-y-3">
                        {fraudDetail.documents.map((doc) => (
                          <div
                            key={doc.documentId}
                            className="rounded-lg border border-border p-4 space-y-3"
                          >
                            <div className="flex items-start justify-between">
                              <div className="flex items-start gap-3">
                                <FileText className="h-8 w-8 text-primary mt-1" />
                                <div>
                                  <h4 className="text-sm font-semibold">{doc.fileName}</h4>
                                  <div className="flex items-center gap-2 mt-1">
                                    <Badge variant="outline" className="text-xs">
                                      {doc.fileType}
                                    </Badge>
                                    <span className="text-xs text-muted-foreground">
                                      {(doc.fileSize / 1024).toFixed(1)} KB
                                    </span>
                                    <Badge variant={doc.ocrStatus === 'completed' ? 'default' : 'secondary'} className="text-xs">
                                      {doc.ocrStatus}
                                    </Badge>
                                  </div>
                                </div>
                              </div>
                              <Button variant="outline" size="sm">
                                <Eye className="mr-2 h-3 w-3" />
                                View
                              </Button>
                            </div>
                            {doc.extractedText && (
                              <>
                                <Separator />
                                <div>
                                  <p className="text-xs font-medium text-muted-foreground mb-2">
                                    Extracted Text (OCR)
                                  </p>
                                  <div className="bg-muted p-3 rounded-md max-h-48 overflow-y-auto">
                                    <p className="text-xs whitespace-pre-wrap">
                                      {doc.extractedText.slice(0, 500)}
                                      {doc.extractedText.length > 500 && '...'}
                                    </p>
                                  </div>
                                </div>
                              </>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center py-12">
                        <FileText className="h-12 w-12 text-muted-foreground mb-4" />
                        <p className="text-sm text-muted-foreground">No documents attached</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Timeline Tab */}
              <TabsContent value="timeline" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Calendar className="h-5 w-5" />
                      Alert Timeline
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-0">
                      {fraudDetail?.alerts.map((alert, index) => (
                        <div key={alert.alertId} className="relative flex gap-4 py-4">
                          {index < (fraudDetail.alerts.length - 1) && (
                            <div className="absolute bottom-0 left-[15px] top-12 w-px bg-border" />
                          )}
                          <div className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
                            <ShieldAlert className="h-4 w-4 text-primary" />
                          </div>
                          <div className="flex-1 space-y-1">
                            <div className="flex items-center gap-2">
                              <h4 className="text-sm font-semibold">
                                {formatAlertType(alert.alertType)} Detected
                              </h4>
                              <Badge className={cn(
                                "text-xs",
                                alert.severity === "critical" && "bg-destructive",
                                alert.severity === "high" && "bg-warning"
                              )}>
                                {alert.severity}
                              </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {alert.description}
                            </p>
                            <div className="flex items-center gap-4 pt-1">
                              <span className="text-xs text-muted-foreground">
                                {formatDistanceToNow(new Date(alert.createdAt), { addSuffix: true })}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                Risk: {Math.round(alert.riskScore)}
                              </span>
                              <Badge variant="outline" className="text-xs capitalize">
                                {alert.agentType}
                              </Badge>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </main>
      </div>
    </div>
  )
}
