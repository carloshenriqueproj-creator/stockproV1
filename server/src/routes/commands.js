import express from 'express';
import { pool } from '../db.js';

const router = express.Router();

// Criar comando remoto
router.post('/', async (req, res) => {
  const {
    installationId,
    commandType,
    commandPayload
  } = req.body;

  if (!installationId || !commandType) {
    return res.status(400).json({ 
      ok: false, 
      message: 'installationId e commandType são obrigatórios' 
    });
  }

  try {
    const result = await pool.query(
      `INSERT INTO remote_commands (
        installation_id, command_type, command_payload
      ) VALUES ($1, $2, $3::jsonb)
      RETURNING *`,
      [installationId, commandType, JSON.stringify(commandPayload || {})]
    );

    // Registrar log
    await pool.query(
      `SELECT log_activity($1, $2, $3, $4, $5)`,
      [
        installationId,
        'REMOTE_COMMAND_CREATED',
        `Comando remoto criado: ${commandType}`,
        req.body.adminUser || 'Sistema',
        req.ip
      ]
    );

    res.json({
      ok: true,
      command: result.rows[0]
    });
  } catch (error) {
    console.error('Erro ao criar comando:', error);
    res.status(500).json({ ok: false, message: 'Erro ao criar comando' });
  }
});

// Buscar comandos pendentes para uma instalação
router.get('/pending/:installationId', async (req, res) => {
  const { installationId } = req.params;

  try {
    const result = await pool.query(
      `SELECT * FROM remote_commands 
       WHERE installation_id = $1 
       AND status = 'pending'
       ORDER BY created_at ASC`,
      [installationId]
    );

    res.json({
      ok: true,
      commands: result.rows,
      count: result.rowCount
    });
  } catch (error) {
    console.error('Erro ao buscar comandos pendentes:', error);
    res.status(500).json({ ok: false, message: 'Erro ao buscar comandos' });
  }
});

// Marcar comando como executado
router.put('/:commandId/execute', async (req, res) => {
  const { commandId } = req.params;
  const { result: commandResult, error } = req.body;

  try {
    const status = error ? 'failed' : 'executed';
    
    const result = await pool.query(
      `UPDATE remote_commands 
       SET status = $1,
           executed_at = NOW(),
           result = $2::jsonb,
           error_message = $3
       WHERE id = $4
       RETURNING *`,
      [status, JSON.stringify(commandResult || {}), error, commandId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ 
        ok: false, 
        message: 'Comando não encontrado' 
      });
    }

    res.json({
      ok: true,
      command: result.rows[0]
    });
  } catch (error) {
    console.error('Erro ao executar comando:', error);
    res.status(500).json({ ok: false, message: 'Erro ao executar comando' });
  }
});

// Listar todos os comandos de uma instalação
router.get('/:installationId', async (req, res) => {
  const { installationId } = req.params;
  const limit = parseInt(req.query.limit) || 50;
  const offset = parseInt(req.query.offset) || 0;

  try {
    const result = await pool.query(
      `SELECT * FROM remote_commands 
       WHERE installation_id = $1 
       ORDER BY created_at DESC 
       LIMIT $2 OFFSET $3`,
      [installationId, limit, offset]
    );

    const countResult = await pool.query(
      `SELECT COUNT(*) FROM remote_commands WHERE installation_id = $1`,
      [installationId]
    );

    res.json({
      ok: true,
      commands: result.rows,
      total: parseInt(countResult.rows[0].count),
      limit,
      offset
    });
  } catch (error) {
    console.error('Erro ao listar comandos:', error);
    res.status(500).json({ ok: false, message: 'Erro ao listar comandos' });
  }
});

export default router;
