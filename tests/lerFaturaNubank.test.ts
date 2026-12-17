import { describe, expect, test } from 'vitest'
import { extrairLinhasPdf, type LinhaPdf } from '../src/main/importacao/extrairLinhasPdf'
import { lerFaturaNubank, type LeituraFatura } from '../src/main/importacao/lerFaturaNubank'
import { FATURA_NUBANK, montarPdf, montarPdfComPosicoes } from './pdfFicticio'

// Fatura fictícia no formato do Nubank. Nenhum dado é real.
const CABECALHO: LinhaPdf[] = [
  ['Olá, Pessoa.'],
  ['Data de vencimento: 12 JAN 2027'],
  ['FATURA 12 JAN 2027', 'EMISSÃO E ENVIO 05 JAN 2027'],
  ['RESUMO DA FATURA ATUAL'],
  ['Fatura anterior', 'R$ 1.500,00'],
  ['Pagamento recebido', '−R$ 1.500,00'],
  ['Total de compras de todos os cartões, 05 DEZ a 05 JAN', 'R$ 1.335,90'],
  ['Outros lançamentos', 'R$ 12,34'],
  ['Total a pagar', 'R$ 1.348,24'],
  ['Pagamento mínimo para não ficar em atraso', 'R$ 200,00'],
  ['PRÓXIMAS FATURAS'],
  ['Saldo em aberto da próxima fatura', 'R$ 300,00']
]

const COMPRAS: LinhaPdf[] = [
  ['DE 05 DEZ A 05 JAN'],
  ['TRANSAÇÕES'],
  ['PESSOA FICTICIA', 'R$ 1.335,90'],
  ['06 DEZ'],
  ['•••• 0000', 'Padaria Imaginária', 'R$ 35,90'],
  ['20 DEZ'],
  ['•••• 0000', 'Loja Exemplo - Parcela 2/10', 'R$ 100,00'],
  ['31 DEZ'],
  ['Mercado Teste - NuPay', 'R$ 1.250,00'],
  ['02 JAN'],
  ['Estorno de Mercado Teste - NuPay', '−R$ 50,00'],
  ['1 de 2']
]

const PAGAMENTOS: LinhaPdf[] = [
  ['FATURA 12 JAN 2027', 'EMISSÃO E ENVIO 05 JAN 2027'],
  ['TRANSAÇÕES'],
  ['Pagamentos e Financiamentos', '-R$ 1.487,66'],
  ['10 DEZ'],
  ['Pagamento em 10 DEZ', '−R$ 1.500,00'],
  ['15 DEZ'],
  ['Saldo em atraso', 'R$ 100,00'],
  ['• Saldo em aberto de R$ 100,00. Valor total de encargos R$ 2,34.'],
  ['15 DEZ'],
  ['Crédito de atraso', '−R$ 100,00'],
  ['15 DEZ'],
  ['Juros de atraso', 'R$ 10,00'],
  ['15 DEZ'],
  ['IOF de atraso', 'R$ 2,34'],
  ['16 DEZ'],
  ['Encerramento de dívida', '−R$ 0,00'],
  ['Texto legal com valor de R$ 999,99 no meio, que não é lançamento.'],
  ['2 de 2']
]

const FATURA = [...CABECALHO, ...COMPRAS, ...PAGAMENTOS]

/** Troca uma linha da fatura fictícia. Confere antes que a linha existe. */
function trocar(de: LinhaPdf, para: LinhaPdf | null): LinhaPdf[] {
  const indice = FATURA.findIndex((linha) => linha.join('|') === de.join('|'))
  expect(indice).toBeGreaterThan(-1)
  const nova = [...FATURA]
  nova.splice(indice, 1, ...(para === null ? [] : [para]))
  return nova
}

function erro(leitura: LeituraFatura): string {
  expect(leitura.ok).toBe(false)
  return leitura.ok ? '' : leitura.erro
}

