import React, { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { useDataContext } from '../context/DataContext';
import { useAuthContext } from '../context/AuthContext';
import './AdminBudget.css';

const LI_TEMPLATE_COLUMNS = [
  'Item',
  'Descrição',
  'Un',
  'Total',
  'Disciplina',
  'Grupo de Material',
  'Prazo',
  'CustoUnit MAT',
  'Valor Total',
  'Valor Total MO',
  'Material',
  'Mão de Obra',
  'Total Geral',
  'Dim',
  'kg',
  'm²/m',
  'Qtde',
  'Área',
  'Área 2',
  'Área 3',
  'Fornecedor',
  'Custo MO Obra',
  'Frete',
  'FD?',
  'Valor Total Serv.',
  'hh Ref',
  'hh Ajust',
  'hh Total',
  'Valor de Venda Total (R$)',
  'Total Venda',
];

const LI_SHEET_ALIASES = [
  'li',
  'lista de materiais/servicos',
  'lista de material/servicos',
  'lista de materiais servicos',
  'lista material servicos',
  'lista de materiais',
  'materiais/servicos',
  'materiais servicos',
];

const LI_HEADER_HINTS = [
  'item',
  'descricao',
  'un',
  'total',
  'area',
  'disciplina',
  'grupo de material',
  'prazo',
  'custounit mat',
  'valor total',
  'valor total mo',
  'mao de obra',
  'fornecedor',
  'material',
  'custo',
  'frete',
];

const LI_IMPORT_COLUMNS = [
  { key: 'col_a', index: 0, fallbackHeader: 'A - Item' },
  { key: 'col_b', index: 1, fallbackHeader: 'B - Descrição' },
  { key: 'col_g', index: 6, fallbackHeader: 'G - Un' },
  { key: 'col_k', index: 10, fallbackHeader: 'K - Total' },
  { key: 'col_m', index: 12, fallbackHeader: 'M - Grupo de Material' },
  { key: 'col_p', index: 15, fallbackHeader: 'P - Prazo' },
  { key: 'col_al', index: 37, fallbackHeader: 'AL - Valor Total' },
  { key: 'col_am', index: 38, fallbackHeader: 'AM - Material' },
  { key: 'col_an', index: 39, fallbackHeader: 'AN - Mão de Obra' },
];

export default function AdminBudget() {
  const {
    obras,
    obraAtivaId,
    all_orcamentos,
    all_produtos,
    all_equipamentos,
    addOrcamento,
    updateOrcamento,
    deleteOrcamento,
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
  const [statusFiltro, setStatusFiltro] = useState('todos');
  const [form, setForm] = useState({
    obra_id: obraInicialId,
    tipo: 'material',
    status: 'requisitado',
    nome: '',
    codigo: '',
    categoria: '',
    unidade: 'un',
    quantidade: 1,
    valor_unitario: 0,
    fornecedor: '',
    observacao: '',
  });
  const [editingId, setEditingId] = useState(null);
  const fileInputRef = useRef(null);
  const liInputRef = useRef(null);
  const [liColumns, setLiColumns] = useState([]);
  const [liRows, setLiRows] = useState([]);
  const [liSearch, setLiSearch] = useState('');
  const [importMode, setImportMode] = useState('principal');
  const [origemFiltro, setOrigemFiltro] = useState('todos');
  const [tipoFiltro, setTipoFiltro] = useState('todos');
  const [itemSearch, setItemSearch] = useState('');

  const normalizeHeader = (value) => String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[²]/g, '2')
    .replace(/[°º]/g, '')
    .replace(/[()]/g, ' ')
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .trim();

  const parseNumberBR = (value) => {
    if (value === null || value === undefined || value === '') return 0;
    if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
    const cleaned = String(value)
      .replace(/\./g, '')
      .replace(',', '.')
      .replace(/[^0-9.-]/g, '');
    return Number(cleaned) || 0;
  };

  const formatCurrencyBR = (value) => `R$ ${Number(value || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

  const formatImportedCurrency = (rawValue, fallbackValue) => {
    const raw = String(rawValue || '').trim();
    if (!raw) return formatCurrencyBR(fallbackValue);
    if (/r\$/i.test(raw)) return raw;

    const parsed = parseNumberBR(raw);
    if (Number.isFinite(parsed)) return formatCurrencyBR(parsed);
    return raw;
  };

  const getEstoqueAtual = (item) => {
    const obraId = Number(item.obra_id);
    const source = item.tipo === 'equipamento' ? (all_equipamentos || []) : (all_produtos || []);
    const list = source.filter(entry => entry.obra_id === obraId || entry.scope === 'global');

    const byCode = item.codigo?.trim()
      ? list.find(entry => String(entry.codigo || '').trim().toLowerCase() === item.codigo.trim().toLowerCase())
      : null;

    const byName = list.find(entry => String(entry.nome || '').trim().toLowerCase() === String(item.nome || '').trim().toLowerCase());
    const found = byCode || byName;
    return Number(found?.quantidade || 0);
  };

  const getOrigemItem = (item) => {
    const observacao = String(item?.observacao || '').toUpperCase();
    if (observacao.includes('[ADITIVO LI]')) return 'li_aditivo';
    if (observacao.includes('[CONTRATO LI]')) return 'li_principal';
    return 'manual';
  };

  const orcamentosDaObra = useMemo(() => {
    const obraId = Number(obraFiltroId);
    const query = normalizeHeader(itemSearch);

    const compareByPlanilha = (a, b) => {
      const ordemA = Number(a.ordem_planilha || 0);
      const ordemB = Number(b.ordem_planilha || 0);
      const hasA = ordemA > 0;
      const hasB = ordemB > 0;

      if (hasA && hasB) return ordemA - ordemB;
      if (hasA && !hasB) return -1;
      if (!hasA && hasB) return 1;

      return new Date(b.created_at || 0) - new Date(a.created_at || 0);
    };

    return (all_orcamentos || [])
      .filter(item => item.obra_id === obraId)
      .filter(item => statusFiltro === 'todos' ? true : (item.status || 'requisitado') === statusFiltro)
      .filter(item => origemFiltro === 'todos' ? true : getOrigemItem(item) === origemFiltro)
      .filter(item => {
        if (tipoFiltro === 'todos') return true;
        const itemTipo = item.tipo || 'material';
        const itemCategoria = (item.categoria || '').toLowerCase();
        
        // Mapeamento de filtros para tipos e categorias
        if (tipoFiltro === 'material') return itemTipo === 'material' && !itemCategoria.includes('consumo') && !itemCategoria.includes('administrat');
        if (tipoFiltro === 'equipamento') return itemTipo === 'equipamento';
        if (tipoFiltro === 'consumo') return itemCategoria.includes('consumo');
        if (tipoFiltro === 'administrativo') return itemCategoria.includes('administrat');
        if (tipoFiltro === 'mao_de_obra') return itemCategoria.includes('mão de obra') || itemCategoria.includes('mao de obra');
        
        return true;
      })
      .filter(item => {
        if (!query) return true;
        const base = normalizeHeader([
          item.nome,
          item.codigo,
          item.categoria,
          item.fornecedor,
          item.observacao,
        ].filter(Boolean).join(' '));
        return base.includes(query);
      })
      .sort(compareByPlanilha);
  }, [all_orcamentos, obraFiltroId, statusFiltro, origemFiltro, tipoFiltro, itemSearch]);

  const totais = useMemo(() => {
    return orcamentosDaObra.reduce((acc, item) => {
      const subtotal = (Number(item.quantidade) || 0) * (Number(item.valor_unitario) || 0);
      const categoria = (item.categoria || '').toLowerCase();
      
      acc.geral += subtotal;
      
      // Classificar por categoria detalhada
      if (categoria.includes('mão de obra') || categoria.includes('mao de obra')) {
        acc.mao_de_obra += subtotal;
      } else if (categoria.includes('consumo')) {
        acc.consumo += subtotal;
      } else if (categoria.includes('administrat')) {
        acc.administrativo += subtotal;
      } else if (item.tipo === 'equipamento') {
        acc.equipamentos += subtotal;
      } else {
        acc.materiais += subtotal;
      }
      
      return acc;
    }, { geral: 0, materiais: 0, equipamentos: 0, consumo: 0, administrativo: 0, mao_de_obra: 0 });
  }, [orcamentosDaObra]);

  const resumoOperacional = useMemo(() => {
    const totalItens = orcamentosDaObra.length;
    const requisitado = orcamentosDaObra.reduce((sum, item) => sum + (Number(item.quantidade) || 0), 0);
    const consumido = orcamentosDaObra.reduce((sum, item) => sum + (Number(item.quantidade_consumida) || 0), 0);
    const desvioLiquido = consumido - requisitado;

    const status = orcamentosDaObra.reduce((acc, item) => {
      const key = item.status || 'requisitado';
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {
      requisitado: 0,
      aguardando_entrega: 0,
      entregue: 0,
    });

    return {
      totalItens,
      requisitado,
      consumido,
      desvioLiquido,
      status,
    };
  }, [orcamentosDaObra]);

  const liRowsFiltradas = useMemo(() => {
    const query = String(liSearch || '').trim().toLowerCase();
    if (!query) return liRows;
    return liRows.filter((row) =>
      liColumns.some((col) => String(row[col] || '').toLowerCase().includes(query))
    );
  }, [liRows, liColumns, liSearch]);

  const resumoOrigem = useMemo(() => {
    return orcamentosDaObra.reduce((acc, item) => {
      const key = getOrigemItem(item);
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {
      manual: 0,
      li_principal: 0,
      li_aditivo: 0,
    });
  }, [orcamentosDaObra]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        obra_id: Number(form.obra_id),
        quantidade: Number(form.quantidade),
        valor_unitario: Number(form.valor_unitario),
        quantidade_consumida: Number(form.quantidade_consumida || 0),
      };

      if (editingId) {
        updateOrcamento(editingId, payload);
      } else {
        addOrcamento(payload);
      }

      setForm(prev => ({
        ...prev,
        tipo: 'material',
        status: 'requisitado',
        nome: '',
        codigo: '',
        categoria: '',
        unidade: 'un',
        quantidade: 1,
        valor_unitario: 0,
        fornecedor: '',
        observacao: '',
      }));
      setEditingId(null);
    } catch (error) {
      alert(error.message || 'Falha ao salvar item de orçamento');
    }
  };

  const handleEdit = (item) => {
    setEditingId(item.id);
    setForm({
      obra_id: item.obra_id,
      tipo: item.tipo || 'material',
      nome: item.nome || '',
      codigo: item.codigo || '',
      categoria: item.categoria || '',
      unidade: item.unidade || 'un',
      status: item.status || 'requisitado',
      quantidade: item.quantidade || 1,
      quantidade_consumida: item.quantidade_consumida || 0,
      valor_unitario: item.valor_unitario || 0,
      fornecedor: item.fornecedor || '',
      observacao: item.observacao || '',
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm(prev => ({
      ...prev,
      tipo: 'material',
      status: 'requisitado',
      nome: '',
      codigo: '',
      categoria: '',
      unidade: 'un',
      quantidade: 1,
      valor_unitario: 0,
      fornecedor: '',
      observacao: '',
    }));
  };

  const handleDelete = (item) => {
    const confirmed = window.confirm(`Excluir item "${item.nome}" do orçamento?`);
    if (!confirmed) return;
    deleteOrcamento(item.id);
    if (editingId === item.id) {
      cancelEdit();
    }
  };

  const exportCsv = () => {
    const obraId = Number(obraFiltroId);
    const obraSelecionada = obrasDisponiveis.find(o => o.id === obraId);
    const escapeCsv = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;

    const header = [
      'obra_codigo',
      'obra_nome',
      'tipo',
      'nome',
      'codigo',
      'categoria',
      'status',
      'unidade',
      'quantidade',
      'quantidade_consumida',
      'desvio',
      'valor_unitario',
      'subtotal',
      'fornecedor',
      'observacao',
    ];

    const rows = orcamentosDaObra.map(item => {
      const subtotal = (Number(item.quantidade) || 0) * (Number(item.valor_unitario) || 0);
      const desvio = (Number(item.quantidade_consumida) || 0) - (Number(item.quantidade) || 0);
      return [
        obraSelecionada?.codigo || '',
        obraSelecionada?.nome || '',
        item.tipo,
        item.nome,
        item.codigo || '',
        item.categoria || '',
        item.status || 'previsto',
        item.unidade || '',
        item.quantidade,
        item.quantidade_consumida || 0,
        desvio,
        item.valor_unitario,
        subtotal,
        item.fornecedor || '',
        item.observacao || '',
      ].map(escapeCsv).join(';');
    });

    const csv = [header.join(';'), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `orcamento_${obraSelecionada?.codigo || 'obra'}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const exportExcel = () => {
    const obraId = Number(obraFiltroId);
    const obraSelecionada = obrasDisponiveis.find(o => o.id === obraId);
    
    // Cria cabeçalho
    const headers = [
      'Item',
      'Descrição',
      'Un',
      'Total',
      'Disciplina',
      'Grupo de Material',
      'Prazo',
      'CustoUnit MAT',
      'Valor Total',
      'Valor Total MO',
      'Material',
      'Mão de Obra',
      'Total Geral',
      'Status',
      'Fornecedor'
    ];

    // Prepara dados preservando tipos
    const rows = orcamentosDaObra.map(item => {
      const quantidade = Number(item.quantidade) || 0;
      const valorUnitario = Number(item.valor_unitario) || 0;
      const valorTotal = quantidade * valorUnitario;
      const valorTotalMo = Number(item.valor_total_mo_importado || item.valor_total_mo || 0);
      const valorMaoObra = Number(item.mao_obra_importado || 0);
      const totalGeral = valorTotal + valorTotalMo;
      
      const disciplina = (() => {
        const categoria = (item.categoria || '').toLowerCase();
        if (categoria.includes('mão de obra') || categoria.includes('mao de obra')) return 'Mão de Obra';
        if (categoria.includes('consumo')) return 'Consumo';
        if (categoria.includes('administrat')) return 'Administrativo';
        if (item.tipo === 'equipamento') return 'Equipamento';
        return 'Material';
      })();

      return [
        item.codigo || '',
        item.nome || '',
        item.unidade || 'un',
        quantidade,
        disciplina,
        item.categoria || '',
        item.prazo || '',
        valorUnitario,
        valorTotal,
        valorTotalMo,
        valorTotal,
        valorMaoObra,
        totalGeral,
        item.status || 'requisitado',
        item.fornecedor || ''
      ];
    });

    // Cria planilha
    const wsData = [headers, ...rows];
    const ws = XLSX.utils.aoa_to_sheet(wsData);

    // Configura larguras das colunas
    const colWidths = [
      { wch: 10 },  // Item
      { wch: 40 },  // Descrição
      { wch: 6 },   // Un
      { wch: 10 },  // Total
      { wch: 15 },  // Disciplina
      { wch: 20 },  // Grupo de Material
      { wch: 10 },  // Prazo
      { wch: 12 },  // CustoUnit MAT
      { wch: 14 },  // Valor Total
      { wch: 14 },  // Valor Total MO
      { wch: 14 },  // Material
      { wch: 14 },  // Mão de Obra
      { wch: 14 },  // Total Geral
      { wch: 12 },  // Status
      { wch: 20 }   // Fornecedor
    ];
    ws['!cols'] = colWidths;

    // Formata células numéricas como moeda (colunas de valor)
    const range = XLSX.utils.decode_range(ws['!ref']);
    for (let R = range.s.r + 1; R <= range.e.r; ++R) {
      // Colunas de valores: H, I, J, K, L, M (índices 7 a 12)
      for (let C = 7; C <= 12; ++C) {
        const cellAddress = XLSX.utils.encode_cell({ r: R, c: C });
        if (ws[cellAddress] && typeof ws[cellAddress].v === 'number') {
          ws[cellAddress].z = 'R$ #,##0.00';
          ws[cellAddress].t = 'n';
        }
      }
      // Coluna quantidade (índice 3)
      const qtyAddress = XLSX.utils.encode_cell({ r: R, c: 3 });
      if (ws[qtyAddress] && typeof ws[qtyAddress].v === 'number') {
        ws[qtyAddress].z = '#,##0.00';
        ws[qtyAddress].t = 'n';
      }
    }

    // Cria workbook
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Orçamento');

    // Exporta
    XLSX.writeFile(wb, `Orcamento_${obraSelecionada?.codigo || 'obra'}.xlsx`, {
      bookType: 'xlsx',
      cellDates: true,
      type: 'buffer'
    });
  };

  const parseCsvLine = (line, delimiter) => {
    const values = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i += 1) {
      const char = line[i];
      const next = line[i + 1];

      if (char === '"') {
        if (inQuotes && next === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === delimiter && !inQuotes) {
        values.push(current);
        current = '';
      } else {
        current += char;
      }
    }

    values.push(current);
    return values.map(value => value.trim());
  };

  const handleImportClick = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleImportLiClick = (mode) => {
    setImportMode(mode);
    if (liInputRef.current) {
      liInputRef.current.value = '';
      liInputRef.current.click();
    }
  };

  const getFieldFromRow = (row, aliases) => {
    const matchesAlias = (normalizedKey, alias) => {
      if (!normalizedKey || !alias) return false;
      if (normalizedKey === alias) return true;
      return normalizedKey.startsWith(`${alias} `)
        || normalizedKey.endsWith(` ${alias}`)
        || normalizedKey.includes(` ${alias} `);
    };

    const entries = Object.entries(row);
    for (const [key, value] of entries) {
      const normalizedKey = normalizeHeader(key);
      if (aliases.some(alias => matchesAlias(normalizedKey, normalizeHeader(alias)))) {
        return value;
      }
    }
    return '';
  };

  const mapLiRowToOrcamento = (row, mode) => {
    const descricao = String(row.col_b ?? getFieldFromRow(row, ['descricao', 'descricao do item', 'col_b', 'nome', 'insumo', 'servico'])).trim();

    const itemCodigo = String(
      row.col_a ?? getFieldFromRow(row, ['codigo', 'cod', 'item codigo', 'item', 'col_a'])
    ).trim();

    const nome = String(descricao || itemCodigo).trim();

    if (!nome) return null;
    const nomeNorm = normalizeHeader(nome);
    if (nomeNorm.startsWith('total') || nomeNorm.startsWith('subtotal')) return null;

    const tipoRaw = String(getFieldFromRow(row, ['tipo', 'natureza'])).toLowerCase();
    const tipo = tipoRaw.includes('equip') ? 'equipamento' : 'material';

    const quantidade = parseNumberBR(getFieldFromRow(row, [
      'quantidade',
      'qtd',
      'qtde',
      'quant',
      'total qtd',
      'total qtde',
      'total quantidade',
      'total',
    ])) || 1;
    const valorKRaw = String(row.col_k ?? '').trim();
    const valorImportadoK = parseNumberBR(valorKRaw);
    const valorImportadoAl = parseNumberBR(String(row.col_al ?? '').trim());
    const valorImportadoAm = parseNumberBR(String(row.col_am ?? '').trim());
    const valorImportadoAn = parseNumberBR(String(row.col_an ?? '').trim());

    const valorUnitario = parseNumberBR(getFieldFromRow(row, [
      'custounit mat',
      'custo unit mat',
      'custo unitario',
      'custo unitario mat',
      'valor unitario',
      'valor_unitario',
      'vlr unitario',
      'preco unitario',
      'valor',
      'valor total',
      'valor total serv',
      'valor total servicos',
      'valor total venda total r$',
      'valor de venda total r$',
      'total venda',
      'total geral',
      'custo servicos',
      'custo servicos subcontratados',
      'custo servico',
    ])) || valorImportadoK || 0;

    const observacaoOriginal = String(getFieldFromRow(row, ['observacao', 'obs', 'detalhe']) || '').trim();

    return {
      obra_id: Number(obraFiltroId || form.obra_id),
      tipo,
      status: 'requisitado',
      nome,
      codigo: itemCodigo,
      categoria: String(getFieldFromRow(row, ['categoria', 'grupo', 'classe', 'grupo de material', 'col_m'])).trim(),
      unidade: String(getFieldFromRow(row, ['unidade', 'un', 'und', 'unid', 'col_g']) || 'un').trim() || 'un',
      quantidade: quantidade || 1,
      quantidade_consumida: 0,
      valor_unitario: valorUnitario,
      valor_k_raw: valorKRaw,
      custo_unit_mat_importado: valorImportadoK || valorUnitario,
      valor_total_importado: valorImportadoAl || valorImportadoK || (valorUnitario * (quantidade || 1)),
      valor_total_mo_importado: valorImportadoAn || 0,
      material_importado: valorImportadoAm || valorImportadoAl || valorImportadoK || (valorUnitario * (quantidade || 1)),
      mao_obra_importado: valorImportadoAn || 0,
      total_geral_importado: (valorImportadoAm || 0) + (valorImportadoAn || 0) || valorImportadoAl || valorImportadoK || (valorUnitario * (quantidade || 1)),
      fornecedor: '',
      prazo: String(getFieldFromRow(row, ['prazo', 'col_p'])).trim(),
      ordem_planilha: Number(row._sheet_row || 0),
      observacao: `${mode === 'aditivo' ? '[ADITIVO LI]' : '[CONTRATO LI]'} ${observacaoOriginal}`.trim(),
    };
  };

  const extractLiSheet = (workbook) => {
    const sheetNames = Object.keys(workbook.Sheets);
    const liSheetName = sheetNames.find((name) => {
      const normalizedName = normalizeHeader(name);
      return LI_SHEET_ALIASES.some(alias => normalizedName === alias || normalizedName.includes(alias) || alias.includes(normalizedName));
    }) || sheetNames[0];

    if (!liSheetName) {
      throw new Error('Não foi encontrada aba para importação na planilha.');
    }

    const sheet = workbook.Sheets[liSheetName];
    const rows = XLSX.utils.sheet_to_json(sheet, { 
      header: 1, 
      defval: '',
      raw: false,
      dateNF: 'dd/mm/yyyy'
    });
    if (!rows.length) {
      throw new Error(`A aba "${liSheetName}" está vazia.`);
    }

    let headerIndex = -1;
    let bestScore = -1;
    const scanLimit = Math.min(rows.length, 40);

    for (let i = 0; i < scanLimit; i += 1) {
      const line = rows[i] || [];
      const normalizedCells = line.map(cell => normalizeHeader(cell)).filter(Boolean);
      const nonEmpty = normalizedCells.length;
      const hintMatches = normalizedCells.reduce((acc, cell) => {
        const matched = LI_HEADER_HINTS.some(hint => cell.includes(hint) || hint.includes(cell));
        return acc + (matched ? 1 : 0);
      }, 0);

      const score = (hintMatches * 10) + nonEmpty;
      if (score > bestScore) {
        bestScore = score;
        headerIndex = i;
      }
    }

    if (headerIndex < 0) {
      throw new Error('Não foi possível identificar o cabeçalho da planilha LI.');
    }

    const range = XLSX.utils.decode_range(sheet['!ref']);

    const getCellValue = (rowIndex, columnIndex) => {
      const address = XLSX.utils.encode_cell({ r: rowIndex, c: columnIndex });
      const cell = sheet[address];
      if (!cell) return '';
      
      // Preserva o valor formatado quando disponível
      if (cell.w !== undefined && cell.w !== null && String(cell.w).trim() !== '') {
        return String(cell.w).trim();
      }
      
      // Para números, preserva a precisão
      if (typeof cell.v === 'number') {
        return cell.v;
      }
      
      // Para datas, formata adequadamente
      if (cell.t === 'd' && cell.v instanceof Date) {
        return cell.v.toLocaleDateString('pt-BR');
      }
      
      return cell.v ?? '';
    };

    const selectedColumns = LI_IMPORT_COLUMNS.map((column) => {
      const headerFromSheet = String(getCellValue(headerIndex, column.index) || '').trim();
      return {
        ...column,
        header: String(headerFromSheet || column.fallbackHeader),
      };
    });

    const headers = selectedColumns.map((column) => column.header);

    const dataRows = [];
    for (let rowIndex = headerIndex + 1; rowIndex <= range.e.r; rowIndex += 1) {
      const obj = {};
      selectedColumns.forEach((column) => {
        const value = getCellValue(rowIndex, column.index);
        obj[column.header] = value;
        obj[column.key] = value;
      });

      obj._sheet_row = rowIndex + 1;

      const hasAnyValue = selectedColumns.some((column) => String(obj[column.key] || '').trim() !== '');
      if (!hasAnyValue) continue;
      dataRows.push(obj);
    }

    return { headers, dataRows, liSheetName };
  };

  const handleImportLi = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { 
        type: 'array',
        cellDates: true,
        cellNF: true,
        cellStyles: true,
        raw: false
      });
      const { headers, dataRows, liSheetName } = extractLiSheet(workbook);

      setLiColumns(headers);
      setLiRows(dataRows);

      let imported = 0;
      let skipped = 0;

      dataRows.forEach((row) => {
        const item = mapLiRowToOrcamento(row, importMode);
        if (!item) {
          skipped += 1;
          return;
        }

        try {
          addOrcamento(item);
          imported += 1;
        } catch {
          skipped += 1;
        }
      });

      if (imported === 0) {
        throw new Error('Não foi possível mapear itens válidos da planilha. Verifique se as colunas possuem Item/Descrição e Qtde/Un.');
      }

      alert(`Importação (${liSheetName}) ${importMode === 'aditivo' ? 'Aditivo' : 'Contrato Principal'} concluída com colunas A,B,G,K,M,P,AL,AM,AN. Itens importados: ${imported}. Itens ignorados: ${skipped}.`);
    } catch (error) {
      alert(error.message || 'Falha ao importar aba LI');
    }
  };

  const handleClearLiPreview = () => {
    setLiColumns([]);
    setLiRows([]);
    setLiSearch('');
  };

  const handleImportCsv = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const content = await file.text();
      const lines = content
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(Boolean);

      if (lines.length < 2) {
        throw new Error('CSV sem dados para importação');
      }

      const delimiter = lines[0].includes(';') ? ';' : ',';
      const header = parseCsvLine(lines[0], delimiter).map(h => h.replace(/^"|"$/g, '').toLowerCase());
      const headerIndex = Object.fromEntries(header.map((h, idx) => [h, idx]));

      if (headerIndex.nome === undefined || headerIndex.quantidade === undefined || headerIndex.valor_unitario === undefined) {
        throw new Error('CSV inválido. Colunas obrigatórias: nome, quantidade, valor_unitario');
      }

      const obraPorCodigo = new Map(obrasDisponiveis.map(obra => [obra.codigo?.toLowerCase(), obra.id]));
      const obraPadraoId = Number(obraFiltroId || form.obra_id);

      let imported = 0;
      let skipped = 0;

      for (let i = 1; i < lines.length; i += 1) {
        const cols = parseCsvLine(lines[i], delimiter).map(v => v.replace(/^"|"$/g, ''));
        if (!cols.some(Boolean)) {
          skipped += 1;
          continue;
        }

        const obraCodigo = (cols[headerIndex.obra_codigo] || '').trim().toLowerCase();
        const obraIdCsv = obraCodigo ? obraPorCodigo.get(obraCodigo) : null;
        const obraId = obraIdCsv || obraPadraoId;

        if (!obrasDisponiveis.some(obra => obra.id === Number(obraId))) {
          skipped += 1;
          continue;
        }

        const item = {
          obra_id: Number(obraId),
          tipo: (cols[headerIndex.tipo] || 'material').trim().toLowerCase() === 'equipamento' ? 'equipamento' : 'material',
          status: (cols[headerIndex.status] || '').trim().toLowerCase().replace(' ', '_') || 'requisitado',
          nome: (cols[headerIndex.nome] || '').trim(),
          codigo: (cols[headerIndex.codigo] || '').trim(),
          categoria: (cols[headerIndex.categoria] || '').trim(),
          unidade: (cols[headerIndex.unidade] || 'un').trim() || 'un',
          quantidade: Number(String(cols[headerIndex.quantidade] || '').replace(',', '.')),
          quantidade_consumida: Number(String(cols[headerIndex.quantidade_consumida] || '0').replace(',', '.')),
          valor_unitario: Number(String(cols[headerIndex.valor_unitario] || '').replace(',', '.')),
          fornecedor: (cols[headerIndex.fornecedor] || '').trim(),
          observacao: (cols[headerIndex.observacao] || '').trim(),
        };

        try {
          addOrcamento(item);
          imported += 1;
        } catch (_) {
          skipped += 1;
        }
      }

      alert(`Importação concluída. Itens importados: ${imported}. Itens ignorados: ${skipped}.`);
    } catch (error) {
      alert(error.message || 'Falha ao importar CSV');
    }
  };

  return (
    <div className="admin-budget-page">
      <h1>Administração de Orçamento</h1>
      <p className="page-subtitle">Inclusão da lista de orçamento de materiais e equipamentos por obra</p>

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
            <h2>Lista de Orçamento</h2>
            <div className="budget-header-actions">
              <select value={obraFiltroId} onChange={(e) => setObraFiltroId(e.target.value)}>
                {obrasDisponiveis.map(obra => (
                  <option key={obra.id} value={obra.id}>{obra.codigo} - {obra.nome}</option>
                ))}
              </select>
              <select value={statusFiltro} onChange={(e) => setStatusFiltro(e.target.value)}>
                <option value="todos">Todos os status</option>
                <option value="requisitado">Requisitado</option>
                <option value="aguardando_entrega">Aguardando entrega</option>
                <option value="entregue">Entregue</option>
              </select>
              <select value={origemFiltro} onChange={(e) => setOrigemFiltro(e.target.value)}>
                <option value="todos">Todas as origens</option>
                <option value="manual">Manual</option>
                <option value="li_principal">LI Principal</option>
                <option value="li_aditivo">LI Aditivo</option>
              </select>
              <select value={tipoFiltro} onChange={(e) => setTipoFiltro(e.target.value)}>
                <option value="todos">Todos os tipos</option>
                <option value="material">📦 Material</option>
                <option value="equipamento">⚙️ Equipamento</option>
                <option value="consumo">🔧 Consumo</option>
                <option value="administrativo">💼 Administrativo</option>
                <option value="mao_de_obra">👷 Mão de Obra</option>
              </select>
              <input
                className="budget-search-input"
                type="text"
                value={itemSearch}
                onChange={(e) => setItemSearch(e.target.value)}
                placeholder="Buscar item, código, categoria..."
              />
              {isAdmin && (
              <>
              <button type="button" className="btn-secondary" onClick={handleImportClick}>
                ⬆️ Importar CSV
              </button>
              <button type="button" className="btn-secondary" onClick={() => handleImportLiClick('principal')}>
                📄 Importar LI (Principal)
              </button>
              <button type="button" className="btn-secondary" onClick={() => handleImportLiClick('aditivo')}>
                📎 Importar LI (Aditivo)
              </button>
              <button type="button" className="btn-secondary" onClick={exportCsv}>
                ⬇️ Exportar CSV
              </button>
              <button type="button" className="btn-secondary" onClick={exportExcel}>
                📊 Exportar Excel
              </button>
              </>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleImportCsv}
                style={{ display: 'none' }}
              />
              <input
                ref={liInputRef}
                type="file"
                accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                onChange={handleImportLi}
                style={{ display: 'none' }}
              />
            </div>
          </div>

          {/* Resumo por Categoria */}
          <div className="budget-summary-cards" style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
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
              <div style={{ fontSize: '0.85em', color: '#666', marginBottom: '4px' }}>📦 Material</div>
              <div style={{ fontSize: '1.3em', fontWeight: 'bold', color: '#007bff' }}>
                {totais.materiais.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
              </div>
            </div>
            <div style={{
              padding: '12px',
              backgroundColor: 'white',
              borderRadius: '6px',
              borderLeft: '4px solid #6c757d',
              boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
            }}>
              <div style={{ fontSize: '0.85em', color: '#666', marginBottom: '4px' }}>⚙️ Equipamento</div>
              <div style={{ fontSize: '1.3em', fontWeight: 'bold', color: '#6c757d' }}>
                {totais.equipamentos.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
              </div>
            </div>
            <div style={{
              padding: '12px',
              backgroundColor: 'white',
              borderRadius: '6px',
              borderLeft: '4px solid #fd7e14',
              boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
            }}>
              <div style={{ fontSize: '0.85em', color: '#666', marginBottom: '4px' }}>🔧 Consumo</div>
              <div style={{ fontSize: '1.3em', fontWeight: 'bold', color: '#fd7e14' }}>
                {totais.consumo.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
              </div>
            </div>
            <div style={{
              padding: '12px',
              backgroundColor: 'white',
              borderRadius: '6px',
              borderLeft: '4px solid #17a2b8',
              boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
            }}>
              <div style={{ fontSize: '0.85em', color: '#666', marginBottom: '4px' }}>💼 Administrativo</div>
              <div style={{ fontSize: '1.3em', fontWeight: 'bold', color: '#17a2b8' }}>
                {totais.administrativo.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
              </div>
            </div>
            <div style={{
              padding: '12px',
              backgroundColor: 'white',
              borderRadius: '6px',
              borderLeft: '4px solid #ffc107',
              boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
            }}>
              <div style={{ fontSize: '0.85em', color: '#666', marginBottom: '4px' }}>👷 Mão de Obra</div>
              <div style={{ fontSize: '1.3em', fontWeight: 'bold', color: '#e68900' }}>
                {totais.mao_de_obra.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
              </div>
            </div>
            <div style={{
              padding: '12px',
              backgroundColor: 'white',
              borderRadius: '6px',
              borderLeft: '4px solid #28a745',
              boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
            }}>
              <div style={{ fontSize: '0.85em', color: '#666', marginBottom: '4px' }}>💰 TOTAL GERAL</div>
              <div style={{ fontSize: '1.3em', fontWeight: 'bold', color: '#28a745' }}>
                {totais.geral.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
              </div>
            </div>
          </div>

          <div className="budget-table-wrapper">
            <table className="budget-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Descrição</th>
                  <th>Un</th>
                  <th>Total</th>
                  <th>Disciplina</th>
                  <th>Grupo de Material</th>
                  <th>Prazo</th>
                  <th>CustoUnit MAT</th>
                  <th>Valor Total</th>
                  <th>Valor Total MO</th>
                  <th>Material</th>
                  <th>Mão de Obra</th>
                  <th>Total</th>
                  {isAdmin && <th>Ações</th>}
                </tr>
              </thead>
              <tbody>
                {orcamentosDaObra.length === 0 ? (
                  <tr>
                    <td colSpan={isAdmin ? 14 : 13} className="empty-row">Nenhum item cadastrado para os filtros selecionados.</td>
                  </tr>
                ) : (
                  orcamentosDaObra.map(item => {
                    const quantidade = Number(item.quantidade) || 1;
                    const valorUnitario = Number(item.valor_unitario) || 0;
                    const subtotalCalculado = quantidade * valorUnitario;

                    const custoUnitMat = Number(item.custo_unit_mat_importado ?? valorUnitario ?? 0);
                    const valorTotal = Number(item.valor_total_importado ?? subtotalCalculado ?? 0);
                    const valorTotalMo = Number(item.valor_total_mo_importado ?? item.valor_total_mo ?? item.mao_de_obra ?? 0);
                    const valorMaterial = Number(item.material_importado ?? valorTotal ?? 0);
                    const valorMaoObra = Number(item.mao_obra_importado ?? valorTotalMo ?? 0);
                    const totalGeral = Number(item.total_geral_importado ?? (valorMaterial + valorMaoObra));

                    const prazoTexto = String(item.prazo || '').trim();
                    const valorKRaw = String(item.valor_k_raw || '').trim();

                    const custoUnitMatDisplay = formatImportedCurrency(valorKRaw, custoUnitMat);
                    const valorTotalDisplay = formatImportedCurrency(valorKRaw, valorTotal);
                    const valorMaterialDisplay = formatImportedCurrency(valorKRaw, valorMaterial);
                    const totalGeralDisplay = formatImportedCurrency(valorKRaw, totalGeral);
                    return (
                      <tr key={item.id}>
                        <td>{item.codigo || '—'}</td>
                        <td className="descricao-cell">
                          <strong>{item.nome}</strong>
                        </td>
                        <td>{item.unidade || 'un'}</td>
                        <td>{quantidade.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}</td>
                        <td>
                          {(() => {
                            const categoria = (item.categoria || '').toLowerCase();
                            if (categoria.includes('mão de obra') || categoria.includes('mao de obra')) return '👷 Mão de Obra';
                            if (categoria.includes('consumo')) return '🔧 Consumo';
                            if (categoria.includes('administrat')) return '💼 Administrativo';
                            if (item.tipo === 'equipamento') return '⚙️ Equipamento';
                            return '📦 Material';
                          })()}
                        </td>
                        <td>{item.categoria || '—'}</td>
                        <td>{prazoTexto || '—'}</td>
                        <td>{custoUnitMatDisplay}</td>
                        <td>{valorTotalDisplay}</td>
                        <td>{formatCurrencyBR(valorTotalMo)}</td>
                        <td>{valorMaterialDisplay}</td>
                        <td>{formatCurrencyBR(valorMaoObra)}</td>
                        <td>{totalGeralDisplay}</td>
                        {isAdmin && (
                          <td>
                            <button className="btn-small btn-delete" type="button" onClick={() => handleDelete(item)}>
                              🗑️ Excluir
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })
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
