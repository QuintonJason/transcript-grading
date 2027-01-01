/**
 * Blind grading
 *
 * The app's suggestion stays hidden until the teacher has saved their own rubric
 * scores, so it can't anchor them. Anything that shows a suggested score, or a
 * number made from one, has to check here first.
 */

import type { Submission } from '../db/schema'

/**
 * Whether the teacher has scored this work on the rubric, so the suggestion can be
 * shown. A provisional grade given before the transcript arrived has no dimension
 * scores and doesn't count: the transcript hasn't been graded yet.
 */
export function canShowSuggestion(submission: Pick<Submission, 'finalScore' | 'dimensionScores'>): boolean {
  return submission.finalScore !== null && submission.dimensionScores !== null
}

/** Mean of the grades given so far; null before the first. Never fills gaps with suggestions. */
export function averageGrade(submissions: Pick<Submission, 'finalScore'>[]): number | null {
  const grades = submissions.flatMap(s => (s.finalScore === null ? [] : [s.finalScore]))
  return grades.length > 0 ? Math.round(grades.reduce((sum, g) => sum + g, 0) / grades.length) : null
}
