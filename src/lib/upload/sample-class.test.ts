/** The made-up class in docs/sample-class must import cleanly, since it's what people try the app with. */
import { describe, it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'
import { parseBatchCsv } from './batch-csv'
import { matchBatch, unusedFiles } from './batch-match'
import { needsPick, pickedContent, readChatUpload } from './conversations'
import { smartParse } from '../parser/chatgpt'

const DIR = path.join(process.cwd(), 'docs', 'sample-class')
const files = fs
  .readdirSync(path.join(DIR, 'students'), { recursive: true, encoding: 'utf8' })
  .filter(f => /\.(json|html)$/.test(f))
  .map(f => ({ path: `students/${f.replaceAll('\\', '/')}`, content: fs.readFileSync(path.join(DIR, 'students', f), 'utf8') }))

describe('the sample class', () => {
  const { rows, problem, badLines } = parseBatchCsv(fs.readFileSync(path.join(DIR, 'class.csv'), 'utf8'))
  const matches = matchBatch(rows, files)
  const uploads = matches.map(m => readChatUpload(m.chatFiles[0].path, m.chatFiles[0].content))

  it('matches all 14 students to their own chat and code', () => {
    expect([problem, badLines, rows.length]).toEqual([null, [], 14])
    matches.forEach((m, i) => {
      const folder = `students/${rows[i].studentName.toLowerCase().replace(' ', '_')}`
      expect(m.review).toBeNull()
      expect([...m.chatFiles, ...m.codeFiles].map(f => f.path)).toEqual([`${folder}/conversations.json`, `${folder}/index.html`])
    })
    expect(unusedFiles(matches, files)).toEqual([])
  })

  it('asks for a choice only where a whole history was sent, and keeps the rest out', () => {
    expect(uploads.every(u => u.problem === null)).toBe(true)
    const waiting = uploads.filter(u => needsPick(u))
    expect(waiting.map(u => u.name)).toEqual(['students/grace_example/conversations.json'])

    const picked = waiting[0].listing!.conversations.filter(c => /cafe/i.test(c.title)).map(c => c.index)
    expect(waiting[0].content).toContain('PRIVATE')
    expect(pickedContent({ ...waiting[0], picked })).not.toContain('PRIVATE')
  })

  it('reads only what the student saw: no edited prompts, hidden messages or reasoning', () => {
    const lena = uploads.find(u => u.name.includes('lena'))!
    const [chat] = smartParse(pickedContent(lena))
    expect(chat.messages).toHaveLength(6)
    expect(chat.messages[0].content).toMatch(/^\[image\]\nIn this screenshot/)
    expect(chat.messages.some(m => m.content === 'fix this' || m.content.includes('default margins. Mention'))).toBe(false)
  })

  it('sees the page the AI wrote in a canvas', () => {
    const noah = uploads.find(u => u.name.includes('noah'))!
    const code = smartParse(pickedContent(noah))[0].messages.flatMap(m => m.codeBlocks.map(b => b.code)).join('')
    expect(code).toContain('class="menu-grid"')
  })
})
