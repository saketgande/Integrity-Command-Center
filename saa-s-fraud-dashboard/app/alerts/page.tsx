"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { TopNavbar } from "@/components/dashboard/top-navbar"
import { LeftSidebar } from "@/components/dashboard/left-sidebar"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { apiClient, type Alert, formatAlertType } from "@/lib/api"
import { formatDistanceToNow } from "date-fns"
import { Search, Filter, Download, Eye } from "lucide-react"
import { cn } from "@/lib/utils"

function SeverityBadge({ severity }: { severity: string }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "text-[10px] font-semibold uppercase tracking-wider",
        severity === "critical" &&
          "border-destructive/40 bg-destructive/10 text-destructive",
        severity === "high" &&
          "border-warning/40 bg-warning/10 text-warning",
        severity === "medium" &&
          "border-chart-2/40 bg-chart-2/10 text-chart-2",
        severity === "low" &&
          "border-muted-foreground/40 bg-muted text-muted-foreground"
      )}
    >
      {severity}
    </Badge>
  )
}

export default function AlertsPage() {
  const router = useRouter()
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [severityFilter, setSeverityFilter] = useState<string>("all")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [fraudTypeFilter, setFraudTypeFilter] = useState<string>("all")

  useEffect(() => {
    const fetchAlerts = async () => {
      try {
        const data = await apiClient.getRecentAlerts(50)
        setAlerts(data)
      } catch (error) {
        console.error('Failed to fetch alerts:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchAlerts()
    const interval = setInterval(fetchAlerts, 30000)
    return () => clearInterval(interval)
  }, [])

  const filteredAlerts = alerts.filter(alert => {
    const matchesSearch = 
      alert.alertId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      alert.alertType.toLowerCase().includes(searchQuery.toLowerCase()) ||
      alert.description.toLowerCase().includes(searchQuery.toLowerCase())
    
    const matchesSeverity = severityFilter === "all" || alert.severity === severityFilter
    const matchesStatus = statusFilter === "all" || alert.status === statusFilter
    const matchesFraudType = fraudTypeFilter === "all" || alert.alertType === fraudTypeFilter

    return matchesSearch && matchesSeverity && matchesStatus && matchesFraudType
  })

  // Get unique fraud types from alerts
  const fraudTypes = Array.from(new Set(alerts.map(a => a.alertType))).sort()

  const stats = {
    total: alerts.length,
    critical: alerts.filter(a => a.severity === 'critical').length,
    high: alerts.filter(a => a.severity === 'high').length,
    open: alerts.filter(a => a.status === 'open').length,
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <TopNavbar />
      <div className="flex flex-1">
        <LeftSidebar />
        <main className="flex-1 overflow-auto">
          <div className="flex flex-col gap-6 p-6">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                  Alerts
                </h1>
                <p className="text-sm text-muted-foreground">
                  Monitor and manage fraud detection alerts
                </p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm">
                  <Download className="mr-2 h-4 w-4" />
                  Export
                </Button>
              </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Total Alerts
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.total}</div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Critical
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-destructive">{stats.critical}</div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    High Priority
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-warning">{stats.high}</div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Open
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.open}</div>
                </CardContent>
              </Card>
            </div>

            {/* Filters */}
            <Card>
              <CardContent className="pt-6">
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col gap-4 md:flex-row">
                    <div className="flex-1">
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          placeholder="Search alerts..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="pl-10"
                        />
                      </div>
                    </div>
                    <Select value={severityFilter} onValueChange={setSeverityFilter}>
                      <SelectTrigger className="w-full md:w-[180px]">
                        <Filter className="mr-2 h-4 w-4" />
                        <SelectValue placeholder="Severity" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Severities</SelectItem>
                        <SelectItem value="critical">Critical</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="low">Low</SelectItem>
                      </SelectContent>
                    </Select>
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                      <SelectTrigger className="w-full md:w-[180px]">
                        <SelectValue placeholder="Status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Status</SelectItem>
                        <SelectItem value="open">Open</SelectItem>
                        <SelectItem value="investigating">Investigating</SelectItem>
                        <SelectItem value="resolved">Resolved</SelectItem>
                        <SelectItem value="closed">Closed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex flex-col gap-4 md:flex-row md:items-center">
                    <div className="flex items-center gap-2">
                      <Filter className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm font-medium text-muted-foreground">Fraud Type:</span>
                    </div>
                    <Select value={fraudTypeFilter} onValueChange={setFraudTypeFilter}>
                      <SelectTrigger className="w-full md:w-[250px]">
                        <SelectValue placeholder="All Fraud Types" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Fraud Types</SelectItem>
                        {fraudTypes.map((type) => (
                          <SelectItem key={type} value={type}>
                            {formatAlertType(type)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {fraudTypeFilter !== "all" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setFraudTypeFilter("all")}
                        className="text-xs"
                      >
                        Clear Filter
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Alerts Table */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">
                    Alerts ({filteredAlerts.length})
                  </CardTitle>
                  {(severityFilter !== "all" || statusFilter !== "all" || fraudTypeFilter !== "all") && (
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-xs">
                        {filteredAlerts.length} of {alerts.length} alerts
                      </Badge>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSeverityFilter("all")
                          setStatusFilter("all")
                          setFraudTypeFilter("all")
                        }}
                        className="text-xs h-7"
                      >
                        Clear All Filters
                      </Button>
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                {loading ? (
                  <div className="flex items-center justify-center py-12">
                    <div className="text-sm text-muted-foreground">Loading alerts...</div>
                  </div>
                ) : filteredAlerts.length === 0 ? (
                  <div className="flex items-center justify-center py-12">
                    <div className="text-sm text-muted-foreground">No alerts found</div>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Alert ID</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Severity</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead>Risk Score</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Time</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredAlerts.map((alert) => (
                        <TableRow 
                          key={alert.alertId}
                          className="cursor-pointer hover:bg-muted/50"
                          onClick={() => router.push(`/alerts/${alert.alertId}`)}
                        >
                          <TableCell className="font-mono text-xs">
                            {alert.alertId.slice(0, 8)}
                          </TableCell>
                          <TableCell className="text-xs">
                            {formatAlertType(alert.alertType)}
                          </TableCell>
                          <TableCell>
                            <SeverityBadge severity={alert.severity} />
                          </TableCell>
                          <TableCell className="max-w-xs truncate text-xs">
                            {alert.description}
                          </TableCell>
                          <TableCell>
                            <span
                              className={cn(
                                "inline-flex items-center justify-center rounded-md px-2 py-1 text-xs font-semibold",
                                alert.riskScore >= 80 &&
                                  "bg-destructive/15 text-destructive",
                                alert.riskScore >= 60 &&
                                  alert.riskScore < 80 &&
                                  "bg-warning/15 text-warning",
                                alert.riskScore < 60 &&
                                  "bg-muted text-muted-foreground"
                              )}
                            >
                              {Math.round(alert.riskScore)}
                            </span>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-xs capitalize">
                              {alert.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {formatDistanceToNow(new Date(alert.createdAt), { addSuffix: true })}
                          </TableCell>
                          <TableCell>
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation()
                                router.push(`/alerts/${alert.alertId}`)
                              }}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    </div>
  )
}
