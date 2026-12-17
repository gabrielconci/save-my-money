/**
 * "IFOOD *Restaurante  São João" vira "ifood restaurante sao joao": minúsculo, sem acento e só com
 * letras, números e espaços simples. É assim que os termos das regras são guardados e comparados.
 */
export function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}
