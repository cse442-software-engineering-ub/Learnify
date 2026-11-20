import UserText from '../components/UserText'

import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import PageLayout from '../components/layout/PageLayout'
import { formatMaxMembers } from '../study-groups'

const apiBase = import.meta.env.BASE_URL.replace(/\/$/, '')

function StudyGroupList() {
  const navigate = useNavigate()
  const expireSession = useAuth()?.expireSession

  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState('')
  const [joiningId, setJoiningId] = useState(null)
  const [joinErrors, setJoinErrors] = useState({})
  const [confirmGroupId, setConfirmGroupId] = useState(null)
  const [confirmLeaveId, setConfirmLeaveId] = useState(null)
  const [leavingId, setLeavingId] = useState(null)
  const [leaveErrors, setLeaveErrors] = useState({})

  useEffect(() => {
    let active = true

    async function loadGroups() {
      try {
        const response = await fetch(
          `${apiBase}/api/get_study_group_list.php`,
          { credentials: 'include' }
        )

        const data = await response.json().catch(() => {
  throw new Error('Could not load study groups. Please try again.')
})

        if (response.status === 401) {
          expireSession?.()
          return
        }

        if (!response.ok || data.error) {
          throw new Error(data.error || 'Could not load study groups.')
        }

        if (!Array.isArray(data.groups)) {
          throw new Error('Invalid study group list response.')
        }

        if (active) setGroups(data.groups)
      } catch (error) {
        if (active) {
          setListError(error.message || 'Could not load study groups.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadGroups()

    return () => {
      active = false
    }
  }, [expireSession])

  function openJoinConfirmation(groupId) {
    if (joiningId !== null) return

    const group = groups.find((item) => Number(item.group_id) === Number(groupId))
    if (!group || group.is_member || Number(group.member_count) >= Number(group.max_members)) return

    setConfirmGroupId(groupId)
  }

  async function handleJoin(groupId) {
    if (joiningId !== null) return

    const group = groups.find((item) => Number(item.group_id) === Number(groupId))

    if (!group || group.is_member || group.member_count >= group.max_members) {
      return
    }

    setConfirmGroupId(null)
    setJoiningId(groupId)
    setJoinErrors((current) => ({ ...current, [groupId]: '' }))

    try {
      const params = new URLSearchParams({
        group_id: String(groupId),
      })

      const response = await fetch(
        `${apiBase}/api/join_study_group.php?${params.toString()}`,
        {
          method: 'POST',
          credentials: 'include',
        }
      )

      const data = await response.json().catch(() => {
  throw new Error('Could not join the study group. Please try again.')
})

      if (response.status === 401) {
        expireSession?.()
        return
      }

      if (!response.ok || data.error) {
        if (
          typeof data.member_count === 'number' &&
          typeof data.max_members === 'number'
        ) {
          setGroups((current) =>
            current.map((item) =>
              item.group_id === groupId
                ? {
                    ...item,
                    member_count: data.member_count,
                    max_members: data.max_members,
                  }
                : item
            )
          )
        }

        throw new Error(data.error || 'Could not join the study group.')
      }

      if (data.is_member !== true || Number(data.group_id) !== Number(groupId)) {
        throw new Error('The server did not confirm study group membership.')
      }

      navigate(`/study-groups/${groupId}`)
    } catch (error) {
      setJoinErrors((current) => ({
        ...current,
        [groupId]: error.message || 'Could not join the study group.',
      }))
    } finally {
      setJoiningId(null)
    }
  }

  function openLeaveConfirmation(groupId) {
    if (joiningId !== null || leavingId !== null) return

    const group = groups.find(
      (item) => Number(item.group_id) === Number(groupId)
    )

    if (!group || group.is_member !== true) return

    setLeaveErrors((current) => ({ ...current, [groupId]: '' }))
    setConfirmLeaveId(groupId)
  }

  async function handleLeave(groupId) {
    if (joiningId !== null || leavingId !== null) return

    const group = groups.find(
      (item) => Number(item.group_id) === Number(groupId)
    )

    if (!group || group.is_member !== true) return

    setLeavingId(groupId)
    setLeaveErrors((current) => ({ ...current, [groupId]: '' }))

    try {
      const response = await fetch(
        `${apiBase}/api/leave_study_group.php`,
        {
          method: 'DELETE',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ group_id: Number(groupId) }),
        }
      )

      if (response.status === 401) {
        expireSession?.()
        return
      }

      const data = await response.json().catch(() => {
        throw new Error('Could not leave the study group. Please try again.')
      })

      if (!response.ok || data.error) {
        throw new Error(
          data.error || 'Could not leave the study group. Please try again.'
        )
      }

      if (
        data.message !== 'Group left successfully' ||
        Number(data.group_id) !== Number(groupId)
      ) {
        throw new Error('The server did not confirm leaving the study group.')
      }

      setConfirmLeaveId(null)

      // Update the card immediately after the backend confirms leaving.
      setGroups((current) =>
        current.map((item) =>
          Number(item.group_id) === Number(groupId)
            ? {
                ...item,
                is_member: false,
                member_count:
                  typeof data.member_count === 'number'
                    ? data.member_count
                    : item.member_count,
                max_members:
                  typeof data.max_members === 'number'
                    ? data.max_members
                    : item.max_members,
              }
            : item
        )
      )

      // Refresh separately because the backend may delete an empty group.
      try {
        const listResponse = await fetch(
          `${apiBase}/api/get_study_group_list.php`,
          { credentials: 'include' }
        )

        if (listResponse.status === 401) {
          expireSession?.()
          return
        }

        const listData = await listResponse.json()

        if (!listResponse.ok || !Array.isArray(listData.groups)) {
          throw new Error('Invalid study group list response.')
        }

        setGroups(
          listData.groups.map((item) =>
            Number(item.group_id) === Number(groupId)
              ? {
                  ...item,
                  is_member: false,
                  member_count:
                    typeof data.member_count === 'number'
                      ? data.member_count
                      : item.member_count,
                  max_members:
                    typeof data.max_members === 'number'
                      ? data.max_members
                      : item.max_members,
                }
              : item
          )
        )
      } catch {
        setListError(
          'You left the study group, but the list could not be refreshed. Please reload the page.'
        )
      }
    } catch (error) {
      setLeaveErrors((current) => ({
        ...current,
        [groupId]:
          error.message || 'Could not leave the study group. Please try again.',
      }))
    } finally {
      setLeavingId(null)
    }
  }

  return (
    <PageLayout>
      <section className="mb-section">
        <p className="mb-2 text-secondary font-bold text-[#6246c5]">
          STUDY TOGETHER
        </p>

        <h1 className="text-page font-bold text-[#08060d]">
          Your Study Groups
        </h1>

        <p className="mt-2 text-body text-[var(--text)]">
          View your study groups and invitations.
        </p>
      </section>

      <div className="mb-5 flex flex-wrap gap-content">
        <Link
          to="/study-groups/create"
          className="inline-block min-h-[40px] max-w-full rounded-md bg-[#6246c5] px-control-x py-control-y text-label font-semibold text-white no-underline"
        >
          Create Study Group
        </Link>
        <Link
          to="/study-groups/join"
          className="inline-block min-h-[40px] max-w-full rounded-md border border-[#6246c5] px-control-x py-control-y text-label font-semibold text-[#6246c5] no-underline hover:bg-[#faf9ff]"
        >
          Join Study Group
        </Link>
      </div>

      {loading && <p role="status" className="text-secondary">Loading your study groups...</p>}

      {listError && (
        <p role="alert" className="text-secondary text-red-700">
          {listError}
        </p>
      )}

      {!loading && !listError && groups.length === 0 && (
        <p className="text-secondary">No study groups available.</p>
      )}

      {!loading && !listError && (
        <div className="grid grid-cols-1 gap-content min-[701px]:grid-cols-2">
          {groups.map((group) => {
            const joined = group.is_member === true
            const full = Number(group.member_count) >= Number(group.max_members)
            const joining = joiningId === group.group_id

            return (
              <article
                key={group.group_id}
                className="min-w-0 rounded-lg border border-[#e5e4e7] bg-white p-card"
              >
                {joined ? (
                  <Link
                    to={`/study-groups/${group.group_id}`}
                    className="text-[19.5px] font-semibold text-[#6246c5] no-underline underline-offset-4 wrap-anywhere hover:underline focus-visible:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246c5]"
                  >
                    <UserText>{group.name}</UserText>
                  </Link>
                ) : (
                  <h2 className="mb-2 text-body font-semibold text-[#08060d] wrap-anywhere">
                    <UserText>{group.name}</UserText>
                  </h2>
                )}

                <p className="my-3 text-body text-[#6b6375] wrap-anywhere">
                  <UserText>{group.description}</UserText>
                </p>

                <p className="text-secondary text-[#6b6375]">
                  {group.member_count}/{formatMaxMembers(group.max_members)} members
                </p>

                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={joined || full || joiningId !== null || leavingId !== null}
                    onClick={() => openJoinConfirmation(group.group_id)}
                    className="rounded-md bg-[#6246c5] px-4 py-2 text-[14.5px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {joined
                      ? 'Joined'
                      : full
                        ? 'Full'
                        : joining
                          ? 'Joining...'
                          : 'Join'}
                  </button>

                  {joined && (
                    <button
                      type="button"
                      onClick={() => openLeaveConfirmation(group.group_id)}
                      disabled={joiningId !== null || leavingId !== null}
                      className="cursor-pointer rounded-md border border-[#e5e4e7] px-4 py-2 text-[14.5px] font-semibold text-[#6b6375] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {Number(leavingId) === Number(group.group_id) && leavingId !== null
                        ? 'Leaving...'
                        : 'Leave Group'}
                    </button>
                  )}
                </div>

                {leaveErrors[group.group_id] && (
                  <p role="alert" className="mt-3 text-secondary text-red-700">
                    {leaveErrors[group.group_id]}
                  </p>
                )}

                {joinErrors[group.group_id] && (
                  <p role="alert" className="mt-3 text-secondary text-red-700">
                    {joinErrors[group.group_id]}
                  </p>
                )}
              </article>
            )
          })}
        </div>
      )}

      {confirmLeaveId !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="leave-group-confirm-title"
            className="w-full max-w-md rounded-xl border border-[var(--border)] bg-[var(--bg)] p-6 shadow-xl"
          >
            <h2 id="leave-group-confirm-title" className="text-xl font-bold text-[var(--text-h)]">
              Leave Study Group
            </h2>

            <p className="mt-4 text-[var(--text)]">
              Are you sure you'd like to leave{' '}
              <strong>
                <UserText>{groups.find((group) => Number(group.group_id) === Number(confirmLeaveId))?.name}</UserText>
              </strong>
              ?
            </p>

            {leaveErrors[confirmLeaveId] && (
              <p role="alert" className="mt-3 text-red-700">
                {leaveErrors[confirmLeaveId]}
              </p>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmLeaveId(null)}
                disabled={leavingId !== null}
                className="rounded-md border border-[var(--border)] px-4 py-2 font-semibold text-[var(--text)] disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => handleLeave(confirmLeaveId)}
                disabled={leavingId !== null}
                className="cursor-pointer rounded-md bg-[#6246c5] px-4 py-2 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {leavingId !== null ? 'Leaving...' : 'Leave Group'}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmGroupId !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="join-group-confirm-title"
            className="w-full max-w-md rounded-xl border border-[var(--border)] bg-[var(--bg)] p-6 shadow-xl"
          >
            <h2 id="join-group-confirm-title" className="text-xl font-bold text-[var(--text-h)]">
              Join Study Group
            </h2>

            <p className="mt-4 text-[var(--text)]">
              Are you sure you'd like to join{' '}
              <strong>
                <UserText>{groups.find((group) => Number(group.group_id) === Number(confirmGroupId))?.name}</UserText>
              </strong>
              ?
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmGroupId(null)}
                disabled={joiningId !== null}
                className="rounded-md border border-[var(--border)] px-4 py-2 font-semibold text-[var(--text)] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleJoin(confirmGroupId)}
                disabled={joiningId !== null}
                className="rounded-md bg-[#6246c5] px-4 py-2 font-semibold text-white disabled:opacity-50"
              >
                {joiningId !== null ? 'Joining...' : 'Join'}
              </button>
            </div>
          </div>
        </div>
      )}
    </PageLayout>
  )
}

export default StudyGroupList
