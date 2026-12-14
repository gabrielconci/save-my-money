import { dataExiste } from '../dataExiste'

export interface Lancamento {
  /** Código que o banco dá ao lançamento (FITID). Serve para não importar duas vezes. */
  identificador: string
  /** Formato AAAA-MM-DD. */
  data: string
  descricao: string
  /** Inteiro em centavos: saída é negativa e entrada é positiva. */
  valorCentavos: number
}

export interface Extrato {
  /** Código do banco sem zeros à esquerda ("260" é Nubank, "77" é Inter), ou null se não vier. */
  codigoBanco: string | null
  lancamentos: Lancamento[]
}

export type LeituraOfx = { ok: true; extrato: Extrato } | { ok: false; erro: string }

const ENTIDADES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' '
}

/**
 * Lê um extrato OFX de conta. Se qualquer lançamento tiver problema, recusa o arquivo inteiro:
 * pular um em silêncio deixaria o mês errado. Os erros não citam dados do extrato.
 */
export function lerOfx(arquivo: Uint8Array): LeituraOfx {
  const texto = decodificar(arquivo)

  if (!/<OFX>/i.test(texto)) return recusar('Este arquivo não é um extrato OFX.')
  if (!/<\/OFX>\s*$/i.test(texto)) {
    return recusar('O arquivo está incompleto. Baixe o extrato de novo.')
  }
  if (/<CCSTMTRS>/i.test(texto)) {
    return recusar('Este OFX é de cartão de crédito. Use o extrato da conta.')
  }

  const contas = texto.match(/<STMTRS>/gi)?.length ?? 0
  if (contas === 0) return recusar('Não encontrei um extrato de conta neste arquivo.')
  if (contas > 1) return recusar('O arquivo tem mais de uma conta. Baixe um extrato por conta.')

  const moeda = lerCampo(texto, 'CURDEF')
  if (moeda !== null && moeda.toUpperCase() !== 'BRL') {
    return recusar('O extrato não está em reais.')
  }

  const blocos = [...texto.matchAll(/<STMTTRN>(.*?)<\/STMTTRN>/gis)].map((achado) => achado[1])
  const abertos = texto.match(/<STMTTRN>/gi)?.length ?? 0
  if (blocos.length !== abertos) return recusar('Há um lançamento cortado no arquivo.')

  const lancamentos: Lancamento[] = []
  const identificadores = new Set<string>()

  for (const [indice, bloco] of blocos.entries()) {
    const posicao = `O lançamento ${indice + 1} do arquivo`

    const valorCentavos = lerValorOfx(lerCampo(bloco, 'TRNAMT') ?? '')
    if (valorCentavos === null) return recusar(`${posicao} está sem um valor válido.`)

    const data = lerDataOfx(lerCampo(bloco, 'DTPOSTED') ?? '')
    if (data === null) return recusar(`${posicao} está sem uma data válida.`)

    const identificador = lerCampo(bloco, 'FITID')
    if (identificador === null) return recusar(`${posicao} está sem identificador.`)
    if (identificadores.has(identificador)) {
      return recusar(`${posicao} repete o identificador de outro.`)
    }
    identificadores.add(identificador)

    // Um lançamento de zero não move dinheiro, e o banco de dados não o aceita.
    if (valorCentavos === 0) continue

    const descricao = lerCampo(bloco, 'MEMO') ?? lerCampo(bloco, 'NAME') ?? 'Sem descrição'
    lancamentos.push({ identificador, data, descricao, valorCentavos })
  }

  const codigoBanco = lerCampo(texto, 'BANKID')?.replace(/^0+/, '') || null
  return { ok: true, extrato: { codigoBanco, lancamentos } }
}

function recusar(erro: string): LeituraOfx {
  return { ok: false, erro }
}

/** O cabeçalho nem sempre diz a codificação certa, então testa UTF-8 e depois Windows-1252. */
function decodificar(arquivo: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(arquivo)
  } catch {
    return new TextDecoder('windows-1252').decode(arquivo)
  }
}

/** Lê <TAG>valor, com ou sem </TAG> no fim: no OFX antigo, o fechamento é opcional. */
function lerCampo(trecho: string, tag: string): string | null {
  const bruto = new RegExp(`<${tag}>([^<\\r\\n]*)`, 'i').exec(trecho)?.[1] ?? ''
  const valor = bruto
    .replace(/&(#\d+|[a-z]+);/gi, (original: string, nome: string) => {
      if (!nome.startsWith('#')) return ENTIDADES[nome.toLowerCase()] ?? original
      const codigo = Number(nome.slice(1))
      return codigo <= 0x10ffff ? String.fromCodePoint(codigo) : original
    })
    .replace(/\s+/g, ' ')
    .trim()
  return valor === '' ? null : valor
}

/** "-35.90" vira -3590. Junta os dígitos como texto, sem passar por número decimal. */
function lerValorOfx(texto: string): number | null {
  const partes = /^([+-]?)(\d{1,11})(?:[.,](\d{1,2}))?$/.exec(texto)
  if (!partes) return null
  const centavos = Number(partes[2] + (partes[3] ?? '').padEnd(2, '0'))
  return partes[1] === '-' && centavos !== 0 ? -centavos : centavos
}

/** "20260115233000[-3:BRT]" vira "2026-01-15": o dia como o banco escreveu, sem mudar o fuso. */
function lerDataOfx(texto: string): string | null {
  const partes = /^(\d{4})(\d{2})(\d{2})(?:\d{4}|\d{6})?(?:\.\d+)?(?:\[.*\])?$/.exec(texto)
  if (!partes) return null
  const data = `${partes[1]}-${partes[2]}-${partes[3]}`
  return dataExiste(data) ? data : null
}
