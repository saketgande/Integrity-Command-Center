"use client"

import { useEffect, useState } from "react"
import { ExternalLink } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { cn } from "@/lib/utils"
import { formatAlertType } from "@/lib/api"

interface HighRiskEntity {
  entity_id: string
  entity_type: string
  alert_count: number
  avg_risk_score: number
  max_risk_score: number
  critical_alerts: number
  high_alerts: number
  alert_types: string
  initials: string
}

export function HighRiskVendors() {
  const [entities, setEntities] = useState<HighRiskEntity[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Try the new endpoint first
        try {
          const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080'}/api/analytics/high-risk-entities?limit=5`)
          const result = await response.json()
          
          if (result.highRiskEntities && result.highRiskEntities.length > 0) {
            const entitiesWithInitials = result.highRiskEntities.map((entity: any) => {
              const id = entity.entity_id.slice(0, 8).toUpperCase()
              return {
                ...entity,
                initials: id.slice(0, 2),
                avg_risk_score: Math.round(Number(entity.avg_risk_score))
              }
            })
            setEntities(entitiesWithInitials)
            setLoading(false)
            return
          }
        } catch (e) {
          // Endpoint not available yet, use fallback
        }

        // Fallback: Use recent alerts to identify high-risk entities
        const alerts = await apiClient.getRecentAlerts(50)
        const entityMap = new Map<string, any>()
        
        alerts.forEach(alert => {
          if (alert.riskScore >= 70) {
            const key = alert.entityId
            if (!entityMap.has(key)) {
              entityMap.set(key, {
                entity_id: alert.entityId,
                entity_type: alert.entityType,
                alert_count: 0,
                risk_scores: [],
                alert_types: new Set()
              })
            }
            const entity = entityMap.get(key)
            entity.alert_count++
            entity.risk_scores.push(alert.riskScore)
            entity.alert_types.add(alert.alertType)
          }
        })

        const topEntities = Array.from(entityMap.values())
          .map(entity => ({
            entity_id: entity.entity_id,
            entity_type: entity.entity_type,
            alert_count: entity.alert_count,
            avg_risk_score: Math.round(
              entity.risk_scores.reduce((a: number, b: number) => a + b, 0) / entity.risk_scores.length
            ),
            alert_types: Array.from(entity.alert_types).join(', '),
            critical_alerts: entity.risk_scores.filter((s: number) => s >= 90).length,
            high_alerts: entity.risk_scores.filter((s: number) => s >= 70 && s < 90).length,
            initials: entity.entity_id.slice(0, 2).toUpperCase()
          }))
          .sort((a, b) => b.avg_risk_score - a.avg_risk_score)
          .slice(0, 5)

        setEntities(topEntities)
      } catch (error) {
        console.error('Failed to fetch high risk entities:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
    // Refresh every 60 seconds
    const interval = setInterval(fetchData, 60000)
    return () => clearInterval(interval)
  }, [])

  return (
    <Card className="xl:col-span-1">
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-sm font-medium text-foreground">
            High Risk Entities
          </CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Top flagged entities this week
          </p>
        </div>
        <button
          type="button"
          className="flex items-center gap-1 text-xs text-primary transition-colors hover:text-primary/80"
        >
          View all
          <ExternalLink className="h-3 w-3" />
        </button>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {loading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-20 bg-muted animate-pulse rounded-lg" />
            ))}
          </div>
        ) : entities.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            No high-risk entities found
          </div>
        ) : (
          entities.map((entity, index) => (
            <div
              key={entity.entity_id}
              className="flex items-center gap-3 rounded-lg border border-border p-3 transition-colors hover:border-primary/30 hover:bg-secondary/30"
            >
              <div className="flex items-center gap-3">
                <span className="w-4 text-center text-[10px] font-medium text-muted-foreground">
                  {index + 1}
                </span>
                <Avatar className="h-8 w-8">
                  <AvatarFallback
                    className={cn(
                      "text-[10px] font-bold",
                      entity.avg_risk_score >= 90
                        ? "bg-destructive/15 text-destructive"
                        : entity.avg_risk_score >= 80
                          ? "bg-warning/15 text-warning"
                          : "bg-chart-2/15 text-chart-2"
                    )}
                  >
                    {entity.initials}
                  </AvatarFallback>
                </Avatar>
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex items-center justify-between">
                  <span className="truncate text-xs font-medium text-foreground">
                    {entity.entity_type.toUpperCase()} - {entity.entity_id.slice(0, 8)}
                  </span>
                  <span
                    className={cn(
                      "font-mono text-xs font-bold",
                      entity.avg_risk_score >= 90
                        ? "text-destructive"
                        : entity.avg_risk_score >= 80
                          ? "text-warning"
                          : "text-chart-2"
                    )}
                  >
                    {entity.avg_risk_score}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-muted-foreground">
                    {entity.alert_count} alerts
                  </span>
                  {entity.critical_alerts > 0 && (
                    <>
                      <span className="text-border">{"/"}</span>
                      <span className="text-[10px] text-destructive">
                        {entity.critical_alerts} critical
                      </span>
                    </>
                  )}
                </div>
                <div className="flex flex-wrap gap-1">
                  {entity.alert_types.split(', ').slice(0, 2).map((type, i) => (
                    <Badge
                      key={i}
                      variant="outline"
                      className="border-destructive/30 bg-destructive/5 px-1.5 py-0 text-[9px] text-destructive"
                    >
                      {formatAlertType(type)}
                    </Badge>
                  ))}
                  {entity.alert_types.split(', ').length > 2 && (
                    <Badge
                      variant="outline"
                      className="border-muted-foreground/30 bg-muted px-1.5 py-0 text-[9px] text-muted-foreground"
                    >
                      +{entity.alert_types.split(', ').length - 2}
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  )
}
