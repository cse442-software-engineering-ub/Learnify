// item: { id, type: 'task' | 'event', title, date?, course?, timeLabel? }
function UpcomingCard({ item }) {
  const { title, type = 'event', date, course, timeLabel } = item
  // Parse date-only values locally so their badge does not shift to the previous day.
  const parsedDate = date ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T00:00:00` : date) : null
  const hasDate = parsedDate && !Number.isNaN(parsedDate.getTime())
  const details = [type === 'task' ? 'Task' : 'Event', course, timeLabel].filter(Boolean).join(' · ')
  const badgeClass = 'flex h-[46px] w-[42px] flex-col items-center justify-center rounded-[5px] bg-[#eeeaff]'

  return (
    <article className="grid grid-cols-[42px_1fr] items-center gap-[9px]">
      {hasDate ? (
        <time
          className={badgeClass}
          dateTime={date}
          aria-label={parsedDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
        >
          <span className="text-[8px] font-bold text-[#6b4cd0]">{parsedDate.toLocaleDateString('en-US', { month: 'short' }).toUpperCase()}</span>
          <strong className="text-[15px] text-[#6b4cd0]">{parsedDate.getDate()}</strong>
        </time>
      ) : (
        <div className={badgeClass}>
          <span className="text-[8px] text-[#6b4cd0]">No date</span>
        </div>
      )}

      <div className="min-w-0">
        <h3 className="m-0 mb-[3px] text-[10px] wrap-break-word">{title}</h3>
        <p className="m-0 text-[8px] text-[#666] wrap-break-word">{details}</p>
      </div>
    </article>
  )
}

export default UpcomingCard
