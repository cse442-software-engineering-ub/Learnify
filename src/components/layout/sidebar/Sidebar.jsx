import { useLayoutEffect, useRef, useState } from 'react'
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

// Account for the SVGs' different internal padding inside a shared 20px frame.
export const sidebarItems = [
  { id: 'home', label: 'Home', href: '/home', icon: homeIcon, iconSize: 22, mobileOrder: 0 },
  { id: 'notes', label: 'Notes', href: '/notes', icon: notesIcon, mobileOrder: 1 },
  { id: 'quizzes', label: 'Quizzes', href: '/quizzes', icon: quizzesIcon, iconSize: 22, mobileOrder: 2 },
  { id: 'discussion', label: 'Discussion', href: '/discussion', icon: discussionIcon, iconSize: 22, mobileOrder: 6 },
  { id: 'schedule', label: 'Schedule', href: '/schedule', icon: calendarIcon, mobileOrder: 3 },
  { id: 'flashcards', label: 'Flashcards', href: '/flashcards', icon: folderIcon, mobileOrder: 4 },
  { id: 'study-group', label: 'Study Group', href: '/study-group-list', icon: studyGroupIcon, iconSize: 24, mobileOrder: 5 },
  { id: 'settings', label: 'Settings', href: '/settings', icon: settingsIcon, iconSize: 18, mobileOrder: 7 },
]

// Wrap each page's Sidebar and content to reserve space for both responsive layouts.
export function SidebarLayout({ children, className = '' }) {
  return (
    <div className={`
      block w-full min-h-[calc(100svh-var(--header-height,3.75rem))]
      pb-[var(--bottom-nav-height,9rem)]
      min-[701px]:grid min-[701px]:grid-cols-[var(--sidebar-width,9rem)_minmax(0,1fr)]
      min-[701px]:min-h-[calc(100svh-var(--header-height,4.875rem))] min-[701px]:pb-0
      ${className}
    `}>
      {children}
    </div>
  )
}

const normalizePath = (path) => path.replace(/\/+$/, '') || '/'

const compactNavigationLabels = new Map([
  ['Quizzes', ['Quiz']],
  ['Schedule', ['Plan']],
  ['Flashcards', ['Cards']],
  ['Discussion', ['Discuss', 'Forum']],
  ['Settings', ['Prefs']],
])

const mobileCaption = (label) => label === 'Study Group' ? 'Study\nGroup' : label

