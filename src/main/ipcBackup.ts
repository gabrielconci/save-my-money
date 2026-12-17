import { ipcMain, shell } from 'electron'
import { mkdirSync } from 'node:fs'
import type { EstadoBackup, RespostaBackup, Resultado } from '../compartilhado/tipos'
import type { Backups } from './backup/backup'

export function registrarIpcBackup(backups: Backups): void {
  ipcMain.handle('backup:estado', (): EstadoBackup => backups.estado())

  ipcMain.handle('backup:fazerAgora', (): RespostaBackup => {
    try {
      backups.fazerAgora()
      return { ok: true, estado: backups.estado() }
    } catch {
      return { ok: false, erro: 'Não foi possível fazer o backup. Confira se há espaço no disco.' }
    }
  })

  // A pasta é sempre a dos backups: a tela não escolhe o caminho.
  ipcMain.handle('backup:abrirPasta', async (): Promise<Resultado> => {
    try {
      mkdirSync(backups.pasta, { recursive: true })
      const erro = await shell.openPath(backups.pasta)
      if (erro === '') return { ok: true }
    } catch {
      // Cai na mensagem abaixo.
    }
    return { ok: false, erro: 'Não foi possível abrir a pasta dos backups.' }
  })
}
