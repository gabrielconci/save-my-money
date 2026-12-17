# Plano do app

## Objetivo

Resolver três dificuldades, nesta ordem:

1. Não saber para onde o dinheiro vai.
2. Gastar por impulso.
3. Não conseguir guardar.

## Contexto

- Renda fixa, com bônus ocasionais e PLR uma vez por ano.
- Quase tudo é pago no crédito. Também há gastos por Pix e débito.
- O computador fica ligado quase sempre.

| Origem                    | Como entra           | Frequência |
| ------------------------- | -------------------- | ---------- |
| Gastos na hora            | Telegram ou à mão    | Diária     |
| Contas do Nubank e Inter  | Extrato OFX          | Semanal    |
| Conta do Mercado Pago     | Extrato CSV (só Pix) | Semanal    |
| Cartões do Nubank e Inter | Fatura em PDF        | Mensal     |

O extrato e a fatura são a fonte confiável. O que vem do Telegram ou é digitado fica provisório até ser encontrado neles.

## Etapas

Use cada etapa no dia a dia antes de começar a próxima. A exceção é a etapa 2, que vem logo depois da 1: é ela que mostra os gastos no crédito antes de a fatura fechar.

### Etapa 1: para onde foi

- [x] 1.1 Base: Git, `.gitignore` para dados pessoais, limpeza do modelo e Vitest
- [x] 1.2 Banco SQLite com migrações, contas e transações
- [x] 1.3 Cadastrar um gasto à mão e ver a lista
- [x] 1.4 Categorias e resumo do mês por categoria
- [x] 1.5 Importar OFX do Nubank e do Inter
  - [x] 1.5a Leitor do arquivo OFX
  - [x] 1.5b Salvar lançamentos importados sem duplicar e marcar transferências
  - [x] 1.5c Tela: escolher o arquivo, conferir a prévia e salvar
- [ ] 1.6 Importar CSV do Mercado Pago (adiado: ainda não uso o Mercado Pago)
- [ ] 1.7 Importar fatura em PDF: primeiro o Nubank, depois o Inter
  - [x] 1.7a Leitor da fatura do Nubank, com conferência das somas
  - [x] 1.7b Importar a fatura do Nubank: prévia e salvar sem duplicar
  - [ ] 1.7c Fatura do Inter (adiado: falta o formato da fatura do Inter)
- [x] 1.8 Regras de categoria automática ("ifood" vira Alimentação)
  - [x] 1.8a Regras iniciais, sugestão na prévia e preenchimento do que já foi importado
  - [x] 1.8b Tela para ver, criar e apagar regras
- [x] 1.9 Filtros na lista do mês
  - [x] 1.9a Clicar numa categoria do resumo mostra só os gastos dela; clicar de novo volta a todas
  - [x] 1.9b Cabeçalho Data: mini calendário para escolher um dia do mês
  - [x] 1.9c Cabeçalho Conta: marcar quais contas aparecem
  - [x] 1.9d Cabeçalho Valor: ordenar do maior para o menor e o contrário
- [ ] 1.10 Capivara simples na tela inicial
- [x] 1.11 Backup automático do banco
- [x] 1.12 Painel de bancos: saldo, reservas e investimentos digitados à mão
  - [x] 1.12a Dados: bancos, reservas, totais e validação
  - [x] 1.12b Tela: cartões que passam para o lado, edição e novo banco

**Pronta quando:** as três últimas faturas e extratos estiverem importados e o app mostrar para onde foi o dinheiro de cada mês.

### Etapa 2: celular

- [ ] Bot do Telegram que entende mensagens como "35 ifood nubank credito"
- [ ] Juntar a anotação com o lançamento do extrato, sem duplicar
- [ ] App em segundo plano, abrindo junto com o sistema

Cuidados:

- O bot aceita mensagens só da minha conta e ignora as outras.
- O token é digitado no app e guardado com o `safeStorage` do Electron.
- O Telegram guarda mensagens não lidas por no máximo 24 horas.
- Se uma anotação puder corresponder a mais de um lançamento, o app pergunta.

### Etapa 3: impulso

- [ ] Contas fixas e limites por categoria
- [ ] "Livre para gastar" no mês e por dia
- [ ] Lista de desejos: "quero tênis 250" espera 48 horas e o app pergunta de novo

Livre para gastar = renda do mês − contas fixas − valor a guardar − parcelas do mês − outros gastos do mês.

Cada gasto entra em um só desses grupos. Bônus e PLR ficam fora da renda mensal até eu decidir como dividir.

### Etapa 4: guardar

- [ ] Metas
- [ ] Divisão de bônus e PLR
- [ ] Previsão dos próximos meses
- [ ] Evolução da capivara

## Telas

- **Início:** capivara, resumo do mês e avisos
- **Transações:** lista, busca e correção de categoria
- **Cartões:** faturas, parcelas e comparação com o saldo em conta
- **Importar:** escolher o arquivo, conferir a prévia e salvar
- **Bancos:** painel ao lado, com o saldo, as reservas e os investimentos de cada banco
- **Orçamento, Desejos e Metas:** nas etapas 3 e 4

## Capivara

Nome provisório: Capi. Ela aparece no app e responde no Telegram.

- Reage a hábitos (anotar, revisar a semana, esperar antes de comprar), nunca ao saldo.
- Não morre, não dá bronca e não usa culpa.
- Dá pontos por dia com anotações, não por quantidade de gastos.
- Manda poucos avisos, só quando dá para fazer algo a respeito.

## Fora do plano por enquanto

Conexão direta com bancos e corretoras (saldos e investimentos são digitados à mão), IA, vários usuários e versão para outros sistemas.
