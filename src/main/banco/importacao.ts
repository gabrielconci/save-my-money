import type { DatabaseSync } from 'node:sqlite'
import {
  compararComSalvos,
  type ItemDaPrevia,
  type LancamentoSalvo
} from '../importacao/compararComSalvos'
import type { Lancamento } from '../importacao/lerOfx'
import { emTransacao } from './emTransacao'

export interface LancamentoConferido extends Lancamento {
  transferencia: boolean
}

type Previa = { ok: true; itens: ItemDaPrevia[] } | { ok: false; erro: string }
type Importacao = { ok: true; novos: number; jaImportados: number } | { ok: false; erro: string }

/** Compara o extrato com a conta, sem gravar nada. */
export function preverImportacao(
  banco: DatabaseSync,
  contaId: number,
  lancamentos: readonly Lancamento[]
): Previa {
  const salvos = banco
    .prepare(
      `SELECT identificador, data, valor_centavos AS valorCentavos
       FROM transacoes
       WHERE conta_id = ?`
    )
    .all(contaId) as unknown as LancamentoSalvo[]
  return compararComSalvos(lancamentos, salvos)
}

/** Grava só os lançamentos novos. Ou entram todos, ou não entra nenhum. */
export function salvarImportacao(
  banco: DatabaseSync,
  contaId: number,
  lancamentos: readonly LancamentoConferido[]
): Importacao {
  return emTransacao(banco, () => {
    // Compara de novo porque o banco pode ter mudado desde a prévia.
    const previa = preverImportacao(banco, contaId, lancamentos)
    if (!previa.ok) return previa

    const inserir = banco.prepare(
      `INSERT INTO transacoes
         (conta_id, identificador, data, descricao, valor_centavos, transferencia)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    let novos = 0
    for (const [indice, { situacao }] of previa.itens.entries()) {
      if (situacao === 'importado') continue
      const { identificador, data, descricao, valorCentavos, transferencia } = lancamentos[indice]
      inserir.run(contaId, identificador, data, descricao, valorCentavos, Number(transferencia))
      novos++
    }
    return { ok: true, novos, jaImportados: lancamentos.length - novos }
  })
}
