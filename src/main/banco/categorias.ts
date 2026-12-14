import type { DatabaseSync } from 'node:sqlite'
import type { Categoria } from '../../compartilhado/tipos'

export function listarCategorias(banco: DatabaseSync): Categoria[] {
  return banco
    .prepare('SELECT id, nome FROM categorias ORDER BY id')
    .all() as unknown as Categoria[]
}
