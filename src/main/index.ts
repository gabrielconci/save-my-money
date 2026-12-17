import { app, BrowserWindow, dialog } from 'electron'
import { mkdirSync } from 'fs'
import { join } from 'path'
import { optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { backupAntesDeAtualizar, criarBackups } from './backup/backup'
import { abrirBanco } from './banco/abrirBanco'
import { registrarIpc } from './ipc'

// Mostra o campo de data em DD/MM/AAAA, mesmo se o sistema estiver em outro idioma.
app.commandLine.appendSwitch('lang', 'pt-BR')

// Em desenvolvimento, usa outra pasta para nunca mexer nos dados reais.
if (is.dev) {
  app.setPath('userData', join(app.getPath('appData'), 'save-my-money-dev'))
}

// O computador fica ligado direto: de hora em hora, confere se o backup do dia já foi feito.
const HORA_EM_MILISSEGUNDOS = 60 * 60 * 1000

function iniciarBanco(): void {
  const pasta = app.getPath('userData')
  mkdirSync(pasta, { recursive: true })
  const arquivo = join(pasta, 'save-my-money.db')
  const pastaDosBackups = join(pasta, 'backups')

  const banco = abrirBanco(arquivo, backupAntesDeAtualizar(pastaDosBackups))
  const backups = criarBackups(banco, pastaDosBackups, arquivo)
  backups.fazerDoDiaSeFaltar()
  const conferencia = setInterval(() => backups.fazerDoDiaSeFaltar(), HORA_EM_MILISSEGUNDOS)

  app.on('will-quit', () => {
    clearInterval(conferencia)
    banco.close()
  })
  registrarIpc(banco, backups)
}

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 900,
    height: 670,
    show: false,
    autoHideMenuBar: true,
    icon,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true
    }
  })

  // Só mostra a janela quando a tela estiver desenhada, para não piscar em branco.
  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  // O app não abre outras janelas nem links externos.
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

  // Em desenvolvimento a tela vem do servidor do Vite; no app instalado, do arquivo local.
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  try {
    iniciarBanco()
  } catch (erro) {
    // Sem banco, nada seria salvo. Melhor avisar e fechar.
    const motivo = erro instanceof Error ? erro.message : 'Erro desconhecido.'
    dialog.showErrorBox('Não foi possível abrir o banco de dados', motivo)
    app.exit(1)
    return
  }

  // F12 abre o DevTools em desenvolvimento; no app instalado, bloqueia o Ctrl+R.
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  createWindow()
})

app.on('window-all-closed', () => {
  app.quit()
})
