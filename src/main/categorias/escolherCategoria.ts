export interface Regra {
  /** Já normalizado: minúsculo, sem acento e só com letras, números e espaços simples. */
  termo: string
  categoriaId: number
}

/** "IFOOD *Restaurante  São João" vira "ifood restaurante sao joao". */
export function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/**
 * Escolhe a categoria pela regra cujo termo aparece na descrição como palavra inteira: "posto"
 * vale para "Posto Shell", mas não para "Composto". Se mais de uma servir, ganha o termo mais
 * longo, que é o mais específico ("mercado livre" ganha de "mercado").
 */
export function escolherCategoria(descricao: string, regras: readonly Regra[]): number | null {
  const texto = ` ${normalizarTexto(descricao)} `
  let escolhida: Regra | null = null
  for (const regra of regras) {
    if (!texto.includes(` ${regra.termo} `)) continue
    if (escolhida === null || regra.termo.length > escolhida.termo.length) escolhida = regra
  }
  return escolhida?.categoriaId ?? null
}
