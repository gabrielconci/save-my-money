import { useRef, useState } from 'react'
import { hoje } from '../../../compartilhado/hoje'
import type { Categoria, Conta, Transacao } from '../../../compartilhado/tipos'
import { formatarCentavos, nomeDaConta } from '../formatar'

interface Props {
  contas: Conta[]
  categorias: Categoria[]
  /** O gasto que está sendo corrigido, ou null para anotar um novo. */
  emEdicao: Transacao | null
  /** Recebe a data do gasto salvo, em AAAA-MM-DD. */
  aoSalvar: (data: string) => void
  aoCancelar: () => void
}

function FormularioGasto({
  contas,
  categorias,
  emEdicao,
  aoSalvar,
  aoCancelar
}: Props): React.JSX.Element {
  const [valor, setValor] = useState(emEdicao ? formatarCentavos(emEdicao.valorCentavos) : '')
  const [descricao, setDescricao] = useState(emEdicao?.descricao ?? '')
  const [contaId, setContaId] = useState(emEdicao ? String(emEdicao.contaId) : '')
  const [categoriaId, setCategoriaId] = useState(String(emEdicao?.categoriaId ?? ''))
  // null significa "hoje", para a data não ficar velha se o app passar a noite aberto.
  const [dataEscolhida, setDataEscolhida] = useState<string | null>(emEdicao?.data ?? null)
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const campoValor = useRef<HTMLInputElement>(null)

  const data = dataEscolhida ?? hoje()

  async function salvar(evento: React.SyntheticEvent): Promise<void> {
    evento.preventDefault()
    setSalvando(true)
    try {
      const gasto = {
        valor,
        descricao,
        contaId: Number(contaId),
        categoriaId: categoriaId === '' ? null : Number(categoriaId),
        data
      }
      const resultado = emEdicao
        ? await window.api.editarGasto(emEdicao.id, gasto)
        : await window.api.criarGasto(gasto)

      if (!resultado.ok) {
        setErro(resultado.erro)
        return
      }

      // Mantém a conta, que costuma se repetir no próximo gasto.
      setErro('')
      setValor('')
      setDescricao('')
      setCategoriaId('')
      setDataEscolhida(null)
      campoValor.current?.focus()
      aoSalvar(data)
    } catch {
      setErro('Não foi possível salvar o gasto.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <form className="formulario" onSubmit={salvar} noValidate>
      <h2>{emEdicao ? 'Editar gasto' : 'Anotar gasto'}</h2>

      <div className="campos">
        <label>
          Valor (R$)
          <input
            ref={campoValor}
            name="valor"
            inputMode="decimal"
            placeholder="35,90"
            autoFocus
            value={valor}
            onChange={(evento) => setValor(evento.target.value)}
          />
        </label>
        <label className="campo-largo">
          Descrição
          <input
            name="descricao"
            maxLength={200}
            value={descricao}
            onChange={(evento) => setDescricao(evento.target.value)}
          />
        </label>
        <label>
          Categoria
          <select
            name="categoria"
            value={categoriaId}
            onChange={(evento) => setCategoriaId(evento.target.value)}
          >
            <option value="">Sem categoria</option>
            {categorias.map((categoria) => (
              <option key={categoria.id} value={categoria.id}>
                {categoria.nome}
              </option>
            ))}
          </select>
        </label>
        <label>
          Conta ou cartão
          <select
            name="conta"
            value={contaId}
            onChange={(evento) => setContaId(evento.target.value)}
          >
            <option value="">Escolha</option>
            {contas.map((conta) => (
              <option key={conta.id} value={conta.id}>
                {nomeDaConta(conta)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Data
          <input
            name="data"
            type="date"
            max={hoje()}
            value={data}
            onChange={(evento) => setDataEscolhida(evento.target.value)}
          />
        </label>
      </div>

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      <div className="acoes">
        <button type="submit" className="principal" disabled={salvando}>
          {emEdicao ? 'Salvar mudanças' : 'Anotar'}
        </button>
        {emEdicao && (
          <button type="button" onClick={aoCancelar}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  )
}

export default FormularioGasto
