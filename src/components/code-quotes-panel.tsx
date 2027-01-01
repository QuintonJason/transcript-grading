import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { AlertTriangle } from 'lucide-react'
import { quotedEvidence } from '@/lib/analyzer/code-smell'
import type { CodeSmellSignalResult } from '@/lib/db/schema'

interface CodeQuotesPanelProps {
  /** Null when the code hasn't been checked yet. */
  signals: CodeSmellSignalResult[] | null
  className?: string
}

/**
 * Comments and phrases quoted from a code-only submission, as something to ask the
 * student about. No score or rating: tidy student work can look the same.
 */
export function CodeQuotesPanel({ signals, className }: CodeQuotesPanelProps) {
  const groups = quotedEvidence(signals ?? [])

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Quotes to Ask About</CardTitle>
        <CardDescription>
          Comments and phrases from the code that often appear in AI-written pages.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {signals === null ? (
          <p className="text-sm text-muted-foreground">Not checked yet. Use Recompute to check the code.</p>
        ) : groups.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nothing to quote. That doesn&apos;t show who wrote the code.
          </p>
        ) : (
          <>
            {groups.map(group => (
              <div key={group.id} className="space-y-2">
                <h3 className="text-sm font-medium">{group.label}</h3>
                <ul className="space-y-2">
                  {group.quotes.map((quote, i) => (
                    <li
                      key={i}
                      className="border-l-2 pl-2 text-xs italic text-muted-foreground [overflow-wrap:anywhere]"
                    >
                      &ldquo;{quote}&rdquo;
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <div className="flex items-start gap-2 rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
              <span>
                These aren&apos;t proof that AI wrote the code, and students write this way too. Don&apos;t base
                a grade or a misconduct finding on them. Use them to ask the student how they made it.
              </span>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
