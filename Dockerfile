# syntax=docker/dockerfile:1

# front: Vite. Importa tipos e o gerador de tabela de src/core, por isso a copia
FROM node:24-alpine AS web
WORKDIR /app
COPY web/package.json web/package-lock.json web/
RUN npm ci --prefix web
COPY web web
COPY src/core src/core
RUN npm --prefix web run build

# skills do ECC e tokenizer do Qwen2.5, ambos em revisao fixa (veja os scripts em scripts/)
FROM node:24-alpine AS skills
RUN apk add --no-cache git
WORKDIR /app
COPY scripts/fetch-skills.ts scripts/fetch-tokenizer.ts scripts/
RUN node scripts/fetch-skills.ts && node scripts/fetch-tokenizer.ts

FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# o Node 24 roda TypeScript direto, entao nao ha etapa de build do servidor
FROM node:24-alpine
ENV NODE_ENV=production \
    PORT=3000 \
    ALLOW_LIVE=false
WORKDIR /app
COPY --from=deps /app/node_modules node_modules
COPY package.json ./
COPY src src
COPY profiles profiles
COPY data data
COPY --from=skills /app/vendor/ecc/skills vendor/ecc/skills
COPY --from=skills /app/vendor/ecc/manifests vendor/ecc/manifests
COPY --from=skills /app/vendor/tokenizer vendor/tokenizer
COPY --from=web /app/web/dist web/dist
RUN mkdir -p workspace runs && chown -R node:node workspace runs
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s \
  CMD node -e "fetch('http://localhost:3000/health').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/server/main.ts"]
