import type { Lancamento } from './lerOfx'
import { pareceTransferencia } from './pareceTransferencia'

export interface LancamentoSalvo {
  /** null quando foi anotado à mão. */
  identificador: string | null
  data: string
  valorCentavos: number
}

export interface ItemDaPrevia extends Lancamento {
  situacao: 'novo' | 'importado'
  /** Há uma anotação à mão de mesmo valor em data próxima. É só um aviso. */
  pareceAnotacao: boolean
  /** Sugestão, que pode ser mudada na prévia. */
  transferencia: boolean
}

type Comparacao = { ok: true; itens: ItemDaPrevia[] } | { ok: false; erro: string }

const DIAS_DE_DIFERENCA = 3
const MILISSEGUNDOS_POR_DIA = 24 * 60 * 60 * 1000

function diasEntre(a: string, b: string): number {
  return Math.abs(Date.parse(a) - Date.parse(b)) / MILISSEGUNDOS_POR_DIA
}

/** Compara o extrato com o que já está salvo na mesma conta. */
export function compararComSalvos(
  lancamentos: readonly Lancamento[],
  salvos: readonly LancamentoSalvo[]
): Comparacao {
  const anotacoes = salvos.filter(({ identificador }) => identificador === null)
  const importados = new Map(salvos.map((salvo) => [salvo.identificador, salvo]))
  const itens: ItemDaPrevia[] = []

  for (const [indice, lancamento] of lancamentos.entries()) {
    const { identificador, data, descricao, valorCentavos } = lancamento
    const importado = importados.get(identificador)

    if (importado && (importado.data !== data || importado.valorCentavos !== valorCentavos)) {
      return {
        ok: false,
        erro: `O lançamento ${indice + 1} do arquivo já foi importado com outro valor ou outra data.`
      }
    }

    itens.push({
      ...lancamento,
      situacao: importado ? 'importado' : 'novo',
      pareceAnotacao:
        !importado &&
        anotacoes.some(
          (anotacao) =>
            anotacao.valorCentavos === valorCentavos &&
            diasEntre(anotacao.data, data) <= DIAS_DE_DIFERENCA
        ),
      transferencia: pareceTransferencia(descricao, valorCentavos)
    })
  }

  return { ok: true, itens }
}
