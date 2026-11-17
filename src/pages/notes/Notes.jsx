import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import PageLayout from '../../components/layout/PageLayout'
import NotesList from './NotesList'
import './Notes.css'

function Notes() {
  const location = useLocation()
  const navigate = useNavigate()
  const [successMessage] = useState(
    () => location.state?.successMessage || ''
  )

  useEffect(() => {
    if (location.state?.successMessage) {
      navigate(location.pathname, {
        replace: true,
        state: null,
      })
    }
  }, [location.pathname, location.state, navigate])

  return (
    <PageLayout>
      <div className="mx-auto max-w-[800px]">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-page font-bold">My Notes</h1>

          <div className="flex flex-wrap gap-3">
            <Link
              to="/notes/create"
              className="rounded-md bg-[#6246c5] px-5 py-3 text-white no-underline"
            >
              + Create Note
            </Link>

            <Link
              to="/notes/trash"
              className="rounded-md border border-[#ddd] bg-white px-5 py-3 text-[#6047c3] no-underline"
            >
              Trash
            </Link>
          </div>
        </div>

        {successMessage && (
          <p
            role="status"
            className="mb-4 rounded-md bg-[#f0ebff] p-3 text-[#6047b7]"
          >
            {successMessage}
          </p>
        )}

        <NotesList />
      </div>
    </PageLayout>
  )
}

export default Notes
