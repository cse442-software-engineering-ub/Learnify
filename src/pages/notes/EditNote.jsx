import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import remarkBreaks from 'remark-breaks'
import { useAuth } from '../../AuthContext'
import PageLayout from '../../components/layout/PageLayout'
import UserText from '../../components/UserText'
import { rehypeWrapRepeatedSpacingMarks } from '../../utils/text-wrapping'
import { isNoteOwner, isNotOwnerError } from './note-ownership'
import { getNote } from './view-note-api'
import { updateNote } from './update-note-api'
import './Notes.css'

const BODY_LIMIT = 4000
const TITLE_LIMIT = 100

function EditNoteForm({ id, userId, expireSession }) {
  const [isLoaded, setIsLoaded] = useState(false)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [loadError, setLoadError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [success, setSuccess] = useState(false)
  const bodyLength = [...body].length
  const titleLength = [...title].length
  const titleError = !title.trim()
    ? 'Enter a note title.'
    : titleLength > TITLE_LIMIT ? 'Use 100 characters or fewer.' : ''
  const canSave = !isSaving && !titleError && bodyLength <= BODY_LIMIT

  useEffect(() => {
    const controller = new AbortController()

    async function loadNote() {
      try {
        if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
          throw new Error('Invalid note ID.')
        }

        const data = await getNote(id, controller.signal)
        if (controller.signal.aborted) return
        if (String(data.note_id) !== id || typeof data.title !== 'string' || typeof data.body !== 'string') {
          throw new Error('Invalid note data received.')
        }
        if (!isNoteOwner(data, { user_id: userId })) {
          throw new Error('You can only edit notes you own.')
        }

        setTitle(data.title)
        setBody(data.body)
        setIsLoaded(true)
      } catch (error) {
        if (controller.signal.aborted) return
        if (error.status === 401 && !isNotOwnerError(error)) {
          expireSession()
          return
        }
        setLoadError(error.message || 'Failed to load note.')
      }
    }

    void loadNote()
    return () => controller.abort()
  }, [id, userId, expireSession])

  async function handleSave(event) {
    event.preventDefault()
    if (!canSave) return

    setIsSaving(true)
    setSaveError('')
    setSuccess(false)
    try {
      await updateNote(Number(id), body, title)
      setSuccess(true)
    } catch (error) {
      if (error.status === 401 && !isNotOwnerError(error)) {
        expireSession()
        return
      }
      setSaveError(error.message || 'Failed to update note.')
    } finally {
      setIsSaving(false)
    }
  }

  if (loadError) return <p role="alert" className="text-red-700">{loadError}</p>
  if (!isLoaded) return <p role="status">Loading note...</p>

  return (
    <form onSubmit={handleSave} className="rounded-lg border border-[#ddd] bg-white p-6">
      <label htmlFor="edit-note-title" className="mb-2 block font-semibold">Title</label>
      <input
        id="edit-note-title"
        type="text"
        required
        aria-describedby="edit-note-title-hint"
        aria-invalid={Boolean(titleError)}
        className="block w-full rounded-md border border-[#bbb] p-3"
        value={title}
        disabled={isSaving}
        onChange={(event) => {
          setTitle(event.target.value)
          setSuccess(false)
          setSaveError('')
        }}
      />
      <p id="edit-note-title-hint" className={titleError ? 'mb-4 text-red-700' : 'mb-4 text-[#666]'}>
        {titleError || `${titleLength} / ${TITLE_LIMIT} characters`}
      </p>
      <label htmlFor="edit-note-body" className="mb-2 block font-semibold">Body</label>
      <textarea
        id="edit-note-body"
        aria-describedby="edit-note-body-count"
        aria-invalid={bodyLength > BODY_LIMIT}
        className="block w-full rounded-md border border-[#bbb] p-3"
        rows={8}
        value={body}
        disabled={isSaving}
        onChange={(event) => {
          setBody(event.target.value)
          setSuccess(false)
          setSaveError('')
        }}
      />
      <p id="edit-note-body-count" className={bodyLength > BODY_LIMIT ? 'mb-4 text-red-700' : 'mb-4 text-[#666]'}>
        {bodyLength} / {BODY_LIMIT} characters
      </p>

      <h3 className="mb-2 font-semibold">Preview</h3>
      <div className="mb-6">
        {title.trim() && (
          <h4 className="mb-4 text-section font-semibold wrap-anywhere">
            <UserText>{title}</UserText>
          </h4>
        )}
        <div className="notes-markdown">
          <ReactMarkdown remarkPlugins={[remarkBreaks]} rehypePlugins={[rehypeWrapRepeatedSpacingMarks]}>
            {body}
          </ReactMarkdown>
        </div>
      </div>

      {saveError && <p role="alert" className="mb-4 text-red-700">{saveError}</p>}
      {success && <p role="status" className="mb-4 text-green-700">Note updated successfully.</p>}
      <button
        type="submit"
        disabled={!canSave}
        className="rounded-md bg-[#6246c5] px-5 py-3 text-white disabled:opacity-50"
      >
        {isSaving ? 'Saving...' : 'Save Changes'}
      </button>
    </form>
  )
}

export default function EditNote() {
  const { id } = useParams()
  const { user, expireSession } = useAuth()
  const fromNotes = useLocation().state?.from === 'notes'
  const userId = user?.user_id

  return (
    <PageLayout>
      <div className="mx-auto max-w-[800px]">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-page font-bold">Edit Note</h1>
          <Link
            to={fromNotes ? '/notes' : '/home'}
            className="rounded-md border border-[#ddd] bg-white px-5 py-3 text-[#6047c3] no-underline"
          >
            {fromNotes ? 'Back to Notes' : 'Back to Home'}
          </Link>
        </div>
        <EditNoteForm key={`${userId}:${id}`} id={id} userId={userId} expireSession={expireSession} />
      </div>
    </PageLayout>
  )
}
