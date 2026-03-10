import React, { useState, useEffect, useMemo } from 'react';
import { useDataContext } from '../context/DataContext';
import './Products.css';
import ProductForm from '../components/ProductForm';
import ProductTable from '../components/ProductTable';
import EquipmentForm from '../components/EquipmentForm';
import EquipmentTable from '../components/EquipmentTable';
import { EquipmentMovementModal } from './Equipment';

const normalizeHeader = (value) => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .trim();

const decodeCsvBuffer = (buffer) => {
  const utf8Text = new TextDecoder('utf-8', { fatal: false }).decode(buffer);
  const utf8Corruption = (utf8Text.match(/�/g) || []).length;

  const latinText = new TextDecoder('windows-1252', { fatal: false }).decode(buffer);
  const latinCorruption = (latinText.match(/�/g) || []).length;

  return latinCorruption < utf8Corruption ? latinText : utf8Text;
};

const CSV_HEADER_ALIASES = new Set([
  'nome', 'name', 'produto', 'item',
  'codigo', 'code', 'sku',
  'patrimonio', 'patrimônio', 'asset', 'asset_id',
  'categoria', 'category', 'grupo',
  'marca', 'brand',
  'tipo', 'type',
  'quantidade', 'qty', 'quantity', 'saldo',
  'minimo', 'min', 'min_quantity', 'estoque minimo',
  'preco', 'price', 'valor', 'valor total',
  'descricao', 'description',
  'unidade', 'unit', 'uom',
  'localizacao', 'local', 'location',
]);

// CSV parser that handles quoted values and ; or , delimiters
function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim() !== '');
  if (lines.length === 0) return [];

  const firstLine = lines[0].replace(/^\uFEFF/, '');
  const delimiter = detectCsvDelimiter(lines);

  const header = splitCsvLine(firstLine, delimiter).map(h => h.trim());
  const rows = lines.slice(1).map(line => splitCsvLine(line, delimiter));
  return rows.map(cols => {
    const obj = {};
    for (let i = 0; i < header.length; i++) {
      obj[header[i]] = cols[i] !== undefined ? cols[i].trim() : '';
    }
    return obj;
  });
}

function detectCsvDelimiter(lines) {
  const candidates = [';', ',', '\t', '|'];
  const sample = lines.slice(0, Math.min(lines.length, 30));
  const headerLine = lines[0].replace(/^\uFEFF/, '');

  let bestDelimiter = ',';
  let bestScore = Number.NEGATIVE_INFINITY;

  candidates.forEach((delimiter) => {
    const headerCols = splitCsvLine(headerLine, delimiter)
      .map(h => normalizeHeader(h))
      .filter(Boolean);

    const recognizedHeaders = headerCols.filter(h => CSV_HEADER_ALIASES.has(h)).length;
    const colCounts = sample.map((line) => splitCsvLine(line, delimiter).length);
    const minCols = Math.min(...colCounts);
    const avgCols = colCounts.reduce((acc, count) => acc + count, 0) / colCounts.length;
    const inconsistency = colCounts.reduce((acc, count) => acc + Math.abs(count - avgCols), 0) / colCounts.length;

    const score = (recognizedHeaders * 100) + (minCols * 5) - inconsistency;
    if (score > bestScore) {
      bestScore = score;
      bestDelimiter = delimiter;
    }
  });

  return bestDelimiter;
}

function splitCsvLine(line, delimiter = ',') {
  const values = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i+1] === '"') { cur += '"'; i++; } else { inQuotes = !inQuotes; }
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
}

