"use client"

import { useEffect, useState } from "react"
import { TopNavbar } from "@/components/dashboard/top-navbar"
import { LeftSidebar } from "@/components/dashboard/left-sidebar"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from "recharts"
import { Activity, TrendingUp, AlertTriangle, CheckCircle2 } from "lucide-react"
import { apiClient } from "@/lib/api"
import { format, parseISO } from "date-fns"

export default function MonitoringPage() {
  const [hourlyData, setHourlyData] = useState<any[]>([])
  const [stats, setStats] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsData, hourlyResponse] = await Promise.all([
          apiClient.getStats(),
          fetch('/api/analytics/hourly').then(r => r.json())
        ])

        setStats(statsData)
        
        if (hourlyResponse.hourlyData) {
          const chartData = hourlyResponse.hourlyData.reverse().map((item: any) => ({
            time: format(parseISO(item.hour), 'HH:mm'),
            alerts: Number(item.open_alerts || 0),
            critical: Number(item.critical || 0),
            resolved: Number(item.resolved || 0)
          }))
          setHourlyData(chartData)
        }
      } catch (error) {
        console.error('Failed to fetch monitoring data:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
    const interval = setInterval(fetchData, 30000)
    return () => clearInterval(interval)
  }, [])

  const systemHealth = {
    apiGateway: "healthy",
    database: "healthy",
    mlServices: "healthy",
    agents: "healthy"
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <TopNavbar />
      <div className="flex flex-1">
        <LeftSidebar />
        <main className="flex-1 overflow-auto">
          <div className="flex flex-col gap-6 p-6">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                System Monitoring
              </h1>
              <p className="text-sm text-muted-foreground">
                Real-time system performance and health metrics
              </p>
            </div>

            {/* System Health */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                    <Activity className="h-4 w-4" />
                    API Gateway
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-primary" />
                    <span className="text-sm font-semibold capitalize">{systemHealth.apiGateway}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">Response time: 45ms</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                    <Activity className="h-4 w-4" />
                    Database
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-primary" />
                    <span className="text-sm font-semibold capitalize">{systemHealth.database}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">Connections: 12/100</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                    <Activity className="h-4 w-4" />
                    ML Services
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-primary" />
                    <span className="text-sm font-semibold capitalize">{systemHealth.mlServices}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">4/4 services online</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                    <Activity className="h-4 w-4" />
                    Detection Agents
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-primary" />
                    <span className="text-sm font-semibold capitalize">{systemHealth.agents}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">3/3 agents active</p>
                </CardContent>
              </Card>
            </div>

            {/* Performance Metrics */}
            {stats && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      Total Transactions
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-2">
                      <div className="text-2xl font-bold">{stats.totalTransactions.toLocaleString()}</div>
                      <TrendingUp className="h-4 w-4 text-primary" />
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">Processed today</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      Detection Rate
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {((stats.unusualTransactions / stats.totalTransactions) * 100).toFixed(1)}%
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">Fraud detection rate</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      Active Alerts
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-2">
                      <div className="text-2xl font-bold">{stats.unassigned.toLocaleString()}</div>
                      <AlertTriangle className="h-4 w-4 text-warning" />
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">Requires attention</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      System Uptime
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">99.9%</div>
                    <p className="text-xs text-muted-foreground mt-1">Last 30 days</p>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Alert Volume Chart */}
            <Card>
              <CardHeader>
                <CardTitle>Alert Volume (Last 24 Hours)</CardTitle>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="flex h-64 items-center justify-center">
                    <div className="text-sm text-muted-foreground">Loading chart...</div>
                  </div>
                ) : hourlyData.length === 0 ? (
                  <div className="flex h-64 items-center justify-center">
                    <div className="text-sm text-muted-foreground">No data available</div>
                  </div>
                ) : (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={hourlyData}>
                        <defs>
                          <linearGradient id="alertGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="hsl(160, 84%, 50%)" stopOpacity={0.3} />
                            <stop offset="100%" stopColor="hsl(160, 84%, 50%)" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="criticalGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="hsl(0, 72%, 55%)" stopOpacity={0.3} />
                            <stop offset="100%" stopColor="hsl(0, 72%, 55%)" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(220, 14%, 16%)" vertical={false} />
                        <XAxis
                          dataKey="time"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: "hsl(215, 14%, 55%)", fontSize: 11 }}
                        />
                        <YAxis
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: "hsl(215, 14%, 55%)", fontSize: 11 }}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "hsl(222, 47%, 11%)",
                            border: "1px solid hsl(215, 20%, 25%)",
                            borderRadius: "8px"
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="alerts"
                          stroke="hsl(160, 84%, 50%)"
                          strokeWidth={2}
                          fill="url(#alertGradient)"
                          name="Total Alerts"
                        />
                        <Area
                          type="monotone"
                          dataKey="critical"
                          stroke="hsl(0, 72%, 55%)"
                          strokeWidth={2}
                          fill="url(#criticalGradient)"
                          name="Critical"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Service Status Details */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Service Response Times</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {[
                      { name: "API Gateway", time: 45, status: "healthy" },
                      { name: "Fraud Detection", time: 120, status: "healthy" },
                      { name: "Compliance Check", time: 85, status: "healthy" },
                      { name: "Case Management", time: 95, status: "healthy" },
                    ].map((service) => (
                      <div key={service.name} className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <CheckCircle2 className="h-4 w-4 text-primary" />
                          <span className="text-sm">{service.name}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-muted-foreground">{service.time}ms</span>
                          <Badge variant="outline" className="text-xs capitalize">
                            {service.status}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Recent System Events</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {[
                      { event: "ML model update completed", time: "2 min ago", type: "success" },
                      { event: "Database backup successful", time: "15 min ago", type: "success" },
                      { event: "Agent sync completed", time: "32 min ago", type: "success" },
                      { event: "Cache refresh completed", time: "1 hr ago", type: "success" },
                    ].map((item, i) => (
                      <div key={i} className="flex items-start gap-3">
                        <CheckCircle2 className="h-4 w-4 text-primary mt-0.5" />
                        <div className="flex-1">
                          <p className="text-sm">{item.event}</p>
                          <p className="text-xs text-muted-foreground">{item.time}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
