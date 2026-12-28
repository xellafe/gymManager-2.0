import { describe, it, expect } from 'vitest'
import { mkdtempSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import {
  calcolaBoundsIniziali,
  caricaStatoFinestra,
  parseStatoFinestra,
  salvaStatoFinestra,
  DIMENSIONE_PREDEFINITA,
  DIMENSIONE_MINIMA
} from '../../src/main/window-state'

const fullHd = { x: 0, y: 0, width: 1920, height: 1040 }
const secondoSchermo = { x: 1920, y: 0, width: 1920, height: 1040 }
const portatile = { x: 0, y: 0, width: 1366, height: 728 }

describe('calcolaBoundsIniziali', () => {
  it('primo avvio: dimensione predefinita, centrata (senza x/y)', () => {
    expect(calcolaBoundsIniziali(null, [fullHd], fullHd)).toEqual({
      width: DIMENSIONE_PREDEFINITA.width,
      height: DIMENSIONE_PREDEFINITA.height,
      maximized: false
    })
  })

  it('primo avvio su schermo piccolo: riduce la dimensione allo schermo', () => {
    expect(calcolaBoundsIniziali(null, [portatile], portatile)).toEqual({
      width: 1366,
      height: 728,
      maximized: false
    })
  })

  it('ripristina dimensione, posizione e stato ingrandito salvati', () => {
    const salvato = { x: 100, y: 80, width: 1500, height: 950, maximized: true }
    expect(calcolaBoundsIniziali(salvato, [fullHd], fullHd)).toEqual(salvato)
  })

  it('ripristina la posizione sul secondo schermo se è ancora collegato', () => {
    const salvato = { x: 2100, y: 50, width: 1400, height: 900, maximized: false }
    expect(calcolaBoundsIniziali(salvato, [fullHd, secondoSchermo], fullHd)).toEqual(salvato)
  })

  it('secondo schermo scollegato: torna centrata sullo schermo principale', () => {
    const salvato = { x: 2100, y: 50, width: 1400, height: 900, maximized: false }
    const bounds = calcolaBoundsIniziali(salvato, [fullHd], fullHd)
    expect(bounds.x).toBeUndefined()
    expect(bounds.y).toBeUndefined()
  })

  it('barra del titolo fuori dallo schermo (sopra il bordo): non riusa la posizione', () => {
    const salvato = { x: 100, y: -200, width: 1400, height: 900, maximized: false }
    expect(calcolaBoundsIniziali(salvato, [fullHd], fullHd).x).toBeUndefined()
  })

  it('adatta una dimensione salvata più grande dello schermo attuale', () => {
    const salvato = { x: 0, y: 0, width: 2500, height: 1400, maximized: false }
    expect(calcolaBoundsIniziali(salvato, [portatile], portatile)).toEqual({
      x: 0, y: 0, width: 1366, height: 728, maximized: false
    })
  })

  it('non scende mai sotto la dimensione minima', () => {
    const salvato = { x: 10, y: 10, width: 300, height: 200, maximized: false }
    const bounds = calcolaBoundsIniziali(salvato, [fullHd], fullHd)
    expect(bounds.width).toBe(DIMENSIONE_MINIMA.width)
    expect(bounds.height).toBe(DIMENSIONE_MINIMA.height)
  })
})

describe('parseStatoFinestra', () => {
  it('accetta un oggetto valido', () => {
    expect(parseStatoFinestra({ x: 1, y: 2, width: 1200, height: 800, maximized: true })).toEqual({
      x: 1, y: 2, width: 1200, height: 800, maximized: true
    })
  })

  it('rifiuta dati mancanti o non numerici', () => {
    expect(parseStatoFinestra(null)).toBeNull()
    expect(parseStatoFinestra('testo')).toBeNull()
    expect(parseStatoFinestra({ x: 1, y: 2, width: 'a', height: 800 })).toBeNull()
    expect(parseStatoFinestra({ x: 1, y: 2, width: 0, height: 800 })).toBeNull()
  })
})

describe('caricaStatoFinestra / salvaStatoFinestra', () => {
  it('salva e rilegge lo stato', () => {
    const percorso = join(mkdtempSync(join(tmpdir(), 'gm-win-')), 'window-state.json')
    const stato = { x: 5, y: 6, width: 1300, height: 850, maximized: false }
    expect(salvaStatoFinestra(percorso, stato)).toBe(true)
    expect(caricaStatoFinestra(percorso)).toEqual(stato)
  })

  it('file assente o corrotto: null', () => {
    const cartella = mkdtempSync(join(tmpdir(), 'gm-win-'))
    expect(caricaStatoFinestra(join(cartella, 'manca.json'))).toBeNull()
    const corrotto = join(cartella, 'corrotto.json')
    writeFileSync(corrotto, '{non json')
    expect(caricaStatoFinestra(corrotto)).toBeNull()
  })
})
