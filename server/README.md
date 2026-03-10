# Estoque Pro - API de Sincronização

## 1) Configuração
1. Copie `.env.example` para `.env`.
2. Ajuste `DATABASE_URL` para seu PostgreSQL.
3. Rode o script SQL `sql/001_init.sql` no banco.

## 2) Instalação e execução
```bash
npm install
npm run dev
```

Servidor sobe em `http://localhost:4000`.

## 3) Endpoints
- `GET /api/health`
- `GET /api/state`
- `POST /api/state/sync`

### Payload do sync
```json
{
  "baseVersion": 1,
  "payload": { "produtos": [], "equipamentos": [] },
  "deviceId": "desktop-abc123"
}
```

## 4) Integração frontend
No frontend, configure:
```env
VITE_API_BASE_URL=http://localhost:4000
```

Se a API não estiver configurada/disponível, o app segue em modo local offline.
