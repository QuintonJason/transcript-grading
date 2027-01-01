import { describe, it, expect } from 'vitest'
import { acceptBatchFile, matchBatch, missingFileMessage, unusedFiles, type BatchRow } from './batch-match'

const files = [
  { path: 'class/jane_smith/chat.json', content: '{"jane":1}' },
  { path: 'class/jane_smith/index.html', content: '<h1>Jane</h1>' },
  { path: 'class/jane_smith/style.css', content: 'h1 {}' },
  { path: 'class/li-wei/chat.json', content: '{"li":1}' },
  { path: 'class/li-wei/index.html', content: '<h1>Li</h1>' },
  { path: 'sam_chat.json', content: '{"sam":1}' },
  { path: 'sam_code.html', content: '<h1>Sam</h1>' },
]
const paths = (fs: { path: string }[]) => fs.map(f => f.path)
const matchBatchRow = (row: BatchRow, uploads: typeof files) => matchBatch([row], uploads)[0]

describe('matchBatch, one row', () => {
  it("prefers the student's own copy when every export has the same name", () => {
    const li = matchBatchRow({ studentName: 'Li Wei', chatRef: 'chat.json' }, files)
    expect(paths(li.chatFiles)).toEqual(['class/li-wei/chat.json'])
  })

  it("uses the student's folder as their code when code_file is blank", () => {
    const jane = matchBatchRow({ studentName: 'Jane Smith', chatRef: 'chat.json' }, files)
    expect(paths(jane.codeFiles)).toEqual(['class/jane_smith/index.html', 'class/jane_smith/style.css'])
    expect(jane.missingCode).toBe(false)
  })

  it('matches a code_file that names a folder or zip', () => {
    const jane = matchBatchRow({ studentName: 'J. Smith', chatRef: 'chat.json', codeRef: 'jane_smith.zip' }, files)
    expect(paths(jane.codeFiles)).toHaveLength(2)
  })

  it('still matches loose files by name', () => {
    const sam = matchBatchRow({ studentName: 'Sam', chatRef: 'sam_chat.json', codeRef: 'sam_code.html' }, files)
    expect(paths(sam.chatFiles)).toEqual(['sam_chat.json'])
    expect(paths(sam.codeFiles)).toEqual(['sam_code.html'])
  })

  it('reports a named code file that was not uploaded', () => {
    const row = matchBatchRow({ studentName: 'Sam', chatRef: 'sam_chat.json', codeRef: 'nope.html' }, files)
    expect(row.missingCode).toBe(true)
  })

  it('never treats a name that normalizes to nothing as matching every folder', () => {
    const row = matchBatchRow({ studentName: '王芳', chatRef: 'sam_chat.json' }, files)
    expect(row.codeFiles).toEqual([])
  })
})

