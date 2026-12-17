import { BrowserWindow, dialog, ipcMain } from 'electron'
import { readFile, stat } from 'node:fs/promises'
import { basename } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import type { EscolhaDeArquivo, RespostaImportacao } from '../compartilhado/tipos'
import { criarImportador } from './importacao/importador'

// Um extrato de um ano ou uma fatura em PDF têm bem menos que isso. Evita travar o app com um arquivo errado.
const TAMANHO_MAXIMO = 5 * 1024 * 1024

export function registrarIpcImportacao(banco: DatabaseSync): void {
  const importador = criarImportador(banco)

  ipcMain.handle('importacao:escolherArquivo', async (evento): Promise<EscolhaDeArquivo> => {
    const janela = BrowserWindow.fromWebContents(evento.sender)
    if (!janela) return { ok: false, erro: 'Não foi possível abrir a janela de arquivos.' }

    const { canceled, filePaths } = await dialog.showOpenDialog(janela, {
      title: 'Importar extrato ou fatura',
      filters: [{ name: 'Extrato OFX ou fatura PDF', extensions: ['ofx', 'OFX', 'pdf', 'PDF'] }],
      properties: ['openFile']
    })
    if (canceled || filePaths.length === 0) return { ok: true, previa: null }

    const [caminho] = filePaths
    let arquivo: Uint8Array
    try {
      if ((await stat(caminho)).size > TAMANHO_MAXIMO) {
        return { ok: false, erro: 'O arquivo é grande demais para ser um extrato.' }
      }
      arquivo = await readFile(caminho)
    } catch {
      return { ok: false, erro: 'Não foi possível ler o arquivo.' }
    }
    return importador.abrir(basename(caminho), arquivo)
  })

  ipcMain.handle('importacao:escolherConta', (_, contaId: unknown): EscolhaDeArquivo =>
    importador.escolherConta(contaId)
  )

  ipcMain.handle('importacao:salvar', (_, transferencias: unknown): RespostaImportacao =>
    importador.salvar(transferencias)
  )

  ipcMain.handle('importacao:cancelar', (): void => importador.cancelar())
}
