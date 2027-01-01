import { readChatUpload, type ChatUpload } from './conversations'
import type { SkippedFile } from './project-bundle'
import { CANT_OPEN } from './read-upload'

/**
 * Chat files picked in the browser. Ones that can't be used are returned with the
 * reason and what to do about it, so they never join the files waiting to be saved.
 */
export async function readChatFiles(
  files: File[]
): Promise<{ uploads: ChatUpload[]; failed: SkippedFile[] }> {
  const uploads: ChatUpload[] = []
  const failed: SkippedFile[] = []

  for (const file of files) {
    const fail = (reason: string) => failed.push({ path: file.name, reason, failed: true })

    if (/\.zip$/i.test(file.name)) {
      fail("Zip files can't be used here. Unzip it, then choose the conversations.json file inside")
      continue
    }

    let content: string
    try {
      content = await file.text()
    } catch {
      fail(CANT_OPEN)
      continue
    }

    if (!content.trim()) {
      fail('The file is empty. Ask the student for a new export')
      continue
    }
    const upload = readChatUpload(file.name, content)
    if (!upload.problem) uploads.push(upload)
    else if (upload.listing || !isJson(content)) fail(`${upload.problem}. Ask the student for a new export`)
    else fail(`${upload.problem}. Look for a file named conversations.json in what the student sent`)
  }

  return { uploads, failed }
}

function isJson(content: string): boolean {
  try {
    JSON.parse(content)
    return true
  } catch {
    return false
  }
}
