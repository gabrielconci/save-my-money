import type { Transacao } from '../../compartilhado/tipos'

/** Ordem da lista: por data (a de sempre) ou pelo tamanho do valor, sem olhar o sinal. */
export type Ordem = 'data' | 'maior' | 'menor'

export interface Filtros {
  /** Um id de categoria, 'sem' para os gastos sem categoria, ou null para mostrar tudo. */
  categoria: number | 'sem' | null
  /** Um dia em AAAA-MM-DD, ou null para o mês inteiro. */
  dia: string | null
  /** Contas desmarcadas. Guardar as escondidas faz uma conta nova aparecer sozinha. */
  contasOcultas: number[]
  ordem: Ordem
}

export const SEM_FILTROS: Filtros = { categoria: null, dia: null, contasOcultas: [], ordem: 'data' }

/** Diz se algum filtro esconde linhas. A ordem não conta: ela não esconde nada. */
export function filtrando(filtros: Filtros): boolean {
  return filtros.categoria !== null || filtros.dia !== null || filtros.contasOcultas.length > 0
}

/**
 * Escolhe as linhas da lista e a ordem delas. Não soma nada: os totais do mês vêm do main.
 * Ao filtrar por categoria, só aparecem gastos, como no resumo: entrada e transferência não
 * têm categoria.
 */
export function filtrarTransacoes(transacoes: readonly Transacao[], filtros: Filtros): Transacao[] {
  const visiveis = transacoes.filter((transacao) => {
    if (filtros.dia !== null && transacao.data !== filtros.dia) return false
    if (filtros.contasOcultas.includes(transacao.contaId)) return false
    if (filtros.categoria === null) return true
    if (transacao.valorCentavos >= 0 || transacao.transferencia) return false
    const categoria = filtros.categoria === 'sem' ? null : filtros.categoria
    return transacao.categoriaId === categoria
  })

  if (filtros.ordem === 'data') return visiveis
  const sinal = filtros.ordem === 'maior' ? -1 : 1
  // O sort mantém a ordem por data entre valores iguais.
  return visiveis.sort((a, b) => sinal * (Math.abs(a.valorCentavos) - Math.abs(b.valorCentavos)))
}

/** Os dias do mês (AAAA-MM) em semanas de domingo a sábado. null é um espaço vazio. */
export function semanasDoMes(mes: string): (string | null)[][] {
  const [ano, numero] = mes.split('-').map(Number)
  // Em UTC, o fuso do computador não muda o dia da semana.
  const primeiroDia = new Date(Date.UTC(ano, numero - 1, 1)).getUTCDay()
  const totalDeDias = new Date(Date.UTC(ano, numero, 0)).getUTCDate()

  const casas: (string | null)[] = Array(primeiroDia).fill(null)
  for (let dia = 1; dia <= totalDeDias; dia++) casas.push(`${mes}-${String(dia).padStart(2, '0')}`)
  while (casas.length % 7 !== 0) casas.push(null)

  const semanas: (string | null)[][] = []
  for (let inicio = 0; inicio < casas.length; inicio += 7)
    semanas.push(casas.slice(inicio, inicio + 7))
  return semanas
}