describe('fatura completa', () => {
  const leitura = lerFaturaNubank(FATURA)

  test('lê vencimento, total e lançamentos com o sinal do app', () => {
    expect(leitura).toEqual({
      ok: true,
      fatura: {
        vencimento: '2027-01-12',
        totalCentavos: 134824,
        lancamentos: [
          {
            identificador: '2027-01-12/1',
            data: '2026-12-06',
            descricao: 'Padaria Imaginária',
            valorCentavos: -3590,
            transferencia: false,
            parcela: null
          },
          {
            identificador: '2027-01-12/2',
            data: '2026-12-20',
            descricao: 'Loja Exemplo - Parcela 2/10',
            valorCentavos: -10000,
            transferencia: false,
            parcela: { numero: 2, total: 10 }
          },
          {
            identificador: '2027-01-12/3',
            data: '2026-12-31',
            descricao: 'Mercado Teste - NuPay',
            valorCentavos: -125000,
            transferencia: false,
            parcela: null
          },
          {
            identificador: '2027-01-12/4',
            data: '2027-01-02',
            descricao: 'Estorno de Mercado Teste - NuPay',
            valorCentavos: 5000,
            transferencia: false,
            parcela: null
          },
          {
            identificador: '2027-01-12/5',
            data: '2026-12-10',
            descricao: 'Pagamento em 10 DEZ',
            valorCentavos: 150000,
            transferencia: true,
            parcela: null
          },
          {
            identificador: '2027-01-12/6',
            data: '2026-12-15',
            descricao: 'Saldo em atraso',
            valorCentavos: -10000,
            transferencia: true,
            parcela: null
          },
          {
            identificador: '2027-01-12/7',
            data: '2026-12-15',
            descricao: 'Crédito de atraso',
            valorCentavos: 10000,
            transferencia: true,
            parcela: null
          },
          {
            identificador: '2027-01-12/8',
            data: '2026-12-15',
            descricao: 'Juros de atraso',
            valorCentavos: -1000,
            transferencia: false,
            parcela: null
          },
          {
            identificador: '2027-01-12/9',
            data: '2026-12-15',
            descricao: 'IOF de atraso',
            valorCentavos: -234,
            transferencia: false,
            parcela: null
          }
        ]
      }
    })
  })

  test('o lançamento de zero entra na conta, mas não é devolvido', () => {
    const identificadores = leitura.ok ? leitura.fatura.lancamentos.map((l) => l.identificador) : []
    expect(identificadores).not.toContain('2027-01-12/10')
  })

  test('encerramento de dívida com valor vira transferência', () => {
    const linhas = trocar(
      ['Encerramento de dívida', '−R$ 0,00'],
      ['Encerramento de dívida', '−R$ 5,00']
    )
    const ajustadas = linhas.map((linha) =>
      linha[0] === 'Pagamentos e Financiamentos'
        ? ['Pagamentos e Financiamentos', '-R$ 1.492,66']
        : linha[0] === 'Total a pagar'
          ? ['Total a pagar', 'R$ 1.343,24']
          : linha
    )
    const leitura = lerFaturaNubank(ajustadas)
    expect(leitura.ok && leitura.fatura.lancamentos.at(-1)).toMatchObject({
      descricao: 'Encerramento de dívida',
      valorCentavos: 500,
      transferencia: true
    })
  })

  test('aceita a data na mesma linha do lançamento', () => {
    const linhas = trocar(['06 DEZ'], null)
    const indice = linhas.findIndex((linha) => linha[1] === 'Padaria Imaginária')
    linhas[indice] = ['06 DEZ', ...linhas[indice]]
    const leitura = lerFaturaNubank(linhas)
    expect(leitura.ok && leitura.fatura.lancamentos[0]).toMatchObject({
      data: '2026-12-06',
      descricao: 'Padaria Imaginária'
    })
  })
})

