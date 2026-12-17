import { semanasDoMes } from '../filtros'

interface Props {
  /** AAAA-MM */
  mes: string
  diaEscolhido: string | null
  /** Dias (AAAA-MM-DD) que têm algum lançamento. */
  diasComLancamento: Set<string>
  /** Recebe null para voltar ao mês inteiro. */
  aoEscolher: (dia: string | null) => void
}

const DIAS_DA_SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

function MiniCalendario({
  mes,
  diaEscolhido,
  diasComLancamento,
  aoEscolher
}: Props): React.JSX.Element {
  return (
    <div className="mini-calendario">
      <div className="semana">
        {DIAS_DA_SEMANA.map((letra, indice) => (
          <span key={indice} className="suave">
            {letra}
          </span>
        ))}
      </div>
      {semanasDoMes(mes).map((semana, indice) => (
        <div key={indice} className="semana">
          {semana.map((dia, casa) =>
            dia === null ? (
              <span key={casa} />
            ) : (
              <button
                key={dia}
                type="button"
                className={[
                  diasComLancamento.has(dia) ? 'com-lancamento' : '',
                  dia === diaEscolhido ? 'escolhido' : ''
                ].join(' ')}
                aria-pressed={dia === diaEscolhido}
                // Clicar no dia escolhido volta para o mês inteiro.
                onClick={() => aoEscolher(dia === diaEscolhido ? null : dia)}
              >
                {Number(dia.slice(8))}
              </button>
            )
          )}
        </div>
      ))}
      <button type="button" disabled={diaEscolhido === null} onClick={() => aoEscolher(null)}>
        Todos os dias
      </button>
    </div>
  )
}

export default MiniCalendario
