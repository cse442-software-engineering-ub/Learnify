import UserText from '../../../components/UserText'
// item: { id, type: 'task' | 'event', title, date?, course?, timeLabel? }
function UpcomingCard({ item }) {
  const { title, type = 'event', date, course, timeLabel } = item
  // Parse date-only values locally so their badge does not shift to the previous day.
  const parsedDate = date ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T00:00:00` : date) : null
  const hasDate = parsedDate && !Number.isNaN(parsedDate.getTime())
  const details = [type === 'task' ? 'Task' : 'Event', course, timeLabel].filter(Boolean).join(' · ')
  const badgeClass = 'flex min-h-[48px] w-[48px] flex-col items-center justify-center gap-1 rounded-[5px] bg-[#eeeaff] px-1 py-1 text-center min-[701px]:min-h-[52px] min-[701px]:w-[52px]'

  return (
    <article className="grid grid-cols-[48px_minmax(0,1fr)] items-start gap-2 min-[701px]:grid-cols-[52px_minmax(0,1fr)] min-[701px]:gap-content">
      {hasDate ? (
        <time
          className={badgeClass}
          dateTime={date}
          aria-label={parsedDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
        >
          <span className="text-secondary font-bold text-[#6b4cd0]">{parsedDate.toLocaleDateString('en-US', { month: 'short' }).toUpperCase()}</span>
          <strong className="text-secondary text-[#6b4cd0]">{parsedDate.getDate()}</strong>
        </time>
      ) : (
        <div className={badgeClass}>
          <span className="text-secondary text-[#6b4cd0]">No date</span>
        </div>
      )}

      <div className="min-w-0">
        <h3 className="m-0 mb-1 text-body font-semibold wrap-anywhere min-[701px]:mb-content"><UserText>{title}</UserText></h3>
        <p className="m-0 text-secondary text-[#666] wrap-anywhere"><UserText>{details}</UserText></p>
      </div>
    </article>
  )
}

export default UpcomingCard
