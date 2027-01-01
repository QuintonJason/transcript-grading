import { Label } from '@/components/ui/label'
import { COPIED_CODE_LIMIT, COPIED_CODE_PERCENT } from '@/lib/scorer/rubric'

interface AiCodeSettingProps {
  allowed: boolean
  onChange: (allowed: boolean) => void
}

/** Whether this assignment accepts code the AI wrote, which turns off the limit on copied code. */
export function AiCodeSetting({ allowed, onChange }: AiCodeSettingProps) {
  return (
    <div className="flex items-start gap-3 border-t pt-4">
      <input
        type="checkbox"
        id="allow-ai-code"
        aria-describedby="allow-ai-code-help"
        checked={allowed}
        onChange={e => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 rounded border-input accent-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      />
      <div className="space-y-1">
        <Label htmlFor="allow-ai-code" className="cursor-pointer">
          Students may submit code the AI wrote
        </Label>
        <p id="allow-ai-code-help" className="text-xs text-muted-foreground">
          When this is off, the suggested score can&apos;t go above {COPIED_CODE_LIMIT}% if {COPIED_CODE_PERCENT}% or
          more of the final code matches the AI&apos;s. Your own grade is never limited.
        </p>
      </div>
    </div>
  )
}
