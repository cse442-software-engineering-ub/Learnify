import { Link } from 'react-router-dom'

export const quickActionItems = [
  { id: 'new-note', label: '+ New note', href: '/notes' },
  { id: 'create-quiz', label: 'Create quiz', href: '/create-quiz' },
  { id: 'add-event-task', label: 'Add event / task', href: '/schedule' },
]

// Supply each action's href when its page is ready, or onNavigate for custom behavior.
function QuickActions({ items = quickActionItems, onNavigate }) {
  return (
    <section className="@container mt-3 rounded-[10px] bg-[#d8cff5] p-3 text-[#111] min-[701px]:mt-4 min-[701px]:px-card min-[701px]:py-4">
      <div className="flex flex-col gap-2 @min-[680px]:flex-row @min-[680px]:items-center @min-[680px]:justify-between @min-[680px]:gap-content">
        <div className="min-w-0 @min-[680px]:flex-1">
          <h2 className="m-0 mb-1 text-section leading-[1.25] text-inherit">Ready to learn something new?</h2>
          <p className="m-0 hidden text-body leading-[1.35] text-[#666] min-[701px]:block">Capture an idea or plan your next session.</p>
        </div>

        <nav className="grid grid-cols-2 gap-2 @min-[480px]:grid-cols-3 @min-[680px]:flex @min-[680px]:max-w-[55%] @min-[680px]:flex-wrap @min-[680px]:items-center @min-[680px]:justify-end @min-[680px]:gap-content" aria-label="Quick actions">
          {items.map((item) => (
            <Link
              key={item.id}
              className="box-border flex min-h-[36px] min-w-0 w-full items-center justify-center rounded-[10px] border-0 bg-white px-control-x py-1.5 font-[Arial,Helvetica,sans-serif] text-label text-center tracking-normal text-[#6047c3] no-underline transition-colors duration-150 last:col-span-2 hover:bg-[#ede9fe] hover:text-[#6948c9] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#684dc9] min-[701px]:min-h-[40px] min-[701px]:py-control-y @min-[480px]:last:col-span-1 @min-[680px]:w-auto @min-[680px]:px-4"
              to={item.href}
              onClick={(event) => {
                if (onNavigate && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                  event.preventDefault()
                  onNavigate(item.id, item.href)
                }
              }}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </section>
  )
}

export default QuickActions
