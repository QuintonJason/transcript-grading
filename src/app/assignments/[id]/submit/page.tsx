'use client'

import { useState, useCallback } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { FilePicker } from '@/components/ui/file-picker'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { CodeUpload } from '@/components/code-upload'
import { ConversationPicker } from '@/components/conversation-picker'
import { UploadReport } from '@/components/upload-report'
import { readChatFiles } from '@/lib/upload/chat-files'
import { needsPick, pickedContent, type ChatUpload } from '@/lib/upload/conversations'
import type { SkippedFile } from '@/lib/upload/project-bundle'
import {
  ArrowLeft,
  Upload,
  FileJson,
  FileCode,
  X,
  AlertCircle,
  CheckCircle,
  ShieldAlert
} from 'lucide-react'
import type { SubmissionMode } from '@/lib/db/schema'

export default function SubmitPage() {
  const router = useRouter()
  const params = useParams()
  const assignmentId = params.id

  const [submissionMode, setSubmissionMode] = useState<SubmissionMode>('chat')
  const [studentName, setStudentName] = useState('')
  const [chatFiles, setChatFiles] = useState<ChatUpload[]>([])
  const [badChatFiles, setBadChatFiles] = useState<SkippedFile[]>([])
  const [codeContent, setCodeContent] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleChatUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    // Reset the input, so the same file can be chosen again once it's fixed.
    e.target.value = ''
    if (files.length === 0) return

    setBadChatFiles([])
    const { uploads, failed } = await readChatFiles(files)
    setChatFiles(prev => [...prev, ...uploads])
    setBadChatFiles(failed)
  }, [])

  const removeChatFile = (index: number) => {
    setChatFiles(prev => prev.filter((_, i) => i !== index))
  }

  const pickConversations = (index: number, picked: number[]) => {
    setChatFiles(prev => prev.map((file, i) => (i === index ? { ...file, picked } : file)))
  }

  const mustPick = submissionMode === 'chat' && chatFiles.some(needsPick)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!studentName.trim()) {
      setError('Student name is required')
      return
    }

    if (submissionMode === 'code_only') {
      if (!codeContent.trim()) {
        setError('Code is required for a code-only submission')
        return
      }
    } else if (chatFiles.length === 0) {
      setError('At least one chat export is required')
      return
    } else if (mustPick) {
      setError('Choose which conversations to save from each chat file')
      return
    }

    setLoading(true)

    try {
      const res = await fetch(`/api/assignments/${assignmentId}/submissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          submissionMode === 'code_only'
            ? {
                studentName: studentName.trim(),
                submissionMode: 'code_only',
                finalCode: codeContent.trim(),
              }
            : {
                studentName: studentName.trim(),
                submissionMode: 'chat',
                chatExports: chatFiles.map(pickedContent),
                finalCode: codeContent.trim() || null,
              }
        ),
      }).catch(() => {
        throw new Error("Couldn't reach the app, so nothing was saved. Check that it's running, then submit again.")
      })

      // An expired session redirects to the login page.
      if (res.redirected) {
        throw new Error("You're signed out, so nothing was saved. Sign in from another tab, then submit again here.")
      }
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        throw new Error(data?.error || "The submission couldn't be saved. Try again.")
      }

      const submission = await res.json()
      router.push(`/assignments/${assignmentId}/submissions/${submission.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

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
              <h1 className="text-xl font-bold">Add Submission</h1>
              <p className="text-sm text-muted-foreground">Upload a student's chat export and code</p>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-3xl">
        <form onSubmit={handleSubmit}>
          {/* Student Info */}
          <Card className="border-0 shadow-lg mb-6">
            <CardHeader>
              <CardTitle>Student Information</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <Label htmlFor="studentName">Student Name *</Label>
                <Input
                  id="studentName"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="e.g., John Smith"
                  required
                />
              </div>
            </CardContent>
          </Card>

          {/* Submission Mode */}
          <Card className="border-0 shadow-lg mb-6">
            <CardHeader>
              <CardTitle id="submission-type">Submission Type</CardTitle>
              <CardDescription>
                Most assignments will have a chat transcript. Use code-only when the
                assignment never required one, or a student hasn&apos;t produced one yet.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div role="group" aria-labelledby="submission-type" className="grid sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  aria-pressed={submissionMode === 'chat'}
                  onClick={() => setSubmissionMode('chat')}
                  className={`text-left p-4 rounded-lg border-2 transition-colors ${
                    submissionMode === 'chat'
                      ? 'border-primary bg-primary/5'
                      : 'border-muted hover:border-primary/40'
                  }`}
                >
                  <div className="flex items-center gap-2 font-medium">
                    <FileJson className="w-4 h-4 text-primary" />
                    Chat transcript
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Score AI collaboration quality from the student&apos;s ChatGPT export.
                  </p>
                </button>
                <button
                  type="button"
                  aria-pressed={submissionMode === 'code_only'}
                  onClick={() => setSubmissionMode('code_only')}
                  className={`text-left p-4 rounded-lg border-2 transition-colors ${
                    submissionMode === 'code_only'
                      ? 'border-primary bg-primary/5'
                      : 'border-muted hover:border-primary/40'
                  }`}
                >
                  <div className="flex items-center gap-2 font-medium">
                    <ShieldAlert className="w-4 h-4 text-primary" />
                    Code only — no transcript
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Grade the code by hand. You can request a transcript from the student
                    and upgrade this submission later.
                  </p>
                </button>
              </div>
              {submissionMode === 'code_only' && (
                <div className="flex items-start gap-2 text-xs text-warning bg-warning-soft border border-warning-border rounded-lg p-3 mt-3">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>
                    The quotes this finds aren&apos;t proof of AI use. Use them to ask the student
                    about their process, not as a grade.
                  </span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Chat Export Upload */}
          {submissionMode === 'chat' && (
          <Card className="border-0 shadow-lg mb-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileJson className="w-5 h-5 text-primary" />
                Chat Export *
              </CardTitle>
              <CardDescription>
                Upload the ChatGPT JSON export file(s). Students can export their conversation from ChatGPT settings.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {/* Uploaded files */}
              {chatFiles.length > 0 && (
                <div className="space-y-2 mb-4">
                  {chatFiles.map((file, index) => (
                    <div
                      key={index}
                      className={`p-3 border rounded-lg space-y-2 ${
                        needsPick(file) ? 'bg-caution-soft border-caution-border' : 'bg-success-soft border-success-border'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          {needsPick(file) ? (
                            <AlertCircle className="w-4 h-4 shrink-0 text-caution" />
                          ) : (
                            <CheckCircle className="w-4 h-4 shrink-0 text-success" />
                          )}
                          <span className="min-w-0 break-words text-sm font-medium">{file.name}</span>
                          <Badge variant="outline" className="text-xs">JSON</Badge>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          aria-label={`Remove ${file.name}`}
                          onClick={() => removeChatFile(index)}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                      <ConversationPicker
                        fileName={file.name}
                        listing={file.listing}
                        picked={file.picked}
                        onChange={picked => pickConversations(index, picked)}
                        disabled={loading}
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* Upload area */}
              <FilePicker
                accept=".json,application/json"
                multiple
                className="block rounded-lg"
                onChange={handleChatUpload}
              >
                <div className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-8 text-center hover:border-primary hover:bg-accent/50 transition-colors cursor-pointer">
                  <Upload className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
                  <p className="text-sm font-medium">
                    {chatFiles.length > 0 ? 'Add more chat files' : 'Upload chat export'}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    JSON files from ChatGPT export
                  </p>
                </div>
              </FilePicker>
              <div role="alert">
                <UploadReport skipped={badChatFiles} />
              </div>
            </CardContent>
          </Card>
          )}

          {/* Code Submission */}
          <Card className="border-0 shadow-lg mb-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileCode className="w-5 h-5 text-primary" />
                Final Code *
              </CardTitle>
              <CardDescription>
                {submissionMode === 'code_only'
                  ? "Upload or paste the student's submitted code. Comments and phrases to ask about will be quoted from it."
                  : "Upload or paste the student's final submitted code. This will be compared against AI-generated code to assess independence."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <CodeUpload onBundle={setCodeContent} />
              <Textarea
                value={codeContent}
                onChange={(e) => setCodeContent(e.target.value)}
                placeholder="...or paste the student's final code here"
                rows={15}
                className="font-mono text-sm"
              />
            </CardContent>
          </Card>

          {error && (
            <div role="alert" className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 p-3 rounded-lg mb-6">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {mustPick && (
            <p className="mb-4 text-right text-sm text-muted-foreground">
              Choose which conversations to save before you submit.
            </p>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-4">
            <Button asChild variant="outline">
              <Link href={`/assignments/${assignmentId}`}>Cancel</Link>
            </Button>
            <Button
              type="submit"
              disabled={
                loading ||
                mustPick ||
                !studentName.trim() ||
                (submissionMode === 'code_only' ? !codeContent.trim() : chatFiles.length === 0)
              }
              className="bg-primary text-primary-foreground hover:bg-primary/90"
            >
              <Upload className="w-4 h-4 mr-2" />
              {loading ? 'Processing...' : 'Submit & Analyze'}
            </Button>
          </div>
        </form>
      </main>
    </div>
  )
}
