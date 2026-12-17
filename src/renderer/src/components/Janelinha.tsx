import { useEffect, useRef } from 'react'

interface Props {
  rotulo: string
  aoFechar: () => void
  children: React.ReactNode
}

/** Caixa que abre embaixo de um cabeçalho. Fecha com Esc ou com um clique fora dela. */
function Janelinha({ rotulo, aoFechar, children }: Props): React.JSX.Element {
  const caixa = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function aoClicar(evento: MouseEvent): void {
      if (!caixa.current?.parentElement?.contains(evento.target as Node)) aoFechar()
    }
    function aoTeclar(evento: KeyboardEvent): void {
      if (evento.key === 'Escape') aoFechar()
    }
    document.addEventListener('mousedown', aoClicar)
    document.addEventListener('keydown', aoTeclar)
    return () => {
      document.removeEventListener('mousedown', aoClicar)
      document.removeEventListener('keydown', aoTeclar)
    }
  }, [aoFechar])

  return (
    <div ref={caixa} className="janelinha" role="dialog" aria-label={rotulo}>
      {children}
    </div>
  )
}

export default Janelinha
