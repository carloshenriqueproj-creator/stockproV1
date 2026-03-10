import React, { useMemo, useRef, useState } from 'react';
import { loadAutoTable, loadJsPDF, loadXLSX } from '../utils/lazyModules';
import {
  ResponsiveContainer,
  CartesianGrid,
  Tooltip,
  Legend,
  XAxis,
  YAxis,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { useDataContext } from '../context/DataContext';
import './TeamManagement.css';
import './Equipment.css';
import './ThirdParties.css';

const STATUS_CONTRATO_OPTIONS = ['ativo', 'andamento', 'pendente', 'concluido'];
const PERIODICIDADE_OPTIONS = ['mensal', 'quinzenal'];
const STATUS_MEDICAO_OPTIONS = ['em_analise', 'aprovada', 'reprovada', 'faturada'];

const normalizeText = (value) => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .trim();

const formatCurrency = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export default function ThirdParties() {
  const {
    terceiros = [],
    medicoes = [],
    addTerceiro,
    updateTerceiro,
    deleteTerceiro,
    addMedicao,
    updateMedicao,
    deleteMedicao,
    obraAtiva,
  } = useDataContext();

  const [showContractForm, setShowContractForm] = useState(false);
  const [editingContractId, setEditingContractId] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [medicaoContractId, setMedicaoContractId] = useState(null);
  const [showMedicaoModal, setShowMedicaoModal] = useState(false);
  const [pdfViewerContractId, setPdfViewerContractId] = useState(null);
  const [medicaoItemQuantidades, setMedicaoItemQuantidades] = useState({});

  const sheetInputRef = useRef(null);
  const pdfInputRef = useRef(null);

  const [contractForm, setContractForm] = useState({
    nome: '',
    empresa: '',
    responsavel: '',
    status: 'ativo',
    periodicidade_medicao: 'mensal',
    data_inicio: '',
    data_fim: '',
    valor: '',
    descricao: '',
    itens_planilha: [],
    pdf_nome: '',
    pdf_data_url: '',
  });

  const [manualItemForm, setManualItemForm] = useState({
    item: '',
    unidade: '',
    quantidade: '',
    valor_unitario: '',
    percentual: '',
  });
  const [editingItemId, setEditingItemId] = useState(null);

  const [medicaoForm, setMedicaoForm] = useState({
    periodicidade: 'mensal',
    data_medicao: new Date().toISOString().slice(0, 10),
    status: 'em_analise',
    observacao: '',
  });
  const [reportFormat, setReportFormat] = useState('pdf');
  const [medicaoAjustes, setMedicaoAjustes] = useState([]);
  const [ajusteForm, setAjusteForm] = useState({
    descricao: '',
    tipo: 'desconto',
    valor: '',
  });

  const formatCurrencyInput = (value) => {
    const digits = String(value || '').replace(/\D/g, '');
    if (!digits) return '';
    const numeric = Number(digits) / 100;
    return numeric.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  const parseCurrencyInput = (value) => {
    if (!value) return 0;
    const cleaned = String(value)
      .replace(/\s/g, '')
      .replace('R$', '')
      .replace(/\./g, '')
      .replace(',', '.')
      .replace(/[^0-9.-]/g, '');
    return Number(cleaned) || 0;
  };

  const formatDate = (value) => {
    if (!value) return '-';
    const raw = String(value);
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      const [y, m, d] = raw.split('-');
      return `${d}/${m}/${y}`;
    }
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return raw;
    return parsed.toLocaleDateString('pt-BR');
  };

  const sanitizeFileName = (value) => String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9-_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '') || 'relatorio';

  const updateContractItems = (items) => {
    const normalizedItems = Array.isArray(items) ? items : [];
    const total = normalizedItems.reduce((sum, row) => sum + (Number(row.subtotal) || 0), 0);
    setContractForm((prev) => ({
      ...prev,
      itens_planilha: normalizedItems,
      valor: formatCurrency(total),
    }));
  };

  const contracts = useMemo(() => {
    return (Array.isArray(terceiros) ? terceiros : []).map((item) => {
      const itens = Array.isArray(item.itens_planilha) ? item.itens_planilha : [];
      const valorItens = itens.reduce((sum, row) => sum + (Number(row.subtotal) || 0), 0);
      const valorContratado = Number(item.valor || 0) || valorItens;

      return {
        ...item,
        itens_planilha: itens,
        valorContratado,
      };
    });
  }, [terceiros]);

  const getMedicaoValor = (medicao) => {
    const ajustesValor = Array.isArray(medicao?.ajustes_medicao)
      ? medicao.ajustes_medicao.reduce((sum, row) => sum + (Number(row.valor_ajuste) || 0), 0)
      : 0;

    if (Array.isArray(medicao?.itens_medidos) && medicao.itens_medidos.length > 0) {
      const itensValor = medicao.itens_medidos.reduce((sum, row) => sum + (Number(row.valor_medido) || 0), 0);
      return itensValor + ajustesValor;
    }
    return (Number(medicao?.valor_medido) || 0) + ajustesValor;
  };

  const getAjustesTotal = (ajustesList) => (Array.isArray(ajustesList)
    ? ajustesList.reduce((sum, row) => sum + (Number(row.valor_ajuste) || 0), 0)
    : 0);

  const addAjusteMedicao = () => {
    const descricao = String(ajusteForm.descricao || '').trim();
    const tipo = String(ajusteForm.tipo || 'desconto');
    const valorBase = parseCurrencyInput(ajusteForm.valor);

    if (!descricao) {
      alert('Informe a descrição do item de ajuste/desconto.');
      return;
    }

    if (!valorBase) {
      alert('Informe o valor do ajuste/desconto.');
      return;
    }

    const sinal = tipo === 'desconto' ? -1 : 1;
    const valorItensAtual = medicaoItemRows.reduce((sum, row) => sum + (Number(row.valorMedidoAtual) || 0), 0);
    const ajustesAtuais = getAjustesTotal(medicaoAjustes);
    const valorDisponivelParaDesconto = Math.max(0, valorItensAtual + ajustesAtuais);

    if (tipo === 'desconto' && valorBase > valorDisponivelParaDesconto) {
      alert(`Desconto maior que o valor disponível da medição (${formatCurrency(valorDisponivelParaDesconto)}).`);
      return;
    }

    setMedicaoAjustes((prev) => ([
      ...prev,
      {
        id: `ajuste-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        descricao,
        tipo,
        valor_ajuste: sinal * valorBase,
      },
    ]));

    setAjusteForm({ descricao: '', tipo: 'desconto', valor: '' });
  };

  const removeAjusteMedicao = (ajusteId) => {
    setMedicaoAjustes((prev) => prev.filter((row) => String(row.id) !== String(ajusteId)));
  };

  const getMedicaoItemQuantidade = (medicao, itemId) => {
    if (!Array.isArray(medicao?.itens_medidos)) return 0;
    const row = medicao.itens_medidos.find((entry) => String(entry.item_id) === String(itemId));
    return Number(row?.quantidade_medida) || 0;
  };

  const medicoesByContract = useMemo(() => {
    const grouped = {};
    (Array.isArray(medicoes) ? medicoes : []).forEach((item) => {
      const key = Number(item.terceiro_id || 0);
      if (!key) return;
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(item);
    });
    Object.keys(grouped).forEach((key) => {
      grouped[key] = grouped[key].sort((a, b) => String(b.data_medicao || '').localeCompare(String(a.data_medicao || '')));
    });
    return grouped;
  }, [medicoes]);

  const getTracking = (contract) => {
    const list = medicoesByContract[Number(contract.id)] || [];
    const valorMedido = list.reduce((sum, item) => sum + getMedicaoValor(item), 0);
    const percentualMedido = contract.valorContratado > 0
      ? Math.min(100, (valorMedido / contract.valorContratado) * 100)
      : Math.min(100, list.reduce((sum, item) => sum + (Number(item.percentual_medido) || 0), 0));

    const start = contract.data_inicio ? new Date(`${contract.data_inicio}T00:00:00`) : null;
    const end = contract.data_fim ? new Date(`${contract.data_fim}T00:00:00`) : null;
    const today = new Date();
    let percentualPrevisto = 0;
    if (start && end && end > start) {
      const totalMs = end.getTime() - start.getTime();
      const elapsed = Math.max(0, Math.min(today.getTime() - start.getTime(), totalMs));
      percentualPrevisto = (elapsed / totalMs) * 100;
    }

    const desvioPercentual = percentualMedido - percentualPrevisto;

    let statusDashboard = 'em_dia';
    if (percentualMedido >= 100) statusDashboard = 'concluido';
    else if (desvioPercentual <= -10) statusDashboard = 'atrasado';
    else if (desvioPercentual < 0) statusDashboard = 'atencao';

    return {
      percentualMedido,
      valorMedido,
      percentualPrevisto,
      desvioPercentual,
      statusDashboard,
    };
  };

  const filteredContracts = useMemo(() => {
    const query = normalizeText(search);
    return contracts.filter((item) => {
      const searchMatch = !query
        || normalizeText(item.nome).includes(query)
        || normalizeText(item.empresa).includes(query)
        || normalizeText(item.responsavel).includes(query);
      const statusMatch = !statusFilter || String(item.status || '').toLowerCase() === statusFilter;
      return searchMatch && statusMatch;
    });
  }, [contracts, search, statusFilter]);

  const dashboard = useMemo(() => {
    const totalContratos = filteredContracts.length;
    const valorContratado = filteredContracts.reduce((sum, item) => sum + item.valorContratado, 0);

    const trackingRows = filteredContracts.map((item) => ({ contract: item, tracking: getTracking(item) }));

    const valorMedido = trackingRows.reduce((sum, row) => sum + row.tracking.valorMedido, 0);
    const desvioMedio = trackingRows.length > 0
      ? trackingRows.reduce((sum, row) => sum + row.tracking.desvioPercentual, 0) / trackingRows.length
      : 0;

    const statusCount = trackingRows.reduce((acc, row) => {
      acc[row.tracking.statusDashboard] = (acc[row.tracking.statusDashboard] || 0) + 1;
      return acc;
    }, {});

    const statusChartData = [
      { nome: 'Em dia', key: 'em_dia', valor: statusCount.em_dia || 0 },
      { nome: 'Atenção', key: 'atencao', valor: statusCount.atencao || 0 },
      { nome: 'Atrasado', key: 'atrasado', valor: statusCount.atrasado || 0 },
      { nome: 'Concluído', key: 'concluido', valor: statusCount.concluido || 0 },
    ];

    const topDesvios = trackingRows
      .map((row) => ({
        nome: String(row.contract.nome || '').slice(0, 28),
        desvio: Number(row.tracking.desvioPercentual.toFixed(2)),
      }))
      .sort((a, b) => a.desvio - b.desvio)
      .slice(0, 6);

    const medicaoEvolutionMap = {};
    filteredContracts.forEach((contract) => {
      (medicoesByContract[Number(contract.id)] || []).forEach((med) => {
        const ref = String(med.referencia || med.data_medicao || '').slice(0, 7);
        if (!ref) return;
        if (!medicaoEvolutionMap[ref]) {
          medicaoEvolutionMap[ref] = { referencia: ref, valor: 0 };
        }
        medicaoEvolutionMap[ref].valor += getMedicaoValor(med);
      });
    });

    const medicaoEvolution = Object.values(medicaoEvolutionMap)
      .sort((a, b) => String(a.referencia).localeCompare(String(b.referencia)))
      .slice(-8);

    return {
      totalContratos,
      valorContratado,
      valorMedido,
      desvioMedio,
      statusChartData,
      topDesvios,
      medicaoEvolution,
    };
  }, [filteredContracts, medicoesByContract]);

  const resetContractForm = () => {
    setContractForm({
      nome: '',
      empresa: '',
      responsavel: '',
      status: 'ativo',
      periodicidade_medicao: 'mensal',
      data_inicio: '',
      data_fim: '',
      valor: '',
      descricao: '',
      itens_planilha: [],
      pdf_nome: '',
      pdf_data_url: '',
    });
    setManualItemForm({
      item: '',
      unidade: '',
      quantidade: '',
      valor_unitario: '',
      percentual: '',
    });
    setEditingItemId(null);
    setEditingContractId(null);
    setShowContractForm(false);
  };

  const importPlanilha = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const XLSX = await loadXLSX();
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheet = workbook.SheetNames[0];
      const ws = workbook.Sheets[firstSheet];
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true });

      if (!rows.length) throw new Error('Planilha vazia.');

      const header = rows[0].map((col) => normalizeText(col));
      const idxItem = header.findIndex((h) => ['item', 'descricao', 'servico', 'serviço'].includes(h));
      const idxQtd = header.findIndex((h) => ['quantidade', 'qtd', 'qtde'].includes(h));
      const idxValor = header.findIndex((h) => ['valor', 'valor_unitario', 'vl_unit'].includes(h));
      const idxPerc = header.findIndex((h) => ['percentual', 'porcentagem', '%'].includes(h));
      const idxUn = header.findIndex((h) => ['unidade', 'und', 'un'].includes(h));

      const itens = rows.slice(1)
        .map((row, index) => {
          const quantidade = Number(String(row[idxQtd] ?? '').replace(',', '.')) || 0;
          const valorUnitario = Number(String(row[idxValor] ?? '').replace('.', '').replace(',', '.')) || 0;
          const percentual = Number(String(row[idxPerc] ?? '').replace(',', '.')) || 0;

          return {
            id: index + 1,
            item: String(row[idxItem] ?? '').trim(),
            unidade: String(row[idxUn] ?? '').trim(),
            quantidade,
            valor_unitario: valorUnitario,
            percentual,
            subtotal: quantidade * valorUnitario,
          };
        })
        .filter((row) => row.item || row.quantidade || row.valor_unitario || row.percentual);

      updateContractItems(itens);
    } catch (error) {
      alert(error?.message || 'Falha ao importar planilha do contrato.');
    } finally {
      event.target.value = '';
    }
  };

  const addManualItem = () => {
    const item = String(manualItemForm.item || '').trim();
    const unidade = String(manualItemForm.unidade || '').trim();
    const quantidade = Number(String(manualItemForm.quantidade || '').replace(',', '.')) || 0;
    const valorUnitario = parseCurrencyInput(manualItemForm.valor_unitario);
    const percentual = Number(String(manualItemForm.percentual || '').replace(',', '.')) || 0;

    if (!item && !quantidade && !valorUnitario && !percentual) {
      alert('Preencha ao menos um campo para incluir o item manualmente.');
      return;
    }

    const newItem = {
      id: editingItemId || `manual-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      item,
      unidade,
      quantidade,
      valor_unitario: valorUnitario,
      percentual,
      subtotal: quantidade * valorUnitario,
    };

    const currentItems = contractForm.itens_planilha || [];
    const nextItems = editingItemId
      ? currentItems.map((row) => (String(row.id) === String(editingItemId) ? { ...row, ...newItem } : row))
      : [...currentItems, newItem];

    updateContractItems(nextItems);
    setManualItemForm({
      item: '',
      unidade: '',
      quantidade: '',
      valor_unitario: '',
      percentual: '',
    });
    setEditingItemId(null);
  };

  const editContractItem = (row) => {
    setEditingItemId(row.id);
    setManualItemForm({
      item: row.item || '',
      unidade: row.unidade || '',
      quantidade: String(row.quantidade ?? ''),
      valor_unitario: formatCurrency(row.valor_unitario || 0),
      percentual: String(row.percentual ?? ''),
    });
  };

  const cancelEditContractItem = () => {
    setEditingItemId(null);
    setManualItemForm({
      item: '',
      unidade: '',
      quantidade: '',
      valor_unitario: '',
      percentual: '',
    });
  };

  const removeContractItem = (itemId) => {
    updateContractItems((contractForm.itens_planilha || []).filter((row) => String(row.id) !== String(itemId)));
    if (String(editingItemId) === String(itemId)) {
      cancelEditContractItem();
    }
  };

  const importPdfContrato = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf') {
      alert('Selecione um arquivo PDF válido.');
      event.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setContractForm((prev) => ({
        ...prev,
        pdf_nome: file.name,
        pdf_data_url: String(reader.result || ''),
      }));
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const submitContrato = (event) => {
    event.preventDefault();

    const valorTotalItens = (contractForm.itens_planilha || []).reduce((sum, row) => sum + (Number(row.subtotal) || 0), 0);

    const payload = {
      nome: String(contractForm.nome || '').trim(),
      empresa: String(contractForm.empresa || '').trim(),
      responsavel: String(contractForm.responsavel || '').trim(),
      status: String(contractForm.status || 'ativo').trim().toLowerCase(),
      periodicidade_medicao: String(contractForm.periodicidade_medicao || 'mensal').trim().toLowerCase(),
      data_inicio: contractForm.data_inicio || '',
      data_fim: contractForm.data_fim || '',
      valor: valorTotalItens,
      descricao: String(contractForm.descricao || '').trim(),
      itens_planilha: contractForm.itens_planilha,
      pdf_nome: contractForm.pdf_nome,
      pdf_data_url: contractForm.pdf_data_url,
      categoria_terceiro: 'contrato_execucao',
    };

    if (!payload.nome) {
      alert('Nome do contrato é obrigatório.');
      return;
    }

    try {
      if (editingContractId) {
        updateTerceiro(editingContractId, payload);
      } else {
        addTerceiro(payload);
      }
      resetContractForm();
    } catch (error) {
      alert(error?.message || 'Não foi possível salvar o contrato.');
    }
  };

  const editContrato = (item) => {
    setEditingContractId(item.id);
    setShowContractForm(true);
    setContractForm({
      nome: item.nome || '',
      empresa: item.empresa || '',
      responsavel: item.responsavel || '',
      status: item.status || 'ativo',
      periodicidade_medicao: item.periodicidade_medicao || 'mensal',
      data_inicio: item.data_inicio || '',
      data_fim: item.data_fim || '',
      valor: formatCurrency((Array.isArray(item.itens_planilha) ? item.itens_planilha : []).reduce((sum, row) => sum + (Number(row.subtotal) || 0), 0)),
      descricao: item.descricao || '',
      itens_planilha: Array.isArray(item.itens_planilha) ? item.itens_planilha : [],
      pdf_nome: item.pdf_nome || '',
      pdf_data_url: item.pdf_data_url || '',
    });
    setManualItemForm({
      item: '',
      unidade: '',
      quantidade: '',
      valor_unitario: '',
      percentual: '',
    });
    setEditingItemId(null);
  };

  const removeContrato = (item) => {
    if (!window.confirm(`Excluir contrato "${item.nome}"?`)) return;
    deleteTerceiro(item.id);
  };

  const selectedMedicaoContract = useMemo(() => (
    filteredContracts.find((item) => Number(item.id) === Number(medicaoContractId)) || null
  ), [filteredContracts, medicaoContractId]);

  const selectedMedicoes = useMemo(() => (
    selectedMedicaoContract ? (medicoesByContract[Number(selectedMedicaoContract.id)] || []) : []
  ), [selectedMedicaoContract, medicoesByContract]);

  const medicaoItemRows = useMemo(() => {
    if (!selectedMedicaoContract) return [];
    const itensContrato = Array.isArray(selectedMedicaoContract.itens_planilha) ? selectedMedicaoContract.itens_planilha : [];

    return itensContrato.map((item) => {
      const quantidadeContratada = Number(item.quantidade) || 0;
      const valorUnitario = Number(item.valor_unitario) || 0;
      const quantidadeJaMedida = selectedMedicoes.reduce((sum, med) => sum + getMedicaoItemQuantidade(med, item.id), 0);
      const quantidadeAtual = Number(String(medicaoItemQuantidades[item.id] || '').replace(',', '.')) || 0;
      const quantidadeAcumulada = quantidadeJaMedida + quantidadeAtual;
      const percentualMedido = quantidadeContratada > 0 ? Math.min(100, (quantidadeAcumulada / quantidadeContratada) * 100) : 0;
      const valorMedidoAtual = quantidadeAtual * valorUnitario;
      const saldoQuantidade = Math.max(0, quantidadeContratada - quantidadeAcumulada);
      const saldoValor = saldoQuantidade * valorUnitario;

      return {
        id: item.id,
        item: item.item,
        unidade: item.unidade,
        quantidadeContratada,
        quantidadeJaMedida,
        quantidadeAtual,
        percentualMedido,
        valorUnitario,
        valorMedidoAtual,
        saldoQuantidade,
        saldoValor,
      };
    });
  }, [selectedMedicaoContract, selectedMedicoes, medicaoItemQuantidades]);

  const medicaoResumo = useMemo(() => {
    const valorAtual = medicaoItemRows.reduce((sum, row) => sum + row.valorMedidoAtual, 0);
    const valorAjustesAtual = getAjustesTotal(medicaoAjustes);
    const valorAtualComAjustes = valorAtual + valorAjustesAtual;
    const valorHistorico = selectedMedicoes.reduce((sum, med) => sum + getMedicaoValor(med), 0);
    const valorContrato = Number(selectedMedicaoContract?.valorContratado) || 0;
    const percentualAtual = valorContrato > 0 ? (valorAtualComAjustes / valorContrato) * 100 : 0;
    const saldoContrato = Math.max(0, valorContrato - (valorHistorico + valorAtualComAjustes));

    return {
      valorAtual,
      valorAjustesAtual,
      valorAtualComAjustes,
      valorHistorico,
      percentualAtual,
      saldoContrato,
    };
  }, [medicaoItemRows, medicaoAjustes, selectedMedicoes, selectedMedicaoContract]);

  const exportMedicaoReport = async ({ medicaoRegistro, contract, itensMedidos, valorHistoricoAntes, format }) => {
    if (!contract || !medicaoRegistro) return;

    const valorContrato = Number(contract.valorContratado) || 0;
    const valorMedicao = Number(medicaoRegistro.valor_medido) || 0;
    const ajustesRows = (Array.isArray(medicaoRegistro?.ajustes_medicao) ? medicaoRegistro.ajustes_medicao : []).map((row) => ([
      row.descricao || '-',
      row.tipo || '-',
      formatCurrency(row.valor_ajuste),
    ]));
    const valorAcumulado = valorHistoricoAntes + valorMedicao;
    const saldoContrato = Math.max(0, valorContrato - valorAcumulado);
    const percentualAcumulado = valorContrato > 0 ? (valorAcumulado / valorContrato) * 100 : 0;
    const previsto = getTracking(contract).percentualPrevisto;
    const desvio = percentualAcumulado - previsto;

    const headerRows = [
      ['Obra', `${obraAtiva?.codigo || '-'} - ${obraAtiva?.nome || 'Sem obra selecionada'}`],
      ['Responsável da obra', obraAtiva?.responsavel || '-'],
      ['Contrato', contract.nome || '-'],
      ['Empresa', contract.empresa || '-'],
      ['Responsável contrato', contract.responsavel || '-'],
      ['Data medição', formatDate(medicaoRegistro.data_medicao)],
      ['Periodicidade', medicaoRegistro.periodicidade || '-'],
      ['Status medição', medicaoRegistro.status || '-'],
      ['Referência', medicaoRegistro.referencia || '-'],
    ];

    const dashboardRows = [
      ['Valor contrato', formatCurrency(valorContrato)],
      ['Valor medição atual', formatCurrency(valorMedicao)],
      ['Valor medido acumulado', formatCurrency(valorAcumulado)],
      ['% acumulado medido', `${percentualAcumulado.toFixed(2)}%`],
      ['% previsto', `${previsto.toFixed(2)}%`],
      ['Desvio (%)', `${desvio.toFixed(2)}%`],
      ['Saldo contrato', formatCurrency(saldoContrato)],
    ];

    const itensRows = (itensMedidos || []).map((row) => ([
      row.item_nome || '-',
      row.unidade || '-',
      Number(row.quantidade_contratada || 0),
      Number(row.quantidade_medida || 0),
      `${Number(row.percentual_medido || 0).toFixed(2)}%`,
      formatCurrency(row.valor_unitario),
      formatCurrency(row.valor_medido),
      formatCurrency(row.saldo_valor),
    ]));

    const historicoRows = selectedMedicoes
      .concat([{ ...medicaoRegistro, itens_medidos: itensMedidos }])
      .sort((a, b) => String(a.data_medicao || '').localeCompare(String(b.data_medicao || '')))
      .map((med) => ([
        formatDate(med.data_medicao),
        med.periodicidade || '-',
        `${Number(med.percentual_medido || 0).toFixed(2)}%`,
        formatCurrency(getMedicaoValor(med)),
        med.status || '-',
        med.observacao || '-',
      ]));

    const baseFileName = `${sanitizeFileName(obraAtiva?.codigo || 'obra')}_${sanitizeFileName(contract.nome || 'contrato')}_${sanitizeFileName(medicaoRegistro.data_medicao || 'medicao')}`;

    if (format === 'excel') {
      const XLSX = await loadXLSX();
      const wsResumo = XLSX.utils.aoa_to_sheet([
        ['RELATÓRIO DE MEDIÇÃO - TERCEIROS'],
        [],
        ...headerRows,
        [],
        ['DASHBOARD'],
        ...dashboardRows,
      ]);

      const wsItens = XLSX.utils.aoa_to_sheet([
        ['ITENS MEDIDOS'],
        ['Item', 'Unidade', 'Qtd. contrato', 'Qtd. medida', '% medido', 'Valor unit.', 'Valor medido', 'Saldo valor'],
        ...itensRows,
      ]);

      const wsAjustes = XLSX.utils.aoa_to_sheet([
        ['AJUSTES / DESCONTOS DA MEDIÇÃO'],
        ['Descrição', 'Tipo', 'Valor'],
        ...(ajustesRows.length > 0 ? ajustesRows : [['-', '-', '-']]),
      ]);

      const wsHistorico = XLSX.utils.aoa_to_sheet([
        ['HISTÓRICO DE MEDIÇÕES DO CONTRATO'],
        ['Data', 'Periodicidade', '%', 'Valor', 'Status', 'Observação'],
        ...historicoRows,
      ]);

      XLSX.utils.book_append_sheet(workbook, wsResumo, 'Resumo');
      XLSX.utils.book_append_sheet(workbook, wsItens, 'Itens_Medidos');
      XLSX.utils.book_append_sheet(workbook, wsAjustes, 'Ajustes');
      XLSX.utils.book_append_sheet(workbook, wsHistorico, 'Historico');
      XLSX.writeFile(workbook, `${baseFileName}.xlsx`);
      return;
    }

    const jsPDF = await loadJsPDF();
    const autoTable = await loadAutoTable();
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    doc.setFontSize(14);
    doc.text('Relatório de Medição - Terceiros', 40, 36);
    doc.setFontSize(10);
    doc.text(`Obra: ${obraAtiva?.codigo || '-'} - ${obraAtiva?.nome || '-'}`, 40, 54);

    autoTable(doc, {
      startY: 66,
      head: [['Campo', 'Valor']],
      body: headerRows,
      theme: 'grid',
      styles: { fontSize: 9 },
    });

    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 12,
      head: [['Indicador', 'Valor']],
      body: dashboardRows,
      theme: 'grid',
      styles: { fontSize: 9 },
    });

    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 12,
      head: [['Item', 'Unid.', 'Qtd. contrato', 'Qtd. medida', '% medido', 'Valor unit.', 'Valor medido', 'Saldo valor']],
      body: itensRows.length > 0 ? itensRows : [['-', '-', '-', '-', '-', '-', '-', '-']],
      theme: 'grid',
      styles: { fontSize: 8 },
      margin: { left: 28, right: 28 },
    });

    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 12,
      head: [['Descrição ajuste', 'Tipo', 'Valor']],
      body: ajustesRows.length > 0 ? ajustesRows : [['-', '-', '-']],
      theme: 'grid',
      styles: { fontSize: 8 },
      margin: { left: 28, right: 28 },
    });

    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 12,
      head: [['Data', 'Periodicidade', '%', 'Valor', 'Status', 'Observação']],
      body: historicoRows.length > 0 ? historicoRows : [['-', '-', '-', '-', '-', '-']],
      theme: 'grid',
      styles: { fontSize: 8 },
      margin: { left: 28, right: 28 },
    });

    doc.save(`${baseFileName}.pdf`);
  };

  const submitMedicao = async (event) => {
    event.preventDefault();
    await saveMedicao({ shouldGenerateReport: false });
  };

  const saveMedicao = async ({ shouldGenerateReport }) => {
    if (!selectedMedicaoContract) return;

    const itensMedidos = medicaoItemRows
      .filter((row) => row.quantidadeAtual > 0)
      .map((row) => ({
        item_id: row.id,
        item_nome: row.item,
        unidade: row.unidade,
        quantidade_contratada: row.quantidadeContratada,
        quantidade_medida: row.quantidadeAtual,
        percentual_medido: row.percentualMedido,
        valor_unitario: row.valorUnitario,
        valor_medido: row.valorMedidoAtual,
        saldo_quantidade: row.saldoQuantidade,
        saldo_valor: row.saldoValor,
      }));

    if (itensMedidos.length === 0) {
      alert('Informe a quantidade medida em ao menos um item do contrato.');
      return;
    }

    const valorMedidoAtual = itensMedidos.reduce((sum, row) => sum + (Number(row.valor_medido) || 0), 0);
    const valorAjustes = getAjustesTotal(medicaoAjustes);
    const valorMedidoFinal = valorMedidoAtual + valorAjustes;

    if (valorMedidoFinal < 0) {
      alert('O valor final da medição não pode ser negativo. Ajuste os descontos/acréscimos.');
      return;
    }

    const valorContrato = Number(selectedMedicaoContract.valorContratado) || 0;
    const percentualAtual = valorContrato > 0 ? (valorMedidoFinal / valorContrato) * 100 : 0;

    const payload = {
      terceiro_id: Number(selectedMedicaoContract.id),
      nome: `${selectedMedicaoContract.nome} - medição ${medicaoForm.data_medicao}`,
      periodicidade: medicaoForm.periodicidade,
      data_medicao: medicaoForm.data_medicao,
      referencia: String(medicaoForm.data_medicao || '').slice(0, 7),
      percentual_medido: percentualAtual,
      valor_medido: valorMedidoFinal,
      itens_medidos: itensMedidos,
      ajustes_medicao: medicaoAjustes,
      status: medicaoForm.status,
      observacao: medicaoForm.observacao,
    };

    try {
      const savedMedicao = addMedicao(payload) || payload;

      if (shouldGenerateReport && payload.status === 'aprovada') {
        const valorHistoricoAntes = selectedMedicoes.reduce((sum, med) => sum + getMedicaoValor(med), 0);
        await exportMedicaoReport({
          medicaoRegistro: savedMedicao,
          contract: selectedMedicaoContract,
          itensMedidos,
          valorHistoricoAntes,
          format: reportFormat,
        });
      }

      setMedicaoItemQuantidades({});
      setMedicaoAjustes([]);
      setAjusteForm({ descricao: '', tipo: 'desconto', valor: '' });
      setMedicaoForm((prev) => ({
        ...prev,
        observacao: '',
      }));
    } catch (error) {
      alert(error?.message || 'Não foi possível salvar a medição.');
    }
  };

  const submitMedicaoComRelatorio = async () => {
    if (medicaoForm.status !== 'aprovada') {
      alert('Para gerar relatório automático, salve a medição com status "aprovada".');
      return;
    }
    await saveMedicao({ shouldGenerateReport: true });
  };

  const removeMedicao = (med) => {
    if (!window.confirm('Excluir esta medição?')) return;
    deleteMedicao(med.id);
  };

  const openMedicaoModal = (contractId) => {
    setMedicaoContractId(contractId);
    setMedicaoItemQuantidades({});
    setMedicaoAjustes([]);
    setAjusteForm({ descricao: '', tipo: 'desconto', valor: '' });
    setShowMedicaoModal(true);
  };

  const closeMedicaoModal = () => {
    setShowMedicaoModal(false);
    setMedicaoItemQuantidades({});
    setMedicaoAjustes([]);
    setAjusteForm({ descricao: '', tipo: 'desconto', valor: '' });
  };

  const regenerateReport = async (med) => {
    if (!selectedMedicaoContract) return;

    const ordered = [...selectedMedicoes].sort((a, b) => {
      const byDate = String(a.data_medicao || '').localeCompare(String(b.data_medicao || ''));
      if (byDate !== 0) return byDate;
      return Number(a.id || 0) - Number(b.id || 0);
    });

    let valorHistoricoAntes = 0;
    for (const row of ordered) {
      if (Number(row.id) === Number(med.id)) break;
      valorHistoricoAntes += getMedicaoValor(row);
    }

    await exportMedicaoReport({
      medicaoRegistro: med,
      contract: selectedMedicaoContract,
      itensMedidos: Array.isArray(med.itens_medidos) ? med.itens_medidos : [],
      valorHistoricoAntes,
      format: reportFormat,
    });
  };

  const selectedPdfContract = useMemo(() => (
    filteredContracts.find((item) => Number(item.id) === Number(pdfViewerContractId)) || null
  ), [filteredContracts, pdfViewerContractId]);

  const chartPalette = [
    'var(--primary-color)',
    'var(--secondary-color)',
    'var(--accent-color)',
    'var(--text-light)',
  ];

  return (
    <div className="movements-page third-party-page">
      <div className="movements-header">
        <div>
          <h1>Terceiros</h1>
          <p className="page-subtitle">Gestão de contratos com planilha de itens, medições periódicas e análise de desvios</p>
          <p className="obra-subtitle">Obra atual: {obraAtiva ? `${obraAtiva.codigo} - ${obraAtiva.nome}` : 'Sem obra selecionada'}</p>
        </div>
        <button type="button" className="btn-primary" onClick={() => { setEditingContractId(null); setShowContractForm((prev) => !prev); }}>
          {showContractForm ? '✖ Fechar Cadastro' : '➕ Incluir Contrato'}
        </button>
      </div>

      {showContractForm && (
        <form className="form-container third-contract-form" onSubmit={submitContrato}>
          <h3>{editingContractId ? 'Editar contrato de terceiros' : 'Novo contrato de terceiros'}</h3>

          <div className="third-contract-grid">
            <div className="third-field third-field-full">
              <label>Nome do contrato *</label>
              <input
                required
                value={contractForm.nome}
                placeholder="Ex: Contrato de execução de estrutura"
                onChange={(e) => setContractForm((prev) => ({ ...prev, nome: e.target.value }))}
              />
            </div>

            <div className="third-field">
              <label>Empresa</label>
              <input
                value={contractForm.empresa}
                onChange={(e) => setContractForm((prev) => ({ ...prev, empresa: e.target.value }))}
              />
            </div>

            <div className="third-field">
              <label>Responsável</label>
              <input
                value={contractForm.responsavel}
                onChange={(e) => setContractForm((prev) => ({ ...prev, responsavel: e.target.value }))}
              />
            </div>

            <div className="third-field">
              <label>Status</label>
              <select
                value={contractForm.status}
                onChange={(e) => setContractForm((prev) => ({ ...prev, status: e.target.value }))}
              >
                {STATUS_CONTRATO_OPTIONS.map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
            </div>

            <div className="third-field">
              <label>Periodicidade de medição</label>
              <select
                value={contractForm.periodicidade_medicao}
                onChange={(e) => setContractForm((prev) => ({ ...prev, periodicidade_medicao: e.target.value }))}
              >
                {PERIODICIDADE_OPTIONS.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </div>

            <div className="third-field">
              <label>Data início</label>
              <input
                type="date"
                value={contractForm.data_inicio}
                onChange={(e) => setContractForm((prev) => ({ ...prev, data_inicio: e.target.value }))}
              />
            </div>

            <div className="third-field">
              <label>Data fim</label>
              <input
                type="date"
                value={contractForm.data_fim}
                onChange={(e) => setContractForm((prev) => ({ ...prev, data_fim: e.target.value }))}
              />
            </div>

            <div className="third-field">
              <label>Valor contratado (soma dos itens)</label>
              <input
                type="text"
                inputMode="numeric"
                value={contractForm.valor}
                readOnly
              />
            </div>

            <div className="third-field third-field-full">
              <label>Descrição</label>
              <input
                value={contractForm.descricao}
                onChange={(e) => setContractForm((prev) => ({ ...prev, descricao: e.target.value }))}
              />
            </div>
          </div>

          <div className="third-import-actions">
            <button type="button" className="btn-secondary" onClick={() => sheetInputRef.current?.click()}>
              📥 Inserir planilha de itens
            </button>
            <button type="button" className="btn-secondary" onClick={() => pdfInputRef.current?.click()}>
              📎 Anexar contrato em PDF
            </button>
            <input ref={sheetInputRef} type="file" accept=".xlsx,.xls,.csv" onChange={importPlanilha} hidden />
            <input ref={pdfInputRef} type="file" accept="application/pdf" onChange={importPdfContrato} hidden />
            {contractForm.pdf_nome && <span className="result-count">PDF: {contractForm.pdf_nome}</span>}
          </div>

          <div className="third-manual-item-box">
            <h4>{editingItemId ? 'Editar item do contrato' : 'Cadastro manual de item'}</h4>
            <div className="third-manual-item-grid">
              <input
                type="text"
                placeholder="Item / serviço"
                value={manualItemForm.item}
                onChange={(e) => setManualItemForm((prev) => ({ ...prev, item: e.target.value }))}
              />
              <input
                type="text"
                placeholder="Unidade"
                value={manualItemForm.unidade}
                onChange={(e) => setManualItemForm((prev) => ({ ...prev, unidade: e.target.value }))}
              />
              <input
                type="number"
                step="0.01"
                placeholder="Qtd."
                value={manualItemForm.quantidade}
                onChange={(e) => setManualItemForm((prev) => ({ ...prev, quantidade: e.target.value }))}
              />
              <input
                type="text"
                inputMode="numeric"
                placeholder="Valor unitário"
                value={manualItemForm.valor_unitario}
                onChange={(e) => setManualItemForm((prev) => ({ ...prev, valor_unitario: formatCurrencyInput(e.target.value) }))}
              />
              <input
                type="number"
                step="0.01"
                placeholder="%"
                value={manualItemForm.percentual}
                onChange={(e) => setManualItemForm((prev) => ({ ...prev, percentual: e.target.value }))}
              />
              <button type="button" className="btn-secondary" onClick={addManualItem}>
                {editingItemId ? 'Salvar edição' : '+ Adicionar item'}
              </button>
              {editingItemId && (
                <button type="button" className="btn-secondary" onClick={cancelEditContractItem}>Cancelar edição</button>
              )}
            </div>
          </div>

          <div className="products-table-container third-items-table-wrap">
            <table className="products-table third-items-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Unidade</th>
                  <th>Qtd.</th>
                  <th>Valor Unit.</th>
                  <th>%</th>
                  <th>Subtotal</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {contractForm.itens_planilha.length === 0 ? (
                  <tr><td colSpan="7" className="empty-row">Nenhum item cadastrado.</td></tr>
                ) : (
                  contractForm.itens_planilha.map((row) => (
                    <tr key={`item-${row.id}`}>
                      <td>{row.item || '-'}</td>
                      <td>{row.unidade || '-'}</td>
                      <td>{Number(row.quantidade || 0).toLocaleString('pt-BR')}</td>
                      <td>{formatCurrency(row.valor_unitario)}</td>
                      <td>{Number(row.percentual || 0).toFixed(2)}%</td>
                      <td>{formatCurrency(row.subtotal)}</td>
                      <td className="actions">
                        <button type="button" className="btn-small btn-edit" onClick={() => editContractItem(row)}>✏️</button>
                        <button type="button" className="btn-small btn-delete" onClick={() => removeContractItem(row.id)}>🗑️</button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="third-contract-actions">
            <button type="button" className="btn-secondary" onClick={resetContractForm}>Cancelar</button>
            <button type="submit" className="btn-primary">{editingContractId ? 'Atualizar Contrato' : 'Salvar Contrato'}</button>
          </div>
        </form>
      )}

      <div className="equipment-controls">
        <div className="search-box">
          <input
            type="text"
            placeholder="🔍 Buscar contrato, empresa ou responsável"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select className="filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">Todos os status</option>
          {STATUS_CONTRATO_OPTIONS.map((status) => (
            <option key={status} value={status}>{status}</option>
          ))}
        </select>

        <button className="btn-secondary" type="button" onClick={() => { setSearch(''); setStatusFilter(''); }}>
          Limpar
        </button>

        <span className="result-count">{filteredContracts.length} contrato(s)</span>
      </div>

      <div className="team-effective-summary third-kpi-grid">
        <div className="team-effective-card"><span>Total contratos</span><strong>{dashboard.totalContratos}</strong></div>
        <div className="team-effective-card"><span>Valor contratado</span><strong>{formatCurrency(dashboard.valorContratado)}</strong></div>
        <div className="team-effective-card"><span>Valor medido</span><strong>{formatCurrency(dashboard.valorMedido)}</strong></div>
        <div className="team-effective-card"><span>Desvio médio</span><strong>{dashboard.desvioMedio.toFixed(1)}%</strong></div>
      </div>

      <div className="team-effective-panels third-dashboard-panels">
        <div className="team-effective-panel">
          <h4>Evolução de medições</h4>
          {dashboard.medicaoEvolution.length === 0 ? (
            <p className="team-effective-empty">Sem medições para o período.</p>
          ) : (
            <div className="team-chart-wrap">
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={dashboard.medicaoEvolution} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="referencia" />
                  <YAxis />
                  <Tooltip formatter={(value) => formatCurrency(value)} />
                  <Legend />
                  <Line type="monotone" dataKey="valor" name="Valor medido" stroke="var(--primary-color)" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="team-effective-panel">
          <h4>Status e desvios</h4>
          {dashboard.statusChartData.every((item) => item.valor === 0) ? (
            <p className="team-effective-empty">Sem dados de contratos.</p>
          ) : (
            <div className="team-chart-wrap">
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={dashboard.statusChartData} dataKey="valor" nameKey="nome" cx="50%" cy="50%" outerRadius={72} label>
                    {dashboard.statusChartData.map((entry, index) => (
                      <Cell key={`status-${entry.key}`} fill={chartPalette[index % chartPalette.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="team-effective-panel">
          <h4>Top desvios negativos (%)</h4>
          {dashboard.topDesvios.length === 0 ? (
            <p className="team-effective-empty">Sem contratos para análise.</p>
          ) : (
            <div className="team-chart-wrap">
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={dashboard.topDesvios} layout="vertical" margin={{ top: 8, right: 8, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis type="number" />
                  <YAxis type="category" dataKey="nome" width={120} />
                  <Tooltip formatter={(value) => `${Number(value).toFixed(2)}%`} />
                  <Bar dataKey="desvio" name="Desvio" fill="var(--accent-color)" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="products-table-container third-contract-table-wrap">
        {filteredContracts.length === 0 ? (
          <div className="empty-state"><p>Nenhum contrato de terceiros cadastrado.</p></div>
        ) : (
          <table className="products-table third-contract-table">
            <thead>
              <tr>
                <th>Contrato</th>
                <th>Empresa</th>
                <th>Status</th>
                <th>Periodicidade</th>
                <th>Valor</th>
                <th>Medições</th>
                <th>Desvio</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {filteredContracts.map((item) => {
                const tracking = getTracking(item);
                const medCount = (medicoesByContract[Number(item.id)] || []).length;

                return (
                  <tr key={item.id}>
                    <td>{item.nome || '-'}</td>
                    <td>{item.empresa || '-'}</td>
                    <td>{item.status || '-'}</td>
                    <td>{item.periodicidade_medicao || '-'}</td>
                    <td>{formatCurrency(item.valorContratado)}</td>
                    <td>{medCount}</td>
                    <td>{tracking.desvioPercentual.toFixed(1)}%</td>
                    <td className="actions">
                      <button type="button" className="btn-small btn-edit" onClick={() => editContrato(item)}>✏️</button>
                      <button type="button" className="btn-small btn-edit" onClick={() => openMedicaoModal(item.id)}>📏</button>
                      <button
                        type="button"
                        className="btn-small btn-edit"
                        onClick={() => setPdfViewerContractId(item.id)}
                        disabled={!item.pdf_data_url}
                        title={item.pdf_data_url ? 'Visualizar PDF' : 'Sem PDF anexado'}
                      >📄</button>
                      <button type="button" className="btn-small btn-delete" onClick={() => removeContrato(item)}>🗑️</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {showMedicaoModal && selectedMedicaoContract && (
        <div className="third-modal-overlay" onClick={closeMedicaoModal}>
          <div className="third-modal" onClick={(e) => e.stopPropagation()}>
            <div className="third-modal-header">
              <div>
                <h3>Medições do contrato</h3>
                <p>{selectedMedicaoContract.nome}</p>
              </div>
              <button type="button" className="btn-secondary" onClick={closeMedicaoModal}>Fechar</button>
            </div>

            <form className="third-medicao-form" onSubmit={submitMedicao}>
              <select value={medicaoForm.periodicidade} onChange={(e) => setMedicaoForm((prev) => ({ ...prev, periodicidade: e.target.value }))}>
                {PERIODICIDADE_OPTIONS.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
              <input type="date" value={medicaoForm.data_medicao} onChange={(e) => setMedicaoForm((prev) => ({ ...prev, data_medicao: e.target.value }))} required />
              <select value={medicaoForm.status} onChange={(e) => setMedicaoForm((prev) => ({ ...prev, status: e.target.value }))}>
                {STATUS_MEDICAO_OPTIONS.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
              <select value={reportFormat} onChange={(e) => setReportFormat(e.target.value)}>
                <option value="pdf">Relatório em PDF</option>
                <option value="excel">Relatório em Excel</option>
              </select>
              <input type="text" placeholder="Observação" value={medicaoForm.observacao} onChange={(e) => setMedicaoForm((prev) => ({ ...prev, observacao: e.target.value }))} />
              <button type="submit" className="btn-primary">Salvar Medição</button>
              <button
                type="button"
                className="btn-secondary"
                onClick={submitMedicaoComRelatorio}
                disabled={medicaoForm.status !== 'aprovada'}
                title={medicaoForm.status === 'aprovada' ? 'Salvar e gerar relatório' : 'Disponível apenas para medição aprovada'}
              >
                Salvar aprovada + relatório
              </button>
            </form>

            <div className="team-effective-summary third-medicao-kpi-grid">
              <div className="team-effective-card"><span>Valor dos itens</span><strong>{formatCurrency(medicaoResumo.valorAtual)}</strong></div>
              <div className="team-effective-card"><span>Ajustes/Descontos</span><strong>{formatCurrency(medicaoResumo.valorAjustesAtual)}</strong></div>
              <div className="team-effective-card"><span>Valor da medição</span><strong>{formatCurrency(medicaoResumo.valorAtualComAjustes)}</strong></div>
              <div className="team-effective-card"><span>% da medição</span><strong>{medicaoResumo.percentualAtual.toFixed(2)}%</strong></div>
              <div className="team-effective-card"><span>Medido acumulado</span><strong>{formatCurrency(medicaoResumo.valorHistorico + medicaoResumo.valorAtualComAjustes)}</strong></div>
              <div className="team-effective-card"><span>Saldo do contrato</span><strong>{formatCurrency(medicaoResumo.saldoContrato)}</strong></div>
            </div>

            <div className="third-ajuste-box">
              <h4>Itens de ajuste da medição (ex.: desconto eventual)</h4>
              <div className="third-ajuste-form">
                <input
                  type="text"
                  placeholder="Descrição do ajuste"
                  value={ajusteForm.descricao}
                  onChange={(e) => setAjusteForm((prev) => ({ ...prev, descricao: e.target.value }))}
                />
                <select
                  value={ajusteForm.tipo}
                  onChange={(e) => setAjusteForm((prev) => ({ ...prev, tipo: e.target.value }))}
                >
                  <option value="desconto">Desconto</option>
                  <option value="acrescimo">Acréscimo</option>
                </select>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Valor"
                  value={ajusteForm.valor}
                  onChange={(e) => setAjusteForm((prev) => ({ ...prev, valor: formatCurrencyInput(e.target.value) }))}
                />
                <button type="button" className="btn-secondary" onClick={addAjusteMedicao}>Adicionar ajuste</button>
              </div>

              <div className="third-ajuste-list">
                {medicaoAjustes.length === 0 ? (
                  <p className="team-effective-empty">Nenhum ajuste adicionado nesta medição.</p>
                ) : (
                  medicaoAjustes.map((row) => (
                    <div key={row.id} className="third-ajuste-chip">
                      <span>{row.descricao} ({row.tipo})</span>
                      <strong>{formatCurrency(row.valor_ajuste)}</strong>
                      <button type="button" className="btn-small btn-delete" onClick={() => removeAjusteMedicao(row.id)}>🗑️</button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="third-medicao-items-wrap products-table-container">
              <table className="products-table third-medicao-items-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Unidade</th>
                    <th>Qtd. contrato</th>
                    <th>Qtd. já medida</th>
                    <th>Qtd. a medir</th>
                    <th>% medido</th>
                    <th>Valor medido</th>
                    <th>Saldo</th>
                  </tr>
                </thead>
                <tbody>
                  {medicaoItemRows.length === 0 ? (
                    <tr><td colSpan="8" className="empty-row">Este contrato não possui itens cadastrados.</td></tr>
                  ) : (
                    medicaoItemRows.map((row) => (
                      <tr key={`med-row-${row.id}`}>
                        <td>{row.item || '-'}</td>
                        <td>{row.unidade || '-'}</td>
                        <td>{Number(row.quantidadeContratada || 0).toLocaleString('pt-BR')}</td>
                        <td>{Number(row.quantidadeJaMedida || 0).toLocaleString('pt-BR')}</td>
                        <td>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            className="third-medicao-qtd-input"
                            value={medicaoItemQuantidades[row.id] || ''}
                            onChange={(e) => setMedicaoItemQuantidades((prev) => ({ ...prev, [row.id]: e.target.value }))}
                          />
                        </td>
                        <td>{row.percentualMedido.toFixed(2)}%</td>
                        <td>{formatCurrency(row.valorMedidoAtual)}</td>
                        <td>{formatCurrency(row.saldoValor)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="third-medicao-table-wrap">
              <table className="products-table">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Periodicidade</th>
                    <th>%</th>
                    <th>Valor</th>
                    <th>Itens medidos</th>
                    <th>Ajustes</th>
                    <th>Status</th>
                    <th>Obs.</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedMedicoes.length === 0 ? (
                    <tr><td colSpan="9" className="empty-row">Sem medições registradas.</td></tr>
                  ) : (
                    selectedMedicoes.map((med) => (
                      <tr key={med.id}>
                        <td>{med.data_medicao || '-'}</td>
                        <td>{med.periodicidade || '-'}</td>
                        <td>{Number(med.percentual_medido || 0).toFixed(2)}%</td>
                        <td>{formatCurrency(getMedicaoValor(med))}</td>
                        <td>{Array.isArray(med.itens_medidos) ? med.itens_medidos.length : 0}</td>
                        <td>{Array.isArray(med.ajustes_medicao) ? med.ajustes_medicao.length : 0}</td>
                        <td>{med.status || '-'}</td>
                        <td>{med.observacao || '-'}</td>
                        <td className="actions">
                          <button
                            type="button"
                            className="btn-small btn-edit"
                            onClick={() => regenerateReport(med)}
                            disabled={med.status !== 'aprovada'}
                            title={med.status === 'aprovada' ? 'Regerar relatório desta medição' : 'Disponível apenas para medição aprovada'}
                          >📄</button>
                          <button type="button" className="btn-small btn-delete" onClick={() => removeMedicao(med)}>🗑️</button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {selectedPdfContract && (
        <div className="third-modal-overlay" onClick={() => setPdfViewerContractId(null)}>
          <div className="third-modal third-pdf-modal" onClick={(e) => e.stopPropagation()}>
            <div className="third-modal-header">
              <div>
                <h3>Contrato anexado</h3>
                <p>{selectedPdfContract.pdf_nome || selectedPdfContract.nome}</p>
              </div>
              <button type="button" className="btn-secondary" onClick={() => setPdfViewerContractId(null)}>Fechar</button>
            </div>

            {selectedPdfContract.pdf_data_url ? (
              <iframe title="Contrato PDF" className="third-pdf-frame" src={selectedPdfContract.pdf_data_url} />
            ) : (
              <div className="empty-state"><p>Este contrato não possui PDF anexado.</p></div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
