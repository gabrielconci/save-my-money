/** Dia no fuso do computador, em AAAA-MM-DD. O toISOString usaria UTC e viraria o dia às 21h. */
export function hoje(agora: Date = new Date()): string {
  const ano = String(agora.getFullYear()).padStart(4, '0')
  const mes = String(agora.getMonth() + 1).padStart(2, '0')
  const dia = String(agora.getDate()).padStart(2, '0')
  return `${ano}-${mes}-${dia}`
}
