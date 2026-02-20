"use client"

import { useEffect, useState } from "react"
import {
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  Eye,
  FileSearch,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { apiClient, type Alert, formatAlertType } from "@/lib/api"
import { formatDistanceToNow } from "date-fns"

interface Activity {
  icon: any
  iconColor: string
  iconBg: string
  title: string
  description: string
  time: string
}

function getIconForSeverity(severity: string) {
  switch (severity) {
    case 'critical':
      return { icon: ShieldAlert, iconColor: "text-destructive", iconBg: "bg-destructive/10" }
    case 'high':
      return { icon: AlertTriangle, iconColor: "text-warning", iconBg: "bg-warning/10" }
    case 'medium':
      return { icon: Eye, iconColor: "text-chart-2", iconBg: "bg-chart-2/10" }
    default:
      return { icon: CheckCircle2, iconColor: "text-primary", iconBg: "bg-primary/10" }
  }
}

export function ActivityFeed() {
  const [activities, setActivities] = useState<Activity[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchActivities = async () => {
      try {
        const alerts = await apiClient.getRecentAlerts(5)
        const activityData = alerts.map((alert: Alert) => {
          const iconConfig = getIconForSeverity(alert.severity)
          return {
            ...iconConfig,
            title: `${alert.severity.toUpperCase()} alert triggered`,
            description: alert.description || alert.title,
            time: formatDistanceToNow(new Date(alert.createdAt), { addSuffix: true })
          }
        })
        setActivities(activityData)
      } catch (error) {
        console.error('Failed to fetch activities:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchActivities()
    // Refresh every 20 seconds
    const interval = setInterval(fetchActivities, 20000)
    return () => clearInterval(interval)
  }, [])

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium text-foreground">
          Activity Feed
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Recent system events and actions
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-0">
        {loading ? (
          <div className="space-y-3 py-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex gap-3">
                <div className="h-8 w-8 rounded-full bg-muted animate-pulse" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 bg-muted animate-pulse rounded w-3/4" />
                  <div className="h-2 bg-muted animate-pulse rounded w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : activities.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            No recent activity
          </div>
        ) : (
          activities.map((activity, index) => (
            <div
              key={index}
              className="relative flex gap-3 py-3"
            >
              {index < activities.length - 1 && (
                <div className="absolute bottom-0 left-[15px] top-10 w-px bg-border" />
              )}
              <div
                className={cn(
                  "relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                  activity.iconBg
                )}
              >
                <activity.icon className={cn("h-3.5 w-3.5", activity.iconColor)} />
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="text-xs font-medium text-foreground">
                  {activity.title}
                </p>
                <p className="text-[11px] leading-relaxed text-muted-foreground line-clamp-2">
                  {activity.description}
                </p>
                <p className="text-[10px] text-muted-foreground/70">
                  {activity.time}
                </p>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  )
}
