import { describe, it, expect } from 'vitest'
import { averageGrade, canShowSuggestion } from './blind-grading'

describe('canShowSuggestion', () => {
  it('hides the suggestion until rubric scores are saved', () => {
    expect(canShowSuggestion({ finalScore: null, dimensionScores: null })).toBe(false)
    expect(canShowSuggestion({ finalScore: 70, dimensionScores: '{}' })).toBe(true)
  })

  it('shows it for a grade of 0', () => {
    expect(canShowSuggestion({ finalScore: 0, dimensionScores: '{}' })).toBe(true)
  })

  it('keeps it hidden when the only grade was given before the transcript arrived', () => {
    expect(canShowSuggestion({ finalScore: 60, dimensionScores: null })).toBe(false)
  })
})

describe('averageGrade', () => {
  it('counts only grades, including 0', () => {
    expect(averageGrade([{ finalScore: 80 }, { finalScore: 0 }, { finalScore: null }])).toBe(40)
  })

  it('has nothing to show before the first grade', () => {
    expect(averageGrade([{ finalScore: null }])).toBeNull()
    expect(averageGrade([])).toBeNull()
  })
})
