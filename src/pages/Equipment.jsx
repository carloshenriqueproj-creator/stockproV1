import React, { useMemo, useState, useEffect } from 'react';
import { useDataContext } from '../context/DataContext';
import EquipmentForm from '../components/EquipmentForm';
import './Movements.css';
import './Equipment.css';

const normalizeSearchText = (value) => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .trim();

const normalizeHeader = (value) => normalizeSearchText(value);

const EQUIPMENT_TEMPLATE_CSV = [
  'nome;codigo;patrimonio;categoria;marca;modelo;numero_serie;data_aquisicao;valor_aquisicao;vida_util_estimada;status;minimo;preco;descricao;unidade',
  'Furadeira de Impacto;EQ-001;PAT-000123;Elétrica;Bosch;GSB 13 RE;SN123456;2026-01-15;599,90;36 meses;Disponível;1;599,90;Ferramenta para perfuração;un',
].join('\r\n');

const decodeCsvBuffer = (buffer) => {
  const utf8Text = new TextDecoder('utf-8', { fatal: false }).decode(buffer);
  const utf8Corruption = (utf8Text.match(/�/g) || []).length;
  const latinText = new TextDecoder('windows-1252', { fatal: false }).decode(buffer);
  const latinCorruption = (latinText.match(/�/g) || []).length;
  return latinCorruption < utf8Corruption ? latinText : utf8Text;
};

const splitCsvLine = (line, delimiter = ',') => {
  const values = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === delimiter && !inQuotes) {
      values.push(cur);
      cur = '';
      continue;
    }
    cur += ch;
  }
  values.push(cur);
  return values;
};

const detectCsvDelimiter = (headerLine) => {
  const candidates = [';', ',', '\t', '|'];
  const header = String(headerLine || '').replace(/^\uFEFF/, '');

  let selected = ';';
  let maxCols = 0;

  candidates.forEach((delimiter) => {
    const cols = splitCsvLine(header, delimiter).length;
    if (cols > maxCols) {
      maxCols = cols;
      selected = delimiter;
    }
  });

  return selected;
};

