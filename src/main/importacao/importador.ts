import type { DatabaseSync } from 'node:sqlite'
import type { Conta, PreviaImportacao, RespostaImportacao } from '../../compartilhado/tipos'
import { listarContas } from '../banco/contas'
import { preverImportacao, salvarImportacao } from '../banco/importacao'
import { compararComSalvos } from './compararComSalvos'
import { lerOfx, type Extrato } from './lerOfx'

type RespostaPrevia = { ok: true; previa: PreviaImportacao } | { ok: false; erro: string }

interface EmAndamento {
  nomeArquivo: string
  extrato: Extrato
  contaId: number | null
  contaTravada: boolean
}

export interface Importador {
  abrir: (nomeArquivo: string, arquivo: Uint8Array) => RespostaPrevia
  escolherConta: (contaId: unknown) => RespostaPrevia
  salvar: (transferencias: unknown) => RespostaImportacao
  cancelar: () => void
}

const BANCOS: Record<string, string> = { '260': 'Nubank', '77': 'Inter' }
const SEM_ARQUIVO = { ok: false, erro: 'Escolha o arquivo de novo.' } as const

/**
 * Guarda o extrato lido entre a prévia e o salvamento. A tela só diz a conta e o que é
 * transferência: valores, datas e descrições saem sempre daqui, nunca dela.
 */
export function criarImportador(banco: DatabaseSync): Importador {
  let emAndamento: EmAndamento | null = null

  const contasCorrentes = (): Conta[] =>
    listarContas(banco).filter((conta) => conta.tipo === 'corrente')

  function montarPrevia({
    nomeArquivo,
    extrato,
    contaId,
    contaTravada
  }: EmAndamento): RespostaPrevia {
    const { lancamentos } = extrato
    // Sem conta escolhida, ainda não há com o que comparar.
    const comparacao =
      contaId === null
        ? compararComSalvos(lancamentos, [])
        : preverImportacao(banco, contaId, lancamentos)
    if (!comparacao.ok) return comparacao

    let entradasCentavos = 0
    let saidasCentavos = 0
    for (const { valorCentavos } of lancamentos) {
      if (valorCentavos > 0) entradasCentavos += valorCentavos
      else saidasCentavos += valorCentavos
    }
    const datas = lancamentos.map(({ data }) => data).sort()

    return {
      ok: true,
      previa: {
        nomeArquivo,
        contaId,
        contaTravada,
        inicio: datas[0] ?? null,
        fim: datas.at(-1) ?? null,
        entradasCentavos,
        saidasCentavos,
        itens: comparacao.itens
      }
    }
  }

  return {
    abrir(nomeArquivo, arquivo) {
      emAndamento = null
      const leitura = lerOfx(arquivo)
      if (!leitura.ok) return leitura

      const nomeDoBanco = BANCOS[leitura.extrato.codigoBanco ?? '']
      const conta = contasCorrentes().find(({ nome }) => nome === nomeDoBanco)
      const novo = {
        nomeArquivo,
        extrato: leitura.extrato,
        contaId: conta?.id ?? null,
        contaTravada: conta !== undefined
      }
      const resposta = montarPrevia(novo)
      if (resposta.ok) emAndamento = novo
      return resposta
    },

    escolherConta(contaId) {
      if (!emAndamento) return SEM_ARQUIVO
      const conta = contasCorrentes().find(({ id }) => id === contaId)
      if (!conta || emAndamento.contaTravada) {
        return { ok: false, erro: 'Escolha uma conta da lista.' }
      }
      const novo = { ...emAndamento, contaId: conta.id }
      const resposta = montarPrevia(novo)
      if (resposta.ok) emAndamento = novo
      return resposta
    },

    salvar(transferencias) {
      if (!emAndamento) return SEM_ARQUIVO
      const { contaId, extrato } = emAndamento
      if (contaId === null) return { ok: false, erro: 'Escolha a conta do extrato.' }

      const conhecidos = new Set(extrato.lancamentos.map(({ identificador }) => identificador))
      if (!Array.isArray(transferencias) || !transferencias.every((id) => conhecidos.has(id))) {
        return { ok: false, erro: 'A lista de transferências é inválida.' }
      }

      const marcadas = new Set<string>(transferencias)
      const resultado = salvarImportacao(
        banco,
        contaId,
        extrato.lancamentos.map((lancamento) => ({
          ...lancamento,
          transferencia: marcadas.has(lancamento.identificador)
        }))
      )
      if (resultado.ok) emAndamento = null
      return resultado
    },

    cancelar() {
      emAndamento = null
    }
  }
}
