import React, { useMemo, useState } from 'react';
import './ObraManagementPage.css';

const DEFAULT_FORM = {
  nome: '',
  status: 'ativo',
  responsavel: '',
  empresa: '',
  valor: '',
  data_inicio: '',
  data_fim: '',
  descricao: '',
};

export default function ObraManagementPage({
  title,
  subtitle,
  items,
  onAdd,
  onUpdate,
  onDelete,
  valueLabel = 'Valor',
  showValue = true,
  showCompany = true,
  createLabel = 'Adicionar registro',
  searchPlaceholder = 'Buscar...',
  hideFormByDefault = false,
}) {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(!hideFormByDefault);

  const filteredItems = useMemo(() => {
    const q = String(search || '').trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) =>
      String(item.nome || '').toLowerCase().includes(q)
      || String(item.responsavel || '').toLowerCase().includes(q)
      || String(item.empresa || '').toLowerCase().includes(q)
    );
  }, [items, search]);

  const resetForm = () => {
    setForm(DEFAULT_FORM);
    setEditingId(null);
    if (hideFormByDefault) {
      setShowForm(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        onUpdate(editingId, form);
      } else {
        onAdd(form);
      }
      resetForm();
    } catch (error) {
      alert(error?.message || 'Não foi possível salvar');
    }
  };

  const handleEdit = (item) => {
    setEditingId(item.id);
    setShowForm(true);
    setForm({
      nome: item.nome || '',
      status: item.status || 'ativo',
      responsavel: item.responsavel || '',
      empresa: item.empresa || '',
      valor: item.valor || '',
      data_inicio: item.data_inicio || '',
      data_fim: item.data_fim || '',
      descricao: item.descricao || '',
    });
  };

  return (
    <div className="obra-management-page products-page">
      <div className="obra-management-header page-header">
        <div>
          <h1>{title}</h1>
          <p className="page-subtitle">{subtitle}</p>
        </div>
        <div className="obra-management-header-actions products-controls">
          <div className="search-box">
            <input
              type="text"
              placeholder={searchPlaceholder}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <span className="result-count">{filteredItems.length} colaborador(es)</span>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              setEditingId(null);
              setForm(DEFAULT_FORM);
              setShowForm(true);
            }}
          >
            ➕ {createLabel}
          </button>
        </div>
      </div>

      {showForm && (
      <form className="obra-management-form form-container" onSubmit={handleSubmit}>
        <input placeholder="Nome *" value={form.nome} onChange={(e) => setForm(prev => ({ ...prev, nome: e.target.value }))} required />
        <input placeholder="Responsável" value={form.responsavel} onChange={(e) => setForm(prev => ({ ...prev, responsavel: e.target.value }))} />
        {showCompany && (
          <input placeholder="Empresa" value={form.empresa} onChange={(e) => setForm(prev => ({ ...prev, empresa: e.target.value }))} />
        )}
        {showValue && (
          <input type="number" placeholder={valueLabel} value={form.valor} onChange={(e) => setForm(prev => ({ ...prev, valor: e.target.value }))} />
        )}
        <input type="date" value={form.data_inicio} onChange={(e) => setForm(prev => ({ ...prev, data_inicio: e.target.value }))} />
        <input type="date" value={form.data_fim} onChange={(e) => setForm(prev => ({ ...prev, data_fim: e.target.value }))} />
        <select value={form.status} onChange={(e) => setForm(prev => ({ ...prev, status: e.target.value }))}>
          <option value="ativo">Ativo</option>
          <option value="andamento">Em andamento</option>
          <option value="pendente">Pendente</option>
          <option value="concluido">Concluído</option>
        </select>
        <input placeholder="Descrição" value={form.descricao} onChange={(e) => setForm(prev => ({ ...prev, descricao: e.target.value }))} />

        <div className="obra-management-actions">
          {hideFormByDefault && !editingId && (
            <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>Fechar</button>
          )}
          {editingId && <button type="button" className="btn-secondary" onClick={resetForm}>Cancelar</button>}
          <button type="submit" className="btn-primary">{editingId ? 'Atualizar' : 'Cadastrar'}</button>
        </div>
      </form>
      )}

      <div className="obra-management-list products-table-container">
        {filteredItems.length === 0 ? (
          <div className="obra-management-empty empty-state"><p>Nenhum registro encontrado</p></div>
        ) : (
          <table className="obra-management-table products-table">
            <thead>
              <tr>
                <th>Nome</th>
                <th>Status</th>
                <th>Responsável</th>
                {showCompany && <th>Empresa</th>}
                {showValue && <th>{valueLabel}</th>}
                <th>Período</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item) => (
                <tr key={item.id}>
                  <td>{item.nome}</td>
                  <td>{item.status || '-'}</td>
                  <td>{item.responsavel || '-'}</td>
                  {showCompany && <td>{item.empresa || '-'}</td>}
                  {showValue && <td>{Number(item.valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>}
                  <td>{item.data_inicio || '-'} {item.data_fim ? `até ${item.data_fim}` : ''}</td>
                  <td className="actions">
                    <button className="btn-small btn-edit" onClick={() => handleEdit(item)}>✏️</button>
                    <button className="btn-small btn-delete" onClick={() => onDelete(item.id)}>🗑️</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
