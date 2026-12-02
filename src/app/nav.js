import {
  BookOpen,
  Building2,
  CalendarDays,
  ClipboardList,
  FileSignature,
  FolderOpen,
  GraduationCap,
  Image,
  Inbox,
  LayoutGrid,
  ListChecks,
  MessageSquare,
  Percent,
  Share2,
  Target,
  TrendingUp,
  User,
  UserPlus,
} from 'lucide-react'

/**
 * Sidebar items from the client UI mocks, grouped so the 18 entries scan in
 * four short sections. Items marked `soon` are outside this release.
 */
export const NAV_GROUPS = [
  {
    label: 'Recruitment',
    items: [
      { label: 'Dashboard', to: '/dashboard', icon: LayoutGrid, shortcut: 'G D' },
      { label: 'My Tasks', to: '/tasks', icon: ListChecks, permission: 'leads.view', badgeKey: 'tasks', shortcut: 'G T' },
      { label: 'Lead Management', to: '/leads', icon: UserPlus, permission: 'leads.view', shortcut: 'G L' },
      { label: 'Pipeline', to: '/pipeline', icon: TrendingUp, permission: 'leads.view', shortcut: 'G P' },
      { label: 'KPIs', to: '/soon/kpis', icon: Target, soon: true },
    ],
  },
  {
    label: 'Admissions',
    items: [
      { label: 'Applications', to: '/soon/applications', icon: FolderOpen, soon: true },
      { label: 'LOA & Contracts', to: '/soon/loa-contracts', icon: FileSignature, soon: true },
      { label: 'Students', to: '/soon/students', icon: GraduationCap, soon: true },
      { label: 'Partners', to: '/soon/partners', icon: Building2, soon: true },
    ],
  },
  {
    label: 'Resources',
    items: [
      { label: 'Communication Logs', to: '/soon/communication-logs', icon: MessageSquare, soon: true },
      { label: 'Calendar', to: '/soon/calendar', icon: CalendarDays, soon: true },
      { label: 'Resources', to: '/soon/resources', icon: BookOpen, soon: true },
      { label: 'Marketing Assets', to: '/soon/marketing-assets', icon: Image, soon: true },
    ],
  },
  {
    label: 'Me',
    items: [
      { label: 'My Requests', to: '/soon/my-requests', icon: Inbox, soon: true },
      { label: 'TVI Requests', to: '/soon/tvi-requests', icon: ClipboardList, soon: true },
      { label: 'My Referrals', to: '/soon/referrals', icon: Share2, soon: true },
      { label: 'My Commissions', to: '/soon/commissions', icon: Percent, soon: true },
      { label: 'My Profile', to: '/soon/profile', icon: User, soon: true },
    ],
  },
]

export const NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items)
