import React, { useState, useMemo } from 'react';
import { useDataContext } from '../context/DataContext';
import { useAuthContext } from '../context/AuthContext';
import './AdminBudget.css';

export default function Measurements() {
  const {
    obras,
    obraAtivaId,
    all_orcamentos,
    all_contratos,
    all_medicoes,
    addMedicao,
    updateMedicao,
    deleteMedicao,
  } = useDataContext();
  const { currentUser } = useAuthContext();
  
  const isAdmin = currentUser?.role === 'admin';

  const obrasDisponiveis = useMemo(() => {
    if (currentUser?.role === 'admin') return obras;
    const permitidas = new Set((currentUser?.obra_ids || []).map(Number));
    return obras.filter(obra => permitidas.has(obra.id));
  }, [obras, currentUser]);

  const obraInicialId = obrasDisponiveis[0]?.id || obraAtivaId || obras[0]?.id || '';
  const [obraFiltroId, setObraFiltroId] = useState(String(obraInicialId));
  const [periodoMedicao, setPeriodoMedicao] = useState('');
  const [itemSearch, setItemSearch] = useState('');
  const [showMedicaoForm, setShowMedicaoForm] = useState(false);
  const [editingMedicaoId, setEditingMedicaoId] = useState(null);

  // Buscar contrato da obra
  const contratoObra = useMemo(() => {
    const obraId = Number(obraFiltroId);
    return (all_contratos || []).find(c => c.obra_id === obraId && c.tipo_contrato === 'principal');
  }, [all_contratos, obraFiltroId]);

  // Itens do orçamento da obra
  const orcamentosParaMedicao = useMemo(() => {
    const obraId = Number(obraFiltroId);
    const query = String(itemSearch || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

    return (all_orcamentos || [])
      .filter(item => item.obra_id === obraId)
      .filter(item => {
        if (!query) return true;
        const searchText = [
          item.nome,
          item.codigo,
          item.categoria,
        ].filter(Boolean).join(' ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        return searchText.includes(query);
      })
      .sort((a, b) => {
        const ordemA = Number(a.ordem_planilha || 0);
        const ordemB = Number(b.ordem_planilha || 0);
        if (ordemA && ordemB) return ordemA - ordemB;
        if (ordemA) return -1;
        if (ordemB) return 1;
        return 0;
      });
  }, [all_orcamentos, obraFiltroId, itemSearch]);

  // Medições da obra
  const medicoesObra = useMemo(() => {
    const obraId = Number(obraFiltroId);
    return (all_medicoes || []).filter(m => m.obra_id === obraId);
  }, [all_medicoes, obraFiltroId]);

  // Calcular total executado por item
  const medicoesPorItem = useMemo(() => {
    const map = {};
    medicoesObra.forEach(med => {
      if (!med.orcamento_item_id) return;
      if (!map[med.orcamento_item_id]) {
        map[med.orcamento_item_id] = {
          quantidade: 0,
          valor: 0,
        };
      }
      map[med.orcamento_item_id].quantidade += Number(med.quantidade_medida || 0);
      map[med.orcamento_item_id].valor += Number(med.valor_medido || 0);
    });
    return map;
  }, [medicoesObra]);

  // Totais
  const totaisMedicao = useMemo(() => {
    const previsto = orcamentosParaMedicao.reduce((sum, item) => {
      const valor = (Number(item.quantidade) || 0) * (Number(item.valor_unitario) || 0);
      return sum + valor;
    }, 0);

    const executado = Object.values(medicoesPorItem).reduce((sum, item) => {
      return sum + item.valor;
    }, 0);

    return {
      previsto,
      executado,
      saldo: previsto - executado,
      percentual: previsto > 0 ? (executado / previsto) * 100 : 0,
    };
  }, [orcamentosParaMedicao, medicoesPorItem]);

  const handleNovaMedicao = (orcamentoItem) => {
    const quantidadeExecutada = medicoesPorItem[orcamentoItem.id]?.quantidade || 0;
    const quantidadeRestante = (Number(orcamentoItem.quantidade) || 0) - quantidadeExecutada;

    if (quantidadeRestante <= 0) {
      alert('Este item já foi totalmente medido!');
      return;
    }

    const novoperiodo = periodoMedicao || new Date().toISOString().slice(0, 7);
    const quantidadeMedida = prompt(
      `Quantidade a medir:\n\n` +
      `Item: ${orcamentoItem.nome}\n` +
      `Previsto: ${Number(orcamentoItem.quantidade)}  ${orcamentoItem.unidade}\n` +
      `Executado: ${quantidadeExecutada.toFixed(2)} ${orcamentoItem.unidade}\n` +
      `Restante: ${quantidadeRestante.toFixed(2)} ${orcamentoItem.unidade}\n\n` +
      `Digite a quantidade medida neste período:`,
      quantidadeRestante.toFixed(2)
    );

    if (!quantidadeMedida || quantidadeMedida === '') return;

    const qtd = parseFloat(quantidadeMedida);
    if (isNaN(qtd) || qtd <= 0) {
      alert('Quantidade inválida!');
      return;
    }

    if (qtd > quantidadeRestante) {
      if (!confirm(`A quantidade informada (${qtd}) excede o restante (${quantidadeRestante.toFixed(2)}). Deseja continuar?`)) {
        return;
      }
    }

    const valorUnitario = Number(orcamentoItem.valor_unitario) || 0;
    const valorMedido = qtd * valorUnitario;

    const novaMedicao = {
      obra_id: Number(obraFiltroId),
      orcamento_item_id: orcamentoItem.id,
      item_codigo: orcamentoItem.codigo,
      item_nome: orcamentoItem.nome,
      periodo: novoperiodo,
      quantidade_prevista: Number(orcamentoItem.quantidade),
      quantidade_medida: qtd,
      unidade: orcamentoItem.unidade,
      valor_unitario: valorUnitario,
      valor_medido: valorMedido,
      observacao: '',
      status: 'aprovada',
      data_medicao: new Date().toISOString().split('T')[0],
    };

    try {
      addMedicao(novaMedicao);
      alert(`✅ Medição registrada com sucesso!\n\nValor: R$ ${valorMedido.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
    } catch (error) {
      alert('Erro ao registrar medição: ' + error.message);
    }
  };

  const handleDeleteMedicao = (medicao) => {
    if (!confirm(`Confirma exclusão da medição?\n\n${medicao.item_nome}\nPeríodo: ${medicao.periodo}\nQuantidade: ${medicao.quantidade_medida}`)) {
      return;
    }
    try {
      deleteMedicao(medicao.id);
      alert('Medição excluída!');
    } catch (error) {
      alert('Erro ao excluir: ' + error.message);
    }
  };

  const formatCurrency = (value) => {
    return Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  return (
    <div className="admin-budget-page">
      <div className="page-header">
        <h1>📐 Medição</h1>
        <p>Controle de medições e avanço físico da obra</p>
      </div>

      <div className="admin-budget-grid">
        {obrasDisponiveis.length === 0 ? (
          <div className="admin-card">
            <h2>Sem obras alocadas</h2>
            <p>Este usuário não possui obras alocadas pelo administrador.</p>
          </div>
        ) : (
          <>
            <div className="admin-card">
              <div className="budget-header-row">
                <h2>Itens do Orçamento</h2>
                <div className="budget-header-actions">
                  <select value={obraFiltroId} onChange={(e) => setObraFiltroId(e.target.value)}>
                    {obrasDisponiveis.map(obra => (
                      <option key={obra.id} value={obra.id}>{obra.codigo} - {obra.nome}</option>
                    ))}
                  </select>
                  <input
                    type="month"
                    value={periodoMedicao}
                    onChange={(e) => setPeriodoMedicao(e.target.value)}
                    placeholder="Período"
                    style={{ padding: '8px', fontSize: '14px' }}
                  />
                  <input
                    className="budget-search-input"
                    type="text"
                    value={itemSearch}
                    onChange={(e) => setItemSearch(e.target.value)}
                    placeholder="Buscar item..."
                  />
                </div>
              </div>

              {/* Cards de Resumo */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '12px',
                margin: '16px 0',
                padding: '12px',
                backgroundColor: '#f8f9fa',
                borderRadius: '8px'
              }}>
                <div style={{
                  padding: '12px',
                  backgroundColor: 'white',
                  borderRadius: '6px',
                  borderLeft: '4px solid #007bff',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                }}>
                  <div style={{ fontSize: '0.85em', color: '#666', marginBottom: '4px' }}>💰 Valor Previsto</div>
                  <div style={{ fontSize: '1.3em', fontWeight: 'bold', color: '#007bff' }}>
                    {formatCurrency(totaisMedicao.previsto)}
                  </div>
                </div>
                <div style={{
                  padding: '12px',
                  backgroundColor: 'white',
                  borderRadius: '6px',
                  borderLeft: '4px solid #28a745',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                }}>
                  <div style={{ fontSize: '0.85em', color: '#666', marginBottom: '4px' }}>✅ Valor Executado</div>
                  <div style={{ fontSize: '1.3em', fontWeight: 'bold', color: '#28a745' }}>
                    {formatCurrency(totaisMedicao.executado)}
                  </div>
                </div>
                <div style={{
                  padding: '12px',
                  backgroundColor: 'white',
                  borderRadius: '6px',
                  borderLeft: '4px solid #ffc107',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                }}>
                  <div style={{ fontSize: '0.85em', color: '#666', marginBottom: '4px' }}>📊 Saldo</div>
                  <div style={{ fontSize: '1.3em', fontWeight: 'bold', color: '#ffc107' }}>
                    {formatCurrency(totaisMedicao.saldo)}
                  </div>
                </div>
                <div style={{
                  padding: '12px',
                  backgroundColor: 'white',
                  borderRadius: '6px',
                  borderLeft: '4px solid #17a2b8',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                }}>
                  <div style={{ fontSize: '0.85em', color: '#666', marginBottom: '4px' }}>📈 Avanço Físico</div>
                  <div style={{ fontSize: '1.3em', fontWeight: 'bold', color: '#17a2b8' }}>
                    {totaisMedicao.percentual.toFixed(1)}%
                  </div>
                </div>
              </div>

              {/* Tabela de Itens */}
              <div className="budget-table-wrapper">
                <table className="budget-table">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>Descrição</th>
                      <th>Un</th>
                      <th>Previsto</th>
                      <th>Executado</th>
                      <th>Restante</th>
                      <th>Valor Unit.</th>
                      <th>Valor Previsto</th>
                      <th>Valor Executado</th>
                      <th>%</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orcamentosParaMedicao.length === 0 ? (
                      <tr>
                        <td colSpan="11" className="empty-row">Nenhum item encontrado no orçamento desta obra.</td>
                      </tr>
                    ) : (
                      orcamentosParaMedicao.map(item => {
                        const quantidadePrevista = Number(item.quantidade) || 0;
                        const valorUnitario = Number(item.valor_unitario) || 0;
                        const valorPrevisto = quantidadePrevista * valorUnitario;
                        
                        const medicaoItem = medicoesPorItem[item.id] || { quantidade: 0, valor: 0 };
                        const quantidadeExecutada = medicaoItem.quantidade;
                        const valorExecutado = medicaoItem.valor;
                        const quantidadeRestante = quantidadePrevista - quantidadeExecutada;
                        const percentualExecutado = quantidadePrevista > 0 ? (quantidadeExecutada / quantidadePrevista) * 100 : 0;

                        return (
                          <tr key={item.id} style={{ backgroundColor: percentualExecutado >= 100 ? '#e8f5e9' : 'white' }}>
                            <td>{item.codigo || '—'}</td>
                            <td className="descricao-cell">
                              <strong>{item.nome}</strong>
                              {item.categoria && <div style={{ fontSize: '0.85em', color: '#666' }}>{item.categoria}</div>}
                            </td>
                            <td>{item.unidade || 'un'}</td>
                            <td>{quantidadePrevista.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}</td>
                            <td style={{ color: '#28a745', fontWeight: 'bold' }}>
                              {quantidadeExecutada.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}
                            </td>
                            <td style={{ color: quantidadeRestante > 0 ? '#ffc107' : '#28a745' }}>
                              {quantidadeRestante.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}
                            </td>
                            <td>{formatCurrency(valorUnitario)}</td>
                            <td>{formatCurrency(valorPrevisto)}</td>
                            <td style={{ color: '#28a745', fontWeight: 'bold' }}>{formatCurrency(valorExecutado)}</td>
                            <td>
                              <span style={{
                                padding: '4px 8px',
                                borderRadius: '4px',
                                backgroundColor: percentualExecutado >= 100 ? '#28a745' : percentualExecutado >= 50 ? '#ffc107' : '#dc3545',
                                color: 'white',
                                fontSize: '0.85em',
                                fontWeight: 'bold'
                              }}>
                                {percentualExecutado.toFixed(0)}%
                              </span>
                            </td>
                            <td>
                              {quantidadeRestante > 0 && (
                                <button
                                  className="btn-small btn-primary"
                                  type="button"
                                  onClick={() => handleNovaMedicao(item)}
                                  title="Registrar medição"
                                >
                                  📐 Medir
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Histórico de Medições */}
            <div className="admin-card" style={{ marginTop: '20px' }}>
              <h2>📋 Histórico de Medições</h2>
              <div className="budget-table-wrapper">
                <table className="budget-table">
                  <thead>
                    <tr>
                      <th>Período</th>
                      <th>Data</th>
                      <th>Item</th>
                      <th>Quantidade</th>
                      <th>Un</th>
                      <th>Valor Unitário</th>
                      <th>Valor Total</th>
                      <th>Status</th>
                      {isAdmin && <th>Ações</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {medicoesObra.length === 0 ? (
                      <tr>
                        <td colSpan={isAdmin ? "9" : "8"} className="empty-row">Nenhuma medição registrada ainda.</td>
                      </tr>
                    ) : (
                      medicoesObra
                        .sort((a, b) => new Date(b.data_medicao || 0) - new Date(a.data_medicao || 0))
                        .map(med => (
                          <tr key={med.id}>
                            <td>{med.periodo || '—'}</td>
                            <td>{med.data_medicao ? new Date(med.data_medicao).toLocaleDateString('pt-BR') : '—'}</td>
                            <td>
                              <strong>{med.item_nome}</strong>
                              {med.item_codigo && <div style={{ fontSize: '0.85em', color: '#666' }}>{med.item_codigo}</div>}
                            </td>
                            <td>{Number(med.quantidade_medida || 0).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}</td>
                            <td>{med.unidade || 'un'}</td>
                            <td>{formatCurrency(med.valor_unitario)}</td>
                            <td style={{ fontWeight: 'bold', color: '#28a745' }}>{formatCurrency(med.valor_medido)}</td>
                            <td>
                              <span style={{
                                padding: '4px 8px',
                                borderRadius: '4px',
                                backgroundColor: med.status === 'aprovada' ? '#28a745' : '#ffc107',
                                color: 'white',
                                fontSize: '0.85em'
                              }}>
                                {med.status === 'aprovada' ? '✅ Aprovada' : '⏳ Pendente'}
                              </span>
                            </td>
                            {isAdmin && (
                              <td>
                                <button
                                  className="btn-small btn-delete"
                                  type="button"
                                  onClick={() => handleDeleteMedicao(med)}
                                >
                                  🗑️
                                </button>
                              </td>
                            )}
                          </tr>
                        ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
