import React, { useState, useMemo, useEffect } from 'react';
import { useDataContext } from '../context/DataContext';
import { useAuthContext } from '../context/AuthContext';
import './Stock.css';
import { downloadCsv } from '../utils/csv';

const normalizeSearchText = (value) => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .trim();

function StockMovementModal({ isOpen, onClose, onSubmit, materiais = [], equipamentos = [] }) {
  const [itemType, setItemType] = useState('material');
  const [movementType, setMovementType] = useState('saida');
  const [selectedItemId, setSelectedItemId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [responsavel, setResponsavel] = useState('');
  const [observacao, setObservacao] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(normalizeSearchText(searchTerm)), 150);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    if (!isOpen) return;
    setItemType('material');
    setMovementType('saida');
    setSelectedItemId('');
    setQuantity('1');
    setResponsavel('');
    setObservacao('');
    setSearchTerm('');
    setDebouncedSearch('');
  }, [isOpen]);

  const itemsSource = itemType === 'material' ? materiais : equipamentos;

  const filteredItems = useMemo(() => {
    return (itemsSource || []).filter((item) => {
      const matchesSearch = !debouncedSearch
        || normalizeSearchText(item.nome).includes(debouncedSearch)
        || normalizeSearchText(item.codigo).includes(debouncedSearch)
        || normalizeSearchText(item.categoria).includes(debouncedSearch)
        || normalizeSearchText(item.patrimonio).includes(debouncedSearch);

      if (!matchesSearch) return false;
      if (movementType !== 'saida') return true;

      return (Number(item.quantidade) || 0) > 0;
    });
  }, [itemsSource, debouncedSearch, movementType]);

  const selectedItem = useMemo(
    () => filteredItems.find((item) => Number(item.id) === Number(selectedItemId)) || null,
    [filteredItems, selectedItemId]
  );

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!selectedItemId) {
      alert('Selecione um item');
      return;
    }

    const quantidadeNumerica = Number(quantity) || 0;
    if (quantidadeNumerica <= 0) {
      alert('Informe uma quantidade válida');
      return;
    }

    const saldoAtual = Number(selectedItem?.quantidade) || 0;
    if (movementType === 'saida' && quantidadeNumerica > saldoAtual) {
      alert(`Quantidade indisponível. Saldo atual: ${saldoAtual}`);
      return;
    }

    onSubmit({
      kind: itemType,
      tipo: movementType,
      itemId: Number(selectedItemId),
      quantidade: quantidadeNumerica,
      responsavel: String(responsavel || '').trim(),
      observacao: String(observacao || '').trim(),
    });

    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content return-register-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Registrar movimentação de estoque</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="form-row-modal">
            <div className="form-group">
              <label>Tipo de item *</label>
              <select
                value={itemType}
                onChange={(e) => {
                  setItemType(e.target.value);
                  setSelectedItemId('');
                }}
                required
              >
                <option value="material">Material</option>
                <option value="equipamento">Equipamento</option>
              </select>
            </div>
            <div className="form-group">
              <label>Movimentação *</label>
              <select value={movementType} onChange={(e) => setMovementType(e.target.value)} required>
                <option value="saida">Saída</option>
                <option value="entrada">Entrada</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label>{itemType === 'material' ? 'Materiais' : 'Equipamentos'} *</label>
            <div className="search-product">
              <input
                type="text"
                placeholder={`Buscar por nome, código${itemType === 'equipamento' ? ', patrimônio' : ''} ou categoria`}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />

              <div className="table-container" style={{ maxHeight: '240px', overflowY: 'auto', marginTop: '8px' }}>
                <table className="movements-table">
                  <thead>
                    <tr>
                      <th>Selecionar</th>
                      <th>{itemType === 'material' ? 'Material' : 'Equipamento'}</th>
                      <th>Código</th>
                      {itemType === 'equipamento' && <th>Patrimônio</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredItems.length === 0 ? (
                      <tr>
                        <td colSpan={itemType === 'equipamento' ? 4 : 3}>Nenhum item encontrado</td>
                      </tr>
                    ) : (
                      filteredItems.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <input
                              type="radio"
                              name="selected-stock-item"
                              checked={Number(selectedItemId) === Number(item.id)}
                              onChange={() => setSelectedItemId(String(item.id))}
                            />
                          </td>
                          <td>{item.nome || '-'} (Estoque: {Number(item.quantidade) || 0})</td>
                          <td>{item.codigo || '-'}</td>
                          {itemType === 'equipamento' && <td>{item.patrimonio || '-'}</td>}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="form-row-modal">
            <div className="form-group">
              <label>Quantidade *</label>
              <input
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label>Responsável</label>
              <input
                type="text"
                value={responsavel}
                onChange={(e) => setResponsavel(e.target.value)}
                placeholder="Nome do responsável"
              />
            </div>
          </div>

          <div className="form-group">
            <label>Observações</label>
            <textarea
              rows="3"
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Informações adicionais"
            />
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn-primary">Registrar movimentação</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Stock({ mode = 'default' }) {
  const {
    produtos,
    equipamentos,
    addMovimentacao,
    addMovimentacaoEquipamento,
    deleteProdutosBulk,
    deleteEquipamentosBulk,
    movimentacoes,
    movimentacoes_equipamentos,
    orcamentos,
    all_produtos,
    all_equipamentos,
    obraAtiva,
  } = useDataContext();
  const { currentUser } = useAuthContext();
  const isFilialMode = mode === 'filial';
  const [showMovementModal, setShowMovementModal] = useState(false);
  const [success, setSuccess] = useState('');
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('all');
  const [itemType, setItemType] = useState('all');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim().toLowerCase()), 150);
    return () => clearTimeout(timer);
  }, [query]);

  const normalizeKey = (value) => String(value || '').trim().toLowerCase();

  const produtosSource = useMemo(() => {
    if (!isFilialMode) return produtos;
    return (all_produtos || []).filter((item) => item.scope === 'global' || item.obra_id === null);
  }, [isFilialMode, produtos, all_produtos]);

  const equipamentosSource = useMemo(() => {
    if (!isFilialMode) return equipamentos;
    return (all_equipamentos || []).filter((item) => item.scope === 'global' || item.obra_id === null);
  }, [isFilialMode, equipamentos, all_equipamentos]);

  const userVisibleItemKeys = useMemo(() => {
    if (isFilialMode) return null;
    if (currentUser?.role === 'admin') return null;

    const keys = new Set();

    movimentacoes
      .filter(m => m.tipo === 'entrada')
      .forEach((m) => {
        const produto = produtos.find(p => p.id === m.produto_id);
        if (!produto) return;
        const codigo = normalizeKey(produto.codigo);
        const nome = normalizeKey(produto.nome);
        if (codigo) keys.add(`material|codigo|${codigo}`);
        if (nome) keys.add(`material|nome|${nome}`);
      });

    orcamentos.forEach((item) => {
      const tipo = item.tipo === 'equipamento' ? 'equipamento' : 'material';
      const codigo = normalizeKey(item.codigo);
      const nome = normalizeKey(item.nome);
      if (codigo) keys.add(`${tipo}|codigo|${codigo}`);
      if (nome) keys.add(`${tipo}|nome|${nome}`);
    });

    movimentacoes_equipamentos.forEach((m) => {
      const equipamento = equipamentos.find(e => Number(e.id) === Number(m.equipamento_id));
      if (!equipamento) return;
      const codigo = normalizeKey(equipamento.codigo);
      const nome = normalizeKey(equipamento.nome);
      if (codigo) keys.add(`equipamento|codigo|${codigo}`);
      if (nome) keys.add(`equipamento|nome|${nome}`);
    });

    return keys;
  }, [isFilialMode, currentUser, movimentacoes, movimentacoes_equipamentos, produtos, equipamentos, orcamentos]);

  const estoqueItens = useMemo(() => {
    const materiais = produtosSource
      .filter((p) => p?.somente_pesquisa !== true)
      .map(p => ({
      ...p,
      itemTipo: 'material',
      localizacao: p.localizacao || '-',
      }));

    const ferramentas = equipamentosSource.map(e => ({
      ...e,
      itemTipo: 'equipamento',
      localizacao: '-',
    }));

    const itens = [...materiais, ...ferramentas];

    if (currentUser?.role === 'admin' || !userVisibleItemKeys) {
      return itens;
    }

    return itens.filter((item) => {
      const tipo = item.itemTipo === 'equipamento' ? 'equipamento' : 'material';
      const codigo = normalizeKey(item.codigo);
      const nome = normalizeKey(item.nome);
      return (codigo && userVisibleItemKeys.has(`${tipo}|codigo|${codigo}`))
        || (nome && userVisibleItemKeys.has(`${tipo}|nome|${nome}`));
    });
  }, [produtosSource, equipamentosSource, currentUser, userVisibleItemKeys]);

  const totalItems = estoqueItens.length;
  const unidadesEmEstoque = estoqueItens.reduce((sum, item) => sum + (Number(item.quantidade) || 0), 0);
  const valorTotal = estoqueItens.reduce((sum, item) => sum + ((Number(item.quantidade) || 0) * (Number(item.preco) || 0)), 0);
  const estoqueBaixo = estoqueItens.filter(item => Number(item.quantidade) <= (Number(item.minimo) || 0)).length;

  const categories = useMemo(() => {
    const setc = new Set(estoqueItens.map(item => item.categoria).filter(Boolean));
    return Array.from(setc);
  }, [estoqueItens]);

  const filtered = useMemo(() => estoqueItens.filter(item => {
    if (debouncedQuery) {
      const q = debouncedQuery;
      if (
        !(item.nome || '').toLowerCase().includes(q)
        && !(item.codigo || '').toLowerCase().includes(q)
        && !(item.localizacao || '').toLowerCase().includes(q)
      ) return false;
    }
    if (itemType !== 'all' && item.itemTipo !== itemType) return false;
    if (category && item.categoria !== category) return false;
    if (status === 'low' && Number(item.quantidade) > (Number(item.minimo) || 0)) return false;
    if (status === 'ok' && Number(item.quantidade) <= (Number(item.minimo) || 0)) return false;
    return true;
  }), [estoqueItens, debouncedQuery, itemType, category, status]);

  const filteredMateriais = filtered.filter(item => item.itemTipo === 'material');
  const filteredEquipamentos = filtered.filter(item => item.itemTipo === 'equipamento');

  const handleExportCsv = () => {
    const today = new Date();
    const dateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const rows = [[
      'Tipo',
      'Código',
      'Nome',
      'Categoria',
      'Localização',
      'Quantidade',
      'Unidade',
      'Mínimo',
      'Preço',
      'Valor Total'
    ]];

    filtered.forEach(item => {
      const quantidade = Number(item.quantidade) || 0;
      const preco = Number(item.preco) || 0;
      rows.push([
        item.itemTipo === 'equipamento' ? 'Equipamento' : 'Material',
        item.codigo || '',
        item.nome || '',
        item.categoria || '',
        item.localizacao || '-',
        quantidade,
        item.unidade || '',
        Number(item.minimo) || 0,
        preco.toFixed(2),
        (quantidade * preco).toFixed(2)
      ]);
    });

    downloadCsv(`lista_estoque_${dateStr}.csv`, rows);
  };

  const handleStockMovementSubmit = ({ kind, tipo, itemId, quantidade, responsavel, observacao }) => {
    try {
      if (kind === 'material') {
        addMovimentacao({
          tipo: tipo === 'entrada' ? 'entrada' : 'saida',
          produto_id: Number(itemId),
          quantidade: Number(quantidade),
          solicitante: responsavel,
          observacao,
          motivo: 'movimentacao_estoque',
        });
      } else {
        addMovimentacaoEquipamento({
          tipo: tipo === 'entrada' ? 'devolucao' : 'retirada',
          equipamento_id: Number(itemId),
          quantidade: Number(quantidade),
          responsavel,
          observacao,
        });
      }

      setSuccess('Movimentação registrada com sucesso!');
      setTimeout(() => setSuccess(''), 3000);
    } catch (error) {
      alert(error.message || 'Não foi possível registrar a movimentação');
    }
  };

  const handleDeleteAllMateriais = () => {
    if (!isFilialMode) return;

    const ids = (produtosSource || []).map((item) => Number(item.id)).filter((id) => id > 0);
    if (!ids.length) {
      alert('Não há materiais cadastrados para excluir.');
      return;
    }

    const confirmed = window.confirm(`Deseja realmente excluir TODOS os ${ids.length} materiais cadastrados neste almoxarifado?`);
    if (!confirmed) return;

    try {
      deleteProdutosBulk(ids);
      setSuccess(`${ids.length} material(is) excluído(s) com sucesso!`);
      setTimeout(() => setSuccess(''), 3000);
    } catch (error) {
      alert(error.message || 'Não foi possível excluir todos os materiais');
    }
  };

  const handleDeleteAllEquipamentos = () => {
    if (!isFilialMode) return;

    const ids = (equipamentosSource || []).map((item) => Number(item.id)).filter((id) => id > 0);
    if (!ids.length) {
      alert('Não há equipamentos cadastrados para excluir.');
      return;
    }

    const confirmed = window.confirm(`Deseja realmente excluir TODOS os ${ids.length} equipamentos cadastrados neste almoxarifado?`);
    if (!confirmed) return;

    try {
      deleteEquipamentosBulk(ids);
      setSuccess(`${ids.length} equipamento(s) excluído(s) com sucesso!`);
      setTimeout(() => setSuccess(''), 3000);
    } catch (error) {
      alert(error.message || 'Não foi possível excluir todos os equipamentos');
    }
  };

  const renderItemCard = (item) => (
    <div key={`${item.itemTipo}-${item.id}`} className={`product-card ${Number(item.quantidade) <= (Number(item.minimo) || 0) ? 'low' : ''}`}>
      <div className="product-left">
        <div className="product-name-row">
          <div className="product-name">{item.nome}</div>
          <span className={`item-type-badge ${item.itemTipo}`}>{item.itemTipo === 'equipamento' ? 'Equipamento' : 'Material'}</span>
        </div>
        <div className="product-meta">{item.codigo} • {item.categoria || '—'} • {item.localizacao || '—'}</div>
      </div>
      <div className="product-right">
        <div className="product-qty">{item.quantidade} {item.unidade || ''}</div>
        <div className="product-min">Mín: {item.minimo || 0}</div>
      </div>
    </div>
  );

  return (
    <div className="stock-page">
      <div className="stock-header">
        <div>
          <h1>Lista de Estoque</h1>
          <p className="page-subtitle">Visualização completa de todos os itens em estoque</p>
          {isFilialMode ? (
            <p className="obra-subtitle">Estoque central da filial (não vinculado ao estoque da obra)</p>
          ) : (
            <p className="obra-subtitle">Obra atual: {obraAtiva ? `${obraAtiva.codigo} - ${obraAtiva.nome}` : 'Sem obra selecionada'}</p>
          )}
        </div>
        {!isFilialMode && (
          <button className="btn-primary" onClick={() => setShowMovementModal(true)}>
            ↔️ Registrar movimentação
          </button>
        )}
      </div>

      {success && <div className="success-message">{success}</div>}

      {!isFilialMode && (
        <StockMovementModal
          isOpen={showMovementModal}
          onClose={() => setShowMovementModal(false)}
          onSubmit={handleStockMovementSubmit}
          materiais={produtosSource}
          equipamentos={equipamentosSource}
        />
      )}

      <div className="stats-row">
        <div className="stat-card">
          <div className="stat-title">Total de Itens</div>
          <div className="stat-value">{totalItems}</div>
        </div>

        <div className="stat-card">
          <div className="stat-title">Unidades em Estoque</div>
          <div className="stat-value">{unidadesEmEstoque}</div>
        </div>

        <div className="stat-card">
          <div className="stat-title">Valor Total</div>
          <div className="stat-value value-money">R$ {valorTotal.toFixed(2).replace('.', ',')}</div>
        </div>

        <div className="stat-card stat-low">
          <div className="stat-title">Estoque baixo</div>
          <div className="stat-value">{estoqueBaixo}</div>
        </div>
      </div>

      <div className="search-row">
        <div className="search-input">
          <input placeholder="Buscar por nome, código ou localização..." value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div className="search-controls">
          <select value={itemType} onChange={(e) => setItemType(e.target.value)}>
            <option value="all">Todos os tipos</option>
            <option value="material">Materiais</option>
            <option value="equipamento">Equipamentos</option>
          </select>
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">Todas as categorias</option>
            {categories.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">Todos</option>
            <option value="low">Estoque baixo</option>
            <option value="ok">Com estoque</option>
          </select>
          <button className="btn-secondary" onClick={handleExportCsv} title="Exportar lista filtrada em CSV">
            📥 Exportar CSV
          </button>
        </div>
      </div>

      <div className="product-list">
        {filtered.length === 0 ? (
          <div className="empty-state"><p>Nenhum item encontrado</p></div>
        ) : (
          <>
            {(itemType === 'all' || itemType === 'material') && (
              <div className="stock-section">
                <div className="history-header">
                  <h2>Materiais ({filteredMateriais.length})</h2>
                  {isFilialMode && (
                    <button className="btn-secondary" onClick={handleDeleteAllMateriais}>
                      🗑️ Excluir todos os materiais
                    </button>
                  )}
                </div>
                {filteredMateriais.length === 0 ? (
                  <div className="empty-state section-empty"><p>Nenhum material encontrado</p></div>
                ) : (
                  isFilialMode ? (
                    <div className="product-grid">
                      {filteredMateriais.map(renderItemCard)}
                    </div>
                  ) : (
                    <div className="movements-table-container">
                      <table className="movements-table">
                        <thead>
                          <tr>
                            <th>Código</th>
                            <th>Descrição</th>
                            <th>Categoria</th>
                            <th>Localização</th>
                            <th>Quantidade</th>
                            <th>Mínimo</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredMateriais.map((item) => {
                            const quantidade = Number(item.quantidade) || 0;
                            const minimo = Number(item.minimo) || 0;
                            const emBaixa = quantidade <= minimo;
                            return (
                              <tr key={`mat-${item.id}`}>
                                <td>{item.codigo || '-'}</td>
                                <td>{item.nome || '-'}</td>
                                <td>{item.categoria || '-'}</td>
                                <td>{item.localizacao || '-'}</td>
                                <td>{quantidade} {item.unidade || ''}</td>
                                <td>{minimo}</td>
                                <td>{emBaixa ? 'Estoque baixo' : 'Disponível'}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )
                )}
              </div>
            )}

            {(itemType === 'all' || itemType === 'equipamento') && (
              <div className="stock-section">
                <div className="history-header">
                  <h2>Equipamentos ({filteredEquipamentos.length})</h2>
                  {isFilialMode && (
                    <button className="btn-secondary" onClick={handleDeleteAllEquipamentos}>
                      🗑️ Excluir todos os equipamentos
                    </button>
                  )}
                </div>
                {filteredEquipamentos.length === 0 ? (
                  <div className="empty-state section-empty"><p>Nenhum equipamento encontrado</p></div>
                ) : (
                  isFilialMode ? (
                    <div className="product-grid">
                      {filteredEquipamentos.map(renderItemCard)}
                    </div>
                  ) : (
                    <div className="movements-table-container">
                      <table className="movements-table">
                        <thead>
                          <tr>
                            <th>Código</th>
                            <th>Descrição</th>
                            <th>Categoria</th>
                            <th>Patrimônio</th>
                            <th>Quantidade</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredEquipamentos.map((item) => {
                            const quantidade = Number(item.quantidade) || 0;
                            const statusEquip = quantidade > 0 ? 'Disponível' : 'Em uso';
                            return (
                              <tr key={`eqp-${item.id}`}>
                                <td>{item.codigo || '-'}</td>
                                <td>{item.nome || '-'}</td>
                                <td>{item.categoria || '-'}</td>
                                <td>{item.patrimonio || '-'}</td>
                                <td>{quantidade} {item.unidade || ''}</td>
                                <td>{statusEquip}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
