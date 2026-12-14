import type { DatabaseSync } from 'node:sqlite'
import { emTransacao } from './emTransacao'

// A posição na lista é o número da migração: a primeira é a 1.
// Nunca altere uma migração que já rodou. Para mudar a estrutura, acrescente outra no fim.
export const migracoes: readonly string[] = [
  `
  CREATE TABLE contas (
    id INTEGER PRIMARY KEY,
    nome TEXT NOT NULL CHECK (trim(nome) <> ''),
    tipo TEXT NOT NULL CHECK (tipo IN ('corrente', 'cartao')),
    UNIQUE (nome, tipo)
  ) STRICT;

  CREATE TABLE transacoes (
    id INTEGER PRIMARY KEY,
    conta_id INTEGER NOT NULL REFERENCES contas (id),
    -- date() corrige datas inexistentes; se o resultado mudou, a data era inválida.
    data TEXT NOT NULL CHECK (data IS date(data)),
    descricao TEXT NOT NULL CHECK (trim(descricao) <> ''),
    -- Centavos: saída é negativa e entrada é positiva.
    valor_centavos INTEGER NOT NULL CHECK (valor_centavos <> 0)
  ) STRICT;

  CREATE INDEX transacoes_por_data ON transacoes (data);

  INSERT INTO contas (nome, tipo) VALUES
    ('Nubank', 'corrente'),
    ('Inter', 'corrente'),
    ('Mercado Pago', 'corrente'),
    ('Nubank', 'cartao'),
    ('Inter', 'cartao');
  `,
  `
  CREATE TABLE categorias (
    id INTEGER PRIMARY KEY,
    nome TEXT NOT NULL UNIQUE CHECK (trim(nome) <> '')
  ) STRICT;

  -- NULL significa "sem categoria", como ficam os gastos que já existiam.
  ALTER TABLE transacoes ADD COLUMN categoria_id INTEGER REFERENCES categorias (id);

  INSERT INTO categorias (nome) VALUES
    ('Alimentação'),
    ('Mercado'),
    ('Moradia'),
    ('Transporte'),
    ('Saúde'),
    ('Assinaturas'),
    ('Compras'),
    ('Lazer'),
    ('Educação'),
    ('Outros');
  `,
  `
  -- O código do banco para o lançamento. NULL significa "anotado à mão".
  ALTER TABLE transacoes ADD COLUMN identificador TEXT CHECK (trim(identificador) <> '');

  ALTER TABLE transacoes ADD COLUMN transferencia INTEGER NOT NULL DEFAULT 0
    CHECK (transferencia IN (0, 1));

  -- Impede importar o mesmo lançamento duas vezes. O SQLite aceita vários NULL.
  CREATE UNIQUE INDEX transacoes_importadas ON transacoes (conta_id, identificador);
  `
]

export function lerVersao(banco: DatabaseSync): number {
  return Number(banco.prepare('PRAGMA user_version').get()?.user_version)
}

export function migrar(banco: DatabaseSync, lista: readonly string[] = migracoes): void {
  const versaoAtual = lerVersao(banco)

  if (versaoAtual > lista.length) {
    throw new Error('O banco foi criado por uma versão mais nova do app.')
  }

  for (let versao = versaoAtual + 1; versao <= lista.length; versao++) {
    // A estrutura e o número da versão mudam juntos, ou nada muda.
    emTransacao(banco, () => {
      banco.exec(lista[versao - 1])
      banco.exec(`PRAGMA user_version = ${versao}`)
    })
  }
}
