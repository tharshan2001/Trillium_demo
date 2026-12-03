import { ROLES } from './constants'

const { TVI_TEAM, TVI_TEAM_MANAGER, MANAGEMENT_OPERATOR, LMS_MANAGER, PLACEMENT_COORDINATOR } = ROLES

/**
 * Role → permission map for the TVI Team Portal (SRS §3.1 – 1.2).
 * The mock API enforces the same map, so hiding a button is never the only guard.
 */
export const PERMISSIONS = {
  'dashboard.view': [TVI_TEAM, TVI_TEAM_MANAGER, MANAGEMENT_OPERATOR, LMS_MANAGER, PLACEMENT_COORDINATOR],
  'dashboard.team_view': [TVI_TEAM_MANAGER, MANAGEMENT_OPERATOR],
  'dashboard.executive': [MANAGEMENT_OPERATOR],
  'dashboard.lms': [LMS_MANAGER],
  'dashboard.placement': [PLACEMENT_COORDINATOR],
  'leads.view': [TVI_TEAM, TVI_TEAM_MANAGER, MANAGEMENT_OPERATOR],
  'leads.view_all': [TVI_TEAM_MANAGER, MANAGEMENT_OPERATOR],
  'leads.create': [TVI_TEAM, TVI_TEAM_MANAGER],
  'leads.edit': [TVI_TEAM, TVI_TEAM_MANAGER],
  'leads.change_stage': [TVI_TEAM, TVI_TEAM_MANAGER],
  'leads.confirm_start': [MANAGEMENT_OPERATOR, LMS_MANAGER],
  'leads.assign': [TVI_TEAM_MANAGER],
  'tasks.manage': [TVI_TEAM, TVI_TEAM_MANAGER],
  'communications.log': [TVI_TEAM, TVI_TEAM_MANAGER],
  'documents.manage': [TVI_TEAM, TVI_TEAM_MANAGER],
  'documents.verify': [TVI_TEAM, TVI_TEAM_MANAGER],
  'documents.view_archived': [TVI_TEAM_MANAGER, MANAGEMENT_OPERATOR],
  'leads.convert': [TVI_TEAM, TVI_TEAM_MANAGER],
  'actions.escalate': [TVI_TEAM, TVI_TEAM_MANAGER],
}

export function can(user, permission) {
  if (!user) return false
  return (PERMISSIONS[permission] ?? []).includes(user.role)
}
