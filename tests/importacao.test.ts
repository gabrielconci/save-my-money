import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { abrirBanco } from '../src/main/banco/abrirBanco'
import { preverImportacao, salvarImportacao } from '../src/main/banco/importacao'
import {
  atualizarGasto,
  classificarImportada,
  criarTransacao,
  excluirGasto,
  listarTransacoes
} from '../src/main/banco/transacoes'
import { compararComSalvos } from '../src/main/importacao/compararComSalvos'
import { lerOfx, type Lancamento } from '../src/main/importacao/lerOfx'
import { pareceTransferencia } from '../src/main/importacao/pareceTransferencia'

const NUBANK = 1
const INTER = 2

const pix: Lancamento = {
  identificador: 'ficticio-1',
  data: '2026-01-15',
  descricao: 'Pix fictício',
  valorCentavos: -5000
}
const gasto = {
  contaId: NUBANK,
  categoriaId: null,
  data: '2026-01-14',
  descricao: 'Anotação fictícia',
  valorCentavos: -5000
}

describe('pareceTransferencia', () => {
  test.each([
    ['Pagamento de fatura', -100],
    ['PAGAMENTO DA FATURA', -100],
    ['Pagamento efetuado: "Fatura cartão Inter"', -100],
    ['Aplicação RDB', -100],
    ['Aplicacao: "CDB fictício"', -100],
    ['Resgate RDB', 100]
  ])('sim: %s (%i)', (descricao, valor) => {
    expect(pareceTransferencia(descricao, valor)).toBe(true)
  })

  test.each([
    ['Pagamento de fatura - Energia Fictícia', -100],
    ['Pix enviado', -100],
    ['Aplicação de película', -100],
    ['Resgate de pontos', 100],
    ['Pagamento de fatura', 100],
    ['Salário', 100]
  ])('não: %s (%i)', (descricao, valor) => {
    expect(pareceTransferencia(descricao, valor)).toBe(false)
  })
})

describe('compararComSalvos', () => {
  const anotacao = { identificador: null, data: '2026-01-15', valorCentavos: -5000 }
  const comparar = (salvo: typeof anotacao): unknown => {
    const resultado = compararComSalvos([pix], [salvo])
    return resultado.ok && resultado.itens[0].pareceAnotacao
  }

  test('avisa de anotação com mesmo valor em até 3 dias, até na virada do mês', () => {
    expect(comparar({ ...anotacao, data: '2026-01-12' })).toBe(true)
    expect(comparar({ ...anotacao, data: '2026-01-18' })).toBe(true)
    expect(comparar({ ...anotacao, data: '2026-01-11' })).toBe(false)
    expect(comparar({ ...anotacao, valorCentavos: -5001 })).toBe(false)

    const virada = compararComSalvos(
      [{ ...pix, data: '2026-02-01' }],
      [{ ...anotacao, data: '2026-01-31' }]
    )
    expect(virada).toMatchObject({ itens: [{ pareceAnotacao: true }] })
  })

  test.each([
    ['valor', { valorCentavos: -5001 }],
    ['data', { data: '2026-01-16' }]
  ])('recusa identificador já importado com outro %s', (_, mudanca) => {
    const salvo = { identificador: 'ficticio-1', data: '2026-01-15', valorCentavos: -5000 }
    expect(compararComSalvos([pix], [{ ...salvo, ...mudanca }])).toEqual({
      ok: false,
      erro: expect.stringContaining('lançamento 1')
    })
  })
})

