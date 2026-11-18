import UpcomingCard from './UpcomingCard'

// Fetch and normalize endpoint data in the caller, then pass the ordered items here.
function Upcoming({
  items = [],
  isLoading = false,
  error = null,
  emptyMessage = 'No upcoming tasks or events yet.',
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
    </section>
  )
}

export default Upcoming
