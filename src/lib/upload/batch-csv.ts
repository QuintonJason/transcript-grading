/**
 * Reading the batch import CSV. Anything that can't be used is reported with its
 * line number, so a student is never left out without the teacher knowing.
 */

import type { BatchRow } from './batch-match'

export interface BatchCsvRow extends BatchRow {
  /** Stays the same while the row's text does, so an imported row is still known after other changes. */
  key: string
}

export interface BatchCsv {
  rows: BatchCsvRow[]
  /** Why no rows could be read. Null when they could, or when there's no CSV yet. */
  problem: string | null
  badLines: { line: number; reason: string }[]
}

export function parseBatchCsv(text: string): BatchCsv {
  const result: BatchCsv = { rows: [], problem: null, badLines: [] }
  const lines = text.split(/\r?\n/).map((content, i) => ({ content, line: i + 1 })).filter(l => l.content.trim())
  if (lines.length === 0) return result

  const header = parseCsvLine(lines[0].content.toLowerCase())
  const nameIdx = header.findIndex(h => h.includes('student') || h.includes('name'))
  const chatIdx = header.findIndex(h => h.includes('chat'))
  const codeIdx = header.findIndex(h => h.includes('code'))

  const missing = [nameIdx === -1 && 'student_name', chatIdx === -1 && 'chat_file'].filter(Boolean)
  if (missing.length > 0) {
    return { ...result, problem: `The first line needs column names. It has no ${missing.join(' or ')} column.` }
  }
  if (lines.length === 1) return { ...result, problem: 'Add a line for each student under the column names.' }

  const seen = new Map<string, number>()
  for (const { content, line } of lines.slice(1)) {
    const cols = parseCsvLine(content)
    const studentName = cols[nameIdx] ?? ''
    if (!studentName) {
      result.badLines.push({ line, reason: 'no student name' })
      continue
    }
    if (cols.length <= chatIdx) {
      result.badLines.push({ line, reason: `${studentName} has no chat_file column` })
      continue
    }
    const row = { studentName, chatRef: cols[chatIdx], codeRef: codeIdx === -1 ? undefined : cols[codeIdx] }
    const id = JSON.stringify(row)
    const count = (seen.get(id) ?? 0) + 1
    seen.set(id, count)
    result.rows.push({ ...row, key: `${id}#${count}` })
  }
  return result
}

/** Split one line on commas, keeping commas inside quotes. */
function parseCsvLine(line: string): string[] {
  const result: string[] = []
  let current = ''
  let inQuotes = false
  for (const char of line) {
    if (char === '"') inQuotes = !inQuotes
    else if (char === ',' && !inQuotes) {
      result.push(current.trim())
      current = ''
    } else current += char
  }
  result.push(current.trim())
  return result
}
