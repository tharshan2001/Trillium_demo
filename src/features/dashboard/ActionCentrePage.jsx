import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { NativeSelect } from '@/components/common/form'
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, Pager, SectionCard } from '@/components/common/layout'
import { useAuth } from '@/features/auth/AuthProvider'
import { api } from '@/lib/api-client'
import { ActionItemsTable } from './ActionItemsTable'

const CATEGORIES = {
  new_lead: 'New leads requiring contact',
  follow_up_today: 'Follow-ups due today',
  overdue_follow_up: 'Overdue follow-ups',
  missing_documents: 'Applications with missing documents',
  awaiting_decision: 'Applicants awaiting decisions',
  unsigned_contract: 'Unsigned contracts',
  deposit_awaiting: 'Deposits awaiting payment',
}

export function ActionCentrePage() {
  const { can } = useAuth()
  const [params] = useSearchParams()
  const [category, setCategory] = useState(params.get('category') ?? '')
  const [view, setView] = useState(can('dashboard.team_view') ? 'team' : 'mine')
  const [page, setPage] = useState(1)
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['action-items', { category, view, page }],
    queryFn: () => api.get('/action-items', { category, view, page }),
    placeholderData: keepPreviousData,
  })

  return (
    <>
      <PageHeader
        title="Applicants needing action"
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Action Centre' }]}
        description="Leads and applicants that need a follow-up, a decision or missing information."
      />
      <SectionCard>
        <div className="mb-3 flex flex-wrap gap-2">
          <NativeSelect
            aria-label="Category"
            className="w-72"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value)
              setPage(1)
            }}
          >
            <option value="">All action types</option>
            {Object.entries(CATEGORIES).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </NativeSelect>
          {can('dashboard.team_view') && (
            <NativeSelect
              aria-label="View"
              className="w-52"
              value={view}
              onChange={(e) => {
                setView(e.target.value)
                setPage(1)
              }}
            >
              <option value="team">Team</option>
              <option value="mine">My Assigned Applicants</option>
            </NativeSelect>
          )}
        </div>
        {isLoading ? (
          <LoadingBlock />
        ) : error ? (
          <ErrorBlock error={error} onRetry={refetch} />
        ) : !data.data.length ? (
          <EmptyState title="Nothing needs attention" description="All follow-ups and applicant actions are up to date." />
        ) : (
          <>
            <ActionItemsTable items={data.data} />
            <Pager meta={data.meta} label="actions" onPageChange={setPage} />
          </>
        )}
      </SectionCard>
    </>
  )
}
