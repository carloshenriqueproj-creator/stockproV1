import React, { useState } from 'react';
import './UserManagement.css';

export default function UserManagement() {
  const [users, setUsers] = useState([
    { id: 1, name: 'Admin Master', username: 'admin', email: 'admin@stockpro.com', role: 'Administrador', status: 'Ativo', modules: ['Todos'] },
    { id: 2, name: 'João Silva', username: 'joao.silva', email: 'joao@stockpro.com', role: 'Almoxarife', status: 'Ativo', modules: ['Almoxarifado'] },
    { id: 3, name: 'Maria Santos', username: 'maria.santos', email: 'maria@stockpro.com', role: 'Gestor', status: 'Ativo', modules: ['Gestor de Obra'] },
  ]);

  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
    role: 'Almoxarife',
    status: 'Ativo',
    modules: []
  });

  const availableModules = [
    'Almoxarifado',
    'Gestor de Obra',
    'Administrativo / RH',
    'Diretoria e Gerência',
    'Suprimentos',
    'Comercial e Orçamentos',
    'Planejamento',
    'Segurança do Trabalho',
    'Configurações'
  ];

  const handleAddUser = () => {
    setEditingUser(null);
    setFormData({
      name: '',
      username: '',
      email: '',
      password: '',
      role: 'Almoxarife',
      status: 'Ativo',
      modules: []
    });
    setShowModal(true);
  };

  const handleEditUser = (user) => {
    setEditingUser(user);
    setFormData({
      name: user.name,
      username: user.username,
      email: user.email,
      password: '',
      role: user.role,
      status: user.status,
      modules: user.modules
    });
    setShowModal(true);
  };

  const handleDeleteUser = (userId) => {
    if (window.confirm('Tem certeza que deseja excluir este usuário?')) {
      setUsers(users.filter(u => u.id !== userId));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (editingUser) {
      setUsers(users.map(u => u.id === editingUser.id ? { ...u, ...formData } : u));
    } else {
      setUsers([...users, { id: Date.now(), ...formData }]);
    }
    setShowModal(false);
  };

  const handleModuleToggle = (module) => {
    if (formData.modules.includes(module)) {
      setFormData({ ...formData, modules: formData.modules.filter(m => m !== module) });
    } else {
      setFormData({ ...formData, modules: [...formData.modules, module] });
    }
  };

  return (
    <div className="user-management-page">
      <div className="page-header">
        <div className="header-content">
          <h1>👥 Gerenciamento de Usuários</h1>
          <p>Cadastre e gerencie todos os usuários do sistema</p>
        </div>
        <button className="btn-primary" onClick={handleAddUser}>
          ➕ Novo Usuário
        </button>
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
            {users.map((user) => (
              <tr key={user.id}>
                <td>
                  <div className="user-info">
                    <div className="user-avatar">{user.name.charAt(0)}</div>
                    <span>{user.name}</span>
                  </div>
                </td>
                <td>{user.username}</td>
                <td>{user.email}</td>
                <td>
                  <span className="badge badge-role">{user.role}</span>
                </td>
                <td>
                  <div className="modules-list">
                    {user.modules.slice(0, 2).map((module, idx) => (
                      <span key={idx} className="badge badge-module">{module}</span>
                    ))}
                    {user.modules.length > 2 && (
                      <span className="badge badge-more">+{user.modules.length - 2}</span>
                    )}
                  </div>
                </td>
                <td>
                  <span className={`badge badge-status ${user.status === 'Ativo' ? 'active' : 'inactive'}`}>
                    {user.status}
                  </span>
                </td>
                <td>
                  <div className="actions">
                    <button className="btn-icon" onClick={() => handleEditUser(user)} title="Editar">
                      ✏️
                    </button>
                    <button className="btn-icon" onClick={() => handleDeleteUser(user.id)} title="Excluir">
                      🗑️
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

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
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Usuário *</label>
                  <input
                    type="text"
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Email *</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>{editingUser ? 'Nova Senha (deixe em branco para manter)' : 'Senha *'}</label>
                  <input
                    type="password"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    required={!editingUser}
                  />
                </div>
                <div className="form-group">
                  <label>Perfil *</label>
                  <select
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    required
                  >
                    <option value="Administrador">Administrador</option>
                    <option value="Almoxarife">Almoxarife</option>
                    <option value="Gestor">Gestor</option>
                    <option value="RH">RH</option>
                    <option value="Diretor">Diretor</option>
                    <option value="Comprador">Comprador</option>
                    <option value="Comercial">Comercial</option>
                    <option value="Planejamento">Planejamento</option>
                    <option value="Segurança">Segurança</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Status *</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    required
                  >
                    <option value="Ativo">Ativo</option>
                    <option value="Inativo">Inativo</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label>Módulos Permitidos *</label>
                <div className="modules-checkboxes">
                  {availableModules.map((module) => (
                    <label key={module} className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={formData.modules.includes(module)}
                        onChange={() => handleModuleToggle(module)}
                      />
                      <span>{module}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowModal(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn-primary">
                  {editingUser ? 'Salvar Alterações' : 'Cadastrar Usuário'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