function escapeCsvValue(value) {
  const text = String(value ?? '');
  if (/[;"\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export default function Products({ mode = 'default' }) {
  const { produtos, all_produtos, addProduto, addProdutosBulk, updateProduto, deleteProduto, deleteProdutosBulk, equipamentos, all_equipamentos, addEquipamento, addEquipamentosBulk, updateEquipamento, deleteEquipamento, deleteEquipamentosBulk, addMovimentacaoEquipamento, obraAtiva } = useDataContext();
  const isFilialMode = mode === 'filial';
  const productsSource = isFilialMode
    ? (all_produtos || []).filter((item) => item.scope === 'global' || item.obra_id === null)
    : produtos;
  const equipmentsSource = isFilialMode
    ? (all_equipamentos || []).filter((item) => item.scope === 'global' || item.obra_id === null)
    : equipamentos;
  const [showForm, setShowForm] = useState(false);
  const [showEquipmentForm, setShowEquipmentForm] = useState(false);
  const [showEquipmentMovementModal, setShowEquipmentMovementModal] = useState(false);
  const [movementEquipmentId, setMovementEquipmentId] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingEquipmentId, setEditingEquipmentId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [equipmentSearchTerm, setEquipmentSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [stockFilter, setStockFilter] = useState('');
  const [selectedProductIds, setSelectedProductIds] = useState([]);
  const [selectedEquipmentIds, setSelectedEquipmentIds] = useState([]);
  const [debouncedSearch, setDebouncedSearch] = useState(searchTerm);
  const [debouncedEquipmentSearch, setDebouncedEquipmentSearch] = useState(equipmentSearchTerm);
  const [isImporting, setIsImporting] = useState(false);
  const [isEquipmentImporting, setIsEquipmentImporting] = useState(false);
  const [lastImportReport, setLastImportReport] = useState(null);
  const [productPage, setProductPage] = useState(1);
  const [equipmentPage, setEquipmentPage] = useState(1);

  // Debounce searchTerm to avoid filtering on every keystroke
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm), 400);
    return () => clearTimeout(t);
  }, [searchTerm]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedEquipmentSearch(equipmentSearchTerm), 400);
    return () => clearTimeout(t);
  }, [equipmentSearchTerm]);

  const filteredProducts = useMemo(() => productsSource.filter(p => {
    const search = debouncedSearch.trim().toLowerCase();
    const matchSearch = !search || p.nome.toLowerCase().includes(search) || p.codigo.includes(search);
    const matchCategory = !filterCategory || p.categoria === filterCategory;
    const matchStock = stockFilter === ''
      || (stockFilter === 'in' && p.quantidade > p.minimo)
      || (stockFilter === 'low' && p.quantidade <= p.minimo);

    return matchSearch && matchCategory && matchStock;
  }), [productsSource, debouncedSearch, filterCategory, stockFilter]);

  const filteredEquipments = useMemo(() => equipmentsSource.filter(e => {
    const search = debouncedEquipmentSearch.trim().toLowerCase();
    if (!search) return true;
    return String(e.nome || '').toLowerCase().includes(search)
      || String(e.codigo || '').toLowerCase().includes(search)
      || String(e.patrimonio || '').toLowerCase().includes(search)
      || String(e.categoria || '').toLowerCase().includes(search);
  }), [equipmentsSource, debouncedEquipmentSearch]);

  const ITEMS_VISIBLE_LIMIT = 50;
  const productTotalPages = Math.max(1, Math.ceil(filteredProducts.length / ITEMS_VISIBLE_LIMIT));
  const equipmentTotalPages = Math.max(1, Math.ceil(filteredEquipments.length / ITEMS_VISIBLE_LIMIT));

  const visibleProducts = useMemo(() => {
    const start = (productPage - 1) * ITEMS_VISIBLE_LIMIT;
    return filteredProducts.slice(start, start + ITEMS_VISIBLE_LIMIT);
  }, [filteredProducts, productPage]);

  const visibleEquipments = useMemo(() => {
    const start = (equipmentPage - 1) * ITEMS_VISIBLE_LIMIT;
    return filteredEquipments.slice(start, start + ITEMS_VISIBLE_LIMIT);
  }, [filteredEquipments, equipmentPage]);

  useEffect(() => {
    setProductPage(1);
  }, [debouncedSearch, filterCategory, stockFilter]);

  useEffect(() => {
    setEquipmentPage(1);
  }, [debouncedEquipmentSearch]);

  useEffect(() => {
    if (productPage > productTotalPages) {
      setProductPage(productTotalPages);
    }
  }, [productPage, productTotalPages]);

  useEffect(() => {
    if (equipmentPage > equipmentTotalPages) {
      setEquipmentPage(equipmentTotalPages);
    }
  }, [equipmentPage, equipmentTotalPages]);

  const categories = useMemo(() => [...new Set(productsSource.map(p => p.categoria))], [productsSource]);

  const handleAddProduct = (data) => {
    try {
      addProduto(isFilialMode ? { ...data, forceGlobal: true } : data);
      setShowForm(false);
    } catch (error) {
      // Re-lançar o erro para ser capturado pelo ProductForm
      throw error;
    }
  };

  const handleEditProduct = (id, data) => {
    try {
      updateProduto(id, data);
      setEditingId(null);
    } catch (error) {
      // Re-lançar o erro para ser capturado pelo ProductForm
      throw error;
    }
  };

  const handleDeleteProduct = (id) => {
    if (window.confirm('Deseja realmente deletar este produto?')) {
      deleteProduto(id);
      setSelectedProductIds(prev => prev.filter(pid => pid !== id));
    }
  };

  const handleToggleProductSelect = (id) => {
    setSelectedProductIds(prev => prev.includes(id) ? prev.filter(pid => pid !== id) : [...prev, id]);
  };

  const handleToggleAllProducts = (checked) => {
    setSelectedProductIds(checked ? visibleProducts.map(p => p.id) : []);
  };

  const handleDeleteSelectedProducts = () => {
    if (selectedProductIds.length === 0) return;
    if (!window.confirm(`Excluir ${selectedProductIds.length} produto(s) selecionado(s)?`)) return;
    deleteProdutosBulk(selectedProductIds);
    setSelectedProductIds([]);
  };

  const handleClearVisibleProducts = () => {
    if (visibleProducts.length === 0) return;
    if (!window.confirm(`Limpar todos os ${visibleProducts.length} produtos listados agora?`)) return;
    deleteProdutosBulk(visibleProducts.map(p => p.id));
    setSelectedProductIds([]);
  };

  const handleDeleteAllProducts = () => {
    if (productsSource.length === 0) return;
    if (!window.confirm(`Excluir TODOS os ${productsSource.length} produtos cadastrados? Esta ação não pode ser desfeita.`)) return;
    deleteProdutosBulk(productsSource.map((p) => p.id));
    setSelectedProductIds([]);
  };

  const handleAddEquipment = (data) => {
    try {
      addEquipamento(isFilialMode ? { ...data, forceGlobal: true } : data);
      setShowEquipmentForm(false);
    } catch (error) {
      // Re-lançar o erro para ser capturado pelo EquipmentForm
      throw error;
    }
  };

  const handleEditEquipment = (id, data) => {
    try {
      updateEquipamento(id, data);
      setEditingEquipmentId(null);
    } catch (error) {
      // Re-lançar o erro para ser capturado pelo EquipmentForm
      throw error;
    }
  };

  const handleDeleteEquipment = (id) => {
    if (window.confirm('Deseja realmente deletar este equipamento?')) {
      deleteEquipamento(id);
      setSelectedEquipmentIds(prev => prev.filter(eid => eid !== id));
    }
  };

  const handleOpenEquipmentMovement = (id) => {
    setMovementEquipmentId(String(id));
    setShowEquipmentMovementModal(true);
  };

  const handleEquipmentMovementSubmit = (data) => {
    try {
      addMovimentacaoEquipamento(data);
      setShowEquipmentMovementModal(false);
      setMovementEquipmentId('');
    } catch (error) {
      alert(error.message || 'Não foi possível registrar a movimentação da ferramenta');
    }
  };

  const handleToggleEquipmentSelect = (id) => {
    setSelectedEquipmentIds(prev => prev.includes(id) ? prev.filter(eid => eid !== id) : [...prev, id]);
  };

  const handleToggleAllEquipments = (checked) => {
    setSelectedEquipmentIds(checked ? visibleEquipments.map(e => e.id) : []);
  };

  const handleDeleteSelectedEquipments = () => {
    if (selectedEquipmentIds.length === 0) return;
    if (!window.confirm(`Excluir ${selectedEquipmentIds.length} equipamento(s) selecionado(s)?`)) return;
    deleteEquipamentosBulk(selectedEquipmentIds);
    setSelectedEquipmentIds([]);
  };

  const handleClearVisibleEquipments = () => {
    if (visibleEquipments.length === 0) return;
    if (!window.confirm(`Limpar todos os ${visibleEquipments.length} equipamentos listados agora?`)) return;
    deleteEquipamentosBulk(visibleEquipments.map(e => e.id));
    setSelectedEquipmentIds([]);
  };

  const handleDeleteAllEquipments = () => {
    if (equipmentsSource.length === 0) return;
    if (!window.confirm(`Excluir TODOS os ${equipmentsSource.length} equipamentos cadastrados? Esta ação não pode ser desfeita.`)) return;
    deleteEquipamentosBulk(equipmentsSource.map((e) => e.id));
    setSelectedEquipmentIds([]);
  };


  const handleImportClick = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.csv,text/csv';
    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const markAsSearchOnly = /produtos_elco/i.test(String(file.name || ''));
      setLastImportReport(null);
      setIsImporting(true);
      try {
        const buffer = await file.arrayBuffer();
        const text = decodeCsvBuffer(buffer);
        const parsed = parseCsv(text);
        if (parsed.length === 0) {
          alert('CSV vazio ou formato inválido');
          setIsImporting(false);
          return;
        }

        // Verificar limite antes de processar
        if (parsed.length > 1000) {
          if (!window.confirm(`Você está importando ${parsed.length} produtos. Isso pode levar alguns segundos. Continuar?`)) {
            setIsImporting(false);
            return;
          }
        }

        // Map CSV columns to product fields. Accepts common headers.
        const success = [];
        const errors = [];
        const importAuditRows = [];
        const normalizeCode = (value) => String(value || '').trim().toUpperCase();
        const existingCodes = new Set(productsSource.map(p => normalizeCode(p.codigo)).filter(Boolean));
        const importedCodes = new Set();

        parsed.forEach((row, idx) => {
          try {
            const map = {};
            Object.keys(row).forEach(k => {
              const nk = normalizeHeader(k);
              const v = row[k];

              if (['nome', 'name', 'produto', 'item'].includes(nk)) map.nome = v;
              else if (['codigo', 'code', 'sku'].includes(nk)) map.codigo = v;
              else if (['categoria', 'category', 'grupo'].includes(nk)) map.categoria = v;
              else if (['marca', 'brand'].includes(nk)) map.marca = v;
              else if (['tipo', 'type'].includes(nk)) map.tipo = v;
              else if (['quantidade', 'qty', 'quantity', 'saldo'].includes(nk)) map.quantidade = Number(String(v).replace(',', '.')) || 0;
              else if (['minimo', 'min', 'min_quantity', 'estoque minimo'].includes(nk)) map.minimo = Number(String(v).replace(',', '.')) || 0;
              else if (['preco', 'price', 'valor', 'valor total'].includes(nk)) map.preco = parseFloat(String(v).replace('.', '').replace(',', '.')) || 0;
              else if (['descricao', 'description'].includes(nk)) map.descricao = v;
              else if (['unidade', 'unit', 'uom'].includes(nk)) map.unidade = String(v || '').toLowerCase();
              else if (['localizacao', 'local', 'location'].includes(nk)) map.localizacao = v;
            });

            if (!map.nome) throw new Error('Nome é obrigatório');
            if (!map.codigo) throw new Error('Código é obrigatório');

            const normalizedCode = normalizeCode(map.codigo);
            if (existingCodes.has(normalizedCode)) {
              throw new Error(`Código já cadastrado: ${map.codigo}`);
            }
            if (importedCodes.has(normalizedCode)) {
              throw new Error(`Código duplicado no CSV: ${map.codigo}`);
            }

            const categoriaLimpa = String(map.categoria || '').trim();
            const tipoLimpo = String(map.tipo || '').trim();
            map.categoria = categoriaLimpa || tipoLimpo || 'Geral';
            if (!map.unidade) map.unidade = 'un';
            if (markAsSearchOnly) map.somente_pesquisa = true;

            importAuditRows.push({
              linha: idx + 2,
              codigo: map.codigo || '',
              nome: map.nome || '',
              categoriaLida: categoriaLimpa || tipoLimpo || '',
              categoriaFinal: map.categoria || '',
              status: 'ok',
              mensagem: '',
            });

            importedCodes.add(normalizedCode);
            success.push(map);
          } catch (err) {
            errors.push({ row: idx + 2, error: err.message });
            importAuditRows.push({
              linha: idx + 2,
              codigo: String(row?.codigo || row?.Codigo || row?.SKU || ''),
              nome: String(row?.nome || row?.Nome || row?.produto || row?.Produto || ''),
              categoriaLida: String(row?.categoria || row?.Categoria || row?.grupo || row?.Grupo || row?.tipo || row?.Tipo || ''),
              categoriaFinal: '',
              status: 'erro',
              mensagem: err.message,
            });
          }
        });

        setLastImportReport({
          fileName: file.name,
          generatedAt: new Date().toISOString(),
          totalRows: parsed.length,
          importedCount: success.length,
          errorCount: errors.length,
          rows: importAuditRows,
        });

        if (success.length > 0) {
          try {
            addProdutosBulk(isFilialMode ? success.map((item) => ({ ...item, forceGlobal: true })) : success);
            alert(`Importação concluída! Registros adicionados: ${success.length}${errors.length ? '. Erros: ' + errors.length : ''}`);
          } catch (err) {
            alert(`Erro ao importar produtos: ${err.message}`);
          }
        } else if (errors.length > 0) {
          alert(`Nenhum produto foi importado. Erros encontrados: ${errors.length}`);
        }
      } catch (err) {
        console.error(err);
        alert('Falha ao processar o arquivo CSV');
      } finally {
        setIsImporting(false);
      }
    };
    input.click();
  };

  const handleEquipmentImportClick = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.csv,text/csv';
    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      setIsEquipmentImporting(true);
      try {
        const buffer = await file.arrayBuffer();
        const text = decodeCsvBuffer(buffer);
        const parsed = parseCsv(text);

        if (parsed.length === 0) {
          alert('CSV vazio ou formato inválido');
          return;
        }

        const success = [];
        const errors = [];
        const normalizeCode = (value) => String(value || '').trim().toUpperCase();
        const existingCodes = new Set(equipmentsSource.map(item => normalizeCode(item.codigo)).filter(Boolean));
        const importedCodes = new Set();

        parsed.forEach((row, idx) => {
          try {
            const map = {};
            Object.keys(row).forEach(k => {
              const nk = normalizeHeader(k);
              const v = row[k];

              if (['nome', 'name', 'equipamento', 'ferramenta', 'item'].includes(nk)) map.nome = v;
              else if (['codigo', 'code', 'sku'].includes(nk)) map.codigo = v;
              else if (['patrimonio', 'patrimônio', 'asset', 'asset_id'].includes(nk)) map.patrimonio = v;
              else if (['descricao_ferramenta', 'descricao ferramenta', 'tool_description'].includes(nk)) map.descricao_ferramenta = v;
              else if (['categoria', 'category', 'grupo'].includes(nk)) map.categoria = v;
              else if (['marca', 'brand'].includes(nk)) map.marca = v;
              else if (['modelo', 'model'].includes(nk)) map.modelo = v;
              else if (['numero_serie', 'número de série', 'serial', 'serial_number'].includes(nk)) map.numero_serie = v;
              else if (['data_aquisicao', 'data de aquisição', 'acquisition_date'].includes(nk)) map.data_aquisicao = v;
              else if (['valor_aquisicao', 'valor de aquisição', 'acquisition_value'].includes(nk)) map.valor_aquisicao = parseFloat(String(v).replace('.', '').replace(',', '.')) || 0;
              else if (['vida_util_estimada', 'vida util estimada', 'useful_life'].includes(nk)) map.vida_util_estimada = v;
              else if (['local_armazenamento', 'local de armazenamento', 'storage_location'].includes(nk)) map.local_armazenamento = v;
              else if (['quantidade_total', 'qtd_total', 'total_quantity'].includes(nk)) map.quantidade_total = Number(String(v).replace(',', '.')) || 0;
              else if (['quantidade_disponivel', 'qtd_disponivel', 'available_quantity'].includes(nk)) map.quantidade_disponivel = Number(String(v).replace(',', '.')) || 0;
              else if (['status', 'situation'].includes(nk)) map.status = v;
              else if (['tipo', 'type'].includes(nk)) map.tipo = v;
              else if (['quantidade', 'qty', 'quantity', 'saldo'].includes(nk)) map.quantidade = Number(String(v).replace(',', '.')) || 0;
              else if (['minimo', 'min', 'min_quantity', 'estoque minimo'].includes(nk)) map.minimo = Number(String(v).replace(',', '.')) || 0;
              else if (['preco', 'price', 'valor', 'valor total'].includes(nk)) map.preco = parseFloat(String(v).replace('.', '').replace(',', '.')) || 0;
              else if (['descricao', 'description'].includes(nk)) map.descricao = v;
              else if (['unidade', 'unit', 'uom'].includes(nk)) map.unidade = String(v || '').toLowerCase();
            });

            if (!map.nome) throw new Error('Nome é obrigatório');
            if (!map.codigo) throw new Error('Código é obrigatório');

            const normalizedCode = normalizeCode(map.codigo);
            if (existingCodes.has(normalizedCode)) {
              throw new Error(`Código já cadastrado: ${map.codigo}`);
            }
            if (importedCodes.has(normalizedCode)) {
              throw new Error(`Código duplicado no CSV: ${map.codigo}`);
            }

            const categoriaLimpa = String(map.categoria || '').trim();
            const tipoLimpo = String(map.tipo || '').trim();
            map.categoria = categoriaLimpa || tipoLimpo || 'Geral';
            if (!map.unidade) map.unidade = 'un';
            if (map.quantidade_total === undefined) map.quantidade_total = Number(map.quantidade || 0);
            if (map.quantidade_disponivel === undefined) map.quantidade_disponivel = Number(map.quantidade || 0);
            map.quantidade = Number(map.quantidade_disponivel || 0);
            if (!map.local_armazenamento) map.local_armazenamento = 'obra';
            if (!map.status) map.status = 'Disponível';
            if (map.valor_aquisicao === undefined) map.valor_aquisicao = Number(map.preco || 0);

            importedCodes.add(normalizedCode);
            success.push(map);
          } catch (err) {
            errors.push({ row: idx + 2, error: err.message });
          }
        });

        if (success.length > 0) {
          try {
            addEquipamentosBulk(isFilialMode ? success.map((item) => ({ ...item, forceGlobal: true })) : success);
            alert(`Importação de equipamentos concluída! Registros adicionados: ${success.length}${errors.length ? '. Erros: ' + errors.length : ''}`);
          } catch (err) {
            alert(`Erro ao importar equipamentos: ${err.message}`);
          }
        } else if (errors.length > 0) {
          alert(`Nenhum equipamento foi importado. Erros encontrados: ${errors.length}`);
        }
      } catch (err) {
        console.error(err);
        alert('Falha ao processar o arquivo CSV de equipamentos');
      } finally {
        setIsEquipmentImporting(false);
      }
    };
    input.click();
  };

  const handleDownloadImportReport = () => {
    if (!lastImportReport?.rows?.length) return;
    const headers = ['linha', 'codigo', 'nome', 'categoria_lida', 'categoria_final', 'status', 'mensagem'];
    const rows = lastImportReport.rows.map((item) => [
      item.linha,
      item.codigo,
      item.nome,
      item.categoriaLida,
      item.categoriaFinal,
      item.status,
      item.mensagem,
    ]);

    const csv = [
      headers.join(';'),
      ...rows.map((row) => row.map((value) => escapeCsvValue(value)).join(';')),
    ].join('\r\n');

    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    a.href = url;
    a.download = `relatorio-importacao-produtos-${stamp}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="products-page">
      <div className="page-header">
        <div>
          <h1>Cadastro de Produtos</h1>
          <p className="obra-subtitle">
            {isFilialMode
              ? 'Controle central da Filial (não vinculado à obra ativa).'
              : `Obra atual: ${obraAtiva ? `${obraAtiva.codigo} - ${obraAtiva.nome}` : 'Sem obra selecionada'}`}
          </p>
        </div>
        <div style={{display: 'flex', gap: 8}}>
          <button className="btn-primary" onClick={() => setShowForm(!showForm)} disabled={isImporting}>
            {showForm ? '✖ Cancelar' : '➕ Novo Produto'}
          </button>
          <button className="btn-secondary" onClick={handleImportClick} disabled={isImporting} title="Importar produtos em CSV">
            {isImporting ? '⏳ Importando...' : 'Importação (CSV)'}
          </button>
        </div>
      </div>

      {showForm && (
        <div className="form-container">
          <ProductForm
            onSubmit={handleAddProduct}
            onCancel={() => setShowForm(false)}
            showMarca={isFilialMode}
          />
        </div>
      )}

      <div className="products-controls">
        <div className="search-box">
          <input
            type="text"
            placeholder="🔍 Buscar por nome ou código..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            aria-label="Buscar produtos"
          />
          {searchTerm && (
            <button className="clear-btn" onClick={() => setSearchTerm('')} title="Limpar busca">✖</button>
          )}
        </div>

        <select
          className="filter-select"
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
        >
          <option value="">Todas as categorias</option>
          {categories.map(cat => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>

        <select
          className="filter-select"
          value={stockFilter}
          onChange={(e) => setStockFilter(e.target.value)}
          title="Filtrar por status"
        >
          <option value="">Todos os status</option>
          <option value="in">Em estoque</option>
          <option value="low">Abaixo do mínimo</option>
        </select>

        <button className="btn-secondary" onClick={() => { setSearchTerm(''); setFilterCategory(''); setStockFilter(''); }} title="Limpar filtros">Limpar</button>

        <span className="result-count">
          {filteredProducts.length} produto(s)
        </span>

        <button className="btn-secondary" onClick={handleDeleteSelectedProducts} disabled={selectedProductIds.length === 0}>
          Excluir selecionados ({selectedProductIds.length})
        </button>
        <button className="btn-secondary" onClick={handleDeleteAllProducts} disabled={productsSource.length === 0}>
          Excluir todos cadastrados ({productsSource.length})
        </button>
        <button className="btn-secondary" onClick={handleClearVisibleProducts} disabled={visibleProducts.length === 0}>
          Limpar listados
        </button>
      </div>

      {isImporting && (
        <div className="list-limit-hint" style={{backgroundColor: '#fef3c7', color: '#92400e', borderLeft: '4px solid #f59e0b'}}>
          ⏳ Importando produtos... Por favor, aguarde.
        </div>
      )}

      {!isImporting && lastImportReport && (
        <div className="list-limit-hint" style={{ backgroundColor: '#eef6ff', color: '#1e3a8a', borderLeft: '4px solid #3b82f6' }}>
          📄 Última importação: {lastImportReport.fileName} — Linhas: {lastImportReport.totalRows} | Importados: {lastImportReport.importedCount} | Erros: {lastImportReport.errorCount}
          <button
            className="btn-secondary"
            style={{ marginLeft: 12 }}
            onClick={handleDownloadImportReport}
          >
            Baixar relatório CSV
          </button>
        </div>
      )}
      
      {filteredProducts.length > visibleProducts.length && (
        <div className="list-limit-hint">
          ⚡ Página {productPage} de {productTotalPages} — Mostrando {visibleProducts.length} de {filteredProducts.length} produtos.
        </div>
      )}

      {productTotalPages > 1 && (
        <div className="products-controls" style={{ justifyContent: 'flex-end' }}>
          <button
            className="btn-secondary"
            onClick={() => setProductPage(prev => Math.max(1, prev - 1))}
            disabled={productPage === 1}
          >
            ◀ Anterior
          </button>
          <span className="result-count">Página {productPage}/{productTotalPages}</span>
          <button
            className="btn-secondary"
            onClick={() => setProductPage(prev => Math.min(productTotalPages, prev + 1))}
            disabled={productPage === productTotalPages}
          >
            Próxima ▶
          </button>
        </div>
      )}

      <ProductTable
        products={visibleProducts}
        onEdit={(id) => setEditingId(id)}
        onDelete={handleDeleteProduct}
        editingId={editingId}
        onCancelEdit={() => setEditingId(null)}
        onSaveEdit={handleEditProduct}
        showMarca={isFilialMode}
        selectedIds={selectedProductIds}
        onToggleSelect={handleToggleProductSelect}
        onToggleSelectAll={handleToggleAllProducts}
      />

      {!isFilialMode && (
      <div className="products-equipment-section">
        <div className="page-header">
          <h2>Cadastro de Equipamentos</h2>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn-primary" onClick={() => setShowEquipmentForm(!showEquipmentForm)} disabled={isEquipmentImporting}>
              {showEquipmentForm ? '✖ Cancelar' : '➕ Novo Equipamento'}
            </button>
            <button className="btn-secondary" onClick={handleEquipmentImportClick} disabled={isEquipmentImporting} title="Importar equipamentos em CSV">
              {isEquipmentImporting ? '⏳ Importando...' : 'Importação (CSV)'}
            </button>
            <button className="btn-secondary" onClick={handleDeleteSelectedEquipments} disabled={selectedEquipmentIds.length === 0}>
              Excluir selecionados ({selectedEquipmentIds.length})
            </button>
            <button className="btn-secondary" onClick={handleDeleteAllEquipments} disabled={equipmentsSource.length === 0}>
              Excluir todos cadastrados ({equipmentsSource.length})
            </button>
            <button className="btn-secondary" onClick={handleClearVisibleEquipments} disabled={visibleEquipments.length === 0}>
              Limpar listados
            </button>
          </div>
        </div>

        <div className="products-controls">
          <div className="search-box">
            <input
              type="text"
              placeholder="🔍 Buscar equipamento por nome, código, patrimônio ou categoria..."
              value={equipmentSearchTerm}
              onChange={(e) => setEquipmentSearchTerm(e.target.value)}
            />
          </div>
          <span className="result-count">{filteredEquipments.length} equipamento(s)</span>
        </div>

        {isEquipmentImporting && (
          <div className="list-limit-hint" style={{backgroundColor: '#fef3c7', color: '#92400e', borderLeft: '4px solid #f59e0b'}}>
            ⏳ Importando equipamentos... Por favor, aguarde.
          </div>
        )}

        {filteredEquipments.length > visibleEquipments.length && (
          <div className="list-limit-hint">
            Página {equipmentPage} de {equipmentTotalPages} — Mostrando {visibleEquipments.length} de {filteredEquipments.length} equipamentos.
          </div>
        )}

        {equipmentTotalPages > 1 && (
          <div className="products-controls" style={{ justifyContent: 'flex-end' }}>
            <button
              className="btn-secondary"
              onClick={() => setEquipmentPage(prev => Math.max(1, prev - 1))}
              disabled={equipmentPage === 1}
            >
              ◀ Anterior
            </button>
            <span className="result-count">Página {equipmentPage}/{equipmentTotalPages}</span>
            <button
              className="btn-secondary"
              onClick={() => setEquipmentPage(prev => Math.min(equipmentTotalPages, prev + 1))}
              disabled={equipmentPage === equipmentTotalPages}
            >
              Próxima ▶
            </button>
          </div>
        )}

        {showEquipmentForm && (
          <div className="form-container">
            <EquipmentForm
              onSubmit={handleAddEquipment}
              onCancel={() => setShowEquipmentForm(false)}
            />
          </div>
        )}

        <EquipmentMovementModal
          isOpen={showEquipmentMovementModal}
          onClose={() => {
            setShowEquipmentMovementModal(false);
            setMovementEquipmentId('');
          }}
          onSubmit={handleEquipmentMovementSubmit}
          equipamentos={equipmentsSource}
          initialEquipmentId={movementEquipmentId}
        />

        <EquipmentTable
          equipments={visibleEquipments}
          onEdit={(id) => setEditingEquipmentId(id)}
          onDelete={handleDeleteEquipment}
          onMove={handleOpenEquipmentMovement}
          editingId={editingEquipmentId}
          onCancelEdit={() => setEditingEquipmentId(null)}
          onSaveEdit={handleEditEquipment}
          showMoveAction
          selectedIds={selectedEquipmentIds}
          onToggleSelect={handleToggleEquipmentSelect}
          onToggleSelectAll={handleToggleAllEquipments}
        />
      </div>
      )}
    </div>
  );
}
