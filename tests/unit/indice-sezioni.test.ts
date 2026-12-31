import { describe, expect, it } from 'vitest'
import { sezioneAttiva } from '../../src/renderer/src/components/settings/indice'

/** Le otto sezioni delle Impostazioni, con altezze simili a quelle vere. */
const ALTEZZE = [390, 335, 425, 240, 210, 560, 420, 162]
const MARGINE = 32
const SPAZIO = 24
const CIME = ALTEZZE.map((_, i) =>
  ALTEZZE.slice(0, i).reduce((somma, a) => somma + a + SPAZIO, MARGINE)
)
const CONTENUTO = CIME[7] + ALTEZZE[7] + MARGINE

describe('indice delle sezioni: quale accendere', () => {
  it.each([700, 900, 1080, 1440])(
    'finestra alta %i: scorrendo da cima a fondo si accendono tutte, in ordine',
    (finestra) => {
      const vista = finestra - 64 // la testata
      const accese: number[] = []
      for (let y = 0; ; y += 10) {
        const scorrimento = Math.min(y, CONTENUTO - vista)
        const i = sezioneAttiva(CIME, scorrimento, vista, CONTENUTO)
        if (accese.at(-1) !== i) accese.push(i)
        if (scorrimento === CONTENUTO - vista) break
      }
      expect(accese).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    }
  )

  it('in cima la prima, in fondo l’ultima', () => {
    expect(sezioneAttiva(CIME, 0, 836, CONTENUTO)).toBe(0)
    expect(sezioneAttiva(CIME, CONTENUTO - 836, 836, CONTENUTO)).toBe(7)
  })

  it('se la pagina non scorre resta la prima', () => {
    expect(sezioneAttiva(CIME, 0, CONTENUTO, CONTENUTO)).toBe(0)
    expect(sezioneAttiva(CIME, 0, CONTENUTO + 500, CONTENUTO)).toBe(0)
  })
})
