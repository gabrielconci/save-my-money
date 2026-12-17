import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { hoje } from '../../compartilhado/hoje'
import type { EstadoBackup } from '../../compartilhado/tipos'
import {
  backupAtrasado,
  backupsDoApp,
  backupsParaApagar,
  lerNomeDoBackup,
  nomeDoBackup,
  temBackupDoDia
} from './nomesDosBackups'

/** Cerca de um mês de backups diários. */
export const BACKUPS_GUARDADOS = 30

function arquivosDa(pasta: string): string[] {
  try {
    return existsSync(pasta) ? readdirSync(pasta) : []
  } catch {
    return []
  }
}

/**
 * Copia o banco para a pasta e apaga os backups que passam dos 30 mais recentes. Devolve o nome
 * do arquivo criado. Lança um erro se não conseguir copiar.
 */
export function copiarBanco(
  banco: DatabaseSync,
  pasta: string,
  agora: Date,
  antesDaAtualizacao = false
): string {
  mkdirSync(pasta, { recursive: true })
  const nome = nomeDoBackup(agora, antesDaAtualizacao)
  const destino = join(pasta, nome)
  // Dois pedidos no mesmo segundo: a cópia já existe.
  if (existsSync(destino)) return nome

  const parcial = `${destino}.parcial`
  rmSync(parcial, { force: true })
  // O VACUUM INTO do SQLite gera uma cópia completa e consistente, mesmo com o app aberto.
  banco.prepare('VACUUM INTO ?').run(parcial)
  // Só ganha o nome de backup depois de pronta: uma cópia pela metade nunca parece um backup.
  renameSync(parcial, destino)

  for (const antigo of backupsParaApagar(arquivosDa(pasta), BACKUPS_GUARDADOS)) {
    rmSync(join(pasta, antigo), { force: true })
  }
  return nome
}

/** Para o abrirBanco: guarda a versão antiga do banco antes de atualizá-lo. */
export function backupAntesDeAtualizar(pasta: string): (banco: DatabaseSync) => void {
  return (banco) => {
    try {
      copiarBanco(banco, pasta, new Date(), true)
    } catch {
      // Sem a cópia, a atualização não roda e o banco fica como estava.
      throw new Error(
        'Não foi possível fazer o backup antes de atualizar o banco. Nada foi mudado.'
      )
    }
  }
}

export interface Backups {
  pasta: string
  /** Faz um backup agora. Lança um erro se não conseguir. */
  fazerAgora: () => void
  /** Faz o backup do dia se ainda não houver. Nunca lança erro: a falha aparece no estado. */
  fazerDoDiaSeFaltar: () => void
  estado: () => EstadoBackup
}

export function criarBackups(
  banco: DatabaseSync,
  pasta: string,
  arquivoDoBanco: string,
  relogio: () => Date = () => new Date()
): Backups {
  let falhou = false

  function fazerAgora(): void {
    try {
      copiarBanco(banco, pasta, relogio())
      falhou = false
    } catch (erro) {
      falhou = true
      throw erro
    }
  }

  return {
    pasta,
    fazerAgora,

    fazerDoDiaSeFaltar() {
      if (temBackupDoDia(arquivosDa(pasta), hoje(relogio()))) return
      try {
        fazerAgora()
      } catch {
        // Sem detalhes: o erro pode citar caminhos, e o log não precisa deles.
        console.error('O backup do dia falhou.')
      }
    },

    estado() {
      const backups = backupsDoApp(arquivosDa(pasta))
      const ultimo = backups.length > 0 ? lerNomeDoBackup(backups[backups.length - 1]) : null
      return {
        ultimo: ultimo === null ? null : { data: ultimo.data, hora: ultimo.hora },
        quantidade: backups.length,
        atrasado: falhou || backupAtrasado(ultimo?.data ?? null, hoje(relogio())),
        falhou,
        pasta,
        arquivoDoBanco
      }
    }
  }
}
