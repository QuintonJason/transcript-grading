import { describe, it, expect } from 'vitest'
import { rescoreStoredSubmission, scoreSubmission, suggestionStaleness, TRANSCRIPT_SCORER_VERSION } from './pipeline'
import { DEFAULT_RUBRIC_CONFIG } from './rubric'
import { chat, message } from '../analyzer/fixtures'

const AI_CODE = ['function total(items) {', '  return items.length;', '}'].join('\n')

const transcript = chat(
  message('user', 'I need to total up cart prices. What is the best approach and why?'),
  message('assistant', 'Try this:\n```js\n' + AI_CODE + '\n```'),
  message('user', 'Can you review this for edge cases?'),
  message('assistant', 'Looks fine'),
)

describe('scoreSubmission', () => {
  it('produces a score, metrics, and the assistant code blocks', () => {
    const scored = scoreSubmission([transcript], AI_CODE, DEFAULT_RUBRIC_CONFIG)
    expect(scored.suggestedScore).toBeGreaterThan(0)
    expect(scored.suggestedScore).toBeLessThanOrEqual(100)
    expect(scored.metrics.userMessages).toBe(2)
    expect(scored.aiCodeSnippets).toHaveLength(1)
  })

  it('scores pasted and reformatted code identically', () => {
    const minified = 'function total(items) { return items.length; }'
    const pasted = scoreSubmission([transcript], AI_CODE, DEFAULT_RUBRIC_CONFIG)
    const reformatted = scoreSubmission([transcript], minified, DEFAULT_RUBRIC_CONFIG)
    expect(reformatted.dimensionScores.independenceShown).toBe(
      pasted.dimensionScores.independenceShown
    )
  })

  it('honours the rubric weights it is given', () => {
    const independenceOnly = { ...DEFAULT_RUBRIC_CONFIG, problemArticulation: 0, iterationQuality: 0, criticalEvaluation: 0, codeReviewEngagement: 0, debuggingProcess: 0, independenceShown: 100 }
    const scored = scoreSubmission([transcript], AI_CODE, independenceOnly)
    expect(scored.suggestedScore).toBe(scored.dimensionScores.independenceShown)
  })

  it('works with no final code', () => {
    const scored = scoreSubmission([transcript], null, DEFAULT_RUBRIC_CONFIG)
    expect(Number.isNaN(scored.suggestedScore)).toBe(false)
  })
})

describe('rescoreStoredSubmission', () => {
  const stored = JSON.stringify([transcript])

  it('only ever returns derived fields', () => {
    // The guarantee that matters: a rescore cannot overwrite a hand-entered grade,
    // a teacher's notes, or a student's reflection, because the update object it
    // produces has no key for any of them.
    const update = rescoreStoredSubmission(stored, AI_CODE, DEFAULT_RUBRIC_CONFIG)
    expect(Object.keys(update).sort()).toEqual([
      'aiCodeSnippets',
      'aiUseFindings',
      'computedMetrics',
      'rubricSnapshot',
      'suggestedDimensionScores',
      'suggestedScore',
      'transcriptScorerVersion',
    ])
    // dimensionScores holds the teacher's adjusted sliders, so it must not appear.
    for (const forbidden of ['finalScore', 'dimensionScores', 'teacherNotes', 'selfReflection', 'studentName', 'chatExports', 'finalCode', 'gradeRecords']) {
      expect(update).not.toHaveProperty(forbidden)
    }
  })

  it('records the scoring rules it used', () => {
    expect(rescoreStoredSubmission(stored, AI_CODE, DEFAULT_RUBRIC_CONFIG).transcriptScorerVersion).toBe(
      TRANSCRIPT_SCORER_VERSION
    )
  })

  it('agrees with a fresh score of the same transcripts', () => {
    const fresh = scoreSubmission([transcript], AI_CODE, DEFAULT_RUBRIC_CONFIG)
    const update = rescoreStoredSubmission(stored, AI_CODE, DEFAULT_RUBRIC_CONFIG)
    expect(update.suggestedScore).toBe(fresh.suggestedScore)
    expect(JSON.parse(update.computedMetrics)).toEqual(fresh.metrics)
  })

  it('serialises JSON columns as strings', () => {
    const update = rescoreStoredSubmission(stored, null, DEFAULT_RUBRIC_CONFIG)
    expect(typeof update.computedMetrics).toBe('string')
    expect(typeof update.suggestedDimensionScores).toBe('string')
    expect(typeof update.aiCodeSnippets).toBe('string')
    expect(typeof update.suggestedScore).toBe('number')
  })

  it('rejects stored transcripts that are not an array', () => {
    expect(() => rescoreStoredSubmission('{"not":"an array"}', null, DEFAULT_RUBRIC_CONFIG))
      .toThrow(/not an array/)
  })

  it('rejects unparseable stored transcripts', () => {
    expect(() => rescoreStoredSubmission('not json', null, DEFAULT_RUBRIC_CONFIG)).toThrow()
  })

  it('records the rubric it scored against', () => {
    const update = rescoreStoredSubmission(stored, AI_CODE, DEFAULT_RUBRIC_CONFIG)
    expect(JSON.parse(update.rubricSnapshot)).toEqual(DEFAULT_RUBRIC_CONFIG)
  })

  it('records a non-default rubric faithfully', () => {
    const custom = { ...DEFAULT_RUBRIC_CONFIG, debuggingProcess: 40, independenceShown: 5 }
    const update = rescoreStoredSubmission(stored, AI_CODE, custom)
    expect(JSON.parse(update.rubricSnapshot)).toEqual(custom)
  })

  it('is idempotent', () => {
    const first = rescoreStoredSubmission(stored, AI_CODE, DEFAULT_RUBRIC_CONFIG)
    const second = rescoreStoredSubmission(stored, AI_CODE, DEFAULT_RUBRIC_CONFIG)
    expect(second).toEqual(first)
  })
})

