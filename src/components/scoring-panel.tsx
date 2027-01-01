'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Save, RotateCcw, AlertCircle, EyeOff } from 'lucide-react'
import { COPIED_CODE_LIMIT, interpretScore, needsOverrideReason, totalRubricWeight, weakDimensions } from '@/lib/scorer/rubric'
import type { DimensionScores, RubricConfig, SuggestedDimensionScores } from '@/lib/db/schema'

interface ScoringPanelProps {
  /** Whether the teacher has graded this yet. Until then the suggestion isn't shown or used anywhere here. */
  showSuggestion: boolean
  suggestedScore: number | null
  suggestedDimensionScores: SuggestedDimensionScores | null
  /** The share of copied code, when it limited the suggestion. */
  limitedByCopying: number | null
  currentScore: number | null
  currentDimensionScores: DimensionScores | null
  rubricConfig: RubricConfig
  teacherNotes: string | null
  onSave: (data: { finalScore: number; dimensionScores: DimensionScores; teacherNotes: string }) => Promise<void>
  className?: string
}

export const DIMENSION_LABELS: Record<keyof DimensionScores, string> = {
  problemArticulation: 'Problem Articulation',
  iterationQuality: 'Iteration Quality',
  criticalEvaluation: 'Critical Evaluation',
  codeReviewEngagement: 'Code Review Engagement',
  debuggingProcess: 'Debugging Process',
  independenceShown: 'Independence Shown',
}

const DIMENSIONS = Object.keys(DIMENSION_LABELS) as Array<keyof DimensionScores>

/** Keys that move a slider. Pressing one counts as answering, even at 0 where nothing moves. */
const SLIDER_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown']

