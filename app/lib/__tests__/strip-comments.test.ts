import { describe, it, expect } from 'vitest'
import { stripExpressionComments, stripRacketComments } from '../strip-comments'
import { ayudaPermitida } from '../ayuda-region'
import { findError } from '../step-format'
import { loadExamples } from '../load-examples'

describe('stripRacketComments', () => {
  it('removes line comments and keeps the line count', () => {
    const limpio = stripRacketComments(';; Nombre: Ana, código 123\n(define x 1) ; nota\n(define y 2)')
    expect(limpio).toBe('\n(define x 1) \n(define y 2)')
  })

  it('removes nested block comments', () => {
    expect(stripRacketComments('a #| uno #| dos |# \n tres |# b')).toBe('a \n b')
  })

  it('removes an unclosed block comment', () => {
    expect(stripRacketComments('a #| uno\ndos')).toBe('a \n')
  })

  it('keeps semicolons inside strings and character literals', () => {
    const codigo = String.raw`(list "a;b \" ;c" #\; #\" "#|") '(x #t)`
    expect(stripRacketComments(`${codigo} ; fuera`)).toBe(`${codigo} `)
  })

  it('keeps a datum comment, which is code, and what follows it', () => {
    expect(stripRacketComments('#;(foo\n bar) (baz) ; nota')).toBe('#;(foo\n bar) (baz) ')
  })

  it('leaves no comment and the same lines in every example', () => {
    for (const file of loadExamples().flatMap((e) => e.files ?? [])) {
      const limpio = stripRacketComments(file.content)
      expect(limpio.split('\n')).toHaveLength(file.content.split('\n').length)
      expect(limpio).not.toContain(';;')
    }
  })
})

describe('stripExpressionComments', () => {
  it('removes % comments outside strings', () => {
    expect(stripExpressionComments('print "100%" % Ana\n+(1, 2)')).toBe('print "100%" \n+(1, 2)')
    expect(stripExpressionComments(String.raw`"a\"%b" % Ana`)).toBe(String.raw`"a\"%b"`)
  })
})

describe('ayudaPermitida', () => {
  it.each([['America/Bogota', true], ['UTC', true], ['Europe/Madrid', false], ['Atlantic/Canary', false]])('%s: %s', (zona, si) => {
    expect(ayudaPermitida(zona)).toBe(si)
  })
})

describe('findError', () => {
  const step = (output: string) => ({ ast: null, output, environments: [] })

  it('prefers stderr, then the first failed step', () => {
    expect(findError({ stderr: 'boom', steps: [] })).toBe('boom')
    expect(findError({ stderr: '', steps: [step('1'), step('"✕ falla"')] })).toBe('falla')
    expect(findError({ stderr: '', steps: [step('1')] })).toBeNull()
  })
})
