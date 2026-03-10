import express from 'express';
import { pool } from '../db.js';
import crypto from 'crypto';

const router = express.Router();

// Registrar nova instalação
router.post('/register', async (req, res) => {
  const {
    installationId,
    companyName,
    contactEmail,
    contactPhone,
    machineName,
    osVersion,
    appVersion
  } = req.body;

  if (!installationId) {
    return res.status(400).json({ ok: false, message: 'installationId é obrigatório' });
  }

  try {
    // Gerar license key única
    const licenseKey = crypto.randomBytes(16).toString('hex').toUpperCase();
    const licenseExpiresAt = new Date();
    licenseExpiresAt.setFullYear(licenseExpiresAt.getFullYear() + 1); // 1 ano

    const result = await pool.query(
      `INSERT INTO installations (
        installation_id, company_name, contact_email, contact_phone,
        machine_name, os_version, app_version, license_key, license_expires_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      ON CONFLICT (installation_id) 
      DO UPDATE SET 
        company_name = EXCLUDED.company_name,
        contact_email = EXCLUDED.contact_email,
        contact_phone = EXCLUDED.contact_phone,
        machine_name = EXCLUDED.machine_name,
        os_version = EXCLUDED.os_version,
        app_version = EXCLUDED.app_version,
        updated_at = NOW()
      RETURNING *`,
      [installationId, companyName, contactEmail, contactPhone, machineName, osVersion, appVersion, licenseKey, licenseExpiresAt]
    );

    // Registrar log
    await pool.query(
      `SELECT log_activity($1, $2, $3, $4, $5)`,
      [
        installationId,
        'INSTALLATION_REGISTERED',
        `Nova instalação registrada: ${companyName || 'Sem nome'}`,
        null,
        req.ip
      ]
    );

    res.json({
      ok: true,
      installation: result.rows[0]
    });
  } catch (error) {
    console.error('Erro ao registrar instalação:', error);
    res.status(500).json({ ok: false, message: 'Erro ao registrar instalação', detail: error.message });
  }
});

