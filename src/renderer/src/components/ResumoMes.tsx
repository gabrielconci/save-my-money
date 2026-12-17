import type { Resumo } from '../../../compartilhado/tipos'
import type { Filtros } from '../filtros'
import { formatarCentavos } from '../formatar'

interface Props {
  resumo: Resumo
  categoriaEscolhida: Filtros['categoria']
  /** Recebe null para voltar a mostrar todas as categorias. */
  aoEscolher: (categoria: Filtros['categoria']) => void
}

function ResumoMes({ resumo, categoriaEscolhida, aoEscolher }: Props): React.JSX.Element {
  return (
    <section className="cartao" aria-label="Resumo do mês">
      <p className="total">
        Total gasto <strong>R$ {formatarCentavos(resumo.totalCentavos)}</strong>
      </p>

      <ul className="resumo">
        {resumo.categorias.map((linha) => {
          const categoria = linha.categoriaId ?? 'sem'
          const escolhida = categoria === categoriaEscolhida
          return (
            <li key={categoria}>
              <button
                type="button"
                className={[
                  linha.categoriaId === null ? 'sem-categoria' : '',
                  escolhida ? 'escolhida' : ''
                ].join(' ')}
                aria-pressed={escolhida}
                title={escolhida ? 'Mostrar todas as categorias' : `Mostrar só ${linha.nome}`}
                // Clicar na categoria escolhida volta a mostrar todas.
                onClick={() => aoEscolher(escolhida ? null : categoria)}
              >
                <span>{linha.nome}</span>
                <span className="trilho" aria-hidden="true">
                  <span className="barra" style={{ width: `${linha.percentual}%` }} />
                </span>
                <span className="valor">R$ {formatarCentavos(linha.totalCentavos)}</span>
                <span className="valor percentual">
                  {linha.percentual === 0 ? '< 1%' : `${linha.percentual}%`}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export default ResumoMes
