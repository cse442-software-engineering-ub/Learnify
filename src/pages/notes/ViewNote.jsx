import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import remarkBreaks from 'remark-breaks'

import PageLayout from '../../components/layout/PageLayout'
import { useAuth } from '../../AuthContext'
import { getNote } from './view-note-api'
import './Notes.css'

function ViewNote() {
  const { id } = useParams()
  const expireSession = useAuth()?.expireSession

  const [note, setNote] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [deleteMessage, setDeleteMessage] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    async function loadNote() {
      setIsLoading(true)
      setNote(null)
      setError('')

      if (!/^[1-9]\d*$/.test(id || '')) {
        setError('Invalid note ID.')
        setIsLoading(false)
        return
      }

      try {
        const data = await getNote(id, controller.signal)

        if (!controller.signal.aborted) {
          if (typeof data.title !== 'string' || typeof data.body !== 'string') {
            throw new Error('Invalid note data received.')
          }

          setNote(data)
        }
      } catch (err) {
        if (!controller.signal.aborted && err.name !== 'AbortError') {
          if (err.status === 401 && expireSession) {
            expireSession()
            return
          }

          setError(err.message || 'Failed to load note.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    void loadNote()

    return () => controller.abort()
  }, [id, expireSession])

  return (
    <PageLayout>
      <div className="mx-auto max-w-[800px]">
        <h1 className="mb-6 text-page font-bold">View Note</h1>

        <section className="rounded-lg border border-[#ddd] bg-white p-6">
          {isLoading && (
            <p role="status">Loading note...</p>
          )}

          {error && (
            <p role="alert" className="mb-4 text-red-700">
              {error}
            </p>
          )}

          {!isLoading && note && (
            <>
              <h2 className="mb-4 text-section font-semibold wrap-break-word">
                {note.title}
              </h2>

              <div className="notes-markdown mb-6">
                <ReactMarkdown remarkPlugins={[remarkBreaks]}>{note.body}</ReactMarkdown>
              </div>
            </>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/home"
              className="inline-block rounded-md bg-[#6246c5] px-5 py-3 text-white no-underline"
            >
              Back to Home
            </Link>

            {!isLoading && note && (
              <button
                type="button"
                onClick={() => setDeleteMessage(true)}
                className="rounded-md border border-[#ddd] bg-white px-5 py-3 text-red-700"
              >
                Delete
              </button>
            )}
          </div>

          {deleteMessage && (
            <p role="status" className="mt-4 text-sm text-[#666]">
              Delete notes is not available yet.
            </p>
          )}
        </section>
      </div>
    </PageLayout>
  )
}

export default ViewNote
