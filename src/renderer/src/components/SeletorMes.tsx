import { hoje } from '../../../compartilhado/hoje'
import { mudarMes, nomeDoMes } from '../mes'

interface Props {
  /** Formato AAAA-MM. */
  mes: string
  aoMudar: (mes: string) => void
}

function SeletorMes({ mes, aoMudar }: Props): React.JSX.Element {
  const mesAtual = hoje().slice(0, 7)

  return (
    <div className="seletor-mes">
      <button type="button" aria-label="Mês anterior" onClick={() => aoMudar(mudarMes(mes, -1))}>
        ←
      </button>
      <h2 aria-live="polite">{nomeDoMes(mes)}</h2>
      <button
        type="button"
        aria-label="Próximo mês"
        disabled={mes >= mesAtual}
        onClick={() => aoMudar(mudarMes(mes, 1))}
      >
        →
      </button>
    </div>
  )
}

export default SeletorMes
