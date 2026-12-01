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
import { UPDATE_FAILED_MESSAGE, updateNote } from './update-note-api'
import './Notes.css'

const BODY_LIMIT = 4000
const TITLE_LIMIT = 100
const OWNER_ONLY_MESSAGE = 'You can only edit notes you own.'

function loadErrorMessage(error) {
  if (error.status === 404) return 'Note not found.'
  if (isNotOwnerError(error)) return OWNER_ONLY_MESSAGE
  return error.status ? error.message || 'Failed to load note.' : 'Failed to load note.'
}

function saveErrorMessage(error) {
  if (error.status === 404) return 'Note not found.'
  if (isNotOwnerError(error)) return OWNER_ONLY_MESSAGE
  return UPDATE_FAILED_MESSAGE
}

function validate(title, body) {
  if (!title.trim()) return 'Please enter a note title.'
  // Count code points, as update_note.php does with mb_strlen.
  if ([...title].length > TITLE_LIMIT) return `The title cannot exceed ${TITLE_LIMIT} characters.`
  if ([...body].length > BODY_LIMIT) return `The body cannot exceed ${BODY_LIMIT} characters.`
  return ''
}

function EditNoteForm({ id, userId, expireSession }) {
  const [isLoaded, setIsLoaded] = useState(false)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [loadError, setLoadError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    async function loadNote() {
      if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
        setLoadError('Invalid note ID.')
        return
      }

      try {
        const data = await getNote(id, controller.signal)
        if (controller.signal.aborted) return
        if (String(data.note_id) !== id || typeof data.title !== 'string' || typeof data.body !== 'string') {
          setLoadError('Invalid note data received.')
          return
        }
        if (!isNoteOwner(data, { user_id: userId })) {
          setLoadError(OWNER_ONLY_MESSAGE)
          return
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
        setLoadError(loadErrorMessage(error))
      }
    }

    void loadNote()
    return () => controller.abort()
  }, [id, userId, expireSession])

  async function handleSave(event) {
    event.preventDefault()
    if (isSaving) return

    setSuccess(false)
    const validationError = validate(title, body)
    if (validationError) {
      setSaveError(validationError)
      return
    }

    setIsSaving(true)
    setSaveError('')
    try {
      await updateNote(id, title, body)
      setSuccess(true)
    } catch (error) {
      if (error.status === 401 && !isNotOwnerError(error)) {
        expireSession()
        return
      }
      setSaveError(saveErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  function clearMessages() {
    setSuccess(false)
    setSaveError('')
  }

  if (loadError) return <p role="alert" className="text-red-700">{loadError}</p>
  if (!isLoaded) return <p role="status">Loading note...</p>

  return (
    <form onSubmit={handleSave} noValidate className="rounded-lg border border-[#ddd] bg-white p-6">
      <label htmlFor="edit-note-title" className="mb-2 block font-semibold">Title</label>
      <input
        id="edit-note-title"
        type="text"
        aria-describedby="edit-note-title-count"
        className="block w-full rounded-md border border-[#bbb] p-3"
        value={title}
        disabled={isSaving}
        onChange={(event) => {
          setTitle(event.target.value)
          clearMessages()
        }}
      />
      <p id="edit-note-title-count" className="mb-4 mt-1 text-sm text-[#666]">
        {[...title].length}/{TITLE_LIMIT} characters
      </p>
      <label htmlFor="edit-note-body" className="mb-2 block font-semibold">Body</label>
      <textarea
        id="edit-note-body"
        aria-describedby="edit-note-body-count"
        className="block w-full rounded-md border border-[#bbb] p-3"
        rows={12}
        maxLength={BODY_LIMIT}
        value={body}
        disabled={isSaving}
        onChange={(event) => {
          setBody(event.target.value)
          clearMessages()
        }}
      />
      <p id="edit-note-body-count" className="mb-5 mt-1 text-sm text-[#666]">
        {body.length}/{BODY_LIMIT} characters
      </p>

      <div className="mb-5 rounded-md border border-[#ddd] bg-[#fafafa] p-4">
        <h3 className="mb-3 font-semibold">Preview</h3>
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
        disabled={isSaving}
        className="rounded-md bg-[#6246c5] px-5 py-3 text-white disabled:opacity-50"
      >
        {isSaving ? 'Saving...' : 'Save Note'}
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
        {userId ? (
          <EditNoteForm key={`${userId}:${id}`} id={id} userId={userId} expireSession={expireSession} />
        ) : (
          <p role="status">Loading note...</p>
        )}
      </div>
    </PageLayout>
  )
}
