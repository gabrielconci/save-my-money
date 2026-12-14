import type { Categoria, Resumo, Transacao } from '../../compartilhado/tipos'

/** Soma os gastos por categoria, do maior para o menor. Entradas e transferências não contam. */
export function resumirGastos(
  transacoes: readonly Transacao[],
  categorias: readonly Categoria[]
): Resumo {
  const totais = new Map<number | null, number>()
  let totalCentavos = 0

  for (const { categoriaId, valorCentavos, transferencia } of transacoes) {
    if (valorCentavos >= 0 || transferencia) continue
    totais.set(categoriaId, (totais.get(categoriaId) ?? 0) + valorCentavos)
    totalCentavos += valorCentavos
  }

  const linhas = [...totais].map(([categoriaId, total]) => ({
    categoriaId,
    nome: categorias.find(({ id }) => id === categoriaId)?.nome ?? 'Sem categoria',
    totalCentavos: total,
    percentual: Math.round((total / totalCentavos) * 100)
  }))

  // Os gastos são negativos, então o menor número é o maior gasto. "Sem categoria" fica no fim.
  linhas.sort(
    (a, b) =>
      Number(a.categoriaId === null) - Number(b.categoriaId === null) ||
      a.totalCentavos - b.totalCentavos
  )

  return { totalCentavos, categorias: linhas }
}
