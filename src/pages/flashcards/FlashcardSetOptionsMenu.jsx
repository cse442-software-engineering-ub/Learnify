import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

const menuItemClass =
  'block w-full cursor-pointer px-4 py-2 text-left font-semibold text-[#111] hover:bg-[#eeeaff] focus:bg-[#eeeaff] focus:outline-none'

function DotsIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="5" cy="12" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="19" cy="12" r="2" />
    </svg>
  )
}

export default function FlashcardSetOptionsMenu({ set, onShare }) {
  const navigate = useNavigate()
  const menuId = useId()
  const containerRef = useRef(null)
  const buttonRef = useRef(null)
  const itemRefs = useRef([])
  const [isOpen, setIsOpen] = useState(false)
  const [focusIndex, setFocusIndex] = useState(0)

  const items = [
    { label: 'Edit', onSelect: () => navigate(`/flashcards/${encodeURIComponent(set.set_id)}/edit`) },
    { label: 'Share', onSelect: () => onShare(set) },
  ]

  useEffect(() => {
    if (isOpen) itemRefs.current[focusIndex]?.focus()
  }, [isOpen, focusIndex])

  useEffect(() => {
    if (!isOpen) return undefined

    function handlePointerDown(event) {
      if (!containerRef.current?.contains(event.target)) setIsOpen(false)
    }

    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [isOpen])

  function openMenu(index = 0) {
    setFocusIndex(index)
    setIsOpen(true)
  }

  function closeMenu({ restoreFocus = true } = {}) {
    setIsOpen(false)
    if (restoreFocus) buttonRef.current?.focus()
  }

  function handleButtonKeyDown(event) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      openMenu(0)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      openMenu(items.length - 1)
    }
  }

  function handleMenuKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault()
      closeMenu()
    } else if (event.key === 'Tab') {
      closeMenu({ restoreFocus: false })
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      setFocusIndex((index) => (index + 1) % items.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setFocusIndex((index) => (index - 1 + items.length) % items.length)
    } else if (event.key === 'Home') {
      event.preventDefault()
      setFocusIndex(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      setFocusIndex(items.length - 1)
    }
  }

  function handleSelect(item) {
    // Return focus to the trigger first so the share dialog restores focus there on close.
    closeMenu()
    item.onSelect()
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-label={`Options for ${set.title}`}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        onClick={() => (isOpen ? closeMenu() : openMenu(0))}
        onKeyDown={handleButtonKeyDown}
        className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-md border border-[#ddd8fa] px-4 py-2 font-semibold text-[#6246c5] hover:bg-[#eeeaff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246c5]"
      >
        <DotsIcon />
        Options
      </button>

      {isOpen && (
        <ul
          id={menuId}
          role="menu"
          aria-label={`Options for ${set.title}`}
          onKeyDown={handleMenuKeyDown}
          className="absolute right-0 z-20 mt-2 min-w-[160px] overflow-hidden rounded-md border border-[#ddd8fa] bg-white py-1 shadow-lg"
        >
          {items.map((item, index) => (
            <li key={item.label} role="none">
              <button
                ref={(element) => { itemRefs.current[index] = element }}
                type="button"
                role="menuitem"
                tabIndex={index === focusIndex ? 0 : -1}
                onClick={() => handleSelect(item)}
                className={menuItemClass}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
