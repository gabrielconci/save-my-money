import { useCallback, useEffect, useState } from 'react'
import type { Conta, Transacao } from '../../compartilhado/tipos'
import FormularioGasto from './components/FormularioGasto'
import ListaTransacoes from './components/ListaTransacoes'

function App(): React.JSX.Element {
  const [contas, setContas] = useState<Conta[]>([])
  const [transacoes, setTransacoes] = useState<Transacao[] | null>(null)
  const [emEdicao, setEmEdicao] = useState<Transacao | null>(null)
  const [erro, setErro] = useState('')

  const recarregar = useCallback(
    (): Promise<void> =>
      window.api
        .listarTransacoes()
        .then(setTransacoes)
        .catch(() => setErro('Não foi possível carregar os gastos.')),
    []
  )

  useEffect(() => {
    window.api
      .listarContas()
      .then(setContas)
      .catch(() => setErro('Não foi possível carregar as contas.'))
    recarregar()
  }, [recarregar])

  async function excluir(id: number): Promise<void> {
    try {
      const resultado = await window.api.excluirGasto(id)
      setErro(resultado.ok ? '' : resultado.erro)
      if (emEdicao?.id === id) setEmEdicao(null)
    } catch {
      setErro('Não foi possível excluir o gasto.')
    }
    await recarregar()
  }

  return (
    <main>
      <h1>save-my-money</h1>

      {/* A key muda ao trocar de gasto, e o React recria o formulário já com os dados dele. */}
      <FormularioGasto
        key={emEdicao?.id ?? 'novo'}
        contas={contas}
        emEdicao={emEdicao}
        aoSalvar={() => {
          setEmEdicao(null)
          recarregar()
        }}
        aoCancelar={() => setEmEdicao(null)}
      />

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      {transacoes && (
        <ListaTransacoes
          contas={contas}
          transacoes={transacoes}
          idEmEdicao={emEdicao?.id ?? null}
          aoEditar={setEmEdicao}
          aoExcluir={excluir}
        />
      )}
    </main>
  )
}

export default App
