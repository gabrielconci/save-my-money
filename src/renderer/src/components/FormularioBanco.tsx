import { useRef, useState } from 'react'
import type { Banco, BancoDigitado, TipoReserva } from '../../../compartilhado/tipos'
import { formatarParaEditar } from '../formatar'

interface ReservaNoFormulario {
  /** Só para o React acompanhar cada linha. Não vai para o main. */
  chave: number
  /** Linha que acabou de ser adicionada: o cursor vai para o nome dela. */
  nova: boolean
  nome: string
  tipo: TipoReserva
  valor: string
}

interface Props {
  /** O banco que está sendo editado, ou null para criar um novo. */
  banco: Banco | null
  aoSalvar: () => void
  /** Só ao editar. */
  aoCancelar?: () => void
  /** Só ao editar: avisa que o banco foi apagado. */
  aoApagar?: () => void
}

const NOME_DAS_RESERVAS_PADRAO = 'Reservas'
const SALDO_PADRAO = '0,00'

function reservasDoBanco(banco: Banco | null): ReservaNoFormulario[] {
  return (banco?.reservas ?? []).map((reserva, indice) => ({
    chave: indice,
    nova: false,
    nome: reserva.nome,
    tipo: reserva.tipo,
    valor: formatarParaEditar(reserva.valorCentavos)
  }))
}

