-- Tabela de instalações (clientes)
CREATE TABLE IF NOT EXISTS installations (
  id SERIAL PRIMARY KEY,
  installation_id VARCHAR(255) UNIQUE NOT NULL,
  company_name VARCHAR(255),
  contact_email VARCHAR(255),
  contact_phone VARCHAR(50),
  machine_name VARCHAR(255),
  os_version VARCHAR(100),
  app_version VARCHAR(50),
  last_sync_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  is_active BOOLEAN DEFAULT true,
  license_key VARCHAR(255) UNIQUE,
  license_expires_at TIMESTAMP,
  settings JSONB DEFAULT '{}'::jsonb
);

-- Tabela de dados sincronizados por instalação
CREATE TABLE IF NOT EXISTS installation_data (
  id SERIAL PRIMARY KEY,
  installation_id VARCHAR(255) REFERENCES installations(installation_id) ON DELETE CASCADE,
  data_version INTEGER DEFAULT 1,
  payload JSONB NOT NULL,
  synced_at TIMESTAMP DEFAULT NOW(),
  device_id VARCHAR(100)
);

-- Índice para buscar dados por instalação
CREATE INDEX IF NOT EXISTS idx_installation_data_installation 
  ON installation_data(installation_id);

-- Tabela de atualizações disponíveis
CREATE TABLE IF NOT EXISTS app_updates (
  id SERIAL PRIMARY KEY,
  version VARCHAR(50) UNIQUE NOT NULL,
  release_date TIMESTAMP DEFAULT NOW(),
  download_url TEXT NOT NULL,
  changelog TEXT,
  is_critical BOOLEAN DEFAULT false,
  min_version VARCHAR(50),
  file_size_mb DECIMAL(10,2),
  checksum VARCHAR(255)
);

-- Tabela de logs de atividades remotas
CREATE TABLE IF NOT EXISTS activity_logs (
  id SERIAL PRIMARY KEY,
  installation_id VARCHAR(255),
  activity_type VARCHAR(100),
  description TEXT,
  user_name VARCHAR(255),
  ip_address VARCHAR(50),
  created_at TIMESTAMP DEFAULT NOW(),
  metadata JSONB DEFAULT '{}'::jsonb
);

-- Índice para buscar logs por instalação
CREATE INDEX IF NOT EXISTS idx_activity_logs_installation 
  ON activity_logs(installation_id);

-- Índice para buscar logs por data
CREATE INDEX IF NOT EXISTS idx_activity_logs_created 
  ON activity_logs(created_at DESC);

-- Tabela de configurações remotas
CREATE TABLE IF NOT EXISTS remote_configs (
  id SERIAL PRIMARY KEY,
  installation_id VARCHAR(255) REFERENCES installations(installation_id) ON DELETE CASCADE,
  config_key VARCHAR(255) NOT NULL,
  config_value JSONB NOT NULL,
  applied_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(installation_id, config_key)
);

-- Tabela de comandos remotos
CREATE TABLE IF NOT EXISTS remote_commands (
  id SERIAL PRIMARY KEY,
  installation_id VARCHAR(255) REFERENCES installations(installation_id) ON DELETE CASCADE,
  command_type VARCHAR(100) NOT NULL,
  command_payload JSONB,
  status VARCHAR(50) DEFAULT 'pending', -- pending, sent, executed, failed
  created_at TIMESTAMP DEFAULT NOW(),
  sent_at TIMESTAMP,
  executed_at TIMESTAMP,
  result JSONB,
  error_message TEXT
);

-- Índice para comandos pendentes
CREATE INDEX IF NOT EXISTS idx_remote_commands_pending 
  ON remote_commands(installation_id, status) 
  WHERE status = 'pending';

-- Insert de atualização exemplo
INSERT INTO app_updates (version, download_url, changelog, is_critical, file_size_mb, checksum) 
VALUES (
  '1.1.0',
  'https://seuservidor.com/downloads/StockPRO-Setup-1.1.0-x64.exe',
  '- Correção de bugs de duplicação
- Melhorias de performance
- Novo sistema de sincronização remota
- Interface otimizada',
  false,
  85.50,
  'SHA256_PLACEHOLDER'
)
ON CONFLICT (version) DO NOTHING;

-- Função para limpar logs antigos (manter últimos 90 dias)
CREATE OR REPLACE FUNCTION cleanup_old_logs() RETURNS void AS $$
BEGIN
  DELETE FROM activity_logs WHERE created_at < NOW() - INTERVAL '90 days';
END;
$$ LANGUAGE plpgsql;

-- Função para registrar atividade
CREATE OR REPLACE FUNCTION log_activity(
  p_installation_id VARCHAR,
  p_activity_type VARCHAR,
  p_description TEXT,
  p_user_name VARCHAR DEFAULT NULL,
  p_ip_address VARCHAR DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'::jsonb
) RETURNS void AS $$
BEGIN
  INSERT INTO activity_logs (
    installation_id,
    activity_type,
    description,
    user_name,
    ip_address,
    metadata
  ) VALUES (
    p_installation_id,
    p_activity_type,
    p_description,
    p_user_name,
    p_ip_address,
    p_metadata
  );
END;
$$ LANGUAGE plpgsql;
