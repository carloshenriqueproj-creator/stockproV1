# Publicação Web (Frontend + API)

## Resumo
- Frontend: Vite (pasta raiz)
- API: Node/Express (pasta `server`)
- Banco: PostgreSQL

## Opção recomendada: Render
1. Faça push do projeto para um repositório Git (GitHub/GitLab).
2. No Render, escolha **Blueprint** e selecione o repositório.
3. O arquivo `render.yaml` criará:
   - `estoquepro-web` (frontend estático)
   - `estoquepro-api` (API Node)
   - `estoquepro-db` (PostgreSQL)
4. Após criar os serviços, ajuste variáveis:
   - No `estoquepro-api`, configure `CORS_ORIGIN` com a URL real do frontend.
   - No `estoquepro-web`, configure `VITE_API_BASE_URL` com a URL real da API.
5. Re-deploy de ambos os serviços.

## URLs esperadas
- Frontend: `https://...onrender.com`
- API health: `https://...onrender.com/api/health`

## Checklist rápido
- `GET /api/health` retornando `{ ok: true, database: 'online' }`
- No frontend, sincronização habilitada com `VITE_API_BASE_URL`
- CORS da API apontando para domínio do frontend

## Observação
Sem `VITE_API_BASE_URL`, o sistema funciona em modo local/offline (sem sincronização remota).
