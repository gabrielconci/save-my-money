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

## Backup

O app faz sozinho uma cópia do banco de dados por dia e outra antes de cada atualização do banco. Ele guarda as 30 cópias mais recentes em:

```
~/.config/save-my-money/backups/
```

Em desenvolvimento (`npm run dev`), os dados e as cópias ficam em `~/.config/save-my-money-dev/`, separados dos reais.

As cópias ficam no mesmo disco. Para se proteger de um defeito no disco, copie a pasta de backups para um pendrive de vez em quando.

### Restaurar um backup

1. Feche o app.
2. Em `~/.config/save-my-money/backups/`, escolha o arquivo do dia que você quer. O nome traz a data e a hora: `save-my-money-2026-12-17-081203.db`.
3. Por garantia, guarde uma cópia do banco atual, `~/.config/save-my-money/save-my-money.db`.
4. Copie o backup escolhido para `~/.config/save-my-money/save-my-money.db`, substituindo o atual.
5. Abra o app de novo.