// Listar todas as instalações
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT 
        id, installation_id, company_name, contact_email, contact_phone,
        machine_name, os_version, app_version, last_sync_at, created_at,
        updated_at, is_active, license_expires_at,
        CASE 
          WHEN license_expires_at > NOW() THEN 'active'
          ELSE 'expired'
        END as license_status
      FROM installations 
      ORDER BY created_at DESC`
    );

    res.json({
      ok: true,
      installations: result.rows,
      total: result.rowCount
    });
  } catch (error) {
    console.error('Erro ao listar instalações:', error);
    res.status(500).json({ ok: false, message: 'Erro ao listar instalações' });
  }
});

// Buscar dados de uma instalação específica
router.get('/:installationId/data', async (req, res) => {
  const { installationId } = req.params;

  try {
    const result = await pool.query(
      `SELECT * FROM installation_data 
       WHERE installation_id = $1 
       ORDER BY synced_at DESC 
       LIMIT 1`,
      [installationId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ ok: false, message: 'Nenhum dado encontrado' });
    }

    res.json({
      ok: true,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Erro ao buscar dados da instalação:', error);
    res.status(500).json({ ok: false, message: 'Erro ao buscar dados' });
  }
});

// Sincronizar dados de uma instalação
router.post('/:installationId/sync', async (req, res) => {
  const { installationId } = req.params;
  const { payload, deviceId } = req.body;

  if (!payload) {
    return res.status(400).json({ ok: false, message: 'Payload é obrigatório' });
  }

  try {
    // Atualizar última sincronização
    await pool.query(
      `UPDATE installations 
       SET last_sync_at = NOW(), updated_at = NOW() 
       WHERE installation_id = $1`,
      [installationId]
    );

    // Salvar dados
    const result = await pool.query(
      `INSERT INTO installation_data (installation_id, payload, device_id, data_version)
       VALUES ($1, $2::jsonb, $3, 
         COALESCE((SELECT MAX(data_version) + 1 FROM installation_data WHERE installation_id = $1), 1)
       )
       RETURNING *`,
      [installationId, JSON.stringify(payload), deviceId]
    );

    // Registrar log
    await pool.query(
      `SELECT log_activity($1, $2, $3, $4, $5, $6::jsonb)`,
      [
        installationId,
        'DATA_SYNC',
        'Dados sincronizados com sucesso',
        null,
        req.ip,
        JSON.stringify({ deviceId, dataSize: JSON.stringify(payload).length })
      ]
    );

    res.json({
      ok: true,
      sync: result.rows[0]
    });
  } catch (error) {
    console.error('Erro ao sincronizar dados:', error);
    res.status(500).json({ ok: false, message: 'Erro ao sincronizar dados', detail: error.message });
  }
});

// Buscar logs de atividade de uma instalação
router.get('/:installationId/logs', async (req, res) => {
  const { installationId } = req.params;
  const limit = parseInt(req.query.limit) || 100;
  const offset = parseInt(req.query.offset) || 0;

  try {
    const result = await pool.query(
      `SELECT * FROM activity_logs 
       WHERE installation_id = $1 
       ORDER BY created_at DESC 
       LIMIT $2 OFFSET $3`,
      [installationId, limit, offset]
    );

    const countResult = await pool.query(
      `SELECT COUNT(*) FROM activity_logs WHERE installation_id = $1`,
      [installationId]
    );

    res.json({
      ok: true,
      logs: result.rows,
      total: parseInt(countResult.rows[0].count),
      limit,
      offset
    });
  } catch (error) {
    console.error('Erro ao buscar logs:', error);
    res.status(500).json({ ok: false, message: 'Erro ao buscar logs' });
  }
});

// Atualizar configurações de uma instalação
router.put('/:installationId/settings', async (req, res) => {
  const { installationId } = req.params;
  const { settings } = req.body;

  if (!settings || typeof settings !== 'object') {
    return res.status(400).json({ ok: false, message: 'Settings inválido' });
  }

  try {
    const result = await pool.query(
      `UPDATE installations 
       SET settings = $1::jsonb, updated_at = NOW() 
       WHERE installation_id = $2 
       RETURNING *`,
      [JSON.stringify(settings), installationId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ ok: false, message: 'Instalação não encontrada' });
    }

    // Registrar log
    await pool.query(
      `SELECT log_activity($1, $2, $3, $4, $5)`,
      [
        installationId,
        'SETTINGS_UPDATED',
        'Configurações atualizadas remotamente',
        req.body.adminUser || 'Sistema',
        req.ip
      ]
    );

    res.json({
      ok: true,
      installation: result.rows[0]
    });
  } catch (error) {
    console.error('Erro ao atualizar configurações:', error);
    res.status(500).json({ ok: false, message: 'Erro ao atualizar configurações' });
  }
});

// Desativar instalação
router.put('/:installationId/deactivate', async (req, res) => {
  const { installationId } = req.params;

  try {
    const result = await pool.query(
      `UPDATE installations 
       SET is_active = false, updated_at = NOW() 
       WHERE installation_id = $1 
       RETURNING *`,
      [installationId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ ok: false, message: 'Instalação não encontrada' });
    }

    // Registrar log
    await pool.query(
      `SELECT log_activity($1, $2, $3, $4, $5)`,
      [
        installationId,
        'INSTALLATION_DEACTIVATED',
        'Instalação desativada',
        req.body.adminUser || 'Sistema',
        req.ip
      ]
    );

    res.json({
      ok: true,
      installation: result.rows[0]
    });
  } catch (error) {
    console.error('Erro ao desativar instalação:', error);
    res.status(500).json({ ok: false, message: 'Erro ao desativar instalação' });
  }
});

export default router;
