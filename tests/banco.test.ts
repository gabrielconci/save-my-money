import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { abrirBanco } from '../src/main/banco/abrirBanco'
import { listarCategorias } from '../src/main/banco/categorias'
import { listarContas } from '../src/main/banco/contas'
import { lerVersao, migracoes, migrar } from '../src/main/banco/migracoes'
import {
  atualizarGasto,
  criarTransacao,
  excluirGasto,
  listarTransacoes
} from '../src/main/banco/transacoes'

const gasto = {
  contaId: 1,
  categoriaId: null,
  data: '2026-01-15',
  descricao: 'Mercado fictício',
  valorCentavos: -1050
}

// O que o banco acrescenta a um gasto anotado à mão.
const aMao = { importada: false, transferencia: false }

let banco: DatabaseSync

beforeEach(() => {
  banco = abrirBanco(':memory:')
})

afterEach(() => {
  banco.close()
})

describe('migrações', () => {
  test('cria as cinco contas do plano', () => {
    expect(listarContas(banco).map(({ nome, tipo }) => [nome, tipo])).toEqual([
      ['Nubank', 'corrente'],
      ['Inter', 'corrente'],
      ['Mercado Pago', 'corrente'],
      ['Nubank', 'cartao'],
      ['Inter', 'cartao']
    ])
  })

  test('cria as dez categorias', () => {
    const nomes = listarCategorias(banco).map(({ nome }) => nome)
    expect(nomes).toHaveLength(10)
    expect(nomes[0]).toBe('Alimentação')
    expect(nomes[9]).toBe('Outros')
  })

  test('atualiza um banco da versão 1 sem perder os gastos', () => {
    const antigo = new DatabaseSync(':memory:')
    migrar(antigo, migracoes.slice(0, 1))
    antigo.exec(`INSERT INTO transacoes (conta_id, data, descricao, valor_centavos)
                 VALUES (4, '2026-01-10', 'Gasto antigo fictício', -3590)`)
    migrar(antigo)
    expect(lerVersao(antigo)).toBe(migracoes.length)
    expect(listarTransacoes(antigo, '2026-01')).toEqual([
      {
        id: 1,
        contaId: 4,
        categoriaId: null,
        data: '2026-01-10',
        descricao: 'Gasto antigo fictício',
        valorCentavos: -3590,
        ...aMao
      }
    ])
    antigo.close()
  })

  test('rodar de novo não muda nem duplica nada', () => {
    criarTransacao(banco, gasto)
    migrar(banco)
    expect(lerVersao(banco)).toBe(migracoes.length)
    expect(listarContas(banco)).toHaveLength(5)
    expect(listarTransacoes(banco, '2026-01')).toHaveLength(1)
  })

  test('desfaz por inteiro uma migração que falha', () => {
    const comErro = [...migracoes, 'CREATE TABLE nova (id INTEGER) STRICT; COMANDO INVALIDO;']
    expect(() => migrar(banco, comErro)).toThrow()
    expect(lerVersao(banco)).toBe(migracoes.length)
    expect(banco.prepare("SELECT name FROM sqlite_schema WHERE name = 'nova'").get()).toBe(
      undefined
    )
  })

  test('recusa um banco de uma versão mais nova do app', () => {
    banco.exec(`PRAGMA user_version = ${migracoes.length + 1}`)
    expect(() => migrar(banco)).toThrow('versão mais nova')
  })
})

describe('transações', () => {
  test('lista só o mês pedido, do primeiro ao último dia', () => {
    for (const data of ['2025-12-31', '2026-01-01', '2026-01-31', '2026-02-01']) {
      criarTransacao(banco, { ...gasto, data })
    }
    expect(listarTransacoes(banco, '2026-01').map(({ data }) => data)).toEqual([
      '2026-01-31',
      '2026-01-01'
    ])
  })

  test('salva e lista da mais recente para a mais antiga', () => {
    const antiga = criarTransacao(banco, gasto)
    const recente = criarTransacao(banco, { ...gasto, data: '2026-01-31', valorCentavos: 500000 })
    expect(listarTransacoes(banco, '2026-01')).toEqual([
      { ...gasto, ...aMao, id: recente, data: '2026-01-31', valorCentavos: 500000 },
      { ...gasto, ...aMao, id: antiga }
    ])
  })

  test.each([
    ['valor decimal', { valorCentavos: -10.5 }],
    ['valor zero', { valorCentavos: 0 }],
    ['data inexistente', { data: '2026-02-30' }],
    ['data em outro formato', { data: '15/01/2026' }],
    ['data com horário', { data: '2026-01-15 10:00' }],
    ['descrição vazia', { descricao: '  ' }],
    ['conta inexistente', { contaId: 999 }],
    ['categoria inexistente', { categoriaId: 999 }]
  ])('recusa %s', (_, mudanca) => {
    expect(() => criarTransacao(banco, { ...gasto, ...mudanca })).toThrow()
    expect(listarTransacoes(banco, '2026-01')).toEqual([])
  })
})

describe('editar e excluir gastos', () => {
  test('edita só o gasto escolhido', () => {
    const outro = criarTransacao(banco, gasto)
    const id = criarTransacao(banco, gasto)
    const corrigido = {
      ...gasto,
      contaId: 4,
      categoriaId: 5,
      descricao: 'Farmácia fictícia',
      valorCentavos: -2000
    }
    expect(atualizarGasto(banco, id, corrigido)).toBe(true)
    expect(listarTransacoes(banco, '2026-01')).toEqual([
      { ...corrigido, ...aMao, id },
      { ...gasto, ...aMao, id: outro }
    ])
  })

  test('exclui só o gasto escolhido', () => {
    const outro = criarTransacao(banco, gasto)
    const id = criarTransacao(banco, gasto)
    expect(excluirGasto(banco, id)).toBe(true)
    expect(listarTransacoes(banco, '2026-01')).toEqual([{ ...gasto, ...aMao, id: outro }])
  })

  test('avisa quando o gasto não existe', () => {
    expect(atualizarGasto(banco, 999, gasto)).toBe(false)
    expect(excluirGasto(banco, 999)).toBe(false)
  })

  test('não mexe em entradas', () => {
    const id = criarTransacao(banco, { ...gasto, valorCentavos: 500000 })
    expect(atualizarGasto(banco, id, gasto)).toBe(false)
    expect(excluirGasto(banco, id)).toBe(false)
    expect(listarTransacoes(banco, '2026-01')).toHaveLength(1)
  })
})
