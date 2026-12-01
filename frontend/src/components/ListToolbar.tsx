import { Search, X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'

import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'

export function ListToolbar({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3">{children}</div>
}

interface SearchInputProps {
  value: string
  onChange: (value: string) => void
  placeholder: string
  label: string
  /** Width classes; the default suits a toolbar's main search. */
  className?: string
}

const SEARCH_DELAY_MS = 300

/** Searches as you type, after a short pause, so each keystroke is not a request. */
export function SearchInput({ value, onChange, placeholder, label, className = 'w-full sm:w-72' }: SearchInputProps) {
  const [draft, setDraft] = useState(value)

  useEffect(() => {
    setDraft(value)
  }, [value])

  useEffect(() => {
    if (draft.trim() === value) {
      return
    }
    const timer = setTimeout(() => onChange(draft), SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [draft, value, onChange])

  return (
    <div className={cn('relative', className)}>
      <Search
        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        className="pl-8"
      />
    </div>
  )
}

export interface FilterOption {
  value: string
  label: string
}

interface FilterSelectProps {
  label: string
  value: string
  options: FilterOption[]
  onChange: (value: string) => void
  className?: string
}

const ALL = '__all__'

/** A filter dropdown; "All" clears the filter. */
export function FilterSelect({ label, value, options, onChange, className }: FilterSelectProps) {
  return (
    <Select value={value || ALL} onValueChange={(next) => onChange(next === ALL ? '' : next)}>
      <SelectTrigger aria-label={label} className={className ?? 'w-40'}>
        <SelectValue placeholder={label} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{`All (${label.toLowerCase()})`}</SelectItem>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

interface FilterTextProps {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
}

/** A free-text filter applied after a short pause (for example state or LGA). */
export function FilterText({ label, value, onChange, placeholder }: FilterTextProps) {
  return (
    <div className="w-full sm:w-40">
      <SearchInput value={value} onChange={onChange} label={label} placeholder={placeholder ?? label} className="w-full" />
    </div>
  )
}

export interface Chip {
  key: string
  label: string
  onRemove: () => void
}

/** The active filters as removable chips, with "Clear all". */
export function FilterChips({ chips, onClearAll }: { chips: Chip[]; onClearAll: () => void }) {
  if (chips.length === 0) {
    return null
  }
  return (
    <div className="flex flex-wrap items-center gap-2 border-b px-4 py-2">
      {chips.map((chip) => (
        <span
          key={chip.key}
          className="inline-flex h-7 items-center gap-1 rounded-full bg-accent pr-1 pl-3 text-xs font-medium text-accent-foreground"
        >
          {chip.label}
          <button
            type="button"
            onClick={chip.onRemove}
            className="grid size-5 place-items-center rounded-full hover:bg-primary/10 focus-visible:ring-[3px] focus-visible:ring-ring/30 focus-visible:outline-none"
            aria-label={`Remove filter ${chip.label}`}
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </span>
      ))}
      <button
        type="button"
        onClick={onClearAll}
        className="px-1 text-xs text-muted-foreground hover:text-foreground hover:underline"
      >
        Clear all
      </button>
    </div>
  )
}
