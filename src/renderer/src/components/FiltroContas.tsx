import type { Conta } from '../../../compartilhado/tipos'
import { nomeDaConta } from '../formatar'

interface Props {
  contas: Conta[]
  contasOcultas: number[]
  aoMudar: (contasOcultas: number[]) => void
}

function FiltroContas({ contas, contasOcultas, aoMudar }: Props): React.JSX.Element {
  function alternar(id: number): void {
    aoMudar(
      contasOcultas.includes(id)
        ? contasOcultas.filter((oculta) => oculta !== id)
        : [...contasOcultas, id]
    )
  }

  return (
    <div className="filtro-contas">
      {contas.map((conta) => (
        <label key={conta.id}>
          <input
            type="checkbox"
            checked={!contasOcultas.includes(conta.id)}
            onChange={() => alternar(conta.id)}
          />
          {nomeDaConta(conta)}
        </label>
      ))}
      <button type="button" disabled={contasOcultas.length === 0} onClick={() => aoMudar([])}>
        Todas
      </button>
    </div>
  )
}

export default FiltroContas
