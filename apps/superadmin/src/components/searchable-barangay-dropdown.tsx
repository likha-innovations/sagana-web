import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Search, X } from 'lucide-react'
import { sanitizeNoEmoji } from '@/lib/input-validation'
import type { BarangayOption } from '@/types/admin'

interface SearchableBarangayDropdownProps {
  id?: string
  value: string
  onChange: (barangayId: string) => void
  barangays: BarangayOption[]
  isLoading?: boolean
  placeholder?: string
  ariaLabel?: string
  portalContainer?: HTMLElement | null
}

export function SearchableBarangayDropdown({
  id = 'searchable-barangay-select',
  value,
  onChange,
  barangays,
  isLoading = false,
  placeholder = 'Select barangay',
  ariaLabel = 'Select barangay',
  portalContainer,
}: SearchableBarangayDropdownProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [menuPos, setMenuPos] = useState<{ top: number; left: number; width: number } | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popupRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  const selected = useMemo(
    () => barangays.find((b) => b.id === value) ?? null,
    [barangays, value]
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return barangays
    return barangays.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.id.toLowerCase().includes(q)
    )
  }, [barangays, query])

  const computePos = () => {
    if (!triggerRef.current) return null
    const rect = triggerRef.current.getBoundingClientRect()
    if (portalContainer) {
      const hostRect = portalContainer.getBoundingClientRect()
      return {
        top: rect.bottom - hostRect.top + 6,
        left: rect.left - hostRect.left,
        width: rect.width,
      }
    }
    return {
      top: rect.bottom + 6,
      left: rect.left,
      width: rect.width,
    }
  }

  useEffect(() => {
    if (!isOpen) return

    const timer = setTimeout(() => searchRef.current?.focus(), 20)

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node
      if (
        triggerRef.current?.contains(target) ||
        popupRef.current?.contains(target)
      ) {
        return
      }
      setIsOpen(false)
    }

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation()
        setIsOpen(false)
        triggerRef.current?.focus()
      }
    }

    const handleReposition = () => {
      if (!triggerRef.current) return
      const rect = triggerRef.current.getBoundingClientRect()
      if (portalContainer) {
        const hostRect = portalContainer.getBoundingClientRect()
        setMenuPos({
          top: rect.bottom - hostRect.top + 6,
          left: rect.left - hostRect.left,
          width: rect.width,
        })
        return
      }
      setMenuPos({
        top: rect.bottom + 6,
        left: rect.left,
        width: rect.width,
      })
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape, true)
    window.addEventListener('scroll', handleReposition, true)
    window.addEventListener('resize', handleReposition)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape, true)
      window.removeEventListener('scroll', handleReposition, true)
      window.removeEventListener('resize', handleReposition)
    }
  }, [isOpen, portalContainer])

  const handleToggle = () => {
    if (isOpen) {
      setIsOpen(false)
      return
    }
    setQuery('')
    setMenuPos(computePos())
    setIsOpen(true)
  }

  return (
    <div className="relative w-full">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel}
        onClick={handleToggle}
        className={`w-full h-11 sm:h-12 px-4 flex items-center justify-between gap-2 rounded-[14px] sm:rounded-[18px] border text-xs outline-none transition-all cursor-pointer select-none ${
          isOpen
            ? 'border-primary ring-1 ring-primary/25 bg-[#FAF9F0]'
            : 'border-border bg-transparent hover:bg-[#FAF9F5] hover:border-[#CAC9C2]'
        } ${selected ? 'text-foreground' : 'text-text-secondary'}`}
      >
        <span className="truncate text-left">
          {isLoading ? 'Loading barangays...' : selected ? selected.name : placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-text-email transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-primary' : ''
          }`}
        />
      </button>

      {isOpen &&
        menuPos &&
        createPortal(
          <div
            ref={popupRef}
            role="listbox"
            style={
              {
                position: portalContainer ? 'absolute' : 'fixed',
                ...menuPos,
              } as CSSProperties
            }
            className="z-80 rounded-2xl border border-border bg-[#FDFCF7] p-2 shadow-[0_12px_32px_rgba(65,65,65,0.14)] animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="relative mb-2">
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(sanitizeNoEmoji(e.target.value))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    if (filtered.length > 0) {
                      onChange(filtered[0].id)
                      setIsOpen(false)
                      triggerRef.current?.focus()
                    }
                  }
                }}
                placeholder="Search barangay..."
                aria-label="Search barangay"
                className="h-9 w-full rounded-xl border border-border bg-white pl-3 pr-8 text-xs text-foreground placeholder:text-text-secondary outline-none focus:border-primary"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear barangay search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-text-email hover:text-foreground cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <Search className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-text-email" />
              )}
            </div>

            <div className="max-h-56 overflow-y-auto space-y-0.5">
              {filtered.length === 0 ? (
                <p className="px-3 py-4 text-center text-xs text-text-email">
                  No matching barangays found
                </p>
              ) : (
                filtered.map((barangay) => {
                  const isSelected = barangay.id === value
                  return (
                    <button
                      key={barangay.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onChange(barangay.id)
                        setIsOpen(false)
                        triggerRef.current?.focus()
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-brand-100/60 font-bold text-foreground'
                          : 'font-normal text-foreground hover:bg-[#FAF9F4]'
                      }`}
                    >
                      <span className="truncate">{barangay.name}</span>
                      {isSelected && <Check className="h-4 w-4 shrink-0 text-primary" />}
                    </button>
                  )
                })
              )}
            </div>
          </div>,
          portalContainer ?? document.body
        )}
    </div>
  )
}
