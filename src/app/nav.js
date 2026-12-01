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
 * Sidebar items in the order shown in the client UI mocks. Items without a
 * `permission` are visible to every role; `to` items outside this release open
 * the "coming soon" page.
 */
export const NAV_ITEMS = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutGrid },
  { label: 'KPIs', to: '/soon/kpis', icon: Target, soon: true },
  { label: 'Lead Management', to: '/leads', icon: UserPlus, permission: 'leads.view' },
  { label: 'Pipeline', to: '/pipeline', icon: TrendingUp, permission: 'leads.view' },
  { label: 'Applications', to: '/soon/applications', icon: FolderOpen, soon: true },
  { label: 'LOA & Contracts', to: '/soon/loa-contracts', icon: FileSignature, soon: true },
  { label: 'Students', to: '/soon/students', icon: GraduationCap, soon: true },
  { label: 'My Tasks', to: '/tasks', icon: ListChecks, permission: 'leads.view', badgeKey: 'tasks' },
  { label: 'My Commissions', to: '/soon/commissions', icon: Percent, soon: true },
  { label: 'Communication Logs', to: '/soon/communication-logs', icon: MessageSquare, soon: true },
  { label: 'Calendar', to: '/soon/calendar', icon: CalendarDays, soon: true },
  { label: 'Resources', to: '/soon/resources', icon: BookOpen, soon: true },
  { label: 'Marketing Assets', to: '/soon/marketing-assets', icon: Image, soon: true },
  { label: 'Partners', to: '/soon/partners', icon: Building2, soon: true },
  { label: 'My Requests', to: '/soon/my-requests', icon: Inbox, soon: true },
  { label: 'TVI Requests', to: '/soon/tvi-requests', icon: ClipboardList, soon: true },
  { label: 'My Referrals', to: '/soon/referrals', icon: Share2, soon: true },
  { label: 'My Profile', to: '/soon/profile', icon: User, soon: true },
]
