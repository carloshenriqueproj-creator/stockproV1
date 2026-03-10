import express from 'express';
import { pool } from '../db.js';

const router = express.Router();

// Listar todas as atualizações disponíveis
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT * FROM app_updates ORDER BY release_date DESC`
    );

    res.json({
      ok: true,
      updates: result.rows
    });
  } catch (error) {
    console.error('Erro ao listar atualizações:', error);
    res.status(500).json({ ok: false, message: 'Erro ao listar atualizações' });
  }
});

// Verificar se há atualização disponível para uma versão específica
router.get('/check/:currentVersion', async (req, res) => {
  const { currentVersion } = req.params;

  try {
    const result = await pool.query(
      `SELECT * FROM app_updates 
       WHERE version > $1 
       ORDER BY release_date DESC 
       LIMIT 1`,
      [currentVersion]
    );

    if (result.rows.length === 0) {
      return res.json({
        ok: true,
        hasUpdate: false,
        message: 'Sistema está atualizado'
      });
    }

    res.json({
      ok: true,
      hasUpdate: true,
      update: result.rows[0]
    });
  } catch (error) {
    console.error('Erro ao verificar atualização:', error);
    res.status(500).json({ ok: false, message: 'Erro ao verificar atualização' });
  }
});

// Criar nova atualização
router.post('/', async (req, res) => {
  const {
    version,
    downloadUrl,
    changelog,
    isCritical,
    minVersion,
    fileSizeMb,
    checksum
  } = req.body;

  if (!version || !downloadUrl) {
    return res.status(400).json({ 
      ok: false, 
      message: 'version e downloadUrl são obrigatórios' 
    });
  }

  try {
    const result = await pool.query(
      `INSERT INTO app_updates (
        version, download_url, changelog, is_critical, 
        min_version, file_size_mb, checksum
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *`,
      [version, downloadUrl, changelog, isCritical, minVersion, fileSizeMb, checksum]
    );

    res.json({
      ok: true,
      update: result.rows[0]
    });
  } catch (error) {
    if (error.code === '23505') { // unique violation
      return res.status(409).json({ 
        ok: false, 
        message: 'Versão já existe' 
      });
    }
    console.error('Erro ao criar atualização:', error);
    res.status(500).json({ ok: false, message: 'Erro ao criar atualização' });
  }
});

// Deletar atualização
router.delete('/:version', async (req, res) => {
  const { version } = req.params;

  try {
    const result = await pool.query(
      `DELETE FROM app_updates WHERE version = $1 RETURNING *`,
      [version]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ 
        ok: false, 
        message: 'Atualização não encontrada' 
      });
    }

    res.json({
      ok: true,
      message: 'Atualização removida com sucesso'
    });
  } catch (error) {
    console.error('Erro ao deletar atualização:', error);
    res.status(500).json({ ok: false, message: 'Erro ao deletar atualização' });
  }
});

export default router;
