import { useEffect, useState } from 'react'
import { hoje } from '../../../compartilhado/hoje'
import type { EstadoBackup } from '../../../compartilhado/tipos'
import { formatarData } from '../formatar'

function descreverUltimo(estado: EstadoBackup): string {
  if (estado.ultimo === null) return 'Ainda não há backup.'
  const { data, hora } = estado.ultimo
  const dia = data === hoje() ? 'hoje' : `em ${formatarData(data)}`
  return `Último backup: ${dia} às ${hora}.`
}

function JanelaBackup(): React.JSX.Element {
  const [estado, setEstado] = useState<EstadoBackup | null>(null)
  const [fazendo, setFazendo] = useState(false)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')

  useEffect(() => {
    let ignorar = false
    window.api
      .estadoDoBackup()
      .then((novo) => {
        if (!ignorar) setEstado(novo)
      })
      .catch(() => {
        if (!ignorar) setErro('Não foi possível ver os backups.')
      })
    return () => {
      ignorar = true
    }
  }, [])

  async function fazerAgora(): Promise<void> {
    setFazendo(true)
    setErro('')
    setAviso('')
    try {
      const resposta = await window.api.fazerBackupAgora()
      if (resposta.ok) {
        setEstado(resposta.estado)
        setAviso('Backup feito.')
      } else {
        setErro(resposta.erro)
        setEstado(await window.api.estadoDoBackup())
      }
    } catch {
      setErro('Não foi possível fazer o backup.')
    } finally {
      setFazendo(false)
    }
  }

  async function abrirPasta(): Promise<void> {
    setErro('')
    try {
      const resultado = await window.api.abrirPastaDeBackups()
      if (!resultado.ok) setErro(resultado.erro)
    } catch {
      setErro('Não foi possível abrir a pasta dos backups.')
    }
  }

  return (
    <div className="janela-backup">
      <strong>Backup</strong>

      {estado && (
        <>
          <p className={estado.atrasado ? 'aviso' : ''}>{descreverUltimo(estado)}</p>
          {estado.falhou && <p className="aviso">A última tentativa de backup falhou.</p>}
          <p className="suave">
            O app faz um backup por dia e guarda os 30 mais recentes. Guardados agora:{' '}
            {estado.quantidade}.
          </p>
        </>
      )}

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
        <button type="button" className="principal" disabled={fazendo} onClick={fazerAgora}>
          Fazer backup agora
        </button>
        <button type="button" onClick={abrirPasta}>
          Abrir pasta dos backups
        </button>
      </div>

      {estado && (
        <details>
          <summary>Como restaurar um backup</summary>
          <ol>
            <li>Feche o app.</li>
            <li>Na pasta dos backups, escolha o arquivo do dia que você quer.</li>
            <li>
              Por garantia, guarde uma cópia do banco atual: <code>{estado.arquivoDoBanco}</code>
            </li>
            <li>
              Copie o backup escolhido para o lugar desse arquivo, com o nome{' '}
              <code>save-my-money.db</code>, substituindo o atual.
            </li>
            <li>Abra o app de novo.</li>
          </ol>
          <p className="suave">
            Pasta dos backups: <code>{estado.pasta}</code>
          </p>
        </details>
      )}
    </div>
  )
}

export default JanelaBackup
