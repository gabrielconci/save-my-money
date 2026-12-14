import { app, BrowserWindow } from 'electron'
import { join } from 'path'
import { optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'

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
  // F12 abre o DevTools em desenvolvimento; no app instalado, bloqueia o Ctrl+R.
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  createWindow()
})

app.on('window-all-closed', () => {
  app.quit()
})
