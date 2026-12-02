import { createBrowserRouter, Navigate } from 'react-router'
import { LoginPage } from '@/features/auth/LoginPage'
import { ForgotPasswordPage, ResetPasswordPage } from '@/features/auth/PasswordPages'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { ActionCentrePage } from '@/features/dashboard/ActionCentrePage'
import { LeadListPage } from '@/features/leads/list/LeadListPage'
import { LeadFormPage } from '@/features/leads/form/LeadFormPage'
import { LeadWorkspace } from '@/features/leads/workspace/LeadWorkspace'
import { OverviewTab } from '@/features/leads/overview/OverviewTab'
import { FollowUpsTab } from '@/features/leads/followups/FollowUpsTab'
import { DocumentsTab } from '@/features/leads/documents/DocumentsTab'
import { HistoryTab } from '@/features/leads/history/HistoryTab'
import { ConversionTab } from '@/features/leads/conversion/ConversionTab'
import { ApplicationPage } from '@/features/leads/conversion/ApplicationPage'
import { PipelinePage } from '@/features/leads/pipeline/PipelinePage'
import { MyTasksPage } from '@/features/tasks/MyTasksPage'
import { AppShell } from './AppShell'
import { ComingSoon, NotFound, RequirePermission } from './StatusPages'

const guard = (permission, element) => <RequirePermission permission={permission}>{element}</RequirePermission>

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      { path: 'dashboard', element: <DashboardPage /> },
      { path: 'action-centre', element: guard('leads.view', <ActionCentrePage />) },
      { path: 'leads', element: guard('leads.view', <LeadListPage />) },
      { path: 'leads/new', element: guard('leads.create', <LeadFormPage />) },
      { path: 'leads/:leadId/edit', element: guard('leads.edit', <LeadFormPage />) },
      {
        path: 'leads/:leadId',
        element: guard('leads.view', <LeadWorkspace />),
        children: [
          { index: true, element: <OverviewTab /> },
          { path: 'follow-ups', element: <FollowUpsTab /> },
          { path: 'documents', element: <DocumentsTab /> },
          { path: 'history', element: <HistoryTab /> },
          { path: 'convert', element: <ConversionTab /> },
        ],
      },
      { path: 'pipeline', element: guard('leads.view', <PipelinePage />) },
      { path: 'tasks', element: guard('leads.view', <MyTasksPage />) },
      { path: 'applications/:applicationId', element: guard('leads.view', <ApplicationPage />) },
      { path: 'soon/:slug', element: <ComingSoon /> },
      { path: '*', element: <NotFound /> },
    ],
  },
], { basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/' })
