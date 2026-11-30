import { useQuery } from '@tanstack/react-query'
import { LoaderCircle, Search, X } from 'lucide-react'
import { useEffect, useId, useState, type KeyboardEvent } from 'react'

import { apiRequest } from '@/api/client'
import type { Farmer } from '@/api/farmers'
import type { Paginated } from '@/api/types'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

export interface PickedFarmer {
  id: number
  full_name: string
  farmer_code: string
}

interface FarmerPickerProps {
  value: PickedFarmer | null
  onChange: (farmer: PickedFarmer | null) => void
  /** Only offer active farmers (new deliveries need one). */
  activeOnly?: boolean
  id?: string
  placeholder?: string
  invalid?: boolean
  'aria-label'?: string
  'aria-describedby'?: string
  onBlur?: () => void
}

const MATCHES = 8
const DELAY_MS = 250

/** Search farmers by name, phone or code and pick one (keyboard friendly). */
export function FarmerPicker({
  value,
  onChange,
  activeOnly = false,
  id,
  placeholder = 'Search name, phone or farmer code',
  invalid,
  onBlur,
  ...aria
}: FarmerPickerProps) {
  const listId = useId()
  const [text, setText] = useState('')
  const [term, setTerm] = useState('')
  const [open, setOpen] = useState(false)
  const [highlight, setHighlight] = useState(0)

  useEffect(() => {
    const timer = setTimeout(() => setTerm(text.trim()), DELAY_MS)
    return () => clearTimeout(timer)
  }, [text])

  const matches = useQuery({
    queryKey: ['farmers', 'picker', term, activeOnly],
    queryFn: () =>
      apiRequest<Paginated<Farmer>>('/farmers/', {
        query: { search: term || undefined, is_active: activeOnly ? 'true' : undefined, page_size: MATCHES },
      }),
    enabled: open,
  })
  const options = matches.data?.results ?? []

  function choose(farmer: Farmer) {
    onChange({ id: farmer.id, full_name: farmer.full_name, farmer_code: farmer.farmer_code })
    setText('')
    setOpen(false)
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setOpen(true)
      setHighlight((index) => Math.min(index + 1, Math.max(options.length - 1, 0)))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setHighlight((index) => Math.max(index - 1, 0))
    } else if (event.key === 'Enter' && open && options[highlight]) {
      event.preventDefault()
      choose(options[highlight])
    } else if (event.key === 'Escape') {
      setOpen(false)
    }
  }

  if (value) {
    return (
      <div
        className="flex h-9 w-full items-center gap-2 rounded-md border border-input bg-card px-3 text-sm shadow-xs"
        aria-describedby={aria['aria-describedby']}
      >
        <span className="min-w-0 flex-1 truncate">
          <span className="font-medium">{value.full_name}</span>{' '}
          <span className="text-muted-foreground">{value.farmer_code}</span>
        </span>
        <button
          type="button"
          id={id}
          onClick={() => onChange(null)}
          className="grid size-6 place-items-center rounded text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/30 focus-visible:outline-none"
          aria-label={`Clear farmer ${value.full_name}`}
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      </div>
    )
  }

  const activeOption = open && options[highlight] ? `${listId}-${options[highlight].id}` : undefined

  return (
    <div className="relative w-full">
      <Search
        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeOption}
        aria-invalid={invalid || undefined}
        aria-label={aria['aria-label']}
        aria-describedby={aria['aria-describedby']}
        autoComplete="off"
        placeholder={placeholder}
        value={text}
        className="pl-8"
        onChange={(event) => {
          setText(event.target.value)
          setOpen(true)
          setHighlight(0)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          setTimeout(() => setOpen(false), 150)
          onBlur?.()
        }}
        onKeyDown={onKeyDown}
      />
      {open ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-md border bg-popover p-1 text-sm shadow-md"
        >
          {matches.isPending ? (
            <li className="flex items-center gap-2 px-2 py-2 text-muted-foreground">
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> Searching...
            </li>
          ) : options.length === 0 ? (
            <li className="px-2 py-2 text-muted-foreground">No farmers found.</li>
          ) : (
            options.map((farmer, index) => (
              <li
                key={farmer.id}
                id={`${listId}-${farmer.id}`}
                role="option"
                aria-selected={index === highlight}
                className={cn(
                  'flex cursor-pointer flex-col rounded-sm px-2 py-1.5',
                  index === highlight && 'bg-secondary',
                )}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setHighlight(index)}
                onClick={() => choose(farmer)}
              >
                <span className="font-medium">{farmer.full_name}</span>
                <span className="text-xs text-muted-foreground">
                  {farmer.farmer_code} · {farmer.phone_number}
                </span>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  )
}
