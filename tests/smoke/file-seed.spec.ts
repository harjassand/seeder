import { describe, expect, it } from 'vitest'
import { deriveSeedFromFileContent } from '../../apps/student-app/src/lib/seed-file'

describe('deriveSeedFromFileContent', () => {
  it('accepts a canonical seed in a text file', () => {
    expect(
      deriveSeedFromFileContent(
        'G5|Math|Fractions|Lang:English|Ctx:Pizza|Mode:Visual',
      ),
    ).toBe('G5|Math|Fractions|Lang:English|Ctx:Pizza|Mode:Visual')
  })

  it('builds a canonical seed from JSON fields', () => {
    expect(
      deriveSeedFromFileContent(
        JSON.stringify({
          context: 'mangoes',
          grade: 6,
          language: 'hindi',
          mode: 'visual',
          subject: 'math',
          topic: 'fractions',
        }),
      ),
    ).toBe('G6|Math|Fractions|Lang:Hindi|Ctx:Mangoes|Mode:Visual')
  })

  it('builds a canonical seed from key value lines', () => {
    expect(
      deriveSeedFromFileContent(
        [
          'Grade: 5',
          'Subject: math',
          'Topic: fractions',
          'Language: english',
          'Context: pizza',
          'Mode: visual',
        ].join('\n'),
      ),
    ).toBe('G5|Math|Fractions|Lang:English|Ctx:Pizza|Mode:Visual')
  })

  it('rejects empty files', () => {
    expect(() => deriveSeedFromFileContent('   ')).toThrow(
      'The uploaded file is empty.',
    )
  })
})
