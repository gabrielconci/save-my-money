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

export type Resultado = { ok: true } | { ok: false; erro: string }

/** Funções que a tela pode chamar em window.api. */
export interface Api {
  listarContas: () => Promise<Conta[]>
  listarCategorias: () => Promise<Categoria[]>
  /** Recebe o mês em AAAA-MM. */
  carregarMes: (mes: string) => Promise<DadosDoMes>
  criarGasto: (gasto: GastoDigitado) => Promise<Resultado>
  editarGasto: (id: number, gasto: GastoDigitado) => Promise<Resultado>
  excluirGasto: (id: number) => Promise<Resultado>
}
