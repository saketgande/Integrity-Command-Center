"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { MoreHorizontal } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"
import { apiClient, type Alert, formatAlertType } from "@/lib/api"
import { formatDistanceToNow } from "date-fns"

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

export function RecentAlertsTable() {
  const router = useRouter()
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchAlerts = async () => {
      try {
        const data = await apiClient.getRecentAlerts(10)
        setAlerts(data)
      } catch (error) {
        console.error('Failed to fetch alerts:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchAlerts()
    // Refresh every 15 seconds
    const interval = setInterval(fetchAlerts, 15000)
    return () => clearInterval(interval)
  }, [])

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <div>
          <CardTitle className="text-base font-semibold tracking-tight">
            Recent Alerts
          </CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Latest fraud detection alerts from all agents
          </p>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-2">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-12 bg-muted animate-pulse rounded" />
            ))}
          </div>
        ) : alerts.length === 0 ? (
          <div className="text-center py-8 text-sm text-muted-foreground">
            No recent alerts
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="h-8 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Alert ID
                </TableHead>
                <TableHead className="h-8 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Type
                </TableHead>
                <TableHead className="h-8 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Severity
                </TableHead>
                <TableHead className="h-8 text-right text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Score
                </TableHead>
                <TableHead className="h-8 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Time
                </TableHead>
                <TableHead className="h-8 w-8"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {alerts.map((alert) => (
                <TableRow
                  key={alert.alertId}
                  className="group border-border hover:bg-muted/30 cursor-pointer"
                  onClick={() => router.push(`/alerts/${alert.alertId}`)}
                >
                  <TableCell className="py-2.5 text-xs font-medium">
                    {alert.alertId.slice(0, 8)}
                  </TableCell>
                  <TableCell className="py-2.5 text-xs">
                    {formatAlertType(alert.alertType)}
                  </TableCell>
                  <TableCell className="py-2.5">
                    <SeverityBadge severity={alert.severity} />
                  </TableCell>
                  <TableCell className="py-2.5 text-right">
                    <span
                      className={cn(
                        "inline-flex items-center justify-center rounded-md px-1.5 py-0.5 text-xs font-semibold",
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
                  <TableCell className="py-2.5 text-xs text-muted-foreground">
                    {formatDistanceToNow(new Date(alert.createdAt), { addSuffix: true })}
                  </TableCell>
                  <TableCell className="py-2.5">
                    <button className="opacity-0 transition-opacity group-hover:opacity-100">
                      <MoreHorizontal className="h-4 w-4 text-muted-foreground" />
                    </button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}
