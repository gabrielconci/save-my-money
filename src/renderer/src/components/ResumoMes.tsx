import type { Resumo } from '../../../compartilhado/tipos'
import { formatarCentavos } from '../formatar'

function ResumoMes({ resumo }: { resumo: Resumo }): React.JSX.Element {
  return (
    <section className="cartao" aria-label="Resumo do mês">
      <p className="total">
        Total gasto <strong>R$ {formatarCentavos(resumo.totalCentavos)}</strong>
      </p>

      <ul className="resumo">
        {resumo.categorias.map((linha) => (
          <li
            key={linha.categoriaId ?? 'sem-categoria'}
            className={linha.categoriaId === null ? 'sem-categoria' : ''}
          >
            <span>{linha.nome}</span>
            <span className="trilho" aria-hidden="true">
              <span className="barra" style={{ width: `${linha.percentual}%` }} />
            </span>
            <span className="valor">R$ {formatarCentavos(linha.totalCentavos)}</span>
            <span className="valor percentual">
              {linha.percentual === 0 ? '< 1%' : `${linha.percentual}%`}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default ResumoMes
