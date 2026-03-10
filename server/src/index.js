import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { pool, ensureStateRow } from './db.js';
import installationsRouter from './routes/installations.js';
import updatesRouter from './routes/updates.js';
import commandsRouter from './routes/commands.js';

dotenv.config();

const app = express();
const port = Number(process.env.PORT || 4000);
const corsOrigin = process.env.CORS_ORIGIN || '*';

app.use(cors({ origin: corsOrigin }));
app.use(express.json({ limit: '25mb' }));

// Rotas de gerenciamento remoto
app.use('/api/installations', installationsRouter);
app.use('/api/updates', updatesRouter);
app.use('/api/commands', commandsRouter);

app.get('/api/health', async (_, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, database: 'online' });
  } catch {
    res.status(500).json({ ok: false, database: 'offline' });
  }
});

app.get('/api/state', async (_, res) => {
  try {
    const result = await pool.query('SELECT version, payload, updated_at FROM app_state WHERE id = 1');
    const row = result.rows[0];
    res.json({
      ok: true,
      version: Number(row.version),
      payload: row.payload || {},
      updatedAt: row.updated_at,
    });
  } catch (error) {
    res.status(500).json({ ok: false, message: 'Falha ao buscar estado', detail: error.message });
  }
});

app.post('/api/state/sync', async (req, res) => {
  const { baseVersion, payload, deviceId } = req.body || {};

  if (typeof baseVersion !== 'number' || !payload || typeof payload !== 'object') {
    return res.status(400).json({ ok: false, message: 'Payload inválido' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const currentResult = await client.query(
      'SELECT version, payload, updated_at FROM app_state WHERE id = 1 FOR UPDATE'
    );

    const current = currentResult.rows[0];
    const currentVersion = Number(current.version);

    if (baseVersion !== currentVersion) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        ok: false,
        message: 'Conflito de versão. Atualize estado antes de reenviar.',
        version: currentVersion,
        payload: current.payload,
        updatedAt: current.updated_at,
      });
    }

    const nextVersion = currentVersion + 1;

    await client.query(
      `UPDATE app_state
       SET version = $1,
           payload = $2::jsonb,
           updated_at = NOW()
       WHERE id = 1`,
      [nextVersion, JSON.stringify(payload)]
    );

    await client.query('COMMIT');

    return res.json({
      ok: true,
      version: nextVersion,
      updatedAt: new Date().toISOString(),
      deviceId: deviceId || null,
    });
  } catch (error) {
    await client.query('ROLLBACK');
    return res.status(500).json({ ok: false, message: 'Falha ao sincronizar', detail: error.message });
  } finally {
    client.release();
  }
});

async function bootstrap() {
  await ensureStateRow();
  app.listen(port, () => {
    console.log(`API de sincronização iniciada em http://localhost:${port}`);
  });
}

bootstrap().catch((error) => {
  console.error('Falha ao iniciar API', error);
  process.exit(1);
});
