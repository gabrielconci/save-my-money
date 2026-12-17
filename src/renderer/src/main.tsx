import './assets/main.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { iniciarTema } from './tema'

// Antes de desenhar a tela, para ela não aparecer escura e depois ficar clara.
const preferenciaInicial = iniciarTema()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App preferenciaInicial={preferenciaInicial} />
  </StrictMode>
)
