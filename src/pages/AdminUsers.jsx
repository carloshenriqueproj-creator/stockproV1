import React, { useState } from 'react';
import { useAuthContext, PERMISSION_KEYS } from '../context/AuthContext';
import { useDataContext } from '../context/DataContext';
import './AdminUsers.css';

/* Mapeamento: Módulo (UI) → permission keys (AuthContext) */
const MODULE_MAP = [
  { name: 'Almoxarifado',             keys: ['mod_almoxarife'] },
  { name: 'Gestor de Obra',           keys: ['mod_gestor'] },
  { name: 'Administrativo / RH',      keys: ['mod_administrativo'] },
  { name: 'Diretoria e Gerência',     keys: ['mod_diretoria'] },
  { name: 'Suprimentos',              keys: ['mod_suprimentos'] },
  { name: 'Comercial e Orçamentos',   keys: ['mod_comercial'] },
  { name: 'Planejamento',             keys: ['mod_planejamento'] },
  { name: 'Segurança do Trabalho',    keys: ['mod_seguranca'] },
  { name: 'Qualidade',                keys: ['mod_qualidade'] },
  { name: 'Configurações',            keys: ['mod_configuracoes'] },
];

function modulesToPermissions(modules) {
  const perms = PERMISSION_KEYS.reduce((acc, k) => ({ ...acc, [k]: false }), {});
  modules.forEach(modName => {
    const mod = MODULE_MAP.find(m => m.name === modName);
    if (mod) mod.keys.forEach(k => { perms[k] = true; });
  });
  return perms;
}

function permissionsToModules(permissions) {
  return MODULE_MAP
    .filter(mod => mod.keys.some(k => permissions?.[k]))
    .map(mod => mod.name);
}

const ROLE_OPTIONS = [
  { value: 'admin', label: 'Administrador' },
  { value: 'Almoxarife', label: 'Almoxarife' },
  { value: 'Gestor', label: 'Gestor' },
  { value: 'RH', label: 'RH' },
  { value: 'Diretor', label: 'Diretor' },
  { value: 'Comprador', label: 'Comprador' },
  { value: 'Comercial', label: 'Comercial' },
  { value: 'Planejamento', label: 'Planejamento' },
  { value: 'Segurança', label: 'Segurança' },
];