describe('suggestionStaleness', () => {
  const current = {
    submissionMode: 'chat',
    suggestedScore: 70,
    rubricSnapshot: JSON.stringify(DEFAULT_RUBRIC_CONFIG),
    transcriptScorerVersion: TRANSCRIPT_SCORER_VERSION,
  }

  it('is empty for a suggestion made under the current rubric and rules', () => {
    expect(suggestionStaleness(current, DEFAULT_RUBRIC_CONFIG)).toEqual([])
  })

  it('flags suggestions from older rules, including ones scored before versions were recorded', () => {
    expect(suggestionStaleness({ ...current, transcriptScorerVersion: '2026-01-01.1' }, DEFAULT_RUBRIC_CONFIG)).toEqual(['rules'])
    expect(suggestionStaleness({ ...current, transcriptScorerVersion: null }, DEFAULT_RUBRIC_CONFIG)).toEqual(['rules'])
  })

  it('flags a changed rubric', () => {
    const reweighted = { ...DEFAULT_RUBRIC_CONFIG, independenceShown: 40 }
    expect(suggestionStaleness(current, reweighted)).toEqual(['rubric'])
  })

  it('ignores code-only and unscored submissions', () => {
    expect(suggestionStaleness({ ...current, submissionMode: 'code_only', transcriptScorerVersion: null }, DEFAULT_RUBRIC_CONFIG)).toEqual([])
    expect(suggestionStaleness({ ...current, suggestedScore: null, transcriptScorerVersion: null }, DEFAULT_RUBRIC_CONFIG)).toEqual([])
  })
})

describe('missing evidence', () => {
  const PAGE = Array.from({ length: 20 }, (_, i) => `<p class="line-${i}">Line ${i}</p>`).join('\n')
  const OWN = '<main><article>Latte</article></main>\n<style>main { display: grid; gap: 1rem; }</style>'

  it('is left out for a student who wrote the code alone', () => {
    const c = chat(
      message('user', 'I rotate my cards with transform. Does that change the tab order too?'),
      message('assistant', 'No, only how they look.'),
      message('user', 'Good. I tested it with the keyboard and the order follows my HTML.'),
      message('assistant', 'Exactly.'),
    )
    const { dimensionScores, suggestedScore } = scoreSubmission([c], OWN, DEFAULT_RUBRIC_CONFIG)
    expect([dimensionScores.codeReviewEngagement, dimensionScores.debuggingProcess, dimensionScores.independenceShown]).toEqual([null, null, null])
    expect(suggestedScore).toBeGreaterThan(0)
  })

  it('still counts against a student whose page the AI wrote', () => {
    const c = chat(message('user', 'make me a cafe website'), message('assistant', '```html\n' + PAGE + '\n```'))
    const { dimensionScores, suggestedScore } = scoreSubmission([c], PAGE, DEFAULT_RUBRIC_CONFIG)
    expect(Object.values(dimensionScores)).not.toContain(null)
    expect(suggestedScore).toBeLessThan(40)
  })

  it('gives no suggestion for a single question', () => {
    const c = chat(message('user', 'Does transform change the tab order?'), message('assistant', 'No.'))
    expect(scoreSubmission([c], OWN, DEFAULT_RUBRIC_CONFIG).suggestedScore).toBeNull()
  })

  it('goes stale like any other result', () => {
    const scored = { submissionMode: 'chat' as const, suggestedScore: null, rubricSnapshot: JSON.stringify(DEFAULT_RUBRIC_CONFIG) }
    expect(suggestionStaleness({ ...scored, transcriptScorerVersion: '2026-01-01.1' }, DEFAULT_RUBRIC_CONFIG)).toEqual(['rules'])
  })
})
