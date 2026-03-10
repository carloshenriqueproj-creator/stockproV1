import React, { useEffect, useMemo, useState } from 'react';
import { useDataContext } from '../context/DataContext';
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
import './Equipment.css';
import './TeamManagement.css';
import './ResourceManagement.css';

const EQUIPMENT_TYPES = [
  'Plataforma Elevatória',
  'Retroescavadeira',
  'Escavadeira',
  'Pá Carregadeira',
  'Guindaste',
  'Caminhão Munck',
  'Rolo Compactador',
  'Gerador',
  'Betoneira',
  'Outro',
];

const STATUS_OPTIONS = ['ativo', 'andamento', 'pendente', 'concluido'];

const normalizeText = (value) => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .trim();

export default function ResourceManagement() {
  const {
    recursos = [],
    addRecurso,
    updateRecurso,
    deleteRecurso,
    obraAtiva,
  } = useDataContext();

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [chartStatusFilter, setChartStatusFilter] = useState('');
  const [chartTypeFilter, setChartTypeFilter] = useState('');
  const [usageDate, setUsageDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [trendDateFilter, setTrendDateFilter] = useState('');
  const [usageDrafts, setUsageDrafts] = useState({});

  const activeUsageDate = trendDateFilter || usageDate;

  const [form, setForm] = useState({
    nome: '',
    equipamento_tipo: EQUIPMENT_TYPES[0],
    status: 'ativo',
    empresa: '',
    responsavel: '',
    valor_diaria: '',
    quantidade: '1',
    horas_previstas_dia: '8',
    data_inicio: '',
    data_fim: '',
    descricao: '',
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

  const contratosEquipamentos = useMemo(() => {
    const list = Array.isArray(recursos) ? recursos : [];
    return list.map((item) => {
      const quantidade = Math.max(Number(item.quantidade) || 1, 1);
      const horasPrevistas = Math.max(Number(item.horas_previstas_dia) || 0, 0);
      const valorDiaria = Number(item.valor || 0);
      const usoMap = item.uso_diario_registros && typeof item.uso_diario_registros === 'object'
        ? item.uso_diario_registros
        : {};
      const usoDia = usoMap[activeUsageDate] || {};
      const quantidadeEmUso = Math.max(Number(usoDia.quantidade_em_uso) || 0, 0);
      const horasUso = Math.max(Number(usoDia.horas_uso) || 0, 0);

      return {
        ...item,
        equipamento_tipo: String(item.equipamento_tipo || item.nome || '').trim(),
        quantidade,
        horas_previstas_dia: horasPrevistas,
        valor_diaria: valorDiaria,
        uso_diario_registros: usoMap,
        uso_dia: usoDia,
        quantidade_em_uso_dia: quantidadeEmUso,
        horas_uso_dia: horasUso,
        custo_dia_previsto: valorDiaria * quantidade,
        custo_dia_real: valorDiaria * quantidadeEmUso,
      };
    });
  }, [recursos, activeUsageDate]);

  const filteredContratos = useMemo(() => {
    const query = normalizeText(search);
    return contratosEquipamentos.filter((item) => {
      const searchMatch = !query
        || normalizeText(item.nome).includes(query)
        || normalizeText(item.equipamento_tipo).includes(query)
        || normalizeText(item.empresa).includes(query)
        || normalizeText(item.responsavel).includes(query);

      const statusMatch = !statusFilter || String(item.status || '').toLowerCase() === statusFilter;
      const typeMatch = !typeFilter || String(item.equipamento_tipo || '').toLowerCase() === typeFilter;
      const chartStatusMatch = !chartStatusFilter || String(item.status || '').toLowerCase() === chartStatusFilter;
      const chartTypeMatch = !chartTypeFilter || String(item.equipamento_tipo || '').toLowerCase() === chartTypeFilter;

      return searchMatch && statusMatch && typeMatch && chartStatusMatch && chartTypeMatch;
    });
  }, [contratosEquipamentos, search, statusFilter, typeFilter, chartStatusFilter, chartTypeFilter]);

  const dashboard = useMemo(() => {
    const total = filteredContratos.length;
    const ativos = filteredContratos.filter((item) => String(item.status || '').toLowerCase() === 'ativo').length;
    const custoDiarioPrevisto = filteredContratos.reduce((sum, item) => sum + item.custo_dia_previsto, 0);
    const custoDiarioReal = filteredContratos.reduce((sum, item) => sum + item.custo_dia_real, 0);
    const custoMensalPrevisto = custoDiarioPrevisto * 30;
    const horasPrevistas = filteredContratos.reduce((sum, item) => sum + (item.horas_previstas_dia * item.quantidade), 0);
    const horasUsadas = filteredContratos.reduce((sum, item) => sum + item.horas_uso_dia, 0);

    return {
      total,
      ativos,
      custoDiarioPrevisto,
      custoDiarioReal,
      custoMensalPrevisto,
      horasPrevistas,
      horasUsadas,
    };
  }, [filteredContratos]);

  const chartPalette = [
    'var(--primary-color)',
    'var(--secondary-color)',
    'var(--accent-color)',
    'var(--text-light)',
  ];

  const dashboardSeries7d = useMemo(() => {
    const getDateKey = (date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };

    const baseDateCandidate = activeUsageDate ? new Date(`${activeUsageDate}T00:00:00`) : new Date();
    const baseDate = Number.isNaN(baseDateCandidate.getTime()) ? new Date() : baseDateCandidate;

    return Array.from({ length: 7 }).map((_, idx) => {
      const offset = 6 - idx;
      const date = new Date(baseDate);
      date.setDate(date.getDate() - offset);
      const dateKey = getDateKey(date);

      const custoDia = filteredContratos.reduce((sum, item) => {
        const usoDia = item.uso_diario_registros?.[dateKey] || {};
        const qtyUso = Math.max(Number(usoDia.quantidade_em_uso) || 0, 0);
        return sum + (qtyUso * item.valor_diaria);
      }, 0);

      const horasDia = filteredContratos.reduce((sum, item) => {
        const usoDia = item.uso_diario_registros?.[dateKey] || {};
        return sum + Math.max(Number(usoDia.horas_uso) || 0, 0);
      }, 0);

      return {
        dateKey,
        data: date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
        custo: Number(custoDia.toFixed(2)),
        horas: Number(horasDia.toFixed(2)),
      };
    });
  }, [filteredContratos, activeUsageDate]);

  const dashboardByType = useMemo(() => {
    const grouped = filteredContratos.reduce((acc, item) => {
      const key = item.equipamento_tipo || 'Outro';
      acc[key] = (acc[key] || 0) + item.custo_dia_real;
      return acc;
    }, {});

    return Object.entries(grouped)
      .map(([nome, valor]) => ({
        nome: String(nome).split(' ').slice(0, 2).join(' '),
        tipoKey: String(nome).toLowerCase(),
        valor: Number(valor || 0),
      }))
      .sort((a, b) => b.valor - a.valor)
      .slice(0, 8);
  }, [filteredContratos]);

  const dashboardByStatus = useMemo(() => {
    const grouped = filteredContratos.reduce((acc, item) => {
      const key = String(item.status || 'pendente').toLowerCase();
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});

    return Object.entries(grouped).map(([nome, valor]) => ({
      nome,
      nomeLabel: String(nome || '').charAt(0).toUpperCase() + String(nome || '').slice(1),
      statusKey: String(nome || '').toLowerCase(),
      valor,
    }));
  }, [filteredContratos]);

  const dashboardInsights = useMemo(() => {
    const insights = [];
    if (dashboard.custoDiarioReal > dashboard.custoDiarioPrevisto) {
      insights.push('Custo diário real acima do previsto: revisar quantidade em uso por contrato.');
    }
    if (dashboard.horasUsadas > dashboard.horasPrevistas) {
      insights.push('Horas usadas acima do planejado: verificar necessidade de aditivo de contrato.');
    }
    if (dashboard.total > 0 && dashboard.ativos < dashboard.total * 0.5) {
      insights.push('Menos de 50% dos contratos estão ativos: revisar vigência e status operacional.');
    }
    if (insights.length === 0) {
      insights.push('Carteira de contratos estável no cenário atual.');
    }
    return insights;
  }, [dashboard]);

  useEffect(() => {
    setUsageDrafts((prev) => {
      const next = {};
      filteredContratos.forEach((item) => {
        const uso = item.uso_dia || {};
        const prevDraft = prev[item.id] || {};
        next[item.id] = {
          quantidade_em_uso: String(uso.quantidade_em_uso ?? prevDraft.quantidade_em_uso ?? ''),
          horas_uso: String(uso.horas_uso ?? prevDraft.horas_uso ?? ''),
          observacao: String(uso.observacao ?? prevDraft.observacao ?? ''),
        };
      });
      return next;
    });
  }, [filteredContratos, usageDate]);

  const resetForm = () => {
    setForm({
      nome: '',
      equipamento_tipo: EQUIPMENT_TYPES[0],
      status: 'ativo',
      empresa: '',
      responsavel: '',
      valor_diaria: '',
      quantidade: '1',
      horas_previstas_dia: '8',
      data_inicio: '',
      data_fim: '',
      descricao: '',
    });
    setEditingId(null);
    setShowForm(false);
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const payload = {
      nome: String(form.nome || '').trim(),
      equipamento_tipo: String(form.equipamento_tipo || '').trim(),
      status: String(form.status || 'ativo').trim().toLowerCase(),
      empresa: String(form.empresa || '').trim(),
      responsavel: String(form.responsavel || '').trim(),
      valor: parseCurrencyInput(form.valor_diaria),
      quantidade: Math.max(Number(form.quantidade) || 1, 1),
      horas_previstas_dia: Math.max(Number(form.horas_previstas_dia) || 0, 0),
      data_inicio: form.data_inicio,
      data_fim: form.data_fim,
      descricao: String(form.descricao || '').trim(),
      categoria_recurso: 'equipamento_contrato',
    };

    if (!payload.nome) {
      alert('Nome do contrato é obrigatório.');
      return;
    }

    try {
      if (editingId) {
        updateRecurso(editingId, payload);
      } else {
        addRecurso(payload);
      }
      resetForm();
    } catch (error) {
      alert(error?.message || 'Não foi possível salvar o contrato.');
    }
  };

  const handleEdit = (item) => {
    setEditingId(item.id);
    setShowForm(true);
    setForm({
      nome: item.nome || '',
      equipamento_tipo: item.equipamento_tipo || EQUIPMENT_TYPES[0],
      status: item.status || 'ativo',
      empresa: item.empresa || '',
      responsavel: item.responsavel || '',
      valor_diaria: formatCurrencyInput(item.valor || 0),
      quantidade: String(item.quantidade || 1),
      horas_previstas_dia: String(item.horas_previstas_dia || 8),
      data_inicio: item.data_inicio || '',
      data_fim: item.data_fim || '',
      descricao: item.descricao || '',
    });
  };

  const handleDelete = (id, nome) => {
    if (!window.confirm(`Excluir contrato "${nome}"?`)) return;
    deleteRecurso(id);
  };

  const handleUsageFieldChange = (itemId, field, value) => {
    setUsageDrafts((prev) => ({
      ...prev,
      [itemId]: {
        ...(prev[itemId] || {}),
        [field]: value,
      },
    }));
  };

  const handleSaveDailyUsage = (item) => {
    const draft = usageDrafts[item.id] || {};
    const usoAtual = item.uso_diario_registros || {};

    const nextMap = {
      ...usoAtual,
      [usageDate]: {
        quantidade_em_uso: Math.max(Number(draft.quantidade_em_uso) || 0, 0),
        horas_uso: Math.max(Number(draft.horas_uso) || 0, 0),
        observacao: String(draft.observacao || '').trim(),
        updated_at: new Date().toISOString(),
      },
    };

    try {
      updateRecurso(item.id, {
        uso_diario_registros: nextMap,
      });
    } catch (error) {
      alert(error?.message || 'Falha ao salvar uso diário.');
    }
  };

  return (
    <div className="movements-page resource-contract-page">
      <div className="movements-header">
        <div>
          <h1>Gestão de Recursos</h1>
          <p className="page-subtitle">Contratos de equipamentos e controle de custo/uso diário</p>
          <p className="obra-subtitle">Obra atual: {obraAtiva ? `${obraAtiva.codigo} - ${obraAtiva.nome}` : 'Sem obra selecionada'}</p>
        </div>
        <button className="btn-primary" type="button" onClick={() => { setEditingId(null); setShowForm((prev) => !prev); }}>
          {showForm ? '✖ Fechar Formulário' : '➕ Novo Contrato'}
        </button>
      </div>

      {showForm && (
        <form className="form-container resource-contract-form" onSubmit={handleSubmit}>
          <h3>{editingId ? 'Editar contrato de equipamento' : 'Novo contrato de equipamento'}</h3>

          <div className="resource-contract-grid">
            <div className="resource-field resource-field-full">
              <label>Nome do contrato *</label>
              <input
                required
                placeholder="Ex: Locação de Retroescavadeira CAT"
                value={form.nome}
                onChange={(e) => setForm((prev) => ({ ...prev, nome: e.target.value }))}
              />
            </div>

            <div className="resource-field">
              <label>Tipo de equipamento *</label>
              <select
                value={form.equipamento_tipo}
                onChange={(e) => setForm((prev) => ({ ...prev, equipamento_tipo: e.target.value }))}
              >
                {EQUIPMENT_TYPES.map((type) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </div>

            <div className="resource-field">
              <label>Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
              >
                {STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
            </div>

            <div className="resource-field">
              <label>Empresa</label>
              <input
                placeholder="Fornecedor"
                value={form.empresa}
                onChange={(e) => setForm((prev) => ({ ...prev, empresa: e.target.value }))}
              />
            </div>

            <div className="resource-field">
              <label>Responsável</label>
              <input
                placeholder="Nome do responsável"
                value={form.responsavel}
                onChange={(e) => setForm((prev) => ({ ...prev, responsavel: e.target.value }))}
              />
            </div>

            <div className="resource-field">
              <label>Valor da diária</label>
              <input
                type="text"
                inputMode="numeric"
                placeholder="R$ 0,00"
                value={form.valor_diaria}
                onChange={(e) => setForm((prev) => ({ ...prev, valor_diaria: formatCurrencyInput(e.target.value) }))}
              />
            </div>

            <div className="resource-field">
              <label>Quantidade contratada</label>
              <input
                type="number"
                min="1"
                value={form.quantidade}
                onChange={(e) => setForm((prev) => ({ ...prev, quantidade: e.target.value }))}
              />
            </div>

            <div className="resource-field">
              <label>Horas previstas por dia</label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={form.horas_previstas_dia}
                onChange={(e) => setForm((prev) => ({ ...prev, horas_previstas_dia: e.target.value }))}
              />
            </div>

            <div className="resource-field">
              <label>Data início</label>
              <input
                type="date"
                value={form.data_inicio}
                onChange={(e) => setForm((prev) => ({ ...prev, data_inicio: e.target.value }))}
              />
            </div>

            <div className="resource-field">
              <label>Data fim</label>
              <input
                type="date"
                value={form.data_fim}
                onChange={(e) => setForm((prev) => ({ ...prev, data_fim: e.target.value }))}
              />
            </div>

            <div className="resource-field resource-field-full">
              <label>Descrição</label>
              <input
                placeholder="Observações do contrato"
                value={form.descricao}
                onChange={(e) => setForm((prev) => ({ ...prev, descricao: e.target.value }))}
              />
            </div>
          </div>

          <div className="resource-contract-actions">
            <button type="button" className="btn-secondary" onClick={resetForm}>Cancelar</button>
            <button type="submit" className="btn-primary">{editingId ? 'Atualizar' : 'Salvar'}</button>
          </div>
        </form>
      )}

      <div className="equipment-controls">
        <div className="search-box">
          <input
            type="text"
            placeholder="🔍 Buscar por contrato, equipamento, empresa ou responsável"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select className="filter-select" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="">Todos os equipamentos</option>
          {EQUIPMENT_TYPES.map((type) => (
            <option key={type} value={type.toLowerCase()}>{type}</option>
          ))}
        </select>

        <select className="filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">Todos os status</option>
          {STATUS_OPTIONS.map((status) => (
            <option key={status} value={status}>{status}</option>
          ))}
        </select>

        <button
          className="btn-secondary"
          type="button"
          onClick={() => {
            setSearch('');
            setTypeFilter('');
            setStatusFilter('');
            setChartTypeFilter('');
            setChartStatusFilter('');
            setTrendDateFilter('');
          }}
        >
          Limpar
        </button>

        <span className="result-count">{filteredContratos.length} contrato(s)</span>
      </div>

      {trendDateFilter && (
        <div className="team-chart-filter-banner">
          <span>
            Filtro ativo (gráfico): data={trendDateFilter}
          </span>
          <button type="button" className="btn-secondary" onClick={() => setTrendDateFilter('')}>
            Limpar
          </button>
        </div>
      )}

      {(chartTypeFilter || chartStatusFilter) && (
        <div className="team-chart-filter-banner">
          <span>
            Filtro ativo (gráfico):
            {chartTypeFilter ? ` tipo=${chartTypeFilter}` : ''}
            {chartStatusFilter ? ` status=${chartStatusFilter}` : ''}
          </span>
          <button type="button" className="btn-secondary" onClick={() => { setChartTypeFilter(''); setChartStatusFilter(''); }}>
            Limpar
          </button>
        </div>
      )}

      <div className="team-effective-summary resource-kpi-grid">
        <div className="team-effective-card"><span>Total contratos</span><strong>{dashboard.total}</strong></div>
        <div className="team-effective-card"><span>Contratos ativos</span><strong>{dashboard.ativos}</strong></div>
        <div className="team-effective-card"><span>Custo diário previsto</span><strong>{dashboard.custoDiarioPrevisto.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong></div>
        <div className="team-effective-card"><span>Custo diário real</span><strong>{dashboard.custoDiarioReal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong></div>
        <div className="team-effective-card"><span>Custo mensal previsto</span><strong>{dashboard.custoMensalPrevisto.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong></div>
        <div className="team-effective-card"><span>Horas previstas/dia</span><strong>{dashboard.horasPrevistas.toFixed(1)}h</strong></div>
        <div className="team-effective-card"><span>Horas usadas no dia</span><strong>{dashboard.horasUsadas.toFixed(1)}h</strong></div>
      </div>

      <div className="team-effective-panels resource-dashboard-panels">
        <div className="team-effective-panel">
          <h4>Tendência (7 dias): custo e horas</h4>
          <div className="team-chart-wrap">
            <ResponsiveContainer width="100%" height={230}>
              <LineChart data={dashboardSeries7d} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="data" />
                <YAxis yAxisId="left" />
                <YAxis yAxisId="right" orientation="right" />
                <Tooltip />
                <Legend />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="custo"
                  name="Custo dia"
                  stroke="var(--primary-color)"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  activeDot={{
                    r: 6,
                    onClick: ({ payload }) => {
                      const dateKey = String(payload?.dateKey || '');
                      if (!dateKey) return;
                      setTrendDateFilter((prev) => (prev === dateKey ? '' : dateKey));
                    },
                    style: { cursor: 'pointer' },
                  }}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="horas"
                  name="Horas uso"
                  stroke="var(--secondary-color)"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  activeDot={{
                    r: 6,
                    onClick: ({ payload }) => {
                      const dateKey = String(payload?.dateKey || '');
                      if (!dateKey) return;
                      setTrendDateFilter((prev) => (prev === dateKey ? '' : dateKey));
                    },
                    style: { cursor: 'pointer' },
                  }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="team-effective-panel">
          <h4>Custo diário real por tipo</h4>
          {dashboardByType.length === 0 ? (
            <p className="team-effective-empty">Sem dados de uso diário para o período.</p>
          ) : (
            <div className="team-chart-wrap">
              <ResponsiveContainer width="100%" height={230}>
                <BarChart data={dashboardByType} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="nome" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="valor" name="Custo diário" radius={[6, 6, 0, 0]}>
                    {dashboardByType.map((entry, index) => (
                      <Cell
                        key={`type-${entry.nome}`}
                        fill={chartTypeFilter && chartTypeFilter !== entry.tipoKey
                          ? 'rgba(148, 163, 184, 0.45)'
                          : chartPalette[index % chartPalette.length]}
                        style={{ cursor: 'pointer' }}
                        onClick={() => setChartTypeFilter((prev) => (prev === entry.tipoKey ? '' : entry.tipoKey))}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="team-effective-panel">
          <h4>Distribuição por status</h4>
          {dashboardByStatus.length === 0 ? (
            <p className="team-effective-empty">Sem contratos para exibir.</p>
          ) : (
            <div className="team-chart-wrap">
              <ResponsiveContainer width="100%" height={230}>
                <PieChart>
                  <Pie
                    data={dashboardByStatus}
                    dataKey="valor"
                    nameKey="nomeLabel"
                    cx="50%"
                    cy="50%"
                    outerRadius={72}
                    label
                  >
                    {dashboardByStatus.map((entry, index) => (
                      <Cell
                        key={`status-${entry.nome}`}
                        fill={chartStatusFilter && chartStatusFilter !== entry.statusKey
                          ? 'rgba(148, 163, 184, 0.45)'
                          : chartPalette[index % chartPalette.length]}
                        style={{ cursor: 'pointer' }}
                        onClick={() => setChartStatusFilter((prev) => (prev === entry.statusKey ? '' : entry.statusKey))}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="team-effective-panel resource-dashboard-insights">
        <h4>Insights operacionais</h4>
        <ul className="team-effective-list team-effective-list-notes">
          {dashboardInsights.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>

      <div className="equipment-table-container resource-contract-table-wrap">
        {filteredContratos.length === 0 ? (
          <div className="empty-state"><p>Nenhum contrato de equipamento encontrado</p></div>
        ) : (
          <table className="equipment-table resource-contract-table">
            <thead>
              <tr>
                <th>Contrato</th>
                <th>Equipamento</th>
                <th>Empresa</th>
                <th>Status</th>
                <th>Qtd.</th>
                <th>Diária</th>
                <th>Custo/dia previsto</th>
                <th>Período</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {filteredContratos.map((item) => (
                <tr key={item.id}>
                  <td className="name">{item.nome || '-'}</td>
                  <td>{item.equipamento_tipo || '-'}</td>
                  <td>{item.empresa || '-'}</td>
                  <td>{item.status || '-'}</td>
                  <td>{item.quantidade}</td>
                  <td>{item.valor_diaria.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                  <td>{item.custo_dia_previsto.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                  <td>{item.data_inicio || '-'} {item.data_fim ? `até ${item.data_fim}` : ''}</td>
                  <td className="actions">
                    <button type="button" className="btn-small btn-edit" onClick={() => handleEdit(item)}>✏️</button>
                    <button type="button" className="btn-small btn-delete" onClick={() => handleDelete(item.id, item.nome)}>🗑️</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="resource-daily-usage admin-card">
        <div className="resource-daily-usage-header">
          <h3>Controle de uso diário</h3>
          <input
            type="date"
            value={activeUsageDate}
            onChange={(e) => {
              setTrendDateFilter('');
              setUsageDate(e.target.value);
            }}
          />
        </div>

        <div className="resource-daily-usage-table-wrap">
          <table className="products-table resource-daily-usage-table">
            <thead>
              <tr>
                <th>Contrato</th>
                <th>Equipamento</th>
                <th>Qtd em uso</th>
                <th>Horas uso</th>
                <th>Custo dia</th>
                <th>Observação</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {filteredContratos.length === 0 ? (
                <tr>
                  <td colSpan="7" className="empty-row">Sem contratos para controle diário.</td>
                </tr>
              ) : (
                filteredContratos.map((item) => {
                  const draft = usageDrafts[item.id] || { quantidade_em_uso: '', horas_uso: '', observacao: '' };
                  const quantidadeUso = Math.max(Number(draft.quantidade_em_uso) || 0, 0);
                  const custoDia = item.valor_diaria * quantidadeUso;

                  return (
                    <tr key={`${item.id}-${activeUsageDate}`}>
                      <td>{item.nome || '-'}</td>
                      <td>{item.equipamento_tipo || '-'}</td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          max={item.quantidade}
                          value={draft.quantidade_em_uso}
                          onChange={(e) => handleUsageFieldChange(item.id, 'quantidade_em_uso', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          value={draft.horas_uso}
                          onChange={(e) => handleUsageFieldChange(item.id, 'horas_uso', e.target.value)}
                        />
                      </td>
                      <td>{custoDia.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                      <td>
                        <input
                          type="text"
                          placeholder="Observações do uso"
                          value={draft.observacao}
                          onChange={(e) => handleUsageFieldChange(item.id, 'observacao', e.target.value)}
                        />
                      </td>
                      <td className="actions">
                        <button type="button" className="btn-small btn-edit" onClick={() => handleSaveDailyUsage(item)}>💾</button>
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
  );
}
