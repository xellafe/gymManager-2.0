/**
 * Quale sezione accendere nell'indice. Una linea di attivazione scende insieme allo
 * scorrimento: in cima all'area visibile quando si è in cima, in fondo quando si è in
 * fondo. Così ogni sezione ha il suo turno, a qualunque altezza della finestra.
 *
 * `cime`: distanza di ogni sezione dall'inizio del contenuto. Restituisce l'indice
 * dell'ultima sezione che la linea ha raggiunto.
 */
export function sezioneAttiva(
  cime: number[],
  scorrimento: number,
  altezzaVista: number,
  altezzaContenuto: number
): number {
  const massimo = altezzaContenuto - altezzaVista
  if (massimo <= 0) return 0
  const avanzamento = Math.min(1, Math.max(0, scorrimento / massimo))
  const linea = avanzamento * (massimo + altezzaVista)
  let attiva = 0
  cime.forEach((cima, i) => {
    if (cima <= linea) attiva = i
  })
  return attiva
}
