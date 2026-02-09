'use client'

import { useState, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Switch } from '@/components/ui/switch'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger, DialogClose } from '@/components/ui/dialog'
import { HiCog6Tooth, HiPaperAirplane, HiArrowPath, HiExclamationCircle, HiCheck, HiChevronDown, HiChevronUp, HiClock, HiInformationCircle, HiEnvelope, HiPlay, HiPause } from 'react-icons/hi2'
import { FiLoader } from 'react-icons/fi'

// --- Constants ---
const AGENT_ID = '698a64a200866362f6fb983e'
const AGENT_NAME = 'Email Summary Agent'
const SCHEDULE_ID = '698a64b7ebe6fd87d1dcc0b9'
const SCHEDULER_BASE_URL = 'https://scheduler.studio.lyzr.ai'
const API_KEY = typeof window !== 'undefined' ? (process.env.NEXT_PUBLIC_LYZR_API_KEY || '') : ''
const CRON_HUMAN = 'Daily at 4:00 AM IST'
const TIMEZONE = 'Asia/Kolkata'

// --- Interfaces ---
interface SummaryData {
  total_emails_fetched?: number
  high_priority_count?: number
  medium_priority_count?: number
  low_priority_count?: number
  total_action_items?: number
  summary_sent?: boolean
  summary_date?: string
}

interface SummaryEntry {
  id: string
  summary: string
  data: SummaryData
  timestamp: string
  agentName: string
}

interface ScheduleInfo {
  is_active: boolean
  next_run_time: string
  last_run_time?: string
  last_run_status?: string
}

interface ScheduleLog {
  id: string
  status: string
  started_at: string
  completed_at?: string
  error?: string
}

// --- Sample Data ---
const SAMPLE_SUMMARIES: SummaryEntry[] = [
  {
    id: 'sample-1',
    summary: 'Fetched your 10 most recent Gmail inbox emails, analyzed and categorized them as High, Medium, or Low priority, extracted action items, and sent a comprehensive daily summary email to your account.',
    data: {
      total_emails_fetched: 10,
      high_priority_count: 3,
      medium_priority_count: 5,
      low_priority_count: 2,
      total_action_items: 6,
      summary_sent: true,
      summary_date: 'February 10, 2026',
    },
    timestamp: '2026-02-10T04:00:00Z',
    agentName: 'Email Summary Agent',
  },
  {
    id: 'sample-2',
    summary: 'Processed 10 emails from your inbox. Found 2 high-priority messages requiring immediate attention, 4 medium-priority updates, and 4 low-priority newsletters. Summary sent successfully.',
    data: {
      total_emails_fetched: 10,
      high_priority_count: 2,
      medium_priority_count: 4,
      low_priority_count: 4,
      total_action_items: 3,
      summary_sent: true,
      summary_date: 'February 9, 2026',
    },
    timestamp: '2026-02-09T04:00:00Z',
    agentName: 'Email Summary Agent',
  },
  {
    id: 'sample-3',
    summary: 'Daily email analysis complete. Identified 5 high-priority emails including a client contract review and team deadline reminder. 3 medium-priority and 2 low-priority messages processed. 8 action items extracted.',
    data: {
      total_emails_fetched: 10,
      high_priority_count: 5,
      medium_priority_count: 3,
      low_priority_count: 2,
      total_action_items: 8,
      summary_sent: true,
      summary_date: 'February 8, 2026',
    },
    timestamp: '2026-02-08T04:00:00Z',
    agentName: 'Email Summary Agent',
  },
]

// --- Helper: format date ---
function formatTimestamp(ts: string): string {
  try {
    const d = new Date(ts)
    if (isNaN(d.getTime())) return ts
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return ts
  }
}

