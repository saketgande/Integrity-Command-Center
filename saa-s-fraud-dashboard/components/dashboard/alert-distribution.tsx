"use client"

import { useEffect, useState } from "react"
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { apiClient, formatAlertType } from "@/lib/api"

const colors = [
  "hsl(0, 72%, 55%)",
  "hsl(35, 92%, 55%)",
  "hsl(200, 80%, 55%)",
  "hsl(160, 84%, 50%)",
  "hsl(270, 60%, 60%)",
  "hsl(215, 14%, 40%)",
]

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: Array<{ value: number }>
  label?: string
}) {
  if (!active || !payload) return null

  return (
    <div className="rounded-lg border border-border bg-card p-3 shadow-lg">
      <p className="text-xs font-medium text-foreground">{label}</p>
      <p className="mt-1 text-xs text-muted-foreground">
        {payload[0].value} alerts
      </p>
    </div>
  )
}

export function AlertDistribution() {
  const [data, setData] = useState<Array<{ category: string; count: number; color: string }>>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchData = async () => {
      try {
        const alertTypes = await apiClient.getAlertTypes("24h")
        console.log('Alert types received:', alertTypes) // Debug log
        const chartData = alertTypes.slice(0, 6).map((item, index) => ({
          category: formatAlertType(item.alert_type),
          count: item.count,
          color: colors[index % colors.length]
        }))
        console.log('Chart data:', chartData) // Debug log
        setData(chartData)
      } catch (error) {
        console.error('Failed to fetch alert distribution:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
    // Refresh every 30 seconds
    const interval = setInterval(fetchData, 30000)
    return () => clearInterval(interval)
  }, [])

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium text-foreground">
          Alert Distribution
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Breakdown by category (Last 24h)
        </p>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="h-64 flex items-center justify-center">
            <div className="animate-pulse text-sm text-muted-foreground">Loading...</div>
          </div>
        ) : data.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-sm text-muted-foreground">
            No alert data available
          </div>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} barCategoryGap="20%">
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="hsl(220, 14%, 16%)"
                  vertical={false}
                />
                <XAxis
                  dataKey="category"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "hsl(215, 14%, 55%)", fontSize: 11 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "hsl(215, 14%, 55%)", fontSize: 11 }}
                />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: "hsl(220, 14%, 12%)" }} />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {data.map((entry) => (
                    <Cell key={entry.category} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
