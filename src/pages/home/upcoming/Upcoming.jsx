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
  const messageClass = 'm-0 mt-[10px] text-[9px] leading-[1.5] text-[#777] min-[701px]:mt-[12px]'

  return (
    <section aria-label="Upcoming" className="rounded-[8px] bg-white p-0 min-[701px]:bg-[#f7f5ff] min-[701px]:p-[13px]">
      <h2 className="m-0 text-[13px] text-inherit min-[701px]:text-[16px]">Upcoming</h2>

      {isLoading ? (
        <p className={messageClass} role="status">Loading upcoming tasks and events…</p>
      ) : error ? (
        <p className={messageClass} role="alert">{error}</p>
      ) : items.length === 0 ? (
        <p className={messageClass}>{emptyMessage}</p>
      ) : (
        <ul className="m-0 mt-[10px] flex list-none flex-col gap-[10px] p-0 min-[701px]:mt-[12px] min-[701px]:gap-[12px]">
          {items.map((item) => (
            <li key={`${item.type ?? 'event'}-${item.id}`}>
              <UpcomingCard item={item} />
            </li>
          ))}
        </ul>
      )}

      <Link
        className="mt-[12px] flex h-[27px] w-full items-center justify-center rounded-[5px] border border-[#ddd8fa] bg-white text-[8px] text-[#6245c4] no-underline hover:bg-[#ede9fe] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#684dc9]"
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
