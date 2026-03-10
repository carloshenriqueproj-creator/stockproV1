import React, { useEffect, useMemo } from 'react';
import './Header.css';
import logoSvg from '../assets/logo.svg';
import { useDataContext } from '../context/DataContext';
import { useAuthContext } from '../context/AuthContext';

export default function Header({ areaMode = null }) {
  const { obras, obraAtivaId, setObraAtiva, syncState, forceSyncNow } = useDataContext();
  const { currentUser, logout } = useAuthContext();

  const obrasDisponiveis = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'admin') return obras;
    const permitidas = currentUser.obra_ids || [];
    return obras.filter(obra => permitidas.includes(obra.id));
  }, [currentUser, obras]);

  useEffect(() => {
    if (!obrasDisponiveis.length) return;
    const obraAtualPermitida = obrasDisponiveis.some(obra => obra.id === obraAtivaId);
    if (!obraAtualPermitida) {
      setObraAtiva(obrasDisponiveis[0].id);
    }
  }, [obrasDisponiveis, obraAtivaId, setObraAtiva]);

  const handleLogout = () => {
    logout();
  };

  const handleRefresh = () => {
    forceSyncNow();
  };

  const statusText = (() => {
    if (!syncState?.online) return 'Offline';
    if (syncState?.status === 'sincronizando') return 'Sincronizando';
    if (syncState?.status === 'online-local') return 'Online Local';
    if (syncState?.status === 'erro-sync') return 'Erro de Sync';
    if (syncState?.pendingChanges > 0) return `Pendente (${syncState.pendingChanges})`;
    return 'Sincronizado';
  })();

  return (
    <header className="header">
      <div className="header-content">
        <div className="header-left">
          <div className="logo">
            <span className="brand-text stock">Stock</span>
            <img src={logoSvg} alt="Logo Stock PRO" className="brand-mid-logo" />
            <span className="brand-text pro">PRO</span>
          </div>
        </div>

        <div className="header-right">
          {areaMode !== 'filial' && (
            <div className="obra-selector">
              <label htmlFor="obra-select">Obra:</label>
              <select
                id="obra-select"
                value={obrasDisponiveis.length ? (obraAtivaId ?? '') : ''}
                onChange={(e) => setObraAtiva(e.target.value)}
                disabled={!obrasDisponiveis.length}
              >
                {!obrasDisponiveis.length && <option value="">Sem obras alocadas</option>}
                {obrasDisponiveis.map((obra) => (
                  <option key={obra.id} value={obra.id}>
                    {obra.codigo} - {obra.nome}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className={`status-badge ${syncState?.online ? 'online' : 'offline'}`} onClick={forceSyncNow} title="Sincronizar agora">
            <span className="status-dot"></span>
            <span>{statusText}</span>
          </div>

          <div className="user-menu">
            <span className="user-icon">👤</span>
            <span className="user-name">{currentUser?.nome || 'Usuário'}</span>
          </div>

          <button className="header-action-btn" onClick={forceSyncNow} title="Sincronizar agora">
            Sincronizar
          </button>

          <button className="header-action-btn" onClick={handleRefresh} title="Atualizar dados sem sair">
            Atualizar
          </button>

          <button className="header-action-btn danger" onClick={handleLogout} title="Sair">
            Sair
          </button>
        </div>
      </div>
    </header>
  );
}
