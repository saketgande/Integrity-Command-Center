import { TopNavbar } from "@/components/dashboard/top-navbar"
import { LeftSidebar } from "@/components/dashboard/left-sidebar"
import { MetricCards } from "@/components/dashboard/metric-cards"
import { FraudScoreChart } from "@/components/dashboard/fraud-score-chart"
import { HighRiskVendors } from "@/components/dashboard/high-risk-vendors"
import { RecentAlertsTable } from "@/components/dashboard/recent-alerts-table"
import { AlertDistribution } from "@/components/dashboard/alert-distribution"
import { ActivityFeed } from "@/components/dashboard/activity-feed"

export default function DashboardPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <TopNavbar />
      <div className="flex flex-1">
        <LeftSidebar />
        <main className="flex-1 overflow-auto">
          <div className="flex flex-col gap-6 p-6">
            <div className="flex flex-col gap-1">
              <h1 className="text-lg font-semibold tracking-tight text-foreground">
                Overview
              </h1>
              <p className="text-xs text-muted-foreground">
                Real-time fraud detection and risk monitoring
              </p>
            </div>

            <MetricCards />

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
              <FraudScoreChart />
              <HighRiskVendors />
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <AlertDistribution />
              <ActivityFeed />
            </div>

            <RecentAlertsTable />
          </div>
        </main>
      </div>
    </div>
  )
}
