"use client"

import { useEffect, useState } from "react"
import {
  ShieldAlert,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  Activity,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { apiClient, type Stats, type CaseStats, calculateFraudRate } from "@/lib/api"

export function MetricCards() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [caseStats, setCaseStats] = useState<CaseStats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsData, casesData] = await Promise.all([
          apiClient.getStats(),
          apiClient.getCaseStats().catch(() => ({ total: 0, byStatus: {} })),
        ])
        setStats(statsData)
        setCaseStats(casesData)
      } catch (error) {
        console.error('Failed to fetch stats:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
    // Refresh every 30 seconds
    const interval = setInterval(fetchData, 30000)
    return () => clearInterval(interval)
  }, [])

  if (loading || !stats) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[...Array(4)].map((_, i) => (
          <Card key={i} className="animate-pulse">
            <CardHeader className="pb-2">
              <div className="h-4 w-20 bg-muted rounded" />
            </CardHeader>
            <CardContent>
              <div className="h-8 w-16 bg-muted rounded" />
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  const fraudRate = calculateFraudRate(stats)
  const resolvedCases = caseStats?.byStatus?.resolved || 0

  const metrics = [
    {
      title: "Total Transactions",
      value: stats.totalTransactions.toLocaleString(),
      change: "+12%",
      description: "vs. last month",
      icon: Activity,
      iconColor: "text-primary",
      iconBg: "bg-primary/10",
      trend: "up" as const,
    },
    {
      title: "Flagged Transactions",
      value: stats.unusualTransactions.toLocaleString(),
      change: `${fraudRate.toFixed(1)}%`,
      description: "fraud rate",
      icon: ShieldAlert,
      iconColor: "text-destructive",
      iconBg: "bg-destructive/10",
      trend: "up" as const,
    },
    {
      title: "Open Alerts",
      value: stats.unassigned.toLocaleString(),
      change: stats.totalAlerts.toLocaleString(),
      description: "total alerts",
      icon: AlertTriangle,
      iconColor: "text-warning",
      iconBg: "bg-warning/10",
      trend: "neutral" as const,
    },
    {
      title: "Cases Resolved",
      value: resolvedCases.toLocaleString(),
      change: `${caseStats?.total || 0}`,
      description: "total cases",
      icon: ArrowUpRight,
      iconColor: "text-primary",
      iconBg: "bg-primary/10",
      trend: "up" as const,
    },
  ]

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {metrics.map((metric) => (
        <Card
          key={metric.title}
          className="group relative overflow-hidden transition-colors hover:border-primary/30"
        >
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              {metric.title}
            </CardTitle>
            <div
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-md",
                metric.iconBg
              )}
            >
              <metric.icon className={cn("h-4 w-4", metric.iconColor)} />
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-end gap-2">
              <span className="text-2xl font-bold tracking-tight text-foreground">
                {metric.value}
              </span>
              {metric.trend !== "neutral" && (
                <span
                  className={cn(
                    "mb-0.5 flex items-center gap-0.5 text-xs font-medium",
                    metric.trend === "up" ? "text-primary" : "text-muted-foreground"
                  )}
                >
                  {metric.trend === "up" ? (
                    <TrendingUp className="h-3 w-3" />
                  ) : (
                    <TrendingDown className="h-3 w-3" />
                  )}
                  {metric.change}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {metric.description}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
