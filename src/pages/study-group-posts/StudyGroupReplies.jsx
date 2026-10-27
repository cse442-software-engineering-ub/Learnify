import { useEffect, useState } from 'react'
import {
  getStudyGroupReplies,
  getStudyGroupPostAuthor,
} from './study-group-post-api'
import { useAuth } from '../../AuthContext'

function formatDate(value) {
  const date = new Date(value.replace(' ', 'T'))

  if (Number.isNaN(date.getTime())) return value

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function StudyGroupReplies({ postId }) {
  const { user, expireSession } = useAuth() ?? {}
  const [replies, setReplies] = useState([])
  const [names, setNames] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    async function loadReplies() {
      setLoading(true)
      setError('')
      setReplies([])
      setNames({})

      try {
        const result = await getStudyGroupReplies(postId, controller.signal)

        result.sort((a, b) => {
          const dateComparison = a.createdAt.localeCompare(b.createdAt)
          return dateComparison || a.replyId - b.replyId
        })

        if (!active) return
        setReplies(result)

        const userIds = [...new Set(result.map((reply) => reply.userId))]
        const loadedNames = {}

        await Promise.all(
          userIds.map(async (userId) => {
            if (userId === user?.user_id) {
              const ownName = [user.first_name, user.last_name]
                .filter(Boolean)
                .join(' ')
                .trim()

              loadedNames[userId] = ownName || `User ${userId}`
              return
            }

            try {
              loadedNames[userId] = await getStudyGroupPostAuthor(
                userId,
                controller.signal
              )
            } catch (nameError) {
              if (nameError.name === 'AbortError') return
              if (nameError.status === 401) {
                expireSession?.()
                return
              }
              loadedNames[userId] = `User ${userId}`
            }
          })
        )

        if (active) setNames(loadedNames)
      } catch (requestError) {
        if (!active || requestError.name === 'AbortError') return

        if (requestError.status === 401) {
          expireSession?.()
          return
        }

        setError(requestError.message || 'Replies failed to load')
      } finally {
        if (active) setLoading(false)
      }
    }

    loadReplies()

    return () => {
      active = false
      controller.abort()
    }
  }, [postId, user?.user_id, user?.first_name, user?.last_name, expireSession])

  const replyCount = replies.length

  return (
    <section className="mt-6">
      <h2 className="mb-4 text-section font-bold">
        {replyCount} {replyCount === 1 ? 'reply' : 'replies'}
      </h2>

      {loading && (
        <p role="status" className="text-body">
          Loading replies...
        </p>
      )}

      {error && (
        <p role="alert" className="mb-4 text-red-700">
          Error: {error}
        </p>
      )}

      {!loading && replies.map((reply) => (
        <article
          key={reply.replyId}
          className="mb-4 rounded-lg border border-[#ddd] bg-white p-card"
        >
          <p className="mb-3 text-secondary text-[#666]">
            Reply from{' '}
            <strong>{names[reply.userId] || `User ${reply.userId}`}</strong>
            {' '}on {formatDate(reply.createdAt)}
          </p>

          <p className="m-0 whitespace-pre-wrap break-words text-body">
            {reply.body}
          </p>
        </article>
      ))}

      {!loading && !error && replies.length === 0 && (
        <p className="text-secondary text-[#777]">
          No replies yet.
        </p>
      )}
    </section>
  )
}

export default StudyGroupReplies
