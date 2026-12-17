import type { TipoReserva } from '../../compartilhado/tipos'
import { lerValor } from '../gastos/lerValor'

export interface ReservaValidada {
  nome: string
  tipo: TipoReserva
  valorCentavos: number
}

export interface BancoValidado {
  nome: string
  nomeDasReservas: string
  saldoCentavos: number
  reservas: ReservaValidada[]
}

export type ValidacaoBanco = { ok: true; banco: BancoValidado } | { ok: false; erro: string }

const TAMANHO_DO_NOME = 40
const TAMANHO_DO_NOME_DAS_RESERVAS = 30
const TAMANHO_DO_NOME_DA_RESERVA = 60
const MAXIMO_DE_RESERVAS = 50

function recusar(erro: string): ValidacaoBanco {
  return { ok: false, erro }
}

/** Tira os espaços das pontas e junta os repetidos: "  Banco   do Brasil " vira "Banco do Brasil". */
function limparTexto(texto: unknown): string {
  return typeof texto === 'string' ? texto.trim().replace(/\s+/g, ' ') : ''
}

/** "-150,00" vira -15000. O saldo pode ser negativo, no cheque especial. */
function lerSaldo(texto: unknown): number | null {
  if (typeof texto !== 'string') return null
  const negativo = /^\s*[-−]/.test(texto)
  const centavos = lerValor(texto.replace(/^\s*[-−]\s*/, ''))
  if (centavos === null) return null
  return negativo && centavos !== 0 ? -centavos : centavos
}

/** Confere o banco que veio da tela. Recebe "unknown" porque os tipos não existem com o app rodando. */
export function validarBanco(dados: unknown): ValidacaoBanco {
  if (typeof dados !== 'object' || dados === null) return recusar('Banco inválido.')
  const { nome, nomeDasReservas, saldo, reservas } = dados as Record<string, unknown>

  const nomeLimpo = limparTexto(nome)
  if (nomeLimpo === '') return recusar('Digite o nome do banco.')
  if (nomeLimpo.length > TAMANHO_DO_NOME) {
    return recusar(`O nome do banco pode ter até ${TAMANHO_DO_NOME} caracteres.`)
  }

  const nomeDasReservasLimpo = limparTexto(nomeDasReservas)
  if (nomeDasReservasLimpo === '') {
    return recusar('Digite como o banco chama as reservas, por exemplo Caixinhas.')
  }
  if (nomeDasReservasLimpo.length > TAMANHO_DO_NOME_DAS_RESERVAS) {
    return recusar(`O nome das reservas pode ter até ${TAMANHO_DO_NOME_DAS_RESERVAS} caracteres.`)
  }

  const saldoCentavos = lerSaldo(saldo)
  if (saldoCentavos === null) {
    return recusar('Digite o saldo com vírgula, por exemplo 1.234,56 ou -50,00.')
  }

  if (!Array.isArray(reservas)) return recusar('A lista de reservas é inválida.')
  if (reservas.length > MAXIMO_DE_RESERVAS) {
    return recusar(`Um banco pode ter até ${MAXIMO_DE_RESERVAS} reservas.`)
  }

  const validadas: ReservaValidada[] = []
  const nomesUsados = new Set<string>()
  for (const [indice, reserva] of reservas.entries()) {
    const posicao = `A reserva ${indice + 1}`
    if (typeof reserva !== 'object' || reserva === null) return recusar(`${posicao} é inválida.`)
    const campos = reserva as Record<string, unknown>

    const nomeDaReserva = limparTexto(campos.nome)
    if (nomeDaReserva === '') return recusar(`${posicao} está sem nome.`)
    if (nomeDaReserva.length > TAMANHO_DO_NOME_DA_RESERVA) {
      return recusar(`${posicao} pode ter até ${TAMANHO_DO_NOME_DA_RESERVA} caracteres no nome.`)
    }
    // O banco de dados também não aceita dois nomes iguais, nem com maiúsculas diferentes.
    const chave = nomeDaReserva.toLowerCase()
    if (nomesUsados.has(chave)) return recusar(`Há duas reservas chamadas "${nomeDaReserva}".`)
    nomesUsados.add(chave)

    if (campos.tipo !== 'reserva' && campos.tipo !== 'investimento') {
      return recusar(`Escolha se "${nomeDaReserva}" é reserva ou investimento.`)
    }

    const valorCentavos = typeof campos.valor === 'string' ? lerValor(campos.valor) : null
    if (valorCentavos === null) {
      return recusar(`Digite o valor de "${nomeDaReserva}" com vírgula, por exemplo 500,00.`)
    }

    validadas.push({ nome: nomeDaReserva, tipo: campos.tipo, valorCentavos })
  }

  return {
    ok: true,
    banco: {
      nome: nomeLimpo,
      nomeDasReservas: nomeDasReservasLimpo,
      saldoCentavos,
      reservas: validadas
    }
  }
}
