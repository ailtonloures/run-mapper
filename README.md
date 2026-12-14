# RunMapper PWA

Planejador de rotas de corrida **100% local-first** como Progressive Web App (PWA). Crie trajetos diretamente no mapa, acompanhe sua meta de distância em tempo real (`5K`, `10K`, `15K`, `21.1K` ou personalizada), visualize marcações automáticas de splits a cada `1 km`, salve sua biblioteca de rotas no navegador (IndexedDB) e exporte arquivos **GPX 1.1** prontos para Strava, Garmin, Coros e Apple Watch — sem backend, sem login e funcionando offline.

<p align="center">
  <img src="docs/screenshots/image1.jpeg" alt="Planejador de rotas (mobile 1)" width="280" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/image2.jpeg" alt="Planejador de rotas (mobile 2)" width="280" />
</p>

---

## Principais Funcionalidades

- **Traçado Interativo no Mapa**: Clique ou toque no mapa (MapLibre GL JS + OpenFreeMap) para adicionar waypoints, desfazer o último ponto ou limpar a rota com confirmação.
- **Snap-to-Roads com Fallback Offline Automático**: Quando `VITE_ORS_API_KEY` está configurada e há conexão, utiliza a API `foot-running` do OpenRouteService para alinhar a rota a ruas, calçadas e parques. Sem chave, offline ou com o Snap desativado, alterna silenciosamente para roteamento direto (`OFFLINE_DIRECT`).
- **HUD de Meta em Tempo Real**: Mostra distância atual vs. meta, porcentagem concluída, barra de progresso e presets rápidos (`5K`, `10K`, `15K`, `21.1K` ou meta customizada).
- **Splits Automáticos de 1 km**: Calcula e exibe marcadores (`1k`, `2k`, `3k`, ...) ao longo da rota via `@turf/turf`.
- **Persistência Local-First (Dexie.js / IndexedDB)**: Salve rotas com nome e tags (`#plano`, `#parque`, `#longão`), filtre por categoria (`Todas`, `5K`, `10K`, `Meia 21K`) e recarregue no mapa com `fitBounds`.
- **Exportação GPX 1.1 & Backup JSON**: Visualize o XML GPX 1.1 antes de baixar, acompanhe o uso de armazenamento IndexedDB e exporte/importe backups completos em `.json`.
- **PWA Instalável & Offline**: Service worker via `vite-plugin-pwa` (Workbox) com cache `StaleWhileRevalidate` para tiles do OpenFreeMap.
- **Dois Temas**: **Dark Tactical** (padrão) e **Daylight Runner**.

---

## Stack Tecnológica

- **Frontend**: React 18, TypeScript, Vite 5, Tailwind CSS 3, Lucide Icons
- **Mapas & Geoprocessamento**: MapLibre GL JS, OpenFreeMap, `@turf/turf`
- **Persistência**: Dexie.js (`IndexedDB`)
- **PWA**: `vite-plugin-pwa` + `workbox-window`
- **Testes**: Vitest, Testing Library, `jsdom`, `fake-indexeddb`

---

## Como Rodar Localmente

> **Zero-Config**: o projeto funciona imediatamente após instalar as dependências, sem necessidade de `.env` ou banco de dados externo.

```bash
# 1. Instale as dependências
npm install

# 2. Inicie o servidor de desenvolvimento
npm run dev
```

Acesse `http://localhost:5173` no navegador.

### Configuração Opcional (Snap-to-Roads via OpenRouteService)

Se desejar ativar o alinhamento automático às vias (`ORS_SNAP`), crie um arquivo `.env` a partir do exemplo:

```bash
cp .env.example .env
```

E preencha sua chave gratuita do OpenRouteService:

```env
VITE_ORS_API_KEY=sua_chave_openrouteservice
```

---

## Scripts Disponíveis

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Inicia o servidor de desenvolvimento Vite |
| `npm run typecheck` | Executa verificação de tipos TypeScript (`tsc --noEmit`) |
| `npm test` | Executa a suíte de testes unitários e de componentes com Vitest |
| `npm run build` | Gera o build de produção + Service Worker PWA em `dist/` |
| `npm run preview` | Pré-visualiza o build de produção localmente |

---

## Rodando com Docker

O projeto inclui um `Dockerfile` multi-stage (`node:22-alpine` para build + `nginx:1.27-alpine` para servir os estáticos com suporte a SPA e cache adequado para PWA).

### Build da imagem

```bash
docker build -t run-mapper-pwa .
```

*(Opcional)* Para incluir a chave da API do OpenRouteService no build:

```bash
docker build --build-arg VITE_ORS_API_KEY=sua_chave_openrouteservice -t run-mapper-pwa .
```

### Executar o container

```bash
docker run -d -p 8080:80 --name run-mapper run-mapper-pwa
```

Acesse `http://localhost:8080` no navegador.

---

## Estrutura do Projeto

```text
src/
├── components/       # UI (MapCanvas, GoalHudCard, PlannerDock, Modais e Drawer)
├── db/               # Schema Dexie.js (RunMapperDB) e backup JSON
├── services/         # geoMathService, routingService (ORS + fallback) e exportService (GPX)
├── types/            # Tipos TypeScript de rotas, splits e resultados de roteamento
├── App.tsx           # Orquestração principal da aplicação
└── main.tsx          # Entrypoint React + registro do PWA
```
