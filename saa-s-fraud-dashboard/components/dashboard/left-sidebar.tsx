"use client"

import { usePathname } from "next/navigation"
import Link from "next/link"
import {
  LayoutDashboard,
  ShieldAlert,
  Users,
  FileBarChart,
  Settings,
  Bell,
  Activity,
  Database,
  Briefcase,
} from "lucide-react"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

const navItems = [
  { icon: LayoutDashboard, label: "Dashboard", href: "/" },
  { icon: ShieldAlert, label: "Alerts", href: "/alerts" },
  { icon: Briefcase, label: "Cases", href: "/cases" },
  { icon: Users, label: "Vendors", href: "/vendors" },
  { icon: Activity, label: "Monitoring", href: "/monitoring" },
  { icon: FileBarChart, label: "Reports", href: "/reports" },
  { icon: Database, label: "Data Sources", href: "/data-sources" },
  { icon: Bell, label: "Notifications", href: "/notifications" },
]

const bottomItems = [{ icon: Settings, label: "Settings", href: "/settings" }]

export function LeftSidebar() {
  const pathname = usePathname()

  return (
    <TooltipProvider delayDuration={0}>
      <aside className="sticky top-14 flex h-[calc(100vh-3.5rem)] w-14 flex-col items-center justify-between border-r border-border bg-sidebar py-3">
        <nav className="flex flex-col items-center gap-1" aria-label="Main navigation">
          {navItems.map((item) => {
            const isActive = pathname === item.href
            return (
              <Tooltip key={item.label}>
                <TooltipTrigger asChild>
                  <Link
                    href={item.href}
                    className={cn(
                      "relative flex h-9 w-9 items-center justify-center rounded-md transition-colors",
                      isActive
                        ? "bg-primary/15 text-primary"
                        : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                    )}
                    aria-label={item.label}
                    aria-current={isActive ? "page" : undefined}
                  >
                    <item.icon className="h-4 w-4" />
                  </Link>
                </TooltipTrigger>
                <TooltipContent side="right" className="text-xs">
                  {item.label}
                </TooltipContent>
              </Tooltip>
            )
          })}
        </nav>

        <nav className="flex flex-col items-center gap-1" aria-label="Utility navigation">
          {bottomItems.map((item) => (
            <Tooltip key={item.label}>
              <TooltipTrigger asChild>
                <Link
                  href={item.href}
                  className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                  aria-label={item.label}
                >
                  <item.icon className="h-4 w-4" />
                </Link>
              </TooltipTrigger>
              <TooltipContent side="right" className="text-xs">
                {item.label}
              </TooltipContent>
            </Tooltip>
          ))}
        </nav>
      </aside>
    </TooltipProvider>
  )
}
