'use client'

import { useState, useCallback, useEffect, useRef } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { FilePicker } from '@/components/ui/file-picker'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { ConversationPicker } from '@/components/conversation-picker'
import {
  ArrowLeft,
  Upload,
  FileText,
  Check,
  X,
  AlertTriangle,
  Loader2,
  Users,
  FileJson,
  Code,
  FolderOpen
} from 'lucide-react'
import { UploadReport, count } from '@/components/upload-report'
import { basename, bundleProject, type ProjectFile, type SkippedFile } from '@/lib/upload/project-bundle'
import { parseBatchCsv, type BatchCsvRow } from '@/lib/upload/batch-csv'
import { acceptBatchFile, matchBatch, missingFileMessage, unusedFiles, type BatchMatch } from '@/lib/upload/batch-match'
import { needsPick, pickedContent, readChatUpload, type ChatUpload } from '@/lib/upload/conversations'
import { readDataTransfer, readFileList, type ReadResult } from '@/lib/upload/read-upload'

// Not in React's input typings, but supported by every current browser.
const folderPickerProps = { webkitdirectory: '' } as React.InputHTMLAttributes<HTMLInputElement>

interface MatchedSubmission extends BatchMatch {
  row: BatchCsvRow
  studentName: string
  status: 'ready' | 'needs_review' | 'missing_chat' | 'missing_code' | 'imported' | 'error'
  errorMessage?: string
}

