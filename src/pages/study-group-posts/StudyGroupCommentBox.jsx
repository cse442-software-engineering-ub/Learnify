import { useId, useState } from 'react'
import { useAuth } from '../../AuthContext'
import UserText from '../../components/UserText'

function StudyGroupCommentBox() {
  const id = useId()
  const { user } = useAuth() ?? {}
  const [comment, setComment] = useState('')

  const name = [user?.first_name, user?.last_name]
    .filter((part) => typeof part === 'string' && part.trim())
    .map((part) => part.trim())
    .join(' ') || 'you'

  return (
    <section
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
        onChange={(event) => setComment(event.target.value)}
        placeholder="Write a comment..."
        rows={4}
        aria-describedby={`${id}-availability`}
        className="block min-h-[160px] w-full resize-y rounded-md border border-[#d3cbea] bg-white px-4 py-3 text-body placeholder:text-[#777] focus:border-[#6246c5] focus:outline-2 focus:outline-offset-2 focus:outline-[#6246c5]"
      />

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <p
          id={`${id}-availability`}
          className="text-secondary text-[#666]"
        >
          Posting comments is coming soon.
        </p>

        <button
          type="button"
          disabled
          className="min-h-[40px] cursor-not-allowed rounded-md bg-[#6246c5] px-4 py-2 font-semibold text-white opacity-50"
        >
          Comment
        </button>
      </div>
    </section>
  )
}

export default StudyGroupCommentBox
