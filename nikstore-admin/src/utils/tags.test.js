import { describe, it, expect } from 'vitest'
import { isNewTag, normalizeTag, parseTagText, splitTagList, suggestTags, toggleTag } from './tags'

describe('tag helpers', () => {
  it('normalizes whitespace', () => {
    expect(normalizeTag('  مد   زنانه ')).toBe('مد زنانه')
    expect(normalizeTag(null)).toBe('')
  })
  it('toggleTag adds, removes and ignores blanks', () => {
    expect(toggleTag(['a'], 'b')).toEqual(['a', 'b'])
    expect(toggleTag(['a', 'b'], ' b ')).toEqual(['a'])
    expect(toggleTag(['a'], '   ')).toEqual(['a'])
  })
  it('suggests unselected saved tags that match the typed text', () => {
    const lib = ['پاییزه', 'مد زنانه', 'تخفیف']
    expect(suggestTags(lib, ['تخفیف'], '')).toEqual(['پاییزه', 'مد زنانه'])
    expect(suggestTags(lib, [], 'مد')).toEqual(['مد زنانه'])
    expect(suggestTags(lib, [], 'zzz')).toEqual([])
  })
  it('isNewTag is false for blanks and for tags that are already saved', () => {
    expect(isNewTag(['مد'], ' ')).toBe(false)
    expect(isNewTag(['مد'], 'مد')).toBe(false)
    expect(isNewTag(['مد'], 'پاییزه')).toBe(true)
  })
  it('parses the old comma text, with Persian and Latin commas, without duplicates', () => {
    expect(parseTagText('مد، پاییزه, تخفیف ،مد')).toEqual(['مد', 'پاییزه', 'تخفیف'])
    expect(parseTagText('')).toEqual([])
  })
  it('splitTagList cleans old comma-joined entries and keeps normal ones', () => {
    expect(splitTagList(['پیراهن، پشمی، زرشکی', 'تخفیف‌دار', 'پشمی'])).toEqual(['پیراهن', 'پشمی', 'زرشکی', 'تخفیف‌دار'])
    expect(splitTagList(undefined)).toEqual([])
  })
})
