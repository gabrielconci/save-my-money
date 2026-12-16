import { dataExiste } from '../dataExiste'
import type { LinhaPdf } from './extrairLinhasPdf'
import type { Lancamento } from './lerOfx'

export interface LancamentoFatura extends Lancamento {
  /** Pagamento da fatura ou movimento de dívida antiga: só muda o dinheiro de lugar. */
  transferencia: boolean
  /** "Parcela 2/10" vira { numero: 2, total: 10 }. */
  parcela: { numero: number; total: number } | null
}

export interface Fatura {
  /** Formato AAAA-MM-DD. */
  vencimento: string
  /** "Total a pagar" em centavos, como está na fatura: positivo quando há o que pagar. */
  totalCentavos: number
  lancamentos: LancamentoFatura[]
}

export type LeituraFatura = { ok: true; fatura: Fatura } | { ok: false; erro: string }

const MESES: Record<string, string> = {
  JAN: '01',
  FEV: '02',
  MAR: '03',
  ABR: '04',
  MAI: '05',
  JUN: '06',
  JUL: '07',
  AGO: '08',
  SET: '09',
  OUT: '10',
  NOV: '11',
  DEZ: '12'
}

const DIA_E_MES = /^(\d{2}) ([A-Z]{3})$/

/** Lançamentos que só movem dinheiro ou dívida antiga. Os de juros, multa e IOF são gasto. */
const TRANSFERENCIA = /^(pagamento em|saldo em atraso|credito de atraso|encerramento de divida)\b/

interface Grupo {
  totalCentavos: number
  somaCentavos: number
}

/**
 * Lê as linhas de uma fatura do cartão Nubank. Na fatura, compra é positiva; no app, gasto é
 * negativo. Por isso os sinais são invertidos. Se uma conferência de soma falhar, recusa a fatura
 * inteira: uma linha perdida deixaria o mês errado. Os erros não citam dados da fatura.
 */
export function lerFaturaNubank(linhas: LinhaPdf[]): LeituraFatura {
  const vencimento = lerVencimento(linhas)
  if (vencimento === null) {
    return recusar('Não encontrei a data de vencimento. Esta fatura é do cartão Nubank?')
  }

  const resumo = lerResumo(linhas)
  if (resumo === null) return recusar('Não encontrei o resumo da fatura.')

  const inicio = linhas.findIndex((linha) => linha.length === 1 && linha[0] === 'TRANSAÇÕES')
  if (inicio === -1) return recusar('Não encontrei a lista de transações.')

  const lancamentos: LancamentoFatura[] = []
  const grupos: Grupo[] = []
  let dataPendente: string | null = null

  for (const original of linhas.slice(inicio + 1)) {
    let linha = original
    const dia = DIA_E_MES.exec(linha[0] ?? '')
    if (dia) {
      const data = completarAno(dia[1], dia[2], vencimento)
      if (data === null) return recusar(`O lançamento ${lancamentos.length + 1} tem data inválida.`)
      if (linha.length === 1) {
        dataPendente = data
        continue
      }
      // Às vezes a data fica na mesma altura que o lançamento.
      dataPendente = data
      linha = linha.slice(1)
    }

    const valor = linha.length >= 2 ? lerValorFatura(linha[linha.length - 1]) : null

    if (dataPendente === null) {
      // Uma linha com valor que não vem depois de uma data abre um grupo: um cartão ou os
      // pagamentos. O valor é o subtotal do grupo.
      if (valor !== null && linha.length === 2) {
        grupos.push({ totalCentavos: valor, somaCentavos: 0 })
      }
      continue
    }

    const posicao = `O lançamento ${lancamentos.length + 1}`
    if (valor === null) return recusar(`${posicao} está sem um valor válido.`)
    const grupo = grupos.at(-1)
    if (grupo === undefined) return recusar(`${posicao} está fora de um grupo da fatura.`)
    grupo.somaCentavos += valor

    // O primeiro pedaço pode ser o final do cartão ("•••• 1234"). Ele não entra na descrição.
    const textos = linha.slice(0, -1).filter((pedaco) => !pedaco.startsWith('•'))
    const descricao = textos.join(' ').trim() || 'Sem descrição'
    const identificador = `${vencimento}/${lancamentos.length + 1}`
    // Inverte o sinal sem criar -0.
    const valorCentavos = valor === 0 ? 0 : -valor

    lancamentos.push({
      identificador,
      data: dataPendente,
      descricao,
      valorCentavos,
      transferencia: TRANSFERENCIA.test(semAcento(descricao)),
      parcela: lerParcela(descricao)
    })
    dataPendente = null
  }

  if (dataPendente !== null) return recusar('O último lançamento está sem valor.')
  if (lancamentos.length === 0) return recusar('Não encontrei lançamentos nesta fatura.')

  for (const [indice, grupo] of grupos.entries()) {
    if (grupo.somaCentavos !== grupo.totalCentavos) {
      return recusar(
        `Os lançamentos do grupo ${indice + 1} não somam o total dele. Nada foi salvo.`
      )
    }
  }

  // Tudo o que entrou nesta fatura leva da fatura anterior ao total a pagar.
  const somaFatura = grupos.reduce((soma, grupo) => soma + grupo.somaCentavos, 0)
  if (somaFatura !== resumo.totalCentavos - resumo.anteriorCentavos) {
    return recusar('A soma dos lançamentos não bate com o total da fatura. Nada foi salvo.')
  }

  return {
    ok: true,
    fatura: {
      vencimento,
      totalCentavos: resumo.totalCentavos,
      // Zero não move dinheiro, e o banco de dados não o aceita. Já entrou na soma acima.
      lancamentos: lancamentos.filter((lancamento) => lancamento.valorCentavos !== 0)
    }
  }
}

