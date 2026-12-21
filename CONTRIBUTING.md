# Contribuindo

Obrigado pelo interesse. O projeto é pequeno de propósito, então mudanças simples e focadas são as mais fáceis de revisar.

## Preparar o ambiente

Requer Node 24 ou superior.

```
npm ci
npm run web:install
cp .env.example .env
npm run check
```

`npm run check` roda tipos, lint, formato, testes e o build do front. O CI roda o mesmo comando, então ele precisa passar antes do PR.

## Padrão de código

- TypeScript estrito. Sem `any`.
- Sem ponto e vírgula. Funções como arrow functions.
- Formatação pelo Prettier (`npm run format`).
- Reaproveite o que já existe antes de criar um módulo novo. Sem abstração que nenhum caso atual use.
- Toda mudança de comportamento vem com teste em `test/` (ou em `web/test/`, para o front).

## Commits e PR

- Título em inglês, no formato `tipo(escopo): assunto`, no imperativo e em minúsculas. Tipos usados: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`. Exemplo: `feat(core): add tools and permission policy`.
- Corpo do commit em português, curto, dizendo o que mudou e por quê.
- Uma ideia por commit e um PR por commit. O PR segue o formulário em `.github/pull_request_template.md`.
- O PR só é mesclado com o CI verde.
- Nunca commite `.env`, chaves ou `node_modules`.

## Ideias bem-vindas

- Novos casos de teste para o loop (erro de ferramenta, permissão negada, limite de iterações).
- Tarefas adicionais em `bench/` para a medição de contexto.
- Suporte a outros endpoints compatíveis com a API de chat da OpenAI.

## Segurança

Vulnerabilidades não vão em issue pública. Veja `SECURITY.md`.
