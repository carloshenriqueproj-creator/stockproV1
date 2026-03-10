import React, { useMemo, useState } from 'react';
import { useDataContext } from '../context/DataContext';
import './Contracts.css';

export default function Contracts() {
  const { contratos, addContrato, updateContrato, deleteContrato } = useDataContext();
  const [editingId, setEditingId] = useState(null);
  const [viewerId, setViewerId] = useState(null);
  const [viewerQuery, setViewerQuery] = useState('');
  const [form, setForm] = useState({
    nome: '',
    tipo_contrato: 'principal',
    aditivo_ref: '',
    status: 'ativo',
    responsavel: '',
    empresa: '',
    valor: '',
    faturamento_direto: '',
    data_inicio: '',
    data_fim: '',
    descricao: '',
    texto_contrato: '',
  });

  const contratosPrincipais = useMemo(
    () => contratos.filter(item => (item.tipo_contrato || 'principal') === 'principal'),
    [contratos]
  );
  const aditivos = useMemo(
    () => contratos.filter(item => (item.tipo_contrato || 'principal') === 'aditivo'),
    [contratos]
  );

  const totalPrincipal = useMemo(
    () => contratosPrincipais.reduce((sum, item) => sum + (Number(item.valor) || 0), 0),
    [contratosPrincipais]
  );

  const totalAditivos = useMemo(
    () => aditivos.reduce((sum, item) => sum + (Number(item.valor) || 0), 0),
    [aditivos]
  );

  const totalFaturamentoDireto = useMemo(
    () => contratos.reduce((sum, item) => sum + (Number(item.faturamento_direto) || 0), 0),
    [contratos]
  );

  const viewerContract = useMemo(
    () => contratos.find(item => item.id === viewerId) || null,
    [contratos, viewerId]
  );

  const viewerText = useMemo(() => {
    const content = String(viewerContract?.texto_contrato || '').trim();
    if (!content) return 'Contrato sem texto cadastrado.';
    const query = String(viewerQuery || '').trim().toLowerCase();
    if (!query) return content;
    const lines = content.split(/\r?\n/);
    const filtered = lines.filter(line => line.toLowerCase().includes(query));
    return filtered.length ? filtered.join('\n') : 'Nenhum trecho encontrado para a pesquisa.';
  }, [viewerContract, viewerQuery]);

  const resetForm = () => {
    setEditingId(null);
    setForm({
      nome: '',
      tipo_contrato: 'principal',
      aditivo_ref: '',
      status: 'ativo',
      responsavel: '',
      empresa: '',
      valor: '',
      faturamento_direto: '',
      data_inicio: '',
      data_fim: '',
      descricao: '',
      texto_contrato: '',
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      aditivo_ref: form.tipo_contrato === 'aditivo' && form.aditivo_ref ? Number(form.aditivo_ref) : null,
      valor: Number(form.valor) || 0,
      faturamento_direto: Number(form.faturamento_direto) || 0,
    };

    try {
      if (editingId) {
        updateContrato(editingId, payload);
      } else {
        addContrato(payload);
      }
      resetForm();
    } catch (error) {
      alert(error?.message || 'Não foi possível salvar o contrato');
    }
  };

  const handleEdit = (item) => {
    setEditingId(item.id);
    setForm({
      nome: item.nome || '',
      tipo_contrato: item.tipo_contrato || 'principal',
      aditivo_ref: item.aditivo_ref || '',
      status: item.status || 'ativo',
      responsavel: item.responsavel || '',
      empresa: item.empresa || '',
      valor: item.valor || '',
      faturamento_direto: item.faturamento_direto || '',
      data_inicio: item.data_inicio || '',
      data_fim: item.data_fim || '',
      descricao: item.descricao || '',
      texto_contrato: item.texto_contrato || '',
    });
  };

  const handleDelete = (id) => {
    if (!window.confirm('Deseja remover este contrato?')) return;
    deleteContrato(id);
    if (viewerId === id) setViewerId(null);
  };

  const fmtMoney = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  return (
    <div className="contracts-page">
      <div>
        <h1>Contrato</h1>
        <p className="page-subtitle">Gestão de contrato principal, aditivos e faturamento direto</p>
      </div>

      <div className="contracts-totals">
        <button className="btn-secondary">Total Contrato Principal: {fmtMoney(totalPrincipal)}</button>
        <button className="btn-secondary">Total Aditivos: {fmtMoney(totalAditivos)}</button>
        <button className="btn-secondary">Valor Faturamento Direto: {fmtMoney(totalFaturamentoDireto)}</button>
      </div>

      <form className="contracts-form" onSubmit={handleSubmit}>
        <input placeholder="Nome do contrato *" value={form.nome} onChange={(e) => setForm(prev => ({ ...prev, nome: e.target.value }))} required />
        <select value={form.tipo_contrato} onChange={(e) => setForm(prev => ({ ...prev, tipo_contrato: e.target.value }))}>
          <option value="principal">Contrato Principal</option>
          <option value="aditivo">Aditivo</option>
        </select>
        {form.tipo_contrato === 'aditivo' && (
          <select value={form.aditivo_ref} onChange={(e) => setForm(prev => ({ ...prev, aditivo_ref: e.target.value }))}>
            <option value="">Vincular ao contrato principal</option>
            {contratosPrincipais.map(item => <option key={item.id} value={item.id}>{item.nome}</option>)}
          </select>
        )}
        <input placeholder="Responsável" value={form.responsavel} onChange={(e) => setForm(prev => ({ ...prev, responsavel: e.target.value }))} />
        <input placeholder="Empresa" value={form.empresa} onChange={(e) => setForm(prev => ({ ...prev, empresa: e.target.value }))} />
        <input type="number" placeholder="Valor do contrato" value={form.valor} onChange={(e) => setForm(prev => ({ ...prev, valor: e.target.value }))} />
        <input type="number" placeholder="Faturamento direto" value={form.faturamento_direto} onChange={(e) => setForm(prev => ({ ...prev, faturamento_direto: e.target.value }))} />
        <input type="date" value={form.data_inicio} onChange={(e) => setForm(prev => ({ ...prev, data_inicio: e.target.value }))} />
        <input type="date" value={form.data_fim} onChange={(e) => setForm(prev => ({ ...prev, data_fim: e.target.value }))} />
        <textarea placeholder="Descrição/observação" value={form.descricao} onChange={(e) => setForm(prev => ({ ...prev, descricao: e.target.value }))} />
        <textarea placeholder="Texto do contrato para leitura e pesquisa" value={form.texto_contrato} onChange={(e) => setForm(prev => ({ ...prev, texto_contrato: e.target.value }))} />

        <div className="contracts-form-actions">
          {editingId ? <button type="button" className="btn-secondary" onClick={resetForm}>Cancelar</button> : null}
          <button className="btn-primary" type="submit">{editingId ? 'Atualizar' : 'Adicionar'}</button>
        </div>
      </form>

      <div className="contracts-grid">
        {contratos.map((item) => (
          <div key={item.id} className={`contract-card ${(item.tipo_contrato || 'principal') === 'aditivo' ? 'aditivo' : ''}`}>
            <div className="contract-title-row">
              <strong>{item.nome}</strong>
              <span className="contract-type">{(item.tipo_contrato || 'principal') === 'aditivo' ? 'ADITIVO' : 'PRINCIPAL'}</span>
            </div>
            <div className="contract-meta">
              <div>Valor: {fmtMoney(item.valor)}</div>
              <div>Faturamento Direto: {fmtMoney(item.faturamento_direto)}</div>
              <div>Status: {item.status || '-'}</div>
            </div>

            <div className="contract-actions">
              <button className="btn-secondary" onClick={() => setViewerId(item.id)}>Ler contrato</button>
              <button className="btn-small btn-edit" onClick={() => handleEdit(item)}>✏️</button>
              <button className="btn-small btn-delete" onClick={() => handleDelete(item.id)}>🗑️</button>
            </div>
          </div>
        ))}
      </div>

      {viewerContract && (
        <div className="contract-viewer">
          <div className="contract-viewer-header">
            <h3>{viewerContract.nome}</h3>
            <button className="btn-secondary" onClick={() => setViewerId(null)}>Fechar</button>
          </div>
          <input
            type="text"
            placeholder="Pesquisar no contrato..."
            value={viewerQuery}
            onChange={(e) => setViewerQuery(e.target.value)}
          />
          <div className="contract-viewer-content">{viewerText}</div>
        </div>
      )}
    </div>
  );
}
