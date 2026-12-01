import { useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import remarkBreaks from 'remark-breaks'
import './Notes.css'
import PageLayout from '../../components/layout/PageLayout'
import { backButtonClass } from '../../components/navigation/backButtonStyle'
import { createNote } from './create-note-api'
import NoteFormattingToolbar from './NoteFormattingToolbar'
import { formatNoteText } from './note-formatting'
import UserText from '../../components/UserText'
import { rehypeWrapRepeatedSpacingMarks } from '../../utils/text-wrapping'

function CreateNote() {
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [savedNote, setSavedNote] = useState(null)
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const textareaRef = useRef(null)
  const [selectionToRestore, setSelectionToRestore] = useState(null)

  useLayoutEffect(() => {
    if (!selectionToRestore || !textareaRef.current) return

    const textarea = textareaRef.current
    textarea.focus()
    textarea.setSelectionRange(
      selectionToRestore.start,
      selectionToRestore.end
    )
  }, [selectionToRestore])

  function handleFormat(format) {
    const textarea = textareaRef.current
    if (!textarea || isSaving) return

    const result = formatNoteText(
      body,
      textarea.selectionStart,
      textarea.selectionEnd,
      format
    )

    if (!result) {
      setError('Unable to apply formatting. Check the 4000 character limit.')
      return
    }

    setBody(result.text)
    setError('')
    setSelectionToRestore({
      start: result.selectionStart,
      end: result.selectionEnd
    })
  }

  async function handleSave(event) {
    event.preventDefault()

    if (isSaving) return

    setError('')

    if (!title.trim()) {
      setError('Please enter a note title.')
      return
    }

    if (title.trim().length > 100) {
      setError('The title cannot exceed 100 characters.')
      return
    }

    if (body.length > 4000) {
      setError('The body cannot exceed 4000 characters.')
      return
    }

    setIsSaving(true)
    setSavedNote(null)

    try {
      const note = await createNote({ title, body })
      setSavedNote(note)
    } catch (err) {
      setError(err.message || 'Failed to save note.')
    } finally {
      setIsSaving(false)
    }
  }

  function handleCreateAnother() {
    setTitle('')
    setBody('')
    setSavedNote(null)
    setError('')
  }

  return (
    <PageLayout>
      <div className="mx-auto max-w-[800px]">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-page font-bold">Create Note</h1>
          <Link
            to="/notes"
            className={backButtonClass}
          >
            <span aria-hidden="true">←</span>Back to Notes
          </Link>
        </div>
        {savedNote ? (
          <section className="rounded-lg border border-[#ddd] bg-white p-6">
            <p role="status" className="mb-4 text-green-700">
              Note created successfully.
            </p>

            <h2 className="mb-4 text-section font-semibold wrap-anywhere">
              <UserText>{savedNote.title}</UserText>
            </h2>

            <div className="notes-markdown mb-6">
              <ReactMarkdown remarkPlugins={[remarkBreaks]} rehypePlugins={[rehypeWrapRepeatedSpacingMarks]}>{savedNote.body}</ReactMarkdown>
            </div>

            <button
              type="button"
              onClick={handleCreateAnother}
              className="rounded-md bg-[#6246c5] px-5 py-3 text-white"
            >
              Create Another Note
            </button>
              <Link
                to="/notes"
                className={`ml-3 ${backButtonClass}`}
              >
                <span aria-hidden="true">←</span>Back to Notes
              </Link>
          </section>
        ) : (
          <section className="rounded-lg border border-[#ddd] bg-white p-6">
            <h2 className="mb-5 text-section font-semibold">
              Create Notes
            </h2>

            <form onSubmit={handleSave}>
                <div className="mb-5">
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="rounded-md bg-[#6246c5] px-5 py-3 text-white disabled:opacity-50"
                  >
                    {isSaving ? 'Saving...' : 'Save Note'}
                  </button>
                </div>
              <div className="mb-5">
                <label htmlFor="note-title" className="mb-2 block font-semibold">
                  Title
                </label>

                <input
                  id="note-title"
                  type="text"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Enter note title"
                  className="w-full rounded-md border border-[#bbb] p-3"
                />
              </div>

              <div className="mb-5">
                <label htmlFor="note-body" className="mb-2 block font-semibold">
                  Body
                </label>

                <NoteFormattingToolbar
                  onFormat={handleFormat}
                  disabled={isSaving}
                />

                <p className="mb-3 text-sm text-[#666]">
                  Markdown is supported. Select text and use the
                  formatting toolbar, or type Markdown directly.
                  Use the Preview below to check the result.
                </p>

                <textarea
                  ref={textareaRef}
                  id="note-body"
                  value={body}
                  onChange={(event) => {
                    setBody(event.target.value.slice(0, 4000))
                    if (error === 'The body cannot exceed 4000 characters.') {
                      setError('')
                    }
                  }}
                  maxLength={4000}
                  placeholder="Write your notes here..."
                  rows={12}
                  className="w-full rounded-md border border-[#bbb] p-3"
                />

                <p className="mt-1 text-sm text-[#666]">
                  {body.length}/4000 characters
                </p>

                <div className="mt-5 rounded-md border border-[#ddd] bg-[#fafafa] p-4">
                  <h3 className="mb-3 font-semibold">Preview</h3>
                  <div className="notes-markdown">
                    <ReactMarkdown remarkPlugins={[remarkBreaks]} rehypePlugins={[rehypeWrapRepeatedSpacingMarks]}>{body}</ReactMarkdown>
                  </div>
                </div>
              </div>

              {error && (
                <p role="alert" className="mb-4 text-red-700">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isSaving}
                className="rounded-md bg-[#6246c5] px-5 py-3 text-white disabled:opacity-50"
              >
                {isSaving ? 'Saving...' : 'Save Note'}
              </button>
            </form>
          </section>
        )}
      </div>
    </PageLayout>
  )
}

export default CreateNote
