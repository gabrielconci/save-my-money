import { useEffect, useState } from 'react'
import { hoje } from '../../compartilhado/hoje'
import type { Categoria, Conta, DadosDoMes, Transacao } from '../../compartilhado/tipos'
import FormularioGasto from './components/FormularioGasto'
import ListaTransacoes from './components/ListaTransacoes'
import ResumoMes from './components/ResumoMes'
import SeletorMes from './components/SeletorMes'

function App(): React.JSX.Element {
  const [contas, setContas] = useState<Conta[]>([])
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [mes, setMes] = useState(() => hoje().slice(0, 7))
  const [dados, setDados] = useState<DadosDoMes | null>(null)
  // Aumentar este número faz o efeito abaixo buscar o mês de novo.
  const [atualizacao, setAtualizacao] = useState(0)
  const [emEdicao, setEmEdicao] = useState<Transacao | null>(null)
  const [erro, setErro] = useState('')

  useEffect(() => {
    Promise.all([window.api.listarContas(), window.api.listarCategorias()])
      .then(([contas, categorias]) => {
        setContas(contas)
        setCategorias(categorias)
      })
      .catch(() => setErro('Não foi possível carregar as contas e categorias.'))
  }, [])

  useEffect(() => {
    // Se o mês mudar antes de a resposta chegar, a resposta antiga é ignorada.
    let ignorar = false
    window.api
      .carregarMes(mes)
      .then((novos) => {
        if (!ignorar) setDados(novos)
      })
      .catch(() => {
        if (!ignorar) setErro('Não foi possível carregar os gastos.')
      })
    return () => {
      ignorar = true
    }
  }, [mes, atualizacao])

  function recarregar(): void {
    setAtualizacao((numero) => numero + 1)
  }

  function aoSalvar(data: string): void {
    setErro('')
    setEmEdicao(null)
    // Vai para o mês do gasto, para ele não parecer ter sumido.
    setMes(data.slice(0, 7))
    recarregar()
  }

  async function excluir(id: number): Promise<void> {
    try {
      const resultado = await window.api.excluirGasto(id)
      setErro(resultado.ok ? '' : resultado.erro)
      if (emEdicao?.id === id) setEmEdicao(null)
    } catch {
      setErro('Não foi possível excluir o gasto.')
    }
    recarregar()
  }

  return (
    <main>
      <h1>save-my-money</h1>

      {/* A key muda ao trocar de gasto, e o React recria o formulário já com os dados dele. */}
      <FormularioGasto
        key={emEdicao?.id ?? 'novo'}
        contas={contas}
        categorias={categorias}
        emEdicao={emEdicao}
        aoSalvar={aoSalvar}
        aoCancelar={() => setEmEdicao(null)}
      />

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      <SeletorMes mes={mes} aoMudar={setMes} />

      {dados?.mes === mes && (
        <>
          {dados.resumo.categorias.length > 0 && <ResumoMes resumo={dados.resumo} />}
          <ListaTransacoes
            contas={contas}
            categorias={categorias}
            transacoes={dados.transacoes}
            idEmEdicao={emEdicao?.id ?? null}
            aoEditar={setEmEdicao}
            aoExcluir={excluir}
          />
        </>
      )}
    </main>
  )
}

export default App
