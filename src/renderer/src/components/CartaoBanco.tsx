import { hoje } from '../../../compartilhado/hoje'
import type { Banco, Reserva } from '../../../compartilhado/tipos'
import { formatarData, formatarValor } from '../formatar'
import FormularioBanco from './FormularioBanco'

interface Props {
  banco: Banco
  editando: boolean
  aoEditar: () => void
  aoCancelar: () => void
  aoSalvar: () => void
  aoApagar: () => void
}

function descreverAtualizacao(data: string | null): string {
  if (data === null) return 'Ainda não atualizado'
  return data === hoje() ? 'Atualizado hoje' : `Atualizado em ${formatarData(data)}`
}

interface PropsDaLinha {
  nome: string
  centavos: number
  className?: string
}

/** Uma linha com o nome à esquerda e o valor à direita. */
export function Linha({ nome, centavos, className = '' }: PropsDaLinha): React.JSX.Element {
  return (
    <div className={`linha ${className}`}>
      <span>{nome}</span>
      <span className="valor">{formatarValor(centavos)}</span>
    </div>
  )
}

interface PropsDoGrupo {
  titulo: string
  totalCentavos: number
  itens: Reserva[]
}

/** As caixinhas (ou os investimentos) do banco: a soma em cima e cada uma embaixo. */
function Grupo({ titulo, totalCentavos, itens }: PropsDoGrupo): React.JSX.Element | null {
  if (itens.length === 0) return null
  return (
    <div className="grupo">
      <Linha nome={titulo} centavos={totalCentavos} />
      {itens.map((item) => (
        <Linha key={item.id} nome={item.nome} centavos={item.valorCentavos} />
      ))}
    </div>
  )
}

function CartaoBanco({
  banco,
  editando,
  aoEditar,
  aoCancelar,
  aoSalvar,
  aoApagar
}: Props): React.JSX.Element {
  if (editando) {
    return (
      <FormularioBanco
        banco={banco}
        aoSalvar={aoSalvar}
        aoCancelar={aoCancelar}
        aoApagar={aoApagar}
      />
    )
  }

  // Só separa para mostrar. As somas já vêm prontas do main.
  const reservas = banco.reservas.filter(({ tipo }) => tipo === 'reserva')
  const investimentos = banco.reservas.filter(({ tipo }) => tipo === 'investimento')

  return (
    <>
      <div className="titulo-do-cartao">
        <h3>{banco.nome}</h3>
        <button type="button" onClick={aoEditar}>
          Editar
        </button>
      </div>

      <div>
        <p className="suave">Saldo em conta</p>
        <p className={banco.saldoCentavos < 0 ? 'saldo negativo' : 'saldo'}>
          {formatarValor(banco.saldoCentavos)}
        </p>
      </div>

      {banco.reservas.length === 0 ? (
        <p className="suave">Sem {banco.nomeDasReservas.toLowerCase()} nem investimentos.</p>
      ) : (
        <>
          <Grupo
            titulo={banco.nomeDasReservas}
            totalCentavos={banco.reservasCentavos}
            itens={reservas}
          />
          <Grupo
            titulo="Investimentos"
            totalCentavos={banco.investidoCentavos}
            itens={investimentos}
          />
          <Linha className="destaque" nome="Total no banco" centavos={banco.totalCentavos} />
        </>
      )}

      <p className="suave atualizado">{descreverAtualizacao(banco.atualizadoEm)}</p>
    </>
  )
}

export default CartaoBanco