function recusar(erro: string): LeituraFatura {
  return { ok: false, erro }
}

function semAcento(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
}

/** "Data de vencimento: 12 DEZ 2026" vira "2026-12-12". */
function lerVencimento(linhas: LinhaPdf[]): string | null {
  for (const linha of linhas) {
    const achado = /vencimento:\s*(\d{2}) ([A-Z]{3}) (\d{4})$/i.exec(linha.join(' '))
    if (!achado) continue
    const mes = MESES[achado[2].toUpperCase()]
    const data = `${achado[3]}-${mes}-${achado[1]}`
    return mes !== undefined && dataExiste(data) ? data : null
  }
  return null
}

/** Lê "Fatura anterior" e "Total a pagar" do quadro "RESUMO DA FATURA". */
function lerResumo(linhas: LinhaPdf[]): { anteriorCentavos: number; totalCentavos: number } | null {
  const inicio = linhas.findIndex((linha) => linha[0]?.startsWith('RESUMO DA FATURA'))
  if (inicio === -1) return null
  let anteriorCentavos: number | null = null
  let totalCentavos: number | null = null
  for (const linha of linhas.slice(inicio + 1)) {
    if (linha[0]?.startsWith('PRÓXIMAS FATURAS')) break
    if (linha.length !== 2) continue
    if (linha[0] === 'Fatura anterior') anteriorCentavos = lerValorFatura(linha[1])
    if (linha[0] === 'Total a pagar') totalCentavos = lerValorFatura(linha[1])
  }
  if (anteriorCentavos === null || totalCentavos === null) return null
  return { anteriorCentavos, totalCentavos }
}

/**
 * "R$ 1.234,56" vira 123456 e "−R$ 9,90" vira -990. A fatura usa o sinal de menos tipográfico (−),
 * mas também o hífen (-). Junta os dígitos como texto, sem passar por número decimal.
 */
function lerValorFatura(texto: string): number | null {
  const partes = /^([−-])?\s*R\$\s*(\d{1,3}(?:\.\d{3})*|\d+),(\d{2})$/.exec(texto.trim())
  if (!partes) return null
  const centavos = Number(partes[2].replaceAll('.', '') + partes[3])
  return partes[1] !== undefined && centavos !== 0 ? -centavos : centavos
}

/**
 * A fatura mostra só dia e mês. O ano é o do vencimento, a não ser que a data passe dele: numa
 * fatura que vence em janeiro, uma compra de dezembro é do ano anterior.
 */
function completarAno(dia: string, mesEscrito: string, vencimento: string): string | null {
  const mes = MESES[mesEscrito]
  if (mes === undefined) return null
  const ano = Number(vencimento.slice(0, 4))
  const data = `${ano}-${mes}-${dia}`
  const certa = data > vencimento ? `${ano - 1}-${mes}-${dia}` : data
  return dataExiste(certa) ? certa : null
}

function lerParcela(descricao: string): { numero: number; total: number } | null {
  const achado = /\bParcela (\d{1,2})\/(\d{1,2})\b/i.exec(descricao)
  if (!achado) return null
  const numero = Number(achado[1])
  const total = Number(achado[2])
  return numero >= 1 && numero <= total ? { numero, total } : null
}
