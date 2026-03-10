import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import './TeamManagement.css';

export default function TeamManagement() {
  const {
    equipe = [],
    efetivo_registros = [],
    obras = [],
    obraAtivaId,
    addEquipe,
      all_orcamentos = [],
    updateEquipe,
    deleteEquipe,
    upsertEfetivoRegistro,
    deleteEfetivoRegistro,
  } = useDataContext();

  const equipeList = Array.isArray(equipe) ? equipe : [];
  const efetivoRegistrosList = Array.isArray(efetivo_registros) ? efetivo_registros : [];
  const obrasList = Array.isArray(obras) ? obras : [];
  const orcamentosList = Array.isArray(all_orcamentos) ? all_orcamentos : [];

  const [activeView, setActiveView] = useState('cadastro');
  const [showForm, setShowForm] = useState(false);
  const [showCostsSheet, setShowCostsSheet] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [efetivoSearch, setEfetivoSearch] = useState('');
  const [efetivoDate, setEfetivoDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [efetivoDrafts, setEfetivoDrafts] = useState({});
  const [showConfirmedEfetivo, setShowConfirmedEfetivo] = useState(false);
  const [efetivoChartStatusFilter, setEfetivoChartStatusFilter] = useState('');
  const [custosChartTipoMoFilter, setCustosChartTipoMoFilter] = useState('');
  const csvInputRef = useRef(null);

  const [form, setForm] = useState({
    obra_id: String(obraAtivaId || obrasList[0]?.id || ''),
    matricula: '',
    nome: '',
    cargo: '',
    admissao: '',
    tipo_mo: 'propria',
    salario: '',
    decimo_terceiro: '',
    ferias: '',
    um_terco_ferias: '',
    inss: '',
    fgts: '',
    vale_alimentacao: '',
    refeicao: '',
    odontologico: '',
    deslocamento: '',
    seguro_vida: '',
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

  const handleMoneyChange = (field, value) => {
    setForm(prev => ({ ...prev, [field]: formatCurrencyInput(value) }));
  };

  const colaboradores = useMemo(() => {
    const query = String(search || '').trim().toLowerCase();
    if (!query) return equipeList;
    return equipeList.filter((item) =>
      String(item.nome || '').toLowerCase().includes(query)
      || String(item.matricula || '').toLowerCase().includes(query)
      || String(item.cargo || '').toLowerCase().includes(query)
    );
  }, [equipeList, search]);

  const obraById = useMemo(() => {
    return obrasList.reduce((acc, item) => {
      acc[item.id] = item;
      return acc;
    }, {});
  }, [obrasList]);

  const getObraLabel = (obraId) => {
    const obra = obraById[Number(obraId)];
    if (!obra) return 'Sem obra';
    return `${obra.codigo} - ${obra.nome}`;
  };

  const getColaboradorKey = (colaborador, sourceIndex = 0) => {
    const numericId = Number(colaborador?.id);
    if (Number.isFinite(numericId) && numericId > 0) return `id:${numericId}|${sourceIndex}`;
    const matricula = String(colaborador?.matricula || '').trim().toLowerCase();
    const nome = String(colaborador?.nome || '').trim().toLowerCase();
    if (matricula || nome) return `fallback:${matricula}|${nome}|${sourceIndex}`;
    return `fallback:anon:${String(colaborador?.id ?? 'sem-id')}|${sourceIndex}`;
  };

  const getColaboradorUid = (colaborador) => {
    const numericId = Number(colaborador?.id);
    const matricula = String(colaborador?.matricula || '').trim().toLowerCase();
    const nome = String(colaborador?.nome || '').trim().toLowerCase();
    if (Number.isFinite(numericId) && numericId > 0) {
      return `id:${numericId}|m:${matricula}|n:${nome}`;
    }
    return `noid|m:${matricula}|n:${nome}`;
  };

  const getColaboradorIdentityKey = (colaborador) => `uid:${getColaboradorUid(colaborador)}`;

  const getRegistroIdentityKey = (registro) => {
    const registroUid = String(registro?.colaborador_uid || '').trim().toLowerCase();
    if (registroUid) return `uid:${registroUid}`;

    const registroNome = String(registro?.colaborador_nome || '').trim().toLowerCase();
    const registroMatricula = String(registro?.colaborador_matricula || '').trim().toLowerCase();
    const registroId = Number(registro?.colaborador_id);

    if (registroNome || registroMatricula) {
      const candidatoPorNomeMatricula = equipeList.find((colaborador) => (
        String(colaborador?.nome || '').trim().toLowerCase() === registroNome
        && String(colaborador?.matricula || '').trim().toLowerCase() === registroMatricula
      ));
      if (candidatoPorNomeMatricula) return getColaboradorIdentityKey(candidatoPorNomeMatricula);

      const candidatoPorNome = equipeList.find((colaborador) => String(colaborador?.nome || '').trim().toLowerCase() === registroNome);
      if (candidatoPorNome) return getColaboradorIdentityKey(candidatoPorNome);
    }

    const candidatosPorId = equipeList.filter((colaborador) => Number(colaborador?.id) === registroId);
    if (candidatosPorId.length === 1) {
      return getColaboradorIdentityKey(candidatosPorId[0]);
    }

    return null;
  };

  const efetivoColaboradores = useMemo(() => {
    const query = String(efetivoSearch || '').trim().toLowerCase();
    if (!query) return equipeList;
    return equipeList.filter((item) =>
      String(item.nome || '').toLowerCase().includes(query)
      || String(item.matricula || '').toLowerCase().includes(query)
      || String(item.cargo || '').toLowerCase().includes(query)
    );
  }, [equipeList, efetivoSearch]);

  const registrosDoDia = useMemo(() => {
    return efetivoRegistrosList.filter((item) => String(item.data || '') === String(efetivoDate || ''));
  }, [efetivoRegistrosList, efetivoDate]);

  const registrosDoDiaMap = useMemo(() => {
    return registrosDoDia.reduce((acc, item) => {
      const key = getRegistroIdentityKey(item);
      if (key) acc[key] = item;

      return acc;
    }, {});
  }, [registrosDoDia, equipeList]);

  const registrosDoDiaList = useMemo(() => Object.values(registrosDoDiaMap), [registrosDoDiaMap]);

  const registrosConfirmadosKeys = useMemo(() => {
    return new Set(Object.keys(registrosDoDiaMap));
  }, [registrosDoDiaMap]);

  useEffect(() => {
    setEfetivoDrafts((prev) => {
      const nextDrafts = {};
      equipeList.forEach((colaborador, sourceIndex) => {
        const identityKey = getColaboradorIdentityKey(colaborador);
        const registro = registrosDoDiaMap[identityKey];
        const draftKey = getColaboradorKey(colaborador, sourceIndex);
        const previousDraft = prev[draftKey] || {};

        nextDrafts[draftKey] = {
          status: registro?.status || previousDraft.status || 'presente',
          observacao: registro?.observacao ?? previousDraft.observacao ?? '',
        };
      });

      const prevKeys = Object.keys(prev);
      const nextKeys = Object.keys(nextDrafts);
      if (prevKeys.length === nextKeys.length) {
        let changed = false;
        for (let i = 0; i < nextKeys.length; i += 1) {
          const key = nextKeys[i];
          const prevItem = prev[key] || {};
          const nextItem = nextDrafts[key] || {};
          if (prevItem.status !== nextItem.status || prevItem.observacao !== nextItem.observacao) {
            changed = true;
            break;
          }
        }
        if (!changed) return prev;
      }

      return nextDrafts;
    });
  }, [equipeList, registrosDoDiaMap, efetivoDate]);

  useEffect(() => {
    const defaultObraId = String(obraAtivaId || obrasList[0]?.id || '');
    setForm((prev) => {
      if (prev.obra_id) return prev;
      return {
        ...prev,
        obra_id: defaultObraId,
      };
    });
  }, [obraAtivaId, obrasList]);

  const handleEfetivoFieldChange = (draftKey, field, value) => {
    setEfetivoDrafts((prev) => ({
      ...prev,
      [draftKey]: {
        ...(prev[draftKey] || {
          status: 'presente',
          observacao: '',
        }),
        [field]: value,
      },
    }));
  };

  const handleSalvarEfetivo = (colaborador, draftKey) => {
    const draft = efetivoDrafts[draftKey] || {};
    const colaboradorId = Number(colaborador?.id || 0);
    if (!colaboradorId) {
      alert('Colaborador sem ID válido. Edite e salve o cadastro para gerar o identificador.');
      return;
    }

    try {
      upsertEfetivoRegistro({
        colaborador_id: colaboradorId,
        colaborador_uid: getColaboradorUid(colaborador),
        colaborador_nome: colaborador.nome,
        colaborador_matricula: colaborador.matricula,
        data: efetivoDate,
        status: draft.status || 'presente',
        observacao: draft.observacao || '',
      });
    } catch (error) {
      alert(error?.message || 'Falha ao salvar efetivo');
    }
  };

  const efetivoColaboradoresView = useMemo(() => {
    if (showConfirmedEfetivo) return efetivoColaboradores;
    return efetivoColaboradores.filter((colaborador) => !registrosConfirmadosKeys.has(getColaboradorIdentityKey(colaborador)));
  }, [efetivoColaboradores, registrosConfirmadosKeys, showConfirmedEfetivo]);

  const efetivoTableRows = useMemo(() => {
    return efetivoColaboradoresView
      .map((colaborador) => {
        const sourceIndex = equipeList.indexOf(colaborador);
        const draftKey = getColaboradorKey(colaborador, sourceIndex >= 0 ? sourceIndex : 0);
        const draft = efetivoDrafts[draftKey] || {
          status: 'presente',
          observacao: '',
        };
        return {
          colaborador,
          draftKey,
          draft,
        };
      })
      .filter((item) => !efetivoChartStatusFilter || String(item.draft.status || '').toLowerCase() === efetivoChartStatusFilter);
  }, [efetivoColaboradoresView, equipeList, efetivoDrafts, efetivoChartStatusFilter]);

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

  const parseNumberBR = (value) => {
    if (value === null || value === undefined || value === '') return 0;
    if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
    const cleaned = String(value)
      .replace(/\./g, '')
      .replace(',', '.')
      .replace(/[^0-9.-]/g, '');
    return Number(cleaned) || 0;
  };

  const formatCsvNumber = (value) => Number(value || 0).toFixed(2).replace('.', ',');

  const toCsvCell = (value) => {
    const normalized = String(value ?? '');
    if (/[";\n\r]/.test(normalized)) {
      return `"${normalized.replace(/"/g, '""')}"`;
    }
    return normalized;
  };

  const downloadCsvFile = (fileName, headers, rows) => {
    const headerLine = headers.map(toCsvCell).join(';');
    const dataLines = rows.map((row) => row.map(toCsvCell).join(';'));
    const csvContent = `\uFEFF${[headerLine, ...dataLines].join('\n')}`;

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const getActiveObraFileTag = () => {
    const obraCodigo = String(obraById[Number(obraAtivaId)]?.codigo || 'sem_obra').trim();
    return obraCodigo
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .toUpperCase() || 'SEM_OBRA';
  };

  const handleExportEfetivoCsv = () => {
    if (!efetivoTableRows.length) {
      alert('Não há dados para exportar no Efetivo.');
      return;
    }

    const headers = ['Data', 'Matrícula', 'Nome', 'Cargo', 'Status', 'Observação', 'Confirmado'];
    const rows = efetivoTableRows.map(({ colaborador, draft }) => {
      const identityKey = getColaboradorIdentityKey(colaborador);
      const registro = registrosDoDiaMap[identityKey];

      return [
        efetivoDate,
        colaborador.matricula || '',
        colaborador.nome || '',
        colaborador.cargo || '',
        draft.status || 'presente',
        draft.observacao || '',
        registro ? 'Sim' : 'Não',
      ];
    });

    const obraTag = getActiveObraFileTag();
    downloadCsvFile(`efetivo_${obraTag}_${efetivoDate || 'sem_data'}.csv`, headers, rows);
  };

  const handleExportCustosCsv = () => {
    if (!custosColaboradoresView.length) {
      alert('Não há dados para exportar nos Custos dos Colaboradores.');
      return;
    }

    const headers = [
      'Obra', 'Matrícula', 'Nome', 'Cargo', 'Tipo MO', 'Salário', '13º Sal', 'Férias', '1/3 Férias', 'INSS', 'FGTS',
      'Vale Alimentação', 'Refeição', 'Odontológico', 'Deslocamento', 'Seguro de Vida', 'Encargos', 'Benefícios', 'Custo Total',
    ];

    const rows = custosColaboradoresView.map((item) => [
      item.obraLabel || '',
      item.matricula || '',
      item.nome || '',
      item.cargo || '',
      item.tipo_mo || '',
      formatCsvNumber(item.salario),
      formatCsvNumber(item.decimoTerceiro),
      formatCsvNumber(item.ferias),
      formatCsvNumber(item.umTercoFerias),
      formatCsvNumber(item.inss),
      formatCsvNumber(item.fgts),
      formatCsvNumber(item.valeAlimentacao),
      formatCsvNumber(item.refeicao),
      formatCsvNumber(item.odontologico),
      formatCsvNumber(item.deslocamento),
      formatCsvNumber(item.seguroVida),
      formatCsvNumber(item.encargos),
      formatCsvNumber(item.beneficios),
      formatCsvNumber(item.custoTotal),
    ]);

    rows.push([
      'Totais', '', '', '', '',
      formatCsvNumber(resumoCustosView.salario),
      formatCsvNumber(resumoCustosView.decimoTerceiro),
      formatCsvNumber(resumoCustosView.ferias),
      formatCsvNumber(resumoCustosView.umTercoFerias),
      formatCsvNumber(resumoCustosView.inss),
      formatCsvNumber(resumoCustosView.fgts),
      formatCsvNumber(resumoCustosView.valeAlimentacao),
      formatCsvNumber(resumoCustosView.refeicao),
      formatCsvNumber(resumoCustosView.odontologico),
      formatCsvNumber(resumoCustosView.deslocamento),
      formatCsvNumber(resumoCustosView.seguroVida),
      formatCsvNumber(resumoCustosView.encargos),
      formatCsvNumber(resumoCustosView.beneficios),
      formatCsvNumber(resumoCustosView.total),
    ]);

    const obraTag = getActiveObraFileTag();
    downloadCsvFile(`custos_colaboradores_${obraTag}.csv`, headers, rows);
  };

  const normalizeCsvHeader = (value) => String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  const resolveCsvValue = (cols, headerIndex, aliases) => {
    for (const alias of aliases) {
      const idx = headerIndex[alias];
      if (idx !== undefined) {
        return cols[idx];
      }
    }
    return '';
  };

  const detectDelimiter = (lines) => {
    const candidates = [';', '\t', ','];
    const sample = lines.slice(0, Math.min(lines.length, 5));

    let best = ';';
    let bestScore = -1;

    candidates.forEach((delimiter) => {
      const counts = sample.map((line) => parseCsvLine(line, delimiter).length);
      const avg = counts.reduce((sum, value) => sum + value, 0) / Math.max(counts.length, 1);
      const variance = counts.reduce((sum, value) => sum + Math.abs(value - avg), 0);
      const score = avg - (variance * 0.1);

      if (score > bestScore) {
        bestScore = score;
        best = delimiter;
      }
    });

    return best;
  };

  const handleImportCsvClick = () => {
    if (csvInputRef.current) {
      csvInputRef.current.value = '';
      csvInputRef.current.click();
    }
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

      const delimiter = detectDelimiter(lines);
      const header = parseCsvLine(lines[0], delimiter).map(h => normalizeCsvHeader(h.replace(/^"|"$/g, '')));
      const headerIndex = Object.fromEntries(header.map((h, idx) => [h, idx]));

      if (headerIndex.nome === undefined) {
        throw new Error('CSV inválido. Coluna obrigatória: nome');
      }

      let imported = 0;
      let skipped = 0;

      for (let i = 1; i < lines.length; i += 1) {
        const cols = parseCsvLine(lines[i], delimiter).map(v => v.replace(/^"|"$/g, ''));
        if (!cols.some(Boolean)) {
          skipped += 1;
          continue;
        }

        const nome = String(resolveCsvValue(cols, headerIndex, ['nome', 'colaborador', 'funcionario']) || '').trim();
        if (!nome) {
          skipped += 1;
          continue;
        }

        const payload = {
          obra_id: Number(resolveCsvValue(cols, headerIndex, ['obra_id']) || 0) || undefined,
          matricula: String(resolveCsvValue(cols, headerIndex, ['matricula', 'registro']) || '').trim(),
          nome,
          cargo: String(resolveCsvValue(cols, headerIndex, ['cargo', 'funcao']) || '').trim(),
          admissao: String(resolveCsvValue(cols, headerIndex, ['admissao', 'data_admissao']) || '').trim(),
          tipo_mo: String(resolveCsvValue(cols, headerIndex, ['tipo_mo', 'tipo_mao_de_obra']) || 'propria').trim().toLowerCase() || 'propria',
          salario: parseNumberBR(resolveCsvValue(cols, headerIndex, ['salario', 'salario_base', 'salario_bruto', 'salario_mensal'])),
          decimo_terceiro: parseNumberBR(resolveCsvValue(cols, headerIndex, ['decimo_terceiro', 'decimo_3', '13_salario', '13o_salario', '13_sal', '13'])),
          ferias: parseNumberBR(resolveCsvValue(cols, headerIndex, ['ferias', 'feria'])),
          um_terco_ferias: parseNumberBR(resolveCsvValue(cols, headerIndex, ['um_terco_ferias', 'terco_ferias', '1_3_ferias', '1_3_feria'])),
          inss: parseNumberBR(resolveCsvValue(cols, headerIndex, ['inss'])),
          fgts: parseNumberBR(resolveCsvValue(cols, headerIndex, ['fgts'])),
          vale_alimentacao: parseNumberBR(resolveCsvValue(cols, headerIndex, ['vale_alimentacao', 'vale_alim', 'alimentacao'])),
          refeicao: parseNumberBR(resolveCsvValue(cols, headerIndex, ['refeicao', 'vale_refeicao', 'alimentacao_refeicao'])),
          odontologico: parseNumberBR(resolveCsvValue(cols, headerIndex, ['odontologico', 'odontol', 'plano_odontologico', 'odontologico_plano'])),
          deslocamento: parseNumberBR(resolveCsvValue(cols, headerIndex, ['deslocamento', 'vale_transporte', 'transporte'])),
          seguro_vida: parseNumberBR(resolveCsvValue(cols, headerIndex, ['seguro_vida', 'seguro_de_vida'])),
        };

        const obraCodigo = String(resolveCsvValue(cols, headerIndex, ['obra_codigo', 'codigo_obra']) || '').trim().toLowerCase();
        if (obraCodigo) {
          const obra = obrasList.find((item) => String(item.codigo || '').trim().toLowerCase() === obraCodigo);
          if (obra?.id) payload.obra_id = obra.id;
        }

        try {
          addEquipe(payload);
          imported += 1;
        } catch {
          skipped += 1;
        }
      }

      alert(`Importação concluída. Colaboradores importados: ${imported}. Ignorados: ${skipped}.`);
    } catch (error) {
      alert(error?.message || 'Falha ao importar CSV de colaboradores');
    }
  };

  const resumoEfetivo = useMemo(() => {
    const base = {
      totalEquipe: equipeList.length,
      lancados: registrosDoDiaList.length,
      presentes: 0,
      faltas: 0,
      atestados: 0,
      ferias: 0,
      folgas: 0,
    };

    registrosDoDiaList.forEach((item) => {
      const status = String(item.status || '').toLowerCase();
      if (status === 'presente') base.presentes += 1;
      else if (status === 'falta') base.faltas += 1;
      else if (status === 'atestado') base.atestados += 1;
      else if (status === 'ferias') base.ferias += 1;
      else if (status === 'folga') base.folgas += 1;
    });

    return base;
  }, [equipeList.length, registrosDoDiaList]);

  const dashboardEfetivo = useMemo(() => {
    const totalEquipe = Math.max(equipeList.length, 1);
    const toDateKey = (date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };

    const baseDateCandidate = efetivoDate
      ? new Date(`${efetivoDate}T00:00:00`)
      : new Date();
    const baseDate = Number.isNaN(baseDateCandidate.getTime()) ? new Date() : baseDateCandidate;

    const faltasAfastamentos = resumoEfetivo.faltas + resumoEfetivo.atestados;
    const taxaPresenca = (resumoEfetivo.presentes / totalEquipe) * 100;
    const taxaLancamento = (resumoEfetivo.lancados / totalEquipe) * 100;
    const taxaAbsenteismo = (faltasAfastamentos / totalEquipe) * 100;

    const semLancamento = equipeList.filter((item) => !registrosDoDiaMap[getColaboradorIdentityKey(item)]);

    const serie7Dias = Array.from({ length: 7 }).map((_, idx) => {
      const offset = 6 - idx;
      const date = new Date(baseDate);
      date.setDate(date.getDate() - offset);
      const dateKey = toDateKey(date);
      const registrosDiaRaw = efetivoRegistrosList.filter((item) => String(item.data || '') === dateKey);
      const registrosDiaMap = registrosDiaRaw.reduce((acc, item) => {
        const key = getRegistroIdentityKey(item);
        if (key) acc[key] = item;
        return acc;
      }, {});
      const registrosDia = Object.values(registrosDiaMap);

      const presentes = registrosDia.filter((item) => String(item.status || '').toLowerCase() === 'presente').length;
      const faltas = registrosDia.filter((item) => String(item.status || '').toLowerCase() === 'falta').length;
      const atestados = registrosDia.filter((item) => String(item.status || '').toLowerCase() === 'atestado').length;

      return {
        data: date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
        presentes,
        faltas,
        atestados,
        lancados: registrosDia.length,
      };
    });

    const faltasPorIdentity = efetivoRegistrosList.reduce((acc, registro) => {
      if (String(registro.status || '').toLowerCase() !== 'falta') return acc;
      const key = getRegistroIdentityKey(registro);
      if (!key) return acc;
      const dateKey = String(registro.data || '').trim();
      if (!dateKey) return acc;

      const composedKey = `${key}|${dateKey}`;
      acc[composedKey] = true;
      return acc;
    }, {});

    const faltasCountByIdentity = Object.keys(faltasPorIdentity).reduce((acc, composedKey) => {
      const separator = composedKey.lastIndexOf('|');
      const key = separator >= 0 ? composedKey.slice(0, separator) : composedKey;
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});

    const faltasPorColaborador = equipeList
      .map((colaborador) => {
        const faltas = faltasCountByIdentity[getColaboradorIdentityKey(colaborador)] || 0;

        return {
          id: getColaboradorIdentityKey(colaborador),
          nome: colaborador.nome,
          cargo: colaborador.cargo,
          faltas,
        };
      })
      .filter((item) => item.faltas > 0)
      .sort((a, b) => b.faltas - a.faltas)
      .slice(0, 5);

    const sugestoes = [];
    if (semLancamento.length > 0) {
      sugestoes.push(`Registrar ${semLancamento.length} colaborador(es) sem lançamento no dia.`);
    }
    if (taxaAbsenteismo >= 10) {
      sugestoes.push('Absenteísmo acima de 10%: revisar causas e remanejamento da equipe.');
    }
    if (resumoEfetivo.atestados >= 2) {
      sugestoes.push('Quantidade de atestados elevada: monitorar saúde ocupacional e cobertura de frente.');
    }
    if (sugestoes.length === 0) {
      sugestoes.push('Efetivo estável: manter rotina de fechamento diário e conferência de status.');
    }

    return {
      taxaPresenca,
      taxaLancamento,
      taxaAbsenteismo,
      semLancamento,
      serie7Dias,
      faltasPorColaborador,
      sugestoes,
    };
  }, [equipeList, efetivoDate, efetivoRegistrosList, registrosDoDiaMap, resumoEfetivo]);

  const custosColaboradores = useMemo(() => {
    return colaboradores.map((item) => {
      const salario = parseNumberBR(item.salario);
      const decimoTerceiro = parseNumberBR(item.decimo_terceiro);
      const ferias = parseNumberBR(item.ferias);
      const umTercoFerias = parseNumberBR(item.um_terco_ferias);
      const inss = parseNumberBR(item.inss);
      const fgts = parseNumberBR(item.fgts);
      const valeAlimentacao = parseNumberBR(item.vale_alimentacao);
      const refeicao = parseNumberBR(item.refeicao);
      const odontologico = parseNumberBR(item.odontologico);
      const deslocamento = parseNumberBR(item.deslocamento);
      const seguroVida = parseNumberBR(item.seguro_vida);

      const encargos = decimoTerceiro + ferias + umTercoFerias + inss + fgts;
      const beneficios = valeAlimentacao + refeicao + odontologico + deslocamento + seguroVida;
      const adicionais = 0;
      const custoTotal = salario + encargos + beneficios + adicionais;

      return {
        ...item,
        obraLabel: getObraLabel(item.obra_id),
        salario,
        decimoTerceiro,
        ferias,
        umTercoFerias,
        inss,
        fgts,
        valeAlimentacao,
        refeicao,
        odontologico,
        deslocamento,
        seguroVida,
        encargos,
        beneficios,
        adicionais,
        custoTotal,
      };
    });
  }, [colaboradores, obras]);

  const custoPorObra = useMemo(() => {
    const grouped = custosColaboradores.reduce((acc, item) => {
      const obraKey = String(item.obra_id || 'sem_obra');
      if (!acc[obraKey]) {
        acc[obraKey] = {
          obraId: Number(item.obra_id || 0),
          obraLabel: item.obraLabel,
          total: 0,
          colaboradores: 0,
        };
      }
      acc[obraKey].total += item.custoTotal;
      acc[obraKey].colaboradores += 1;
      return acc;
    }, {});

    return Object.values(grouped).sort((a, b) => b.total - a.total);
  }, [custosColaboradores]);

  const custosColaboradoresView = useMemo(() => {
    if (!custosChartTipoMoFilter) return custosColaboradores;
    return custosColaboradores.filter((item) => String(item.tipo_mo || '').toLowerCase() === custosChartTipoMoFilter);
  }, [custosColaboradores, custosChartTipoMoFilter]);

  const custoPorObraView = useMemo(() => {
    const grouped = custosColaboradoresView.reduce((acc, item) => {
      const obraKey = String(item.obra_id || 'sem_obra');
      if (!acc[obraKey]) {
        acc[obraKey] = {
          obraId: Number(item.obra_id || 0),
          obraLabel: item.obraLabel,
          total: 0,
          colaboradores: 0,
        };
      }
      acc[obraKey].total += item.custoTotal;
      acc[obraKey].colaboradores += 1;
      return acc;
    }, {});

    return Object.values(grouped).sort((a, b) => b.total - a.total);
  }, [custosColaboradoresView]);

  const resumoCadastro = useMemo(() => {
    const totalEquipe = colaboradores.length;
    const custoMensal = custosColaboradores.reduce((sum, item) => sum + item.custoTotal, 0);
    const mediaCusto = totalEquipe > 0 ? (custoMensal / totalEquipe) : 0;
    const obrasAlocadas = new Set(colaboradores.map((item) => Number(item.obra_id)).filter(Boolean)).size;

    return {
      totalEquipe,
      custoMensal,
      mediaCusto,
      obrasAlocadas,
    };
  }, [colaboradores, custosColaboradores]);

  const resumoCustos = useMemo(() => {
    return custosColaboradores.reduce((acc, item) => {
      acc.salario += item.salario;
      acc.decimoTerceiro += item.decimoTerceiro;
      acc.ferias += item.ferias;
      acc.umTercoFerias += item.umTercoFerias;
      acc.inss += item.inss;
      acc.fgts += item.fgts;
      acc.valeAlimentacao += item.valeAlimentacao;
      acc.refeicao += item.refeicao;
      acc.odontologico += item.odontologico;
      acc.deslocamento += item.deslocamento;
      acc.seguroVida += item.seguroVida;
      acc.encargos += item.encargos;
      acc.beneficios += item.beneficios;
      acc.adicionais += item.adicionais;
      acc.total += item.custoTotal;
      return acc;
    }, {
      salario: 0,
      decimoTerceiro: 0,
      ferias: 0,
      umTercoFerias: 0,
      inss: 0,
      fgts: 0,
      valeAlimentacao: 0,
      refeicao: 0,
      odontologico: 0,
      deslocamento: 0,
      seguroVida: 0,
      encargos: 0,
      beneficios: 0,
      adicionais: 0,
      total: 0,
    });
  }, [custosColaboradores]);

  const resumoCustosView = useMemo(() => {
    return custosColaboradoresView.reduce((acc, item) => {
      acc.salario += item.salario;
      acc.decimoTerceiro += item.decimoTerceiro;
      acc.ferias += item.ferias;
      acc.umTercoFerias += item.umTercoFerias;
      acc.inss += item.inss;
      acc.fgts += item.fgts;
      acc.valeAlimentacao += item.valeAlimentacao;
      acc.refeicao += item.refeicao;
      acc.odontologico += item.odontologico;
      acc.deslocamento += item.deslocamento;
      acc.seguroVida += item.seguroVida;
      acc.encargos += item.encargos;
      acc.beneficios += item.beneficios;
      acc.adicionais += item.adicionais;
      acc.total += item.custoTotal;
      return acc;
    }, {
      salario: 0,
      decimoTerceiro: 0,
      ferias: 0,
      umTercoFerias: 0,
      inss: 0,
      fgts: 0,
      valeAlimentacao: 0,
      refeicao: 0,
      odontologico: 0,
      deslocamento: 0,
      seguroVida: 0,
      encargos: 0,
      beneficios: 0,
      adicionais: 0,
      total: 0,
    });
  }, [custosColaboradoresView]);

  const dashboardCustos = useMemo(() => {
    const totalMensal = resumoCustos.total || 0;

    const totalMaoPropria = custosColaboradores
      .filter((item) => String(item.tipo_mo || '').toLowerCase() === 'propria')
      .reduce((sum, item) => sum + item.custoTotal, 0);

    const totalMaoTerceirizada = custosColaboradores
      .filter((item) => String(item.tipo_mo || '').toLowerCase() === 'terceirizada')
      .reduce((sum, item) => sum + item.custoTotal, 0);

    const totalMaoTemporaria = custosColaboradores
      .filter((item) => String(item.tipo_mo || '').toLowerCase() === 'temporaria')
      .reduce((sum, item) => sum + item.custoTotal, 0);

    const encargosPct = totalMensal > 0 ? ((resumoCustos.encargos / totalMensal) * 100) : 0;
    const beneficiosPct = totalMensal > 0 ? ((resumoCustos.beneficios / totalMensal) * 100) : 0;

    const topCustos = [...custosColaboradores]
      .sort((a, b) => b.custoTotal - a.custoTotal)
      .slice(0, 5);

    const obraMaisCara = custoPorObra[0] || null;

    const sugestoes = [];
    if (obraMaisCara && totalMensal > 0) {
      const percentualObra = (obraMaisCara.total / totalMensal) * 100;
      if (percentualObra >= 45) {
        sugestoes.push(`A obra ${obraMaisCara.obraLabel} concentra ${percentualObra.toFixed(1)}% do custo de pessoal; revisar produtividade e frentes.`);
      }
    }
    if (encargosPct >= 35) {
      sugestoes.push(`Encargos representam ${encargosPct.toFixed(1)}% do custo total; validar composição de encargos e benefícios por contrato.`);
    }
    if (topCustos.length > 0) {
      sugestoes.push(`Os 3 maiores custos de colaboradores somam ${topCustos.slice(0, 3).reduce((sum, item) => sum + item.custoTotal, 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}.`);
    }
    if (sugestoes.length === 0) {
      sugestoes.push('Custo de equipe equilibrado no momento; manter conferência semanal de alocação por obra.');
    }

    const orcamentoPorObra = orcamentosList.reduce((acc, item) => {
      const obraId = Number(item.obra_id || 0);
      const subtotal = (Number(item.quantidade) || 0) * (Number(item.valor_unitario) || 0);
      acc[obraId] = (acc[obraId] || 0) + subtotal;
      return acc;
    }, {});

    const comparativoObra = custoPorObra.map((item) => {
      const obraId = Number(item.obraId || 0);
      const orcamento = Number(orcamentoPorObra[obraId] || 0);
      const percentual = orcamento > 0 ? ((item.total / orcamento) * 100) : 0;

      let status = 'ok';
      let statusLabel = 'Saudável';
      if (percentual >= 90) {
        status = 'critico';
        statusLabel = 'Crítico';
      } else if (percentual >= 70) {
        status = 'alerta';
        statusLabel = 'Atenção';
      }

      return {
        ...item,
        orcamento,
        percentual,
        status,
        statusLabel,
      };
    });

    return {
      totalMensal,
      totalMaoPropria,
      totalMaoTerceirizada,
      totalMaoTemporaria,
      encargosPct,
      beneficiosPct,
      topCustos,
      sugestoes,
      comparativoObra,
    };
  }, [custosColaboradores, custoPorObra, resumoCustos, orcamentosList, obrasList]);

  const formatCurrencyBR = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const chartPalette = [
    'var(--primary-color)',
    'var(--secondary-color)',
    'var(--accent-color)',
    'var(--text-light)',
  ];

  const efetivoStatusChartData = useMemo(() => ([
    { nome: 'Presente', statusKey: 'presente', valor: resumoEfetivo.presentes },
    { nome: 'Falta', statusKey: 'falta', valor: resumoEfetivo.faltas },
    { nome: 'Atestado', statusKey: 'atestado', valor: resumoEfetivo.atestados },
    { nome: 'Férias', statusKey: 'ferias', valor: resumoEfetivo.ferias },
    { nome: 'Folga', statusKey: 'folga', valor: resumoEfetivo.folgas },
  ]), [resumoEfetivo]);

  const efetivoFaltasChartData = useMemo(() => (
    dashboardEfetivo.faltasPorColaborador.map((item) => ({
      nome: String(item.nome || '').split(' ').slice(0, 2).join(' '),
      faltas: item.faltas,
    }))
  ), [dashboardEfetivo.faltasPorColaborador]);

  const custosTipoMoChartData = useMemo(() => ([
    { nome: 'Própria', tipoMoKey: 'propria', valor: dashboardCustos.totalMaoPropria },
    { nome: 'Terceirizada', tipoMoKey: 'terceirizada', valor: dashboardCustos.totalMaoTerceirizada },
    { nome: 'Temporária', tipoMoKey: 'temporaria', valor: dashboardCustos.totalMaoTemporaria },
  ]), [dashboardCustos.totalMaoPropria, dashboardCustos.totalMaoTerceirizada, dashboardCustos.totalMaoTemporaria]);

  const custosTopChartData = useMemo(() => (
    dashboardCustos.topCustos.map((item) => ({
      nome: String(item.nome || '').split(' ').slice(0, 2).join(' '),
      custo: Number(item.custoTotal || 0),
    }))
  ), [dashboardCustos.topCustos]);

  const custosComparativoChartData = useMemo(() => (
    dashboardCustos.comparativoObra.map((item) => ({
      obra: String(item.obraLabel || '').split(' - ')[0],
      percentual: Number(item.percentual || 0),
    }))
  ), [dashboardCustos.comparativoObra]);

  const resetForm = () => {
    setForm({
      obra_id: String(obraAtivaId || obrasList[0]?.id || ''),
      matricula: '',
      nome: '',
      cargo: '',
      admissao: '',
      tipo_mo: 'propria',
      salario: '',
      decimo_terceiro: '',
      ferias: '',
      um_terco_ferias: '',
      inss: '',
      fgts: '',
      vale_alimentacao: '',
      refeicao: '',
      odontologico: '',
      deslocamento: '',
      seguro_vida: '',
    });
    setEditingId(null);
    setShowForm(false);
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    const payload = {
      matricula: String(form.matricula || '').trim(),
      nome: String(form.nome || '').trim(),
      obra_id: Number(form.obra_id) || Number(obraAtivaId) || undefined,
      cargo: String(form.cargo || '').trim(),
      admissao: form.admissao,
      tipo_mo: form.tipo_mo,
      salario: parseCurrencyInput(form.salario),
      decimo_terceiro: parseCurrencyInput(form.decimo_terceiro),
      ferias: parseCurrencyInput(form.ferias),
      um_terco_ferias: parseCurrencyInput(form.um_terco_ferias),
      inss: parseCurrencyInput(form.inss),
      fgts: parseCurrencyInput(form.fgts),
      vale_alimentacao: parseCurrencyInput(form.vale_alimentacao),
      refeicao: parseCurrencyInput(form.refeicao),
      odontologico: parseCurrencyInput(form.odontologico),
      deslocamento: parseCurrencyInput(form.deslocamento),
      seguro_vida: parseCurrencyInput(form.seguro_vida),
    };

    try {
      if (editingId) {
        updateEquipe(editingId, payload);
      } else {
        addEquipe(payload);
      }
      resetForm();
    } catch (error) {
      alert(error?.message || 'Falha ao salvar colaborador');
    }
  };

  const handleEdit = (item) => {
    setEditingId(item.id);
    setShowForm(true);
    setActiveView('cadastro');
    setForm({
      obra_id: String(item.obra_id || obraAtivaId || obrasList[0]?.id || ''),
      matricula: item.matricula || '',
      nome: item.nome || '',
      cargo: item.cargo || '',
      admissao: item.admissao || '',
      tipo_mo: item.tipo_mo || 'propria',
      salario: formatCurrencyInput(item.salario),
      decimo_terceiro: formatCurrencyInput(item.decimo_terceiro),
      ferias: formatCurrencyInput(item.ferias),
      um_terco_ferias: formatCurrencyInput(item.um_terco_ferias),
      inss: formatCurrencyInput(item.inss),
      fgts: formatCurrencyInput(item.fgts),
      vale_alimentacao: formatCurrencyInput(item.vale_alimentacao),
      refeicao: formatCurrencyInput(item.refeicao),
      odontologico: formatCurrencyInput(item.odontologico),
      deslocamento: formatCurrencyInput(item.deslocamento),
      seguro_vida: formatCurrencyInput(item.seguro_vida),
    });
  };

  const handleDelete = (id, nome) => {
    if (!window.confirm(`Excluir colaborador "${nome}"?`)) return;
    deleteEquipe(id);
  };

  return (
    <div className="team-page products-page">
      <div className="page-header">
        <div>
          <h1>Gestão de Equipe</h1>
          <p className="page-subtitle">Cadastro de colaboradores e controle de efetivo</p>
        </div>
        <div className="team-header-actions">
          <button
            className={activeView === 'cadastro' ? 'btn-primary' : 'btn-secondary'}
            type="button"
            onClick={() => setActiveView('cadastro')}
          >
            👤 Cadastro
          </button>
          <button
            className={activeView === 'efetivo' ? 'btn-primary' : 'btn-secondary'}
            type="button"
            onClick={() => setActiveView('efetivo')}
          >
            📅 Efetivo
          </button>
          {activeView === 'cadastro' && (
            <>
              <button className="btn-secondary" type="button" onClick={handleImportCsvClick}>
                ⬆️ Importar CSV
              </button>
              <button className="btn-secondary" type="button" onClick={() => setShowCostsSheet(true)}>
                📊 Custos dos colaboradores
              </button>
              <button className="btn-primary" type="button" onClick={() => { setEditingId(null); setShowForm(!showForm); }}>
                {showForm ? '✖ Cancelar' : '➕ Adicionar colaborador'}
              </button>
            </>
          )}
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleImportCsv}
            style={{ display: 'none' }}
          />
        </div>
      </div>

      {activeView === 'cadastro' && showForm && (
        <form className="team-form form-container" onSubmit={handleSubmit}>
          <div className="team-field team-field-full">
            <label>Obra *</label>
            <select
              required
              value={form.obra_id}
              onChange={(e) => setForm(prev => ({ ...prev, obra_id: e.target.value }))}
            >
              {obrasList.map((obra) => (
                <option key={obra.id} value={obra.id}>{obra.codigo} - {obra.nome}</option>
              ))}
            </select>
          </div>

          <div className="team-field team-field-full">
            <label>Matrícula *</label>
            <input
              required
              placeholder="Ex: 12345"
              value={form.matricula}
              onChange={(e) => setForm(prev => ({ ...prev, matricula: e.target.value }))}
            />
          </div>

          <div className="team-field team-field-full">
            <label>Nome *</label>
            <input
              required
              placeholder="Ex: João da Silva"
              value={form.nome}
              onChange={(e) => setForm(prev => ({ ...prev, nome: e.target.value }))}
            />
          </div>

          <div className="team-field">
            <label>Cargo *</label>
            <input
              required
              placeholder="Ex: Encarregado"
              value={form.cargo}
              onChange={(e) => setForm(prev => ({ ...prev, cargo: e.target.value }))}
            />
          </div>

          <div className="team-field">
            <label>Admissão *</label>
            <input
              required
              type="date"
              value={form.admissao}
              onChange={(e) => setForm(prev => ({ ...prev, admissao: e.target.value }))}
            />
          </div>

          <div className="team-field">
            <label>Tipo MO *</label>
            <select
              value={form.tipo_mo}
              onChange={(e) => setForm(prev => ({ ...prev, tipo_mo: e.target.value }))}
            >
              <option value="propria">Própria</option>
              <option value="terceirizada">Terceirizada</option>
              <option value="temporaria">Temporária</option>
            </select>
          </div>

          <div className="team-field">
            <label>Salário *</label>
            <input
              required
              type="text"
              inputMode="numeric"
              placeholder="Ex: 3500,00"
              value={form.salario}
              onChange={(e) => handleMoneyChange('salario', e.target.value)}
            />
          </div>

          <div className="team-field">
            <label>13º Salário</label>
            <input type="text" inputMode="numeric" value={form.decimo_terceiro} onChange={(e) => handleMoneyChange('decimo_terceiro', e.target.value)} />
          </div>

          <div className="team-field">
            <label>Férias</label>
            <input type="text" inputMode="numeric" value={form.ferias} onChange={(e) => handleMoneyChange('ferias', e.target.value)} />
          </div>

          <div className="team-field">
            <label>1/3 Férias</label>
            <input type="text" inputMode="numeric" value={form.um_terco_ferias} onChange={(e) => handleMoneyChange('um_terco_ferias', e.target.value)} />
          </div>

          <div className="team-field">
            <label>INSS</label>
            <input type="text" inputMode="numeric" value={form.inss} onChange={(e) => handleMoneyChange('inss', e.target.value)} />
          </div>

          <div className="team-field">
            <label>FGTS</label>
            <input type="text" inputMode="numeric" value={form.fgts} onChange={(e) => handleMoneyChange('fgts', e.target.value)} />
          </div>

          <div className="team-field">
            <label>Vale Alimentação</label>
            <input type="text" inputMode="numeric" value={form.vale_alimentacao} onChange={(e) => handleMoneyChange('vale_alimentacao', e.target.value)} />
          </div>

          <div className="team-field">
            <label>Refeição</label>
            <input type="text" inputMode="numeric" value={form.refeicao} onChange={(e) => handleMoneyChange('refeicao', e.target.value)} />
          </div>

          <div className="team-field">
            <label>Odontológico</label>
            <input type="text" inputMode="numeric" value={form.odontologico} onChange={(e) => handleMoneyChange('odontologico', e.target.value)} />
          </div>

          <div className="team-field">
            <label>Deslocamento</label>
            <input type="text" inputMode="numeric" value={form.deslocamento} onChange={(e) => handleMoneyChange('deslocamento', e.target.value)} />
          </div>

          <div className="team-field">
            <label>Seguro de Vida</label>
            <input type="text" inputMode="numeric" value={form.seguro_vida} onChange={(e) => handleMoneyChange('seguro_vida', e.target.value)} />
          </div>

          <div className="team-actions">
            <button type="submit" className="btn-primary">✅ Salvar</button>
            <button type="button" className="btn-secondary" onClick={resetForm}>✖ Cancelar</button>
          </div>
        </form>
      )}

      {activeView === 'cadastro' && (
        <>
          <div className="team-cadastro-kpis">
            <div className="team-cadastro-kpi">
              <span>Total de colaboradores</span>
              <strong>{resumoCadastro.totalEquipe}</strong>
            </div>
            <div className="team-cadastro-kpi">
              <span>Custo mensal total</span>
              <strong>{resumoCadastro.custoMensal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong>
            </div>
            <div className="team-cadastro-kpi">
              <span>Custo médio por colaborador</span>
              <strong>{resumoCadastro.mediaCusto.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong>
            </div>
            <div className="team-cadastro-kpi">
              <span>Obras alocadas</span>
              <strong>{resumoCadastro.obrasAlocadas}</strong>
            </div>
          </div>

          <div className="products-controls">
            <div className="search-box">
              <input
                type="text"
                placeholder="🔍 Buscar por matrícula, nome ou cargo..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <span className="result-count">{colaboradores.length} colaborador(es)</span>
          </div>

          <div className="products-table-container">
            {colaboradores.length === 0 ? (
              <div className="empty-state"><p>Nenhum colaborador cadastrado</p></div>
            ) : (
              <table className="products-table">
                <thead>
                  <tr>
                    <th>Obra</th>
                    <th>Matrícula</th>
                    <th>Nome</th>
                    <th>Cargo</th>
                    <th>Admissão</th>
                    <th>Tipo MO</th>
                    <th>Salário</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {colaboradores.map((item) => (
                    <tr key={item.id}>
                      <td>{getObraLabel(item.obra_id)}</td>
                      <td>{item.matricula || '-'}</td>
                      <td>{item.nome || '-'}</td>
                      <td>{item.cargo || '-'}</td>
                      <td>{item.admissao || '-'}</td>
                      <td>{item.tipo_mo || '-'}</td>
                      <td>{parseNumberBR(item.salario).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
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
        </>
      )}

      {activeView === 'efetivo' && (
        <>
          <div className="team-effective-controls admin-card">
            <h3 className="team-effective-dashboard-title">Dashboard do Efetivo</h3>
            <div className="team-effective-filters">
              <label>
                Data de referência
                <input
                  type="date"
                  value={efetivoDate}
                  onChange={(e) => setEfetivoDate(e.target.value)}
                />
              </label>

              <label>
                Buscar colaborador
                <input
                  type="text"
                  placeholder="Matrícula, nome ou cargo"
                  value={efetivoSearch}
                  onChange={(e) => setEfetivoSearch(e.target.value)}
                />
              </label>

              <label>
                Confirmados no dia
                <select
                  value={showConfirmedEfetivo ? 'mostrar' : 'ocultar'}
                  onChange={(e) => setShowConfirmedEfetivo(e.target.value === 'mostrar')}
                >
                  <option value="ocultar">Ocultar já confirmados</option>
                  <option value="mostrar">Mostrar todos</option>
                </select>
              </label>
            </div>

            <div className="team-effective-actions">
              <button type="button" className="btn-secondary" onClick={handleExportEfetivoCsv}>
                ⬇️ Exportar CSV
              </button>
            </div>

            <div className="team-effective-summary">
              <div className="team-effective-card">
                <span>Total equipe</span>
                <strong>{resumoEfetivo.totalEquipe}</strong>
              </div>
              <div className="team-effective-card">
                <span>Lançados no dia</span>
                <strong>{resumoEfetivo.lancados}</strong>
              </div>
              <div className="team-effective-card">
                <span>Confirmados</span>
                <strong>{resumoEfetivo.lancados}</strong>
              </div>
              <div className="team-effective-card">
                <span>Pendentes</span>
                <strong>{Math.max(resumoEfetivo.totalEquipe - resumoEfetivo.lancados, 0)}</strong>
              </div>
              <div className="team-effective-card">
                <span>Presentes</span>
                <strong>{resumoEfetivo.presentes}</strong>
              </div>
              <div className="team-effective-card">
                <span>Faltas/Atestados</span>
                <strong>{resumoEfetivo.faltas + resumoEfetivo.atestados}</strong>
              </div>
              <div className="team-effective-card">
                <span>Taxa de presença</span>
                <strong>{dashboardEfetivo.taxaPresenca.toFixed(1)}%</strong>
              </div>
              <div className="team-effective-card">
                <span>Taxa de lançamento</span>
                <strong>{dashboardEfetivo.taxaLancamento.toFixed(1)}%</strong>
              </div>
              <div className="team-effective-card">
                <span>Absenteísmo</span>
                <strong>{dashboardEfetivo.taxaAbsenteismo.toFixed(1)}%</strong>
              </div>
              <div className="team-effective-card">
                <span>Sem lançamento</span>
                <strong>{dashboardEfetivo.semLancamento.length}</strong>
              </div>
            </div>

            <div className="team-effective-panels">
              <div className="team-effective-panel">
                <h4>Tendência (7 dias)</h4>
                <div className="team-chart-wrap">
                  <ResponsiveContainer width="100%" height={220}>
                    <LineChart data={dashboardEfetivo.serie7Dias} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                      <XAxis dataKey="data" />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="presentes" name="Presentes" stroke="var(--primary-color)" strokeWidth={2} dot={{ r: 3 }} />
                      <Line type="monotone" dataKey="faltas" name="Faltas" stroke="var(--accent-color)" strokeWidth={2} dot={{ r: 3 }} />
                      <Line type="monotone" dataKey="atestados" name="Atestados" stroke="var(--secondary-color)" strokeWidth={2} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="team-effective-panel">
                <h4>Status do dia</h4>
                {efetivoStatusChartData.every((item) => item.valor === 0) ? (
                  <p className="team-effective-empty">Sem faltas registradas até o momento.</p>
                ) : (
                  <div className="team-chart-wrap">
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={efetivoStatusChartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                        <XAxis dataKey="nome" />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Bar
                          dataKey="valor"
                          name="Quantidade"
                          radius={[6, 6, 0, 0]}
                          cursor="pointer"
                          onClick={(event) => {
                            const statusKey = String(event?.statusKey || '');
                            if (!statusKey) return;
                            setEfetivoChartStatusFilter((prev) => (prev === statusKey ? '' : statusKey));
                          }}
                        >
                          {efetivoStatusChartData.map((entry, index) => (
                            <Cell
                              key={`status-${entry.nome}`}
                              fill={efetivoChartStatusFilter && efetivoChartStatusFilter !== entry.statusKey
                                ? 'rgba(148, 163, 184, 0.45)'
                                : chartPalette[index % chartPalette.length]}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="team-effective-panel">
                <h4>Faltas recorrentes</h4>
                {efetivoFaltasChartData.length === 0 ? (
                  <p className="team-effective-empty">Sem faltas registradas até o momento.</p>
                ) : (
                  <div className="team-chart-wrap">
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={efetivoFaltasChartData} layout="vertical" margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                        <XAxis type="number" allowDecimals={false} />
                        <YAxis type="category" dataKey="nome" width={110} />
                        <Tooltip />
                        <Bar dataKey="faltas" name="Faltas" fill="var(--accent-color)" radius={[0, 6, 6, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>

            <div className="team-effective-panel team-effective-panel-full">
              <h4>Sugestões operacionais</h4>
              <ul className="team-effective-list team-effective-list-notes">
                {dashboardEfetivo.sugestoes.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            {efetivoChartStatusFilter && (
              <div className="team-chart-filter-banner">
                <span>
                  Filtro ativo (gráfico): <strong>{efetivoChartStatusFilter}</strong>
                </span>
                <button type="button" className="btn-secondary" onClick={() => setEfetivoChartStatusFilter('')}>
                  Limpar
                </button>
              </div>
            )}
          </div>

          <div className="products-table-container team-effective-table-wrap">
            {efetivoTableRows.length === 0 ? (
              <div className="empty-state"><p>Nenhum colaborador encontrado para o filtro.</p></div>
            ) : (
              <table className="products-table team-effective-table">
                <thead>
                  <tr>
                    <th>Matrícula</th>
                    <th>Nome</th>
                    <th>Cargo</th>
                    <th>Status</th>
                    <th>Observação</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {efetivoTableRows.map(({ colaborador, draftKey, draft }) => {

                    return (
                      <tr key={draftKey}>
                        <td>{colaborador.matricula || '-'}</td>
                        <td>{colaborador.nome || '-'}</td>
                        <td>{colaborador.cargo || '-'}</td>
                        <td>
                          <select
                            value={draft.status}
                            onChange={(e) => handleEfetivoFieldChange(draftKey, 'status', e.target.value)}
                          >
                            <option value="presente">Presente</option>
                            <option value="falta">Falta</option>
                            <option value="atestado">Atestado</option>
                            <option value="ferias">Férias</option>
                            <option value="folga">Folga</option>
                          </select>
                        </td>
                        <td>
                          <input
                            type="text"
                            placeholder="Observações do dia"
                            value={draft.observacao}
                            onChange={(e) => handleEfetivoFieldChange(draftKey, 'observacao', e.target.value)}
                          />
                        </td>
                        <td className="actions">
                          <button type="button" className="btn-small btn-edit" onClick={() => handleSalvarEfetivo(colaborador, draftKey)}>
                            💾
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {activeView === 'cadastro' && showCostsSheet && (
        <div className="team-costs-modal-overlay" role="dialog" aria-modal="true">
          <div className="team-costs-modal">
            <div className="team-costs-header">
              <div>
                <h2>Planilha de Custos por Colaborador</h2>
                <p>Baseado nos dados cadastrados da equipe</p>
              </div>
              <div className="team-costs-header-actions">
                <button type="button" className="btn-secondary" onClick={handleExportCustosCsv}>⬇️ Exportar CSV</button>
                <button type="button" className="btn-secondary" onClick={() => setShowCostsSheet(false)}>Fechar</button>
              </div>
            </div>

            <div className="team-costs-body">

            <div className="team-costs-dashboard">
              <div className="team-costs-kpis">
                <div className="team-costs-kpi-card">
                  <span>Custo mensal total</span>
                  <strong>{dashboardCustos.totalMensal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong>
                </div>
                <div className="team-costs-kpi-card">
                  <span>Encargos no custo</span>
                  <strong>{dashboardCustos.encargosPct.toFixed(1)}%</strong>
                </div>
                <div className="team-costs-kpi-card">
                  <span>Benefícios no custo</span>
                  <strong>{dashboardCustos.beneficiosPct.toFixed(1)}%</strong>
                </div>
                <div className="team-costs-kpi-card">
                  <span>Custo por colaborador</span>
                  <strong>{(dashboardCustos.totalMensal / Math.max(custosColaboradores.length, 1)).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong>
                </div>
              </div>

              <div className="team-costs-panels">
                <div className="team-costs-panel">
                  <h4>Composição por tipo de MO</h4>
                  <div className="team-chart-wrap">
                    <ResponsiveContainer width="100%" height={220}>
                      <PieChart>
                        <Pie
                          data={custosTipoMoChartData}
                          dataKey="valor"
                          nameKey="nome"
                          cx="50%"
                          cy="50%"
                          outerRadius={72}
                          label
                          onClick={(entry) => {
                            const tipoMoKey = String(entry?.tipoMoKey || '');
                            if (!tipoMoKey) return;
                            setCustosChartTipoMoFilter((prev) => (prev === tipoMoKey ? '' : tipoMoKey));
                          }}
                          cursor="pointer"
                        >
                          {custosTipoMoChartData.map((entry, index) => (
                            <Cell
                              key={`tipo-${entry.nome}`}
                              fill={custosChartTipoMoFilter && custosChartTipoMoFilter !== entry.tipoMoKey
                                ? 'rgba(148, 163, 184, 0.45)'
                                : chartPalette[index % chartPalette.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip formatter={(value) => formatCurrencyBR(value)} />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="team-costs-panel">
                  <h4>Top 5 maiores custos</h4>
                  {custosTopChartData.length === 0 ? (
                    <p className="team-effective-empty">Sem dados de custo cadastrados.</p>
                  ) : (
                    <div className="team-chart-wrap">
                      <ResponsiveContainer width="100%" height={220}>
                        <BarChart data={custosTopChartData} layout="vertical" margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                          <XAxis type="number" />
                          <YAxis type="category" dataKey="nome" width={110} />
                          <Tooltip formatter={(value) => formatCurrencyBR(value)} />
                          <Bar dataKey="custo" name="Custo" fill="var(--primary-color)" radius={[0, 6, 6, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                <div className="team-costs-panel">
                  <h4>Insights para gestão de obra</h4>
                  <ul className="team-effective-list team-effective-list-notes">
                    {dashboardCustos.sugestoes.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {custosChartTipoMoFilter && (
                <div className="team-chart-filter-banner">
                  <span>
                    Filtro ativo (gráfico): <strong>{custosChartTipoMoFilter}</strong>
                  </span>
                  <button type="button" className="btn-secondary" onClick={() => setCustosChartTipoMoFilter('')}>
                    Limpar
                  </button>
                </div>
              )}

              <div className="team-costs-comparison">
                <h4>Custo de equipe x orçamento da obra</h4>
                {custosComparativoChartData.length > 0 && (
                  <div className="team-chart-wrap team-chart-comparison">
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={custosComparativoChartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                        <XAxis dataKey="obra" />
                        <YAxis unit="%" />
                        <Tooltip formatter={(value) => `${Number(value || 0).toFixed(1)}%`} />
                        <Bar dataKey="percentual" name="Consumo" fill="var(--secondary-color)" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
                {dashboardCustos.comparativoObra.length === 0 ? (
                  <p className="team-effective-empty">Sem dados suficientes para comparação.</p>
                ) : (
                  <table className="team-costs-comparison-table">
                    <thead>
                      <tr>
                        <th>Obra</th>
                        <th>Custo Equipe</th>
                        <th>Orçamento</th>
                        <th>% Consumo</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboardCustos.comparativoObra.map((item) => (
                        <tr key={`${item.obraLabel}-compare`}>
                          <td>{item.obraLabel}</td>
                          <td>{item.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                          <td>{item.orcamento.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                          <td>{item.percentual.toFixed(1)}%</td>
                          <td>
                            <span className={`team-cost-status ${item.status}`}>
                              {item.statusLabel}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            <div className="team-costs-by-obra">
              {custoPorObraView.length === 0 ? (
                <p className="team-effective-empty">Sem custos alocados por obra.</p>
              ) : (
                custoPorObraView.map((item) => (
                  <div key={item.obraLabel} className="team-costs-by-obra-card">
                    <span>{item.obraLabel}</span>
                    <strong>{item.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong>
                    <small>{item.colaboradores} colaborador(es)</small>
                  </div>
                ))
              )}
            </div>

            <div className="team-costs-table-wrap">
              <table className="team-costs-table">
                <thead>
                  <tr>
                    <th>Obra</th>
                    <th>Matrícula</th>
                    <th>Nome</th>
                    <th>Cargo</th>
                    <th>Tipo MO</th>
                    <th>Salário</th>
                    <th>13º Sal</th>
                    <th>Férias</th>
                    <th>1/3 Férias</th>
                    <th>INSS</th>
                    <th>FGTS</th>
                    <th>Vale Alimentação</th>
                    <th>Refeição</th>
                    <th>Odontológico</th>
                    <th>Deslocamento</th>
                    <th>Seguro de Vida</th>
                    <th>Encargos</th>
                    <th>Benefícios</th>
                    <th>Custo Total</th>
                  </tr>
                </thead>
                <tbody>
                  {custosColaboradoresView.length === 0 ? (
                    <tr>
                      <td colSpan="19" className="empty-row">Nenhum colaborador para cálculo.</td>
                    </tr>
                  ) : (
                    custosColaboradoresView.map((item) => (
                      <tr key={item.id}>
                        <td>{item.obraLabel}</td>
                        <td>{item.matricula || '-'}</td>
                        <td>{item.nome || '-'}</td>
                        <td>{item.cargo || '-'}</td>
                        <td>{item.tipo_mo || '-'}</td>
                        <td>{item.salario.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                        <td>{item.decimoTerceiro.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                        <td>{item.ferias.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                        <td>{item.umTercoFerias.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                        <td>{item.inss.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                        <td>{item.fgts.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                        <td>{item.valeAlimentacao.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                        <td>{item.refeicao.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                        <td>{item.odontologico.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                        <td>{item.deslocamento.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                        <td>{item.seguroVida.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                        <td>{item.encargos.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                        <td>{item.beneficios.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                        <td>{item.custoTotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot>
                  <tr>
                    <th colSpan="5">Totais</th>
                    <th>{resumoCustosView.salario.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</th>
                    <th>{resumoCustosView.decimoTerceiro.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</th>
                    <th>{resumoCustosView.ferias.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</th>
                    <th>{resumoCustosView.umTercoFerias.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</th>
                    <th>{resumoCustosView.inss.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</th>
                    <th>{resumoCustosView.fgts.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</th>
                    <th>{resumoCustosView.valeAlimentacao.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</th>
                    <th>{resumoCustosView.refeicao.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</th>
                    <th>{resumoCustosView.odontologico.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</th>
                    <th>{resumoCustosView.deslocamento.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</th>
                    <th>{resumoCustosView.seguroVida.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</th>
                    <th>{resumoCustosView.encargos.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</th>
                    <th>{resumoCustosView.beneficios.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</th>
                    <th>{resumoCustosView.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</th>
                  </tr>
                </tfoot>
              </table>
            </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
