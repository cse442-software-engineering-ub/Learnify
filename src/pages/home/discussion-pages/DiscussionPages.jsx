import { useEffect, useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../../AuthContext'
import {
  DISCUSSION_PAGES_EMPTY_MESSAGE,
  DISCUSSION_PAGES_LOAD_ERROR,
  INITIAL_DISCUSSION_PAGE_COUNT,
  loadDiscussionPages,
} from './discussion-pages'

const defaultApiUrl = `${import.meta.env.BASE_URL}api/get_enrolled_courses.php`
const courseLinkClass = 'flex min-h-[28px] min-w-0 items-center justify-center rounded-[5px] bg-white px-[4px] py-[4px] text-center text-[8px] leading-relaxed wrap-break-word text-[#6047c3] no-underline hover:bg-[#eeeaff] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#684dc9]'

export function DiscussionPagesSection({
  courses = [],
  isLoading = false,
  error = null,
  isExpanded = false,
  onExpand,
}) {
  const sectionId = useId()
  const headingId = `${sectionId}-heading`
  const coursesId = `${sectionId}-courses`
  const visibleCourses = isExpanded ? courses : courses.slice(0, INITIAL_DISCUSSION_PAGE_COUNT)

  return (
    <section aria-labelledby={headingId} className="min-w-0 rounded-[8px] bg-white p-0 min-[701px]:bg-[#f7f5ff] min-[701px]:p-[13px]">
      <h2 id={headingId} className="m-0 text-[13px] text-inherit min-[701px]:text-[16px]">Discussion Boards</h2>
      <p className="m-0 mt-[4px] mb-[12px] text-[8px] text-[#777]">Your courses, close at hand.</p>

      {error && <p role="alert" className="mb-3 text-[11px] text-red-700">{error}</p>}

      {isLoading ? (
        <p role="status" className="text-[11px] text-[#666]">Loading discussion pages…</p>
      ) : courses.length === 0 ? (
        <p className="text-[11px] leading-relaxed text-[#666]">{DISCUSSION_PAGES_EMPTY_MESSAGE}</p>
      ) : (
        <>
          <div id={coursesId} className="grid grid-cols-2 gap-[8px]">
            {visibleCourses.map((course) => (
              <Link key={course.course_id} to={`/discussion_pages/${course.course_id}`} className={courseLinkClass}>
                {course.code}
              </Link>
            ))}
          </div>

          {!isExpanded && courses.length > INITIAL_DISCUSSION_PAGE_COUNT && (
            <button
              type="button"
              aria-expanded={isExpanded}
              aria-controls={coursesId}
              onClick={onExpand}
              className="mt-[12px] min-h-[27px] w-full rounded-[5px] border border-[#ddd8fa] bg-white px-2 py-1 text-[8px] text-[#6245c4] hover:bg-[#eeeaff] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#684dc9]"
            >
              View More
            </button>
          )}
        </>
      )}
    </section>
  )
}

function DiscussionPages({ apiUrl = defaultApiUrl }) {
  const [state, setState] = useState({ courses: [], isLoading: true, error: null, isExpanded: false })
  const expireSession = useAuth()?.expireSession

  useEffect(() => {
    const controller = new AbortController()
    setState({ courses: [], isLoading: true, error: null, isExpanded: false })

    async function fetchCourses() {
      try {
        const result = await loadDiscussionPages({ apiUrl, signal: controller.signal })
        if (!controller.signal.aborted) {
          setState({ ...result, isLoading: false, isExpanded: false })
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          if (error.status === 401 && expireSession) {
            expireSession()
            return
          }
          setState({ courses: [], isLoading: false, error: DISCUSSION_PAGES_LOAD_ERROR, isExpanded: false })
        }
      }
    }

    void fetchCourses()
    return () => controller.abort()
  }, [apiUrl, expireSession])

  return <DiscussionPagesSection {...state} onExpand={() => setState((previous) => ({ ...previous, isExpanded: true }))} />
}

export default DiscussionPages
