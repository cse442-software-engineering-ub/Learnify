import { Link } from 'react-router-dom'

export const quickActionItems = [
  { id: 'new-note', label: '+ New note', href: '/notes' },
  { id: 'create-quiz', label: 'Create quiz', href: '/create-quiz' },
  { id: 'add-event-task', label: 'Add event / task', href: '/schedule' },
]

// Supply each action's href when its page is ready, or onNavigate for custom behavior.
function QuickActions({ items = quickActionItems, onNavigate }) {
  return (
    <section className="mt-[12px] min-h-[74px] rounded-[10px] bg-[#d8cff5] p-[12px] text-[#111] min-[701px]:mt-[20px] min-[701px]:flex min-[701px]:items-center min-[701px]:justify-between min-[701px]:gap-[20px] min-[701px]:px-[18px] min-[701px]:py-[15px]">
      <div>
        <h2 className="m-0 mb-[3px] text-[10px] text-inherit min-[701px]:text-[13px]">Ready to learn something new?</h2>
        <p className="m-0 hidden text-[10px] text-[#666] min-[701px]:block">Capture an idea or plan your next session.</p>
      </div>

      <nav className="mt-[10px] grid grid-cols-2 gap-[8px] min-[701px]:mt-0 min-[701px]:flex min-[701px]:items-center min-[701px]:gap-[10px]" aria-label="Quick actions">
        {items.map((item) => (
          <Link
            key={item.id}
            className="box-border flex h-[30px] w-full items-center justify-center rounded-[9px] border-0 bg-white px-[7px] font-[Arial,Helvetica,sans-serif] text-[8px] tracking-normal text-[#6047c3] no-underline transition-colors duration-150 last:col-span-2 hover:bg-[#ede9fe] hover:text-[#6948c9] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#684dc9] min-[701px]:w-auto min-[701px]:px-[15px] min-[701px]:text-[10px]"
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
    </section>
  )
}

export default QuickActions
