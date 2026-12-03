import { setupWorker } from 'msw/browser'
import { activityHandlers } from './handlers/activities'
import { authHandlers } from './handlers/auth'
import { conversionHandlers } from './handlers/conversions'
import { dashboardHandlers } from './handlers/dashboard'
import { documentHandlers } from './handlers/documents'
import { leadHandlers } from './handlers/leads'
import { roleDashboardHandlers } from './handlers/role-dashboards'
import { systemHandlers } from './handlers/system'

export const worker = setupWorker(
  ...authHandlers,
  ...systemHandlers,
  ...roleDashboardHandlers,
  ...dashboardHandlers,
  ...leadHandlers,
  ...activityHandlers,
  ...documentHandlers,
  ...conversionHandlers,
)
