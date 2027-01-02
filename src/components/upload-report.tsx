import { AlertTriangle } from 'lucide-react'
import type { SkippedFile } from '@/lib/upload/project-bundle'

/**
 * Files an upload left out. Ones that went wrong are always listed, because a
 * student may be missing work; ones that are always skipped are folded away.
 */
export function UploadReport({ skipped }: { skipped: SkippedFile[] }) {
  const failed = skipped.filter(s => s.failed)
  const routine = skipped.filter(s => !s.failed)
  const reasons = Array.from(new Set(routine.map(s => s.reason)))

  return (
    <>
      {failed.length > 0 && (
        <div className="mt-4 rounded-lg border border-destructive-border bg-destructive-soft p-3 text-sm text-destructive">
          <p className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Couldn&apos;t use {count(failed.length, 'file')}
          </p>
          {/* Long lists scroll, so Tab has to reach this one. */}
          <ul
            tabIndex={0}
            aria-label="Files that couldn't be used"
            className="mt-2 max-h-48 space-y-2 overflow-y-auto rounded-sm text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {failed.map(({ path, reason }) => (
              <li key={path} className="[overflow-wrap:anywhere]">
                <span className="font-medium">{path}</span>
                <br />
                {reason}.
              </li>
            ))}
          </ul>
        </div>
      )}
      {routine.length > 0 && (
        <details className="mt-4 rounded-lg border p-3 text-sm">
          <summary className="cursor-pointer rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Skipped {count(routine.length, 'file or folder', 'files and folders')} the app doesn&apos;t use
          </summary>
          <div className="mt-3 max-h-48 space-y-3 overflow-y-auto text-xs">
            {reasons.map(reason => (
              <div key={reason}>
                <p className="font-medium">{reason}</p>
                <ul className="mt-1 space-y-0.5 text-muted-foreground">
                  {routine.filter(s => s.reason === reason).map(({ path }) => (
                    <li key={path} className="[overflow-wrap:anywhere]">{path}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </details>
      )}
    </>
  )
}

export function count(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`
}
