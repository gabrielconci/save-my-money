import { useState } from 'react'
import type { Categoria, Classificacao, Conta, Transacao } from '../../../compartilhado/tipos'
import { formatarData, formatarValor, nomeDaConta } from '../formatar'
import SeletorClassificacao from './SeletorClassificacao'

interface Props {
  contas: Conta[]
  categorias: Categoria[]
  transacoes: Transacao[]
  idEmEdicao: number | null
  aoEditar: (transacao: Transacao) => void
  aoExcluir: (id: number) => void
  aoClassificar: (id: number, classificacao: Classificacao) => void
}

function ListaTransacoes({
  contas,
  categorias,
  transacoes,
  idEmEdicao,
  aoEditar,
  aoExcluir,
  aoClassificar
}: Props): React.JSX.Element {
  const [idParaExcluir, setIdParaExcluir] = useState<number | null>(null)

  if (transacoes.length === 0) return <p className="vazio">Nenhum lançamento neste mês.</p>

  return (
    <table>
      <thead>
        <tr>
          <th>Data</th>
          <th>Descrição</th>
          <th>Categoria</th>
          <th>Conta</th>
          <th className="valor">Valor</th>
          <th className="botoes">Ações</th>
        </tr>
      </thead>
      <tbody>
        {transacoes.map((transacao) => {
          const conta = contas.find(({ id }) => id === transacao.contaId)
          const categoria = categorias.find(({ id }) => id === transacao.categoriaId)
          return (
            <tr key={transacao.id} className={transacao.id === idEmEdicao ? 'em-edicao' : ''}>
              <td>{formatarData(transacao.data)}</td>
              <td className="descricao">{transacao.descricao}</td>
              <td className={categoria ? '' : 'vazio'}>
                {transacao.importada ? (
                  <SeletorClassificacao
                    transacao={transacao}
                    categorias={categorias}
                    aoMudar={(classificacao) => aoClassificar(transacao.id, classificacao)}
                  />
                ) : (
                  (categoria?.nome ?? 'Sem categoria')
                )}
              </td>
              <td>{conta && nomeDaConta(conta)}</td>
              <td className={transacao.valorCentavos > 0 ? 'valor entrada' : 'valor'}>
                {formatarValor(transacao.valorCentavos)}
              </td>
              <td className="botoes">
                {transacao.importada ? (
                  <span className="suave">Do extrato</span>
                ) : transacao.id === idParaExcluir ? (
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
