import { describe, expect, it } from 'vitest'
import { blogPostSchema } from '../src/content'
import { isBlogPostVisible, parseBlogReleaseTime } from '../src/core'

describe('publication contract', () => {
  const now = new Date('2026-08-15T12:00:00Z')

  it('preserves an explicit null, a false flag and the omission default independently', () => {
    for (const published of [true, null, false])
      expect(blogPostSchema.parse({ published }).published).toBe(published)
    expect(blogPostSchema.parse({}).published).toBe(true)
  })

  it.each([
    '2025-02-29', '2026-04-31', '2026-02-30T12:00:00Z', '2026-00-01',
    '2026-01-01T00:00', '2026-01-01T00:00:00', '2026-01-01 00:00:00Z',
    '2026-01-01T24:00:00Z', '2026-01-01T11:60:00Z', '2026-01-01T11:59:60Z',
    '2026-01-01T00:00:00+24:00', '2026-01-01T00:00:00+01:75',
    '2026-08-15T12:00:00.0001Z', '2000', '01/01/2000', 'yesterday', '',
  ])('rejects an invalid release instead of guessing or rounding: %s', (publishedAt) => {
    expect(isBlogPostVisible({ published: true, publishedAt }, now)).toBe(false)
    expect(isBlogPostVisible({ published: null, status: 'scheduled', publishedAt }, now, { includeNullPublished: true })).toBe(false)
    expect(blogPostSchema.safeParse({ publishedAt }).success).toBe(false)
    expect(blogPostSchema.safeParse({ updatedAt: publishedAt }).success).toBe(false)
  })

  it('distinguishes absent and invalid releases from the Unix epoch', () => {
    expect(parseBlogReleaseTime(undefined)).toBe('missing')
    expect(parseBlogReleaseTime(null)).toBe('missing')
    expect(parseBlogReleaseTime('')).toBe('invalid')
    expect(parseBlogReleaseTime('invalid')).toBe('invalid')
    expect(parseBlogReleaseTime('1970-01-01')).toBe(0)
  })

  it('keeps UTC date-only releases and exact offset instants', () => {
    const midnight = new Date('2024-02-29T00:00:00Z')
    for (const publishedAt of ['2024-02-29', '2024-02-29T00:00Z', '2024-02-28T16:00:00-08:00', '2024-02-29T01:00:00.000+01:00', midnight]) {
      expect(blogPostSchema.parse({ publishedAt }).publishedAt).toEqual(publishedAt)
      expect(blogPostSchema.parse({ updatedAt: publishedAt }).updatedAt).toEqual(publishedAt)
      expect(isBlogPostVisible({ status: 'scheduled', publishedAt }, new Date(+midnight - 1))).toBe(false)
      expect(isBlogPostVisible({ status: 'scheduled', publishedAt }, midnight)).toBe(true)
    }
    expect(isBlogPostVisible({ date: '2099-01-01' }, now)).toBe(true)
    expect(isBlogPostVisible({ publishedAt: new Date(Number.NaN) }, now)).toBe(false)
  })

  it('does not turn malformed flags, statuses or options into consent', () => {
    // @ts-expect-error Untyped collection input
    expect(isBlogPostVisible({ published: 'false' }, now)).toBe(false)
    // @ts-expect-error Untyped collection input
    expect(isBlogPostVisible({ status: 'review' }, now)).toBe(false)
    // @ts-expect-error Untyped option
    expect(isBlogPostVisible({ published: null }, now, { includeNullPublished: 'false' })).toBe(false)
  })
})
