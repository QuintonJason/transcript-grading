import { describe, it, expect } from 'vitest'
import { smartParse } from '../parser/chatgpt'
import { listConversations, needsPick, pickedContent, readChatUpload } from './conversations'

const conversation = (title: string, text: string) => ({
  id: title,
  title,
  create_time: 1767225600,
  current_node: 'b',
  mapping: {
    a: { id: 'a', children: ['b'], message: { id: 'a', author: { role: 'user' }, content: { content_type: 'text', parts: [text] } } },
    b: { id: 'b', parent: 'a', children: [], message: { id: 'b', author: { role: 'assistant' }, content: { content_type: 'text', parts: ['Sure.'] } } },
  },
})
const empty = { ...conversation('Empty', ''), current_node: undefined, mapping: {} }
const history = [
  conversation('Card help', 'How does grid work?'),
  conversation('Doctor visit', 'PRIVATE symptoms'),
  conversation('Card help', 'Review my card'),
]

describe('choosing conversations', () => {
  it('lists what is in an export without any message text', () => {
    const listing = listConversations(JSON.stringify(history))!
    expect(listing.conversations.map(c => [c.index, c.title, c.messageCount])).toEqual([
      [0, 'Card help', 2],
      [1, 'Doctor visit', 2],
      [2, 'Card help', 2],
    ])
    expect(JSON.stringify(listing)).not.toContain('PRIVATE')
  })

  it('picks nothing in a file with several conversations, and refuses to upload it', () => {
    const upload = readChatUpload('conversations.json', JSON.stringify(history))
    expect(upload.picked).toEqual([])
    expect(needsPick(upload)).toBe(true)
    expect(() => pickedContent(upload)).toThrow()
  })

  it('sends only the picked conversations, telling apart two with the same title', () => {
    const upload = { ...readChatUpload('conversations.json', JSON.stringify(history)), picked: [2] }
    const sent = pickedContent(upload)
    expect(needsPick(upload)).toBe(false)
    expect(sent).not.toContain('PRIVATE')
    expect(sent).not.toContain('Doctor')
    const chats = smartParse(sent)
    expect(chats).toHaveLength(1)
    expect(chats[0].messages[0].content).toBe('Review my card')
  })

  it('sends a picked conversation unchanged, so its score is the same', () => {
    const upload = { ...readChatUpload('c.json', JSON.stringify(history)), picked: [0, 2] }
    expect(JSON.parse(pickedContent(upload))).toEqual([history[0], history[2]])
  })

  it("picks a file's only conversation, as a list or on its own", () => {
    for (const data of [[history[0]], history[0], { conversations: [history[0]] }]) {
      const upload = readChatUpload('card.json', JSON.stringify(data))
      expect(needsPick(upload)).toBe(false)
      expect(smartParse(pickedContent(upload))).toHaveLength(1)
    }
  })

  it('offers a choice in the wrapped format too', () => {
    const upload = readChatUpload('c.json', JSON.stringify({ conversations: history }))
    expect(upload.listing?.conversations).toHaveLength(3)
    expect(smartParse(pickedContent({ ...upload, picked: [0] }))).toHaveLength(1)
  })

  it('counts empty and damaged conversations instead of listing them', () => {
    const listing = listConversations(JSON.stringify([empty, history[0], { mapping: null }, null]))!
    expect(listing.conversations.map(c => c.index)).toEqual([1])
    expect(listing.unreadable).toBe(3)
  })

  it('never passes an export through when none of it is readable', () => {
    expect(needsPick(readChatUpload('c.json', JSON.stringify([empty, empty])))).toBe(true)
  })

  it('leaves other chat formats as they are', () => {
    const content = JSON.stringify([{ role: 'user', content: 'hi' }])
    const upload = readChatUpload('chat.json', content)
    expect(upload.listing).toBeNull()
    expect(needsPick(upload)).toBe(false)
    expect(pickedContent(upload)).toBe(content)
  })
})
