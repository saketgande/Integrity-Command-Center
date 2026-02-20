"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { TopNavbar } from "@/components/dashboard/top-navbar"
import { LeftSidebar } from "@/components/dashboard/left-sidebar"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { formatDistanceToNow, format } from "date-fns"
import { 
  Search, 
  Filter, 
  UserPlus, 
  Eye, 
  Clock,
  CheckCircle2,
  AlertTriangle,
  Briefcase,
  Users,
  TrendingUp
} from "lucide-react"
import { cn } from "@/lib/utils"

interface Case {
  case_id: string
  case_number: string
  title: string
  description: string
  status: string
  priority: number
  assigned_to: string | null
  assigned_to_name: string | null
  assigned_to_position: string | null
  case_type: string
  created_at: string
  alert_count: number
  critical_alerts: number
  high_alerts: number
  specialization_type: string | null
}

interface Analyst {
  employeeId: string
  employeeCode: string
  firstName: string
  lastName: string
  fullName: string
  email: string
  position: string
  status: string
}

interface CaseStats {
  total: number
  byStatus: Record<string, number>
  byPriority: Record<string, number>
  avgResolutionHours: number
}

function PriorityBadge({ priority }: { priority: number }) {
  const config = {
    5: { label: "Critical", className: "bg-destructive text-destructive-foreground" },
    4: { label: "High", className: "bg-warning/90 text-white" },
    3: { label: "Medium", className: "bg-chart-2 text-white" },
    2: { label: "Low", className: "bg-muted text-muted-foreground" },
    1: { label: "Minimal", className: "bg-muted text-muted-foreground" },
  }
  
  const p = config[priority as keyof typeof config] || config[3]
  
  return (
    <Badge className={cn("text-xs font-semibold", p.className)}>
      {p.label}
    </Badge>
  )
}

function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { label: string; className: string }> = {
    open: { label: "Open", className: "bg-blue-500/10 text-blue-600 border-blue-500/20" },
    in_progress: { label: "In Progress", className: "bg-orange-500/10 text-orange-600 border-orange-500/20" },
    under_review: { label: "Under Review", className: "bg-purple-500/10 text-purple-600 border-purple-500/20" },
    resolved: { label: "Resolved", className: "bg-green-500/10 text-green-600 border-green-500/20" },
    closed: { label: "Closed", className: "bg-gray-500/10 text-gray-600 border-gray-500/20" },
  }
  
  const s = config[status] || config.open
  
  return (
    <Badge variant="outline" className={cn("text-xs capitalize", s.className)}>
      {s.label}
    </Badge>
  )
}

