// Tipos usados pelo main, pelo preload e pela tela.

export interface Conta {
  id: number
  nome: string
  tipo: 'corrente' | 'cartao'
}

export interface Categoria {
  id: number
  nome: string
}

export interface Transacao {
  id: number
  contaId: number
  /** null é "sem categoria". */
  categoriaId: number | null
  /** Formato AAAA-MM-DD. */
  data: string
  descricao: string
  /** Inteiro em centavos: saída é negativa e entrada é positiva. */
  valorCentavos: number
  /** Veio do extrato. Se não, foi anotada à mão. */
  importada: boolean
  /** Só muda o dinheiro de lugar: não é gasto nem renda. */
  transferencia: boolean
}

/** O gasto como foi digitado. O main confere e converte o valor. */
export interface GastoDigitado {
  valor: string
  descricao: string
  contaId: number
  categoriaId: number | null
  /** Formato AAAA-MM-DD. */
  data: string
}

export interface GastoPorCategoria {
  categoriaId: number | null
  nome: string
  /** Em centavos e negativo, como toda saída. */
  totalCentavos: number
  /** Parte do total do mês, de 0 a 100, arredondada. */
  percentual: number
}

export interface Resumo {
  /** Em centavos e negativo, como toda saída. */
  totalCentavos: number
  categorias: GastoPorCategoria[]
}

export interface DadosDoMes {
  /** Formato AAAA-MM. */
  mes: string
  transacoes: Transacao[]
  resumo: Resumo
}

/** O que pode mudar em um lançamento importado. */
export interface Classificacao {
  categoriaId: number | null
  transferencia: boolean
}

export interface ItemDaPrevia {
  identificador: string
  /** Formato AAAA-MM-DD. */
  data: string
  descricao: string
  valorCentavos: number
  situacao: 'novo' | 'importado'
  /** Há uma anotação à mão de mesmo valor em data próxima. É só um aviso. */
  pareceAnotacao: boolean
  /** Sugestão, que pode ser mudada na prévia. */
  transferencia: boolean
  /** Categoria que as regras escolheram. Só gastos recebem; vale se não for transferência. */
  categoriaId: number | null
}

export interface PreviaImportacao {
  nomeArquivo: string
  /** null quando o app não reconheceu o banco e a conta ainda não foi escolhida. */
  contaId: number | null
  contaTravada: boolean
  /** Datas do primeiro e do último lançamento, ou null se o extrato estiver vazio. */
  inicio: string | null
  fim: string | null
  /** Somas do arquivo inteiro, para comparar com o app do banco. */
  entradasCentavos: number
  saidasCentavos: number
  /** Só nas faturas de cartão, que já tiveram as somas conferidas com o total. */
  fatura: { vencimento: string; totalCentavos: number } | null
  itens: ItemDaPrevia[]
}

/** previa é null quando a janela de arquivos foi fechada sem escolher nada. */
export type EscolhaDeArquivo =
  { ok: true; previa: PreviaImportacao | null } | { ok: false; erro: string }

export type RespostaImportacao =
  { ok: true; novos: number; jaImportados: number } | { ok: false; erro: string }

export type Resultado = { ok: true } | { ok: false; erro: string }

/** Funções que a tela pode chamar em window.api. */
export interface RegraCategoria {
  id: number
  /** Minúsculo e sem acento, como sai de normalizarTexto. */
  termo: string
  categoriaId: number
}

/** O que a tela envia para criar uma regra. O termo é normalizado no main. */
export interface NovaRegra {
  termo: string
  categoriaId: number
}

/** preenchidos: quantos gastos sem categoria a regra nova classificou. */
export type RespostaRegra = { ok: true; preenchidos: number } | { ok: false; erro: string }

export interface EstadoBackup {
  /** O backup mais recente: data em AAAA-MM-DD e hora em HH:MM. null se ainda não houver. */
  ultimo: { data: string; hora: string } | null
  quantidade: number
  /** A última tentativa falhou, ou não há backup há mais de 2 dias. */
  atrasado: boolean
  falhou: boolean
  /** Caminhos para o passo a passo de restauração. */
  pasta: string
  arquivoDoBanco: string
}

export type RespostaBackup = { ok: true; estado: EstadoBackup } | { ok: false; erro: string }

/** Reserva guarda dinheiro (caixinha, porquinho, cofrinho); investimento rende (CDB, Tesouro). */
export type TipoReserva = 'reserva' | 'investimento'

export interface Reserva {
  id: number
  nome: string
  tipo: TipoReserva
  /** Em centavos, nunca negativo. */
  valorCentavos: number
}

/** Um banco do painel. Os valores são digitados por você; as somas vêm do main. */
export interface Banco {
  id: number
  nome: string
  /** Como o banco chama as reservas: "Caixinhas", "Porquinhos", "Cofrinhos". */
  nomeDasReservas: string
  /** Saldo em conta, em centavos. Pode ser negativo, no cheque especial. */
  saldoCentavos: number
  /** Formato AAAA-MM-DD. null enquanto o banco nunca foi atualizado. */
  atualizadoEm: string | null
  reservas: Reserva[]
  reservasCentavos: number
  investidoCentavos: number
  /** Saldo + reservas + investimentos. */
  totalCentavos: number
}

export interface PainelBancos {
  bancos: Banco[]
  /** Somas de todos os bancos. */
  saldoCentavos: number
  reservasCentavos: number
  investidoCentavos: number
  /** Tudo junto: saldo + reservas + investimentos. */
  patrimonioCentavos: number
}

/** O banco como foi digitado na tela. Os valores são texto, como "1.234,56". O main converte. */
export interface BancoDigitado {
  nome: string
  nomeDasReservas: string
  saldo: string
  reservas: { nome: string; tipo: TipoReserva; valor: string }[]
}

export interface Api {
  listarContas: () => Promise<Conta[]>
  listarCategorias: () => Promise<Categoria[]>
  /** Recebe o mês em AAAA-MM. */
  carregarMes: (mes: string) => Promise<DadosDoMes>
  criarGasto: (gasto: GastoDigitado) => Promise<Resultado>
  editarGasto: (id: number, gasto: GastoDigitado) => Promise<Resultado>
  excluirGasto: (id: number) => Promise<Resultado>
  classificarImportada: (id: number, classificacao: Classificacao) => Promise<Resultado>
  escolherExtrato: () => Promise<EscolhaDeArquivo>
  escolherContaDoExtrato: (contaId: number) => Promise<EscolhaDeArquivo>
  /** Recebe os identificadores dos lançamentos que são transferência. */
  salvarExtrato: (transferencias: string[]) => Promise<RespostaImportacao>
  cancelarExtrato: () => Promise<void>
  listarRegras: () => Promise<RegraCategoria[]>
  criarRegra: (regra: NovaRegra) => Promise<RespostaRegra>
  excluirRegra: (id: number) => Promise<Resultado>
  estadoDoBackup: () => Promise<EstadoBackup>
  fazerBackupAgora: () => Promise<RespostaBackup>
  abrirPastaDeBackups: () => Promise<Resultado>
  listarBancos: () => Promise<PainelBancos>
  /** Com id null, cria um banco novo. */
  salvarBanco: (id: number | null, banco: BancoDigitado) => Promise<Resultado>
  excluirBanco: (id: number) => Promise<Resultado>
}