describe('matchBatch never guesses between students', () => {
  const upload = (...names: string[]) => names.map(path => ({ path, content: path }))

  it('holds a row whose folder does not match the name, instead of taking the first export', () => {
    const uploads = upload('jane_smith/conversations.json', 'li-wei/conversations.json')
    const match = matchBatchRow({ studentName: 'L. Wei', chatRef: 'conversations.json' }, uploads)
    expect(match.chatFiles).toEqual([])
    expect(match.review).toContain('jane_smith/conversations.json')
    expect(match.review).toContain('li-wei/conversations.json')
  })

  it('holds a name with no Latin letters, which can match no folder', () => {
    const uploads = upload('jane_smith/conversations.json', '王芳/conversations.json')
    expect(matchBatchRow({ studentName: '王芳', chatRef: 'conversations.json' }, uploads).review).toBeTruthy()
  })

  it("does not take the only export when it is in another student's folder", () => {
    const uploads = upload('jane_smith/conversations.json', 'li-wei/index.html')
    const [jane, li] = matchBatch(
      [
        { studentName: 'Jane Smith', chatRef: 'conversations.json' },
        { studentName: 'Li Wei', chatRef: 'conversations.json' },
      ],
      uploads
    )
    expect(jane.review).toBeNull()
    expect(paths(jane.chatFiles)).toEqual(['jane_smith/conversations.json'])
    expect(li.review).toBeTruthy()
    expect(li.chatFiles).toEqual([])
  })

  it('holds every row that claims the same loose file', () => {
    const matches = matchBatch(
      [
        { studentName: 'Ana', chatRef: 'conversations.json' },
        { studentName: 'Ben', chatRef: 'conversations.json' },
      ],
      upload('conversations.json')
    )
    expect(matches.every(m => m.review)).toBe(true)
  })

  it('holds two students with the same name', () => {
    const row = { studentName: 'Jane Smith', chatRef: 'chat.json' }
    expect(matchBatch([row, row], upload('jane_smith/chat.json')).every(m => m.review)).toBe(true)
  })

  it("holds a partial name match, which can be someone else's file", () => {
    const match = matchBatchRow({ studentName: 'Ann', chatRef: 'ann_chat.json' }, upload('joann_chat.json'))
    expect(match.chatFiles).toEqual([])
    expect(match.review).toContain('joann_chat.json')
  })

  it('accepts a file name given without its extension', () => {
    const match = matchBatchRow({ studentName: 'Ann', chatRef: 'ann_chat' }, upload('ann_chat.json', 'joann_chat.json'))
    expect(match.review).toBeNull()
    expect(paths(match.chatFiles)).toEqual(['ann_chat.json'])
  })

  it('accepts a path as the way to settle a held row', () => {
    const uploads = upload('class/jane_smith/chat.json', 'class/王芳/chat.json', 'class/王芳/index.html')
    const match = matchBatchRow({ studentName: '王芳', chatRef: '王芳/chat.json', codeRef: '王芳/index.html' }, uploads)
    expect(match.review).toBeNull()
    expect(paths(match.chatFiles)).toEqual(['class/王芳/chat.json'])
    expect(paths(match.codeFiles)).toEqual(['class/王芳/index.html'])
  })

  it('lets partners share files when both rows give the path', () => {
    const row = { chatRef: 'team/chat.json', codeRef: 'team/site' }
    const matches = matchBatch(
      [{ studentName: 'Ana', ...row }, { studentName: 'Ben', ...row }],
      upload('team/chat.json', 'team/site/index.html')
    )
    expect(matches.map(m => m.review)).toEqual([null, null])
    expect(matches.map(m => paths(m.codeFiles))).toEqual([['team/site/index.html'], ['team/site/index.html']])
  })

  it('applies the same rules to code files', () => {
    const uploads = upload('ana_chat.json', 'jane_smith/index.html', 'li-wei/index.html')
    const match = matchBatchRow({ studentName: 'Ana', chatRef: 'ana_chat.json', codeRef: 'index.html' }, uploads)
    expect(match.codeFiles).toEqual([])
    expect(match.review).toContain('code')
  })

  it("does not merge several students' folders that share a name", () => {
    const uploads = upload('ana/project/index.html', 'ben/project/index.html', 'ana_chat.json', 'cy_chat.json')
    const [ana, cy] = matchBatch(
      [
        { studentName: 'Ana', chatRef: 'ana_chat.json', codeRef: 'project' },
        { studentName: 'Cy', chatRef: 'cy_chat.json', codeRef: 'project' },
      ],
      uploads
    )
    expect(paths(ana.codeFiles)).toEqual(['ana/project/index.html'])
    expect(ana.review).toBeNull()
    expect(cy.codeFiles).toEqual([])
    expect(cy.review).toBeTruthy()
  })

  it('matches a class of 14 whose exports all share one name', () => {
    const names = Array.from({ length: 14 }, (_, i) => `Student ${String.fromCharCode(65 + i)}`)
    const folder = (name: string) => name.toLowerCase().replace(' ', '_')
    const uploads = upload(...names.flatMap(n => [`${folder(n)}/conversations.json`, `${folder(n)}/index.html`]))
    const matches = matchBatch(names.map(studentName => ({ studentName, chatRef: 'conversations.json' })), uploads)
    matches.forEach((match, i) => {
      expect(match.review).toBeNull()
      expect(paths(match.chatFiles)).toEqual([`${folder(names[i])}/conversations.json`])
      expect(paths(match.codeFiles)).toEqual([`${folder(names[i])}/index.html`])
    })
  })
})

describe('files that would otherwise go unnoticed', () => {
  it('names a chat file that is missing even when another one was found', () => {
    const row = matchBatchRow({ studentName: 'Sam', chatRef: 'sam_chat.json; sam_second.json' }, files)
    expect(paths(row.chatFiles)).toEqual(['sam_chat.json'])
    expect(row.missingChats).toEqual(['sam_second.json'])
  })

  it("never saves a chat export as code just because it's in the student's folder", () => {
    const uploads = [
      ...files,
      { path: 'class/jane_smith/old_chats.json', content: '[{"title":"Diary","mapping":{}}]' },
      { path: 'class/jane_smith/data.json', content: '{"cats":["mapping"]}' },
    ]
    const jane = matchBatchRow({ studentName: 'Jane Smith', chatRef: 'chat.json' }, uploads)
    expect(paths(jane.codeFiles)).toEqual([
      'class/jane_smith/index.html',
      'class/jane_smith/style.css',
      'class/jane_smith/data.json',
    ])
    expect(paths(unusedFiles([jane], uploads))).toContain('class/jane_smith/old_chats.json')
  })

  it('lists uploads no row uses, but not ones a row is unsure about', () => {
    const uploads = [...files, { path: 'notes.txt', content: 'hi' }]
    const matches = matchBatch(
      [
        { studentName: 'Jane Smith', chatRef: 'chat.json' },
        { studentName: 'Someone Else', chatRef: 'chat.json' },
      ],
      uploads
    )
    expect(paths(unusedFiles(matches, uploads))).toEqual([
      'class/li-wei/index.html',
      'sam_chat.json',
      'sam_code.html',
      'notes.txt',
    ])
  })

  it('says why a named file is missing when it was left out of the upload', () => {
    const skipped = [{ path: 'class/sam/big.js', reason: 'Code files over 200 KB', failed: false }]
    expect(missingFileMessage('big.js', skipped)).toBe('big.js was left out: Code files over 200 KB')
    expect(missingFileMessage('other.js', skipped)).toBe("other.js isn't in the uploaded files")
  })
})

describe('acceptBatchFile', () => {
  it('lets large chat exports through but still skips dependencies', () => {
    expect(acceptBatchFile('class/jane/chat.json', 3_000_000)).toBe(true)
    expect(acceptBatchFile('proj/node_modules/x/package.json', 100)).toBe(false)
    expect(acceptBatchFile('proj/big.js', 3_000_000)).toBe(false)
  })
})
