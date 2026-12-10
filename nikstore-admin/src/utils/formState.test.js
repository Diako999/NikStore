import { describe, it, expect } from 'vitest'
import { formFromRecord } from './formState'

const blank = { title: '', content: '', status: 'draft', order: 0, isActive: true }

describe('formFromRecord', () => {
  it('never carries database fields into the form (the API rejects them on save)', () => {
    const form = formFromRecord(blank, { _id: '1', __v: 0, createdAt: 'x', updatedAt: 'y', title: 'درباره ما' })
    expect(Object.keys(form).sort()).toEqual(Object.keys(blank).sort())
    expect(form.title).toBe('درباره ما')
  })
  it('keeps real falsy values and falls back to the default for missing or null ones', () => {
    const form = formFromRecord(blank, { order: 0, isActive: false, content: null })
    expect(form).toMatchObject({ order: 0, isActive: false, content: '', status: 'draft' })
  })
  it('copes with no record', () => {
    expect(formFromRecord(blank, undefined)).toEqual(blank)
  })
})
