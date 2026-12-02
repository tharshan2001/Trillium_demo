import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import { useApiMutation } from '@/lib/query'

/* ------------------------------------------------------------ queries */

export const useLeads = (params) =>
  useQuery({ queryKey: ['leads', params], queryFn: () => api.get('/leads', params), placeholderData: keepPreviousData })

export const useLead = (leadId) =>
  useQuery({ queryKey: ['lead', String(leadId)], queryFn: () => api.get(`/leads/${leadId}`), enabled: !!leadId })

export const usePipeline = (params) =>
  useQuery({ queryKey: ['pipeline', params], queryFn: () => api.get('/pipeline', params), placeholderData: keepPreviousData })

export const useStageChanges = (params) =>
  useQuery({ queryKey: ['stage-changes', params], queryFn: () => api.get('/stage-changes', params), placeholderData: keepPreviousData })

export const useLeadTasks = (leadId, params) =>
  useQuery({ queryKey: ['lead-tasks', String(leadId), params], queryFn: () => api.get(`/leads/${leadId}/tasks`, params) })

export const useTasks = (params) =>
  useQuery({ queryKey: ['tasks', params], queryFn: () => api.get('/tasks', params), placeholderData: keepPreviousData })

export const useLeadActivity = (leadId, params) =>
  useQuery({ queryKey: ['lead-activity', String(leadId), params], queryFn: () => api.get(`/leads/${leadId}/activity`, params) })

export const useLeadCommunications = (leadId) =>
  useQuery({ queryKey: ['lead-comms', String(leadId)], queryFn: () => api.get(`/leads/${leadId}/communications`) })

export const useLeadNotes = (leadId) =>
  useQuery({ queryKey: ['lead-notes', String(leadId)], queryFn: () => api.get(`/leads/${leadId}/notes`) })

export const useLeadDocuments = (leadId, params) =>
  useQuery({ queryKey: ['lead-docs', String(leadId), params], queryFn: () => api.get(`/leads/${leadId}/documents`, params), placeholderData: keepPreviousData })

export const useDocumentVersions = (documentId) =>
  useQuery({ queryKey: ['doc-versions', documentId], queryFn: () => api.get(`/documents/${documentId}/versions`), enabled: !!documentId })

export const useLeadAssignments = (leadId) =>
  useQuery({ queryKey: ['lead-assignments', String(leadId)], queryFn: () => api.get(`/leads/${leadId}/assignments`) })

export const useLeadAudit = (leadId) =>
  useQuery({ queryKey: ['lead-audit', String(leadId)], queryFn: () => api.get(`/leads/${leadId}/audit`) })

export const useConversionChecks = (leadId) =>
  useQuery({ queryKey: ['conversion-checks', String(leadId)], queryFn: () => api.get(`/leads/${leadId}/conversion-checks`) })

export const useConversions = (leadId) =>
  useQuery({ queryKey: ['conversions', String(leadId)], queryFn: () => api.get(`/leads/${leadId}/conversions`) })

export const useApplication = (applicationId) =>
  useQuery({ queryKey: ['application', String(applicationId)], queryFn: () => api.get(`/applications/${applicationId}`) })

/* ---------------------------------------------------------- mutations */

export const useMoveStage = (options) =>
  useApiMutation(({ leadId, ...body }) => api.post(`/leads/${leadId}/stage`, body), options)

export const useReassignLead = (options) =>
  useApiMutation(({ leadId, ...body }) => api.post(`/leads/${leadId}/assign`, body), options)

export const useCreateTask = (options) =>
  useApiMutation(({ leadId, ...body }) => api.post(`/leads/${leadId}/tasks`, body), options)

export const useUpdateTask = (options) => useApiMutation(({ taskId, ...body }) => api.put(`/tasks/${taskId}`, body), options)

export const useCompleteTask = (options) =>
  useApiMutation(({ taskId, ...body }) => api.post(`/tasks/${taskId}/complete`, body), options)

export const useRescheduleTask = (options) =>
  useApiMutation(({ taskId, ...body }) => api.post(`/tasks/${taskId}/reschedule`, body), options)

export const useCancelTask = (options) => useApiMutation(({ taskId, ...body }) => api.post(`/tasks/${taskId}/cancel`, body), options)

export const useEscalateTask = (options) =>
  useApiMutation(({ taskId, ...body }) => api.post(`/tasks/${taskId}/escalate`, body), options)

export const useLogCommunication = (options) =>
  useApiMutation(({ leadId, ...body }) => api.post(`/leads/${leadId}/communications`, body), options)

export const useAddNote = (options) => useApiMutation(({ leadId, ...body }) => api.post(`/leads/${leadId}/notes`, body), options)

export const useStageOptions = (leadId, enabled = true) =>
  useQuery({ queryKey: ['stage-options', String(leadId)], queryFn: () => api.get(`/leads/${leadId}/stage-options`), enabled: !!leadId && enabled, staleTime: 0 })
