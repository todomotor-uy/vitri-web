import { describe, expect, it } from 'vitest'
import { looksLikeInstagram } from './instagram'

describe('looksLikeInstagram', () => {
  it.each(['', 'taller', '@taller.mar_1', 'instagram.com/taller', 'https://www.instagram.com/taller/?igsh=a'])(
    'lets %j through',
    (value) => expect(looksLikeInstagram(value)).toBe(true),
  )

  it.each(['mi taller', 'https://facebook.com/taller', 'instagram.com/taller/tagged', 'a'.repeat(31)])(
    'stops %j',
    (value) => expect(looksLikeInstagram(value)).toBe(false),
  )
})
