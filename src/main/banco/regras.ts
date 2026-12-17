import type { DatabaseSync } from 'node:sqlite'
import type { NovaRegra, RegraCategoria, RespostaRegra } from '../../compartilhado/tipos'
import { escolherCategoria, type Regra } from '../categorias/escolherCategoria'
import { emTransacao } from './emTransacao'

export function listarRegras(banco: DatabaseSync): RegraCategoria[] {
  return banco
    .prepare('SELECT id, termo, categoria_id AS categoriaId FROM regras_categoria ORDER BY termo')
    .all() as unknown as RegraCategoria[]
}

/**
 * Aplica as regras aos gastos importados que estão sem categoria. Não mexe no que foi anotado à
 * mão, em transferências, em entradas nem em gastos que já têm categoria. Devolve quantos mudaram.
 */
export function preencherSemCategoria(
  banco: DatabaseSync,
  regras: readonly Regra[] = listarRegras(banco)
): number {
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

/**
 * Cria a regra e a aplica aos gastos sem categoria. Só a regra nova é aplicada: se você tirou a
 * categoria de um gasto de propósito, uma regra antiga não a coloca de volta.
 */
export function criarRegra(banco: DatabaseSync, regra: NovaRegra): RespostaRegra {
  const existe = banco.prepare('SELECT 1 FROM regras_categoria WHERE termo = ?').get(regra.termo)
  if (existe) return { ok: false, erro: 'Já existe uma regra com esse termo.' }

  return emTransacao(banco, () => {
    banco
      .prepare('INSERT INTO regras_categoria (termo, categoria_id) VALUES (?, ?)')
      .run(regra.termo, regra.categoriaId)
    return { ok: true, preenchidos: preencherSemCategoria(banco, [regra]) }
  })
}

/** Apaga só a regra. Os gastos que ela já classificou continuam com a categoria. */
export function excluirRegra(banco: DatabaseSync, id: number): boolean {
  const resultado = banco.prepare('DELETE FROM regras_categoria WHERE id = ?').run(id)
  return Number(resultado.changes) === 1
}