export default function CasesPage() {
  const router = useRouter()
  const { toast } = useToast()
  const [cases, setCases] = useState<Case[]>([])
  const [analysts, setAnalysts] = useState<Analyst[]>([])
  const [stats, setStats] = useState<CaseStats>({
    total: 0,
    byStatus: {},
    byPriority: {},
    avgResolutionHours: 0
  })
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [priorityFilter, setPriorityFilter] = useState<string>("all")
  
  // Assignment dialog state
  const [assignDialogOpen, setAssignDialogOpen] = useState(false)
  const [selectedCase, setSelectedCase] = useState<Case | null>(null)
  const [selectedAnalyst, setSelectedAnalyst] = useState<string>("")
  const [assigning, setAssigning] = useState(false)

  useEffect(() => {
    fetchData()
    const interval = setInterval(fetchData, 30000)
    return () => clearInterval(interval)
  }, [statusFilter])

  const fetchData = async () => {
    try {
      // Fetch cases
      const casesResponse = await fetch(`/api/cases?status=${statusFilter}&limit=100`)
      const casesData = await casesResponse.json()
      setCases(casesData.cases || [])

      // Fetch stats
      const statsResponse = await fetch('/api/cases/stats')
      const statsData = await statsResponse.json()
      setStats(statsData)

      // Fetch fraud analysts
      const analystsResponse = await fetch('/api/employees/fraud-analysts')
      const analystsData = await analystsResponse.json()
      setAnalysts(analystsData.analysts || [])
    } catch (error) {
      console.error('Failed to fetch case data:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleAssignCase = async () => {
    if (!selectedCase || !selectedAnalyst) {
      console.error('Missing case or analyst selection')
      return
    }
    
    setAssigning(true)
    try {
      console.log('Assigning case:', selectedCase.case_id, 'to analyst:', selectedAnalyst)
      
      const response = await fetch(`/api/cases/${selectedCase.case_id}/assign`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ assignToId: selectedAnalyst })
      })
      
      console.log('Response status:', response.status)
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      
      const result = await response.json()
      console.log('Assignment result:', result)
      
      if (result.success) {
        console.log('Case successfully assigned to:', result.case?.assigned_to_name)
        
        // Show success toast
        toast({
          title: "Case Assigned Successfully",
          description: `Case ${selectedCase.case_number} has been assigned to ${result.case?.assigned_to_name}`,
          variant: "default",
        })
        
        // Refresh cases
        await fetchData()
        setAssignDialogOpen(false)
        setSelectedCase(null)
        setSelectedAnalyst("")
      } else {
        console.error('Assignment failed:', result.error)
        toast({
          title: "Assignment Failed",
          description: result.error || 'Unknown error occurred',
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error('Failed to assign case:', error)
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : 'Failed to assign case',
        variant: "destructive",
      })
    } finally {
      setAssigning(false)
    }
  }

  const openAssignDialog = (caseItem: Case) => {
    setSelectedCase(caseItem)
    setSelectedAnalyst(caseItem.assigned_to || "")
    setAssignDialogOpen(true)
  }

  const filteredCases = cases.filter(caseItem => {
    const matchesSearch = 
      caseItem.case_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      caseItem.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      caseItem.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      caseItem.assigned_to_name?.toLowerCase().includes(searchQuery.toLowerCase())
    
    const matchesPriority = priorityFilter === "all" || String(caseItem.priority) === priorityFilter

    return matchesSearch && matchesPriority
  })

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <TopNavbar />
      <div className="flex flex-1">
        <LeftSidebar />
        <main className="flex-1 overflow-auto">
          <div className="flex flex-col gap-6 p-6">
            {/* Header */}
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                  Case Management
                </h1>
                <p className="text-sm text-muted-foreground">
                  Assign and manage fraud investigation cases
                </p>
              </div>
              <Button>
                <Briefcase className="mr-2 h-4 w-4" />
                Create New Case
              </Button>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Total Cases
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.total}</div>
                  <p className="text-xs text-muted-foreground mt-1">
                    All time
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Open Cases
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-blue-600">
                    {stats.byStatus?.open || 0}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Awaiting assignment
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    In Progress
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-orange-600">
                    {stats.byStatus?.in_progress || 0}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Under investigation
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Available Analysts
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-primary">
                    {analysts.length}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Fraud detection team
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Analysts Quick View */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  Fraud Analysts
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  {analysts.map((analyst) => (
                    <div
                      key={analyst.employeeId}
                      className="flex items-center gap-3 rounded-lg border border-border p-3"
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary font-semibold">
                        {analyst.firstName[0]}{analyst.lastName[0]}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold truncate">{analyst.fullName}</p>
                        <p className="text-xs text-muted-foreground truncate">{analyst.position}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Filters */}
            <Card>
              <CardContent className="pt-6">
                <div className="flex flex-col gap-4 md:flex-row">
                  <div className="flex-1">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        placeholder="Search cases..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                  </div>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-full md:w-[180px]">
                      <Filter className="mr-2 h-4 w-4" />
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="open">Open</SelectItem>
                      <SelectItem value="in_progress">In Progress</SelectItem>
                      <SelectItem value="under_review">Under Review</SelectItem>
                      <SelectItem value="resolved">Resolved</SelectItem>
                      <SelectItem value="closed">Closed</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                    <SelectTrigger className="w-full md:w-[180px]">
                      <SelectValue placeholder="Priority" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Priorities</SelectItem>
                      <SelectItem value="5">Critical</SelectItem>
                      <SelectItem value="4">High</SelectItem>
                      <SelectItem value="3">Medium</SelectItem>
                      <SelectItem value="2">Low</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            {/* Cases Table */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">
                    Cases ({filteredCases.length})
                  </CardTitle>
                  {(statusFilter !== "all" || priorityFilter !== "all") && (
                    <Badge variant="outline" className="text-xs">
                      {filteredCases.length} of {cases.length} cases
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                {loading ? (
                  <div className="flex items-center justify-center py-12">
                    <div className="text-sm text-muted-foreground">Loading cases...</div>
                  </div>
                ) : filteredCases.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12">
                    <Briefcase className="h-12 w-12 text-muted-foreground mb-4" />
                    <div className="text-sm text-muted-foreground">No cases found</div>
                  </div>
                ) : (
                  <div className="rounded-md border border-border">
                    <Table>
                      <TableHeader>
                        <TableRow className="border-border hover:bg-transparent">
                          <TableHead className="text-xs font-semibold">Case #</TableHead>
                          <TableHead className="text-xs font-semibold">Title</TableHead>
                          <TableHead className="text-xs font-semibold">Priority</TableHead>
                          <TableHead className="text-xs font-semibold">Status</TableHead>
                          <TableHead className="text-xs font-semibold">Alerts</TableHead>
                          <TableHead className="text-xs font-semibold">Assigned To</TableHead>
                          <TableHead className="text-xs font-semibold">Created</TableHead>
                          <TableHead className="text-xs font-semibold">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredCases.map((caseItem) => (
                          <TableRow 
                            key={caseItem.case_id}
                            className="cursor-pointer hover:bg-muted/50 border-border"
                            onClick={() => router.push(`/cases/${caseItem.case_id}`)}
                          >
                            <TableCell className="font-mono text-xs font-semibold">
                              {caseItem.case_number}
                            </TableCell>
                            <TableCell className="max-w-xs">
                              <div className="truncate text-sm font-medium">
                                {caseItem.title}
                              </div>
                              {caseItem.case_type && (
                                <Badge variant="outline" className="text-xs mt-1">
                                  {caseItem.case_type}
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              <PriorityBadge priority={caseItem.priority} />
                            </TableCell>
                            <TableCell>
                              <StatusBadge status={caseItem.status} />
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <Badge variant="outline" className="text-xs">
                                  {caseItem.alert_count || 0}
                                </Badge>
                                {caseItem.critical_alerts > 0 && (
                                  <Badge className="text-xs bg-destructive">
                                    {caseItem.critical_alerts} Critical
                                  </Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              {caseItem.assigned_to_name ? (
                                <div>
                                  <p className="text-sm font-medium">
                                    {caseItem.assigned_to_name}
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    {caseItem.assigned_to_position}
                                  </p>
                                </div>
                              ) : (
                                <Badge variant="outline" className="text-xs text-muted-foreground">
                                  Unassigned
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {formatDistanceToNow(new Date(caseItem.created_at), { addSuffix: true })}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    openAssignDialog(caseItem)
                                  }}
                                >
                                  <UserPlus className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    router.push(`/cases/${caseItem.case_id}`)
                                  }}
                                >
                                  <Eye className="h-4 w-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </main>
      </div>

      {/* Assign Case Dialog */}
      <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Assign Case</DialogTitle>
            <DialogDescription>
              Assign this case to a fraud analyst for investigation
            </DialogDescription>
          </DialogHeader>
          
          {selectedCase && (
            <div className="space-y-4 py-4">
              <div className="rounded-lg border border-border p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">Case #{selectedCase.case_number}</span>
                  <PriorityBadge priority={selectedCase.priority} />
                </div>
                <p className="text-sm">{selectedCase.title}</p>
                <div className="flex items-center gap-2 pt-2">
                  <Badge variant="outline" className="text-xs">
                    {selectedCase.alert_count || 0} Alerts
                  </Badge>
                  {selectedCase.critical_alerts > 0 && (
                    <Badge className="text-xs bg-destructive">
                      {selectedCase.critical_alerts} Critical
                    </Badge>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="analyst">Select Analyst</Label>
                <Select value={selectedAnalyst} onValueChange={setSelectedAnalyst}>
                  <SelectTrigger id="analyst">
                    <SelectValue placeholder="Choose an analyst..." />
                  </SelectTrigger>
                  <SelectContent>
                    {analysts.map((analyst) => (
                      <SelectItem key={analyst.employeeId} value={analyst.employeeId}>
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{analyst.fullName}</span>
                          <span className="text-xs text-muted-foreground">
                            ({analyst.position})
                          </span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {selectedCase.assigned_to_name && (
                <div className="text-xs text-muted-foreground bg-muted p-3 rounded-md">
                  Currently assigned to: <span className="font-semibold">{selectedCase.assigned_to_name}</span>
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setAssignDialogOpen(false)}
              disabled={assigning}
            >
              Cancel
            </Button>
            <Button 
              onClick={handleAssignCase}
              disabled={!selectedAnalyst || assigning}
            >
              {assigning ? "Assigning..." : "Assign Case"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