// --- Stat Card ---
function StatCard({ label, value, color }: { label: string; value: number | string; color: string }) {
  const colorMap: Record<string, string> = {
    red: 'from-red-500/20 to-red-600/5 border-red-500/30 text-red-400',
    amber: 'from-amber-500/20 to-amber-600/5 border-amber-500/30 text-amber-400',
    emerald: 'from-emerald-500/20 to-emerald-600/5 border-emerald-500/30 text-emerald-400',
    blue: 'from-blue-500/20 to-blue-600/5 border-blue-500/30 text-blue-400',
    purple: 'from-purple-500/20 to-purple-600/5 border-purple-500/30 text-purple-400',
  }
  const classes = colorMap[color] || colorMap.blue
  return (
    <div className={`rounded-xl border bg-gradient-to-br p-4 backdrop-blur-sm ${classes}`}>
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">{label}</p>
      <p className="text-2xl font-bold">{value}</p>
    </div>
  )
}

// --- Summary History Item ---
function SummaryHistoryItem({ entry, isExpanded, onToggle }: { entry: SummaryEntry; isExpanded: boolean; onToggle: () => void }) {
  const data = entry?.data
  const highCount = data?.high_priority_count ?? 0
  const medCount = data?.medium_priority_count ?? 0
  const lowCount = data?.low_priority_count ?? 0
  const actionItems = data?.total_action_items ?? 0

  return (
    <div className="rounded-xl border border-border/50 bg-card/60 backdrop-blur-md overflow-hidden transition-all duration-300 hover:border-border">
      <button onClick={onToggle} className="w-full flex items-center justify-between p-4 text-left transition-colors hover:bg-secondary/30">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
            <HiEnvelope className="w-4 h-4 text-primary" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground truncate">{data?.summary_date ?? formatTimestamp(entry?.timestamp ?? '')}</p>
            <p className="text-xs text-muted-foreground truncate max-w-md">{entry?.summary?.slice(0, 80) ?? 'No summary available'}...</p>
          </div>
        </div>
        <div className="flex items-center gap-3 flex-shrink-0">
          <div className="hidden sm:flex items-center gap-2">
            <Badge variant="outline" className="text-xs border-red-500/30 text-red-400 bg-red-500/10">{highCount} High</Badge>
            <Badge variant="outline" className="text-xs border-amber-500/30 text-amber-400 bg-amber-500/10">{medCount} Med</Badge>
          </div>
          {data?.summary_sent && (
            <div className="w-5 h-5 rounded-full bg-emerald-500/20 flex items-center justify-center">
              <HiCheck className="w-3 h-3 text-emerald-400" />
            </div>
          )}
          {isExpanded ? <HiChevronUp className="w-4 h-4 text-muted-foreground" /> : <HiChevronDown className="w-4 h-4 text-muted-foreground" />}
        </div>
      </button>
      {isExpanded && (
        <div className="px-4 pb-4 space-y-4 border-t border-border/30">
          <p className="text-sm text-foreground/90 leading-relaxed pt-4">{entry?.summary ?? 'No summary text available.'}</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatCard label="High Priority" value={highCount} color="red" />
            <StatCard label="Medium Priority" value={medCount} color="amber" />
            <StatCard label="Low Priority" value={lowCount} color="emerald" />
            <StatCard label="Action Items" value={actionItems} color="purple" />
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <HiInformationCircle className="w-3 h-3" />
            <span>Processed {data?.total_emails_fetched ?? 0} emails</span>
            <span className="mx-1">|</span>
            <span>Summary {data?.summary_sent ? 'sent successfully' : 'not sent'}</span>
          </div>
        </div>
      )}
    </div>
  )
}

// --- Spinning Loader Component ---
function SpinnerIcon({ className }: { className?: string }) {
  return <FiLoader className={`${className || ''} animate-spin`} />
}