export default function BatchImportPage() {
  const router = useRouter()
  const params = useParams()
  const assignmentId = params.id

  const [assignment, setAssignment] = useState<{ name: string } | null>(null)
  const [csvText, setCsvText] = useState('')
  const [files, setFiles] = useState<ProjectFile[]>([])
  const [matches, setMatches] = useState<MatchedSubmission[]>([])
  // Kept by file, not path, so replacing a file also drops the picks made in the old one.
  const [picks, setPicks] = useState<Map<ProjectFile, number[]>>(new Map())
  const [skipped, setSkipped] = useState<SkippedFile[]>([])
  const [uploadNote, setUploadNote] = useState('')
  const importedKeys = useRef(new Set<string>())
  const readUploads = useRef(new WeakMap<ProjectFile, ChatUpload>())
  const [importing, setImporting] = useState(false)
  const [importResults, setImportResults] = useState<{ success: number; failed: number } | null>(null)

  // Fetch assignment info
  useEffect(() => {
    fetch(`/api/assignments/${assignmentId}`)
      .then(r => r.json())
      .then(setAssignment)
      .catch(console.error)
  }, [assignmentId])

  // Parse CSV and match files
  const parseCsvAndMatch = useCallback(() => {
    if (!csvText.trim()) {
      setMatches([])
      return
    }

    const { rows } = parseBatchCsv(csvText)
    const matched: MatchedSubmission[] = matchBatch(rows, files).map((match, i) => {
      let status: MatchedSubmission['status'] = 'ready'
      // Adding a file matches every row again. Without this, students already imported would be ready to import twice.
      if (importedKeys.current.has(rows[i].key)) status = 'imported'
      else if (match.review) status = 'needs_review'
      else if (match.chatFiles.length === 0 || match.missingChats.length > 0) status = 'missing_chat'
      else if (match.missingCode) status = 'missing_code'

      return { ...match, row: rows[i], studentName: rows[i].studentName, status }
    })

    setMatches(matched)
  }, [csvText, files])

  // Re-match when CSV or files change
  useEffect(() => {
    parseCsvAndMatch()
  }, [parseCsvAndMatch])

  // Folders and zips arrive as many files; a re-upload replaces files at the same path.
  const addFiles = useCallback(async (read: Promise<ReadResult>) => {
    setUploadNote('Reading files...')
    try {
      const { files: newFiles, skipped: newSkipped } = await read
      setFiles(prev => {
        const byPath = new Map(prev.map(f => [f.path, f]))
        newFiles.forEach(f => byPath.set(f.path, f))
        return Array.from(byPath.values())
      })
      // A file that was left out before and has now been read isn't a problem any more.
      setSkipped(prev => {
        const added = new Set(newFiles.map(f => f.path))
        const fixed = (s: SkippedFile) =>
          added.has(s.path) || (/\.zip$/i.test(s.path) && newFiles.some(f => f.path.startsWith(s.path.replace(/\.zip$/i, '/'))))
        const byPath = new Map(prev.filter(s => !fixed(s)).map(s => [s.path, s]))
        newSkipped.forEach(s => byPath.set(s.path, s))
        return Array.from(byPath.values())
      })
      const failed = newSkipped.filter(s => s.failed).length
      setUploadNote(
        [
          `Added ${count(newFiles.length, 'file')}`,
          newSkipped.length > failed && `skipped ${newSkipped.length - failed}`,
          failed > 0 && `couldn't use ${failed}`,
        ].filter(Boolean).join(', ') + '.'
      )
    } catch (e) {
      console.error('Error reading upload:', e)
      setUploadNote('Nothing was added, because the upload could not be read. Try again.')
    }
  }, [])

  const handleFileDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    addFiles(readDataTransfer(e.dataTransfer, acceptBatchFile))
  }, [addFiles])

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) addFiles(readFileList(e.target.files, acceptBatchFile))
    e.target.value = ''
  }, [addFiles])

  // Exports can be several MB, so each is read once rather than on every render.
  const chatUpload = (file: ProjectFile): ChatUpload => {
    let upload = readUploads.current.get(file)
    if (!upload) {
      upload = readChatUpload(file.path, file.content)
      readUploads.current.set(file, upload)
    }
    return { ...upload, picked: picks.get(file) ?? upload.picked }
  }

  const badChats = (match: MatchedSubmission) =>
    match.status === 'ready' ? match.chatFiles.map(chatUpload).filter(u => u.problem) : []
  const mustPick = (match: MatchedSubmission) =>
    match.status === 'ready' && badChats(match).length === 0 && match.chatFiles.some(f => needsPick(chatUpload(f)))
  const canImport = (match: MatchedSubmission) =>
    match.status === 'ready' && badChats(match).length === 0 && !mustPick(match)

  // Remove a file
  const removeFile = (path: string) => {
    setFiles(prev => prev.filter(f => f.path !== path))
  }

  // Import all matched submissions using batch API
  const handleImportAll = async () => {
    const readyMatches = matches.filter(canImport)
    if (readyMatches.length === 0) return

    setImporting(true)

    try {
      const submissionsData = readyMatches.map(match => ({
        studentName: match.studentName,
        chatExports: match.chatFiles.map(f => pickedContent(chatUpload(f))),
        finalCode: match.codeFiles.length > 0 ? bundleProject(match.codeFiles).code : null,
      }))

      const res = await fetch(`/api/assignments/${assignmentId}/batch-import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ submissions: submissionsData }),
      })

      if (res.ok) {
        const data = await res.json()

        readyMatches.forEach((m, i) => {
          if (data.results?.[i]?.success) importedKeys.current.add(m.row.key)
        })

        // Update match statuses based on results
        setMatches(prev =>
          prev.map(m => {
            // By position, not name: two students can share one, and one may still be waiting.
            const result = data.results?.[readyMatches.indexOf(m)] as { success: boolean; error?: string } | undefined
            if (result) {
              return {
                ...m,
                status: result.success ? 'imported' as const : 'error' as const,
                errorMessage: result.error,
              }
            }
            return m
          })
        )

        setImportResults({ success: data.success, failed: data.failed })
      } else {
        const data = await res.json()
        // Mark all as error
        setMatches(prev =>
          prev.map(m =>
            readyMatches.includes(m)
              ? { ...m, status: 'error' as const, errorMessage: data.error || 'Batch import failed' }
              : m
          )
        )
        setImportResults({ success: 0, failed: readyMatches.length })
      }
    } catch {
      // Mark all as error
      setMatches(prev =>
        prev.map(m =>
          readyMatches.includes(m)
            ? { ...m, status: 'error' as const, errorMessage: 'Network error' }
            : m
        )
      )
      setImportResults({ success: 0, failed: readyMatches.length })
    }

    setImporting(false)
  }

  const readyCount = matches.filter(canImport).length
  const pickCount = matches.filter(mustPick).length
  const reviewCount = matches.filter(m => m.status === 'needs_review').length
  const importedCount = matches.filter(m => m.status === 'imported').length
  const fixCount = matches.filter(
    m => m.status === 'missing_chat' || m.status === 'missing_code' || badChats(m).length > 0
  ).length
  const csv = parseBatchCsv(csvText)
  const unused = matches.length > 0 ? unusedFiles(matches, files) : []

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-accent/30 to-background">
      {/* Header */}
      <header className="border-b bg-card/80 backdrop-blur-sm sticky top-0 z-40">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" asChild>
              <Link href={`/assignments/${assignmentId}`} aria-label="Back to assignment">
                <ArrowLeft className="w-4 h-4" />
              </Link>
            </Button>
            <div>
              <h1 className="text-xl font-bold">Batch Import</h1>
              <p className="text-sm text-muted-foreground">
                {assignment?.name || 'Loading...'}
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Left Column - CSV & Files */}
          <div className="min-w-0 space-y-6">
            {/* CSV Input */}
            <Card className="border-0 shadow-lg">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <FileText className="w-4 h-4" />
                  CSV Mapping
                </CardTitle>
                <CardDescription>
                  Paste or upload a CSV with columns: student_name, chat_file, code_file (optional).
                  code_file can name a file, folder or zip; leave it blank to use a folder named after the student.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Textarea
                  aria-label="CSV mapping"
                  placeholder="student_name,chat_file,code_file&#10;John Smith,john_chat.json,john_code.html&#10;Jane Doe,jane_chat.json,jane_code.html"
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  rows={6}
                  className="font-mono text-sm"
                />
                <div className="flex items-center gap-2">
                  <FilePicker
                    accept=".csv"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) {
                        file.text().then(setCsvText)
                      }
                    }}
                  >
                    <Button variant="outline" size="sm" asChild>
                      <span>
                        <Upload className="w-4 h-4 mr-2" />
                        Upload CSV
                      </span>
                    </Button>
                  </FilePicker>
                </div>
                <div role="status" className="text-sm text-destructive empty:hidden">
                  {csv.problem}
                  {csv.badLines.length > 0 && (
                    <>
                      <p className="font-medium">Left out {count(csv.badLines.length, 'line')} of the CSV</p>
                      <ul className="mt-1 max-h-32 space-y-1 overflow-y-auto text-xs">
                        {csv.badLines.map(({ line, reason }) => (
                          <li key={line} className="[overflow-wrap:anywhere]">Line {line}: {reason}</li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* File Drop Zone */}
            <Card className="border-0 shadow-lg">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Upload className="w-4 h-4" />
                  Files ({files.length})
                </CardTitle>
                <CardDescription>
                  Drag and drop chat JSON files, code files, folders or zips here
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div
                  onDrop={handleFileDrop}
                  onDragOver={(e) => e.preventDefault()}
                  className="border-2 border-dashed rounded-lg p-8 text-center hover:border-primary hover:bg-accent/50 transition-colors cursor-pointer"
                >
                  <FilePicker multiple className="block" onChange={handleFileInput}>
                    <Upload className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">
                      Drop files here or click to browse
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Chat .json exports, code files, folders and .zip. Images and node_modules are skipped.
                    </p>
                  </FilePicker>
                  <FilePicker className="inline-block mt-3" onChange={handleFileInput} {...folderPickerProps}>
                    <Button variant="outline" size="sm" asChild>
                      <span className="cursor-pointer">
                        <FolderOpen className="w-4 h-4 mr-2" />
                        Choose folder
                      </span>
                    </Button>
                  </FilePicker>
                </div>

                <p role="status" className="mt-4 text-sm text-muted-foreground empty:hidden">{uploadNote}</p>

                <UploadReport skipped={skipped} />

                {files.length > 0 && (
                  <div className="mt-4 space-y-2 max-h-[200px] overflow-y-auto">
                    {files.map((file) => (
                      <div
                        key={file.path}
                        className="flex items-center justify-between p-2 bg-muted/50 rounded text-sm"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {file.path.endsWith('.json') ? (
                            <FileJson className="w-4 h-4 shrink-0 text-info" />
                          ) : (
                            <Code className="w-4 h-4 shrink-0 text-success" />
                          )}
                          <span className="truncate" title={file.path}>{file.path}</span>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 shrink-0"
                          aria-label={`Remove ${file.path}`}
                          onClick={() => removeFile(file.path)}
                        >
                          <X className="w-3 h-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Preview & Import */}
          <div className="min-w-0 space-y-6">
            {/* Preview Table */}
            <Card className="border-0 shadow-lg">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Users className="w-4 h-4" />
                      Preview ({matches.length} students)
                    </CardTitle>
                    <CardDescription>
                      Matched submissions ready for import
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap justify-end gap-2">
                    {reviewCount > 0 && (
                      <Badge variant="caution" className="whitespace-nowrap">{reviewCount} to review</Badge>
                    )}
                    {fixCount > 0 && (
                      <Badge variant="destructive" className="whitespace-nowrap">{fixCount} to fix</Badge>
                    )}
                    {pickCount > 0 && (
                      <Badge variant="caution" className="whitespace-nowrap">{pickCount} to choose</Badge>
                    )}
                    {readyCount > 0 && (
                      <Badge variant="success" className="whitespace-nowrap">{readyCount} ready</Badge>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {matches.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Users className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No matches yet</p>
                    <p className="text-xs">Add CSV mapping and upload files</p>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[400px] overflow-y-auto">
                    {matches.map((match, idx) => (
                      <div
                        key={idx}
                        className={`p-3 rounded-lg border ${
                          canImport(match)
                            ? 'bg-success-soft border-success-border'
                            : match.status === 'imported'
                            ? 'bg-info-soft border-info-border'
                            : match.status === 'error'
                            ? 'bg-destructive-soft border-destructive-border'
                            : 'bg-caution-soft border-caution-border'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-medium">{match.studentName}</span>
                          {mustPick(match) && (
                            <Badge variant="caution" className="text-xs">
                              <AlertTriangle className="w-3 h-3 mr-1" />
                              Choose chats
                            </Badge>
                          )}
                          {badChats(match).length > 0 && (
                            <Badge variant="destructive" className="text-xs">
                              <AlertTriangle className="w-3 h-3 mr-1" />
                              Can&apos;t read chat
                            </Badge>
                          )}
                          {canImport(match) && (
                            <Badge variant="success" className="text-xs">
                              <Check className="w-3 h-3 mr-1" />
                              Ready
                            </Badge>
                          )}
                          {match.status === 'imported' && (
                            <Badge variant="info" className="text-xs">
                              <Check className="w-3 h-3 mr-1" />
                              Imported
                            </Badge>
                          )}
                          {match.status === 'needs_review' && (
                            <Badge variant="caution" className="text-xs">
                              <AlertTriangle className="w-3 h-3 mr-1" />
                              Needs review
                            </Badge>
                          )}
                          {match.status === 'missing_chat' && (
                            <Badge variant="destructive" className="text-xs">
                              <AlertTriangle className="w-3 h-3 mr-1" />
                              Missing Chat
                            </Badge>
                          )}
                          {match.status === 'missing_code' && (
                            <Badge variant="caution" className="text-xs">
                              <AlertTriangle className="w-3 h-3 mr-1" />
                              Missing Code
                            </Badge>
                          )}
                          {match.status === 'error' && (
                            <Badge variant="destructive" className="text-xs">
                              <X className="w-3 h-3 mr-1" />
                              Error
                            </Badge>
                          )}
                        </div>
                        {(match.status === 'missing_chat' || match.status === 'missing_code') && (
                          <ul className="mb-2 space-y-1 text-xs [overflow-wrap:anywhere]">
                            {match.status === 'missing_chat' && !match.row.chatRef && (
                              <li>The CSV has no chat file for this student.</li>
                            )}
                            {[...match.missingChats, ...(match.missingCode ? [match.row.codeRef!] : [])].map(ref => (
                              <li key={ref}>{missingFileMessage(ref, skipped)}.</li>
                            ))}
                            <li>This row won&apos;t be imported until you fix this in the files or the CSV.</li>
                          </ul>
                        )}
                        {badChats(match).map(({ name, problem }) => (
                          <p key={name} className="mb-2 text-xs [overflow-wrap:anywhere]">
                            {name} can&apos;t be read. {problem}. This row won&apos;t be imported. Ask the
                            student for a new export, then upload it here.
                          </p>
                        ))}
                        {match.status === 'needs_review' && match.review && (
                          <p className="mb-2 text-xs break-words">
                            {match.review}. This row won&apos;t be imported. To settle it, put the
                            paths of this student&apos;s chat and code in the CSV, like jane_smith/conversations.json.
                          </p>
                        )}
                        <div className="text-xs text-muted-foreground space-y-1">
                          <div className="flex items-center gap-1">
                            <FileJson className="w-3 h-3" />
                            {match.chatFiles.length > 0
                              ? match.chatFiles.map(f => f.path).join(', ')
                              : match.status === 'needs_review'
                              ? 'Chat file not settled'
                              : 'No chat file found'}
                          </div>
                          <div className="flex items-center gap-1">
                            <Code className="w-3 h-3" />
                            {match.codeFiles.length === 0
                              ? 'No code file'
                              : match.codeFiles.length === 1
                              ? match.codeFiles[0].path
                              : `${match.codeFiles.length} files from ${commonFolder(match.codeFiles)}`}
                          </div>
                          {match.errorMessage && (
                            <div className="text-destructive">{match.errorMessage}</div>
                          )}
                        </div>
                        {match.status === 'ready' && match.chatFiles.map(file => {
                          const upload = chatUpload(file)
                          if (upload.problem) return null
                          return (
                            <div key={file.path} className="mt-2">
                              <ConversationPicker
                                fileName={file.path}
                                listing={upload.listing}
                                picked={upload.picked}
                                onChange={picked => setPicks(prev => new Map(prev).set(file, picked))}
                                disabled={importing}
                              />
                            </div>
                          )
                        })}
                      </div>
                    ))}
                  </div>
                )}
                {unused.length > 0 && (
                  <div className="mt-4 rounded-lg border border-caution-border bg-caution-soft p-3 text-sm text-caution">
                    <p className="flex items-start gap-2 font-medium">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      {count(unused.length, "uploaded file isn't", "uploaded files aren't")} matched to any student
                    </p>
                    <p className="mt-1 text-xs">These won&apos;t be imported. Check that every student is in the CSV, and that it names every chat file you want.</p>
                    <ul className="mt-2 max-h-32 space-y-0.5 overflow-y-auto text-xs">
                      {unused.map(f => (
                        <li key={f.path} className="[overflow-wrap:anywhere]">{f.path}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Import Button */}
            <Card className="border-0 shadow-lg">
              <CardContent className="pt-6">
                {importResults && (
                  <div role="status" className="mb-4 p-4 rounded-lg bg-muted/50">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Import Complete</span>
                      <div className="space-x-2">
                        <Badge variant="success">{importResults.success} imported</Badge>
                        {importResults.failed > 0 && (
                          <Badge variant="destructive">{importResults.failed} failed</Badge>
                        )}
                      </div>
                    </div>
                    {importedCount < matches.length && (
                      <p className="mt-2 text-sm">
                        {count(matches.length - importedCount, "student isn't", "students aren't")} imported yet. The
                        list above says why. You can fix those and import again; the rest stay imported.
                      </p>
                    )}
                  </div>
                )}

                <div className="flex gap-3">
                  <Button
                    onClick={handleImportAll}
                    disabled={readyCount === 0 || importing}
                    className="flex-1 bg-primary text-primary-foreground"
                  >
                    {importing ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Importing...
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4 mr-2" />
                        Import All ({readyCount})
                      </>
                    )}
                  </Button>
                  {importedCount > 0 && (
                    <Button asChild variant="outline">
                      <Link href={`/assignments/${assignmentId}`}>
                        View Submissions
                      </Link>
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  )
}

// Folder the matched files share, for the preview summary
function commonFolder(files: ProjectFile[]): string {
  const dirs = files.map(f => f.path.slice(0, -basename(f.path).length - 1))
  return dirs.reduce((a, b) => {
    while (a && b !== a && !b.startsWith(`${a}/`)) a = a.slice(0, Math.max(a.lastIndexOf('/'), 0))
    return a
  }) || 'the upload'
}
