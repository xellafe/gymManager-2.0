import { describe, expect, it } from 'vitest'
import it_ from '../../src/renderer/src/i18n/locales/it.json'
import en from '../../src/renderer/src/i18n/locales/en.json'

const chiavi = (nodo: object, prefisso = ''): string[] =>
  Object.entries(nodo).flatMap(([nome, valore]) =>
    valore !== null && typeof valore === 'object' && !Array.isArray(valore)
      ? chiavi(valore, `${prefisso}${nome}.`)
      : [prefisso + nome]
  )

describe('Traduzioni', () => {
  it('italiano e inglese hanno le stesse chiavi', () => {
    expect(chiavi(en).sort()).toEqual(chiavi(it_).sort())
  })
})
