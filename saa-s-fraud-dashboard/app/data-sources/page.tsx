"use client"

import { TopNavbar } from "@/components/dashboard/top-navbar"
import { LeftSidebar } from "@/components/dashboard/left-sidebar"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Database, CheckCircle2, Activity, RefreshCw, Settings } from "lucide-react"

const dataSources = [
  {
    name: "P2P Connector",
    type: "Peer-to-Peer Transactions",
    status: "active",
    lastSync: "2 min ago",
    records: "4,132",
    port: "8081",
    health: "healthy"
  },
  {
    name: "TE Connector",
    type: "Travel & Entertainment",
    status: "active",
    lastSync: "5 min ago",
    records: "2,847",
    port: "8082",
    health: "healthy"
  },
  {
    name: "Document Connector",
    type: "Invoice Processing",
    status: "active",
    lastSync: "1 min ago",
    records: "8,630",
    port: "8083",
    health: "healthy"
  },
  {
    name: "PostgreSQL Database",
    type: "Primary Data Store",
    status: "active",
    lastSync: "Real-time",
    records: "15,609",
    port: "5432",
    health: "healthy"
  },
  {
    name: "Neo4j Graph DB",
    type: "Relationship Analysis",
    status: "active",
    lastSync: "10 min ago",
    records: "24,500",
    port: "7687",
    health: "healthy"
  },
]

const mlServices = [
  {
    name: "OCR Service",
    description: "Document text extraction",
    status: "active",
    port: "8101",
    processed: "8,630 documents"
  },
  {
    name: "Embedding Service",
    description: "Semantic text analysis",
    status: "active",
    port: "8102",
    processed: "12,453 records"
  },
  {
    name: "Isolation Forest",
    description: "Anomaly detection",
    status: "active",
    port: "8103",
    processed: "4,132 transactions"
  },
  {
    name: "Graph Analysis",
    description: "Network pattern detection",
    status: "active",
    port: "8104",
    processed: "24,500 nodes"
  },
]

export default function DataSourcesPage() {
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
                  Data Sources
                </h1>
                <p className="text-sm text-muted-foreground">
                  Manage data connectors and integration services
                </p>
              </div>
              <Button>
                <Database className="mr-2 h-4 w-4" />
                Add Data Source
              </Button>
            </div>

            {/* Overview Stats */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Active Sources
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{dataSources.length}</div>
                  <p className="text-xs text-muted-foreground mt-1">All operational</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    ML Services
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{mlServices.length}</div>
                  <p className="text-xs text-muted-foreground mt-1">Processing data</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Total Records
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">15.6K</div>
                  <p className="text-xs text-muted-foreground mt-1">Processed today</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    System Health
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-primary" />
                    <span className="text-sm font-semibold">Healthy</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">All systems operational</p>
                </CardContent>
              </Card>
            </div>

            {/* Data Connectors */}
            <Card>
              <CardHeader>
                <CardTitle>Data Connectors</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Transaction and document data sources
                </p>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {dataSources.map((source) => (
                    <div
                      key={source.name}
                      className="flex items-center justify-between rounded-lg border border-border p-4 hover:border-primary/30 transition-colors"
                    >
                      <div className="flex items-center gap-4">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                          <Database className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-sm">{source.name}</h3>
                            <Badge variant="outline" className="text-xs">
                              :{source.port}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">{source.type}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-6">
                        <div className="text-right">
                          <p className="text-xs text-muted-foreground">Last Sync</p>
                          <p className="text-sm font-medium">{source.lastSync}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-muted-foreground">Records</p>
                          <p className="text-sm font-medium">{source.records}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="h-5 w-5 text-primary" />
                          <Badge variant="outline" className="text-xs capitalize">
                            {source.status}
                          </Badge>
                        </div>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="sm">
                            <RefreshCw className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm">
                            <Settings className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* ML Services */}
            <Card>
              <CardHeader>
                <CardTitle>ML Services</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Machine learning and AI processing services
                </p>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {mlServices.map((service) => (
                    <div
                      key={service.name}
                      className="flex items-center justify-between rounded-lg border border-border p-4 hover:border-primary/30 transition-colors"
                    >
                      <div className="flex items-center gap-4">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-2/10">
                          <Activity className="h-5 w-5 text-chart-2" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-sm">{service.name}</h3>
                            <Badge variant="outline" className="text-xs">
                              :{service.port}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">{service.description}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-6">
                        <div className="text-right">
                          <p className="text-xs text-muted-foreground">Processed</p>
                          <p className="text-sm font-medium">{service.processed}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="h-5 w-5 text-primary" />
                          <Badge variant="outline" className="text-xs capitalize">
                            {service.status}
                          </Badge>
                        </div>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="sm">
                            <RefreshCw className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm">
                            <Settings className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Connection Info */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Database Connections</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm">PostgreSQL</span>
                      <Badge variant="outline">12/100 connections</Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Neo4j</span>
                      <Badge variant="outline">5/50 connections</Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Cache (Redis)</span>
                      <Badge variant="outline">8/100 connections</Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Data Processing Queue</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm">OCR Queue</span>
                      <Badge>0 pending</Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Analysis Queue</span>
                      <Badge>0 pending</Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Embedding Queue</span>
                      <Badge>0 pending</Badge>
                    </div>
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
