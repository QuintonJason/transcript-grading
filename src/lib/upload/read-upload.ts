/**
 * Browser-side reading of uploaded files, dropped folders and zips into
 * ProjectFiles. Pure bundling lives in project-bundle.ts.
 */

import {
  decodeText,
  expandZip,
  isProjectCodeFile,
  isSkippedDir,
  NOT_TEXT,
  skipReason,
  type FileFilter,
  type ProjectFile,
  type SkippedFile,
} from './project-bundle'

export interface ReadResult {
  files: ProjectFile[]
  /** Files left out, each listed once: a skipped folder counts as one. */
  skipped: SkippedFile[]
}

interface PathedFile {
  path: string
  file: File
}

/** Files from an <input type="file">, with or without webkitdirectory. */
export function readFileList(list: FileList | File[], accept?: FileFilter): Promise<ReadResult> {
  const pathed = Array.from(list).map(file => ({
    path: file.webkitRelativePath || file.name,
    file,
  }))
  return readPathedFiles(pathed, accept)
}

/** A drag-and-drop, walking into any dropped folders. */
export async function readDataTransfer(dt: DataTransfer, accept?: FileFilter): Promise<ReadResult> {
  // Entries must be taken synchronously: the DataTransfer is emptied after the first await.
  const entries = Array.from(dt.items)
    .map(item => item.webkitGetAsEntry?.())
    .filter((e): e is FileSystemEntry => !!e)

  if (entries.length === 0) return readFileList(dt.files, accept)

  const pathed: PathedFile[] = []
  const skipped: SkippedFile[] = []
  for (const entry of entries) pathed.push(...(await walkEntry(entry, '', skipped)))
  return readPathedFiles(pathed, accept, skipped)
}

async function readPathedFiles(
  pathed: PathedFile[],
  accept: FileFilter = isProjectCodeFile,
  alreadySkipped: SkippedFile[] = []
): Promise<ReadResult> {
  const files: ProjectFile[] = []
  const skipped = [...alreadySkipped]

  for (const { path, file } of pathed) {
    if (/\.zip$/i.test(path)) {
      try {
        const zip = expandZip(path, new Uint8Array(await file.arrayBuffer()), accept)
        files.push(...zip.files)
        skipped.push(...zip.skipped)
      } catch {
        skipped.push({ path, reason: "This zip can't be opened. It may be damaged or have a password", failed: true })
      }
      continue
    }

    if (!accept(path, file.size)) {
      const skip = skipReason(path, file.size)
      if (skip) skipped.push(skip)
      continue
    }

    try {
      const content = decodeText(new Uint8Array(await file.arrayBuffer()))
      if (content === null) skipped.push({ path, reason: NOT_TEXT, failed: true })
      else files.push({ path, content })
    } catch {
      skipped.push({ path, reason: CANT_OPEN, failed: true })
    }
  }

  return { files, skipped: Array.from(new Map(skipped.map(s => [s.path, s])).values()) }
}

export const CANT_OPEN = "Your browser couldn't open it. Check that it's downloaded to this computer"

async function walkEntry(entry: FileSystemEntry, parent: string, skipped: SkippedFile[]): Promise<PathedFile[]> {
  const path = parent ? `${parent}/${entry.name}` : entry.name

  if (entry.isFile) {
    try {
      const file = await new Promise<File>((resolve, reject) =>
        (entry as FileSystemFileEntry).file(resolve, reject)
      )
      return [{ path, file }]
    } catch {
      skipped.push({ path, reason: CANT_OPEN, failed: true })
      return []
    }
  }

  if (!entry.isDirectory) return []
  if (isSkippedDir(entry.name)) {
    const skip = skipReason(path)
    if (skip) skipped.push(skip)
    return []
  }

  const reader = (entry as FileSystemDirectoryEntry).createReader()
  const children: FileSystemEntry[] = []
  // readEntries returns results in pages (100 at a time in Chrome) until it returns none.
  for (;;) {
    const page = await new Promise<FileSystemEntry[]>((resolve, reject) =>
      reader.readEntries(resolve, reject)
    )
    if (page.length === 0) break
    children.push(...page)
  }

  const nested = await Promise.all(children.map(child => walkEntry(child, path, skipped)))
  return nested.flat()
}
