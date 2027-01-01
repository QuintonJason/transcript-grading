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
import { basename, bundleProject, type ProjectFile } from '@/lib/upload/project-bundle'
import { acceptBatchFile, matchBatch, type BatchRow } from '@/lib/upload/batch-match'
import { needsPick, pickedContent, readChatUpload, type ChatUpload } from '@/lib/upload/conversations'
import { readDataTransfer, readFileList } from '@/lib/upload/read-upload'

// Not in React's input typings, but supported by every current browser.
const folderPickerProps = { webkitdirectory: '' } as React.InputHTMLAttributes<HTMLInputElement>

interface MatchedSubmission {
  studentName: string
  chatFiles: ProjectFile[]
  codeFiles: ProjectFile[]
  status: 'ready' | 'needs_review' | 'missing_chat' | 'missing_code' | 'imported' | 'error'
  errorMessage?: string
  reviewReason?: string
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

    const lines = csvText.trim().split('\n')
    if (lines.length < 2) {
      setMatches([])
      return
    }

    // Parse header
    const header = lines[0].toLowerCase().split(',').map(h => h.trim())
    const nameIdx = header.findIndex(h => h.includes('student') || h.includes('name'))
    const chatIdx = header.findIndex(h => h.includes('chat'))
    const codeIdx = header.findIndex(h => h.includes('code'))

    if (nameIdx === -1 || chatIdx === -1) {
      setMatches([])
      return
    }

    // Parse rows
    const rows: BatchRow[] = []
    for (let i = 1; i < lines.length; i++) {
      const cols = parseCSVLine(lines[i])
      if (cols.length > Math.max(nameIdx, chatIdx)) {
        rows.push({
          studentName: cols[nameIdx]?.trim() || '',
          chatRef: cols[chatIdx]?.trim() || '',
          codeRef: codeIdx !== -1 ? cols[codeIdx]?.trim() : undefined,
        })
      }
    }

    // Match with uploaded files
    const named = rows.filter(row => row.studentName)
    const matched: MatchedSubmission[] = matchBatch(named, files).map((match, i) => {
      const { chatFiles, codeFiles, missingCode, review } = match

      let status: MatchedSubmission['status'] = 'ready'
      if (review) status = 'needs_review'
      else if (chatFiles.length === 0) status = 'missing_chat'
      else if (missingCode) status = 'missing_code'

      return { studentName: named[i].studentName, chatFiles, codeFiles, status, reviewReason: review ?? undefined }
    })

    setMatches(matched)
  }, [csvText, files])

  // Re-match when CSV or files change
  useEffect(() => {
    parseCsvAndMatch()
  }, [parseCsvAndMatch])

  // Folders and zips arrive as many files; a re-upload replaces files at the same path.
  const addFiles = useCallback(async (read: Promise<{ files: ProjectFile[] }>) => {
    try {
      const { files: newFiles } = await read
      setFiles(prev => {
        const byPath = new Map(prev.map(f => [f.path, f]))
        newFiles.forEach(f => byPath.set(f.path, f))
        return Array.from(byPath.values())
      })
    } catch (e) {
      console.error('Error reading upload:', e)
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

  const mustPick = (match: MatchedSubmission) =>
    match.status === 'ready' && match.chatFiles.some(f => needsPick(chatUpload(f)))
  const canImport = (match: MatchedSubmission) => match.status === 'ready' && !mustPick(match)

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
          <div className="space-y-6">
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
          <div className="space-y-6">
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
                      <Badge variant="caution">{reviewCount} to review</Badge>
                    )}
                    {pickCount > 0 && (
                      <Badge variant="caution">{pickCount} to choose</Badge>
                    )}
                    {readyCount > 0 && (
                      <Badge variant="success">{readyCount} ready</Badge>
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
                        {match.reviewReason && (
                          <p className="mb-2 text-xs break-words">
                            {match.reviewReason}. This row won&apos;t be imported. To settle it, put the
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
              </CardContent>
            </Card>

            {/* Import Button */}
            <Card className="border-0 shadow-lg">
              <CardContent className="pt-6">
                {importResults && (
                  <div className="mb-4 p-4 rounded-lg bg-muted/50">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Import Complete</span>
                      <div className="space-x-2">
                        <Badge variant="success">{importResults.success} imported</Badge>
                        {importResults.failed > 0 && (
                          <Badge variant="destructive">{importResults.failed} failed</Badge>
                        )}
                      </div>
                    </div>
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

// Helper function to parse CSV lines (handles quoted values)
function parseCSVLine(line: string): string[] {
  const result: string[] = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    if (char === '"') {
      inQuotes = !inQuotes
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim())
      current = ''
    } else {
      current += char
    }
  }
  result.push(current.trim())
  return result
}
