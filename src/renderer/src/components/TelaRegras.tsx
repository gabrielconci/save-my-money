import { useEffect, useState } from 'react'
import { normalizarTexto } from '../../../compartilhado/normalizarTexto'
import type { Categoria, RegraCategoria } from '../../../compartilhado/tipos'

interface Props {
  categorias: Categoria[]
  aoVoltar: () => void
}

function TelaRegras({ categorias, aoVoltar }: Props): React.JSX.Element {
  const [regras, setRegras] = useState<RegraCategoria[]>([])
  const [termo, setTermo] = useState('')
  const [categoriaId, setCategoriaId] = useState('')
  const [idParaExcluir, setIdParaExcluir] = useState<number | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')

  // Aumentar este número faz o efeito abaixo buscar as regras de novo.
  const [atualizacao, setAtualizacao] = useState(0)

  useEffect(() => {
    let ignorar = false
    window.api
      .listarRegras()
      .then((lista) => {
        if (!ignorar) setRegras(lista)
      })
      .catch(() => {
        if (!ignorar) setErro('Não foi possível carregar as regras.')
      })
    return () => {
      ignorar = true
    }
  }, [atualizacao])

  const procurado = normalizarTexto(termo)

  async function criar(evento: React.SyntheticEvent): Promise<void> {
    evento.preventDefault()
    setSalvando(true)
    setAviso('')
    try {
      const resposta = await window.api.criarRegra({
        termo,
        categoriaId: categoriaId === '' ? 0 : Number(categoriaId)
      })
      if (!resposta.ok) {
        setErro(resposta.erro)
        return
      }
      setErro('')
      setTermo('')
      setAviso(
        resposta.preenchidos === 0
          ? 'Regra criada. Nenhum gasto antigo combinava com ela.'
          : resposta.preenchidos === 1
            ? 'Regra criada. 1 gasto ganhou categoria.'
            : `Regra criada. ${resposta.preenchidos} gastos ganharam categoria.`
      )
      setAtualizacao((numero) => numero + 1)
    } catch {
      setErro('Não foi possível criar a regra.')
    } finally {
      setSalvando(false)
    }
  }

  async function excluir(id: number): Promise<void> {
    setIdParaExcluir(null)
    setAviso('')
    try {
      const resultado = await window.api.excluirRegra(id)
      setErro(resultado.ok ? '' : resultado.erro)
      if (resultado.ok) setAviso('Regra apagada. Os gastos que ela já classificou não mudam.')
    } catch {
      setErro('Não foi possível apagar a regra.')
    }
    setAtualizacao((numero) => numero + 1)
  }

  return (
    <>
      <header className="cabecalho">
        <h2>Regras de categoria</h2>
        <button type="button" onClick={aoVoltar}>
          Voltar
        </button>
      </header>

      <form className="formulario" onSubmit={criar} noValidate>
        <p className="suave">
          Se a descrição de um gasto importado tiver o termo como palavra inteira, ele recebe a
          categoria. Maiúsculas e acentos não importam.
        </p>

        <div className="campos">
          <label className="campo-largo">
            Termo
            <input
              name="termo"
              maxLength={100}
              placeholder="academia"
              autoFocus
              value={termo}
              onChange={(evento) => setTermo(evento.target.value)}
            />
          </label>
          <label>
            Categoria
            <select
              name="categoria"
              value={categoriaId}
              onChange={(evento) => setCategoriaId(evento.target.value)}
            >
              <option value="">Escolha</option>
              {categorias.map((categoria) => (
                <option key={categoria.id} value={categoria.id}>
                  {categoria.nome}
                </option>
              ))}
            </select>
          </label>
        </div>

        {procurado !== '' && <p className="suave">Vai procurar: {procurado}</p>}

        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}
        {aviso && (
          <p className="sucesso" role="status">
            {aviso}
          </p>
        )}

        <div className="acoes">
          <button type="submit" className="principal" disabled={salvando}>
            Criar regra
          </button>
        </div>
      </form>

      {regras.length === 0 ? (
        <p className="vazio">Nenhuma regra ainda.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Termo</th>
              <th>Categoria</th>
              <th className="botoes">Ações</th>
            </tr>
          </thead>
          <tbody>
            {regras.map((regra) => (
              <tr key={regra.id}>
                <td className="descricao">{regra.termo}</td>
                <td>{categorias.find(({ id }) => id === regra.categoriaId)?.nome}</td>
                <td className="botoes">
                  {regra.id === idParaExcluir ? (
                    <>
                      <button type="button" className="perigo" onClick={() => excluir(regra.id)}>
                        Confirmar
                      </button>
                      <button type="button" onClick={() => setIdParaExcluir(null)}>
                        Cancelar
                      </button>
                    </>
                  ) : (
                    <button type="button" onClick={() => setIdParaExcluir(regra.id)}>
                      Apagar
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  )
}

export default TelaRegras