export function ScoringPanel({
  showSuggestion,
  suggestedScore: storedSuggestion,
  suggestedDimensionScores: storedDimensionSuggestions,
  limitedByCopying,
  currentScore,
  currentDimensionScores,
  rubricConfig,
  teacherNotes: initialNotes,
  onSave,
  className,
}: ScoringPanelProps) {
  const suggestedScore = showSuggestion ? storedSuggestion : null
  const suggestedDimensionScores = showSuggestion ? storedDimensionSuggestions : null

  // Nothing is filled in for the teacher: a default would be one more number to anchor on.
  const [entered, setEntered] = useState<Partial<DimensionScores>>(currentDimensionScores ?? {})
  const [notes, setNotes] = useState(initialNotes || '')
  const [saving, setSaving] = useState(false)

  // Calculate weighted total
  const calculateTotal = (scores: DimensionScores) => {
    const weightedSum =
      (scores.problemArticulation * rubricConfig.problemArticulation) +
      (scores.iterationQuality * rubricConfig.iterationQuality) +
      (scores.criticalEvaluation * rubricConfig.criticalEvaluation) +
      (scores.codeReviewEngagement * rubricConfig.codeReviewEngagement) +
      (scores.debuggingProcess * rubricConfig.debuggingProcess) +
      (scores.independenceShown * rubricConfig.independenceShown)
    return Math.round(weightedSum / totalRubricWeight(rubricConfig))
  }

  const unset = DIMENSIONS.filter(key => entered[key] === undefined).length
  const dimensionScores = unset === 0 ? (entered as DimensionScores) : null
  const totalScore = dimensionScores && calculateTotal(dimensionScores)
  const interpretation = totalScore === null ? null : interpretScore(totalScore)
  const weak = dimensionScores ? weakDimensions(dimensionScores, rubricConfig) : []
  const reasonRequired = totalScore !== null && needsOverrideReason(totalScore, suggestedScore) && !notes.trim()
  const gap = totalScore !== null && suggestedScore !== null ? totalScore - Math.round(suggestedScore) : 0

  const leftOut = suggestedDimensionScores
    ? DIMENSIONS.filter(key => suggestedDimensionScores[key] === null && rubricConfig[key] > 0)
    : []

  const handleDimensionChange = (key: keyof DimensionScores, value: number[]) => {
    setEntered(prev => ({ ...prev, [key]: value[0] }))
  }

  // An untouched slider sits at 0, so choosing 0 doesn't change its value.
  const confirmDimension = (key: keyof DimensionScores) => {
    setEntered(prev => (prev[key] === undefined ? { ...prev, [key]: 0 } : prev))
  }

  const handleReset = () => {
    if (suggestedDimensionScores) {
      // A dimension with no suggestion keeps the teacher's own score.
      const suggested = Object.entries(suggestedDimensionScores).filter(([, score]) => score !== null)
      setEntered(prev => ({ ...prev, ...Object.fromEntries(suggested) }))
    }
  }

  const handleSave = async () => {
    if (reasonRequired || totalScore === null || !dimensionScores) return
    setSaving(true)
    try {
      await onSave({
        finalScore: totalScore,
        dimensionScores,
        teacherNotes: notes,
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-base">Scoring</CardTitle>
            <CardDescription>
              {currentScore === null
                ? 'Not yet graded'
                : currentDimensionScores
                  ? 'Graded'
                  : 'Graded before the transcript arrived'}
            </CardDescription>
          </div>
          {suggestedScore !== null && (
            <Badge variant="outline">
              Suggested: {Math.round(suggestedScore)}%
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {!showSuggestion && (
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <EyeOff className="w-4 h-4 mt-0.5 shrink-0" />
            Score the work yourself first. The app&apos;s suggestion appears after you save.
          </p>
        )}

        {suggestedDimensionScores && suggestedScore === null && (
          <p className="text-sm text-muted-foreground">
            Not enough in the chat to suggest a score. That says nothing about the work itself.
          </p>
        )}
        {suggestedScore !== null && limitedByCopying !== null && (
          <p className="flex items-start gap-2 text-sm text-warning">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>
              {limitedByCopying}% of the final code matches the AI&apos;s, so the suggestion can&apos;t go above{' '}
              {COPIED_CODE_LIMIT}%. If this assignment allows that, change it in Assignment Settings.
            </span>
          </p>
        )}
        {suggestedScore !== null && leftOut.length > 0 && (
          <p className="text-xs text-muted-foreground">
            The suggestion leaves out {leftOut.map(key => DIMENSION_LABELS[key]).join(', ')}, because the chat shows
            nothing to score {leftOut.length === 1 ? 'it' : 'them'} on.
          </p>
        )}

        {/* Total Score */}
        <div className="text-center p-4 rounded-lg bg-gradient-to-br from-accent to-accent/60 border border-primary/20">
          <div className="text-4xl font-bold text-primary">{totalScore === null ? '—' : `${totalScore}%`}</div>
          {interpretation ? (
            <>
              <div className={`text-sm font-medium ${interpretation.color}`}>
                {interpretation.label}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {interpretation.description}
              </p>
            </>
          ) : (
            <p className="text-xs text-muted-foreground mt-1" role="status">
              {unset} of {DIMENSIONS.length} scores left to set
            </p>
          )}
          {weak.length > 0 && (
            <p className="text-xs font-medium text-warning mt-1">
              {/* Not "held back by": at a 10% weight a weak dimension may cost only a few points. */}
              Low score in:{' '}
              {weak.map(key => `${DIMENSION_LABELS[key]} (${entered[key]}%)`).join(', ')}
            </p>
          )}
        </div>

        <Separator />

        {/* Dimension Scores */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <Label className="text-sm font-medium">Dimension Scores</Label>
            {suggestedDimensionScores && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleReset}
                className="h-7 text-xs"
              >
                <RotateCcw className="w-3 h-3 mr-1" />
                Reset to Suggested
              </Button>
            )}
          </div>

          {DIMENSIONS.map((key) => (
            <div key={key} className="space-y-1">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{DIMENSION_LABELS[key]}</span>
                {entered[key] === undefined ? (
                  <span className="text-muted-foreground">Not set</span>
                ) : (
                  <span className="font-medium tabular-nums w-12 text-right">{entered[key]}%</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground w-6">
                  {rubricConfig[key]}%
                </span>
                <Slider
                  aria-label={DIMENSION_LABELS[key]}
                  aria-valuetext={entered[key] === undefined ? 'Not set' : `${entered[key]}%`}
                  value={[entered[key] ?? 0]}
                  onValueChange={(v) => handleDimensionChange(key, v)}
                  onPointerUp={() => confirmDimension(key)}
                  onKeyDown={(e) => {
                    if (SLIDER_KEYS.includes(e.key)) confirmDimension(key)
                  }}
                  max={100}
                  step={5}
                  className="flex-1"
                />
              </div>
            </div>
          ))}
        </div>

        <Separator />

        {/* Teacher Notes */}
        <div className="space-y-2">
          <Label htmlFor="notes">Teacher Notes</Label>
          <Textarea
            id="notes"
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value)
            }}
            placeholder="Add notes about this submission..."
            rows={3}
          />
          {reasonRequired && (
            <p className="flex items-start gap-1 text-xs text-warning">
              <AlertCircle className="w-3.5 h-3.5 mt-px shrink-0" />
              Your grade is {Math.abs(gap)} points {gap > 0 ? 'above' : 'below'} the suggestion. Say why
              in your notes; it&apos;s recorded with the grade.
            </p>
          )}
        </div>

        {/* Save Button */}
        <Button
          onClick={handleSave}
          disabled={saving || reasonRequired || unset > 0}
          className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
        >
          <Save className="w-4 h-4 mr-2" />
          {saving ? 'Saving...' : currentScore !== null ? 'Update Grade' : 'Save Grade'}
        </Button>
      </CardContent>
    </Card>
  )
}
