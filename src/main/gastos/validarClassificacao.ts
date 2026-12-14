import type { Classificacao } from '../../compartilhado/tipos'

/** Confere a classificação que veio da tela. Devolve null se for inválida. */
export function validarClassificacao(
  dados: unknown,
  categorias: readonly number[]
): Classificacao | null {
  if (typeof dados !== 'object' || dados === null) return null
  const { categoriaId, transferencia } = dados as Record<string, unknown>

  if (typeof transferencia !== 'boolean') return null
  if (categoriaId === null) return { categoriaId, transferencia }
  if (typeof categoriaId !== 'number' || !categorias.includes(categoriaId)) return null
  return { categoriaId, transferencia }
}
