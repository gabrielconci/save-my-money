import type { DatabaseSync } from 'node:sqlite'
import type { Conta, PreviaImportacao, RespostaImportacao } from '../../compartilhado/tipos'
import { listarContas } from '../banco/contas'
import { preverImportacao, salvarImportacao } from '../banco/importacao'
import { listarRegras } from '../banco/regras'
import { escolherCategoria } from '../categorias/escolherCategoria'
import { compararComSalvos, type LancamentoLido } from './compararComSalvos'
import { extrairLinhasPdf } from './extrairLinhasPdf'
import { lerFaturaNubank } from './lerFaturaNubank'
import { lerOfx } from './lerOfx'

type RespostaPrevia = { ok: true; previa: PreviaImportacao } | { ok: false; erro: string }

interface ArquivoLido {
  lancamentos: LancamentoLido[]
  fatura: PreviaImportacao['fatura']
  /** null quando o app não reconheceu de qual conta é o arquivo. */
  contaId: number | null
}

interface EmAndamento extends ArquivoLido {
  nomeArquivo: string
  contaTravada: boolean
}

export interface Importador {
  abrir: (nomeArquivo: string, arquivo: Uint8Array) => Promise<RespostaPrevia>
  escolherConta: (contaId: unknown) => RespostaPrevia
  salvar: (transferencias: unknown) => RespostaImportacao
  cancelar: () => void
}

const BANCOS: Record<string, string> = { '260': 'Nubank', '77': 'Inter' }
const SEM_ARQUIVO = { ok: false, erro: 'Escolha o arquivo de novo.' } as const

/** Todo PDF tem "%PDF-" no começo. Decidir pelo conteúdo evita ser enganado pelo nome. */
function ehPdf(arquivo: Uint8Array): boolean {
  const inicio = new TextDecoder('latin1').decode(arquivo.subarray(0, 1024))
  return inicio.includes('%PDF-')
}

/**
 * Guarda o extrato lido entre a prévia e o salvamento. A tela só diz a conta e o que é
 * transferência: valores, datas e descrições saem sempre daqui, nunca dela.
 */
export function criarImportador(banco: DatabaseSync): Importador {
  let emAndamento: EmAndamento | null = null

  const contasCorrentes = (): Conta[] =>
    listarContas(banco).filter((conta) => conta.tipo === 'corrente')

  const idDaConta = (nome: string | undefined, tipo: Conta['tipo']): number | null =>
    listarContas(banco).find((conta) => conta.nome === nome && conta.tipo === tipo)?.id ?? null

  /** Sugere a categoria de cada gasto pelas regras. Entradas ficam sem categoria. */
  function comCategorias(lancamentos: readonly LancamentoLido[]): LancamentoLido[] {
    const regras = listarRegras(banco)
    return lancamentos.map((lancamento) => ({
      ...lancamento,
      categoriaId:
        lancamento.valorCentavos < 0 ? escolherCategoria(lancamento.descricao, regras) : null
    }))
  }

  async function lerArquivo(
    arquivo: Uint8Array
  ): Promise<{ ok: true; lido: ArquivoLido } | { ok: false; erro: string }> {
    if (ehPdf(arquivo)) {
      const extracao = await extrairLinhasPdf(arquivo)
      if (!extracao.ok) return extracao
      const leitura = lerFaturaNubank(extracao.linhas)
      if (!leitura.ok) return leitura
      const { vencimento, totalCentavos, lancamentos } = leitura.fatura
      return {
        ok: true,
        lido: {
          // A parcela continua na descrição ("Parcela 2/10"). Por enquanto, não é guardada à parte.
          lancamentos: lancamentos.map(
            ({ identificador, data, descricao, valorCentavos, transferencia }) => ({
              identificador,
              data,
              descricao,
              valorCentavos,
              transferencia
            })
          ),
          fatura: { vencimento, totalCentavos },
          contaId: idDaConta('Nubank', 'cartao')
        }
      }
    }

    const leitura = lerOfx(arquivo)
    if (!leitura.ok) return leitura
    const { codigoBanco, lancamentos } = leitura.extrato
    return {
      ok: true,
      lido: { lancamentos, fatura: null, contaId: idDaConta(BANCOS[codigoBanco ?? ''], 'corrente') }
    }
  }

  function montarPrevia({
    nomeArquivo,
    lancamentos,
    fatura,
    contaId,
    contaTravada
  }: EmAndamento): RespostaPrevia {
    // Sem conta escolhida, ainda não há com o que comparar.
    const comparacao =
      contaId === null
        ? compararComSalvos(comCategorias(lancamentos), [])
        : preverImportacao(banco, contaId, comCategorias(lancamentos))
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
        fatura,
        itens: comparacao.itens
      }
    }
  }

  return {
    async abrir(nomeArquivo, arquivo) {
      emAndamento = null
      const leitura = await lerArquivo(arquivo)
      if (!leitura.ok) return leitura

      const novo = { ...leitura.lido, nomeArquivo, contaTravada: leitura.lido.contaId !== null }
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
      const { contaId, lancamentos } = emAndamento
      if (contaId === null) return { ok: false, erro: 'Escolha a conta do extrato.' }

      const conhecidos = new Set(lancamentos.map(({ identificador }) => identificador))
      if (!Array.isArray(transferencias) || !transferencias.every((id) => conhecidos.has(id))) {
        return { ok: false, erro: 'A lista de transferências é inválida.' }
      }

      const marcadas = new Set<string>(transferencias)
      const resultado = salvarImportacao(
        banco,
        contaId,
        comCategorias(lancamentos).map((lancamento) => ({
          ...lancamento,
          categoriaId: lancamento.categoriaId ?? null,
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
