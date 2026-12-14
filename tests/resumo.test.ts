import { describe, expect, test } from 'vitest'
import type { Transacao } from '../src/compartilhado/tipos'
import { resumirGastos } from '../src/main/resumo/resumirGastos'
import { mudarMes, nomeDoMes } from '../src/renderer/src/mes'

const categorias = [
  { id: 1, nome: 'Alimentação' },
  { id: 2, nome: 'Mercado' }
]

function transacao(categoriaId: number | null, valorCentavos: number): Transacao {
  return {
    id: 1,
    contaId: 1,
    categoriaId,
    data: '2026-01-15',
    descricao: 'Teste fictício',
    valorCentavos,
    importada: false,
    transferencia: false
  }
}

describe('resumirGastos', () => {
  test('soma por categoria, da maior para a menor, com "Sem categoria" no fim', () => {
    const resumo = resumirGastos(
      [transacao(null, -5000), transacao(1, -1000), transacao(2, -3000), transacao(1, -1000)],
      categorias
    )
    expect(resumo).toEqual({
      totalCentavos: -10000,
      categorias: [
        { categoriaId: 2, nome: 'Mercado', totalCentavos: -3000, percentual: 30 },
        { categoriaId: 1, nome: 'Alimentação', totalCentavos: -2000, percentual: 20 },
        { categoriaId: null, nome: 'Sem categoria', totalCentavos: -5000, percentual: 50 }
      ]
    })
  })

  test('a soma das categorias é igual ao total, sem perder centavos', () => {
    const resumo = resumirGastos(
      [transacao(1, -10), transacao(2, -20), transacao(null, -3333)],
      categorias
    )
    expect(resumo.totalCentavos).toBe(-3363)
    expect(resumo.categorias.reduce((soma, linha) => soma + linha.totalCentavos, 0)).toBe(-3363)
  })

  test('não conta entradas', () => {
    expect(resumirGastos([transacao(null, 500000)], categorias)).toEqual({
      totalCentavos: 0,
      categorias: []
    })
  })

  test('não conta transferências', () => {
    const fatura = { ...transacao(null, -90000), transferencia: true }
    expect(resumirGastos([fatura, transacao(1, -1000)], categorias).totalCentavos).toBe(-1000)
  })

  test('mês vazio tem total zero', () => {
    expect(resumirGastos([], categorias)).toEqual({ totalCentavos: 0, categorias: [] })
  })
})

test('muda de mês passando pela virada do ano', () => {
  expect(mudarMes('2026-01', -1)).toBe('2025-12')
  expect(mudarMes('2025-12', 1)).toBe('2026-01')
  expect(mudarMes('2026-05', 1)).toBe('2026-06')
})

test('escreve o mês por extenso', () => {
  expect(nomeDoMes('2026-02')).toBe('fevereiro de 2026')
})
