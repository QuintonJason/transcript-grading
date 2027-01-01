/**
 * Batch import matching: which uploaded files belong to which CSV row.
 *
 * Files can arrive loose, in one folder per student, or in one zip per student
 * (expanded to a folder named after the zip). Every student's export is often
 * named the same (`conversations.json`), so a name match prefers the copy inside
 * that student's own folder. When that doesn't settle it, the row is held for the
 * teacher to review: a wrong guess grades one student on another's transcript.
 */

import { basename, isProjectCodeFile, isSkippedDir, type ProjectFile, type SkippedFile } from './project-bundle'
import { isChatExport } from './conversations'

export interface BatchRow {
  studentName: string
  /** One or more chat export names or paths, `;`-separated. */
  chatRef: string
  /** A code file, folder or zip name, or a path. Empty means "the student's folder, if any". */
  codeRef?: string
}

export interface BatchMatch {
  chatFiles: ProjectFile[]
  codeFiles: ProjectFile[]
  /** Chat files the CSV names that aren't among the uploads. */
  missingChats: string[]
  /** The CSV named code that isn't among the uploads. */
  missingCode: boolean
  /** Why the files can't be tied to this student for certain. Null when they can. */
  review: string | null
  /** The files the row couldn't decide between. */
  unsure: ProjectFile[]
}

/** Chat exports are often several MB, so .json is let through the size cap. */
export function acceptBatchFile(path: string, size: number): boolean {
  if (/\.json$/i.test(path)) return !path.split('/').some(isSkippedDir)
  return isProjectCodeFile(path, size)
}

/** One reference resolved: the files it names, or the candidates it can't decide between. */
interface Resolved {
  files: ProjectFile[]
  unsure: ProjectFile[]
  /** The CSV gave a path, so the teacher has already said whose file it is. */
  explicit: boolean
}

/** Match every row together: whether a file is safe to use depends on who else could own it. */
export function matchBatch(rows: BatchRow[], files: ProjectFile[]): BatchMatch[] {
  const keys = rows.map(row => normalize(row.studentName))
  const resolved = rows.map((row, i) => resolveRow(row, keys[i], keys, files))

  const claims = new Map<string, number>()
  for (const { chats, code } of resolved) {
    const claimed = new Set([...chats, code].flatMap(r => r.files.map(f => f.path)))
    claimed.forEach(path => claims.set(path, (claims.get(path) ?? 0) + 1))
  }

  return resolved.map(({ chats, code, missingCode }, i) => {
    const uniqueName = keys.filter(key => key === keys[i]).length === 1
    const shared = [...chats, code]
      .filter(r => !r.explicit)
      .flatMap(r => r.files)
      .filter(f => (claims.get(f.path) ?? 0) > 1 && !(uniqueName && inFolder(f, keys[i])))

    const unsureChats = chats.flatMap(r => r.unsure)
    let review: string | null = null
    if (unsureChats.length > 0) review = `Can't tell which chat file is this student's: ${listPaths(unsureChats)}`
    else if (code.unsure.length > 0) review = `Can't tell which code is this student's: ${listPaths(code.unsure)}`
    else if (shared.length > 0) review = `More than one student is matched to ${listPaths(shared)}`

    return {
      chatFiles: chats.flatMap(r => r.files),
      codeFiles: code.files,
      missingChats: chats.filter(r => r.files.length === 0 && r.unsure.length === 0).map(r => r.ref),
      missingCode,
      review,
      unsure: [...unsureChats, ...code.unsure],
    }
  })
}

/** Uploaded files that no row uses or is unsure about, so nothing sent in goes unnoticed. */
export function unusedFiles(matches: BatchMatch[], files: ProjectFile[]): ProjectFile[] {
  const used = new Set(matches.flatMap(m => [...m.chatFiles, ...m.codeFiles, ...m.unsure]).map(f => f.path))
  return files.filter(f => !used.has(f.path))
}

/** What to tell the teacher about a file the CSV names: skipped for a reason, or never uploaded. */
export function missingFileMessage(ref: string, skipped: SkippedFile[]): string {
  const found = skipped.find(s => s.path === ref || s.path.endsWith(`/${ref}`))
  return found ? `${ref} was left out: ${found.reason}` : `${ref} isn't in the uploaded files`
}

