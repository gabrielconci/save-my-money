import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { abrirBanco } from '../src/main/banco/abrirBanco'
import { listarTransacoes } from '../src/main/banco/transacoes'
import { validarClassificacao } from '../src/main/gastos/validarClassificacao'
import { criarImportador, type Importador } from '../src/main/importacao/importador'
import { FATURA_NUBANK, montarPdf } from './pdfFicticio'

const NUBANK = 1
const INTER = 2
const MERCADO_PAGO = 3
const CARTAO_NUBANK = 4
const ALIMENTACAO = 1

const nubank = readFileSync(join(__dirname, 'fixtures', 'nubank-conta.ofx'))
const inter = readFileSync(join(__dirname, 'fixtures', 'inter-conta.ofx'))
const fatura = montarPdf(FATURA_NUBANK)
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
  test('traz conta, período e totais, sem gravar nada', async () => {
    expect(await importador.abrir('nubank.ofx', nubank)).toMatchObject({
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

  test('reconhece o Inter', async () => {
    expect(await importador.abrir('inter.ofx', inter)).toMatchObject({
      previa: { contaId: INTER, contaTravada: true }
    })
  })

  test('não deixa trocar a conta de um banco reconhecido', async () => {
    await importador.abrir('nubank.ofx', nubank)
    expect(importador.escolherConta(INTER).ok).toBe(false)
  })

  test('banco desconhecido exige escolher uma conta corrente', async () => {
    expect(await importador.abrir('outro.ofx', desconhecido)).toMatchObject({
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
  test('usa as transferências marcadas na tela, não as sugeridas', async () => {
    await importador.abrir('nubank.ofx', nubank)
    expect(importador.salvar(['ficticio-0002'])).toEqual({ ok: true, novos: 3, jaImportados: 0 })
    expect(salvas().map((t) => [t.valorCentavos, t.transferencia])).toEqual([
      [-123456, false],
      [-3590, true],
      [500000, false]
    ])
  })

  test.each([null, 'ficticio-0002', [1], ['inexistente']])('recusa %j da tela', async (dados) => {
    await importador.abrir('nubank.ofx', nubank)
    expect(importador.salvar(dados).ok).toBe(false)
    expect(salvas()).toEqual([])
  })

  test('só salva uma vez por arquivo aberto', async () => {
    await importador.abrir('nubank.ofx', nubank)
    importador.salvar([])
    expect(importador.salvar([]).ok).toBe(false)
  })

  test('cancelar ou abrir um arquivo ruim descarta o anterior', async () => {
    await importador.abrir('nubank.ofx', nubank)
    importador.cancelar()
    expect(importador.salvar([]).ok).toBe(false)

    await importador.abrir('nubank.ofx', nubank)
    expect((await importador.abrir('ruim.ofx', Buffer.from('texto'))).ok).toBe(false)
    expect(importador.salvar([]).ok).toBe(false)
  })
})

describe('fatura do cartão Nubank em PDF', () => {
  test('abre no cartão, com o total e os pagamentos já marcados como transferência', async () => {
    const resposta = await importador.abrir('fatura.pdf', fatura)
    expect(resposta).toMatchObject({
      ok: true,
      previa: {
        contaId: CARTAO_NUBANK,
        contaTravada: true,
        inicio: '2026-01-10',
        fim: '2026-01-20',
        entradasCentavos: 20000,
        saidasCentavos: -113000,
        fatura: { vencimento: '2026-02-12', totalCentavos: 113000 }
      }
    })
    const itens = resposta.ok ? resposta.previa.itens : []
    expect(itens.map((item) => [item.descricao, item.transferencia])).toEqual([
      ['Padaria Imaginária', false],
      ['Loja Exemplo - Parcela 1/3', false],
      ['Pagamento em 15 JAN', true]
    ])
    expect(importador.escolherConta(NUBANK).ok).toBe(false)
  })

  test('sugere a categoria pelas regras e salva com ela', async () => {
    const resposta = await importador.abrir('fatura.pdf', fatura)
    const itens = resposta.ok ? resposta.previa.itens : []
    expect(itens.map((item) => item.categoriaId)).toEqual([ALIMENTACAO, null, null])
    importador.salvar(['2026-02-12/3'])
    expect(salvas().map((t) => [t.descricao, t.categoriaId])).toEqual([
      ['Loja Exemplo - Parcela 1/3', null],
      ['Pagamento em 15 JAN', null],
      ['Padaria Imaginária', ALIMENTACAO]
    ])
  })

  test('gasto marcado como transferência na prévia é salvo sem categoria', async () => {
    await importador.abrir('fatura.pdf', fatura)
    importador.salvar(['2026-02-12/1', '2026-02-12/3'])
    expect(salvas().find((t) => t.descricao === 'Padaria Imaginária')).toMatchObject({
      transferencia: true,
      categoriaId: null
    })
  })

  test('salva no cartão e não duplica ao importar de novo', async () => {
    await importador.abrir('fatura.pdf', fatura)
    expect(importador.salvar(['2026-02-12/3'])).toEqual({ ok: true, novos: 3, jaImportados: 0 })
    expect(salvas().map((t) => [t.contaId, t.valorCentavos, t.transferencia])).toEqual([
      [CARTAO_NUBANK, -110000, false],
      [CARTAO_NUBANK, 20000, true],
      [CARTAO_NUBANK, -3000, false]
    ])

    const denovo = await importador.abrir('fatura.pdf', fatura)
    expect(denovo.ok && denovo.previa.itens.every((item) => item.situacao === 'importado')).toBe(
      true
    )
    expect(salvas()).toHaveLength(3)
  })

  test('decide pelo conteúdo, não pelo nome do arquivo', async () => {
    expect(await importador.abrir('fatura.ofx', fatura)).toMatchObject({
      previa: { contaId: CARTAO_NUBANK }
    })
    expect((await importador.abrir('extrato.pdf', nubank)).ok).toBe(true)
  })

  test('recusa a fatura cuja soma não bate com o total, sem guardar nada', async () => {
    const errada = FATURA_NUBANK.map((pagina) =>
      pagina.map((linha) =>
        linha[0] === 'Total a pagar' ? ['Total a pagar', 'R$ 1.130,01'] : linha
      )
    )
    expect(await importador.abrir('errada.pdf', montarPdf(errada))).toEqual({
      ok: false,
      erro: 'A soma dos lançamentos não bate com o total da fatura. Nada foi salvo.'
    })
    expect(importador.salvar([]).ok).toBe(false)
  })

  test('recusa um PDF que não é fatura do Nubank', async () => {
    const outro = await importador.abrir('outro.pdf', montarPdf([[['Um documento qualquer']]]))
    expect(outro).toMatchObject({ ok: false, erro: expect.stringContaining('Nubank') })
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