const parseCsv = (text) => {
  const normalizedText = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (!normalizedText.trim()) return [];

  const firstLineEnd = normalizedText.indexOf('\n');
  const firstLine = (firstLineEnd >= 0 ? normalizedText.slice(0, firstLineEnd) : normalizedText).replace(/^\uFEFF/, '');
  const delimiter = detectCsvDelimiter(firstLine);

  const rows = [];
  let currentRow = [];
  let currentValue = '';
  let inQuotes = false;

  for (let i = 0; i < normalizedText.length; i++) {
    const ch = normalizedText[i];

    if (ch === '"') {
      if (inQuotes && normalizedText[i + 1] === '"') {
        currentValue += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (!inQuotes && ch === delimiter) {
      currentRow.push(currentValue);
      currentValue = '';
      continue;
    }

    if (!inQuotes && ch === '\n') {
      currentRow.push(currentValue);
      rows.push(currentRow);
      currentRow = [];
      currentValue = '';
      continue;
    }

    currentValue += ch;
  }

  currentRow.push(currentValue);
  rows.push(currentRow);

  const nonEmptyRows = rows.filter((row) => row.some((cell) => String(cell || '').trim() !== ''));
  if (!nonEmptyRows.length) return [];

  const header = nonEmptyRows[0].map((h) => String(h || '').replace(/^\uFEFF/, '').trim());
  const dataRows = nonEmptyRows.slice(1);

  return dataRows.map((cols) => {
    const item = {};
    for (let i = 0; i < header.length; i++) {
      item[header[i]] = cols[i] !== undefined ? String(cols[i]).trim() : '';
    }
    return item;
  });
};

const STATUS_OPTIONS = ['Disponível', 'Em uso', 'Em manutenção', 'Baixado'];

const deriveEquipmentStatus = (equipment) => {
  const currentStatus = String(equipment?.status || '').trim();
  if (currentStatus === 'Baixado' || currentStatus === 'Em manutenção') {
    return currentStatus;
  }

  const total = Number(equipment?.quantidade_total ?? equipment?.quantidade ?? 0) || 0;
  const disponivel = Number(equipment?.quantidade_disponivel ?? equipment?.quantidade ?? 0) || 0;

  if (total <= 0 && currentStatus === 'Baixado') return 'Baixado';
  if (disponivel <= 0) return 'Em uso';
  if (disponivel < total) return 'Em uso';
  return 'Disponível';
};

const formatCurrency = (value) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return '-';
  return number.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
};

const formatDate = (value) => {
  if (!value) return '-';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('pt-BR');
};

export function EquipmentMovementModal({
  isOpen,
  onClose,
  onSubmit,
  equipamentos,
  initialEquipmentId = '',
  initialMovementType = 'retirada',
  initialResponsavel = '',
}) {
  const [selectedEquipment, setSelectedEquipment] = useState('');
  const [movementType, setMovementType] = useState('retirada');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [responsavel, setResponsavel] = useState('');
  const [observation, setObservation] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(normalizeSearchText(searchTerm)), 150);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    if (!isOpen) return;

    setSearchTerm('');
    setMovementType(initialMovementType === 'devolucao' ? 'devolucao' : 'retirada');
    setResponsavel(String(initialResponsavel || ''));
    setObservation('');

    if (initialEquipmentId) {
      setSelectedEquipment(String(initialEquipmentId));
      setShowDropdown(false);
      return;
    }

    setSelectedEquipment('');
    setShowDropdown(true);
  }, [isOpen, initialEquipmentId, initialMovementType, initialResponsavel]);

  const indexedEquipments = useMemo(() => {
    return [...equipamentos]
      .sort((a, b) => String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR'))
      .map((equipamento) => ({
        ...equipamento,
        nomeNorm: normalizeSearchText(equipamento.nome),
        codigoNorm: normalizeSearchText(equipamento.codigo),
        patrimonioNorm: normalizeSearchText(equipamento.patrimonio),
        categoriaNorm: normalizeSearchText(equipamento.categoria),
      }));
  }, [equipamentos]);

  const categoryOptions = useMemo(() => {
    const uniqueCategories = new Set(
      indexedEquipments
        .map((item) => String(item.categoria || '').trim())
        .filter(Boolean)
    );

    return Array.from(uniqueCategories)
      .sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [indexedEquipments]);

  const filteredEquipments = useMemo(() => {
    const categoryFilterNorm = normalizeSearchText(categoryFilter);
    const hasCategoryFilter = !!categoryFilterNorm;
    const hasSearch = !!debouncedSearch;

    return indexedEquipments
      .filter((e) => {
        const categoryMatch = !hasCategoryFilter || e.categoriaNorm.includes(categoryFilterNorm);
        const searchMatch = !hasSearch
          || e.nomeNorm.includes(debouncedSearch)
          || e.codigoNorm.includes(debouncedSearch)
          || e.patrimonioNorm.includes(debouncedSearch)
          || e.categoriaNorm.includes(debouncedSearch);
        if (!(categoryMatch && searchMatch)) return false;
        if (movementType !== 'retirada') return true;
        return (Number(e.quantidade_disponivel ?? e.quantidade ?? 0) || 0) > 0;
      });
  }, [indexedEquipments, debouncedSearch, categoryFilter, movementType]);

  const selectedEquip = equipamentos.find(e => String(e.id) === String(selectedEquipment));

  const resetForm = () => {
    setSelectedEquipment('');
    setMovementType('retirada');
    setCategoryFilter('');
    setResponsavel('');
    setObservation('');
    setSearchTerm('');
    setShowDropdown(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const qty = 1;

    if (!selectedEquipment) {
      alert('Selecione um equipamento');
      return;
    }

    if (movementType === 'retirada' && selectedEquip && qty > selectedEquip.quantidade) {
      alert('Quantidade indisponível para retirada');
      return;
    }

    if (!String(responsavel || '').trim()) {
      alert('Informe o colaborador responsável pela retirada/devolução');
      return;
    }

    onSubmit({
      tipo: movementType,
      equipamento_id: Number(selectedEquipment),
      quantidade: qty,
      responsavel: responsavel.trim(),
      observacao: observation.trim(),
    });

    resetForm();
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={handleClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Nova Movimentação de Ferramenta</h2>
          <button className="modal-close" onClick={handleClose}>✕</button>
        </div>

        <div className="modal-tabs">
          <button
            className={`modal-tab ${movementType === 'retirada' ? 'active' : ''}`}
            onClick={() => setMovementType('retirada')}
            type="button"
          >
            ➖ Retirada
          </button>
          <button
            className={`modal-tab ${movementType === 'devolucao' ? 'active' : ''}`}
            onClick={() => setMovementType('devolucao')}
            type="button"
          >
            ➕ Devolução
          </button>
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Categoria (filtro)</label>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="">Todas</option>
              {categoryOptions.map((category) => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Ferramenta *</label>
            <div className={`search-product ${selectedEquipment ? 'has-selection' : ''}`}>
              <input
                type="text"
                placeholder="Buscar por nome, código ou patrimônio da ferramenta"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onFocus={() => setShowDropdown(true)}
                onBlur={() => setTimeout(() => setShowDropdown(false), 200)}
              />
              {showDropdown && (
                <small className="search-hint">
                  {`${filteredEquipments.length} item(ns) encontrado(s)`}
                </small>
              )}
              {showDropdown && (
                <div className="product-dropdown">
                  {filteredEquipments.length > 0 ? (
                    filteredEquipments.map(equipment => (
                      <div
                        key={equipment.id}
                        className="product-option"
                        onClick={() => {
                          setSelectedEquipment(String(equipment.id));
                          setSearchTerm('');
                          setShowDropdown(false);
                        }}
                      >
                        {equipment.nome} ({equipment.codigo}) (Estoque: {Number(equipment.quantidade_disponivel ?? equipment.quantidade ?? 0) || 0}) {equipment.patrimonio ? `• Patrimônio: ${equipment.patrimonio}` : ''} {equipment.categoria ? `• ${equipment.categoria}` : ''}
                      </div>
                    ))
                  ) : (
                    <div className="product-option disabled">Nenhuma ferramenta encontrada</div>
                  )}
                </div>
              )}

              {selectedEquipment && (
                <div
                  className="selected-product"
                  onClick={() => {
                    setSelectedEquipment('');
                    setSearchTerm('');
                    setShowDropdown(true);
                  }}
                  title="Clique para alterar a ferramenta"
                >
                  {selectedEquip ? `${selectedEquip.nome} (Estoque: ${Number(selectedEquip.quantidade_disponivel ?? selectedEquip.quantidade ?? 0) || 0})` : 'Ferramenta selecionada'}
                </div>
              )}
            </div>
            {!selectedEquipment && <input type="hidden" required />}
          </div>

          <div className="form-row-modal">
            <div className="form-group">
              <label>Colaborador responsável *</label>
              <input
                type="text"
                value={responsavel}
                onChange={(e) => setResponsavel(e.target.value)}
                placeholder="Nome do colaborador"
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label>Observações</label>
            <textarea
              value={observation}
              onChange={(e) => setObservation(e.target.value)}
              placeholder="Informações adicionais"
              rows="3"
            />
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={handleClose}>Cancelar</button>
            <button type="submit" className="btn-primary">Registrar</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EquipmentTransferModal({ isOpen, onClose, onSubmit, equipamentos, obras, movimentacoes = [] }) {
  const [selectedEquipmentIds, setSelectedEquipmentIds] = useState([]);
  const [movementDraft, setMovementDraft] = useState({ movementType: 'retirada', responsavel: '' });
  const [obraDestinoId, setObraDestinoId] = useState('');
  const [responsavel, setResponsavel] = useState('');
  const [observation, setObservation] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const MIN_SEARCH_CHARS = 2;

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(normalizeSearchText(searchTerm)), 150);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const indexedEquipments = useMemo(() => {
    return [...(equipamentos || [])]
      .sort((a, b) => String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR'))
      .map((equipamento) => ({
        ...equipamento,
        nomeNorm: normalizeSearchText(equipamento.nome),
        codigoNorm: normalizeSearchText(equipamento.codigo),
        patrimonioNorm: normalizeSearchText(equipamento.patrimonio),
        categoriaNorm: normalizeSearchText(equipamento.categoria),
      }));
  }, [equipamentos]);

  const canTransferEquipment = (equipment) => {
    const statusNorm = normalizeSearchText(equipment?.status || 'Disponível');
    const quantidadeDisponivel = Number(equipment?.quantidade_disponivel ?? equipment?.quantidade ?? 0) || 0;
    return statusNorm === 'disponivel' && quantidadeDisponivel > 0;
  };

  const blockedPatrimoniosByDestino = useMemo(() => {
    const destinoId = Number(obraDestinoId);
    if (!destinoId) return new Set();

    const idsAtivos = new Set(
      (movimentacoes || [])
        .filter((mov) => {
          if (mov?.tipo !== 'transferencia_filial_saida') return false;
          if (Number(mov?.obra_destino_id) !== destinoId) return false;
          const statusTransferencia = String(mov?.status_transferencia || '').trim().toLowerCase();
          return statusTransferencia === 'pendente_aceite' || statusTransferencia === 'aceito';
        })
        .map((mov) => Number(mov?.equipamento_id))
        .filter((id) => id > 0)
    );

    const patrimoniosBloqueados = new Set();
    (equipamentos || []).forEach((equip) => {
      if (!idsAtivos.has(Number(equip?.id))) return;
      const patrimonio = String(equip?.patrimonio || '').trim().toLowerCase();
      if (patrimonio) patrimoniosBloqueados.add(patrimonio);
    });

    return patrimoniosBloqueados;
  }, [obraDestinoId, movimentacoes, equipamentos]);

  const getTransferBlockingReason = (equipment) => {
    if (!obraDestinoId) return '';
    const patrimonio = String(equipment?.patrimonio || '').trim().toLowerCase();
    if (patrimonio && blockedPatrimoniosByDestino.has(patrimonio)) {
      return 'Patrimônio já transferido para esta obra';
    }
    return '';
  };

  const filteredEquipments = useMemo(() => {
    const baseList = !debouncedSearch || debouncedSearch.length < MIN_SEARCH_CHARS
      ? indexedEquipments
      : indexedEquipments.filter((e) => (
        e.nomeNorm.includes(debouncedSearch)
        || e.codigoNorm.includes(debouncedSearch)
        || e.patrimonioNorm.includes(debouncedSearch)
        || e.categoriaNorm.includes(debouncedSearch)
      ));

    return baseList
      .filter((equipment) => canTransferEquipment(equipment))
      .slice(0, 200);
  }, [indexedEquipments, debouncedSearch]);

  const resetForm = () => {
    setSelectedEquipmentIds([]);
    setObraDestinoId('');
    setResponsavel('');
    setObservation('');
    setSearchTerm('');
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!obraDestinoId) {
      alert('Selecione a obra de destino');
      return;
    }

    if (!selectedEquipmentIds.length) {
      alert('Selecione ao menos um equipamento para transferência');
      return;
    }

    const invalidEquipments = selectedEquipmentIds
      .map((equipmentId) => indexedEquipments.find((item) => Number(item.id) === Number(equipmentId)))
      .filter((item) => item && !canTransferEquipment(item));

    if (invalidEquipments.length > 0) {
      alert('Existem equipamentos selecionados sem saldo disponível para transferência');
      return;
    }

    const transferencias = [];

    for (const equipmentId of selectedEquipmentIds) {
      const equipamento = indexedEquipments.find((e) => Number(e.id) === Number(equipmentId));

      if (!equipamento) continue;

      transferencias.push({
        equipamento_id: Number(equipamentoId),
        quantidade: 1,
      });
    }

    if (!transferencias.length) {
      alert('Nenhum item válido para transferência');
      return;
    }

    onSubmit({
      obra_destino_id: Number(obraDestinoId),
      transferencias,
      responsavel: responsavel.trim(),
      observacao: observation.trim(),
    });

    resetForm();
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content return-register-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Registrar transferência de equipamentos</h2>
          <button className="modal-close" onClick={handleClose}>✕</button>
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Equipamentos da Filial *</label>
            <div className="search-product">
              <input
                type="text"
                placeholder="Buscar por nome, código, patrimônio ou categoria"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <small className="search-hint">
                {debouncedSearch.length < MIN_SEARCH_CHARS
                  ? `Mostrando lista completa. Digite ao menos ${MIN_SEARCH_CHARS} caracteres para filtrar.`
                  : `${filteredEquipments.length} item(ns) encontrado(s)`}
              </small>

              <div className="table-container" style={{ maxHeight: '260px', overflowY: 'auto', marginTop: '8px' }}>
                <table className="movements-table">
                  <thead>
                    <tr>
                      <th>Selecionar</th>
                      <th>Equipamento</th>
                      <th>Código</th>
                      <th>Patrimônio</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEquipments.length === 0 ? (
                      <tr>
                        <td colSpan={4}>Nenhum equipamento encontrado</td>
                      </tr>
                    ) : (
                      filteredEquipments.map((equipment) => {
                        const isSelected = selectedEquipmentIds.includes(Number(equipment.id));
                        const transferBlockingReason = getTransferBlockingReason(equipment);
                        const canTransfer = canTransferEquipment(equipment) && !transferBlockingReason;
                        return (
                          <tr key={equipment.id}>
                            <td>
                              <input
                                type="checkbox"
                                checked={isSelected}
                                disabled={!canTransfer}
                                title={canTransfer ? 'Selecionar equipamento' : (transferBlockingReason || 'Sem saldo disponível para transferência')}
                                onChange={() => {
                                  if (!canTransfer) return;
                                  const id = Number(equipment.id);
                                  if (isSelected) {
                                    setSelectedEquipmentIds((prev) => prev.filter((itemId) => Number(itemId) !== id));
                                  } else {
                                    setSelectedEquipmentIds((prev) => [...prev, id]);
                                  }
                                }}
                              />
                            </td>
                            <td>{equipment.nome || '-'} (Estoque: {Number(equipment.quantidade_disponivel ?? equipment.quantidade ?? 0) || 0})</td>
                            <td>{equipment.codigo || '-'}</td>
                            <td>
                              {equipment.patrimonio || '-'}
                              {transferBlockingReason ? (
                                <div style={{ fontSize: '11px', color: '#d9534f', marginTop: '2px' }}>
                                  {transferBlockingReason}
                                </div>
                              ) : null}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="form-row-modal">
            <div className="form-group">
              <label>Obra de destino *</label>
              <select
                value={obraDestinoId}
                onChange={(e) => setObraDestinoId(e.target.value)}
                required
              >
                <option value="">Selecione a obra</option>
                {obras.map((obra) => (
                  <option key={obra.id} value={obra.id}>{obra.codigo} - {obra.nome}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row-modal">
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
              value={observation}
              onChange={(e) => setObservation(e.target.value)}
              placeholder="Informações adicionais da transferência"
            />
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={handleClose}>Cancelar</button>
            <button type="submit" className="btn-primary">Transferir selecionados</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Equipment({ mode = 'default' }) {
  const {
    equipamentos,
    all_equipamentos,
    movimentacoes_equipamentos,
    all_movimentacoes_equipamentos,
    addEquipamento,
    addEquipamentosBulk,
    addMovimentacaoEquipamento,
    addTransferenciaEquipamentoFilial,
    acceptTransferenciaEquipamentoFilial,
    rejectTransferenciaEquipamentoFilial,
    updateEquipamento,
    deleteEquipamento,
    deleteEquipamentosBulk,
    obraAtiva,
    obras,
  } = useDataContext();

  const isFilialInventoryMode = mode === 'filial';
  const isFilialTransferMode = mode === 'filial-transfer-tools';
  const isFilialMode = isFilialInventoryMode || isFilialTransferMode;
  const [showCadastroForm, setShowCadastroForm] = useState(false);
  const [showTransferForm, setShowTransferForm] = useState(false);
  const [showMovementForm, setShowMovementForm] = useState(false);
  const [editingEquipmentId, setEditingEquipmentId] = useState(null);
  const [success, setSuccess] = useState('');
  const [filterType, setFilterType] = useState('');
  const [dateStart, setDateStart] = useState('');
  const [dateEnd, setDateEnd] = useState('');
  const [historyResponsavelFilter, setHistoryResponsavelFilter] = useState('');
  const [inventorySearch, setInventorySearch] = useState('');
  const [inventoryStatusFilter, setInventoryStatusFilter] = useState('');
  const [inventoryCategoryFilter, setInventoryCategoryFilter] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [selectedEquipmentIds, setSelectedEquipmentIds] = useState([]);
  const [movementDraft, setMovementDraft] = useState({ movementType: 'retirada', responsavel: '' });

  const equipamentosFilial = useMemo(() => {
    return (all_equipamentos || []).filter((item) => item.scope === 'global' || item.obra_id === null);
  }, [all_equipamentos]);

  const equipmentsSource = isFilialMode ? (equipamentosFilial || []) : (equipamentos || []);
  const movementsSource = isFilialTransferMode
    ? (all_movimentacoes_equipamentos || []).filter((item) => item.tipo === 'transferencia_filial_saida')
    : (isFilialMode ? (all_movimentacoes_equipamentos || []) : movimentacoes_equipamentos);

  const equipmentIdsSet = useMemo(
    () => new Set((equipmentsSource || []).map((item) => Number(item.id))),
    [equipmentsSource]
  );

  const equipmentMap = useMemo(() => {
    const map = {};
    (equipmentsSource || []).forEach(e => {
      map[e.id] = e;
    });
    return map;
  }, [equipmentsSource]);

  const equipmentLookupById = useMemo(() => {
    const map = new Map();
    [...(all_equipamentos || []), ...(equipmentsSource || [])].forEach((item) => {
      const id = Number(item?.id);
      if (id) map.set(id, item);
    });
    return map;
  }, [all_equipamentos, equipmentsSource]);

  const editingEquipment = useMemo(() => {
    if (editingEquipmentId === null || editingEquipmentId === undefined) return null;
    return (equipmentsSource || []).find((item) => Number(item.id) === Number(editingEquipmentId)) || null;
  }, [equipmentsSource, editingEquipmentId]);

  const handleCadastroSubmit = (data) => {
    try {
      if (editingEquipmentId) {
        updateEquipamento(Number(editingEquipmentId), data);
        setEditingEquipmentId(null);
        setShowCadastroForm(false);
        setSuccess('Ferramenta atualizada com sucesso!');
      } else {
        addEquipamento(isFilialMode ? { ...data, forceGlobal: true } : data);
        setShowCadastroForm(false);
        setSuccess('Ferramenta cadastrada com sucesso!');
      }
      setTimeout(() => setSuccess(''), 3000);
    } catch (error) {
      alert(error.message || 'Não foi possível salvar o cadastro da ferramenta');
    }
  };

  const handleEditEquipment = (id) => {
    setEditingEquipmentId(id);
    setShowCadastroForm(true);
  };

  const handleCancelCadastro = () => {
    setEditingEquipmentId(null);
    setShowCadastroForm(false);
  };

  const handleDeleteEquipment = (id) => {
    if (!window.confirm('Deseja realmente excluir este equipamento?')) return;

    try {
      deleteEquipamento(Number(id));
      if (Number(editingEquipmentId) === Number(id)) {
        setEditingEquipmentId(null);
        setShowCadastroForm(false);
      }
      setSuccess('Ferramenta excluída com sucesso!');
      setTimeout(() => setSuccess(''), 3000);
    } catch (error) {
      alert(error.message || 'Não foi possível excluir a ferramenta');
    }
  };

  const handleToggleCadastro = () => {
    if (showCadastroForm) {
      handleCancelCadastro();
      return;
    }
    setEditingEquipmentId(null);
    setShowCadastroForm(true);
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([`\uFEFF${EQUIPMENT_TEMPLATE_CSV}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'modelo_importacao_ferramentas_filial.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImportCsv = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.csv,text/csv';
    input.onchange = async (event) => {
      const file = event.target.files?.[0];
      if (!file) return;

      setIsImporting(true);
      try {
        const buffer = await file.arrayBuffer();
        const text = decodeCsvBuffer(buffer);
        const parsed = parseCsv(text);

        if (!parsed.length) {
          alert('CSV vazio ou inválido');
          return;
        }

        const success = [];
        const errors = [];

        parsed.forEach((row, index) => {
          try {
            const map = {};

            Object.keys(row).forEach((key) => {
              const nk = normalizeHeader(key);
              const value = row[key];

              if (['nome', 'name', 'equipamento', 'ferramenta', 'item'].includes(nk) && !String(map.nome || '').trim()) map.nome = value;
              else if (['codigo', 'code', 'sku'].includes(nk) && !String(map.codigo || '').trim()) map.codigo = value;
              else if (['patrimonio', 'asset', 'asset_id'].includes(nk) && !String(map.patrimonio || '').trim()) map.patrimonio = value;
              else if (['categoria', 'category', 'grupo'].includes(nk) && !String(map.categoria || '').trim()) map.categoria = value;
              else if (['marca', 'brand'].includes(nk) && !String(map.marca || '').trim()) map.marca = value;
              else if (['modelo', 'model'].includes(nk) && !String(map.modelo || '').trim()) map.modelo = value;
              else if (['numero_serie', 'numero serie', 'serial', 'serial_number'].includes(nk) && !String(map.numero_serie || '').trim()) map.numero_serie = value;
              else if (['data_aquisicao', 'data aquisicao', 'acquisition_date'].includes(nk) && !String(map.data_aquisicao || '').trim()) map.data_aquisicao = value;
              else if (['valor_aquisicao', 'valor aquisicao', 'acquisition_value'].includes(nk) && (map.valor_aquisicao === undefined || map.valor_aquisicao === null || map.valor_aquisicao === '')) map.valor_aquisicao = parseFloat(String(value).replace('.', '').replace(',', '.')) || 0;
              else if (['vida_util_estimada', 'vida util estimada', 'useful_life'].includes(nk) && !String(map.vida_util_estimada || '').trim()) map.vida_util_estimada = value;
              else if (['status', 'situacao', 'situation'].includes(nk) && !String(map.status || '').trim()) map.status = value;
              else if (['minimo', 'min', 'min_quantity'].includes(nk) && (map.minimo === undefined || map.minimo === null || map.minimo === '')) map.minimo = Number(String(value).replace(',', '.')) || 0;
              else if (['preco', 'price', 'valor'].includes(nk) && (map.preco === undefined || map.preco === null || map.preco === '')) map.preco = parseFloat(String(value).replace('.', '').replace(',', '.')) || 0;
              else if (['descricao', 'description', 'descricao_ferramenta'].includes(nk) && !String(map.descricao_ferramenta || '').trim()) map.descricao_ferramenta = value;
              else if (['unidade', 'unit', 'uom'].includes(nk) && !String(map.unidade || '').trim()) map.unidade = String(value || '').toLowerCase();
            });

            if (!String(map.nome || '').trim()) throw new Error('Nome é obrigatório');
            if (!String(map.codigo || '').trim()) throw new Error('Código é obrigatório');

            map.categoria = String(map.categoria || '').trim() || 'Equipamento';
            map.status = String(map.status || '').trim() || 'Disponível';
            map.unidade = String(map.unidade || '').trim() || 'un';
            map.quantidade_total = Number(map.quantidade_total ?? 0) || 0;
            map.quantidade_disponivel = Number(map.quantidade_disponivel ?? 0) || 0;
            map.quantidade = Number(map.quantidade_disponivel || 0);

            success.push(map);
          } catch (error) {
            errors.push(`Linha ${index + 2}: ${error.message}`);
          }
        });

        const importRows = [...success];
        let addedCount = 0;
        let updatedCount = 0;
        let ignoredCount = 0;

        const existingEquipments = isFilialMode
          ? (equipamentosFilial || [])
          : (all_equipamentos || []);

        const existingPatrimonios = new Set(
          existingEquipments
            .map((item) => String(item?.patrimonio || '').trim().toLowerCase())
            .filter(Boolean)
        );
        const existingByPatrimonio = new Map(
          existingEquipments
            .filter((item) => String(item?.patrimonio || '').trim())
            .map((item) => [String(item?.patrimonio || '').trim().toLowerCase(), item])
        );
        const importedByPatrimonio = new Map();

        importRows.forEach((item) => {
          const patrimonioNorm = String(item?.patrimonio || '').trim().toLowerCase();

          if (patrimonioNorm && existingByPatrimonio.has(patrimonioNorm)) {
            const existing = existingByPatrimonio.get(patrimonioNorm);
            try {
              updateEquipamento(Number(existing.id), {
                ...item,
                quantidade: existing.quantidade,
                quantidade_total: existing.quantidade_total,
                quantidade_disponivel: existing.quantidade_disponivel,
              });
              updatedCount += 1;
            } catch (error) {
              errors.push(`Patrimônio ${item.patrimonio}: ${error.message || 'falha ao atualizar item existente'}`);
            }
            return;
          }

          if (patrimonioNorm && importedByPatrimonio.has(patrimonioNorm)) {
            const imported = importedByPatrimonio.get(patrimonioNorm);
            try {
              updateEquipamento(Number(imported.id), {
                ...item,
                quantidade: imported.quantidade,
                quantidade_total: imported.quantidade_total,
                quantidade_disponivel: imported.quantidade_disponivel,
              });
              updatedCount += 1;
            } catch (error) {
              errors.push(`Patrimônio ${item.patrimonio}: ${error.message || 'falha ao atualizar item importado anteriormente'}`);
            }
            return;
          }

          try {
            const created = addEquipamento({
              ...item,
              forceGlobal: isFilialMode,
              allowDuplicateCode: true,
              bypassImportRestrictions: true,
            });
            addedCount += 1;
            if (patrimonioNorm) {
              importedByPatrimonio.set(patrimonioNorm, created);
              existingPatrimonios.add(patrimonioNorm);
              existingByPatrimonio.set(patrimonioNorm, created);
            }
          } catch (error) {
            errors.push(`Linha com código ${item.codigo || '-'}: ${error.message || 'falha ao importar item'}`);
          }
        });

        const resumo = [
          'Importação finalizada.',
          `Adicionados: ${addedCount}`,
          `Atualizados: ${updatedCount}`,
          `Ignorados: ${ignoredCount}`,
          `Erros: ${errors.length}`,
        ];

        if (errors.length) {
          const detalhes = errors.slice(0, 10).join('\n');
          alert(`${resumo.join('\n')}\n\nDetalhes:\n${detalhes}${errors.length > 10 ? '\n...' : ''}`);
        } else {
          alert(resumo.join('\n'));
        }
      } catch (error) {
        alert(error.message || 'Falha ao importar CSV de ferramentas');
      } finally {
        setIsImporting(false);
      }
    };
    input.click();
  };

  const filteredMovements = movementsSource.filter(m => {
    if (isFilialMode && !equipmentIdsSet.has(Number(m.equipamento_id))) {
      return false;
    }

    const responsavelNorm = normalizeSearchText(m?.responsavel || '');
    const responsavelFilterNorm = normalizeSearchText(historyResponsavelFilter);
    const responsavelMatch = !responsavelFilterNorm || responsavelNorm.includes(responsavelFilterNorm);
    if (!responsavelMatch) return false;

    const typeMatch = filterType === '' || m.tipo === filterType;
    if (!typeMatch) return false;

    if (dateStart || dateEnd) {
      const movDate = new Date(m.data);
      const startDate = dateStart ? new Date(dateStart) : null;
      const endDate = dateEnd ? new Date(dateEnd) : null;

      if (startDate && movDate < startDate) return false;
      if (endDate) {
        const endOfDay = new Date(endDate);
        endOfDay.setHours(23, 59, 59, 999);
        if (movDate > endOfDay) return false;
      }
    }

    return true;
  });

  const pendingFilialReceipts = useMemo(() => {
    if (isFilialMode || !obraAtiva?.id) return [];
    return (all_movimentacoes_equipamentos || [])
      .filter((movement) => (
        movement?.tipo === 'transferencia_filial_saida'
        && Number(movement?.obra_destino_id) === Number(obraAtiva.id)
        && movement?.status_transferencia === 'pendente_aceite'
      ))
      .sort((a, b) => new Date(b.data) - new Date(a.data));
  }, [isFilialMode, obraAtiva, all_movimentacoes_equipamentos]);

  const rejectedFilialReceipts = useMemo(() => {
    if (isFilialMode || !obraAtiva?.id) return [];
    return (all_movimentacoes_equipamentos || [])
      .filter((movement) => (
        movement?.tipo === 'transferencia_filial_saida'
        && Number(movement?.obra_destino_id) === Number(obraAtiva.id)
        && movement?.status_transferencia === 'recusado'
      ))
      .sort((a, b) => new Date(b.data_recusa || b.data) - new Date(a.data_recusa || a.data));
  }, [isFilialMode, obraAtiva, all_movimentacoes_equipamentos]);

  const filialTransferStatusByEquipmentId = useMemo(() => {
    if (!isFilialMode) return new Map();

    const latestByEquipment = new Map();

    (all_movimentacoes_equipamentos || [])
      .filter((movement) => movement?.tipo === 'transferencia_filial_saida')
      .forEach((movement) => {
        const equipmentId = Number(movement?.equipamento_id);
        if (!equipmentId) return;

        const timestamp = new Date(movement?.data).getTime() || 0;
        const previous = latestByEquipment.get(equipmentId);

        if (!previous || timestamp >= previous.timestamp) {
          latestByEquipment.set(equipmentId, { movement, timestamp });
        }
      });

    const statusMap = new Map();
    latestByEquipment.forEach(({ movement }, equipmentId) => {
      const transferStatus = String(movement?.status_transferencia || '').trim().toLowerCase();
      if (transferStatus === 'pendente_aceite' || transferStatus === 'aceito') {
        statusMap.set(equipmentId, 'Em uso');
      }
    });

    return statusMap;
  }, [isFilialMode, all_movimentacoes_equipamentos]);

  const sortedMovements = [...filteredMovements].sort((a, b) => new Date(b.data) - new Date(a.data));

  const pendingByCollaborator = useMemo(() => {
    if (isFilialMode) return [];

    const balanceByResponsavel = new Map();

    (movimentacoes_equipamentos || []).forEach((movement) => {
      if (movement?.tipo !== 'retirada' && movement?.tipo !== 'devolucao') return;

      const responsavel = String(movement?.responsavel || '').trim();
      if (!responsavel) return;

      const key = responsavel.toLowerCase();
      const current = balanceByResponsavel.get(key) || {
        responsavel,
        retiradas: 0,
        devolucoes: 0,
        equipmentBalance: new Map(),
      };

      const equipmentId = Number(movement?.equipamento_id || 0);
      const quantidade = Number(movement?.quantidade) || 0;
      if (movement.tipo === 'retirada') {
        current.retiradas += quantidade;
        if (equipmentId) {
          const balance = Number(current.equipmentBalance.get(equipmentId) || 0);
          current.equipmentBalance.set(equipmentId, balance + quantidade);
        }
      } else {
        current.devolucoes += quantidade;
        if (equipmentId) {
          const balance = Number(current.equipmentBalance.get(equipmentId) || 0);
          current.equipmentBalance.set(equipmentId, balance - quantidade);
        }
      }

      balanceByResponsavel.set(key, current);
    });

    return Array.from(balanceByResponsavel.values())
      .map((item) => ({
        ...item,
        pendentes: Math.max(0, item.retiradas - item.devolucoes),
        pendenciasEquipamentos: Array.from(item.equipmentBalance.entries())
          .map(([equipmentId, saldo]) => {
            const quantidadePendente = Number(saldo) || 0;
            if (quantidadePendente <= 0) return null;

            const equipment = equipmentLookupById.get(Number(equipmentId));
            return {
              equipmentId: Number(equipmentId),
              quantidade: quantidadePendente,
              nome: equipment?.nome || `Equipamento #${equipmentId}`,
              codigo: equipment?.codigo || '-',
              patrimonio: equipment?.patrimonio || '-',
            };
          })
          .filter(Boolean)
          .sort((a, b) => b.quantidade - a.quantidade || a.nome.localeCompare(b.nome, 'pt-BR')),
      }))
      .filter((item) => item.pendentes > 0)
      .sort((a, b) => b.pendentes - a.pendentes || a.responsavel.localeCompare(b.responsavel, 'pt-BR'));
  }, [isFilialMode, movimentacoes_equipamentos, equipmentLookupById]);

  const collaboratorControlKpis = useMemo(() => {
    const pendenciasTotal = pendingByCollaborator.reduce((acc, item) => acc + (Number(item.pendentes) || 0), 0);
    const colaboradoresPendentes = pendingByCollaborator.length;
    const maiorPendencia = pendingByCollaborator[0] || null;

    return {
      pendenciasTotal,
      colaboradoresPendentes,
      maiorPendencia,
    };
  }, [pendingByCollaborator]);

  const inventoryRows = useMemo(() => {
    return equipmentsSource.map((equipment) => {
      const quantidadeTotal = Number(equipment.quantidade_total ?? equipment.quantidade ?? 0) || 0;
      const quantidadeDisponivel = Number(equipment.quantidade_disponivel ?? equipment.quantidade ?? 0) || 0;
      const statusCalculado = deriveEquipmentStatus(equipment);
      const statusTransferenciaFilial = isFilialMode
        ? filialTransferStatusByEquipmentId.get(Number(equipment.id))
        : null;
      const status = statusTransferenciaFilial || statusCalculado;

      return {
        ...equipment,
        descricao_ferramenta: equipment.descricao_ferramenta || equipment.descricao || '',
        categoria: equipment.categoria || '-',
        marca: equipment.marca || '-',
        modelo: equipment.modelo || '-',
        numero_serie: equipment.numero_serie || '-',
        patrimonio: equipment.patrimonio || '-',
        data_aquisicao: equipment.data_aquisicao || '',
        valor_aquisicao: Number(equipment.valor_aquisicao ?? equipment.preco ?? 0) || 0,
        vida_util_estimada: equipment.vida_util_estimada || '-',
        local_armazenamento: equipment.local_armazenamento || 'obra',
        quantidade_total: quantidadeTotal,
        quantidade_disponivel: quantidadeDisponivel,
        status,
      };
    });
  }, [equipmentsSource, isFilialMode, filialTransferStatusByEquipmentId]);

  const inventoryCategories = useMemo(() => {
    const unique = new Set(inventoryRows.map((item) => String(item.categoria || '').trim()).filter(Boolean));
    return Array.from(unique).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [inventoryRows]);

  const filteredInventoryRows = useMemo(() => {
    const search = normalizeSearchText(inventorySearch);
    return inventoryRows.filter((item) => {
      const statusMatch = !inventoryStatusFilter || item.status === inventoryStatusFilter;
      const categoryMatch = !inventoryCategoryFilter || item.categoria === inventoryCategoryFilter;

      if (!statusMatch || !categoryMatch) return false;

      if (!search) return true;

      return [
        item.codigo,
        item.nome,
        item.descricao_ferramenta,
        item.categoria,
        item.marca,
        item.modelo,
        item.numero_serie,
        item.patrimonio,
        item.local_armazenamento,
        item.status,
      ].some((field) => normalizeSearchText(field).includes(search));
    });
  }, [inventoryRows, inventorySearch, inventoryStatusFilter, inventoryCategoryFilter]);

  useEffect(() => {
    const visibleIds = new Set(filteredInventoryRows.map((item) => Number(item.id)));
    setSelectedEquipmentIds((prev) => prev.filter((id) => visibleIds.has(Number(id))));
  }, [filteredInventoryRows]);

  const allVisibleSelected = useMemo(() => {
    if (!filteredInventoryRows.length) return false;
    return filteredInventoryRows.every((item) => selectedEquipmentIds.includes(Number(item.id)));
  }, [filteredInventoryRows, selectedEquipmentIds]);

  const inventoryKpis = useMemo(() => {
    return inventoryRows.reduce((acc, item) => {
      acc[item.status] = (acc[item.status] || 0) + 1;
      return acc;
    }, {
      Disponível: 0,
      'Em uso': 0,
      'Em manutenção': 0,
      Baixado: 0,
    });
  }, [inventoryRows]);

  const handleAcceptFilialReceipt = (movement) => {
    if (!movement?.id) return;

    const responsavel = window.prompt('Responsável pelo aceite:') || '';
    const observacao = window.prompt('Observação do aceite (opcional):') || '';

    try {
      acceptTransferenciaEquipamentoFilial({
        movimentacaoId: movement.id,
        responsavelRecebimento: responsavel,
        observacaoAceite: observacao,
      });
      setSuccess('Recebimento aceito e entrada aplicada no almoxarifado!');
      setTimeout(() => setSuccess(''), 3000);
    } catch (error) {
      alert(error.message || 'Não foi possível aceitar o recebimento');
    }
  };

  const handleRejectFilialReceipt = (movement) => {
    if (!movement?.id) return;

    const motivo = window.prompt('Motivo da recusa:') || '';

    try {
      rejectTransferenciaEquipamentoFilial({
        movimentacaoId: movement.id,
        motivoRecusa: motivo,
      });
      setSuccess('Recebimento recusado e equipamento estornado para a Filial!');
      setTimeout(() => setSuccess(''), 3000);
    } catch (error) {
      alert(error.message || 'Não foi possível recusar o recebimento');
    }
  };

  const handleToggleSelectEquipment = (id) => {
    const numericId = Number(id);
    setSelectedEquipmentIds((prev) => (
      prev.includes(numericId)
        ? prev.filter((itemId) => Number(itemId) !== numericId)
        : [...prev, numericId]
    ));
  };

  const handleToggleSelectAllEquipments = () => {
    if (allVisibleSelected) {
      setSelectedEquipmentIds([]);
      return;
    }
    setSelectedEquipmentIds(filteredInventoryRows.map((item) => Number(item.id)));
  };

  const handleDeleteSelectedEquipments = () => {
    if (!selectedEquipmentIds.length) return;
    if (!window.confirm(`Deseja realmente excluir ${selectedEquipmentIds.length} ferramenta(s) selecionada(s)?`)) return;

    try {
      deleteEquipamentosBulk(selectedEquipmentIds);
      if (editingEquipmentId !== null && selectedEquipmentIds.includes(Number(editingEquipmentId))) {
        setEditingEquipmentId(null);
        setShowCadastroForm(false);
      }
      setSelectedEquipmentIds([]);
      setSuccess(`${selectedEquipmentIds.length} ferramenta(s) excluída(s) com sucesso!`);
      setTimeout(() => setSuccess(''), 3000);
    } catch (error) {
      alert(error.message || 'Não foi possível excluir as ferramentas selecionadas');
    }
  };

  const handleEquipmentMovementSubmit = (data) => {
    try {
      addMovimentacaoEquipamento(data);
      setShowMovementForm(false);
      setMovementDraft({ movementType: 'retirada', responsavel: '' });
      setSuccess('Movimentação de ferramenta registrada com sucesso!');
      setTimeout(() => setSuccess(''), 3000);
    } catch (error) {
      alert(error.message || 'Não foi possível registrar a movimentação da ferramenta');
    }
  };

  const openMovementModal = ({ movementType = 'retirada', responsavel = '' } = {}) => {
    setMovementDraft({
      movementType: movementType === 'devolucao' ? 'devolucao' : 'retirada',
      responsavel: String(responsavel || '').trim(),
    });
    setShowMovementForm(true);
  };

  return (
    <div className="movements-page equipment-movements-page">
      <div className="movements-header">
        <div>
          <h1>Movimentações de Ferramentas</h1>
          <p className="page-subtitle">
            {isFilialTransferMode
              ? 'Registre transferências de equipamentos da Filial para as obras e acompanhe recebimentos'
              : isFilialMode
                ? 'Controle do estoque central da Filial (cadastro e importação independentes de obra)'
              : 'Registre retirada e devolução de equipamentos'}
          </p>
          <p className="obra-subtitle">
            {isFilialMode
              ? 'Módulo Filial: sem vínculo com obra para cadastro/importação.'
              : `Obra atual: ${obraAtiva ? `${obraAtiva.codigo} - ${obraAtiva.nome}` : 'Sem obra selecionada'}`}
          </p>
        </div>
        <div className="equipment-header-actions">
          {isFilialTransferMode ? (
            <button className="btn-primary" onClick={() => setShowTransferForm(true)}>
              ➕ Registrar transferência
            </button>
          ) : isFilialMode && (
            <>
              <button className="btn-secondary" onClick={handleDownloadTemplate}>
                ⬇️ Modelo CSV
              </button>
              <button className="btn-secondary" onClick={handleImportCsv} disabled={isImporting}>
                {isImporting ? '⏳ Importando...' : '📥 Importar CSV'}
              </button>

              <button className="btn-primary" onClick={handleToggleCadastro}>
                {showCadastroForm ? '✖ Cancelar Cadastro' : '➕ Cadastro'}
              </button>
            </>
          )}

          {!isFilialMode && (
            <>
              <button className="btn-secondary" onClick={() => openMovementModal()}>
                ↔️ Movimentações
              </button>
            </>
          )}
        </div>
      </div>

      {success && <div className="success-message">{success}</div>}

      {showCadastroForm && !isFilialTransferMode && (
        <div className="form-container">
          <h3>{editingEquipmentId ? 'Edição de Ferramenta / Equipamento' : 'Cadastro de Ferramenta / Equipamento'}</h3>
          <EquipmentForm
            onSubmit={handleCadastroSubmit}
            onCancel={handleCancelCadastro}
            initialData={editingEquipment}
          />
        </div>
      )}

      <div className="equipment-inventory">
        <div className="history-header">
          <h2>Inventário de Ferramentas</h2>
          <div className="history-filters">
            {isFilialMode && (
              <button
                className="btn-secondary"
                onClick={handleDeleteSelectedEquipments}
                disabled={!selectedEquipmentIds.length}
                title="Excluir ferramentas selecionadas"
              >
                🗑️ Excluir selecionados ({selectedEquipmentIds.length})
              </button>
            )}

            <input
              type="text"
              value={inventorySearch}
              onChange={(e) => setInventorySearch(e.target.value)}
              className="filter-select"
              placeholder="Buscar por código, descrição, série, patrimônio..."
            />

            <select
              value={inventoryCategoryFilter}
              onChange={(e) => setInventoryCategoryFilter(e.target.value)}
              className="filter-select"
            >
              <option value="">Todas as categorias</option>
              {inventoryCategories.map((category) => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>

            <select
              value={inventoryStatusFilter}
              onChange={(e) => setInventoryStatusFilter(e.target.value)}
              className="filter-select"
            >
              <option value="">Todos os status</option>
              {STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>{status}</option>
              ))}
            </select>

            <button
              className="btn-secondary"
              onClick={() => {
                setInventorySearch('');
                setInventoryCategoryFilter('');
                setInventoryStatusFilter('');
              }}
            >
              Limpar
            </button>
          </div>
        </div>

        <div className="equipment-kpi-grid">
          <div className="equipment-kpi-card status-disponivel"><span>Disponível</span><strong>{inventoryKpis['Disponível']}</strong></div>
          <div className="equipment-kpi-card status-uso"><span>Em uso</span><strong>{inventoryKpis['Em uso']}</strong></div>
          <div className="equipment-kpi-card status-manutencao"><span>Em manutenção</span><strong>{inventoryKpis['Em manutenção']}</strong></div>
          <div className="equipment-kpi-card status-baixado"><span>Baixado</span><strong>{inventoryKpis['Baixado']}</strong></div>
        </div>

        <div className="equipment-inventory-table-wrap">
          <table className="equipment-inventory-table">
            <thead>
              <tr>
                {isFilialMode && (
                  <th>
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={handleToggleSelectAllEquipments}
                      title="Selecionar todos"
                    />
                  </th>
                )}
                <th>Código</th>
                <th>Descrição da ferramenta</th>
                <th>Categoria</th>
                <th>Marca</th>
                <th>Modelo</th>
                <th>Número de série</th>
                <th>Patrimônio</th>
                <th>Data de aquisição</th>
                <th>Valor de aquisição</th>
                <th>Vida útil estimada</th>
                <th>Local de armazenamento</th>
                {!isFilialMode && <th>Qtd total</th>}
                {!isFilialMode && <th>Qtd disponível</th>}
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {filteredInventoryRows.length === 0 ? (
                <tr>
                  <td colSpan={isFilialMode ? 14 : 15} className="inventory-empty">Nenhuma ferramenta encontrada para os filtros aplicados.</td>
                </tr>
              ) : (
                filteredInventoryRows.map((item) => (
                  <tr key={item.id}>
                    {isFilialMode && (
                      <td>
                        <input
                          type="checkbox"
                          checked={selectedEquipmentIds.includes(Number(item.id))}
                          onChange={() => handleToggleSelectEquipment(item.id)}
                          title="Selecionar ferramenta"
                        />
                      </td>
                    )}
                    <td className="codigo">{item.codigo || '-'}</td>
                    <td>
                      <div className="inventory-description">
                        <strong>{item.nome || '-'}</strong>
                        <span>{item.descricao_ferramenta || '-'}</span>
                      </div>
                    </td>
                    <td>{item.categoria}</td>
                    <td>{item.marca}</td>
                    <td>{item.modelo}</td>
                    <td>{item.numero_serie}</td>
                    <td>{item.patrimonio}</td>
                    <td>{formatDate(item.data_aquisicao)}</td>
                    <td>{formatCurrency(item.valor_aquisicao)}</td>
                    <td>{item.vida_util_estimada}</td>
                    <td>{item.local_armazenamento}</td>
                    {!isFilialMode && <td>{item.quantidade_total}</td>}
                    {!isFilialMode && <td>{item.quantidade_disponivel}</td>}
                    <td>
                      <span className={`inventory-status-badge status-${normalizeSearchText(item.status).replace(/\s+/g, '-')}`}>
                        {item.status}
                      </span>
                    </td>
                    <td>
                      <div className="inventory-actions">
                        <button
                          type="button"
                          className="btn-secondary inventory-action-btn"
                          onClick={() => handleEditEquipment(item.id)}
                        >
                          ✏️ Editar
                        </button>
                        <button
                          type="button"
                          className="btn-secondary inventory-action-btn"
                          onClick={() => handleDeleteEquipment(item.id)}
                        >
                          🗑️ Excluir
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {!isFilialMode && pendingFilialReceipts.length > 0 && (
        <div className="movements-history">
          <div className="history-header">
            <h2>Recebimentos pendentes da Filial</h2>
          </div>

          <div className="movements-list">
            <table className="movements-table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Ferramenta</th>
                  <th>Código</th>
                  <th>Quantidade</th>
                  <th>Responsável (envio)</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {pendingFilialReceipts.map((movement) => {
                  const equipment = all_equipamentos.find((item) => Number(item.id) === Number(movement.equipamento_id));
                  return (
                    <tr key={`pending-aceite-${movement.id}`}>
                      <td className="data">{new Date(movement.data).toLocaleString('pt-BR')}</td>
                      <td className="produto">{equipment?.nome || 'Equipamento removido'}</td>
                      <td className="codigo">{equipment?.codigo || '-'}</td>
                      <td className="quantidade entrada">+{movement.quantidade}</td>
                      <td>{movement.responsavel || '-'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <button
                            type="button"
                            className="btn-secondary"
                            onClick={() => handleAcceptFilialReceipt(movement)}
                          >
                            Dar aceite
                          </button>
                          <button
                            type="button"
                            className="btn-secondary"
                            onClick={() => handleRejectFilialReceipt(movement)}
                          >
                            Recusar
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!isFilialMode && rejectedFilialReceipts.length > 0 && (
        <div className="movements-history">
          <div className="history-header">
            <h2>Transferências recusadas da Filial</h2>
          </div>

          <div className="movements-list">
            <table className="movements-table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Ferramenta</th>
                  <th>Código</th>
                  <th>Quantidade</th>
                  <th>Responsável (envio)</th>
                  <th>Motivo da recusa</th>
                </tr>
              </thead>
              <tbody>
                {rejectedFilialReceipts.map((movement) => {
                  const equipment = all_equipamentos.find((item) => Number(item.id) === Number(movement.equipamento_id));
                  return (
                    <tr key={`rejected-aceite-${movement.id}`}>
                      <td className="data">{new Date(movement.data_recusa || movement.data).toLocaleString('pt-BR')}</td>
                      <td className="produto">{equipment?.nome || 'Equipamento removido'}</td>
                      <td className="codigo">{equipment?.codigo || '-'}</td>
                      <td className="quantidade saida">-{movement.quantidade}</td>
                      <td>{movement.responsavel || '-'}</td>
                      <td>{movement.motivo_recusa || '-'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!isFilialMode && pendingByCollaborator.length > 0 && (
        <div className="movements-history">
          <div className="history-header">
            <h2>Pendências de devolução por colaborador</h2>
          </div>

          <div className="equipment-kpi-grid" style={{ marginBottom: '12px' }}>
            <div className="equipment-kpi-card status-uso">
              <span>Colaboradores pendentes</span>
              <strong>{collaboratorControlKpis.colaboradoresPendentes}</strong>
            </div>
            <div className="equipment-kpi-card status-manutencao">
              <span>Ferramentas pendentes</span>
              <strong>{collaboratorControlKpis.pendenciasTotal}</strong>
            </div>
            <div className="equipment-kpi-card status-baixado">
              <span>Maior pendência</span>
              <strong>
                {collaboratorControlKpis.maiorPendencia
                  ? `${collaboratorControlKpis.maiorPendencia.responsavel} (${collaboratorControlKpis.maiorPendencia.pendentes})`
                  : '-'}
              </strong>
            </div>
          </div>

          <div className="movements-list">
            <table className="movements-table">
              <thead>
                <tr>
                  <th>Colaborador</th>
                  <th>Retiradas</th>
                  <th>Devoluções</th>
                  <th>Pendentes</th>
                  <th>Equipamentos pendentes</th>
                  <th>Ação rápida</th>
                </tr>
              </thead>
              <tbody>
                {pendingByCollaborator.map((item) => (
                  <tr key={`pend-colab-${item.responsavel.toLowerCase()}`}>
                    <td>{item.responsavel}</td>
                    <td>{item.retiradas}</td>
                    <td>{item.devolucoes}</td>
                    <td className="quantidade saida">{item.pendentes}</td>
                    <td>
                      {item.pendenciasEquipamentos?.length
                        ? item.pendenciasEquipamentos
                          .map((equip) => `${equip.nome} (${equip.codigo} | PAT: ${equip.patrimonio}) x${equip.quantidade}`)
                          .join(' • ')
                        : '-'}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => openMovementModal({ movementType: 'devolucao', responsavel: item.responsavel })}
                      >
                        Registrar devolução
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="movements-history">
        <div className="history-header">
          <h2>Histórico de Movimentações</h2>
          <div className="history-filters">
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="filter-select"
            >
              <option value="">Todos os tipos</option>
              <option value="retirada">Retirada</option>
              <option value="devolucao">Devolução</option>
              <option value="transferencia_filial_saida">Transferência para obra</option>
              <option value="transferencia_filial_recebimento">Recebimento da Filial</option>
            </select>

            <input
              type="date"
              value={dateStart}
              onChange={(e) => setDateStart(e.target.value)}
              className="filter-select"
              title="Data inicial"
            />

            <input
              type="date"
              value={dateEnd}
              onChange={(e) => setDateEnd(e.target.value)}
              className="filter-select"
              title="Data final"
            />

            <input
              type="text"
              value={historyResponsavelFilter}
              onChange={(e) => setHistoryResponsavelFilter(e.target.value)}
              className="filter-select"
              placeholder="Filtrar por colaborador"
            />

            <button
              className="btn-secondary"
              onClick={() => {
                setFilterType('');
                setDateStart('');
                setDateEnd('');
                setHistoryResponsavelFilter('');
              }}
            >
              Limpar
            </button>
          </div>
        </div>

        <div className="movements-list">
          {sortedMovements.length === 0 ? (
            <div className="empty-state">
              <p>Sem movimentações de ferramentas registradas</p>
            </div>
          ) : (
            <table className="movements-table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Tipo</th>
                  <th>Ferramenta</th>
                  <th>Código</th>
                  <th>Patrimônio</th>
                  <th>Quantidade</th>
                  <th>Responsável</th>
                  <th>Observação</th>
                  <th>Obra destino</th>
                </tr>
              </thead>
              <tbody>
                {sortedMovements.map(movement => {
                  const equipment = equipmentMap[movement.equipamento_id];
                  const isEntry = movement.tipo === 'devolucao' || movement.tipo === 'transferencia_filial_recebimento';
                  const typeClass = isEntry ? 'entrada' : 'saida';
                  const typeLabel = movement.tipo === 'devolucao'
                    ? 'Devolução'
                    : movement.tipo === 'retirada'
                      ? 'Retirada'
                      : movement.tipo === 'transferencia_filial_saida'
                        ? 'Transferência para obra'
                        : movement.tipo === 'transferencia_filial_recebimento'
                          ? 'Recebimento da Filial'
                          : movement.tipo;
                  const obraDestino = movement.obra_destino_id
                    ? (obras || []).find((obra) => Number(obra.id) === Number(movement.obra_destino_id))
                    : null;

                  return (
                    <tr
                      key={movement.id}
                      className={isEntry ? 'movement-entrada' : 'movement-saida'}
                    >
                      <td className="data">{new Date(movement.data).toLocaleString('pt-BR')}</td>
                      <td className="tipo">{typeLabel}</td>
                      <td className="produto">{equipment?.nome || 'Equipamento removido'}</td>
                      <td className="codigo">{equipment?.codigo || '-'}</td>
                      <td>{equipment?.patrimonio || '-'}</td>
                      <td className={`quantidade ${typeClass}`}>
                        {isEntry ? '+' : '-'}{movement.quantidade}
                      </td>
                      <td>{movement.responsavel || '-'}</td>
                      <td className="observacao">{movement.observacao || '-'}</td>
                      <td>{obraDestino ? `${obraDestino.codigo} - ${obraDestino.nome}` : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {isFilialTransferMode && (
        <EquipmentTransferModal
          isOpen={showTransferForm}
          onClose={() => setShowTransferForm(false)}
          equipamentos={equipamentosFilial}
          obras={obras}
          movimentacoes={all_movimentacoes_equipamentos}
          onSubmit={(payload) => {
            try {
              const transferencias = Array.isArray(payload?.transferencias)
                ? payload.transferencias
                : [];

              if (!transferencias.length) {
                throw new Error('Nenhum equipamento selecionado para transferência');
              }

              transferencias.forEach((item) => {
                addTransferenciaEquipamentoFilial({
                  equipamento_id: Number(item.equipamento_id),
                  obra_destino_id: Number(payload.obra_destino_id),
                  quantidade: Number(item.quantidade),
                  responsavel: payload.responsavel,
                  observacao: payload.observacao,
                });
              });

              setSuccess(`Transferência registrada com sucesso para ${transferencias.length} item(ns)!`);
              setTimeout(() => setSuccess(''), 3000);
              setShowTransferForm(false);
            } catch (error) {
              alert(error.message || 'Não foi possível registrar a transferência de equipamento');
            }
          }}
        />
      )}

      {!isFilialMode && (
        <EquipmentMovementModal
          isOpen={showMovementForm}
          onClose={() => {
            setShowMovementForm(false);
            setMovementDraft({ movementType: 'retirada', responsavel: '' });
          }}
          onSubmit={handleEquipmentMovementSubmit}
          equipamentos={equipmentsSource}
          initialMovementType={movementDraft.movementType}
          initialResponsavel={movementDraft.responsavel}
        />
      )}
    </div>
  );
}
