
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import PageLayout from '../components/layout/PageLayout'

const apiBase = import.meta.env.BASE_URL.replace(/\/$/, '')

function StudyGroupList() {
  const navigate = useNavigate()
  const expireSession = useAuth()?.expireSession

  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState('')
  const [joiningId, setJoiningId] = useState(null)
  const [joinErrors, setJoinErrors] = useState({})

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

  async function handleJoin(groupId) {
    if (joiningId !== null) return

    const group = groups.find((item) => item.group_id === groupId)

    if (!group || group.is_member || group.member_count >= group.max_members) {
      return
    }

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

      navigate(`/study-groups/${groupId}/discussion`)
    } catch (error) {
      setJoinErrors((current) => ({
        ...current,
        [groupId]: error.message || 'Could not join the study group.',
      }))
    } finally {
      setJoiningId(null)
    }
  }

  return (
    <PageLayout>
      <section className="mb-6">
        <p className="mb-2 text-[11.5px] font-bold text-[#6246c5]">
          STUDY TOGETHER
        </p>

        <h1 className="text-[27.5px] font-bold text-[#08060d]">
          Your Study Groups
        </h1>

        <p className="mt-2 text-[13.5px] text-[var(--text)]">
          View your study groups and invitations.
        </p>
      </section>

      <div className="mb-5">
        <Link
          to="/study-groups/create"
          className="inline-block rounded-md bg-[#6246c5] px-4 py-2 text-[14.5px] font-semibold text-white no-underline"
        >
          Create Study Group
        </Link>
      </div>

      {loading && <p>Loading your study groups...</p>}

      {listError && (
        <p role="alert" className="text-red-700">
          {listError}
        </p>
      )}

      {!loading && !listError && groups.length === 0 && (
        <p>No study groups available.</p>
      )}

      {!loading && !listError && (
        <div className="grid gap-4 min-[701px]:grid-cols-2">
          {groups.map((group) => {
            const joined = group.is_member === true
            const full = group.member_count >= group.max_members
            const joining = joiningId === group.group_id

            return (
              <article
                key={group.group_id}
                className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-5"
              >
                {joined ? (
                  <Link
                    to={`/study-groups/${group.group_id}/discussion`}
                    className="text-[19.5px] font-semibold text-[#6246c5]"
                  >
                    {group.name}
                  </Link>
                ) : (
                  <h2 className="mb-2 text-[19.5px] font-semibold text-[var(--text-h)]">
                    {group.name}
                  </h2>
                )}

                <p className="my-3 text-[14.5px] text-[var(--text)]">
                  {group.description}
                </p>

                <p className="text-[13.5px] text-[var(--text)]">
                  {group.member_count}/{group.max_members} members
                </p>

                <div className="mt-4">
                  <button
                    type="button"
                    disabled={joined || full || joiningId !== null}
                    onClick={() => handleJoin(group.group_id)}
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
                </div>

                {joinErrors[group.group_id] && (
                  <p role="alert" className="mt-3 text-[13.5px] text-red-700">
                    {joinErrors[group.group_id]}
                  </p>
                )}
              </article>
            )
          })}
        </div>
      )}
    </PageLayout>
  )
}

export default StudyGroupList
