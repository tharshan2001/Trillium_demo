import {
  Award,
  BarChart3,
  BookOpen,
  Building2,
  CalendarDays,
  CircleDollarSign,
  Database,
  ClipboardList,
  FileSignature,
  FolderOpen,
  GitCompareArrows,
  GraduationCap,
  Image,
  Inbox,
  LayoutGrid,
  ListChecks,
  MapPin,
  MessageSquare,
  Percent,
  Presentation,
  Settings,
  Share2,
  ShieldCheck,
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

const dashboard = { label: 'Dashboard', to: '/dashboard', icon: LayoutGrid }
const soon = (label, slug, icon) => ({ label, to: `/soon/${slug}`, icon, soon: true })

/** Roles with their own sidebar, as drawn in the client UI mocks for each of them. */
const ROLE_NAV = {
  MANAGEMENT_OPERATOR: [
    dashboard,
    { label: 'Leads and Admissions', to: '/leads', icon: UserPlus, badgeKey: 'leads' },
    { ...soon('Students and Cohorts', 'students', GraduationCap), badgeKey: 'students' },
    { ...soon('Finance and Payments', 'finance', CircleDollarSign), badgeKey: 'finance' },
    { ...soon('Placements', 'placements', MapPin), badgeKey: 'placements' },
    { ...soon('Tasks and Calendar', 'tasks-calendar', ListChecks), badgeKey: 'tasks_calendar' },
    { ...soon('Reports and Compliance', 'reports', ShieldCheck), badgeKey: 'reports' },
  ],
  LMS_MANAGER: [
    dashboard,
    soon('Learners', 'learners', UserPlus),
    soon('Courses', 'courses', BookOpen),
    soon('Trainers', 'trainers', Presentation),
    soon('Schedule', 'schedule', CalendarDays),
    soon('Assessments', 'assessments', ClipboardList),
    soon('Progress', 'progress', TrendingUp),
    soon('Compliance', 'compliance', ShieldCheck),
    soon('Communications', 'communications', MessageSquare),
    soon('Reports', 'reports', BarChart3),
    soon('Administration', 'administration', Settings),
    soon('My Profile', 'profile', User),
  ],
  PLACEMENT_COORDINATOR: [
    dashboard,
    soon('Students', 'students', UserPlus),
    soon('LTC & RH Database', 'ltc-rh', Database),
    soon('Location & Map', 'location-map', MapPin),
    soon('Matching Workspace', 'matching', GitCompareArrows),
    soon('Placement Pipeline', 'placement-pipeline', ListChecks),
    soon('Documents & Compliance', 'documents-compliance', FileSignature),
    soon('Partners', 'partners', Building2),
    soon('Schedule & Attendance', 'schedule-attendance', CalendarDays),
    soon('Communication', 'communication', MessageSquare),
    soon('Reports', 'reports', Award),
    soon('My Profile', 'profile', User),
  ],
}

export const navFor = (role) => ROLE_NAV[role] ?? NAV_ITEMS
export const hasOwnNav = (role) => role in ROLE_NAV

/** Role names as written under the logo in the client designs. */
export const NAV_TITLES = {
  MANAGEMENT_OPERATOR: 'Management · Operations',
  LMS_MANAGER: 'LMS Manager',
  PLACEMENT_COORDINATOR: 'Placement Coordinator',
}
