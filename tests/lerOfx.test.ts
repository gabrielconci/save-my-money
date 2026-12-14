import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { lerOfx, type LeituraOfx } from '../src/main/importacao/lerOfx'

const abrir = (nome: string): Uint8Array => readFileSync(join(__dirname, 'fixtures', nome))
const ler = (texto: string): LeituraOfx => lerOfx(new TextEncoder().encode(texto))

const LANCAMENTO =
  '<STMTTRN><DTPOSTED>20260115<TRNAMT>-10.00<FITID>a1<MEMO>Teste fictício</STMTTRN>'

function montar(lancamentos: string, moeda = 'BRL'): string {
  return `<OFX><STMTRS><CURDEF>${moeda}<BANKTRANLIST>${lancamentos}</BANKTRANLIST></STMTRS></OFX>`
}

function lerUm(de: string, para: string): LeituraOfx {
  expect(LANCAMENTO).toContain(de)
  return ler(montar(LANCAMENTO.replace(de, para)))
}

describe('arquivos completos', () => {
  test('lê um extrato no estilo do Nubank', () => {
    expect(lerOfx(abrir('nubank-conta.ofx'))).toEqual({
      ok: true,
      extrato: {
        codigoBanco: '260',
        lancamentos: [
          {
            identificador: 'ficticio-0001',
            data: '2026-01-05',
            descricao: 'Transferência recebida - Empresa Fictícia Ltda',
            valorCentavos: 500000
          },
          {
            identificador: 'ficticio-0002',
            data: '2026-01-15',
            descricao: 'Compra no débito - Padaria Fictícia & Filhos',
            valorCentavos: -3590
          },
          {
            identificador: 'ficticio-0003',
            data: '2026-01-20',
            descricao: 'Pagamento de fatura',
            valorCentavos: -123456
          }
        ]
      }
    })
  })

  test('lê um extrato no estilo do Inter: sem fechar as tags e em Windows-1252', () => {
    expect(lerOfx(abrir('inter-conta.ofx'))).toEqual({
      ok: true,
      extrato: {
        codigoBanco: '77',
        lancamentos: [
          {
            identificador: '202601100001',
            data: '2026-01-10',
            descricao: 'Pix enviado: "Farmácia Fictícia"',
            valorCentavos: -8050
          },
          {
            identificador: '202601120001',
            data: '2026-01-12',
            descricao: 'Pix recebido: "Pessoa Fictícia"',
            valorCentavos: 20000
          }
        ]
      }
    })
  })

  test('aceita um mês sem lançamentos', () => {
    expect(ler(montar(''))).toEqual({ ok: true, extrato: { codigoBanco: null, lancamentos: [] } })
  })
})

describe('valores', () => {
  test.each([
    ['-1.15', -115],
    ['-0.05', -5],
    ['+35.9', 3590],
    ['1234', 123400],
    ['-35,90', -3590]
  ])('lê %s como %i centavos', (valor, valorCentavos) => {
    expect(lerUm('-10.00', valor)).toMatchObject({
      ok: true,
      extrato: { lancamentos: [{ valorCentavos }] }
    })
  })

  test.each(['', 'abc', '1,234.56', '10.999', '1e3', '--5'])('recusa o valor "%s"', (valor) => {
    expect(lerUm('-10.00', valor)).toEqual({ ok: false, erro: expect.stringContaining('valor') })
  })

  test('ignora lançamento de valor zero', () => {
    expect(lerUm('-10.00', '-0.00')).toMatchObject({ ok: true, extrato: { lancamentos: [] } })
  })
})

describe('datas', () => {
  test.each(['20260115', '202601152359', '20260115235959[-3:BRT]', '20260115000000.000[0:GMT]'])(
    'lê o dia de %s sem mudar o fuso',
    (data) => {
      expect(lerUm('20260115', data)).toMatchObject({
        ok: true,
        extrato: { lancamentos: [{ data: '2026-01-15' }] }
      })
    }
  )

  test.each(['', '20260230', '15/01/2026', '2026011'])('recusa a data "%s"', (data) => {
    expect(lerUm('20260115', data)).toEqual({ ok: false, erro: expect.stringContaining('data') })
  })
})

describe('recusa o arquivo inteiro', () => {
  test.each([
    ['sem identificador', montar(LANCAMENTO.replace('a1', '')), 'identificador'],
    ['com identificador repetido', montar(LANCAMENTO + LANCAMENTO), 'lançamento 2'],
    ['com lançamento cortado', montar(LANCAMENTO + '<STMTTRN><DTPOSTED>2026'), 'cortado'],
    ['baixado pela metade', montar(LANCAMENTO).slice(0, -20), 'incompleto'],
    ['que não é OFX', 'data;valor', 'não é um extrato OFX'],
    ['em outra moeda', montar(LANCAMENTO, 'USD'), 'reais'],
    ['de cartão', '<OFX><CCSTMTRS></CCSTMTRS></OFX>', 'cartão'],
    ['sem conta', '<OFX></OFX>', 'extrato de conta'],
    ['com duas contas', '<OFX><STMTRS></STMTRS><STMTRS></STMTRS></OFX>', 'mais de uma conta']
  ])('%s', (_, texto, erro) => {
    expect(ler(texto)).toEqual({ ok: false, erro: expect.stringContaining(erro) })
  })
})

test('usa um texto padrão quando o banco não manda descrição', () => {
  expect(lerUm('<MEMO>Teste fictício', '')).toMatchObject({
    ok: true,
    extrato: { lancamentos: [{ descricao: 'Sem descrição' }] }
  })
})
