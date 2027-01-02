'use client'

import { useState, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { FilePicker } from '@/components/ui/file-picker'
import { Badge } from '@/components/ui/badge'
import { MessageSquarePlus, Upload, AlertCircle, CheckCircle, X, FileJson, Loader2 } from 'lucide-react'
import { ConversationPicker } from '@/components/conversation-picker'
import { UploadReport } from '@/components/upload-report'
import { readChatFiles } from '@/lib/upload/chat-files'
import { needsPick, pickedContent, type ChatUpload } from '@/lib/upload/conversations'
import type { SkippedFile } from '@/lib/upload/project-bundle'
import { formatDateTime } from '@/lib/utils'
import type { Submission } from '@/lib/db/schema'

interface TranscriptRequestPanelProps {
  submissionId: number
  transcriptStatus: Submission['transcriptStatus']
  transcriptRequestedAt: string | null
  onUpdated: (updated: Submission) => void
  className?: string
}

// Drives the code_only -> chat workflow: mark a transcript requested, then upload it via POST /add-transcript to upgrade.
export function TranscriptRequestPanel({
  submissionId,
  transcriptStatus,
  transcriptRequestedAt,
  onUpdated,
  className,
}: TranscriptRequestPanelProps) {
  const [marking, setMarking] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [files, setFiles] = useState<ChatUpload[]>([])
  const [badFiles, setBadFiles] = useState<SkippedFile[]>([])
  const [error, setError] = useState('')

  const handleMarkRequested = async () => {
    setMarking(true)
    setError('')
    try {
      const res = await fetch(`/api/submissions/${submissionId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcriptStatus: 'requested' }),
      })
      if (!res.ok) throw new Error()
      onUpdated(await res.json())
    } catch {
      setError('Failed to mark the transcript as requested')
    } finally {
      setMarking(false)
    }
  }

  const handleUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = Array.from(e.target.files ?? [])
    // Reset the input, so the same file can be chosen again once it's fixed.
    e.target.value = ''
    if (list.length === 0) return

    setError('')
    setBadFiles([])
    const { uploads, failed } = await readChatFiles(list)
    setFiles(prev => [...prev, ...uploads])
    setBadFiles(failed)
  }, [])

  const mustPick = files.some(needsPick)

  const handleSubmitTranscript = async () => {
    setUploading(true)
    setError('')
    try {
      const res = await fetch(`/api/submissions/${submissionId}/add-transcript`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatExports: files.map(pickedContent) }),
      }).catch(() => {
        throw new Error("Couldn't reach the app, so nothing was saved. Check that it's running, then try again.")
      })

      // An expired session redirects to the login page.
      if (res.redirected) {
        throw new Error("You're signed out, so nothing was saved. Sign in from another tab, then try again here.")
      }
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        throw new Error(data?.error || "The transcript couldn't be saved. Try again.")
      }
      onUpdated(await res.json())
    } catch (err) {
      setError(err instanceof Error ? err.message : "The transcript couldn't be saved. Try again.")
    } finally {
      setUploading(false)
    }
  }

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">Transcript</CardTitle>
          {transcriptStatus === 'requested' ? (
            <Badge variant="warning" className="text-xs">Requested</Badge>
          ) : (
            <Badge variant="outline" className="text-xs">Not requested</Badge>
          )}
        </div>
        <CardDescription>
          No chat export exists for this submission. Ask the student for one, then add
          it here to upgrade this submission onto the full collaboration rubric.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {transcriptStatus === 'requested' && transcriptRequestedAt && (
          <p className="text-xs text-muted-foreground">
            Requested {formatDateTime(transcriptRequestedAt)}
          </p>
        )}

        {transcriptStatus !== 'requested' && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full"
            onClick={handleMarkRequested}
            disabled={marking}
          >
            {marking ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <MessageSquarePlus className="w-4 h-4 mr-2" />
            )}
            Mark transcript requested
          </Button>
        )}

        {files.length > 0 && (
          <div className="space-y-2">
            {files.map((file, index) => (
              <div
                key={index}
                className={`p-2 border rounded-lg text-sm space-y-2 ${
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
                    <span className="min-w-0 break-words font-medium">{file.name}</span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    aria-label={`Remove ${file.name}`}
                    onClick={() => setFiles(prev => prev.filter((_, i) => i !== index))}
                  >
                    <X className="w-3.5 h-3.5" />
                  </Button>
                </div>
                <ConversationPicker
                  fileName={file.name}
                  listing={file.listing}
                  picked={file.picked}
                  onChange={picked => setFiles(prev => prev.map((f, i) => (i === index ? { ...f, picked } : f)))}
                  disabled={uploading}
                />
              </div>
            ))}
          </div>
        )}

        <div>
          <FilePicker
            accept=".json,application/json"
            multiple
            className="block rounded-lg"
            onChange={handleUpload}
          >
            <div className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-4 text-center hover:border-primary hover:bg-accent/50 transition-colors cursor-pointer">
              <FileJson className="w-5 h-5 mx-auto mb-1 text-muted-foreground" />
              <p className="text-xs font-medium">Upload chat export (JSON)</p>
            </div>
          </FilePicker>
          <div role="alert">
            <UploadReport skipped={badFiles} />
          </div>
        </div>

        {files.length > 0 && (
          <Button
            type="button"
            size="sm"
            className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
            onClick={handleSubmitTranscript}
            disabled={uploading || mustPick}
          >
            {uploading ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Upload className="w-4 h-4 mr-2" />
            )}
            {uploading ? 'Scoring...' : 'Add transcript & upgrade grading'}
          </Button>
        )}

        {mustPick && (
          <p className="text-xs text-muted-foreground">Choose which conversations to save first.</p>
        )}

        {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      </CardContent>
    </Card>
  )
}
