"use client"

import { useEffect, useState } from "react"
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
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { apiClient, formatAlertType } from "@/lib/api"
import { Search, Download, TrendingUp, AlertTriangle } from "lucide-react"
import { cn } from "@/lib/utils"

interface VendorEntity {
  entity_id: string
  entity_type: string
  alert_count: number
  avg_risk_score: number
  alert_types: string
  critical_alerts: number
  high_alerts: number
}

export default function VendorsPage() {
  const [vendors, setVendors] = useState<VendorEntity[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Try new endpoint first, fallback to alerts-based aggregation
        try {
          const response = await fetch('/api/analytics/high-risk-entities?limit=50')
          const result = await response.json()
          if (result.highRiskEntities && result.highRiskEntities.length > 0) {
            setVendors(result.highRiskEntities.map((e: any) => ({
              ...e,
              avg_risk_score: Math.round(Number(e.avg_risk_score))
            })))
            setLoading(false)
            return
          }
        } catch (e) {
          // Fallback
        }

        // Fallback: aggregate from alerts
        const alerts = await apiClient.getRecentAlerts(100)
        const entityMap = new Map<string, any>()
        
        alerts.forEach(alert => {
          if (alert.riskScore >= 50) {
            const key = alert.entityId
            if (!entityMap.has(key)) {
              entityMap.set(key, {
                entity_id: alert.entityId,
                entity_type: alert.entityType,
                alert_count: 0,
                risk_scores: [],
                alert_types: new Set(),
                critical_count: 0,
                high_count: 0
              })
            }
            const entity = entityMap.get(key)
            entity.alert_count++
            entity.risk_scores.push(alert.riskScore)
            entity.alert_types.add(alert.alertType)
            if (alert.severity === 'critical') entity.critical_count++
            if (alert.severity === 'high') entity.high_count++
          }
        })

        const vendorData = Array.from(entityMap.values())
          .map(entity => ({
            entity_id: entity.entity_id,
            entity_type: entity.entity_type,
            alert_count: entity.alert_count,
            avg_risk_score: Math.round(
              entity.risk_scores.reduce((a: number, b: number) => a + b, 0) / entity.risk_scores.length
            ),
            alert_types: Array.from(entity.alert_types).join(', '),
            critical_alerts: entity.critical_count,
            high_alerts: entity.high_count
          }))
          .sort((a, b) => b.avg_risk_score - a.avg_risk_score)

        setVendors(vendorData)
      } catch (error) {
        console.error('Failed to fetch vendors:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
    const interval = setInterval(fetchData, 60000)
    return () => clearInterval(interval)
  }, [])

  const filteredVendors = vendors.filter(vendor =>
    vendor.entity_id.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const stats = {
    total: vendors.length,
    highRisk: vendors.filter(v => v.avg_risk_score >= 80).length,
    mediumRisk: vendors.filter(v => v.avg_risk_score >= 60 && v.avg_risk_score < 80).length,
    monitored: vendors.length,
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
                  Vendors & Entities
                </h1>
                <p className="text-sm text-muted-foreground">
                  Monitor high-risk vendors and transaction entities
                </p>
              </div>
              <Button variant="outline" size="sm">
                <Download className="mr-2 h-4 w-4" />
                Export
              </Button>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Total Entities
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.total}</div>
                  <p className="text-xs text-muted-foreground mt-1">Tracked entities</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    High Risk
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <div className="text-2xl font-bold text-destructive">{stats.highRisk}</div>
                    <AlertTriangle className="h-5 w-5 text-destructive" />
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">Risk score ≥ 80</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Medium Risk
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-warning">{stats.mediumRisk}</div>
                  <p className="text-xs text-muted-foreground mt-1">Risk score 60-79</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Monitored
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <div className="text-2xl font-bold">{stats.monitored}</div>
                    <TrendingUp className="h-5 w-5 text-primary" />
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">Active monitoring</p>
                </CardContent>
              </Card>
            </div>

            {/* Search */}
            <Card>
              <CardContent className="pt-6">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search by entity ID..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Vendors Table */}
            <Card>
              <CardHeader>
                <CardTitle>High-Risk Entities</CardTitle>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="flex items-center justify-center py-12">
                    <div className="text-sm text-muted-foreground">Loading entities...</div>
                  </div>
                ) : filteredVendors.length === 0 ? (
                  <div className="flex items-center justify-center py-12">
                    <div className="text-sm text-muted-foreground">No entities found</div>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Entity</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Risk Score</TableHead>
                        <TableHead>Alerts</TableHead>
                        <TableHead>Alert Types</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredVendors.map((vendor) => (
                        <TableRow key={vendor.entity_id}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <Avatar className="h-8 w-8">
                                <AvatarFallback
                                  className={cn(
                                    "text-[10px] font-bold",
                                    vendor.avg_risk_score >= 90
                                      ? "bg-destructive/15 text-destructive"
                                      : vendor.avg_risk_score >= 80
                                        ? "bg-warning/15 text-warning"
                                        : "bg-chart-2/15 text-chart-2"
                                  )}
                                >
                                  {vendor.entity_id.slice(0, 2).toUpperCase()}
                                </AvatarFallback>
                              </Avatar>
                              <span className="font-mono text-xs">{vendor.entity_id.slice(0, 12)}...</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-xs capitalize">
                              {vendor.entity_type}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <span
                              className={cn(
                                "inline-flex items-center justify-center rounded-md px-2 py-1 text-sm font-bold",
                                vendor.avg_risk_score >= 90
                                  ? "bg-destructive/15 text-destructive"
                                  : vendor.avg_risk_score >= 80
                                    ? "bg-warning/15 text-warning"
                                    : vendor.avg_risk_score >= 60
                                      ? "bg-chart-2/15 text-chart-2"
                                      : "bg-muted text-muted-foreground"
                              )}
                            >
                              {vendor.avg_risk_score}
                            </span>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col gap-1">
                              <span className="text-sm font-semibold">{vendor.alert_count}</span>
                              <div className="flex gap-2 text-xs text-muted-foreground">
                                {vendor.critical_alerts > 0 && (
                                  <span className="text-destructive">{vendor.critical_alerts} critical</span>
                                )}
                                {vendor.high_alerts > 0 && (
                                  <span className="text-warning">{vendor.high_alerts} high</span>
                                )}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {vendor.alert_types.split(', ').slice(0, 2).map((type, i) => (
                                <Badge
                                  key={i}
                                  variant="secondary"
                                  className="text-[9px]"
                                >
                                  {formatAlertType(type)}
                                </Badge>
                              ))}
                              {vendor.alert_types.split(', ').length > 2 && (
                                <Badge variant="outline" className="text-[9px]">
                                  +{vendor.alert_types.split(', ').length - 2}
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={vendor.avg_risk_score >= 80 ? "destructive" : "secondary"}
                              className="text-xs"
                            >
                              {vendor.avg_risk_score >= 80 ? "High Risk" : "Monitored"}
                            </Badge>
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
