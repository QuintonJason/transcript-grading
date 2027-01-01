import { describe, it, expect } from 'vitest'
import { parseBatchCsv } from './batch-csv'

describe('parseBatchCsv', () => {
  it('reads rows, quoted commas and Windows line endings', () => {
    const { rows, problem, badLines } = parseBatchCsv('student_name,chat_file,code_file\r\n"Lee, Sam",sam.json,sam\r\nAna,ana.json\r\n')
    expect(problem).toBeNull()
    expect(badLines).toEqual([])
    expect(rows.map(r => [r.studentName, r.chatRef, r.codeRef])).toEqual([
      ['Lee, Sam', 'sam.json', 'sam'],
      ['Ana', 'ana.json', undefined],
    ])
  })

  it('says what is wrong with the header', () => {
    expect(parseBatchCsv('Ana,ana.json\nBen,ben.json').problem).toContain('student_name or chat_file')
    expect(parseBatchCsv('student_name,file\nAna,ana.json').problem).toContain('no chat_file column')
    expect(parseBatchCsv('student_name,chat_file\n').problem).toContain('Add a line for each student')
    expect(parseBatchCsv('  \n').problem).toBeNull()
  })

  it('reports lines it leaves out by their number in the file', () => {
    const { rows, badLines } = parseBatchCsv('student_name,chat_file\nAna,ana.json\n\n,ben.json\nCam')
    expect(rows).toHaveLength(1)
    expect(badLines).toEqual([
      { line: 4, reason: 'no student name' },
      { line: 5, reason: 'Cam has no chat_file column' },
    ])
  })

  it('keeps a key for each row while other rows change, and tells identical rows apart', () => {
    const before = parseBatchCsv('student_name,chat_file\nAna,ana.json\nBen,ben.json').rows
    const after = parseBatchCsv('student_name,chat_file\nAna,ana.json\nBen,ben/chat.json\nAna,ana.json').rows
    expect(after[0].key).toBe(before[0].key)
    expect(after[1].key).not.toBe(before[1].key)
    expect(after[2].key).not.toBe(after[0].key)
  })
})
