import { describe, expect, test } from 'vitest'
import type { Transacao } from '../src/compartilhado/tipos'
import {
  filtrando,
  filtrarTransacoes,
  semanasDoMes,
  SEM_FILTROS
} from '../src/renderer/src/filtros'

function transacao(id: number, mudancas: Partial<Transacao>): Transacao {
  return {
    id,
    contaId: 1,
    categoriaId: null,
    data: '2026-01-10',
    descricao: `Fictício ${id}`,
    valorCentavos: -1000,
    importada: true,
    transferencia: false,
    ...mudancas
  }
}

// Já na ordem em que o main entrega: da data mais recente para a mais antiga.
const LISTA = [
  transacao(1, { data: '2026-01-20', categoriaId: 1, valorCentavos: -3000 }),
  transacao(2, { data: '2026-01-15', valorCentavos: 500000 }),
  transacao(3, { data: '2026-01-15', contaId: 4, categoriaId: 1, valorCentavos: -50000 }),
  transacao(4, { data: '2026-01-12', valorCentavos: -800 }),
  transacao(5, { data: '2026-01-10', valorCentavos: -120000, transferencia: true }),
  transacao(6, { data: '2026-01-05', contaId: 4, categoriaId: 2, valorCentavos: -3000 })
]

const ids = (lista: Transacao[]): number[] => lista.map(({ id }) => id)

describe('filtrarTransacoes', () => {
  test('sem filtros, mostra tudo na ordem por data', () => {
    expect(ids(filtrarTransacoes(LISTA, SEM_FILTROS))).toEqual([1, 2, 3, 4, 5, 6])
    expect(filtrando(SEM_FILTROS)).toBe(false)
  })

  test('por categoria, só os gastos dela', () => {
    expect(ids(filtrarTransacoes(LISTA, { ...SEM_FILTROS, categoria: 1 }))).toEqual([1, 3])
  })

  test('sem categoria: gastos sem categoria, sem entradas nem transferências', () => {
    expect(ids(filtrarTransacoes(LISTA, { ...SEM_FILTROS, categoria: 'sem' }))).toEqual([4])
  })

  test('por dia', () => {
    const filtros = { ...SEM_FILTROS, dia: '2026-01-15' }
    expect(ids(filtrarTransacoes(LISTA, filtros))).toEqual([2, 3])
    expect(filtrando(filtros)).toBe(true)
  })

  test('escondendo contas', () => {
    expect(ids(filtrarTransacoes(LISTA, { ...SEM_FILTROS, contasOcultas: [1] }))).toEqual([3, 6])
    expect(filtrarTransacoes(LISTA, { ...SEM_FILTROS, contasOcultas: [1, 4] })).toEqual([])
  })

  test('filtros juntos', () => {
    const filtros = { ...SEM_FILTROS, categoria: 1, contasOcultas: [4] }
    expect(ids(filtrarTransacoes(LISTA, filtros))).toEqual([1])
  })

  test('pelo tamanho do valor, sem olhar o sinal, mantendo a data nos empates', () => {
    expect(ids(filtrarTransacoes(LISTA, { ...SEM_FILTROS, ordem: 'maior' }))).toEqual([
      2, 5, 3, 1, 6, 4
    ])
    expect(ids(filtrarTransacoes(LISTA, { ...SEM_FILTROS, ordem: 'menor' }))).toEqual([
      4, 1, 6, 3, 5, 2
    ])
    expect(filtrando({ ...SEM_FILTROS, ordem: 'maior' })).toBe(false)
  })

  test('não muda a lista recebida', () => {
    const copia = [...LISTA]
    filtrarTransacoes(LISTA, { ...SEM_FILTROS, ordem: 'maior' })
    expect(LISTA).toEqual(copia)
  })
})

describe('semanasDoMes', () => {
  test('janeiro de 2026 começa numa quinta e tem 31 dias', () => {
    const semanas = semanasDoMes('2026-01')
    expect(semanas[0]).toEqual([null, null, null, null, '2026-01-01', '2026-01-02', '2026-01-03'])
    expect(semanas.flat().filter(Boolean)).toHaveLength(31)
    expect(semanas.every((semana) => semana.length === 7)).toBe(true)
    expect(semanas.at(-1)).toEqual([
      '2026-01-25',
      '2026-01-26',
      '2026-01-27',
      '2026-01-28',
      '2026-01-29',
      '2026-01-30',
      '2026-01-31'
    ])
  })

  test('fevereiro de 2028 tem 29 dias', () => {
    expect(semanasDoMes('2028-02').flat().filter(Boolean).at(-1)).toBe('2028-02-29')
  })
})
