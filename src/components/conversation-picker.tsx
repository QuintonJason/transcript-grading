'use client'

import { useId, useState } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatDate } from '@/lib/utils'
import type { ConversationListing } from '@/lib/upload/conversations'

/** Longer lists than this get a search box. */
const SEARCH_FROM = 8

interface ConversationPickerProps {
  fileName: string
  listing: ConversationListing | null
  picked: number[]
  onChange: (picked: number[]) => void
  disabled?: boolean
}

/**
 * Which conversations in a chat file to save. Shows titles and dates only, so the
 * teacher can find the assignment's chats without reading a student's other ones.
 */
export function ConversationPicker({ fileName, listing, picked, onChange, disabled }: ConversationPickerProps) {
  const id = useId()
  const [search, setSearch] = useState('')

  if (!listing) return null
  const { conversations, unreadable } = listing

  if (conversations.length === 0) {
    return (
      <p className="text-xs text-destructive">
        No readable conversations in this file. Remove it, or ask the student for a new export.
      </p>
    )
  }
  if (conversations.length === 1) {
    return (
      <p className="break-words text-xs text-muted-foreground">
        One conversation: {conversations[0].title} ({formatDate(conversations[0].createdAt)})
        {unreadable > 0 && `. ${unreadable} more ${unreadable === 1 ? 'is' : 'are'} empty or can't be read`}
      </p>
    )
  }

  const query = search.trim().toLowerCase()
  // Picked ones stay in view: a search shouldn't hide something that will be saved.
  const shown = conversations.filter(c => picked.includes(c.index) || c.title.toLowerCase().includes(query))

  const toggle = (index: number, checked: boolean) =>
    onChange(checked ? [...picked, index].sort((a, b) => a - b) : picked.filter(i => i !== index))

  return (
    <fieldset disabled={disabled} className="min-w-0 rounded-lg border bg-card p-3 text-card-foreground">
      <legend className="sr-only">Conversations to save from {fileName}</legend>
      <p className="text-sm font-medium">Choose the conversations to save</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Pick only the ones about this assignment. The rest stay out of the app.
      </p>

      {conversations.length > SEARCH_FROM && (
        <div className="mt-3 space-y-1">
          <Label htmlFor={`${id}-search`} className="text-xs">Search titles</Label>
          <Input
            id={`${id}-search`}
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            // Enter would submit the form around the picker.
            onKeyDown={e => e.key === 'Enter' && e.preventDefault()}
          />
        </div>
      )}

      <ul className="mt-3 max-h-64 space-y-1 overflow-y-auto p-1">
        {shown.map(c => (
          <li key={c.index}>
            <label className="flex cursor-pointer items-start gap-3 rounded px-2 py-1.5 hover:bg-muted">
              <input
                type="checkbox"
                checked={picked.includes(c.index)}
                onChange={e => toggle(c.index, e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-input accent-primary"
              />
              <span className="min-w-0 flex-1">
                <span className="block break-words text-sm">{c.title}</span>
                <span className="block text-xs text-muted-foreground">
                  {formatDate(c.createdAt)}, {c.messageCount} message{c.messageCount === 1 ? '' : 's'}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p className="text-xs text-muted-foreground">No titles match.</p>}

      <p role="status" className="mt-2 text-xs text-muted-foreground">
        {picked.length} of {conversations.length} chosen
        {unreadable > 0 && `. ${unreadable} more ${unreadable === 1 ? 'is' : 'are'} empty or can't be read`}
      </p>
    </fieldset>
  )
}