export default function AdminUsers() {
  const { users, addUser, updateUser, deleteUser, currentUser } = useAuthContext();
  const { obras } = useDataContext();

  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [formData, setFormData] = useState({
    nome: '', username: '', email: '', password: '',
    role: 'Almoxarife', ativo: true,
    modules: [], obra_ids: [],
  });

  const getRoleLabel = (role) => {
    if (role === 'admin') return 'Administrador';
    const found = ROLE_OPTIONS.find(r => r.value === role);
    return found ? found.label : role || 'Usuário';
  };

  const getUserModules = (user) => permissionsToModules(user.permissions);

  /* ---------- actions ---------- */
  const openAdd = () => {
    setEditingUser(null);
    setFormData({
      nome: '', username: '', email: '', password: '',
      role: 'Almoxarife', ativo: true,
      modules: [], obra_ids: [],
    });
    setShowModal(true);
  };

  const openEdit = (user) => {
    setEditingUser(user);
    setFormData({
      nome: user.nome || '', username: user.username || '',
      email: user.email || '', password: '',
      role: user.role || 'Almoxarife',
      ativo: user.ativo !== false,
      modules: permissionsToModules(user.permissions),
      obra_ids: [...(user.obra_ids || [])],
    });
    setShowModal(true);
  };

  const handleDelete = (user) => {
    if (currentUser?.id === user.id || user.username === 'admin') {
      alert('Não é possível excluir este usuário.');
      return;
    }
    if (!window.confirm(`Tem certeza que deseja excluir o usuário @${user.username}?`)) return;
    try { deleteUser(user.id); } catch (err) { alert(err.message || 'Falha ao excluir'); }
  };

  const handleToggleActive = (user) => updateUser(user.id, { ativo: !user.ativo });

  const handleSubmit = (e) => {
    e.preventDefault();
    try {
      const isAdmin = formData.role === 'admin';
      const payload = {
        nome: formData.nome, username: formData.username,
        email: formData.email, role: formData.role,
        ativo: formData.ativo,
        permissions: isAdmin ? undefined : modulesToPermissions(formData.modules),
        obra_ids: isAdmin ? [] : formData.obra_ids,
      };
      if (editingUser) {
        if (formData.password) payload.password = formData.password;
        updateUser(editingUser.id, payload);
      } else {
        payload.password = formData.password;
        addUser(payload);
      }
      setShowModal(false);
    } catch (err) { alert(err.message || 'Falha ao salvar usuário'); }
  };

  const toggleModule = (modName) =>
    setFormData(p => ({
      ...p,
      modules: p.modules.includes(modName)
        ? p.modules.filter(m => m !== modName)
        : [...p.modules, modName],
    }));

  const toggleObra = (obraId) =>
    setFormData(p => ({
      ...p,
      obra_ids: p.obra_ids.includes(obraId)
        ? p.obra_ids.filter(id => id !== obraId)
        : [...p.obra_ids, obraId],
    }));

  /* ---------- render ---------- */
  return (
    <div className="user-management-page">
      <div className="page-header">
        <div className="header-content">
          <h1>👥 Gerenciamento de Usuários</h1>
          <p>Cadastre e gerencie todos os usuários do sistema</p>
        </div>
        <button className="btn-primary" onClick={openAdd}>➕ Novo Usuário</button>
      </div>

      <div className="users-table-container">
        <table className="users-table">
          <thead>
            <tr>
              <th>Nome</th>
              <th>Usuário</th>
              <th>Email</th>
              <th>Perfil</th>
              <th>Módulos</th>
              <th>Status</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => {
              const mods = getUserModules(user);
              return (
                <tr key={user.id}>
                  <td>
                    <div className="user-info">
                      <div className="user-avatar">{(user.nome || '?').charAt(0)}</div>
                      <span>{user.nome}</span>
                    </div>
                  </td>
                  <td>@{user.username}</td>
                  <td>{user.email || '—'}</td>
                  <td><span className="badge badge-role">{getRoleLabel(user.role)}</span></td>
                  <td>
                    <div className="modules-list">
                      {mods.slice(0, 2).map(m => (
                        <span key={m} className="badge badge-module">{m}</span>
                      ))}
                      {mods.length > 2 && <span className="badge badge-more">+{mods.length - 2}</span>}
                    </div>
                  </td>
                  <td>
                    <span
                      className={`badge badge-status ${user.ativo !== false ? 'active' : 'inactive'}`}
                      style={{ cursor: 'pointer' }}
                      onClick={() => handleToggleActive(user)}
                      title="Clique para alternar status"
                    >
                      {user.ativo !== false ? 'Ativo' : 'Inativo'}
                    </span>
                  </td>
                  <td>
                    <div className="actions">
                      <button className="btn-icon" onClick={() => openEdit(user)} title="Editar">✏️</button>
                      <button
                        className="btn-icon"
                        onClick={() => handleDelete(user)}
                        title={currentUser?.id === user.id ? 'Não é permitido excluir' : 'Excluir'}
                        disabled={currentUser?.id === user.id || user.username === 'admin'}
                      >🗑️</button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ===== Modal de Cadastro / Edição ===== */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{editingUser ? 'Editar Usuário' : 'Novo Usuário'}</h2>
              <button className="btn-close" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="form-grid">
                <div className="form-group">
                  <label>Nome Completo *</label>
                  <input type="text" value={formData.nome}
                    onChange={(e) => setFormData(p => ({ ...p, nome: e.target.value }))} required />
                </div>
                <div className="form-group">
                  <label>Usuário *</label>
                  <input type="text" value={formData.username}
                    onChange={(e) => setFormData(p => ({ ...p, username: e.target.value }))} required />
                </div>
                <div className="form-group">
                  <label>Email</label>
                  <input type="email" value={formData.email}
                    onChange={(e) => setFormData(p => ({ ...p, email: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label>{editingUser ? 'Nova Senha (em branco mantém)' : 'Senha *'}</label>
                  <input type="password" value={formData.password}
                    onChange={(e) => setFormData(p => ({ ...p, password: e.target.value }))}
                    required={!editingUser} />
                </div>
                <div className="form-group">
                  <label>Perfil *</label>
                  <select value={formData.role}
                    onChange={(e) => setFormData(p => ({ ...p, role: e.target.value }))} required>
                    {ROLE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Status *</label>
                  <select value={formData.ativo ? 'Ativo' : 'Inativo'}
                    onChange={(e) => setFormData(p => ({ ...p, ativo: e.target.value === 'Ativo' }))} required>
                    <option value="Ativo">Ativo</option>
                    <option value="Inativo">Inativo</option>
                  </select>
                </div>
              </div>

              {formData.role !== 'admin' && (
                <>
                  <div className="form-group">
                    <label>Módulos Permitidos *</label>
                    <div className="modules-checkboxes">
                      {MODULE_MAP.map(mod => (
                        <label key={mod.name} className="checkbox-label">
                          <input type="checkbox" checked={formData.modules.includes(mod.name)}
                            onChange={() => toggleModule(mod.name)} />
                          <span>{mod.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {obras.length > 0 && (
                    <div className="form-group" style={{ marginTop: '1rem' }}>
                      <label>Obras Alocadas</label>
                      <div className="modules-checkboxes">
                        {obras.map(obra => (
                          <label key={obra.id} className="checkbox-label">
                            <input type="checkbox" checked={formData.obra_ids.includes(obra.id)}
                              onChange={() => toggleObra(obra.id)} />
                            <span>{obra.codigo} - {obra.nome}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowModal(false)}>Cancelar</button>
                <button type="submit" className="btn-primary">
                  {editingUser ? '💾 Salvar Alterações' : '➕ Cadastrar Usuário'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
