"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { TopNavbar } from "@/components/dashboard/top-navbar"
import { LeftSidebar } from "@/components/dashboard/left-sidebar"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { apiClient, formatAlertType } from "@/lib/api"
import { formatDistanceToNow } from "date-fns"
import {
  Bell,
  CheckCircle2,
  AlertTriangle,
  Info,
  ShieldAlert,
  Settings
} from "lucide-react"

export default function NotificationsPage() {
  const router = useRouter()
  const [alerts, setAlerts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const data = await apiClient.getRecentAlerts(20)
        setAlerts(data)
      } catch (error) {
        console.error('Failed to fetch notifications:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchNotifications()
    const interval = setInterval(fetchNotifications, 30000)
    return () => clearInterval(interval)
  }, [])

  const getIcon = (severity: string) => {
    switch (severity) {
      case 'critical':
        return <ShieldAlert className="h-5 w-5 text-destructive" />
      case 'high':
        return <AlertTriangle className="h-5 w-5 text-warning" />
      case 'medium':
        return <Info className="h-5 w-5 text-chart-2" />
      default:
        return <Bell className="h-5 w-5 text-muted-foreground" />
    }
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
                  Notifications
                </h1>
                <p className="text-sm text-muted-foreground">
                  Stay updated on fraud detection alerts and system events
                </p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm">
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  Mark All Read
                </Button>
                <Button variant="outline" size="sm">
                  <Settings className="mr-2 h-4 w-4" />
                  Settings
                </Button>
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Unread
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{alerts.length}</div>
                  <p className="text-xs text-muted-foreground mt-1">New notifications</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Critical
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-destructive">
                    {alerts.filter(a => a.severity === 'critical').length}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">Requires attention</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Today
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {alerts.filter(a => {
                      const alertDate = new Date(a.createdAt).toDateString()
                      const today = new Date().toDateString()
                      return alertDate === today
                    }).length}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">Alerts today</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    This Week
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{alerts.length}</div>
                  <p className="text-xs text-muted-foreground mt-1">Total this week</p>
                </CardContent>
              </Card>
            </div>

            {/* Notification Settings */}
            <Card>
              <CardHeader>
                <CardTitle>Notification Preferences</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Configure how you receive notifications
                </p>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {[
                    { label: "Critical Alerts", description: "Notify immediately for critical severity alerts", enabled: true },
                    { label: "High Priority Alerts", description: "Notify for high priority alerts", enabled: true },
                    { label: "Email Notifications", description: "Send email summaries daily", enabled: true },
                    { label: "System Updates", description: "Notify about system status changes", enabled: false },
                    { label: "Weekly Reports", description: "Receive weekly fraud summary reports", enabled: true },
                  ].map((pref, i) => (
                    <div key={i} className="flex items-center justify-between py-2">
                      <div>
                        <p className="text-sm font-medium">{pref.label}</p>
                        <p className="text-xs text-muted-foreground">{pref.description}</p>
                      </div>
                      <Switch defaultChecked={pref.enabled} />
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Notifications List */}
            <Card>
              <CardHeader>
                <CardTitle>Recent Notifications</CardTitle>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="flex items-center justify-center py-12">
                    <div className="text-sm text-muted-foreground">Loading notifications...</div>
                  </div>
                ) : alerts.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12">
                    <Bell className="h-12 w-12 text-muted-foreground mb-4" />
                    <div className="text-sm text-muted-foreground">No new notifications</div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {alerts.map((alert) => (
                      <div
                        key={alert.alertId}
                        className="flex items-start gap-4 rounded-lg border border-border p-4 hover:border-primary/30 transition-colors cursor-pointer"
                        onClick={() => router.push(`/alerts/${alert.alertId}`)}
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted">
                          {getIcon(alert.severity)}
                        </div>
                        <div className="flex-1 space-y-1">
                          <div className="flex items-center gap-2">
                            <h4 className="text-sm font-semibold">
                              {formatAlertType(alert.alertType)}
                            </h4>
                            <Badge
                              variant={alert.severity === 'critical' ? 'destructive' : 'secondary'}
                              className="text-xs capitalize"
                            >
                              {alert.severity}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground line-clamp-2">
                            {alert.description}
                          </p>
                          <div className="flex items-center gap-4 pt-1">
                            <span className="text-xs text-muted-foreground">
                              {formatDistanceToNow(new Date(alert.createdAt), { addSuffix: true })}
                            </span>
                            <Badge variant="outline" className="text-xs">
                              Risk: {Math.round(alert.riskScore)}
                            </Badge>
                            <Badge variant="outline" className="text-xs font-mono">
                              {alert.alertId.slice(0, 8)}
                            </Badge>
                          </div>
                        </div>
                        <Button variant="ghost" size="sm">
                          View
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    </div>
  )
}
