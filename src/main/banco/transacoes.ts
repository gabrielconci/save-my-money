import type { DatabaseSync } from 'node:sqlite'
import type { Transacao } from '../../compartilhado/tipos'

export type NovaTransacao = Omit<Transacao, 'id'>

export function criarTransacao(banco: DatabaseSync, transacao: NovaTransacao): number {
  // Os "?" enviam os valores separados do SQL, então um texto nunca vira comando.
  const resultado = banco
    .prepare(
      'INSERT INTO transacoes (conta_id, data, descricao, valor_centavos) VALUES (?, ?, ?, ?)'
    )
    .run(transacao.contaId, transacao.data, transacao.descricao, transacao.valorCentavos)
  return Number(resultado.lastInsertRowid)
}

/** Só altera gastos (valor negativo). Devolve false se não encontrar o gasto. */
export function atualizarGasto(banco: DatabaseSync, id: number, gasto: NovaTransacao): boolean {
  const resultado = banco
    .prepare(
      `UPDATE transacoes SET conta_id = ?, data = ?, descricao = ?, valor_centavos = ?
       WHERE id = ? AND valor_centavos < 0`
    )
    .run(gasto.contaId, gasto.data, gasto.descricao, gasto.valorCentavos, id)
  return Number(resultado.changes) === 1
}

/** Só apaga gastos (valor negativo). Devolve false se não encontrar o gasto. */
export function excluirGasto(banco: DatabaseSync, id: number): boolean {
  const resultado = banco
    .prepare('DELETE FROM transacoes WHERE id = ? AND valor_centavos < 0')
    .run(id)
  return Number(resultado.changes) === 1
}

/** Da mais recente para a mais antiga. */
export function listarTransacoes(banco: DatabaseSync): Transacao[] {
  return banco
    .prepare(
      `SELECT id, conta_id AS contaId, data, descricao, valor_centavos AS valorCentavos
       FROM transacoes
       ORDER BY data DESC, id DESC`
    )
    .all() as unknown as Transacao[]
}
