import { useState } from 'react'
import type { Conta, Transacao } from '../../../compartilhado/tipos'
import { formatarData, formatarValor, nomeDaConta } from '../formatar'

interface Props {
  contas: Conta[]
  transacoes: Transacao[]
  idEmEdicao: number | null
  aoEditar: (transacao: Transacao) => void
  aoExcluir: (id: number) => void
}

function ListaTransacoes({
  contas,
  transacoes,
  idEmEdicao,
  aoEditar,
  aoExcluir
}: Props): React.JSX.Element {
  const [idParaExcluir, setIdParaExcluir] = useState<number | null>(null)

  if (transacoes.length === 0) return <p className="vazio">Nenhum gasto anotado ainda.</p>

  return (
    <table>
      <thead>
        <tr>
          <th>Data</th>
          <th>Descrição</th>
          <th>Conta</th>
          <th className="valor">Valor</th>
          <th className="botoes">Ações</th>
        </tr>
      </thead>
      <tbody>
        {transacoes.map((transacao) => {
          const conta = contas.find(({ id }) => id === transacao.contaId)
          return (
            <tr key={transacao.id} className={transacao.id === idEmEdicao ? 'em-edicao' : ''}>
              <td>{formatarData(transacao.data)}</td>
              <td className="descricao">{transacao.descricao}</td>
              <td>{conta && nomeDaConta(conta)}</td>
              <td className="valor">{formatarValor(transacao.valorCentavos)}</td>
              <td className="botoes">
                {transacao.id === idParaExcluir ? (
                  <>
                    <button
                      type="button"
                      className="perigo"
                      onClick={() => {
                        setIdParaExcluir(null)
                        aoExcluir(transacao.id)
                      }}
                    >
                      Confirmar exclusão
                    </button>
                    <button type="button" onClick={() => setIdParaExcluir(null)}>
                      Cancelar
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" onClick={() => aoEditar(transacao)}>
                      Editar
                    </button>
                    <button type="button" onClick={() => setIdParaExcluir(transacao.id)}>
                      Excluir
                    </button>
                  </>
                )}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

export default ListaTransacoes
