import { Link } from 'react-router-dom'
import UpcomingCard from './UpcomingCard'

// Fetch and normalize endpoint data in the caller, then pass the ordered items here.
function Upcoming({
  items = [],
  isLoading = false,
  error = null,
  emptyMessage = 'No upcoming tasks or events yet.',
  scheduleHref = '/schedule',
  onNavigate,
}) {
  const messageClass = 'm-0 mt-2 text-secondary leading-[1.5] text-[#777] min-[701px]:mt-content'

  return (
    <section aria-label="Upcoming" className="rounded-[8px] bg-white p-0 min-[701px]:bg-[#f7f5ff] min-[701px]:p-card">
      <h2 className="m-0 text-section text-inherit">Upcoming</h2>

      {isLoading ? (
        <p className={messageClass} role="status">Loading upcoming tasks and events…</p>
      ) : error ? (
        <p className={messageClass} role="alert">{error}</p>
      ) : items.length === 0 ? (
        <p className={messageClass}>{emptyMessage}</p>
      ) : (
        <ul className="m-0 mt-2 flex list-none flex-col gap-2 p-0 min-[701px]:mt-content min-[701px]:gap-content">
          {items.map((item) => (
            <li key={`${item.type ?? 'event'}-${item.id}`}>
              <UpcomingCard item={item} />
            </li>
          ))}
        </ul>
      )}

      <Link
        className="mt-2 flex min-h-[36px] w-full items-center justify-center rounded-[5px] border border-[#ddd8fa] bg-white px-control-x py-1.5 text-label text-center text-[#6245c4] no-underline hover:bg-[#ede9fe] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#684dc9] min-[701px]:mt-content min-[701px]:min-h-[40px] min-[701px]:py-control-y"
        to={scheduleHref}
        onClick={(event) => {
          if (onNavigate && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
            event.preventDefault()
            onNavigate('schedule', scheduleHref)
          }
        }}
      >
        View schedule →
      </Link>
    </section>
  )
}

export default Upcoming
