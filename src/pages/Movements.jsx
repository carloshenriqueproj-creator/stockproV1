import React, { useMemo, useState, useEffect } from 'react';
import { useDataContext } from '../context/DataContext';
import './Movements.css';

const normalizeSearchText = (value) => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .trim();

const RETURN_ITEM_STATES = [
  'Boa',
  'Com avaria',
  'Necessita manutenção',
  'Inoperante',
];

const getMovementTypeLabel = (tipo) => {
  if (tipo === 'entrada') return '📥 Entrada';
  if (tipo === 'saida') return '📤 Saída';
  if (tipo === 'transferencia') return '🔄 Transferência';
  if (tipo === 'retorno_obra_filial') return '🏢 Retorno para Filial';
  return '—';
};

function MovementModal({ isOpen, onClose, onSubmit, produtos, obras, obraAtivaId, showReturnToFilialOption = false }) {
  const [selectedProduct, setSelectedProduct] = useState('');
  const [movementType, setMovementType] = useState('entrada');
  const [obraDestinoId, setObraDestinoId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [solicitante, setSolicitante] = useState('');
  const [observation, setObservation] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const MIN_SEARCH_CHARS = 2;

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(normalizeSearchText(searchTerm)), 150);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const indexedProducts = useMemo(() => {
    return [...produtos]
      .sort((a, b) => String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR'))
      .map((produto) => ({
        ...produto,
        nomeNorm: normalizeSearchText(produto.nome),
        codigoNorm: normalizeSearchText(produto.codigo),
        categoriaNorm: normalizeSearchText(produto.categoria),
      }));
  }, [produtos]);

  const shouldRestrictToAvailable = movementType === 'saida' || reason === 'transferencia' || reason === 'retorno_filial';

  const filteredProducts = useMemo(() => {
    const hasSearch = Boolean(debouncedSearch) && debouncedSearch.length >= MIN_SEARCH_CHARS;

    return indexedProducts
      .filter((p) => {
        const matchesSearch = !hasSearch
          || p.nomeNorm.includes(debouncedSearch)
          || p.codigoNorm.includes(debouncedSearch)
          || p.categoriaNorm.includes(debouncedSearch);
        if (!matchesSearch) return false;
        if (!shouldRestrictToAvailable) return true;
        return (Number(p.quantidade) || 0) > 0;
      })
      .slice(0, 120);
  }, [indexedProducts, debouncedSearch, shouldRestrictToAvailable]);

  const selectedProd = produtos.find(p => p.id === parseInt(selectedProduct));

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedProduct || !quantity || !reason) {
      alert('Preencha todos os campos obrigatórios');
      return;
    }
    if (reason === 'transferencia' && !obraDestinoId) {
      alert('Selecione a obra de destino para transferência');
      return;
    }

    const quantidadeNumerica = Number(quantity) || 0;
    if ((movementType === 'saida' || reason === 'transferencia' || reason === 'retorno_filial') && selectedProd) {
      const saldoAtual = Number(selectedProd.quantidade) || 0;
      if (quantidadeNumerica > saldoAtual) {
        alert(`Quantidade indisponível. Saldo atual: ${saldoAtual}`);
        return;
      }
    }

    const tipoFinal = reason === 'transferencia' ? 'transferencia' : movementType;

    onSubmit({
      tipo: tipoFinal,
      produto_id: parseInt(selectedProduct),
      quantidade: parseInt(quantity),
      motivo: reason,
      solicitante,
      observacao: observation,
      obra_destino_id: reason === 'transferencia' ? parseInt(obraDestinoId) : undefined,
    });
    setSelectedProduct('');
    setQuantity('');
    setReason('');
    setSolicitante('');
    setObservation('');
    setSearchTerm('');
    setShowDropdown(false);
    setMovementType('entrada');
    setObraDestinoId('');
  };

  if (!isOpen) return null;

  // Reset states when modal closes
  const handleClose = () => {
    setSelectedProduct('');
    setQuantity('');
    setReason('');
    setSolicitante('');
    setObservation('');
    setSearchTerm('');
    setShowDropdown(false);
    setMovementType('entrada');
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={handleClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Nova Movimentação</h2>
          <button className="modal-close" onClick={handleClose}>✕</button>
        </div>

        <div className="modal-tabs">
          <button
            className={`modal-tab ${movementType === 'entrada' ? 'active' : ''}`}
            onClick={() => { setMovementType('entrada'); setReason(''); setObraDestinoId(''); }}
          >
            ➕ Entrada
          </button>
          <button
            className={`modal-tab ${movementType === 'saida' ? 'active' : ''}`}
            onClick={() => { setMovementType('saida'); setReason(''); setObraDestinoId(''); }}
          >
            ➖ Saída
          </button>
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Produto *</label>
            <div className={`search-product ${selectedProduct ? 'has-selection' : ''}`}>
              <input
                type="text"
                placeholder="Buscar por nome ou código do material"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onFocus={() => setShowDropdown(true)}
                onBlur={() => setTimeout(() => setShowDropdown(false), 200)}
              />
              {showDropdown && (
                <small className="search-hint">
                  {debouncedSearch.length < MIN_SEARCH_CHARS
                    ? `Mostrando ${filteredProducts.length} item(ns). Digite ao menos ${MIN_SEARCH_CHARS} caracteres para refinar.`
                    : `${filteredProducts.length} item(ns) encontrado(s)`}
                </small>
              )}
              {showDropdown && (
                <div className="product-dropdown">
                  {filteredProducts.length > 0 ? (
                    filteredProducts.map(p => (
                      <div
                        key={p.id}
                        className="product-option"
                        onClick={() => {
                          setSelectedProduct(p.id);
                          setSearchTerm('');
                          setShowDropdown(false);
                        }}
                      >
                        {p.nome} ({p.codigo}) (Estoque: {Number(p.quantidade) || 0}) {p.categoria ? `• ${p.categoria}` : ''}
                      </div>
                    ))
                  ) : (
                    <div className="product-option disabled">Nenhum produto encontrado para os filtros atuais</div>
                  )}
                </div>
              )}
              {selectedProduct && (
                <div 
                  className="selected-product"
                  onClick={() => {
                    setSelectedProduct('');
                    setSearchTerm('');
                    setShowDropdown(true);
                  }}
                  title="Clique para alterar o produto"
                >
                  {selectedProd ? `${selectedProd.nome} (Estoque: ${Number(selectedProd.quantidade) || 0})` : 'Produto selecionado'}
                </div>
              )}
            </div>
            {!selectedProduct && <input type="hidden" required />}
          </div>

          <div className="form-row-modal">
            <div className="form-group">
              <label>Quantidade *</label>
              <input
                type="number"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="1"
                min="1"
                required
              />
            </div>
            <div className="form-group">
              <label>Motivo *</label>
              <select value={reason} onChange={(e) => {
                setReason(e.target.value);
                if (e.target.value !== 'transferencia') setObraDestinoId('');
              }} required>
                <option value="">Selecione</option>
                <option value="compra">Compra</option>
                <option value="devolucao">Devolução</option>
                <option value="ajuste">Ajuste</option>
                <option value="obra">Obra</option>
                <option value="transferencia">🔄 Transferência</option>
                {showReturnToFilialOption && <option value="retorno_filial">🏢 Retorno para Filial</option>}
                <option value="outro">Outro</option>
              </select>
            </div>
          </div>

          {reason === 'transferencia' && (
            <div className="form-group">
              <label>Obra de destino *</label>
              <select
                value={obraDestinoId}
                onChange={(e) => setObraDestinoId(e.target.value)}
                required
              >
                <option value="">Selecione a obra</option>
                {obras
                  .filter((obra) => obra.id !== obraAtivaId)
                  .map((obra) => (
                    <option key={obra.id} value={obra.id}>
                      {obra.codigo} - {obra.nome}
                    </option>
                  ))}
              </select>
            </div>
          )}

          {movementType === 'saida' && (
            <div className="form-group">
              <label>Solicitante</label>
              <input
                type="text"
                value={solicitante}
                onChange={(e) => setSolicitante(e.target.value)}
                placeholder="Nome do solicitante"
              />
            </div>
          )}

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

function ReturnDecisionModal({
  isOpen,
  type,
  item,
  values,
  error,
  onChange,
  onClose,
  onConfirm,
}) {
  if (!isOpen || !item) return null;

  const isAccept = type === 'accept';
  const title = isAccept ? 'Confirmar aceite de retorno' : 'Confirmar recusa de retorno';
  const submitLabel = isAccept ? 'Confirmar aceite' : 'Confirmar recusa';

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content return-action-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{title}</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <form className="modal-form" onSubmit={onConfirm}>
          <div className="return-action-summary">
            <strong>{item.produto_nome || 'Material'}</strong>
            <span>Quantidade: {item.quantidade}</span>
          </div>

          {isAccept ? (
            <>
              <div className="form-group">
                <label>Quantidade recebida</label>
                <input
                  type="number"
                  min="0"
                  max={item.quantidade}
                  value={values.quantidadeRecebida}
                  onChange={(e) => onChange('quantidadeRecebida', e.target.value)}
                  placeholder="Informe a quantidade recebida"
                />
                <small className="search-hint">Enviado: {item.quantidade} unidade(s)</small>
              </div>
              <div className="form-group">
                <label>Responsável pelo recebimento</label>
                <input
                  type="text"
                  value={values.responsavel}
                  onChange={(e) => onChange('responsavel', e.target.value)}
                  placeholder="Informe o responsável"
                />
              </div>
              <div className="form-group">
                <label>Observações do aceite</label>
                <textarea
                  rows="3"
                  value={values.observacao}
                  onChange={(e) => onChange('observacao', e.target.value)}
                  placeholder="Observações da conferência e entrada"
                />
              </div>
            </>
          ) : (
            <>
              <div className="form-group">
                <label>Motivo da recusa</label>
                <textarea
                  rows="3"
                  value={values.motivo}
                  onChange={(e) => onChange('motivo', e.target.value)}
                  placeholder="Informe o motivo da recusa"
                />
              </div>
              <div className="return-action-warning">
                Ao recusar, o saldo será estornado para a obra de origem.
              </div>
            </>
          )}

          {error ? <div className="return-action-error">{error}</div> : null}

          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
            <button type="submit" className={isAccept ? 'btn-primary' : 'btn-danger'}>{submitLabel}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ReturnResultModal({ isOpen, title, message, onClose }) {
  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content return-result-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{title}</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-form">
          <p className="return-result-message">{message}</p>
          <div className="modal-footer">
            <button type="button" className="btn-primary" onClick={onClose}>Fechar</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ReturnRegisterModal({
  isOpen,
  onClose,
  onSubmit,
  returnForm,
  obras,
  allProdutos,
}) {
  const defaultFormState = {
    data_retorno: new Date().toISOString().slice(0, 10),
    obra_origem_id: '',
    produto_origem_id: '',
    quantidade: '',
    responsavel_devolucao: '',
    responsavel_recebimento: '',
    estado_item: 'Boa',
    observacao: '',
  };

  const [draftForm, setDraftForm] = useState(returnForm || defaultFormState);
  const [materialSearchTerm, setMaterialSearchTerm] = useState('');
  const [debouncedMaterialSearch, setDebouncedMaterialSearch] = useState('');
  const [showMaterialDropdown, setShowMaterialDropdown] = useState(false);
  const MIN_SEARCH_CHARS = 2;

  useEffect(() => {
    if (isOpen) {
      setDraftForm(returnForm || defaultFormState);
      setMaterialSearchTerm('');
      setDebouncedMaterialSearch('');
      setShowMaterialDropdown(false);
    }
  }, [isOpen, returnForm]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedMaterialSearch(normalizeSearchText(materialSearchTerm)), 150);
    return () => clearTimeout(timer);
  }, [materialSearchTerm]);

  const productsByOriginWork = useMemo(() => {
    const obraId = Number(draftForm.obra_origem_id);
    if (!obraId) return [];

    return (allProdutos || [])
      .filter((item) => Number(item.obra_id) === obraId)
      .sort((a, b) => String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR'));
  }, [allProdutos, draftForm.obra_origem_id]);

  const selectedReturnProduct = useMemo(() => {
    const productId = Number(draftForm.produto_origem_id);
    if (!productId) return null;
    return productsByOriginWork.find((item) => Number(item.id) === productId) || null;
  }, [productsByOriginWork, draftForm.produto_origem_id]);

  const indexedOriginProducts = useMemo(() => {
    return productsByOriginWork.map((produto) => ({
      ...produto,
      nomeNorm: normalizeSearchText(produto.nome),
      codigoNorm: normalizeSearchText(produto.codigo),
    }));
  }, [productsByOriginWork]);

  const filteredOriginProducts = useMemo(() => {
    if (!debouncedMaterialSearch || debouncedMaterialSearch.length < MIN_SEARCH_CHARS) {
      return [];
    }

    return indexedOriginProducts
      .filter((p) => p.nomeNorm.includes(debouncedMaterialSearch) || p.codigoNorm.includes(debouncedMaterialSearch))
      .slice(0, 120);
  }, [indexedOriginProducts, debouncedMaterialSearch]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(draftForm);
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content return-register-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Registrar retorno da obra para filial</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="form-row-modal">
            <div className="form-group">
              <label>Data do retorno *</label>
              <input
                type="date"
                value={draftForm.data_retorno}
                onChange={(e) => setDraftForm((prev) => ({ ...prev, data_retorno: e.target.value }))}
                required
              />
            </div>
            <div className="form-group">
              <label>Obra de origem *</label>
              <select
                value={draftForm.obra_origem_id}
                onChange={(e) => setDraftForm((prev) => ({ ...prev, obra_origem_id: e.target.value, produto_origem_id: '' }))}
                required
              >
                <option value="">Selecione a obra</option>
                {obras.map((obra) => (
                  <option key={obra.id} value={obra.id}>{obra.codigo} - {obra.nome}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label>Material da obra (código + descrição) *</label>
            <div className={`search-product ${draftForm.produto_origem_id ? 'has-selection' : ''}`}>
              <input
                type="text"
                placeholder={draftForm.obra_origem_id ? 'Digite nome ou código do material' : 'Selecione primeiro a obra de origem'}
                value={materialSearchTerm}
                onChange={(e) => setMaterialSearchTerm(e.target.value)}
                onFocus={() => setShowMaterialDropdown(true)}
                onBlur={() => setTimeout(() => setShowMaterialDropdown(false), 200)}
                disabled={!draftForm.obra_origem_id}
              />
              {showMaterialDropdown && draftForm.obra_origem_id && (
                <small className="search-hint">
                  {debouncedMaterialSearch.length < MIN_SEARCH_CHARS
                    ? `Digite ao menos ${MIN_SEARCH_CHARS} caracteres para buscar`
                    : `${filteredOriginProducts.length} item(ns) encontrado(s)`}
                </small>
              )}

              {showMaterialDropdown && draftForm.obra_origem_id && (
                <div className="product-dropdown">
                  {debouncedMaterialSearch.length < MIN_SEARCH_CHARS ? (
                    <div className="product-option disabled">Informe nome ou código</div>
                  ) : filteredOriginProducts.length > 0 ? (
                    filteredOriginProducts.map((item) => (
                      <div
                        key={item.id}
                        className="product-option"
                        onClick={() => {
                          setDraftForm((prev) => ({ ...prev, produto_origem_id: item.id }));
                          setMaterialSearchTerm('');
                          setShowMaterialDropdown(false);
                        }}
                      >
                        {item.codigo} - {item.nome} (saldo obra: {item.quantidade})
                      </div>
                    ))
                  ) : (
                    <div className="product-option disabled">Nenhum material encontrado para a obra selecionada</div>
                  )}
                </div>
              )}

              {draftForm.produto_origem_id && (
                <div
                  className="selected-product"
                  onClick={() => {
                    setDraftForm((prev) => ({ ...prev, produto_origem_id: '' }));
                    setMaterialSearchTerm('');
                    setShowMaterialDropdown(true);
                  }}
                  title="Clique para alterar o material"
                >
                  {selectedReturnProduct ? `${selectedReturnProduct.codigo} - ${selectedReturnProduct.nome}` : 'Material selecionado'}
                </div>
              )}
            </div>
            {!draftForm.produto_origem_id && <input type="hidden" required />}
          </div>

          <div className="form-row-modal">
            <div className="form-group">
              <label>Código</label>
              <input type="text" value={selectedReturnProduct?.codigo || ''} readOnly />
            </div>
            <div className="form-group">
              <label>Descrição</label>
              <input type="text" value={selectedReturnProduct?.nome || ''} readOnly />
            </div>
          </div>

          <div className="form-row-modal">
            <div className="form-group">
              <label>Responsável pela devolução</label>
              <input
                type="text"
                value={draftForm.responsavel_devolucao}
                onChange={(e) => setDraftForm((prev) => ({ ...prev, responsavel_devolucao: e.target.value }))}
              />
            </div>
            <div className="form-group">
              <label>Responsável pelo recebimento</label>
              <input
                type="text"
                value={draftForm.responsavel_recebimento}
                onChange={(e) => setDraftForm((prev) => ({ ...prev, responsavel_recebimento: e.target.value }))}
              />
            </div>
          </div>

          <div className="form-row-modal">
            <div className="form-group">
              <label>Estado *</label>
              <select
                value={draftForm.estado_item}
                onChange={(e) => setDraftForm((prev) => ({ ...prev, estado_item: e.target.value }))}
                required
              >
                {RETURN_ITEM_STATES.map((state) => (
                  <option key={state} value={state}>{state}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Quantidade retornada *</label>
              <input
                type="number"
                min="1"
                value={draftForm.quantidade}
                onChange={(e) => setDraftForm((prev) => ({ ...prev, quantidade: e.target.value }))}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label>Observações</label>
            <textarea
              rows="3"
              value={draftForm.observacao}
              onChange={(e) => setDraftForm((prev) => ({ ...prev, observacao: e.target.value }))}
              placeholder="Danos, falta de peças, limpeza necessária, ocorrências na obra..."
            />
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn-primary">Registrar retorno</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function TransferRegisterModal({
  isOpen,
  onClose,
  onSubmit,
  transferForm,
  produtos,
  obras,
}) {
  const defaultTransferForm = {
    produto_id: '',
    obra_destino_id: '',
    quantidade: '',
    solicitante: '',
    observacao: '',
  };

  const [draftForm, setDraftForm] = useState(transferForm || defaultTransferForm);
  const [materialSearchTerm, setMaterialSearchTerm] = useState('');
  const [debouncedMaterialSearch, setDebouncedMaterialSearch] = useState('');
  const [showMaterialDropdown, setShowMaterialDropdown] = useState(false);
  const MIN_SEARCH_CHARS = 2;

  useEffect(() => {
    if (isOpen) {
      setDraftForm(transferForm || defaultTransferForm);
      setMaterialSearchTerm('');
      setDebouncedMaterialSearch('');
      setShowMaterialDropdown(false);
    }
  }, [isOpen, transferForm]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedMaterialSearch(normalizeSearchText(materialSearchTerm)), 150);
    return () => clearTimeout(timer);
  }, [materialSearchTerm]);

  const indexedProducts = useMemo(() => {
    return [...(produtos || [])]
      .sort((a, b) => String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR'))
      .map((produto) => ({
        ...produto,
        nomeNorm: normalizeSearchText(produto.nome),
        codigoNorm: normalizeSearchText(produto.codigo),
        categoriaNorm: normalizeSearchText(produto.categoria),
      }));
  }, [produtos]);

  const filteredProducts = useMemo(() => {
    if (!debouncedMaterialSearch || debouncedMaterialSearch.length < MIN_SEARCH_CHARS) {
      return [];
    }

    return indexedProducts
      .filter((p) => (
        (p.nomeNorm.includes(debouncedMaterialSearch)
        || p.codigoNorm.includes(debouncedMaterialSearch)
        || p.categoriaNorm.includes(debouncedMaterialSearch))
        && (Number(p.quantidade) || 0) > 0
      ))
      .slice(0, 120);
  }, [indexedProducts, debouncedMaterialSearch]);

  const selectedProduct = useMemo(
    () => indexedProducts.find((p) => Number(p.id) === Number(draftForm.produto_id)) || null,
    [indexedProducts, draftForm.produto_id]
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(draftForm);
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content return-register-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Registrar transferência de materiais</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Material da Filial (código + descrição) *</label>
            <div className={`search-product ${draftForm.produto_id ? 'has-selection' : ''}`}>
              <input
                type="text"
                placeholder="Digite nome ou código do material"
                value={materialSearchTerm}
                onChange={(e) => setMaterialSearchTerm(e.target.value)}
                onFocus={() => setShowMaterialDropdown(true)}
                onBlur={() => setTimeout(() => setShowMaterialDropdown(false), 200)}
              />

              {showMaterialDropdown && (
                <small className="search-hint">
                  {debouncedMaterialSearch.length < MIN_SEARCH_CHARS
                    ? `Digite ao menos ${MIN_SEARCH_CHARS} caracteres para buscar`
                    : `${filteredProducts.length} item(ns) encontrado(s)`}
                </small>
              )}

              {showMaterialDropdown && (
                <div className="product-dropdown">
                  {debouncedMaterialSearch.length < MIN_SEARCH_CHARS ? (
                    <div className="product-option disabled">Informe nome, código ou categoria</div>
                  ) : filteredProducts.length > 0 ? (
                    filteredProducts.map((item) => (
                      <div
                        key={item.id}
                        className="product-option"
                        onClick={() => {
                          setDraftForm((prev) => ({ ...prev, produto_id: item.id }));
                          setMaterialSearchTerm('');
                          setShowMaterialDropdown(false);
                        }}
                      >
                        {item.codigo} - {item.nome} (Estoque: {Number(item.quantidade) || 0})
                      </div>
                    ))
                  ) : (
                    <div className="product-option disabled">Nenhum material encontrado</div>
                  )}
                </div>
              )}

              {draftForm.produto_id && (
                <div
                  className="selected-product"
                  onClick={() => {
                    setDraftForm((prev) => ({ ...prev, produto_id: '' }));
                    setMaterialSearchTerm('');
                    setShowMaterialDropdown(true);
                  }}
                  title="Clique para alterar o material"
                >
                  {selectedProduct
                    ? `${selectedProduct.codigo} - ${selectedProduct.nome} (Estoque: ${Number(selectedProduct.quantidade) || 0})`
                    : 'Material selecionado'}
                </div>
              )}
            </div>
            {!draftForm.produto_id && <input type="hidden" required />}
          </div>

          <div className="form-row-modal">
            <div className="form-group">
              <label>Saldo atual na Filial</label>
              <input type="text" value={selectedProduct ? String(selectedProduct.quantidade || 0) : ''} readOnly />
            </div>
            <div className="form-group">
              <label>Obra de destino *</label>
              <select
                value={draftForm.obra_destino_id}
                onChange={(e) => setDraftForm((prev) => ({ ...prev, obra_destino_id: e.target.value }))}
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
              <label>Quantidade transferida *</label>
              <input
                type="number"
                min="1"
                value={draftForm.quantidade}
                onChange={(e) => setDraftForm((prev) => ({ ...prev, quantidade: e.target.value }))}
                required
              />
            </div>
            <div className="form-group">
              <label>Solicitante</label>
              <input
                type="text"
                value={draftForm.solicitante}
                onChange={(e) => setDraftForm((prev) => ({ ...prev, solicitante: e.target.value }))}
                placeholder="Nome do solicitante"
              />
            </div>
          </div>

          <div className="form-group">
            <label>Observações</label>
            <textarea
              rows="3"
              value={draftForm.observacao}
              onChange={(e) => setDraftForm((prev) => ({ ...prev, observacao: e.target.value }))}
              placeholder="Informações adicionais da transferência"
            />
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn-primary">Registrar transferência</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Movements({ mode = 'default' }) {
  const {
    produtos,
    all_produtos,
    movimentacoes,
    all_movimentacoes,
    addMovimentacao,
    addRetornoObraFilial,
    acceptRetornoObraFilial,
    rejectRetornoObraFilial,
    acceptTransferenciaMaterialFilial,
    rejectTransferenciaMaterialFilial,
    obraAtiva,
    obras,
  } = useDataContext();
  const isFilialReturnsMode = mode === 'filial-returns';
  const isFilialTransferMode = mode === 'filial-transfer-materials';
  const isFilialMode = mode === 'filial' || mode === 'filial-transfer-materials' || isFilialReturnsMode;
  const currentObraId = Number(obraAtiva?.id || 0);
  const productsSource = isFilialMode
    ? (all_produtos || []).filter((item) => item.scope === 'global' || item.obra_id === null)
    : produtos;
  const movementSearchProductsSource = useMemo(() => {
    const base = Array.isArray(productsSource) ? productsSource : [];
    const searchableOnly = (all_produtos || []).filter((item) => item?.somente_pesquisa === true);

    const map = new Map();
    [...base, ...searchableOnly].forEach((item) => {
      const id = Number(item?.id);
      if (!id) return;
      if (!map.has(id)) map.set(id, item);
    });

    return Array.from(map.values());
  }, [productsSource, all_produtos]);
  const movementsSource = isFilialMode
    ? (all_movimentacoes || []).filter((item) => item.obra_id === null)
    : (all_movimentacoes || []).filter((item) => (
      Number(item.obra_id) === currentObraId
      || (item.tipo === 'transferencia' && Number(item.obra_destino_id) === currentObraId)
    ));
  const [showModal, setShowModal] = useState(false);
  const [showTransferRegisterModal, setShowTransferRegisterModal] = useState(false);
  const [showReturnRegisterModal, setShowReturnRegisterModal] = useState(false);
  const [success, setSuccess] = useState('');
  const [filterType, setFilterType] = useState('');
  const [dateStart, setDateStart] = useState('');
  const [dateEnd, setDateEnd] = useState('');
  const [returnActionModal, setReturnActionModal] = useState({
    isOpen: false,
    type: 'accept',
    item: null,
    values: {
      responsavel: '',
      observacao: '',
      motivo: '',
      quantidadeRecebida: '',
    },
    error: '',
  });
  const [returnResultModal, setReturnResultModal] = useState({
    isOpen: false,
    title: '',
    message: '',
  });
  const [transferForm, setTransferForm] = useState({
    produto_id: '',
    obra_destino_id: '',
    quantidade: '',
    solicitante: '',
    observacao: '',
  });
  const [returnFilterState, setReturnFilterState] = useState('');
  const [returnFilterObra, setReturnFilterObra] = useState('');
  const [returnForm, setReturnForm] = useState(() => ({
    data_retorno: new Date().toISOString().slice(0, 10),
    obra_origem_id: '',
    produto_origem_id: '',
    quantidade: '',
    responsavel_devolucao: '',
    responsavel_recebimento: '',
    estado_item: 'Boa',
    observacao: '',
  }));

  const produtoMap = useMemo(() => {
    const map = {};
    productsSource.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [productsSource]);

  const allProductsMap = useMemo(() => {
    const map = {};
    (all_produtos || []).forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [all_produtos]);

  const handleSubmit = (data) => {
    if (!isFilialMode && data.motivo === 'retorno_filial') {
      addRetornoObraFilial({
        data_retorno: new Date().toISOString().slice(0, 10),
        obra_origem_id: obraAtiva?.id,
        produto_origem_id: data.produto_id,
        quantidade: data.quantidade,
        responsavel_devolucao: String(data.solicitante || '').trim(),
        responsavel_recebimento: '',
        estado_item: 'Boa',
        observacao: data.observacao || '',
      });
      setShowModal(false);
      setSuccess('Transferência para filial registrada como pendente de aceite!');
      setTimeout(() => setSuccess(''), 3000);
      return;
    }

    addMovimentacao(isFilialMode ? { ...data, forceGlobal: true } : data);
    setShowModal(false);
    setSuccess('Movimentação registrada com sucesso!');
    setTimeout(() => setSuccess(''), 3000);
  };

  const returnMovements = useMemo(() => {
    return (all_movimentacoes || [])
      .filter((item) => item.tipo === 'retorno_obra_filial')
      .filter((item) => !returnFilterState || String(item.estado_item || '') === returnFilterState)
      .filter((item) => !returnFilterObra || Number(item.obra_origem_id) === Number(returnFilterObra))
      .sort((a, b) => new Date(b.data) - new Date(a.data));
  }, [all_movimentacoes, returnFilterState, returnFilterObra]);

  const pendingFilialMaterialReceipts = useMemo(() => {
    if (isFilialMode || !obraAtiva?.id) return [];
    return (all_movimentacoes || [])
      .filter((movement) => (
        movement?.tipo === 'transferencia'
        && (movement?.obra_id === null || movement?.obra_id === undefined)
        && Number(movement?.obra_destino_id) === Number(obraAtiva.id)
        && movement?.status_transferencia === 'pendente_aceite'
      ))
      .sort((a, b) => new Date(b.data) - new Date(a.data));
  }, [isFilialMode, obraAtiva, all_movimentacoes]);

  const handleAcceptFilialMaterialReceipt = (movement) => {
    if (!movement?.id) return;

    const responsavel = window.prompt('Responsável pelo aceite:') || '';
    const observacao = window.prompt('Observação do aceite (opcional):') || '';

    try {
      acceptTransferenciaMaterialFilial({
        movimentacaoId: movement.id,
        responsavelRecebimento: responsavel,
        observacaoAceite: observacao,
      });
      setSuccess('Recebimento de material aceito e entrada aplicada no almoxarifado!');
      setTimeout(() => setSuccess(''), 3000);
    } catch (error) {
      alert(error.message || 'Não foi possível aceitar o recebimento de material');
    }
  };

  const handleRejectFilialMaterialReceipt = (movement) => {
    if (!movement?.id) return;

    const motivo = window.prompt('Motivo da recusa:') || '';

    try {
      rejectTransferenciaMaterialFilial({
        movimentacaoId: movement.id,
        motivoRecusa: motivo,
      });
      setSuccess('Recebimento de material recusado e saldo estornado para a Filial!');
      setTimeout(() => setSuccess(''), 3000);
    } catch (error) {
      alert(error.message || 'Não foi possível recusar o recebimento de material');
    }
  };

  const handleReturnSubmit = (formData) => {
    const payload = formData || returnForm;

    if (!payload.data_retorno || !payload.obra_origem_id || !payload.produto_origem_id || !payload.quantidade) {
      alert('Preencha os campos obrigatórios do retorno');
      return;
    }

    addRetornoObraFilial({
      data_retorno: payload.data_retorno,
      obra_origem_id: Number(payload.obra_origem_id),
      produto_origem_id: Number(payload.produto_origem_id),
      quantidade: Number(payload.quantidade),
      responsavel_devolucao: payload.responsavel_devolucao,
      responsavel_recebimento: payload.responsavel_recebimento,
      estado_item: payload.estado_item,
      observacao: payload.observacao,
    });

    setSuccess('Retorno da obra para filial registrado com sucesso!');
    setTimeout(() => setSuccess(''), 3000);
    setShowReturnRegisterModal(false);
    setReturnForm((prev) => ({
      ...prev,
      produto_origem_id: '',
      quantidade: '',
      responsavel_devolucao: '',
      responsavel_recebimento: '',
      estado_item: 'Boa',
      observacao: '',
    }));
  };

  const openReturnActionModal = (type, item) => {
    setReturnActionModal({
      isOpen: true,
      type,
      item,
      values: {
        responsavel: type === 'accept' ? (item.responsavel_recebimento || '') : '',
        observacao: '',
        motivo: type === 'reject' ? (item.motivo_recusa || '') : '',
        quantidadeRecebida: type === 'accept' ? String(item.quantidade || '') : '',
      },
      error: '',
    });
  };

  const closeReturnActionModal = () => {
    setReturnActionModal((prev) => ({ ...prev, isOpen: false, item: null, error: '' }));
  };

  const handleReturnActionFieldChange = (field, value) => {
    setReturnActionModal((prev) => ({
      ...prev,
      values: {
        ...prev.values,
        [field]: value,
      },
      error: '',
    }));
  };

  const handleConfirmReturnAction = (e) => {
    e.preventDefault();

    if (!returnActionModal.item) return;

    try {
      if (returnActionModal.type === 'accept') {
        const acceptedMovement = acceptRetornoObraFilial({
          movimentacaoId: returnActionModal.item.id,
          responsavelRecebimento: returnActionModal.values.responsavel,
          observacaoAceite: returnActionModal.values.observacao,
          quantidadeRecebida: returnActionModal.values.quantidadeRecebida,
        });
        setSuccess('Aceite realizado e entrada no estoque da filial confirmada!');
        setTimeout(() => setSuccess(''), 3000);
        const divergencia = Number(acceptedMovement?.quantidade_divergente || 0);
        const recebido = Number(acceptedMovement?.quantidade_recebida || 0);
        setReturnResultModal({
          isOpen: true,
          title: 'Aceite concluído',
          message: divergencia > 0
            ? `Entrada registrada com ${recebido} unidade(s) na filial. Divergência de ${divergencia} unidade(s) estornada para a obra de origem.`
            : `O material foi aceito e a entrada de ${recebido} unidade(s) no estoque da filial foi registrada com sucesso.`,
        });
      } else {
        rejectRetornoObraFilial({
          movimentacaoId: returnActionModal.item.id,
          motivoRecusa: returnActionModal.values.motivo,
        });
        setSuccess('Retorno recusado e saldo estornado para a obra de origem!');
        setTimeout(() => setSuccess(''), 3000);
        setReturnResultModal({
          isOpen: true,
          title: 'Recusa concluída',
          message: 'O retorno foi recusado e o saldo foi estornado para a obra de origem.',
        });
      }

      closeReturnActionModal();
    } catch (error) {
      setReturnActionModal((prev) => ({
        ...prev,
        error: error.message || 'Não foi possível concluir esta ação.',
      }));
    }
  };

  const handleTransferSubmit = (formData) => {
    const payload = formData || transferForm;

    if (!payload.produto_id || !payload.obra_destino_id || !payload.quantidade) {
      alert('Preencha os campos obrigatórios da transferência');
      return;
    }

    const produto = (productsSource || []).find((item) => Number(item.id) === Number(payload.produto_id));
    if (!produto) {
      alert('Material não encontrado para transferência');
      return;
    }

    const quantidade = Number(payload.quantidade) || 0;
    if (quantidade <= 0) {
      alert('Quantidade inválida para transferência');
      return;
    }

    const saldoAtual = Number(produto.quantidade) || 0;
    if (quantidade > saldoAtual) {
      alert(`Quantidade indisponível. Saldo atual na Filial: ${saldoAtual}`);
      return;
    }

    addMovimentacao({
      tipo: 'transferencia',
      produto_id: Number(payload.produto_id),
      quantidade,
      motivo: 'transferencia',
      solicitante: String(payload.solicitante || '').trim(),
      observacao: String(payload.observacao || '').trim(),
      obra_destino_id: Number(payload.obra_destino_id),
      forceGlobal: true,
    });

    setSuccess('Transferência registrada com sucesso!');
    setTimeout(() => setSuccess(''), 3000);
    setShowTransferRegisterModal(false);
    setTransferForm({
      produto_id: '',
      obra_destino_id: '',
      quantidade: '',
      solicitante: '',
      observacao: '',
    });
  };

  const sortedMovements = useMemo(() => {
    const filteredMovements = movementsSource.filter(m => {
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

    return [...filteredMovements].sort((a, b) =>
      new Date(b.data) - new Date(a.data)
    );
  }, [movementsSource, filterType, dateStart, dateEnd]);

  if (isFilialReturnsMode) {
    return (
      <div className="movements-page">
        <div className="movements-header">
          <div>

          {!isFilialMode && pendingFilialMaterialReceipts.length > 0 && (
            <div className="movements-history">
              <div className="history-header">
                <h2>Recebimentos pendentes de materiais da Filial</h2>
              </div>

              <div className="movements-table-container">
                <table className="movements-table">
                  <thead>
                    <tr>
                      <th>Data</th>
                      <th>Material</th>
                      <th>Código</th>
                      <th>Quantidade</th>
                      <th>Solicitante</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingFilialMaterialReceipts.map((movement) => {
                      const produto = (all_produtos || []).find((item) => Number(item.id) === Number(movement.produto_id));
                      return (
                        <tr key={`pending-material-aceite-${movement.id}`}>
                          <td>{new Date(movement.data).toLocaleString('pt-BR')}</td>
                          <td>{produto?.nome || 'Material removido'}</td>
                          <td>{produto?.codigo || '-'}</td>
                          <td><span className="entrada">+{movement.quantidade}</span></td>
                          <td>{movement.solicitante || '-'}</td>
                          <td>
                            <div style={{ display: 'flex', gap: '8px' }}>
                              <button
                                type="button"
                                className="btn-secondary"
                                onClick={() => handleAcceptFilialMaterialReceipt(movement)}
                              >
                                Dar aceite
                              </button>
                              <button
                                type="button"
                                className="btn-secondary"
                                onClick={() => handleRejectFilialMaterialReceipt(movement)}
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
            <h1>Materiais de Retorno de Obra</h1>
            <p className="page-subtitle">Transferência da obra para a Filial integrada ao almoxarifado</p>
            <p className="obra-subtitle">Registre conferência, condição e responsáveis do retorno.</p>
          </div>
          <button className="btn-primary" onClick={() => setShowReturnRegisterModal(true)}>
            ➕ Registrar retorno
          </button>
        </div>

        {success && <div className="success-message">{success}</div>}

        <ReturnRegisterModal
          isOpen={showReturnRegisterModal}
          onClose={() => setShowReturnRegisterModal(false)}
          onSubmit={handleReturnSubmit}
          returnForm={returnForm}
          obras={obras}
          allProdutos={all_produtos}
        />

        <div className="movements-history">
          <div className="history-header">
            <h2>Histórico de retornos</h2>
            <div className="history-filters">
              <select value={returnFilterObra} onChange={(e) => setReturnFilterObra(e.target.value)} className="filter-select">
                <option value="">Todas as obras de origem</option>
                {obras.map((obra) => (
                  <option key={obra.id} value={obra.id}>{obra.codigo} - {obra.nome}</option>
                ))}
              </select>
              <select value={returnFilterState} onChange={(e) => setReturnFilterState(e.target.value)} className="filter-select">
                <option value="">Todos os estados</option>
                {RETURN_ITEM_STATES.map((state) => (
                  <option key={state} value={state}>{state}</option>
                ))}
              </select>
            </div>
          </div>

          {returnMovements.length === 0 ? (
            <div className="empty-state">
              <p>Nenhum retorno de obra registrado</p>
            </div>
          ) : (
            <div className="movements-table-container">
              <table className="movements-table">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Código</th>
                    <th>Descrição</th>
                    <th>Obra origem</th>
                    <th>Resp. devolução</th>
                    <th>Resp. recebimento</th>
                    <th>Estado</th>
                    <th>Qtd retornada</th>
                    <th>Status</th>
                    <th>Observações</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {returnMovements.map((item) => {
                    const produto = (all_produtos || []).find((p) => Number(p.id) === Number(item.produto_id || item.produto_origem_id));
                    const obra = obras.find((o) => Number(o.id) === Number(item.obra_origem_id));
                    const pendente = item.status_retorno !== 'aceito' && item.status_retorno !== 'recusado';
                    const statusLabel = item.status_retorno === 'aceito'
                      ? 'Aceito'
                      : item.status_retorno === 'recusado'
                        ? 'Recusado'
                        : 'Pendente de aceite';
                    return (
                      <tr key={item.id}>
                        <td>{new Date(item.data).toLocaleString('pt-BR')}</td>
                        <td>{produto?.codigo || '-'}</td>
                        <td>{produto?.nome || '-'}</td>
                        <td>{obra ? `${obra.codigo} - ${obra.nome}` : '-'}</td>
                        <td>{item.responsavel_devolucao || '-'}</td>
                        <td>{item.responsavel_recebimento || '-'}</td>
                        <td>{item.estado_item || '-'}</td>
                        <td>{item.quantidade}</td>
                        <td>{statusLabel}</td>
                        <td>{item.observacao || '-'}</td>
                        <td>
                          {pendente ? (
                            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                              <button className="btn-secondary" onClick={() => openReturnActionModal('accept', { ...item, produto_nome: produto?.nome || 'Material' })}>
                                ✅ Dar aceite e entrada
                              </button>
                              <button className="btn-danger" onClick={() => openReturnActionModal('reject', { ...item, produto_nome: produto?.nome || 'Material' })}>
                                ❌ Recusar retorno
                              </button>
                            </div>
                          ) : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <ReturnDecisionModal
          isOpen={returnActionModal.isOpen}
          type={returnActionModal.type}
          item={returnActionModal.item}
          values={returnActionModal.values}
          error={returnActionModal.error}
          onChange={handleReturnActionFieldChange}
          onClose={closeReturnActionModal}
          onConfirm={handleConfirmReturnAction}
        />

        <ReturnResultModal
          isOpen={returnResultModal.isOpen}
          title={returnResultModal.title}
          message={returnResultModal.message}
          onClose={() => setReturnResultModal({ isOpen: false, title: '', message: '' })}
        />
      </div>
    );
  }

  if (isFilialTransferMode) {
    const transferMovements = sortedMovements
      .filter((m) => m.tipo === 'transferencia')
      .filter((m) => filterType === '' || m.tipo === filterType);

    return (
      <div className="movements-page">
        <div className="movements-header">
          <div>
            <h1>Transferência de Materiais</h1>
            <p className="page-subtitle">Registre transferências do estoque da Filial para as obras</p>
            <p className="obra-subtitle">Operação central da Filial com destino às obras cadastradas.</p>
          </div>
          <button className="btn-primary" onClick={() => setShowTransferRegisterModal(true)}>
            ➕ Registrar transferência
          </button>
        </div>

        {success && <div className="success-message">{success}</div>}

        <TransferRegisterModal
          isOpen={showTransferRegisterModal}
          onClose={() => setShowTransferRegisterModal(false)}
          onSubmit={handleTransferSubmit}
          transferForm={transferForm}
          produtos={productsSource}
          obras={obras}
        />

        <div className="movements-history">
          <div className="history-header">
            <h2>Histórico de transferências</h2>
            <div className="history-filters">
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="filter-select"
              >
                <option value="">Todos os tipos</option>
                <option value="transferencia">🔄 Transferência</option>
              </select>
              <div className="date-range-filter">
                <input
                  type="date"
                  value={dateStart}
                  onChange={(e) => setDateStart(e.target.value)}
                  className="date-input"
                  placeholder="Data inicial"
                  title="Data inicial"
                />
                <span className="date-separator">até</span>
                <input
                  type="date"
                  value={dateEnd}
                  onChange={(e) => setDateEnd(e.target.value)}
                  className="date-input"
                  placeholder="Data final"
                  title="Data final"
                />
                {(dateStart || dateEnd) && (
                  <button
                    className="btn-clear-dates"
                    onClick={() => {
                      setDateStart('');
                      setDateEnd('');
                    }}
                    title="Limpar filtro de data"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>
          </div>

          {transferMovements.length === 0 ? (
            <div className="empty-state">
              <p>Nenhuma transferência registrada</p>
            </div>
          ) : (
            <div className="movements-table-container">
              <table className="movements-table">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Tipo</th>
                    <th>Material</th>
                    <th>Quantidade</th>
                    <th>Obra destino</th>
                    <th>Solicitante</th>
                    <th>Usuário</th>
                    <th>Observação</th>
                  </tr>
                </thead>
                <tbody>
                  {transferMovements.map((m) => {
                    const produto = produtoMap[m.produto_id];
                    const obraDestino = m.obra_destino_id ? obras.find((o) => Number(o.id) === Number(m.obra_destino_id)) : null;
                    return (
                      <tr key={m.id} className="movement-transferencia">
                        <td className="movement-date">{new Date(m.data).toLocaleString('pt-BR')}</td>
                        <td className="movement-type">🔄 Transferência</td>
                        <td className="movement-product">{produto?.nome || 'Material não encontrado'}</td>
                        <td className="movement-qty"><span className="saida">-{m.quantidade}</span></td>
                        <td className="movement-obs">{obraDestino ? `${obraDestino.codigo} - ${obraDestino.nome}` : '—'}</td>
                        <td className="movement-obs">{m.solicitante || '-'}</td>
                        <td className="movement-obs">{m?.executado_por?.nome || m?.executado_por?.username || '-'}</td>
                        <td className="movement-obs">{m.observacao || '-'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="movements-page">
      <div className="movements-header">
        <div>
          <h1>Movimentações</h1>
          <p className="page-subtitle">
            {isFilialMode ? 'Registre entradas, saídas e transferências do estoque central da Filial' : 'Registre entradas e saídas de produtos'}
          </p>
          <p className="obra-subtitle">
            {isFilialMode
              ? 'Operação central da Filial (não vinculada à obra ativa).'
              : `Obra atual: ${obraAtiva ? `${obraAtiva.codigo} - ${obraAtiva.nome}` : 'Sem obra selecionada'}`}
          </p>
        </div>
        <button className="btn-primary" onClick={() => setShowModal(true)}>
          ➕ Nova Movimentação
        </button>
      </div>

      {success && <div className="success-message">{success}</div>}

      <MovementModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        onSubmit={handleSubmit}
        produtos={movementSearchProductsSource}
        obras={obras}
        obraAtivaId={isFilialMode ? null : (obraAtiva?.id || null)}
        showReturnToFilialOption={!isFilialMode}
      />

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
              <option value="entrada">📥 Entrada</option>
              <option value="saida">📤 Saída</option>
              <option value="transferencia">🔄 Transferência</option>
              <option value="retorno_obra_filial">🏢 Retorno para Filial</option>
            </select>
            <div className="date-range-filter">
              <input
                type="date"
                value={dateStart}
                onChange={(e) => setDateStart(e.target.value)}
                className="date-input"
                placeholder="Data inicial"
                title="Data inicial"
              />
              <span className="date-separator">até</span>
              <input
                type="date"
                value={dateEnd}
                onChange={(e) => setDateEnd(e.target.value)}
                className="date-input"
                placeholder="Data final"
                title="Data final"
              />
              {(dateStart || dateEnd) && (
                <button 
                  className="btn-clear-dates"
                  onClick={() => {
                    setDateStart('');
                    setDateEnd('');
                  }}
                  title="Limpar filtro de data"
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        </div>

        {sortedMovements.length === 0 ? (
          <div className="empty-state">
            <p>Nenhuma movimentação registrada</p>
          </div>
        ) : (
          <div className="movements-table-container">
            <table className="movements-table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Tipo</th>
                  <th>Produto</th>
                  <th>Quantidade</th>
                  <th>Usuário</th>
                  <th>Observação</th>
                  <th>Obra destino</th>
                </tr>
              </thead>
              <tbody>
                {sortedMovements.map(m => {
                  const incomingTransferToCurrentObra = !isFilialMode
                    && m.tipo === 'transferencia'
                    && Number(m.obra_destino_id) === currentObraId
                    && Number(m.obra_id) !== currentObraId;

                  let produto = produtoMap[m.produto_id];
                  if (!produto) {
                    const produtoOrigem = allProductsMap[m.produto_id];
                    if (incomingTransferToCurrentObra && produtoOrigem) {
                      produto = (produtos || []).find((p) => (
                        Number(p.obra_id) === currentObraId
                        && String(p.codigo || '').trim().toLowerCase() === String(produtoOrigem.codigo || '').trim().toLowerCase()
                      )) || produtoOrigem;
                    } else {
                      produto = produtoOrigem;
                    }
                  }

                  const obraDestino = m.obra_destino_id ? obras.find(o => o.id === m.obra_destino_id) : null;
                  return (
                    <tr key={m.id} className={`movement-${m.tipo}`}>
                      <td className="movement-date">
                        {new Date(m.data).toLocaleString('pt-BR')}
                      </td>
                      <td className="movement-type">
                        {incomingTransferToCurrentObra ? '🔄 Transferência recebida' : getMovementTypeLabel(m.tipo)}
                      </td>
                      <td className="movement-product">
                        {produto?.nome || 'Produto não encontrado'}
                      </td>
                      <td className="movement-qty">
                        <span className={incomingTransferToCurrentObra ? 'entrada' : m.tipo}>
                          {(m.tipo === 'entrada' || incomingTransferToCurrentObra) ? '+' : '-'}{m.quantidade}
                        </span>
                      </td>
                      <td className="movement-obs">
                        {m?.executado_por?.nome || m?.executado_por?.username || '-'}
                      </td>
                      <td className="movement-obs">
                        {m.observacao || '-'}
                      </td>
                      <td className="movement-obs">
                        {obraDestino ? `${obraDestino.codigo} - ${obraDestino.nome}` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
