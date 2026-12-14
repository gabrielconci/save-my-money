import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { abrirBanco } from '../src/main/banco/abrirBanco'
import { listarTransacoes } from '../src/main/banco/transacoes'
import { validarClassificacao } from '../src/main/gastos/validarClassificacao'
import { criarImportador, type Importador } from '../src/main/importacao/importador'

const NUBANK = 1
const INTER = 2
const MERCADO_PAGO = 3
const CARTAO_NUBANK = 4

const nubank = readFileSync(join(__dirname, 'fixtures', 'nubank-conta.ofx'))
const inter = readFileSync(join(__dirname, 'fixtures', 'inter-conta.ofx'))
const desconhecido = Buffer.from(nubank.toString().replace('<BANKID>0260', '<BANKID>9999'))

let banco: DatabaseSync
let importador: Importador

beforeEach(() => {
  banco = abrirBanco(':memory:')
  importador = criarImportador(banco)
})

afterEach(() => {
  banco.close()
})

const salvas = (): ReturnType<typeof listarTransacoes> => listarTransacoes(banco, '2026-01')

describe('prévia', () => {
  test('traz conta, período e totais, sem gravar nada', () => {
    expect(importador.abrir('nubank.ofx', nubank)).toMatchObject({
      ok: true,
      previa: {
        nomeArquivo: 'nubank.ofx',
        contaId: NUBANK,
        contaTravada: true,
        inicio: '2026-01-05',
        fim: '2026-01-20',
        entradasCentavos: 500000,
        saidasCentavos: -127046
      }
    })
    expect(salvas()).toEqual([])
  })

  test('reconhece o Inter', () => {
    expect(importador.abrir('inter.ofx', inter)).toMatchObject({
      previa: { contaId: INTER, contaTravada: true }
    })
  })

  test('não deixa trocar a conta de um banco reconhecido', () => {
    importador.abrir('nubank.ofx', nubank)
    expect(importador.escolherConta(INTER).ok).toBe(false)
  })

  test('banco desconhecido exige escolher uma conta corrente', () => {
    expect(importador.abrir('outro.ofx', desconhecido)).toMatchObject({
      previa: { contaId: null, contaTravada: false }
    })
    expect(importador.salvar([]).ok).toBe(false)
    expect(importador.escolherConta(CARTAO_NUBANK).ok).toBe(false)
    expect(importador.escolherConta('3').ok).toBe(false)
    expect(importador.escolherConta(MERCADO_PAGO)).toMatchObject({
      previa: { contaId: MERCADO_PAGO }
    })
    expect(importador.salvar([])).toMatchObject({ ok: true, novos: 3 })
    expect(salvas().every(({ contaId }) => contaId === MERCADO_PAGO)).toBe(true)
  })
})

describe('salvar', () => {
  test('usa as transferências marcadas na tela, não as sugeridas', () => {
    importador.abrir('nubank.ofx', nubank)
    expect(importador.salvar(['ficticio-0002'])).toEqual({ ok: true, novos: 3, jaImportados: 0 })
    expect(salvas().map((t) => [t.valorCentavos, t.transferencia])).toEqual([
      [-123456, false],
      [-3590, true],
      [500000, false]
    ])
  })

  test.each([null, 'ficticio-0002', [1], ['inexistente']])('recusa %j da tela', (dados) => {
    importador.abrir('nubank.ofx', nubank)
    expect(importador.salvar(dados).ok).toBe(false)
    expect(salvas()).toEqual([])
  })

  test('só salva uma vez por arquivo aberto', () => {
    importador.abrir('nubank.ofx', nubank)
    importador.salvar([])
    expect(importador.salvar([]).ok).toBe(false)
  })

  test('cancelar ou abrir um arquivo ruim descarta o anterior', () => {
    importador.abrir('nubank.ofx', nubank)
    importador.cancelar()
    expect(importador.salvar([]).ok).toBe(false)

    importador.abrir('nubank.ofx', nubank)
    expect(importador.abrir('ruim.ofx', Buffer.from('texto')).ok).toBe(false)
    expect(importador.salvar([]).ok).toBe(false)
  })
})

test('validarClassificacao só aceita categoria existente e marca sim ou não', () => {
  const certa = { categoriaId: 2, transferencia: false }
  expect(validarClassificacao(certa, [2])).toEqual(certa)
  expect(validarClassificacao({ categoriaId: null, transferencia: true }, [2])).not.toBeNull()
  expect(validarClassificacao(certa, [1])).toBeNull()
  expect(validarClassificacao({ categoriaId: 2 }, [2])).toBeNull()
  expect(validarClassificacao({ transferencia: true }, [2])).toBeNull()
  expect(validarClassificacao(null, [2])).toBeNull()
})