// React Router selects the active item, including when using hash routes.
// Customize destinations with items or supply onNavigate for custom behavior.
function Sidebar({ items = sidebarItems, onNavigate }) {
  const navigationRef = useRef(null)
  const [captions, setCaptions] = useState(() => new Map())
  const { pathname } = useLocation()

  useLayoutEffect(() => {
    const navigation = navigationRef.current
    const layout = navigation?.parentElement
    if (!navigation || !layout) return undefined
    const context = document.createElement('canvas').getContext('2d')
    const pixels = (value) => parseFloat(value) || 0

    const updateNavigationSpace = () => {
      const style = getComputedStyle(navigation)
      if (context && style.flexDirection === 'row') {
        const links = [...navigation.querySelectorAll('a')]
        const nextCaptions = new Map()

        // Keep equal-size tabs and choose the fullest label that fits each one.
        for (const link of links) {
          const caption = link.querySelector('[data-nav-label]')
          const captionStyle = getComputedStyle(caption)
          const label = link.getAttribute('aria-label') || ''
          context.font = captionStyle.font
          const choices = [mobileCaption(label), ...(compactNavigationLabels.get(label) ?? [])]
          const fits = (choice) => choice.split('\n').every((line) => (
            context.measureText(line).width
              + Math.max(0, line.length - 1) * pixels(captionStyle.letterSpacing)
              <= caption.getBoundingClientRect().width
          ))
          nextCaptions.set(label, choices.find(fits) ?? choices.at(-1))
        }
        setCaptions((current) => current.size === nextCaptions.size
          && [...nextCaptions].every(([label, caption]) => current.get(label) === caption)
          ? current : nextCaptions)
      } else {
        setCaptions((current) => current.size ? new Map() : current)
      }

      // Reserve the fixed bar's actual height, including safe-area padding.
      layout.style.setProperty('--bottom-nav-height', `${navigation.getBoundingClientRect().height}px`)
    }
    updateNavigationSpace()
    const observer = new ResizeObserver(updateNavigationSpace)
    observer.observe(navigation)
    return () => {
      observer.disconnect()
      layout.style.removeProperty('--bottom-nav-height')
    }
  }, [items])

  const currentPath = normalizePath(pathname)
  const navigationPath = /^\/discussion_(pages|posts)(\/|$)/.test(currentPath)
    ? '/discussion'
    : /^\/(study-groups|study_group_posts)(\/|$)/.test(currentPath)
      ? '/study-group-list'
      : /^\/(create-quiz|edit-quiz|take-quiz|quiz-history)(\/|$)/.test(currentPath)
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
      ref={navigationRef}
      aria-label="Study navigation"
      className="
        fixed inset-x-0 bottom-0 z-20 box-border flex flex-nowrap items-stretch justify-center gap-[4px]
        max-h-[50svh] overflow-y-auto overscroll-contain
        border-t border-[#ddd] bg-white pt-[5px] text-nav text-[#111] font-[Arial,Helvetica,sans-serif]
        pr-[max(2px,env(safe-area-inset-right,0px))]
        pb-[calc(5px+env(safe-area-inset-bottom,0px))]
        pl-[max(2px,env(safe-area-inset-left,0px))]
        min-[701px]:static min-[701px]:max-h-none min-[701px]:min-h-0 min-[701px]:overflow-visible min-[701px]:flex min-[701px]:flex-col min-[701px]:justify-start min-[701px]:text-label
        min-[701px]:gap-2 min-[701px]:border-t-0 min-[701px]:border-r
        min-[701px]:p-[10px]
      "
    >
      {items.map((item, index) => (
        <Link
          key={item.id}
          className="
            group order-(--mobile-order) box-border flex min-h-[3.5rem] min-w-0 max-w-full flex-1
            cursor-pointer flex-col items-center justify-center gap-[3px]
            rounded-lg bg-white px-px py-[3px] text-center text-inherit no-underline
            transition-colors duration-150 hover:bg-[#ede9fe] hover:text-[#6948c9] aria-[current=page]:bg-[#ede9fe] aria-[current=page]:text-[#6948c9]
            focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#6948c9]
            min-[701px]:order-none min-[701px]:min-h-[56px] min-[701px]:min-w-0 min-[701px]:w-full min-[701px]:flex-none min-[701px]:gap-1 min-[701px]:px-2 min-[701px]:py-[6px]
            min-[701px]:rounded-[5px] min-[701px]:border min-[701px]:border-[#999]
            min-[701px]:hover:border-[#c4b5fd] min-[701px]:aria-[current=page]:border-[#c4b5fd]
          "
          to={item.href}
          aria-label={item.label}
          title={item.label}
          aria-current={currentPage === item.id ? 'page' : undefined}
          style={{ '--mobile-order': item.mobileOrder ?? index }}
          onClick={(event) => {
            if (onNavigate && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
              event.preventDefault()
              onNavigate(item.id, item.href)
            }
          }}
        >
          <span data-nav-icon aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center">
            <img
              className="sidebar-icon block max-w-none shrink-0 object-contain mix-blend-multiply"
              style={{ width: item.iconSize ?? 20, height: item.iconSize ?? 20 }}
              src={item.icon}
              alt=""
            />
          </span>
          <span data-nav-label className={`flex min-h-[2.4em] min-w-0 w-full shrink-0 items-start justify-center text-center text-nav leading-[1.2] tracking-normal ${item.label === 'Study Group' ? 'whitespace-pre-line' : 'whitespace-nowrap'} min-[701px]:min-h-0 min-[701px]:text-label min-[701px]:leading-[1.3] min-[701px]:whitespace-nowrap`}>
            {captions.get(item.label) ?? mobileCaption(item.label)}
          </span>
        </Link>
      ))}
    </nav>
  )
}

export default Sidebar
