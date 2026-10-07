import { useSyncExternalStore } from 'react'
import homeIcon from '../../../assets/IconHome.svg'
import notesIcon from '../../../assets/Image (Notes).svg'
import quizzesIcon from '../../../assets/Quizzes.svg'
import discussionIcon from '../../../assets/Image (Discussion).svg'
import calendarIcon from '../../../assets/Calendar.svg'
import folderIcon from '../../../assets/Folder.svg'
import settingsIcon from '../../../assets/Settings.svg'
import studyGroupIcon from '../../../assets/Image (Study Group).svg'
import './Sidebar.css'

export const sidebarItems = [
  { id: 'home', label: 'Home', href: '/', icon: homeIcon, mobileOrder: 0 },
  { id: 'notes', label: 'Notes', href: '/notes', icon: notesIcon, mobileOrder: 1 },
  { id: 'quizzes', label: 'Quizzes', href: '/quizzes', icon: quizzesIcon, mobileOrder: 2 },
  { id: 'discussion', label: 'Discussion', href: '/discussion', icon: discussionIcon, mobileOrder: 6 },
  { id: 'schedule', label: 'Schedule', href: '/schedule', icon: calendarIcon, mobileOrder: 3 },
  { id: 'flashcards', label: 'Flashcards', href: '/flashcards', icon: folderIcon, mobileOrder: 4 },
  { id: 'study-group', label: 'Study Group', href: '/study-group', icon: studyGroupIcon, mobileOrder: 5 },
  { id: 'settings', label: 'Settings', href: '/settings', icon: settingsIcon, mobileOrder: 7 },
]

// Wrap each page's Sidebar and content to reserve space for both responsive layouts.
export function SidebarLayout({ children, className = '' }) {
  return (
    <div className={`
      block w-full min-h-[calc(100svh-var(--header-height,60px))]
      pb-[calc(var(--bottom-nav-height,64px)+env(safe-area-inset-bottom,0px))]
      min-[701px]:grid min-[701px]:grid-cols-[var(--sidebar-width,120px)_minmax(0,1fr)]
      min-[701px]:min-h-[calc(100svh-var(--header-height,78px))] min-[701px]:pb-0
      ${className}
    `}>
      {children}
    </div>
  )
}

function subscribeToLocation(onChange) {
  window.addEventListener('popstate', onChange)
  return () => window.removeEventListener('popstate', onChange)
}

const getPathname = () => window.location.pathname
const normalizePath = (path) => path.replace(/\/+$/, '') || '/'

// The URL selects the active item by default; routers can supply activePage explicitly.
// Customize destinations with items; use onNavigate to integrate client-side routing.
function Sidebar({ activePage, items = sidebarItems, onNavigate }) {
  const pathname = useSyncExternalStore(subscribeToLocation, getPathname, () => '/')
  const currentPath = normalizePath(pathname)
  const matchingItem = items
    .filter((item) => {
      const path = normalizePath(new URL(item.href, window.location.href).pathname)
      return currentPath === path || (path !== '/' && currentPath.startsWith(`${path}/`))
    })
    .sort((a, b) => b.href.length - a.href.length)[0]
  const currentPage = activePage ?? matchingItem?.id
  return (
    <nav
      aria-label="Study navigation"
      className="
        fixed inset-x-0 bottom-0 z-20 box-border flex items-stretch gap-[2px]
        min-h-[calc(var(--bottom-nav-height,64px)+env(safe-area-inset-bottom,0px))]
        border-t border-[#ddd] bg-white pt-[5px] text-[#111] font-[Arial,Helvetica,sans-serif]
        pr-[max(6px,env(safe-area-inset-right,0px))]
        pb-[calc(5px+env(safe-area-inset-bottom,0px))]
        pl-[max(6px,env(safe-area-inset-left,0px))]
        min-[701px]:static min-[701px]:min-h-0 min-[701px]:flex-col
        min-[701px]:gap-[7px] min-[701px]:border-t-0 min-[701px]:border-r
        min-[701px]:px-[10px] min-[701px]:py-[14px]
      "
    >
      {items.map((item, index) => (
        <a
          key={item.id}
          className="
            group order-(--mobile-order) box-border flex min-h-[44px] min-w-0 flex-1
            cursor-pointer flex-col items-center justify-center gap-[3px]
            rounded-lg bg-white px-[2px] py-[5px] text-center text-inherit no-underline
            transition-colors duration-150 hover:bg-[#ede9fe] hover:text-[#6948c9] aria-[current=page]:bg-[#ede9fe] aria-[current=page]:text-[#6948c9]
            focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#6948c9]
            min-[701px]:order-none min-[701px]:min-h-[52px] min-[701px]:w-full min-[701px]:flex-none
            min-[701px]:rounded-[5px] min-[701px]:border min-[701px]:border-[#999]
            min-[701px]:hover:border-[#c4b5fd] min-[701px]:aria-[current=page]:border-[#c4b5fd]
          "
          href={item.href}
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
          <span className="max-w-full text-[8px] leading-[1.2] tracking-normal min-[701px]:text-[9px]">
            {item.label}
          </span>
        </a>
      ))}
    </nav>
  )
}

export default Sidebar
