// Reais com ou sem ponto de milhar e, se houver, vírgula com um ou dois dígitos.
const FORMATO = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/
const MAXIMO_DE_DIGITOS = 9

/** Converte "1.234,56" em 123456 centavos. Devolve null se o texto não for um valor válido. */
export function lerValor(texto: string): number | null {
  const partes = FORMATO.exec(texto.replace(/^\s*R\$/i, '').trim())
  if (!partes) return null

  const reais = partes[1].replaceAll('.', '')
  if (reais.length > MAXIMO_DE_DIGITOS) return null

  // Junta os dígitos como texto: "35" e "9" viram "3590". Assim não há conta com decimal.
  const centavos = (partes[2] ?? '').padEnd(2, '0')
  return Number(reais + centavos)
}
