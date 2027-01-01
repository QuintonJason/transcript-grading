/**
 * Rubric Scorer
 *
 * Calculates suggested scores based on computed metrics
 * and rubric configuration.
 */

import { ComputedMetrics, RubricConfig, DimensionScores, SuggestedDimensionScores } from '../db/schema'
import { HighlightSummary } from '../analyzer/highlighter'
import { ModificationAnalysis } from '../analyzer/code-extractor'

/**
 * Default rubric weights (total = 100)
 */
export const DEFAULT_RUBRIC_CONFIG: RubricConfig = {
  problemArticulation: 20,
  iterationQuality: 20,
  criticalEvaluation: 20,
  codeReviewEngagement: 20,
  debuggingProcess: 10,
  independenceShown: 10,
}

/** The six dimensions every rubric must weight. */
export const RUBRIC_DIMENSIONS = [
  'problemArticulation',
  'iterationQuality',
  'criticalEvaluation',
  'codeReviewEngagement',
  'debuggingProcess',
  'independenceShown',
] as const

export type RubricValidation =
  | { ok: true; value: RubricConfig }
  | { ok: false; error: string }

/**
 * Validates a rubric config from an untrusted source.
 *
 * The weights are a divisor in calculateTotalScore, so a config that sums to
 * zero would turn every score into NaN. Reject it at the boundary instead.
 */
export function validateRubricConfig(input: unknown): RubricValidation {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return { ok: false, error: 'Rubric config must be an object' }
  }

  const record = input as Record<string, unknown>
  const value = {} as RubricConfig

  for (const dimension of RUBRIC_DIMENSIONS) {
    const weight = record[dimension]
    if (typeof weight !== 'number' || !Number.isFinite(weight)) {
      return { ok: false, error: `Weight for ${dimension} must be a finite number` }
    }
    if (weight < 0 || weight > 100) {
      return { ok: false, error: `Weight for ${dimension} must be between 0 and 100` }
    }
    value[dimension] = weight
  }

  const total = RUBRIC_DIMENSIONS.reduce((sum, d) => sum + value[d], 0)
  if (total <= 0) {
    return { ok: false, error: 'Rubric weights must add up to more than 0' }
  }

  if (record.allowAiCode !== undefined && typeof record.allowAiCode !== 'boolean') {
    return { ok: false, error: 'allowAiCode must be true or false' }
  }
  if (record.allowAiCode) value.allowAiCode = true

  return { ok: true, value }
}

/** What the weights add up to. Not every rubric setting is a weight. */
export function totalRubricWeight(rubric: RubricConfig): number {
  return RUBRIC_DIMENSIONS.reduce((sum, d) => sum + rubric[d], 0)
}

/**
 * Whether two rubrics would score a submission the same.
 *
 * Assignment rubrics are editable after grading, so a stored suggested score can
 * silently stop matching the weights shown next to it. Comparing the snapshot the
 * score was computed with against the assignment's current rubric is what makes
 * that visible.
 */
export function rubricsMatch(a: RubricConfig | null, b: RubricConfig | null): boolean {
  if (!a || !b) return false
  return !!a.allowAiCode === !!b.allowAiCode && RUBRIC_DIMENSIONS.every(dimension => a[dimension] === b[dimension])
}

/**
 * Parse a stored rubric snapshot, returning null if it is absent or unusable.
 *
 * Submissions imported before snapshots were recorded have none, which reads as
 * "unknown" rather than "matching".
 */
export function parseRubricSnapshot(stored: string | null | undefined): RubricConfig | null {
  if (!stored) return null
  try {
    const validated = validateRubricConfig(JSON.parse(stored))
    return validated.ok ? validated.value : null
  } catch {
    return null
  }
}

/**
 * Scoring context - all the data needed to compute scores
 */
export interface ScoringContext {
  metrics: ComputedMetrics
  highlights: HighlightSummary
  codeModification?: ModificationAnalysis
  rubricConfig: RubricConfig
}

/** From this share of the final code matching the AI's, the work counts as the AI's. */
export const COPIED_CODE_PERCENT = 80

/**
 * The highest suggestion for copied code. Independence alone is a tenth of the
 * default rubric, so a pasted page with the right words around it outscored every
 * student who wrote their own.
 */
export const COPIED_CODE_LIMIT = 40

/** Whether the limit applies, given the rounded share of the final code that matches the AI's. */
export function isCopiedCodeLimited(aiPercent: number | null | undefined, rubric: RubricConfig | null): boolean {
  return !rubric?.allowAiCode && (aiPercent ?? 0) >= COPIED_CODE_PERCENT
}

/**
 * Whether the AI did a real share of the work: it was asked for a whole feature,
 * or most of the final code is its own.
 *
 * This decides what missing evidence means. Never asking for a review matters when
 * the AI wrote the page. From someone who wrote it alone it says nothing, and
 * scoring it low put the most independent students beside those who pasted.
 */
