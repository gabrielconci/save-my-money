import type { DatabaseSync } from 'node:sqlite'
import { escolherCategoria, type Regra } from '../categorias/escolherCategoria'

export function listarRegras(banco: DatabaseSync): Regra[] {
  return banco
    .prepare('SELECT termo, categoria_id AS categoriaId FROM regras_categoria ORDER BY termo')
    .all() as unknown as Regra[]
}

/**
 * Aplica as regras aos gastos importados que estão sem categoria. Não mexe no que foi anotado à
 * mão, em transferências, em entradas nem em gastos que já têm categoria. Devolve quantos mudaram.
 */
export function preencherSemCategoria(banco: DatabaseSync): number {
  const regras = listarRegras(banco)
  const semCategoria = banco
    .prepare(
      `SELECT id, descricao FROM transacoes
       WHERE categoria_id IS NULL AND transferencia = 0 AND valor_centavos < 0
         AND identificador IS NOT NULL`
    )
    .all() as unknown as { id: number; descricao: string }[]

  const atualizar = banco.prepare(
    'UPDATE transacoes SET categoria_id = ? WHERE id = ? AND categoria_id IS NULL'
  )
  let preenchidos = 0
  for (const { id, descricao } of semCategoria) {
    const categoriaId = escolherCategoria(descricao, regras)
    if (categoriaId === null) continue
    atualizar.run(categoriaId, id)
    preenchidos++
  }
  return preenchidos
}