function resolveRow(row: BatchRow, studentKey: string, allKeys: string[], files: ProjectFile[]) {
  const otherKeys = allKeys.filter(key => key !== studentKey)
  const isOwn = (f: ProjectFile) => inFolder(f, studentKey)

  /** The student's own copy, else the only candidate if it isn't in a classmate's folder. */
  const settle = (candidates: ProjectFile[]): Resolved => {
    const own = candidates.find(isOwn)
    if (own) return { files: [own], unsure: [], explicit: false }
    const certain = candidates.length === 1 && !otherKeys.some(key => inFolder(candidates[0], key))
    return { files: certain ? candidates : [], unsure: certain ? [] : candidates, explicit: false }
  }

  /** Part of a name ("ann" in "joann_chat.json") is only trusted in the student's own folder. */
  const settlePartial = (candidates: ProjectFile[]): Resolved => {
    const own = candidates.find(isOwn)
    return { files: own ? [own] : [], unsure: own ? [] : candidates, explicit: false }
  }

  const resolveFile = (ref: string, pool: ProjectFile[]): Resolved => {
    if (ref.includes('/')) {
      const atPath = pool.filter(f => `/${f.path}`.endsWith(`/${ref}`))
      return atPath.length === 1 ? { files: atPath, unsure: [], explicit: true } : settle(atPath)
    }
    const exact = pool.filter(f => basename(f.path) === ref)
    if (exact.length > 0) return settle(exact)
    const stem = pool.filter(f => basename(f.path).replace(/\.[^.]+$/, '') === ref)
    if (stem.length > 0) return settle(stem)
    return settlePartial(pool.filter(f => basename(f.path).includes(ref)))
  }

  const chats = row.chatRef
    .split(';')
    .map(ref => ref.trim())
    .filter(Boolean)
    .map(ref => ({ ref, ...resolveFile(ref, files) }))

  const chatPaths = new Set(chats.flatMap(r => [...r.files, ...r.unsure].map(f => f.path)))
  const codePool = files.filter(
    f => !chatPaths.has(f.path) && isProjectCodeFile(f.path, f.content.length) && !isChatExport(f.content)
  )
  const codeRef = row.codeRef?.trim()

  if (!codeRef) {
    return { chats, code: { files: codePool.filter(isOwn), unsure: [], explicit: false }, missingCode: false }
  }

  const exact = codePool.filter(f => basename(f.path) === codeRef)
  const code =
    exact.length > 0
      ? settle(exact)
      : resolveFolder(codeRef, codePool, isOwn, otherKeys) ?? resolveFile(codeRef, codePool)
  return { chats, code, missingCode: code.files.length === 0 && code.unsure.length === 0 }
}

/** Files in the folder or zip `ref` names, or null if it names none. */
function resolveFolder(
  ref: string,
  pool: ProjectFile[],
  isOwn: (f: ProjectFile) => boolean,
  otherKeys: string[]
): Resolved | null {
  const name = ref.replace(/\.zip$/i, '')
  const explicit = name.includes('/')
  const key = normalize(name)

  // Files by the folder they were found in: a "project" folder can exist once per student.
  const folders = new Map<string, ProjectFile[]>()
  for (const f of pool) {
    const dirs = f.path.split('/').slice(0, -1)
    const end = explicit
      ? dirs.findIndex((_, i) => `/${dirs.slice(0, i + 1).join('/')}`.endsWith(`/${name.replace(/\/$/, '')}`))
      : dirs.findIndex(d => key !== '' && normalize(d) === key)
    if (end === -1) continue
    const folder = dirs.slice(0, end + 1).join('/')
    folders.set(folder, [...(folders.get(folder) ?? []), f])
  }
  if (folders.size === 0) return null

  const found = Array.from(folders.values())
  const own = found.filter(group => group.every(isOwn))
  const group = own.length === 1 ? own[0] : found.length === 1 ? found[0] : null
  const classmates = group !== null && !group.every(isOwn) && otherKeys.some(k => group.some(f => inFolder(f, k)))
  if (!group || (classmates && !explicit)) return { files: [], unsure: found.flat(), explicit: false }
  return { files: group, unsure: [], explicit }
}

/** A few paths for a message; a class of identical names would otherwise list them all. */
function listPaths(files: ProjectFile[]): string {
  const paths = Array.from(new Set(files.map(f => f.path)))
  return paths.slice(0, 3).join(', ') + (paths.length > 3 ? ` and ${paths.length - 3} more` : '')
}

/** "Jane Smith", "jane_smith" and "jane-smith.zip" all compare equal. */
function normalize(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function inFolder(file: ProjectFile, key: string): boolean {
  // A name with no ASCII letters or digits normalizes to '', which would match every folder.
  return key !== '' && file.path.split('/').slice(0, -1).some(d => normalize(d) === key)
}
