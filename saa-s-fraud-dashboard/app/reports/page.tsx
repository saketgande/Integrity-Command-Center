"use client"

import { TopNavbar } from "@/components/dashboard/top-navbar"
import { LeftSidebar } from "@/components/dashboard/left-sidebar"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { FileText, Download, Calendar, Filter, TrendingUp } from "lucide-react"

const reports = [
  {
    title: "Daily Fraud Summary",
    description: "Comprehensive overview of fraud detection activities",
    lastGenerated: "Today, 9:00 AM",
    frequency: "Daily",
    format: "PDF",
    status: "ready"
  },
  {
    title: "Weekly Alert Analysis",
    description: "Detailed analysis of alerts and their outcomes",
    lastGenerated: "Yesterday",
    frequency: "Weekly",
    format: "Excel",
    status: "ready"
  },
  {
    title: "Monthly Risk Assessment",
    description: "Risk trends and high-risk entity analysis",
    lastGenerated: "Feb 1, 2026",
    frequency: "Monthly",
    format: "PDF",
    status: "ready"
  },
  {
    title: "Vendor Risk Report",
    description: "Top high-risk vendors and transaction patterns",
    lastGenerated: "3 days ago",
    frequency: "Weekly",
    format: "PDF",
    status: "ready"
  },
  {
    title: "Compliance Report",
    description: "Policy violations and compliance metrics",
    lastGenerated: "Today, 8:00 AM",
    frequency: "Daily",
    format: "PDF",
    status: "ready"
  },
  {
    title: "ML Model Performance",
    description: "Machine learning detection accuracy and metrics",
    lastGenerated: "Yesterday",
    frequency: "Weekly",
    format: "Excel",
    status: "ready"
  },
]

export default function ReportsPage() {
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
                  Reports
                </h1>
                <p className="text-sm text-muted-foreground">
                  Generate and download fraud detection reports
                </p>
              </div>
              <Button>
                <FileText className="mr-2 h-4 w-4" />
                Generate Custom Report
              </Button>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Reports Generated
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <div className="text-2xl font-bold">156</div>
                    <TrendingUp className="h-4 w-4 text-primary" />
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">This month</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Scheduled Reports
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">6</div>
                  <p className="text-xs text-muted-foreground mt-1">Active schedules</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Last Generated
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">Today</div>
                  <p className="text-xs text-muted-foreground mt-1">9:00 AM</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Storage Used
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">1.2 GB</div>
                  <p className="text-xs text-muted-foreground mt-1">Of 10 GB available</p>
                </CardContent>
              </Card>
            </div>

            {/* Filters */}
            <Card>
              <CardContent className="pt-6">
                <div className="flex flex-col gap-4 md:flex-row">
                  <Button variant="outline" size="sm">
                    <Calendar className="mr-2 h-4 w-4" />
                    Date Range
                  </Button>
                  <Button variant="outline" size="sm">
                    <Filter className="mr-2 h-4 w-4" />
                    Report Type
                  </Button>
                  <Button variant="outline" size="sm">
                    Format
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Reports Grid */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {reports.map((report) => (
                <Card key={report.title} className="hover:border-primary/30 transition-colors">
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <FileText className="h-8 w-8 text-primary" />
                      <Badge variant="outline" className="text-xs">
                        {report.format}
                      </Badge>
                    </div>
                    <CardTitle className="text-base mt-3">{report.title}</CardTitle>
                    <p className="text-xs text-muted-foreground mt-1">
                      {report.description}
                    </p>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Last Generated</span>
                        <span className="font-medium">{report.lastGenerated}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Frequency</span>
                        <Badge variant="secondary" className="text-xs">
                          {report.frequency}
                        </Badge>
                      </div>
                      <div className="flex gap-2 pt-2">
                        <Button size="sm" className="flex-1">
                          <Download className="mr-2 h-3 w-3" />
                          Download
                        </Button>
                        <Button size="sm" variant="outline" className="flex-1">
                          Preview
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Report Templates */}
            <Card>
              <CardHeader>
                <CardTitle>Report Templates</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Create custom reports from templates
                </p>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {[
                    "Executive Summary",
                    "Technical Analysis",
                    "Audit Report",
                    "Trend Analysis",
                    "Custom Query",
                    "Data Export"
                  ].map((template) => (
                    <Button key={template} variant="outline" className="justify-start">
                      <FileText className="mr-2 h-4 w-4" />
                      {template}
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    </div>
  )
}