function FormularioBanco({ banco, aoSalvar, aoCancelar, aoApagar }: Props): React.JSX.Element {
  const [nome, setNome] = useState(banco?.nome ?? '')
  const [nomeDasReservas, setNomeDasReservas] = useState(
    banco?.nomeDasReservas ?? NOME_DAS_RESERVAS_PADRAO
  )
  const [saldo, setSaldo] = useState(banco ? formatarParaEditar(banco.saldoCentavos) : SALDO_PADRAO)
  const [reservas, setReservas] = useState(() => reservasDoBanco(banco))
  const proximaChave = useRef(banco?.reservas.length ?? 0)
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [confirmandoApagar, setConfirmandoApagar] = useState(false)

  function mudarReserva(chave: number, mudancas: Partial<ReservaNoFormulario>): void {
    setReservas((atuais) =>
      atuais.map((reserva) => (reserva.chave === chave ? { ...reserva, ...mudancas } : reserva))
    )
  }

  function adicionarReserva(): void {
    const chave = proximaChave.current
    proximaChave.current += 1
    setReservas((atuais) => [
      ...atuais,
      { chave, nova: true, nome: '', tipo: 'reserva', valor: '' }
    ])
  }

  function tirarReserva(chave: number): void {
    setReservas((atuais) => atuais.filter((reserva) => reserva.chave !== chave))
  }

  async function salvar(evento: React.SyntheticEvent): Promise<void> {
    evento.preventDefault()
    setSalvando(true)
    try {
      // Os valores vão como texto. Quem converte para centavos e confere é o main.
      const digitado: BancoDigitado = {
        nome,
        nomeDasReservas,
        saldo,
        reservas: reservas.map((reserva) => ({
          nome: reserva.nome,
          tipo: reserva.tipo,
          valor: reserva.valor
        }))
      }
      const resultado = await window.api.salvarBanco(banco?.id ?? null, digitado)
      if (!resultado.ok) {
        setErro(resultado.erro)
        return
      }

      setErro('')
      if (!banco) {
        // O cartão Novo banco fica vazio de novo, pronto para o próximo.
        setNome('')
        setNomeDasReservas(NOME_DAS_RESERVAS_PADRAO)
        setSaldo(SALDO_PADRAO)
        setReservas([])
      }
      aoSalvar()
    } catch {
      setErro('Não foi possível salvar o banco.')
    } finally {
      setSalvando(false)
    }
  }

  async function apagar(): Promise<void> {
    if (!banco) return
    setSalvando(true)
    try {
      const resultado = await window.api.excluirBanco(banco.id)
      if (!resultado.ok) {
        setErro(resultado.erro)
        setConfirmandoApagar(false)
        return
      }
      aoApagar?.()
    } catch {
      setErro('Não foi possível apagar o banco.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <form className="formulario-banco" onSubmit={salvar} noValidate>
      <h3>{banco ? `Editar ${banco.nome}` : 'Novo banco'}</h3>
      {!banco && <p className="suave">Cadastre outro banco, corretora ou carteira digital.</p>}

      <label>
        Nome do banco
        <input
          name="nome"
          maxLength={40}
          // Ao editar, o cursor já começa aqui. No Novo banco não, para não roubar o cursor do
          // formulário de gastos quando o app abre.
          autoFocus={banco !== null}
          value={nome}
          onChange={(evento) => setNome(evento.target.value)}
        />
      </label>

      <label>
        Saldo em conta (R$)
        <input
          name="saldo"
          inputMode="decimal"
          placeholder="0,00"
          value={saldo}
          onChange={(evento) => setSaldo(evento.target.value)}
        />
        <small>No cheque especial, use o sinal de menos: -50,00.</small>
      </label>

      <label>
        Como o banco chama as reservas
        <input
          name="nomeDasReservas"
          maxLength={30}
          placeholder="Caixinhas, Porquinhos, Cofrinhos"
          value={nomeDasReservas}
          onChange={(evento) => setNomeDasReservas(evento.target.value)}
        />
      </label>

      <fieldset className="reservas-do-formulario">
        <legend>{nomeDasReservas.trim() || NOME_DAS_RESERVAS_PADRAO} e investimentos</legend>
        {reservas.length === 0 && <p className="suave">Nada por enquanto.</p>}
        {reservas.map((reserva, indice) => {
          const linha = indice + 1
          return (
            <div key={reserva.chave} className="reserva-editavel">
              <input
                className="nome-da-reserva"
                aria-label={`Nome da linha ${linha}`}
                placeholder="Nome, por exemplo Viagem"
                maxLength={60}
                autoFocus={reserva.nova}
                value={reserva.nome}
                onChange={(evento) => mudarReserva(reserva.chave, { nome: evento.target.value })}
              />
              <button
                type="button"
                className="tirar-reserva"
                aria-label={`Tirar a linha ${linha}`}
                title="Tirar esta linha"
                onClick={() => tirarReserva(reserva.chave)}
              >
                ✕
              </button>
              <select
                aria-label={`Tipo da linha ${linha}`}
                value={reserva.tipo}
                onChange={(evento) =>
                  mudarReserva(reserva.chave, { tipo: evento.target.value as TipoReserva })
                }
              >
                <option value="reserva">Reserva</option>
                <option value="investimento">Investimento</option>
              </select>
              <input
                className="valor-da-reserva"
                aria-label={`Valor da linha ${linha} (R$)`}
                inputMode="decimal"
                placeholder="Valor, 0,00"
                value={reserva.valor}
                onChange={(evento) => mudarReserva(reserva.chave, { valor: evento.target.value })}
              />
            </div>
          )
        })}
        <button type="button" onClick={adicionarReserva}>
          + Adicionar
        </button>
      </fieldset>

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      <div className="acoes">
        <button type="submit" className="principal" disabled={salvando}>
          {banco ? 'Salvar' : 'Criar banco'}
        </button>
        {aoCancelar && (
          <button type="button" onClick={aoCancelar}>
            Cancelar
          </button>
        )}
      </div>

      {banco && (
        <div className="apagar-banco">
          {confirmandoApagar ? (
            <>
              <p>Apagar “{banco.nome}” e tudo o que está anotado nele?</p>
              <div className="acoes">
                <button type="button" className="perigo" disabled={salvando} onClick={apagar}>
                  Confirmar
                </button>
                <button type="button" onClick={() => setConfirmandoApagar(false)}>
                  Cancelar
                </button>
              </div>
            </>
          ) : (
            <button type="button" onClick={() => setConfirmandoApagar(true)}>
              Apagar banco
            </button>
          )}
        </div>
      )}
    </form>
  )
}

export default FormularioBanco
