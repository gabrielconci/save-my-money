# save-my-money

App de desktop para controle financeiro pessoal. Um único usuário, só no Linux (Pop!_OS), com os dados guardados no próprio computador. Não há servidor, login nem versão web.

A pergunta que o app responde primeiro é **"para onde meu dinheiro foi?"**, e depois **"quanto ainda posso gastar este mês?"**.

O plano completo, com as etapas e os motivos das decisões, está em `docs/PLANO.md`. Leia antes de começar uma funcionalidade nova e marque os passos concluídos.

## Como trabalhar comigo

- Responda em português do Brasil.
- Já programo em TypeScript e React, mas estou começando. Explique o porquê das decisões, sem pressa e sem jargão solto.
- Faça um passo pequeno por vez. Antes de codar, diga em poucas linhas o que vai mudar e em quais arquivos.
- Não adiante etapas do plano nem instale dependências sem me perguntar.
- No fim de cada passo, diga como testar no app e sugira um commit em inglês. Só faça o commit se eu pedir.

## Comandos

- `npm run dev`: abre o app em desenvolvimento
- `npm run typecheck`: confere os tipos
- `npm run lint`: confere o código
- `npm run test`: roda os testes uma vez (`npm run test:watch` roda de novo a cada mudança)
- `npm run format`: formata com o Prettier
- `npm run build && npx electron-builder --linux deb`: gera o instalador `.deb` em `dist/`

Rode `typecheck` e `lint` antes de dizer que algo está pronto. Mudanças em `src/main` e `src/preload` exigem reiniciar o `npm run dev`.

## Arquitetura

Electron com electron-vite, React e TypeScript.

- `src/main`: lado Node. Banco, importação, cálculos e Telegram ficam aqui.
- `src/preload`: ponte entre os dois lados. Expõe funções específicas em `window.api`, com os tipos em `index.d.ts`.
- `src/renderer/src`: telas em React. Só exibe dados e envia ações; não calcula dinheiro nem acessa arquivos.

Regras:

- A tela nunca recebe acesso genérico ao Node, ao `ipcRenderer` ou a SQL. Cada ação tem sua própria função em `window.api`.
- O `main` valida tudo o que chega da tela, de arquivos e do Telegram.
- Cálculos e leitores de extrato são funções puras, separadas do banco e do Electron, e têm testes.
- Banco: SQLite pelo `node:sqlite`, que já vem no Electron. Mudanças de estrutura são feitas por migrações numeradas.
- O banco fica em `app.getPath('userData')`. Em desenvolvimento, use uma pasta separada para nunca mexer nos dados reais.

## Regras de dinheiro

Estas regras não podem ser quebradas:

1. Valores são inteiros em centavos (`R$ 10,50` é `1050`). Nunca use número decimal para dinheiro. Saída é negativa e entrada é positiva.
2. Datas de transação são guardadas como texto `AAAA-MM-DD`, sem horário, para o fuso não mudar o dia e a ordenação funcionar. Na tela, aparecem sempre como `DD/MM/AAAA`.
3. Compra no crédito conta como gasto na data da compra, não no pagamento da fatura.
4. Pagar a fatura é transferência para o cartão, não é gasto.
5. Transferência entre contas próprias não é gasto nem renda.
6. Em compra parcelada, cada parcela conta no seu mês. As futuras aparecem como valor já comprometido.
7. Importar o mesmo arquivo duas vezes não pode duplicar nada.
8. Ao importar uma fatura, a soma dos lançamentos precisa bater com o total. Se não bater, avise e não salve.
9. Toda importação mostra uma prévia para eu conferir antes de salvar.

## Privacidade

- Nunca abra meus extratos, faturas ou banco de dados reais sem eu pedir. Para testes, crie arquivos fictícios em `tests/fixtures`.
- Nunca coloque no código, nos testes ou no Git: dados reais, senhas, números de conta ou o token do Telegram.
- Nenhum dado financeiro sai do computador. A única exceção é a conversa com o meu bot do Telegram.
- Não registre valores nem descrições de transações em logs.

## Código

- Prettier: aspas simples, sem ponto e vírgula, 100 colunas.
- Nomes do domínio em português e sem acento: `transacao`, `fatura`, `categoria`.
- Evite `any`. Declare o tipo de retorno das funções.
- Prefira a solução simples. É um app para uma pessoa só.
