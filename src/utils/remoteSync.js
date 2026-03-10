const API_BASE_URL =
  import.meta.env.VITE_API_URL?.trim() ||
  import.meta.env.VITE_API_BASE_URL?.trim() ||
  'http://localhost:4000/api';

// Gerar ID único para esta instalação
export function getInstallationId() {
  let installationId = localStorage.getItem('installation_id');
  
  if (!installationId) {
    installationId = `STOCK-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`.toUpperCase();
    localStorage.setItem('installation_id', installationId);
  }
  
  return installationId;
}

// Registrar instalação no servidor
export async function registerInstallation(info = {}) {
  const installationId = getInstallationId();
  
  const payload = {
    installationId,
    companyName: info.companyName || '',
    contactEmail: info.contactEmail || '',
    contactPhone: info.contactPhone || '',
    machineName: info.machineName || navigator.userAgent,
    osVersion: info.osVersion || navigator.platform,
    appVersion: '1.1.0'
  };

  try {
    const response = await fetch(`${API_BASE_URL}/installations/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();
    
    if (data.ok && data.installation) {
      localStorage.setItem('license_key', data.installation.license_key);
      localStorage.setItem('license_expires_at', data.installation.license_expires_at);
    }
    
    return data;
  } catch (error) {
    console.error('Erro ao registrar instalação:', error);
    return { ok: false, error: error.message };
  }
}

// Sincronizar dados com o servidor
export async function syncDataToServer(data) {
  const installationId = getInstallationId();
  const deviceId = localStorage.getItem('device_id') || `device-${Date.now()}`;
  
  localStorage.setItem('device_id', deviceId);

  try {
    const response = await fetch(`${API_BASE_URL}/installations/${installationId}/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        payload: data,
        deviceId
      })
    });

    const result = await response.json();
    
    if (result.ok) {
      localStorage.setItem('last_sync_at', new Date().toISOString());
    }
    
    return result;
  } catch (error) {
    console.error('Erro ao sincronizar dados:', error);
    return { ok: false, error: error.message };
  }
}

// Verificar atualizações disponíveis
export async function checkForUpdates(currentVersion = '1.1.0') {
  try {
    const response = await fetch(`${API_BASE_URL}/updates/check/${currentVersion}`);
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Erro ao verificar atualizações:', error);
    return { ok: false, error: error.message };
  }
}

// Buscar comandos remotos pendentes
export async function fetchPendingCommands() {
  const installationId = getInstallationId();

  try {
    const response = await fetch(`${API_BASE_URL}/commands/pending/${installationId}`);
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Erro ao buscar comandos pendentes:', error);
    return { ok: false, error: error.message };
  }
}

// Marcar comando como executado
export async function markCommandExecuted(commandId, result, error = null) {
  try {
    const response = await fetch(`${API_BASE_URL}/commands/${commandId}/execute`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ result, error })
    });

    return await response.json();
  } catch (error) {
    console.error('Erro ao marcar comando como executado:', error);
    return { ok: false, error: error.message };
  }
}

// Executar comandos remotos
export async function executeRemoteCommand(command) {
  const { command_type, command_payload } = command;

  try {
    let result = {};

    switch (command_type) {
      case 'CLEAR_CACHE':
        localStorage.clear();
        result = { success: true, message: 'Cache limpo com sucesso' };
        break;

      case 'UPDATE_SETTINGS':
        if (command_payload?.settings) {
          Object.keys(command_payload.settings).forEach(key => {
            localStorage.setItem(key, JSON.stringify(command_payload.settings[key]));
          });
          result = { success: true, message: 'Configurações atualizadas' };
        }
        break;

      case 'EXPORT_DATA':
        const data = localStorage.getItem('estoque_data');
        result = { success: true, data: JSON.parse(data || '{}') };
        break;

      case 'RELOAD_APP':
        result = { success: true, message: 'Aplicação será recarregada' };
        setTimeout(() => window.location.reload(), 1000);
        break;

      default:
        result = { success: false, message: `Comando desconhecido: ${command_type}` };
    }

    await markCommandExecuted(command.id, result);
    return result;
  } catch (error) {
    await markCommandExecuted(command.id, null, error.message);
    return { success: false, error: error.message };
  }
}

// Processar comandos pendentes periodicamente
export function startCommandProcessor(intervalMs = 30000) {
  setInterval(async () => {
    const { ok, commands } = await fetchPendingCommands();
    
    if (ok && commands && commands.length > 0) {
      for (const command of commands) {
        await executeRemoteCommand(command);
      }
    }
  }, intervalMs);
}

// Auto-sync periódico
export function startAutoSync(intervalMs = 300000) { // 5 minutos
  setInterval(async () => {
    const data = localStorage.getItem('estoque_data');
    if (data) {
      await syncDataToServer(JSON.parse(data));
    }
  }, intervalMs);
}

// Verificar licença
export function checkLicense() {
  const expiresAt = localStorage.getItem('license_expires_at');
  
  if (!expiresAt) {
    return { valid: false, message: 'Licença não encontrada' };
  }

  const expirationDate = new Date(expiresAt);
  const now = new Date();

  if (expirationDate < now) {
    return { valid: false, message: 'Licença expirada', expiresAt };
  }

  const daysRemaining = Math.floor((expirationDate - now) / (1000 * 60 * 60 * 24));

  return { 
    valid: true, 
    expiresAt, 
    daysRemaining,
    message: `Licença válida por ${daysRemaining} dias`
  };
}
