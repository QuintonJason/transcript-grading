/**
 * Choosing conversations before upload.
 *
 * A ChatGPT export holds every conversation in the account, private ones
 * included. This runs in the browser, so the conversations the teacher doesn't
 * pick are never sent to the server or saved.
 */

import { parseConversation } from '../parser/chatgpt'

export interface ConversationInfo {
  /** Position in the export, which is how a pick is remembered: titles repeat. */
  index: number
  title: string
  createdAt: string
  messageCount: number
}

export interface ConversationListing {
  conversations: ConversationInfo[]
  /** Conversations left out because they are empty or can't be read. */
  unreadable: number
}

/** A chat file with the teacher's picks. */
export interface ChatUpload {
  name: string
  content: string
  /** Null when the file isn't a ChatGPT export, so there is nothing to choose between. */
  listing: ConversationListing | null
  picked: number[]
}

type RawConversation = Parameters<typeof parseConversation>[0]

/** The conversations in an export, or null for a file in any other format. */
function rawConversations(content: string): unknown[] | null {
  let data: unknown
  try {
    data = JSON.parse(content)
  } catch {
    return null
  }
  if (isConversation(data)) return [data]
  const list = Array.isArray(data) ? data : (data as { conversations?: unknown } | null)?.conversations
  return Array.isArray(list) && list.some(isConversation) ? list : null
}

function isConversation(value: unknown): boolean {
  return typeof value === 'object' && value !== null && 'mapping' in value
}

export function listConversations(content: string): ConversationListing | null {
  const raw = rawConversations(content)
  if (!raw) return null

  const conversations: ConversationInfo[] = []
  raw.forEach((conversation, index) => {
    try {
      const chat = parseConversation(conversation as RawConversation)
      if (chat.messages.length === 0) return
      conversations.push({
        index,
        title: chat.title,
        createdAt: chat.createdAt,
        messageCount: chat.messages.length,
      })
    } catch {
      // Counted below; one damaged conversation shouldn't hide the rest.
    }
  })
  return { conversations, unreadable: raw.length - conversations.length }
}

/** Ticked to begin with: a file's only conversation, otherwise nothing, so saving one is always a decision. */
export function defaultPicks(listing: ConversationListing | null): number[] {
  return listing?.conversations.length === 1 ? [listing.conversations[0].index] : []
}

export function readChatUpload(name: string, content: string): ChatUpload {
  const listing = listConversations(content)
  return { name, content, listing, picked: defaultPicks(listing) }
}

/** Whether the teacher still has to choose before this file can be used. */
export function needsPick(upload: Pick<ChatUpload, 'listing' | 'picked'>): boolean {
  return upload.listing !== null && upload.picked.length === 0
}

/** The file's content with only the picked conversations in it: what gets uploaded. */
export function pickedContent(upload: Pick<ChatUpload, 'content' | 'listing' | 'picked'>): string {
  if (upload.listing === null) return upload.content
  if (upload.picked.length === 0) throw new Error('No conversations chosen')
  const picked = new Set(upload.picked)
  return JSON.stringify((rawConversations(upload.content) ?? []).filter((_, i) => picked.has(i)))
}