function handedOverWork({ metrics, codeModification }: ScoringContext): boolean {
  return (metrics.delegationCount ?? 0) > 0 || Math.round(codeModification?.verbatimPercentage ?? 0) >= COPIED_CODE_PERCENT
}

/** Fewer student messages than this is too little to judge a process on. */
const MIN_MESSAGES_TO_SUGGEST = 2

/**
 * Calculate score for Problem Articulation (0-100)
 * Based on: average prompt length, long context count
 */
function scoreProblemArticulation(ctx: ScoringContext): number {
  const { metrics, highlights } = ctx

  let score = 50 // Base score

  // Reward longer average prompts (more context)
  if (metrics.averagePromptLength > 200) score += 20
  else if (metrics.averagePromptLength > 100) score += 10
  else if (metrics.averagePromptLength < 50) score -= 20

  // Reward detailed context messages
  score += Math.min(highlights.longContexts * 10, 20)

  // Penalize too many short prompts
  const shortPromptRatio = metrics.shortPromptCount / Math.max(metrics.userMessages, 1)
  if (shortPromptRatio > 0.5) score -= 20
  else if (shortPromptRatio > 0.3) score -= 10

  return Math.max(0, Math.min(100, score))
}

/**
 * Calculate score for Iteration Quality (0-100)
 * Based on: iteration count, follow-up patterns
 */
function scoreIterationQuality(ctx: ScoringContext): number | null {
  const { metrics } = ctx

  // One question and nothing to refine isn't the same as taking the first answer.
  if (metrics.userMessages <= 1 && !handedOverWork(ctx)) return null

  let score = 30 // Base score

  // Reward iterations (shows refinement)
  score += Math.min(metrics.iterationCount * 15, 40)

  // Reward multiple exchanges
  if (metrics.userMessages >= 5) score += 15
  else if (metrics.userMessages >= 3) score += 10
  else if (metrics.userMessages === 1) score -= 30 // One-shot = red flag

  // Penalize if no iterations at all
  if (metrics.iterationCount === 0 && metrics.userMessages > 1) {
    score -= 10
  }

  return Math.max(0, Math.min(100, score))
}

/**
 * Calculate score for Critical Evaluation (0-100)
 * Based on: question count, understanding signals
 */
function scoreCriticalEvaluation(ctx: ScoringContext): number {
  const { metrics, highlights } = ctx

  let score = 40 // Base score

  // Reward questions asked
  score += Math.min(highlights.questions * 10, 30)

  // Reward user sharing their own code (shows engagement)
  if (metrics.userCodeBlocks > 0) score += 15

  // Penalize if no questions at all
  if (highlights.questions === 0) score -= 20

  return Math.max(0, Math.min(100, score))
}

/**
 * Calculate score for Code Review Engagement (0-100)
 * Based on: code review requests, specific feedback asks
 */
function scoreCodeReviewEngagement(ctx: ScoringContext): number | null {
  const { highlights } = ctx

  if (highlights.codeReviews === 0 && !handedOverWork(ctx)) return null

  let score = 30 // Base score

  // Reward code review requests
  score += Math.min(highlights.codeReviews * 20, 50)

  // If no code review at all, penalize
  if (highlights.codeReviews === 0) score -= 20

  return Math.max(0, Math.min(100, score))
}

/**
 * Calculate score for Debugging Process (0-100)
 * Based on: error mentions, debugging discussions
 */
function scoreDebuggingProcess(ctx: ScoringContext): number | null {
  const { highlights } = ctx

  // No errors could mean they got it right first time.
  if (highlights.errors === 0 && !handedOverWork(ctx)) return null

  let score = 50 // Base score

  // Reward error/debugging discussions. Counted once: highlights.errors and
  // metrics.errorMentions both derive from the same signal over the same student
  // messages, so adding both rewarded a single debugging exchange twice.
  score += Math.min(highlights.errors * 15, 40)

  return Math.max(0, Math.min(100, score))
}

/**
 * Calculate score for Independence Shown (0-100)
 * Based on: code modification analysis (if available)
 */
/** Points off Independence per request that handed over a whole feature, page or file. */
export const DELEGATION_PENALTY = 5
export const DELEGATION_PENALTY_MAX = 30

function scoreIndependenceShown(ctx: ScoringContext): number | null {
  const { codeModification, metrics } = ctx

  // The code comparison can't see everything the assistant wrote: files it handed
  // over as downloads never appear in the transcript. Asking for whole features is
  // direct evidence either way, so it counts against independence on its own.
  const delegationPenalty = Math.min(
    (metrics.delegationCount ?? 0) * DELEGATION_PENALTY,
    DELEGATION_PENALTY_MAX
  )

  if (!codeModification) {
    // No AI code in the chat, so nothing to compare. That isn't proof of independence
    // either: the code could have come from another tool.
    if (!handedOverWork(ctx)) return null

    let score = 50

    // User sharing code is a good signal
    if (metrics.userCodeBlocks > 0) score += 20

    return Math.max(0, Math.min(100, score - delegationPenalty))
  }

  // Score based on modification analysis
  let score: number
  switch (codeModification.assessment) {
    case 'verbatim':
      score = 20 // Copy-pasted AI code
      break
    case 'minor-changes':
      score = 50 // Some changes
      break
    case 'substantial-changes':
      score = 75 // Good modifications
      break
    case 'significant-rewrite':
      score = 95 // Significant personal contribution
      break
    default:
      score = 50
  }

  return Math.max(0, score - delegationPenalty)
}