describe('importar para o banco', () => {
  let banco: DatabaseSync

  beforeEach(() => {
    banco = abrirBanco(':memory:')
  })

  afterEach(() => {
    banco.close()
  })

  const conferido = { ...pix, transferencia: false, categoriaId: null }

  test('importar o mesmo arquivo duas vezes não duplica nada', () => {
    const leitura = lerOfx(readFileSync(join(__dirname, 'fixtures', 'nubank-conta.ofx')))
    if (!leitura.ok) throw new Error(leitura.erro)
    const previa = preverImportacao(banco, NUBANK, leitura.extrato.lancamentos)
    if (!previa.ok) throw new Error(previa.erro)
    expect(previa.itens.map((item) => [item.situacao, item.transferencia])).toEqual([
      ['novo', false],
      ['novo', false],
      ['novo', true]
    ])
    expect(listarTransacoes(banco, '2026-01')).toEqual([])

    expect(salvarImportacao(banco, NUBANK, previa.itens)).toEqual({
      ok: true,
      novos: 3,
      jaImportados: 0
    })
    const salvas = listarTransacoes(banco, '2026-01')
    expect(salvas.map((t) => [t.valorCentavos, t.importada, t.transferencia])).toEqual([
      [-123456, true, true],
      [-3590, true, false],
      [500000, true, false]
    ])

    expect(salvarImportacao(banco, NUBANK, previa.itens)).toEqual({
      ok: true,
      novos: 0,
      jaImportados: 3
    })
    expect(listarTransacoes(banco, '2026-01')).toEqual(salvas)
  })

  test('de um arquivo em parte repetido, grava só o que é novo', () => {
    salvarImportacao(banco, NUBANK, [conferido])
    const outro = { ...conferido, identificador: 'ficticio-2' }
    expect(salvarImportacao(banco, NUBANK, [conferido, outro])).toEqual({
      ok: true,
      novos: 1,
      jaImportados: 1
    })
  })

  test('o mesmo identificador em outra conta é outro lançamento', () => {
    salvarImportacao(banco, NUBANK, [conferido])
    expect(salvarImportacao(banco, INTER, [conferido])).toMatchObject({ novos: 1 })
  })

  test('se um lançamento falhar, nenhum entra', () => {
    const invalido = { ...conferido, identificador: 'ficticio-2', data: '2026-02-30' }
    expect(() => salvarImportacao(banco, NUBANK, [conferido, invalido])).toThrow()
    expect(listarTransacoes(banco, '2026-01')).toEqual([])
  })

  test('o banco recusa repetição mesmo sem passar pela comparação', () => {
    const inserir = banco.prepare(
      `INSERT INTO transacoes (conta_id, identificador, data, descricao, valor_centavos)
       VALUES (1, 'igual', '2026-01-15', 'Fictício', -100)`
    )
    inserir.run()
    expect(() => inserir.run()).toThrow('UNIQUE')
  })

  test('avisa quando parece com uma anotação, mas só da mesma conta', () => {
    criarTransacao(banco, gasto)
    expect(preverImportacao(banco, NUBANK, [pix])).toMatchObject({
      itens: [{ situacao: 'novo', pareceAnotacao: true }]
    })
    expect(preverImportacao(banco, INTER, [pix])).toMatchObject({
      itens: [{ pareceAnotacao: false }]
    })
  })

  test('em um importado, só muda a categoria e a marca de transferência', () => {
    salvarImportacao(banco, NUBANK, [conferido])
    const [importada] = listarTransacoes(banco, '2026-01')

    expect(atualizarGasto(banco, importada.id, gasto)).toBe(false)
    expect(excluirGasto(banco, importada.id)).toBe(false)

    const mudar = { categoriaId: 2, transferencia: false }
    expect(classificarImportada(banco, importada.id, mudar)).toBe(true)
    expect(listarTransacoes(banco, '2026-01')).toEqual([{ ...importada, categoriaId: 2 }])

    expect(classificarImportada(banco, importada.id, { ...mudar, transferencia: true })).toBe(true)
    expect(listarTransacoes(banco, '2026-01')).toEqual([{ ...importada, transferencia: true }])
  })

  test('entrada importada não recebe categoria, mas pode ser transferência', () => {
    salvarImportacao(banco, NUBANK, [{ ...conferido, valorCentavos: 5000 }])
    const [{ id }] = listarTransacoes(banco, '2026-01')
    expect(classificarImportada(banco, id, { categoriaId: 2, transferencia: false })).toBe(false)
    expect(classificarImportada(banco, id, { categoriaId: null, transferencia: true })).toBe(true)
  })

  test('classificar não mexe em gasto anotado à mão', () => {
    const id = criarTransacao(banco, gasto)
    expect(classificarImportada(banco, id, { categoriaId: 2, transferencia: true })).toBe(false)
  })
})
