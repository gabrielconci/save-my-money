# save-my-money

App de desktop para controle financeiro pessoal, só para Linux. Os dados ficam no próprio computador.

O plano está em [docs/PLANO.md](docs/PLANO.md).

## Comandos

```bash
npm install          # instala as dependências
npm run dev          # abre o app em desenvolvimento
npm run typecheck    # confere os tipos
npm run lint         # confere o código
npm run test         # roda os testes
```

Para gerar o instalador `.deb` em `dist/`:

```bash
npm run build && npx electron-builder --linux deb
```
