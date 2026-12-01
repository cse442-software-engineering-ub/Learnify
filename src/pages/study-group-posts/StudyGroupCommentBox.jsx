import { useEffect, useId, useRef, useState } from 'react'
import { useAuth } from '../../AuthContext'
import UserText from '../../components/UserText'
import {
  postStudyGroupReply,
  STUDY_GROUP_REPLY_LIMIT,
} from './study-group-post-api'

const POST_ERROR = 'Error: Reply could not be posted. Please try again.'

function StudyGroupCommentBox({ postId, onReplyPosted }) {
  const id = useId()
  const { user, expireSession } = useAuth() ?? {}
  const [comment, setComment] = useState('')
  const [posting, setPosting] = useState(false)
  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')
  const controllerRef = useRef(null)

  useEffect(() => () => controllerRef.current?.abort(), [])

  const name = [user?.first_name, user?.last_name]
    .filter((part) => typeof part === 'string' && part.trim())
    .map((part) => part.trim())
    .join(' ') || 'you'

  const canPost = comment.trim().length > 0 && !posting

  function handleChange(event) {
    setComment(event.target.value.slice(0, STUDY_GROUP_REPLY_LIMIT))
    setSuccess('')
    setError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!canPost) return

    const controller = new AbortController()
    controllerRef.current = controller
    setPosting(true)
    setSuccess('')
    setError('')

    try {
      await postStudyGroupReply(postId, comment, controller.signal)
      if (controller.signal.aborted) return

      setComment('')
      setSuccess('Reply posted.')
      onReplyPosted?.()
    } catch (requestError) {
      if (requestError.name === 'AbortError' || controller.signal.aborted) return

      if (requestError.status === 401) {
        expireSession?.()
        return
      }

      setError(POST_ERROR)
    } finally {
      if (!controller.signal.aborted) setPosting(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-6 rounded-lg border border-[#ddd] bg-white p-card"
      aria-labelledby={`${id}-label`}
    >
      <label
        id={`${id}-label`}
        htmlFor={`${id}-comment`}
        className="mb-4 block wrap-anywhere font-semibold"
      >
        Add a comment as <UserText>{name}</UserText>
      </label>

      <textarea
        id={`${id}-comment`}
        value={comment}
        onChange={handleChange}
        maxLength={STUDY_GROUP_REPLY_LIMIT}
        placeholder="Write a comment..."
        rows={4}
        disabled={posting}
        aria-describedby={`${id}-count`}
        className="block min-h-[160px] w-full resize-y rounded-md border border-[#d3cbea] bg-white px-4 py-3 text-body placeholder:text-[#777] focus:border-[#6246c5] focus:outline-2 focus:outline-offset-2 focus:outline-[#6246c5]"
      />

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <p
          id={`${id}-count`}
          aria-live="polite"
          className="text-secondary text-[#666]"
        >
          {comment.length}/{STUDY_GROUP_REPLY_LIMIT} characters
        </p>

        <button
          type="submit"
          disabled={!canPost}
          className="min-h-[40px] rounded-md bg-[#6246c5] px-4 py-2 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          Comment
        </button>
      </div>

      {success && (
        <p role="status" className="mt-4 font-semibold text-green-700">
          {success}
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-700"
        >
          {error}
        </p>
      )}
    </form>
  )
}

export default StudyGroupCommentBox
