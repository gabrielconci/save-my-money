import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { abrirBanco } from '../src/main/banco/abrirBanco'
import { lerVersao, migracoes, migrar } from '../src/main/banco/migracoes'
import { listarRegras, preencherSemCategoria } from '../src/main/banco/regras'
import { listarTransacoes } from '../src/main/banco/transacoes'
import {
  escolherCategoria,
  normalizarTexto,
  type Regra
} from '../src/main/categorias/escolherCategoria'

const ALIMENTACAO = 1
const MERCADO = 2
const TRANSPORTE = 4
const COMPRAS = 7

describe('escolherCategoria', () => {
  const regras: Regra[] = [
    { termo: 'ifood', categoriaId: ALIMENTACAO },
    { termo: 'mercado', categoriaId: MERCADO },
    { termo: 'mercado livre', categoriaId: COMPRAS },
    { termo: 'posto', categoriaId: TRANSPORTE },
    { termo: 'pao de acucar', categoriaId: MERCADO }
  ]

  test('ignora maiúsculas, acentos e sinais', () => {
    expect(normalizarTexto('  IFOOD *Restaurante  São-João ')).toBe('ifood restaurante sao joao')
    expect(escolherCategoria('IFOOD *Restaurante Fictício', regras)).toBe(ALIMENTACAO)
    expect(escolherCategoria('Pão de Açúcar Loja 1', regras)).toBe(MERCADO)
  })

  test('o termo precisa ser palavra inteira', () => {
    expect(escolherCategoria('Posto Fictício', regras)).toBe(TRANSPORTE)
    expect(escolherCategoria('Composto Fictício', regras)).toBeNull()
    expect(escolherCategoria('Supermercados Fictícios', regras)).toBeNull()
  })

  test('o termo mais longo ganha, em qualquer ordem', () => {
    expect(escolherCategoria('Mercado Livre *Loja Fictícia', regras)).toBe(COMPRAS)
    expect(escolherCategoria('Mercado Livre', [...regras].reverse())).toBe(COMPRAS)
    expect(escolherCategoria('Mercado do Bairro', regras)).toBe(MERCADO)
  })

  test('sem regra que sirva, fica sem categoria', () => {
    expect(escolherCategoria('Loja Fictícia', regras)).toBeNull()
    expect(escolherCategoria('', regras)).toBeNull()
  })
})

describe('regras no banco', () => {
  let banco: DatabaseSync

  beforeEach(() => {
    banco = abrirBanco(':memory:')
  })

  afterEach(() => {
    banco.close()
  })

  test('vêm com as regras iniciais, já normalizadas', () => {
    const regras = listarRegras(banco)
    expect(regras).toHaveLength(32)
    expect(regras).toContainEqual({ termo: 'ifood', categoriaId: ALIMENTACAO })
    expect(regras).toContainEqual({ termo: 'mercado livre', categoriaId: COMPRAS })
    expect(regras.every(({ termo }) => termo === normalizarTexto(termo))).toBe(true)
  })

  test('o banco recusa termo fora do padrão ou repetido', () => {
    const inserir = banco.prepare(
      'INSERT INTO regras_categoria (termo, categoria_id) VALUES (?, 1)'
    )
    for (const termo of ['', ' ifood', 'IFOOD', 'pão', 'dois  espacos', 'ifood']) {
      expect(() => inserir.run(termo), termo).toThrow()
    }
    expect(() => inserir.run('nova regra 2')).not.toThrow()
  })

  test('ao atualizar o banco, só os gastos importados sem categoria são preenchidos', () => {
    const antigo = new DatabaseSync(':memory:')
    migrar(antigo, migracoes.slice(0, 3))
    antigo.exec(`
      INSERT INTO transacoes
        (conta_id, identificador, data, descricao, valor_centavos, transferencia, categoria_id)
      VALUES
        (4, 'a', '2026-01-10', 'IFOOD *Fictício', -3000, 0, NULL),
        (4, 'b', '2026-01-11', 'Uber Fictício', -2000, 0, 7),
        (4, 'c', '2026-01-12', 'Posto Fictício', -1000, 1, NULL),
        (1, 'd', '2026-01-13', 'Estorno iFood', 500, 0, NULL),
        (4, 'e', '2026-01-14', 'Loja sem regra', -900, 0, NULL),
        (1, NULL, '2026-01-15', 'Padaria anotada', -700, 0, NULL);
    `)
    migrar(antigo)
    expect(lerVersao(antigo)).toBe(migracoes.length)
    const categorias = listarTransacoes(antigo, '2026-01').map((t) => [t.descricao, t.categoriaId])
    expect(categorias).toEqual([
      ['Padaria anotada', null],
      ['Loja sem regra', null],
      ['Estorno iFood', null],
      ['Posto Fictício', null],
      ['Uber Fictício', 7],
      ['IFOOD *Fictício', ALIMENTACAO]
    ])
    expect(preencherSemCategoria(antigo)).toBe(0)
    antigo.close()
  })
})