// --- Main Component ---
export default function Home() {
  // State
  const [isLoading, setIsLoading] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [summaries, setSummaries] = useState<SummaryEntry[]>([])
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [showSampleData, setShowSampleData] = useState(false)
  const [recipientEmail, setRecipientEmail] = useState('')
  const [settingsEmail, setSettingsEmail] = useState('')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsSaved, setSettingsSaved] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  // Schedule state
  const [scheduleInfo, setScheduleInfo] = useState<ScheduleInfo | null>(null)
  const [scheduleLoading, setScheduleLoading] = useState(false)
  const [scheduleLogs, setScheduleLogs] = useState<ScheduleLog[]>([])
  const [showLogs, setShowLogs] = useState(false)
  const [logsLoading, setLogsLoading] = useState(false)
  const [scheduleTogglingPause, setScheduleTogglingPause] = useState(false)

  // Current time (hydration-safe)
  const [currentTime, setCurrentTime] = useState('')

  useEffect(() => {
    setCurrentTime(new Date().toLocaleString('en-US', { timeZone: TIMEZONE }))
    const interval = setInterval(() => {
      setCurrentTime(new Date().toLocaleString('en-US', { timeZone: TIMEZONE }))
    }, 60000)
    return () => clearInterval(interval)
  }, [])

  // Load from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem('email_summary_history')
      if (stored) {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed)) {
          setSummaries(parsed)
        }
      }
      const storedEmail = localStorage.getItem('email_summary_recipient')
      if (storedEmail) {
        setRecipientEmail(storedEmail)
        setSettingsEmail(storedEmail)
      }
    } catch {
      // ignore
    }
  }, [])

  // Save summaries to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('email_summary_history', JSON.stringify(summaries))
    } catch {
      // ignore
    }
  }, [summaries])

  // Fetch schedule info
  const fetchScheduleInfo = useCallback(async () => {
    setScheduleLoading(true)
    try {
      const res = await fetch(`${SCHEDULER_BASE_URL}/schedules/${SCHEDULE_ID}`, {
        headers: { 'x-api-key': API_KEY },
      })
      if (res.ok) {
        const data = await res.json()
        setScheduleInfo({
          is_active: data?.is_active ?? true,
          next_run_time: data?.next_run_time ?? '',
          last_run_time: data?.last_run_time,
          last_run_status: data?.last_run_status,
        })
      }
    } catch {
      setScheduleInfo({
        is_active: true,
        next_run_time: '2026-02-11T04:00:00+05:30',
      })
    }
    setScheduleLoading(false)
  }, [])

  useEffect(() => {
    fetchScheduleInfo()
  }, [fetchScheduleInfo])

  // Fetch schedule logs
  const fetchScheduleLogs = useCallback(async () => {
    setLogsLoading(true)
    try {
      const res = await fetch(`${SCHEDULER_BASE_URL}/schedules/${SCHEDULE_ID}/logs?limit=10`, {
        headers: { 'x-api-key': API_KEY },
      })
      if (res.ok) {
        const data = await res.json()
        const logs = Array.isArray(data?.logs) ? data.logs : Array.isArray(data) ? data : []
        setScheduleLogs(logs)
      }
    } catch {
      setScheduleLogs([])
    }
    setLogsLoading(false)
  }, [])

  // Toggle schedule pause/resume
  const toggleSchedulePause = async () => {
    setScheduleTogglingPause(true)
    try {
      const action = scheduleInfo?.is_active ? 'pause' : 'resume'
      const res = await fetch(`${SCHEDULER_BASE_URL}/schedules/${SCHEDULE_ID}/${action}`, {
        method: 'POST',
        headers: { 'x-api-key': API_KEY },
      })
      if (res.ok) {
        setScheduleInfo(prev => prev ? { ...prev, is_active: !prev.is_active } : prev)
      }
    } catch {
      // ignore
    }
    setScheduleTogglingPause(false)
  }

  // Run agent manually
  const handleRunNow = async () => {
    setIsLoading(true)
    setActiveAgentId(AGENT_ID)
    setErrorMessage(null)
    setSuccessMessage(null)

    try {
      const message = recipientEmail
        ? `Fetch my last 10 emails from Gmail and send me a comprehensive summary email to ${recipientEmail} with key information, importance levels, and action items for each email.`
        : 'Fetch my last 10 emails from Gmail and send me a comprehensive summary email with key information, importance levels, and action items for each email.'
      const result = await callAIAgent(message, AGENT_ID)

      if (result?.success) {
        const agentResponse = result?.response
        const summaryText = agentResponse?.result?.summary ?? agentResponse?.message ?? 'Summary generated successfully.'
        const summaryData: SummaryData = {
          total_emails_fetched: agentResponse?.result?.data?.total_emails_fetched,
          high_priority_count: agentResponse?.result?.data?.high_priority_count,
          medium_priority_count: agentResponse?.result?.data?.medium_priority_count,
          low_priority_count: agentResponse?.result?.data?.low_priority_count,
          total_action_items: agentResponse?.result?.data?.total_action_items,
          summary_sent: agentResponse?.result?.data?.summary_sent,
          summary_date: agentResponse?.result?.data?.summary_date,
        }
        const newEntry: SummaryEntry = {
          id: `run-${Date.now()}`,
          summary: summaryText,
          data: summaryData,
          timestamp: agentResponse?.metadata?.timestamp ?? new Date().toISOString(),
          agentName: agentResponse?.metadata?.agent_name ?? AGENT_NAME,
        }
        setSummaries(prev => [newEntry, ...prev])
        setExpandedId(newEntry.id)
        setSuccessMessage('Email summary generated and sent successfully!')
        setTimeout(() => setSuccessMessage(null), 5000)
      } else {
        setErrorMessage(result?.error ?? 'Failed to generate summary. Please try again.')
        setTimeout(() => setErrorMessage(null), 5000)
      }
    } catch {
      setErrorMessage('An unexpected error occurred. Please try again.')
      setTimeout(() => setErrorMessage(null), 5000)
    }

    setActiveAgentId(null)
    setIsLoading(false)
  }

  // Save settings
  const handleSaveSettings = () => {
    setRecipientEmail(settingsEmail)
    try {
      localStorage.setItem('email_summary_recipient', settingsEmail)
    } catch {
      // ignore
    }
    setSettingsSaved(true)
    setTimeout(() => {
      setSettingsSaved(false)
      setSettingsOpen(false)
    }, 1500)
  }

  // Displayed summaries
  const displayedSummaries = showSampleData ? SAMPLE_SUMMARIES : summaries

  // Next run formatted
  const nextRunDisplay = scheduleInfo?.next_run_time
    ? formatTimestamp(scheduleInfo.next_run_time)
    : 'Tomorrow at 4:00 AM IST'

  return (
    <div className="min-h-screen bg-background text-foreground" style={{ background: 'linear-gradient(145deg, hsl(225 50% 8%) 0%, hsl(240 45% 10%) 35%, hsl(260 40% 12%) 65%, hsl(225 45% 8%) 100%)' }}>
      {/* Content */}
      <div className="relative z-10 min-h-screen">
        {/* Header */}
        <header className="border-b border-border/50 sticky top-0 z-50" style={{ backdropFilter: 'blur(24px)', background: 'hsla(225, 50%, 12%, 0.65)' }}>
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/15 border border-primary/20 flex items-center justify-center">
                <HiEnvelope className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-foreground tracking-tight">Email Summary Agent</h1>
                <p className="text-xs text-muted-foreground">Automated daily email intelligence</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {/* Sample Data Toggle */}
              <div className="flex items-center gap-2 bg-secondary/50 rounded-lg px-3 py-1.5 border border-border/30">
                <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer select-none">Sample Data</Label>
                <Switch id="sample-toggle" checked={showSampleData} onCheckedChange={setShowSampleData} />
              </div>
              {/* Settings */}
              <Dialog open={settingsOpen} onOpenChange={(open) => { setSettingsOpen(open); if (open) setSettingsEmail(recipientEmail) }}>
                <DialogTrigger asChild>
                  <Button variant="ghost" size="icon" className="rounded-xl hover:bg-secondary/50">
                    <HiCog6Tooth className="w-5 h-5 text-muted-foreground" />
                  </Button>
                </DialogTrigger>
                <DialogContent className="border-border/50 sm:max-w-md" style={{ backdropFilter: 'blur(24px)', background: 'hsla(225, 50%, 12%, 0.85)' }}>
                  <DialogHeader>
                    <DialogTitle className="text-foreground">Settings</DialogTitle>
                    <DialogDescription className="text-muted-foreground">Configure your email summary preferences.</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label htmlFor="recipient-email" className="text-sm text-foreground">Recipient Email</Label>
                      <Input id="recipient-email" type="email" placeholder="you@example.com" value={settingsEmail} onChange={(e) => setSettingsEmail(e.target.value)} className="bg-input/50 border-border/50" />
                      <p className="text-xs text-muted-foreground">The email address where daily summaries will be delivered.</p>
                    </div>
                    <Separator className="bg-border/30" />
                    <div className="space-y-2">
                      <Label className="text-sm text-foreground">Schedule</Label>
                      <div className="flex items-center gap-2 p-3 rounded-lg bg-secondary/30 border border-border/30">
                        <HiArrowPath className="w-4 h-4 text-primary" />
                        <span className="text-sm text-foreground">{CRON_HUMAN}</span>
                      </div>
                      <p className="text-xs text-muted-foreground">Schedule is managed by the automation system.</p>
                    </div>
                  </div>
                  <DialogFooter className="gap-2">
                    <DialogClose asChild>
                      <Button variant="ghost" className="text-muted-foreground hover:text-foreground">Cancel</Button>
                    </DialogClose>
                    <Button onClick={handleSaveSettings} className="bg-primary text-primary-foreground hover:bg-primary/90">
                      {settingsSaved ? <><HiCheck className="w-4 h-4 mr-1" /> Saved</> : 'Save Changes'}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
          {/* Status Messages */}
          {errorMessage && (
            <div className="flex items-center gap-3 p-4 rounded-xl border border-red-500/30 bg-red-500/10" style={{ backdropFilter: 'blur(12px)' }}>
              <HiExclamationCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
              <p className="text-sm text-red-300">{errorMessage}</p>
            </div>
          )}
          {successMessage && (
            <div className="flex items-center gap-3 p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10" style={{ backdropFilter: 'blur(12px)' }}>
              <HiCheck className="w-5 h-5 text-emerald-400 flex-shrink-0" />
              <p className="text-sm text-emerald-300">{successMessage}</p>
            </div>
          )}

          {/* Top Row: Agent Status + Schedule */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Agent Status Card */}
            <Card className="border-border/50 shadow-2xl" style={{ backdropFilter: 'blur(24px)', background: 'hsla(225, 50%, 12%, 0.65)', border: '1px solid rgba(255,255,255,0.08)' }}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base font-semibold text-foreground">Agent Status</CardTitle>
                  <Badge className={scheduleInfo?.is_active !== false ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20' : 'bg-red-500/15 text-red-400 border-red-500/30 hover:bg-red-500/20'} variant="outline">
                    <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${scheduleInfo?.is_active !== false ? 'bg-emerald-400' : 'bg-red-400'}`} />
                    {scheduleInfo?.is_active !== false ? 'Active' : 'Paused'}
                  </Badge>
                </div>
                <CardDescription className="text-muted-foreground text-xs">Monitors and summarizes your Gmail inbox daily.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 pt-0">
                <div className="flex items-center justify-between p-3 rounded-lg bg-secondary/20 border border-border/20">
                  <div className="flex items-center gap-2">
                    <HiArrowPath className="w-4 h-4 text-primary" />
                    <span className="text-xs text-muted-foreground">Next Run</span>
                  </div>
                  <span className="text-xs font-medium text-foreground">{scheduleLoading ? '...' : nextRunDisplay}</span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-secondary/20 border border-border/20">
                  <div className="flex items-center gap-2">
                    <HiClock className="w-4 h-4 text-primary" />
                    <span className="text-xs text-muted-foreground">Schedule</span>
                  </div>
                  <span className="text-xs font-medium text-foreground">{CRON_HUMAN}</span>
                </div>
                {currentTime && (
                  <div className="flex items-center justify-between p-3 rounded-lg bg-secondary/20 border border-border/20">
                    <div className="flex items-center gap-2">
                      <HiInformationCircle className="w-4 h-4 text-primary" />
                      <span className="text-xs text-muted-foreground">Current Time (IST)</span>
                    </div>
                    <span className="text-xs font-medium text-foreground">{currentTime}</span>
                  </div>
                )}
                {recipientEmail && (
                  <div className="flex items-center justify-between p-3 rounded-lg bg-secondary/20 border border-border/20">
                    <div className="flex items-center gap-2">
                      <HiEnvelope className="w-4 h-4 text-primary" />
                      <span className="text-xs text-muted-foreground">Recipient</span>
                    </div>
                    <span className="text-xs font-medium text-foreground truncate max-w-[180px]">{recipientEmail}</span>
                  </div>
                )}
              </CardContent>
              <CardFooter className="pt-0">
                <Button onClick={handleRunNow} disabled={isLoading} className="w-full bg-primary text-primary-foreground hover:bg-primary/90 transition-all duration-300 shadow-lg shadow-primary/20 hover:shadow-primary/30">
                  {isLoading ? (
                    <><SpinnerIcon className="w-4 h-4 mr-2" /> Running Agent...</>
                  ) : (
                    <><HiPaperAirplane className="w-4 h-4 mr-2" /> Run Now</>
                  )}
                </Button>
              </CardFooter>
            </Card>

            {/* Schedule Management Card */}
            <Card className="border-border/50 shadow-2xl" style={{ backdropFilter: 'blur(24px)', background: 'hsla(225, 50%, 12%, 0.65)', border: '1px solid rgba(255,255,255,0.08)' }}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base font-semibold text-foreground">Schedule Management</CardTitle>
                  <Button variant="ghost" size="sm" onClick={fetchScheduleInfo} disabled={scheduleLoading} className="text-xs text-muted-foreground hover:text-foreground h-7 px-2">
                    <HiArrowPath className={`w-3 h-3 mr-1 ${scheduleLoading ? 'animate-spin' : ''}`} /> Refresh
                  </Button>
                </div>
                <CardDescription className="text-muted-foreground text-xs">Manage the automated daily schedule.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 pt-0">
                <div className="flex items-center justify-between p-3 rounded-lg bg-secondary/20 border border-border/20">
                  <div>
                    <p className="text-xs font-medium text-foreground">Schedule Status</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{scheduleInfo?.is_active !== false ? 'Agent will run on schedule' : 'Schedule is paused'}</p>
                  </div>
                  <Button variant="outline" size="sm" onClick={toggleSchedulePause} disabled={scheduleTogglingPause} className="text-xs border-border/50 hover:bg-secondary/50 h-8">
                    {scheduleTogglingPause ? (
                      <SpinnerIcon className="w-3 h-3" />
                    ) : scheduleInfo?.is_active !== false ? (
                      <><HiPause className="w-3 h-3 mr-1" /> Pause</>
                    ) : (
                      <><HiPlay className="w-3 h-3 mr-1" /> Resume</>
                    )}
                  </Button>
                </div>
                {scheduleInfo?.last_run_time && (
                  <div className="flex items-center justify-between p-3 rounded-lg bg-secondary/20 border border-border/20">
                    <span className="text-xs text-muted-foreground">Last Run</span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-foreground">{formatTimestamp(scheduleInfo.last_run_time)}</span>
                      {scheduleInfo.last_run_status && (
                        <Badge variant="outline" className={scheduleInfo.last_run_status === 'success' ? 'text-emerald-400 border-emerald-500/30 text-xs' : 'text-red-400 border-red-500/30 text-xs'}>
                          {scheduleInfo.last_run_status}
                        </Badge>
                      )}
                    </div>
                  </div>
                )}
                <Separator className="bg-border/20" />
                <div>
                  <Button variant="ghost" size="sm" onClick={() => { if (!showLogs) fetchScheduleLogs(); setShowLogs(!showLogs); }} className="text-xs text-muted-foreground hover:text-foreground w-full justify-between h-8">
                    <span>Run History</span>
                    {showLogs ? <HiChevronUp className="w-3 h-3" /> : <HiChevronDown className="w-3 h-3" />}
                  </Button>
                  {showLogs && (
                    <div className="mt-2 space-y-2 max-h-40 overflow-y-auto">
                      {logsLoading ? (
                        <div className="flex items-center justify-center py-4">
                          <SpinnerIcon className="w-4 h-4 text-muted-foreground" />
                        </div>
                      ) : scheduleLogs.length > 0 ? (
                        scheduleLogs.map((log, idx) => (
                          <div key={log?.id ?? `log-${idx}`} className="flex items-center justify-between p-2 rounded-lg bg-muted/30 text-xs">
                            <span className="text-muted-foreground">{log?.started_at ? formatTimestamp(log.started_at) : 'Unknown'}</span>
                            <Badge variant="outline" className={log?.status === 'success' ? 'text-emerald-400 border-emerald-500/30 text-xs' : 'text-red-400 border-red-500/30 text-xs'}>
                              {log?.status ?? 'unknown'}
                            </Badge>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-muted-foreground text-center py-3">No run history available yet.</p>
                      )}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Loading State */}
          {isLoading && (
            <Card className="border-border/50 shadow-2xl overflow-hidden relative" style={{ backdropFilter: 'blur(24px)', background: 'hsla(225, 50%, 12%, 0.65)' }}>
              <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-primary via-accent to-primary animate-pulse" />
              <CardContent className="py-8">
                <div className="flex flex-col items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
                    <SpinnerIcon className="w-8 h-8 text-primary" />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-semibold text-foreground">Fetching and analyzing emails...</p>
                    <p className="text-xs text-muted-foreground mt-1">The agent is reading your last 10 emails, categorizing by priority, and extracting action items.</p>
                  </div>
                  <div className="w-full max-w-sm space-y-3 mt-2">
                    <div className="h-3 bg-muted/50 rounded-full animate-pulse w-full" />
                    <div className="h-3 bg-muted/50 rounded-full animate-pulse w-4/5" />
                    <div className="h-3 bg-muted/50 rounded-full animate-pulse w-3/5" />
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Summary History */}
          <Card className="border-border/50 shadow-2xl" style={{ backdropFilter: 'blur(24px)', background: 'hsla(225, 50%, 12%, 0.65)', border: '1px solid rgba(255,255,255,0.08)' }}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base font-semibold text-foreground">Summary History</CardTitle>
                  <CardDescription className="text-muted-foreground text-xs mt-1">Past email summaries and analysis results.</CardDescription>
                </div>
                {displayedSummaries.length > 0 && (
                  <Badge variant="outline" className="text-xs border-border/30 text-muted-foreground">{displayedSummaries.length} {displayedSummaries.length === 1 ? 'summary' : 'summaries'}</Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              {displayedSummaries.length > 0 ? (
                <ScrollArea className="max-h-[600px]">
                  <div className="space-y-3">
                    {displayedSummaries.map((entry) => (
                      <SummaryHistoryItem key={entry?.id ?? ''} entry={entry} isExpanded={expandedId === entry?.id} onToggle={() => setExpandedId(expandedId === entry?.id ? null : entry?.id ?? null)} />
                    ))}
                  </div>
                </ScrollArea>
              ) : (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="w-16 h-16 rounded-2xl bg-secondary/30 border border-border/30 flex items-center justify-center mb-4">
                    <HiEnvelope className="w-7 h-7 text-muted-foreground" />
                  </div>
                  <p className="text-sm font-medium text-foreground mb-1">No summaries yet</p>
                  <p className="text-xs text-muted-foreground max-w-xs leading-relaxed">Click &quot;Run Now&quot; to fetch your latest emails and generate your first summary, or wait for the scheduled run at 4:00 AM IST.</p>
                  <Button onClick={handleRunNow} disabled={isLoading} variant="outline" size="sm" className="mt-4 border-border/50 text-muted-foreground hover:text-foreground hover:bg-secondary/50">
                    <HiPaperAirplane className="w-3.5 h-3.5 mr-1.5" /> Generate First Summary
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Agent Info Footer */}
          <Card className="border-border/30 shadow-lg" style={{ backdropFilter: 'blur(24px)', background: 'hsla(225, 50%, 12%, 0.4)' }}>
            <CardContent className="py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center">
                    <HiPaperAirplane className="w-3.5 h-3.5 text-primary" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-foreground">{AGENT_NAME}</p>
                    <p className="text-xs text-muted-foreground">Fetches, analyzes, and summarizes your Gmail inbox emails daily</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {activeAgentId === AGENT_ID ? (
                    <Badge className="bg-primary/15 text-primary border-primary/30 text-xs animate-pulse" variant="outline">
                      <SpinnerIcon className="w-3 h-3 mr-1" /> Processing
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-xs border-border/30 text-muted-foreground">
                      <HiCheck className="w-3 h-3 mr-1" /> Ready
                    </Badge>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  )
}
