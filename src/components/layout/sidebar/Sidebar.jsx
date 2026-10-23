import { Link, parsePath, useLocation } from 'react-router-dom'
import './Sidebar.css'

const homeIcon = `${import.meta.env.BASE_URL}assets/IconHome.svg`
const notesIcon = `${import.meta.env.BASE_URL}assets/Image (Notes).svg`
const quizzesIcon = `${import.meta.env.BASE_URL}assets/Quizzes.svg`
const discussionIcon = `${import.meta.env.BASE_URL}assets/Image (Discussion).svg`
const calendarIcon = `${import.meta.env.BASE_URL}assets/Calendar.svg`
const folderIcon = `${import.meta.env.BASE_URL}assets/Folder.svg`
const settingsIcon = `${import.meta.env.BASE_URL}assets/Settings.svg`
const studyGroupIcon = `${import.meta.env.BASE_URL}assets/Image (Study Group).svg`

export const sidebarItems = [
  { id: 'home', label: 'Home', href: '/home', icon: homeIcon, mobileOrder: 0 },
  { id: 'notes', label: 'Notes', href: '/notes', icon: notesIcon, mobileOrder: 1 },
  { id: 'quizzes', label: 'Quizzes', href: '/quizzes', icon: quizzesIcon, mobileOrder: 2 },
  { id: 'discussion', label: 'Discussion', href: '/discussion', icon: discussionIcon, mobileOrder: 6 },
  { id: 'schedule', label: 'Schedule', href: '/schedule', icon: calendarIcon, mobileOrder: 3 },
  { id: 'flashcards', label: 'Flashcards', href: '/flashcards', icon: folderIcon, mobileOrder: 4 },
  { id: 'study-group', label: 'Study Group', href: '/study-group-list', icon: studyGroupIcon, mobileOrder: 5 },
  { id: 'settings', label: 'Settings', href: '/settings', icon: settingsIcon, mobileOrder: 7 },
]

// Wrap each page's Sidebar and content to reserve space for both responsive layouts.
export function SidebarLayout({ children, className = '' }) {
  return (
    <div className={`
      block w-full min-h-[calc(100svh-var(--header-height,60px))]
      pb-[calc(var(--bottom-nav-height,68px)+env(safe-area-inset-bottom,0px))]
      min-[701px]:grid min-[701px]:grid-cols-[var(--sidebar-width,144px)_minmax(0,1fr)]
      min-[701px]:min-h-[calc(100svh-var(--header-height,78px))] min-[701px]:pb-0
      ${className}
    `}>
      {children}
    </div>
  )
}

const normalizePath = (path) => path.replace(/\/+$/, '') || '/'

// React Router selects the active item, including when using hash routes.
// Customize destinations with items or supply onNavigate for custom behavior.
function Sidebar({ items = sidebarItems, onNavigate }) {
  const { pathname } = useLocation()
  const currentPath = normalizePath(pathname)
  const navigationPath = /^\/discussion_(pages|posts)(\/|$)/.test(currentPath)
    ? '/discussion'
    : /^\/(create-quiz|take-quiz|quiz-history)(\/|$)/.test(currentPath)
      ? '/quizzes'
      : currentPath
  const matchingItem = items
    .filter((item) => {
      const path = normalizePath(parsePath(item.href).pathname ?? '/')
      return navigationPath === path || (path !== '/' && navigationPath.startsWith(`${path}/`))
    })
    .sort((a, b) => b.href.length - a.href.length)[0]
  const currentPage = matchingItem?.id
  return (
    <nav
      aria-label="Study navigation"
      className="
        fixed inset-x-0 bottom-0 z-20 box-border flex items-stretch gap-[2px]
        min-h-[calc(var(--bottom-nav-height,68px)+env(safe-area-inset-bottom,0px))]
        border-t border-[#ddd] bg-white pt-[5px] text-[#111] font-[Arial,Helvetica,sans-serif]
        pr-[max(6px,env(safe-area-inset-right,0px))]
        pb-[calc(5px+env(safe-area-inset-bottom,0px))]
        pl-[max(6px,env(safe-area-inset-left,0px))]
        min-[701px]:static min-[701px]:min-h-0 min-[701px]:flex min-[701px]:flex-col
        min-[701px]:gap-2 min-[701px]:border-t-0 min-[701px]:border-r
        min-[701px]:p-[10px]
      "
    >
      {items.map((item, index) => (
        <Link
          key={item.id}
          className="
            group order-(--mobile-order) box-border flex min-h-[44px] min-w-0 flex-1
            cursor-pointer flex-col items-center justify-center gap-[3px]
            rounded-lg bg-white px-[2px] py-[3px] text-center text-inherit no-underline
            transition-colors duration-150 hover:bg-[#ede9fe] hover:text-[#6948c9] aria-[current=page]:bg-[#ede9fe] aria-[current=page]:text-[#6948c9]
            focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#6948c9]
            min-[701px]:order-none min-[701px]:min-h-[56px] min-[701px]:min-w-0 min-[701px]:w-full min-[701px]:flex-none min-[701px]:gap-1 min-[701px]:px-2 min-[701px]:py-[6px]
            min-[701px]:rounded-[5px] min-[701px]:border min-[701px]:border-[#999]
            min-[701px]:hover:border-[#c4b5fd] min-[701px]:aria-[current=page]:border-[#c4b5fd]
          "
          to={item.href}
          aria-current={currentPage === item.id ? 'page' : undefined}
          style={{ '--mobile-order': item.mobileOrder ?? index }}
          onClick={(event) => {
            if (onNavigate && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
              event.preventDefault()
              onNavigate(item.id, item.href)
            }
          }}
        >
          <img
            className="
              sidebar-icon block size-[20px] shrink-0 object-contain mix-blend-multiply
            "
            src={item.icon}
            alt=""
            aria-hidden="true"
          />
          <span className="flex min-h-[2.4em] max-w-full items-start justify-center text-nav leading-[1.2] tracking-normal wrap-anywhere min-[701px]:min-h-0 min-[701px]:text-label min-[701px]:leading-[1.3] min-[701px]:wrap-normal">
            {item.label}
          </span>
        </Link>
      ))}
    </nav>
  )
}

export default Sidebar