/**
 * Calculate all dimension scores. Null means the chat shows nothing to score it on.
 */
export function calculateDimensionScores(ctx: ScoringContext): SuggestedDimensionScores {
  return {
    problemArticulation: scoreProblemArticulation(ctx),
    iterationQuality: scoreIterationQuality(ctx),
    criticalEvaluation: scoreCriticalEvaluation(ctx),
    codeReviewEngagement: scoreCodeReviewEngagement(ctx),
    debuggingProcess: scoreDebuggingProcess(ctx),
    independenceShown: scoreIndependenceShown(ctx),
  }
}

/**
 * Weighted total over the dimensions that could be scored; the rest are left out
 * rather than counted as zero. Null when none of the weighted ones could be.
 */
export function calculateTotalScore(
  dimensionScores: SuggestedDimensionScores,
  rubricConfig: RubricConfig
): number | null {
  const scored = RUBRIC_DIMENSIONS.filter(d => dimensionScores[d] !== null)
  const totalWeight = scored.reduce((sum, d) => sum + rubricConfig[d], 0)

  // Guard the divisor: a zero total would yield NaN and poison every stored score.
  if (!(totalWeight > 0)) return null

  const weightedSum = scored.reduce((sum, d) => sum + dimensionScores[d]! * rubricConfig[d], 0)

  return Math.round(weightedSum / totalWeight)
}

/**
 * Full scoring function - returns dimension scores and total. The total is null
 * when the chat is too short to suggest one.
 */
export function calculateScores(ctx: ScoringContext): {
  dimensionScores: SuggestedDimensionScores
  totalScore: number | null
} {
  const dimensionScores = calculateDimensionScores(ctx)
  const enough = ctx.metrics.userMessages >= MIN_MESSAGES_TO_SUGGEST || handedOverWork(ctx)
  const total = enough ? calculateTotalScore(dimensionScores, ctx.rubricConfig) : null
  const limited = isCopiedCodeLimited(Math.round(ctx.codeModification?.verbatimPercentage ?? 0), ctx.rubricConfig)
  const totalScore = total !== null && limited ? Math.min(total, COPIED_CODE_LIMIT) : total

  return { dimensionScores, totalScore }
}

/**
 * Get score interpretation
 *
 * Driven by the total alone, so it describes the process in general terms and
 * claims nothing about understanding: a 77% built from strong questioning and a
 * 20% for independence used to read "Strong AI collaboration with clear
 * understanding". weakDimensions() names what the total hides.
 */
export function interpretScore(score: number): {
  label: string
  description: string
  color: string
} {
  if (score >= 90) {
    return {
      label: 'Excellent',
      description: 'Strong collaboration process across the rubric',
      color: 'text-success',
    }
  } else if (score >= 75) {
    return {
      label: 'Good',
      description: 'Solid collaboration process overall',
      color: 'text-info',
    }
  } else if (score >= 60) {
    return {
      label: 'Satisfactory',
      description: 'Adequate collaboration process, with clear gaps',
      color: 'text-warning',
    }
  } else if (score >= 40) {
    return {
      label: 'Needs Improvement',
      description: 'Limited engagement in the collaboration process',
      color: 'text-caution',
    }
  } else {
    return {
      label: 'Poor',
      description: 'Little evidence of a collaboration process, possible copy-paste approach',
      color: 'text-destructive',
    }
  }
}

/** A dimension scoring below this is called out beside the total. */
export const WEAK_DIMENSION_THRESHOLD = 50

/**
 * Weighted dimensions scoring below WEAK_DIMENSION_THRESHOLD, weakest first. A
 * weighted average can be high while one dimension is very low; this keeps that
 * dimension from disappearing behind the total.
 */
export function weakDimensions(
  scores: DimensionScores,
  rubricConfig: RubricConfig
): Array<keyof DimensionScores> {
  return (Object.keys(scores) as Array<keyof DimensionScores>)
    .filter(key => rubricConfig[key] > 0 && scores[key] < WEAK_DIMENSION_THRESHOLD)
    .sort((a, b) => scores[a] - scores[b])
}

/** A grade at least this many points from the suggestion needs a written reason. */
export const OVERRIDE_REASON_POINTS = 10

/**
 * Whether a grade departs far enough from the suggestion to need a reason in the
 * teacher's notes: the grade is the teacher's call, but an appeal will ask why it
 * differs from what the analysis suggested.
 */
export function needsOverrideReason(finalScore: number, suggestedScore: number | null): boolean {
  return suggestedScore !== null && Math.abs(finalScore - Math.round(suggestedScore)) >= OVERRIDE_REASON_POINTS
}
