import { QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from './api-client'
import { useNow } from './hooks'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (count, error) => count < 1 && ![401, 403, 404, 422].includes(error?.status),
      refetchOnWindowFocus: false,
      staleTime: 10_000,
    },
  },
})

/**
 * Mutation that refreshes every cached query on success. The mock API is local,
 * so a broad refresh keeps dashboard counts, lists and details consistent.
 */
export function useApiMutation(mutationFn, { success, onSuccess, onError, toastErrors = true } = {}) {
  const client = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: async (data, variables) => {
      await client.invalidateQueries()
      if (success) toast.success(typeof success === 'function' ? success(data, variables) : success)
      onSuccess?.(data, variables)
    },
    onError: (error, variables) => {
      if (toastErrors && error.status !== 422 && error.status !== 409) toast.error(error.message)
      onError?.(error, variables)
    },
  })
}

export function useLookups() {
  return useQuery({ queryKey: ['lookups'], queryFn: () => api.get('/lookups'), staleTime: Infinity })
}

export function useClock() {
  const { data } = useQuery({ queryKey: ['clock'], queryFn: () => api.get('/demo/clock'), refetchInterval: 60_000 })
  const realNow = useNow()
  const offset = data?.offset_ms ?? 0
  return { now: realNow + offset, offset }
}

/** Apply server-side 422 field errors to a react-hook-form instance. */
export function applyServerErrors(error, setError) {
  if (error?.status !== 422 || !error.errors) return false
  Object.entries(error.errors).forEach(([field, message]) => setError(field, { type: 'server', message }))
  return Object.keys(error.errors).length > 0
}
