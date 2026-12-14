/** Confere se o texto é um dia real no formato AAAA-MM-DD. */
export function dataExiste(data: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return false
  // O Date transforma 30/02 em 02/03. Se o texto mudou, o dia não existe.
  const lida = new Date(`${data}T00:00:00Z`)
  return !Number.isNaN(lida.getTime()) && lida.toISOString().startsWith(data)
}
