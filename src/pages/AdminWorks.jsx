import React, { useState } from 'react';
import { useDataContext } from '../context/DataContext';
import './AdminWorks.css';

export default function AdminWorks() {
  const { obras, addObra, updateObra, deleteObra } = useDataContext();
  const [form, setForm] = useState({
    nome: '',
    codigo: '',
    responsavel: '',
    data_inicio: '',
    status: 'ativa',
  });
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        updateObra(editingId, form);
        setMessage('Obra atualizada com sucesso!');
      } else {
        addObra(form);
        setMessage('Obra cadastrada com sucesso!');
      }

      setForm({ nome: '', codigo: '', responsavel: '', data_inicio: '', status: 'ativa' });
      setEditingId(null);
      setTimeout(() => setMessage(''), 2500);
    } catch (error) {
      alert(error.message || 'Falha ao salvar obra');
    }
  };

  const handleEdit = (obra) => {
    setEditingId(obra.id);
    setForm({
      nome: obra.nome || '',
      codigo: obra.codigo || '',
      responsavel: obra.responsavel || '',
      data_inicio: obra.data_inicio || '',
      status: obra.status || 'ativa',
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm({ nome: '', codigo: '', responsavel: '', data_inicio: '', status: 'ativa' });
  };

  const handleDelete = (obra) => {
    const confirmed = window.confirm(`Deseja excluir a obra "${obra.codigo} - ${obra.nome}"?\nEssa ação também remove os dados vinculados a ela.`);
    if (!confirmed) return;

    try {
      deleteObra(obra.id);
      if (editingId === obra.id) {
        cancelEdit();
      }
      setMessage('Obra excluída com sucesso!');
      setTimeout(() => setMessage(''), 2500);
    } catch (error) {
      alert(error.message || 'Falha ao excluir obra');
    }
  };

  return (
    <div className="admin-works-page">
      <h1>Administração de Obras</h1>
      <p className="page-subtitle">Cadastro e acompanhamento de obras</p>

      {message && <div className="success-message">{message}</div>}

      <div className="admin-works-grid">
        <div className="admin-card">
          <h2>{editingId ? 'Editar Obra' : 'Adicionar Obra'}</h2>
          <form className="admin-form" onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Nome da Obra *</label>
              <input name="nome" value={form.nome} onChange={handleChange} required />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Código *</label>
                <input name="codigo" value={form.codigo} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>Status</label>
                <select name="status" value={form.status} onChange={handleChange}>
                  <option value="ativa">Ativa</option>
                  <option value="pausada">Pausada</option>
                  <option value="concluida">Concluída</option>
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Responsável</label>
                <input name="responsavel" value={form.responsavel} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label>Data de Início</label>
                <input type="date" name="data_inicio" value={form.data_inicio} onChange={handleChange} />
              </div>
            </div>

            <div className="form-actions">
              <button className="btn-primary" type="submit">
                {editingId ? '💾 Salvar Alterações' : '➕ Cadastrar Obra'}
              </button>
              {editingId && (
                <button className="btn-secondary" type="button" onClick={cancelEdit}>
                  Cancelar Edição
                </button>
              )}
            </div>
          </form>
        </div>

        <div className="admin-card">
          <h2>Obras Cadastradas</h2>
          <div className="works-list">
            {obras.map(obra => (
              <div className="work-item" key={obra.id}>
                <div className="work-main">
                  <strong>{obra.codigo}</strong> - {obra.nome}
                  <p>Responsável: {obra.responsavel || '—'}</p>
                </div>
                <div className="work-actions">
                  <span className={`work-status ${obra.status || 'ativa'}`}>{obra.status || 'ativa'}</span>
                  <button className="btn-small btn-edit" type="button" onClick={() => handleEdit(obra)}>
                    ✏️ Editar
                  </button>
                  <button className="btn-small btn-delete" type="button" onClick={() => handleDelete(obra)}>
                    🗑️ Excluir
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