describe('recusa a fatura', () => {
  test('quando um lançamento some e o grupo não fecha', () => {
    const linhas = trocar(['•••• 0000', 'Padaria Imaginária', 'R$ 35,90'], null)
    expect(erro(lerFaturaNubank(linhas.filter((l) => l.join() !== '06 DEZ')))).toContain('grupo 1')
  })

  test('quando os grupos fecham, mas o total da fatura não', () => {
    const linhas = trocar(['Total a pagar', 'R$ 1.348,24'], ['Total a pagar', 'R$ 1.348,25'])
    expect(erro(lerFaturaNubank(linhas))).toContain('não bate com o total')
  })

  test('quando uma data fica sem lançamento', () => {
    const linhas = trocar(['Encerramento de dívida', '−R$ 0,00'], null)
    expect(erro(lerFaturaNubank(linhas))).toContain('sem um valor válido')
  })

  test('quando o valor está num formato desconhecido', () => {
    const linhas = trocar(
      ['•••• 0000', 'Padaria Imaginária', 'R$ 35,90'],
      ['•••• 0000', 'Padaria Imaginária', 'R$ 35.90']
    )
    expect(erro(lerFaturaNubank(linhas))).toBe('O lançamento 1 está sem um valor válido.')
  })

  test('quando a data não existe', () => {
    const linhas = trocar(['06 DEZ'], ['32 DEZ'])
    expect(erro(lerFaturaNubank(linhas))).toBe('O lançamento 1 tem data inválida.')
  })

  test('sem vencimento, sem resumo ou sem transações', () => {
    expect(erro(lerFaturaNubank(trocar(['Data de vencimento: 12 JAN 2027'], null)))).toContain(
      'vencimento'
    )
    expect(erro(lerFaturaNubank(trocar(['RESUMO DA FATURA ATUAL'], null)))).toContain('resumo')
    expect(erro(lerFaturaNubank(FATURA.filter((l) => l[0] !== 'TRANSAÇÕES')))).toContain(
      'transações'
    )
    expect(erro(lerFaturaNubank([]))).toContain('vencimento')
  })

  test('as mensagens não citam valores nem descrições', () => {
    const linhas = trocar(['Total a pagar', 'R$ 1.348,24'], ['Total a pagar', 'R$ 1,00'])
    const mensagem = erro(lerFaturaNubank(linhas))
    expect(mensagem).not.toMatch(/\d/)
    expect(mensagem).not.toContain('Padaria')
  })
})

describe('extrairLinhasPdf', () => {
  test('junta os pedaços da mesma altura em uma linha, de cima para baixo', async () => {
    const pdf = montarPdfComPosicoes([
      [
        [300, 700, 'R$ 35,90'],
        [50, 700, '06 DEZ'],
        [50, 720, 'TRANSAÇÕES'],
        [120, 700, '•••• 0000'],
        [200, 700, 'Padaria (Imaginária)']
      ]
    ])
    expect(await extrairLinhasPdf(pdf)).toEqual({
      ok: true,
      linhas: [['TRANSAÇÕES'], ['06 DEZ', '•••• 0000', 'Padaria (Imaginária)', 'R$ 35,90']]
    })
  })

  test('lê as páginas em ordem e a fatura fictícia inteira', async () => {
    const extracao = await extrairLinhasPdf(montarPdf(FATURA_NUBANK))
    expect(extracao).toEqual({ ok: true, linhas: FATURA_NUBANK.flat() })
    const leitura = extracao.ok ? lerFaturaNubank(extracao.linhas) : null
    expect(leitura).toMatchObject({ ok: true, fatura: { vencimento: '2026-02-12' } })
  })

  test('aceita o Buffer que o Node devolve ao ler um arquivo', async () => {
    const extracao = await extrairLinhasPdf(Buffer.from(montarPdf(FATURA_NUBANK)))
    expect(extracao.ok).toBe(true)
  })

  test('recusa o que não é PDF', async () => {
    expect(await extrairLinhasPdf(new TextEncoder().encode('não sou um PDF'))).toEqual({
      ok: false,
      erro: 'Não foi possível ler este PDF.'
    })
  })
})
