import React, { createContext, useContext, useState, useEffect, useRef, useMemo } from 'react';
import { useAuthContext } from './AuthContext';
import { fetchServerState, isSyncApiEnabled, pushServerState } from '../utils/syncService';

export const DataContext = createContext();

const DATA_STORAGE_KEY = 'estoque_data';
const DATA_STORAGE_VERSION = '2026-03-09-v3';
const MAX_TOTAL_ITEMS = 20000;

const ORCAMENTO_STATUS_VALIDOS = ['requisitado', 'aguardando_entrega', 'entregue'];

const normalizeText = (value) => String(value || '').trim().toLowerCase();

const buildColaboradorUid = ({ id, matricula, nome }) => {
  const numericId = Number(id);
  const matriculaNorm = normalizeText(matricula);
  const nomeNorm = normalizeText(nome);
  if (Number.isFinite(numericId) && numericId > 0) {
    return `id:${numericId}|m:${matriculaNorm}|n:${nomeNorm}`;
  }
  return `noid|m:${matriculaNorm}|n:${nomeNorm}`;
};

const resolveEquipeForRegistro = (registro, equipeList) => {
  const registroNome = normalizeText(registro?.colaborador_nome);
  const registroMatricula = normalizeText(registro?.colaborador_matricula);
  const registroId = Number(registro?.colaborador_id);

  if (registroNome || registroMatricula) {
    const byNomeMatricula = equipeList.find((item) => (
      normalizeText(item?.nome) === registroNome
      && normalizeText(item?.matricula) === registroMatricula
    ));
    if (byNomeMatricula) return byNomeMatricula;

    const byNome = equipeList.find((item) => normalizeText(item?.nome) === registroNome);
    if (byNome) return byNome;
  }

  const byId = equipeList.filter((item) => Number(item?.id) === registroId);
  if (byId.length === 1) return byId[0];

  return null;
};

const migrateEfetivoRegistros = (efetivoList = [], equipeList = []) => {
  return efetivoList.map((registro) => {
    const matched = resolveEquipeForRegistro(registro, equipeList);

    const colaboradorId = Number(matched?.id ?? registro?.colaborador_id ?? 0) || 0;
    const colaboradorNome = String(matched?.nome ?? registro?.colaborador_nome ?? '').trim();
    const colaboradorMatricula = String(matched?.matricula ?? registro?.colaborador_matricula ?? '').trim();

    const currentUid = normalizeText(registro?.colaborador_uid);
    const colaboradorUid = currentUid || buildColaboradorUid({
      id: colaboradorId,
      matricula: colaboradorMatricula,
      nome: colaboradorNome,
    });

    return {
      ...registro,
      colaborador_id: colaboradorId || registro?.colaborador_id,
      colaborador_nome: colaboradorNome || String(registro?.colaborador_nome || '').trim(),
      colaborador_matricula: colaboradorMatricula,
      colaborador_uid: colaboradorUid,
    };
  });
};

const normalizeOrcamentoStatus = (status) => {
  const value = String(status || '').trim().toLowerCase();
  if (ORCAMENTO_STATUS_VALIDOS.includes(value)) return value;
  if (value === 'aguardando entrega') return 'aguardando_entrega';
  if (value === 'previsto') return 'requisitado';
  if (value === 'aprovado') return 'aguardando_entrega';
  if (value === 'comprado') return 'entregue';
  return 'requisitado';
};

const normalizeDateInput = (value) => {
  const text = String(value || '').trim();
  if (!text) return '';
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
};

const computeNextMaintenanceDate = (lastDate, intervalDays) => {
  const normalizedLastDate = normalizeDateInput(lastDate);
  const days = Number(intervalDays) || 0;
  if (!normalizedLastDate || days <= 0) return '';
  const baseDate = new Date(`${normalizedLastDate}T00:00:00`);
  baseDate.setDate(baseDate.getDate() + days);
  return baseDate.toISOString().slice(0, 10);
};

const normalizeEquipamentoRecord = (item = {}) => {
  const status = String(item.status || '').trim();
  const statusValidos = ['Disponível', 'Em uso', 'Em manutenção', 'Baixado'];
  const statusNormalizado = statusValidos.includes(status) ? status : 'Disponível';

  const quantidadeTotal = statusNormalizado === 'Baixado' ? 0 : 1;
  const quantidadeDisponivel = statusNormalizado === 'Disponível' ? 1 : 0;

  return {
    ...item,
    descricao_ferramenta: String(item.descricao_ferramenta ?? item.descricao ?? '').trim(),
    categoria: String(item.categoria || '').trim() || 'Equipamento',
    marca: String(item.marca || '').trim(),
    modelo: String(item.modelo || '').trim(),
    numero_serie: String(item.numero_serie || '').trim(),
    patrimonio: String(item.patrimonio || '').trim(),
    data_aquisicao: normalizeDateInput(item.data_aquisicao),
    valor_aquisicao: Number(item.valor_aquisicao ?? item.preco ?? 0) || 0,
    vida_util_estimada: String(item.vida_util_estimada || '').trim(),
    local_armazenamento: String(item.local_armazenamento || '').trim() || 'obra',
    quantidade_total: quantidadeTotal,
    quantidade_disponivel: quantidadeDisponivel,
    quantidade: quantidadeDisponivel,
    status: statusNormalizado,
    unidade: String(item.unidade || '').trim() || 'un',
    preco: Number(item.preco ?? item.valor_aquisicao ?? 0) || 0,
  };
};

// Dados padrão iniciais
const INITIAL_DATA = {
  __version: DATA_STORAGE_VERSION,
  produtos: [],
  equipamentos: [],
  movimentacoes: [],
  movimentacoes_equipamentos: [],
  manutencoes_equipamentos: [],
  orcamentos: [],
  contratos: [],
  equipe: [],
  efetivo_registros: [],
  recursos: [],
  terceiros: [],
  medicoes: [],
  cronograma: [],
  obras: [
    { id: 1, nome: 'Construção Prédio A', codigo: 'OBRA-001', status: 'ativa', data_inicio: '2026-01-15', responsavel: 'João Silva' },
    { id: 2, nome: 'Reforma Prédio B', codigo: 'OBRA-002', status: 'ativa', data_inicio: '2026-02-01', responsavel: 'Maria Santos' },
  ],
  selected_obra_id: 1,
};

const normalizeDataShape = (parsed) => {
  const obras = parsed.obras ?? INITIAL_DATA.obras;
  const selectedObraId = parsed.selected_obra_id ?? obras[0]?.id ?? INITIAL_DATA.selected_obra_id;

  const ensureScope = (item) => {
    const scope = item.scope || (item.obra_id === null || item.obra_id === undefined ? 'global' : 'obra');
    return {
      ...item,
      scope,
      obra_id: scope === 'global' ? null : (item.obra_id ?? selectedObraId),
      managed_by_admin: item.managed_by_admin === true,
    };
  };

  const ensureObra = (item) => ({
    ...item,
    obra_id: item.obra_id ?? selectedObraId,
  });

  const equipe = (parsed.equipe ?? INITIAL_DATA.equipe).map(ensureObra);
  const efetivoRegistrosBase = (parsed.efetivo_registros ?? INITIAL_DATA.efetivo_registros).map(ensureObra);
  const efetivoRegistros = migrateEfetivoRegistros(efetivoRegistrosBase, equipe);

  const equipamentosNormalizados = (parsed.equipamentos ?? INITIAL_DATA.equipamentos)
    .map(ensureScope)
    .map(normalizeEquipamentoRecord);

  const idsExistentes = equipamentosNormalizados
    .map((item) => Number(item.id) || 0)
    .filter((id) => id > 0);
  let nextEquipId = idsExistentes.length ? Math.max(...idsExistentes) : 0;
  const seenEquipIds = new Set();

  const equipamentosComIdUnico = equipamentosNormalizados.map((item) => {
    const currentId = Number(item.id) || 0;
    if (currentId > 0 && !seenEquipIds.has(currentId)) {
      seenEquipIds.add(currentId);
      return { ...item, id: currentId };
    }

    nextEquipId += 1;
    seenEquipIds.add(nextEquipId);
    return { ...item, id: nextEquipId };
  });

  return {
    ...INITIAL_DATA,
    ...parsed,
    __version: DATA_STORAGE_VERSION,
    produtos: (parsed.produtos ?? INITIAL_DATA.produtos).map(ensureScope),
    equipamentos: equipamentosComIdUnico,
    movimentacoes: (parsed.movimentacoes ?? INITIAL_DATA.movimentacoes).map(ensureObra),
    movimentacoes_equipamentos: (parsed.movimentacoes_equipamentos ?? INITIAL_DATA.movimentacoes_equipamentos).map(ensureObra),
    manutencoes_equipamentos: (parsed.manutencoes_equipamentos ?? INITIAL_DATA.manutencoes_equipamentos).map(ensureObra),
    orcamentos: (parsed.orcamentos ?? INITIAL_DATA.orcamentos).map(ensureObra).map(item => ({
      ...item,
      status: normalizeOrcamentoStatus(item.status),
      quantidade_consumida: Number(item.quantidade_consumida) || 0,
      estoque_integrado: item.estoque_integrado === true,
    })),
    contratos: (parsed.contratos ?? INITIAL_DATA.contratos).map(ensureObra),
    equipe,
    efetivo_registros: efetivoRegistros,
    recursos: (parsed.recursos ?? INITIAL_DATA.recursos).map(ensureObra),
    terceiros: (parsed.terceiros ?? INITIAL_DATA.terceiros).map(ensureObra),
    medicoes: (parsed.medicoes ?? INITIAL_DATA.medicoes).map(ensureObra),
    cronograma: (parsed.cronograma ?? INITIAL_DATA.cronograma).map(ensureObra),
    obras,
    selected_obra_id: selectedObraId,
  };
};

function DataContextProvider({ children }) {
  const { currentUser } = useAuthContext();

  const [data, setData] = useState(() => {
    // Tenta carregar do localStorage com tratamento robusto de erros
    try {
      const stored = localStorage.getItem(DATA_STORAGE_KEY);
      if (!stored) {
        console.log('📦 Iniciando com dados padrão (localStorage vazio)');
        return INITIAL_DATA;
      }

      let parsed;
      try {
        parsed = JSON.parse(stored);
      } catch (parseError) {
        console.error('❌ Erro ao fazer parse dos dados do localStorage:', parseError);
        console.warn('🔧 Limpando dados corrompidos...');
        localStorage.removeItem(DATA_STORAGE_KEY);
        return INITIAL_DATA;
      }

      if (parsed.__version !== DATA_STORAGE_VERSION) {
        console.log(`📦 Versão dos dados desatualizada (${parsed.__version} -> ${DATA_STORAGE_VERSION}), usando dados padrão`);
        return INITIAL_DATA;
      }
      
      console.log('✅ Dados carregados do localStorage com sucesso');
      return normalizeDataShape(parsed);
    } catch (error) {
      console.error('❌ Erro crítico ao carregar dados do localStorage:', error);
      console.warn('🔧 Inicializando com dados padrão...');
      try {
        localStorage.removeItem(DATA_STORAGE_KEY);
      } catch (cleanupError) {
        console.error('❌ Erro ao limpar localStorage:', cleanupError);
      }
      return INITIAL_DATA;
    }
  });

  const isFirstPersistenceRef = useRef(true);
  const isApplyingRemoteRef = useRef(false);
  const serverVersionRef = useRef(0);
  const deviceIdRef = useRef(`desktop-${Math.random().toString(36).slice(2, 10)}`);
  const [syncState, setSyncState] = useState(() => ({
    online: typeof navigator === 'undefined' ? true : navigator.onLine,
    pendingChanges: 0,
    lastSyncAt: null,
    status: (typeof navigator === 'undefined' || navigator.onLine) ? 'online-local' : 'offline',
  }));

  const obraAtivaId = data.selected_obra_id ?? data.obras[0]?.id ?? null;
  const isAdmin = currentUser?.role === 'admin';

  const getActionUser = () => ({
    id: Number(currentUser?.id) || null,
    nome: String(currentUser?.nome || '').trim() || 'Usuário',
    username: String(currentUser?.username || '').trim() || 'desconhecido',
    role: String(currentUser?.role || '').trim() || 'user',
  });

  // Memoização dos filtros para melhor performance
  const produtosObra = useMemo(
    () => isAdmin ? data.produtos : data.produtos.filter(p => Number(p.obra_id) === Number(obraAtivaId)),
    [isAdmin, data.produtos, obraAtivaId]
  );

  const equipamentosObra = useMemo(
    () => isAdmin ? data.equipamentos : data.equipamentos.filter(e => Number(e.obra_id) === Number(obraAtivaId)),
    [isAdmin, data.equipamentos, obraAtivaId]
  );

  const movimentacoesObra = useMemo(
    () => data.movimentacoes.filter(m => m.obra_id === obraAtivaId),
    [data.movimentacoes, obraAtivaId]
  );

  const movimentacoesEquipamentosObra = useMemo(
    () => data.movimentacoes_equipamentos.filter(m => m.obra_id === obraAtivaId),
    [data.movimentacoes_equipamentos, obraAtivaId]
  );

  const manutencoesEquipamentosObra = useMemo(
    () => data.manutencoes_equipamentos.filter(m => m.obra_id === obraAtivaId),
    [data.manutencoes_equipamentos, obraAtivaId]
  );

  const orcamentosObra = useMemo(
    () => data.orcamentos.filter(o => o.obra_id === obraAtivaId),
    [data.orcamentos, obraAtivaId]
  );

  const contratosObra = useMemo(
    () => isAdmin ? data.contratos : data.contratos.filter(item => item.obra_id === obraAtivaId),
    [isAdmin, data.contratos, obraAtivaId]
  );

  const equipeObra = useMemo(
    () => isAdmin ? data.equipe : data.equipe.filter(item => item.obra_id === obraAtivaId),
    [isAdmin, data.equipe, obraAtivaId]
  );

  const efetivoRegistrosObra = useMemo(
    () => isAdmin ? data.efetivo_registros : data.efetivo_registros.filter(item => item.obra_id === obraAtivaId),
    [isAdmin, data.efetivo_registros, obraAtivaId]
  );

  const recursosObra = useMemo(
    () => isAdmin ? data.recursos : data.recursos.filter(item => item.obra_id === obraAtivaId),
    [isAdmin, data.recursos, obraAtivaId]
  );

  const terceirosObra = useMemo(
    () => isAdmin ? data.terceiros : data.terceiros.filter(item => item.obra_id === obraAtivaId),
    [isAdmin, data.terceiros, obraAtivaId]
  );

  const medicoesObra = useMemo(
    () => isAdmin ? data.medicoes : data.medicoes.filter(item => item.obra_id === obraAtivaId),
    [isAdmin, data.medicoes, obraAtivaId]
  );

  const cronogramaObra = useMemo(
    () => isAdmin ? data.cronograma : data.cronograma.filter(item => item.obra_id === obraAtivaId),
    [isAdmin, data.cronograma, obraAtivaId]
  );

  // Salva no localStorage sempre que data mudar (com debounce)
  useEffect(() => {
    const saveTimer = setTimeout(() => {
      try {
        const dataToSave = {
          ...data,
          __version: DATA_STORAGE_VERSION,
        };
        
        const jsonString = JSON.stringify(dataToSave);
        
        // Verifica se o tamanho não é muito grande (> 5MB pode causar problemas)
        const sizeInMB = new Blob([jsonString]).size / (1024 * 1024);
        if (sizeInMB > 5) {
          console.warn(`⚠️ Dados muito grandes (${sizeInMB.toFixed(2)}MB). Considere reduzir a quantidade de dados.`);
        }
        
        localStorage.setItem(DATA_STORAGE_KEY, jsonString);
        console.log(`💾 Dados salvos com sucesso (${sizeInMB.toFixed(2)}MB)`);
      } catch (error) {
        console.error('❌ Erro ao salvar dados no localStorage:', error);
        
        // Se for erro de quota excedida
        if (error.name === 'QuotaExceededError') {
          console.error('💥 Espaço do localStorage excedido!');
          alert('⚠️ ATENÇÃO: O espaço de armazenamento está cheio!\n\n' +
                'Você precisa reduzir a quantidade de dados ou limpar dados antigos.\n\n' +
                'Recomendamos exportar seus dados e limpar o histórico de movimentações antigas.');
        }
      }
    }, 500); // Debounce de 500ms para melhor performance

    return () => clearTimeout(saveTimer);
  }, [data]);

  // Sincronização com servidor
  useEffect(() => {
    if (isFirstPersistenceRef.current) {
      isFirstPersistenceRef.current = false;
      return;
    }

    if (isApplyingRemoteRef.current) {
      isApplyingRemoteRef.current = false;
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.onLine) {
      setSyncState(prev => ({
        ...prev,
        online: false,
        pendingChanges: prev.pendingChanges + 1,
        status: 'offline-pendente',
      }));
      return;
    }

    if (!isSyncApiEnabled()) {
      setSyncState(prev => ({
        ...prev,
        online: true,
        status: 'online-local',
      }));
      return;
    }

    setSyncState(prev => ({
      ...prev,
      online: true,
      status: 'sincronizando',
    }));

    (async () => {
      try {
        const result = await pushServerState({
          baseVersion: serverVersionRef.current || 1,
          payload: data,
          deviceId: deviceIdRef.current,
        });

        serverVersionRef.current = Number(result.version || serverVersionRef.current || 1);
        setSyncState(prev => ({
          ...prev,
          online: true,
          pendingChanges: 0,
          lastSyncAt: result.updatedAt || new Date().toISOString(),
          status: 'sincronizado',
        }));
      } catch (error) {
        if (error?.status === 409 && error?.payload?.payload) {
          isApplyingRemoteRef.current = true;
          serverVersionRef.current = Number(error.payload.version || 1);
          setData(prev => ({
            ...normalizeDataShape({
              ...prev,
              ...error.payload.payload,
              __version: DATA_STORAGE_VERSION,
            }),
          }));

          setSyncState(prev => ({
            ...prev,
            online: true,
            pendingChanges: 0,
            lastSyncAt: error.payload.updatedAt || prev.lastSyncAt,
            status: 'conflito-resolvido',
          }));
          return;
        }

        setSyncState(prev => ({
          ...prev,
          online: true,
          pendingChanges: prev.pendingChanges + 1,
          status: 'erro-sync',
        }));
      }
    })();
  }, [data]);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    if (!isSyncApiEnabled()) return;

    (async () => {
      try {
        setSyncState(prev => ({ ...prev, status: 'sincronizando' }));
        const serverState = await fetchServerState();
        const payload = serverState?.payload;
        if (payload && typeof payload === 'object' && Object.keys(payload).length > 0) {
          isApplyingRemoteRef.current = true;
          setData(prev => ({
            ...normalizeDataShape({
              ...prev,
              ...payload,
              __version: DATA_STORAGE_VERSION,
            }),
          }));
        }

        serverVersionRef.current = Number(serverState?.version || 1);
        setSyncState(prev => ({
          ...prev,
          online: true,
          pendingChanges: 0,
          lastSyncAt: serverState?.updatedAt || new Date().toISOString(),
          status: 'sincronizado',
        }));
      } catch {
        setSyncState(prev => ({
          ...prev,
          online: true,
          status: 'online-local',
        }));
      }
    })();
  }, []);

  useEffect(() => {
    const onOnline = () => {
      setSyncState(prev => ({
        ...prev,
        online: true,
        pendingChanges: 0,
        lastSyncAt: new Date().toISOString(),
        status: 'sincronizado',
      }));
    };

    const onOffline = () => {
      setSyncState(prev => ({
        ...prev,
        online: false,
        status: 'offline',
      }));
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const forceSyncNow = () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    if (!isSyncApiEnabled()) {
      setSyncState(prev => ({
        ...prev,
        online: true,
        status: 'online-local',
      }));
      return;
    }

    setSyncState(prev => ({ ...prev, status: 'sincronizando' }));

    (async () => {
      try {
        const result = await pushServerState({
          baseVersion: serverVersionRef.current || 1,
          payload: data,
          deviceId: deviceIdRef.current,
        });
        serverVersionRef.current = Number(result.version || 1);
        setSyncState(prev => ({
          ...prev,
          online: true,
          pendingChanges: 0,
          lastSyncAt: result.updatedAt || new Date().toISOString(),
          status: 'sincronizado',
        }));
      } catch {
        setSyncState(prev => ({
          ...prev,
          online: true,
          status: 'erro-sync',
        }));
      }
    })();
  };

  const getTotalItensCadastrados = () => data.produtos.length + data.equipamentos.length;

  const normalizeProdutoPayload = (produto) => ({
    ...produto,
    quantidade: Number(produto.quantidade) || 0,
    minimo: Number(produto.minimo) || 0,
    unidade: produto.unidade ?? '',
    preco: produto.preco !== undefined ? (parseFloat(produto.preco) || 0) : 0,
    categoria: (produto.categoria ?? '').trim() || 'Geral',
  });

  // Produtos
  const addProduto = (produto) => {
    if (getTotalItensCadastrados() >= MAX_TOTAL_ITEMS) {
      throw new Error(`Limite de itens atingido (${MAX_TOTAL_ITEMS})`);
    }

    const normalizedProduto = normalizeProdutoPayload(produto);
    const forceGlobal = Boolean(produto?.forceGlobal);
    const scope = (isAdmin || forceGlobal) ? 'global' : 'obra';
    const novoCodigo = String(normalizedProduto?.codigo || '').trim().toLowerCase();
    
    // Validar código duplicado apenas no escopo alvo
    const codigoExistente = data.produtos.find((p) => {
      const codigoAtual = String(p?.codigo || '').trim().toLowerCase();
      if (!codigoAtual || !novoCodigo || codigoAtual !== novoCodigo) return false;

      if (scope === 'global') {
        return p.scope === 'global' || p.obra_id === null;
      }

      return Number(p.obra_id) === Number(obraAtivaId);
    });
    
    if (codigoExistente) {
      throw new Error(`Já existe um produto cadastrado com o código "${normalizedProduto.codigo}"`);
    }

    const newProduto = {
      ...normalizedProduto,
      id: Math.max(...data.produtos.map(p => p.id), 0) + 1,
      scope,
      managed_by_admin: isAdmin || forceGlobal,
      obra_id: scope === 'global' ? null : obraAtivaId,
      criado_por: getActionUser(),
      criado_em: new Date().toISOString(),
    };
    setData(prev => ({
      ...prev,
      produtos: [...prev.produtos, newProduto]
    }));
    return newProduto;
  };

  const addProdutosBulk = (produtos) => {
    if (!Array.isArray(produtos) || produtos.length === 0) {
      return [];
    }

    if ((getTotalItensCadastrados() + produtos.length) > MAX_TOTAL_ITEMS) {
      throw new Error(`Limite de itens atingido (${MAX_TOTAL_ITEMS})`);
    }

    const forceGlobal = Array.isArray(produtos) && produtos.some((item) => Boolean(item?.forceGlobal));
    const scope = (isAdmin || forceGlobal) ? 'global' : 'obra';
    const startId = Math.max(...data.produtos.map(p => p.id), 0) + 1;

    // Validar códigos duplicados antes de adicionar (apenas no escopo alvo)
    const codigosExistentes = data.produtos
      .filter((p) => {
        if (scope === 'global') return p.scope === 'global' || p.obra_id === null;
        return Number(p.obra_id) === Number(obraAtivaId);
      })
      .map((p) => String(p.codigo || '').trim().toLowerCase())
      .filter(Boolean);
    const duplicados = [];
    
    produtos.forEach((produto, index) => {
      const codigo = normalizeProdutoPayload(produto).codigo?.trim().toLowerCase();
      if (codigo && codigosExistentes.includes(codigo)) {
        duplicados.push(produto.codigo || `produto ${index + 1}`);
      }
    });
    
    if (duplicados.length > 0) {
      throw new Error(`Códigos duplicados encontrados: ${duplicados.join(', ')}`);
    }

    const novosProdutos = produtos.map((produto, index) => ({
      ...normalizeProdutoPayload(produto),
      id: startId + index,
      scope,
      managed_by_admin: isAdmin || forceGlobal,
      obra_id: scope === 'global' ? null : obraAtivaId,
    }));

    setData(prev => ({
      ...prev,
      produtos: [...prev.produtos, ...novosProdutos],
    }));

    return novosProdutos;
  };

  const updateProduto = (id, updates) => {
    const targetId = Number(id);
    const target = data.produtos.find(p => Number(p.id) === targetId);
    if (!target) return;

    const targetCodigoNorm = String(target?.codigo || '').trim().toLowerCase();
    const updatesCodigoNorm = String(updates?.codigo || '').trim().toLowerCase();
    const targetIsGlobal = target.scope === 'global' || target.obra_id === null;

    // Validar código duplicado se estiver sendo atualizado
    if (updatesCodigoNorm && updatesCodigoNorm !== targetCodigoNorm) {
      const codigoExistente = data.produtos.find(p => 
        Number(p.id) !== targetId && 
        p.codigo && 
        ((targetIsGlobal && (p.scope === 'global' || p.obra_id === null)) || (!targetIsGlobal && Number(p.obra_id) === Number(target.obra_id))) &&
        String(p.codigo || '').trim().toLowerCase() === updatesCodigoNorm
      );
      
      if (codigoExistente) {
        throw new Error(`Já existe um produto cadastrado com o código "${updates.codigo}"`);
      }
    }

    const normalized = updates.preco !== undefined
      ? { ...updates, preco: parseFloat(updates.preco) || 0 }
      : updates;

    setData(prev => ({
      ...prev,
      produtos: prev.produtos.map(p => {
        if (isAdmin && target.managed_by_admin && p.managed_by_admin && p.codigo === target.codigo) {
          return { ...p, ...normalized };
        }

        if (Number(p.id) === targetId) {
          return { ...p, ...normalized };
        }

        return p;
      })
    }));
  };

  const deleteProduto = (id) => {
    setData(prev => ({
      ...prev,
      produtos: prev.produtos.filter(p => p.id !== id)
    }));
  };

  const deleteProdutosBulk = (ids) => {
    const idSet = new Set((ids || []).map(Number));
    if (idSet.size === 0) return;

    setData(prev => ({
      ...prev,
      produtos: prev.produtos.filter(p => !idSet.has(Number(p.id))),
    }));
  };

  const getProduto = (id) => data.produtos.find(p => p.id === id);

  // Equipamentos
  const addEquipamento = (equipamento) => {
    const bypassImportRestrictions = Boolean(equipamento?.bypassImportRestrictions);
    const allowDuplicateCode = Boolean(equipamento?.allowDuplicateCode);

    if (!bypassImportRestrictions && getTotalItensCadastrados() >= MAX_TOTAL_ITEMS) {
      throw new Error(`Limite de itens atingido (${MAX_TOTAL_ITEMS})`);
    }

    const forceGlobal = Boolean(equipamento?.forceGlobal);
    const scope = (isAdmin || forceGlobal) ? 'global' : 'obra';
    const novoCodigo = String(equipamento?.codigo || '').trim().toLowerCase();

    // Validar código duplicado apenas no escopo alvo
    const codigoExistente = data.equipamentos.find((e) => {
      const codigoAtual = String(e?.codigo || '').trim().toLowerCase();
      if (!codigoAtual || !novoCodigo || codigoAtual !== novoCodigo) return false;

      if (scope === 'global') {
        return e.scope === 'global' || e.obra_id === null;
      }

      return Number(e.obra_id) === Number(obraAtivaId);
    });
    
    if (!allowDuplicateCode && codigoExistente) {
      throw new Error(`Já existe um equipamento cadastrado com o código "${equipamento.codigo}"`);
    }

    const normalizedInput = normalizeEquipamentoRecord(equipamento);
    let newEquip = null;
    setData(prev => {
      const nextId = Math.max(...prev.equipamentos.map(e => Number(e.id) || 0), 0) + 1;
      newEquip = {
        ...normalizedInput,
        id: nextId,
        scope,
        managed_by_admin: isAdmin || forceGlobal,
        obra_id: scope === 'global' ? null : obraAtivaId,
      };

      return {
        ...prev,
        equipamentos: [...prev.equipamentos, newEquip]
      };
    });
    return newEquip;
  };

  const addEquipamentosBulk = (equipamentos) => {
    if (!Array.isArray(equipamentos) || equipamentos.length === 0) {
      return [];
    }

    if ((getTotalItensCadastrados() + equipamentos.length) > MAX_TOTAL_ITEMS) {
      throw new Error(`Limite de itens atingido (${MAX_TOTAL_ITEMS})`);
    }

    const forceGlobal = Array.isArray(equipamentos) && equipamentos.some((item) => Boolean(item?.forceGlobal));
    const scope = (isAdmin || forceGlobal) ? 'global' : 'obra';
    const startId = Math.max(...data.equipamentos.map(e => e.id), 0) + 1;

    const codigosExistentes = data.equipamentos
      .filter((e) => {
        if (scope === 'global') return e.scope === 'global' || e.obra_id === null;
        return Number(e.obra_id) === Number(obraAtivaId);
      })
      .map((e) => String(e.codigo || '').trim().toLowerCase())
      .filter(Boolean);
    const duplicados = [];

    equipamentos.forEach((equipamento, index) => {
      const codigo = String(equipamento?.codigo || '').trim().toLowerCase();
      if (codigo && codigosExistentes.includes(codigo)) {
        duplicados.push(equipamento.codigo || `equipamento ${index + 1}`);
      }
    });

    if (duplicados.length > 0) {
      throw new Error(`Códigos duplicados encontrados: ${duplicados.join(', ')}`);
    }

    const novosEquipamentos = equipamentos.map((equipamento, index) => {
      const normalized = normalizeEquipamentoRecord(equipamento);
      return {
        ...normalized,
        id: startId + index,
        scope,
        managed_by_admin: isAdmin || forceGlobal,
        obra_id: scope === 'global' ? null : obraAtivaId,
      };
    });

    setData(prev => ({
      ...prev,
      equipamentos: [...prev.equipamentos, ...novosEquipamentos]
    }));

    return novosEquipamentos;
  };

  const updateEquipamento = (id, updates) => {
    const targetId = Number(id);
    const target = data.equipamentos.find(e => Number(e.id) === targetId);
    if (!target) return;

    const targetCodigoNorm = String(target?.codigo || '').trim().toLowerCase();
    const updatesCodigoNorm = String(updates?.codigo || '').trim().toLowerCase();

    // Validar código duplicado se estiver sendo atualizado
    const targetIsGlobal = target.scope === 'global' || target.obra_id === null;

    if (updatesCodigoNorm && updatesCodigoNorm !== targetCodigoNorm) {
      const codigoExistente = data.equipamentos.find(e => 
        Number(e.id) !== targetId && 
        e.codigo && 
        ((targetIsGlobal && (e.scope === 'global' || e.obra_id === null)) || (!targetIsGlobal && Number(e.obra_id) === Number(target.obra_id))) &&
        String(e.codigo || '').trim().toLowerCase() === updatesCodigoNorm
      );
      
      if (codigoExistente) {
        throw new Error(`Já existe um equipamento cadastrado com o código "${updates.codigo}"`);
      }
    }

    const mergedForNormalize = normalizeEquipamentoRecord({ ...target, ...updates });

    setData(prev => ({
      ...prev,
      equipamentos: prev.equipamentos.map(e => {
        if (Number(e.id) === targetId) {
          return { ...e, ...mergedForNormalize };
        }

        if (isAdmin && target.managed_by_admin && e.managed_by_admin && e.codigo === target.codigo) {
          return {
            ...e,
            nome: mergedForNormalize.nome,
            codigo: mergedForNormalize.codigo,
            categoria: mergedForNormalize.categoria,
            marca: mergedForNormalize.marca,
            modelo: mergedForNormalize.modelo,
            numero_serie: mergedForNormalize.numero_serie,
            patrimonio: mergedForNormalize.patrimonio,
            data_aquisicao: mergedForNormalize.data_aquisicao,
            valor_aquisicao: mergedForNormalize.valor_aquisicao,
            vida_util_estimada: mergedForNormalize.vida_util_estimada,
            status: mergedForNormalize.status,
            minimo: mergedForNormalize.minimo,
            preco: mergedForNormalize.preco,
            descricao_ferramenta: mergedForNormalize.descricao_ferramenta,
            unidade: mergedForNormalize.unidade,
            local_armazenamento: mergedForNormalize.local_armazenamento,
          };
        }

        return e;
      })
    }));
  };

  const deleteEquipamento = (id) => {
    setData(prev => ({
      ...prev,
      equipamentos: prev.equipamentos.filter(e => e.id !== id)
    }));
  };

  const deleteEquipamentosBulk = (ids) => {
    const idSet = new Set((ids || []).map(Number));
    if (idSet.size === 0) return;

    setData(prev => ({
      ...prev,
      equipamentos: prev.equipamentos.filter(e => !idSet.has(Number(e.id))),
    }));
  };

  const getEquipamento = (id) => data.equipamentos.find(e => e.id === id);

  // Movimentações
  const addMovimentacao = (movimentacao) => {
    const quantidade = Number(movimentacao.quantidade) || 0;
    const forceGlobal = Boolean(movimentacao?.forceGlobal);
    if (quantidade <= 0) {
      throw new Error('Quantidade deve ser maior que zero');
    }

    const obraDestinoId = movimentacao.tipo === 'transferencia'
      ? Number(movimentacao.obra_destino_id)
      : null;

    if (movimentacao.tipo === 'transferencia' && (!obraDestinoId || (!forceGlobal && obraDestinoId === obraAtivaId))) {
      throw new Error('Selecione uma obra de destino válida');
    }

    const actionUser = getActionUser();
    let newMov = null;

    setData(prev => {
      const produtoOrigem = prev.produtos.find(p => p.id === movimentacao.produto_id);
      if (!produtoOrigem) {
        throw new Error('Produto não encontrado na obra atual');
      }

      if ((movimentacao.tipo === 'saida' || movimentacao.tipo === 'transferencia') && quantidade > produtoOrigem.quantidade) {
        throw new Error('Quantidade indisponível para saída/transferência');
      }

      const nextMovId = Math.max(...prev.movimentacoes.map(m => m.id), 0) + 1;
      const produtosAtualizados = [...prev.produtos];

      if (movimentacao.tipo === 'transferencia') {
        // debita da obra atual
        const idxOrigem = produtosAtualizados.findIndex(p => p.id === produtoOrigem.id);
        if (idxOrigem >= 0) {
          produtosAtualizados[idxOrigem] = {
            ...produtoOrigem,
            quantidade: produtoOrigem.quantidade - quantidade,
          };
        }

        if (!forceGlobal) {
          const prodDestinoIdx = produtosAtualizados.findIndex(
            (p) => p.obra_id === obraDestinoId && p.codigo === produtoOrigem.codigo
          );

          if (prodDestinoIdx >= 0) {
            const atual = produtosAtualizados[prodDestinoIdx];
            produtosAtualizados[prodDestinoIdx] = {
              ...atual,
              quantidade: (Number(atual.quantidade) || 0) + quantidade,
            };
          } else {
            const nextProdId = Math.max(...produtosAtualizados.map(p => p.id), 0) + 1;
            produtosAtualizados.push({
              ...produtoOrigem,
              id: nextProdId,
              obra_id: obraDestinoId,
              quantidade,
            });
          }
        }

        newMov = {
          ...movimentacao,
          id: nextMovId,
          obra_id: forceGlobal ? null : obraAtivaId,
          data: new Date(),
          quantidade,
          obra_destino_id: obraDestinoId,
          status_transferencia: forceGlobal ? 'pendente_aceite' : 'aceito',
          data_aceite: null,
          responsavel_recebimento: '',
          executado_por: actionUser,
        };
      } else {
        const novaQuantidade = movimentacao.tipo === 'entrada'
          ? produtoOrigem.quantidade + quantidade
          : Math.max(0, produtoOrigem.quantidade - quantidade);

        const idxOrigem = produtosAtualizados.findIndex(p => p.id === produtoOrigem.id);
        if (idxOrigem >= 0) {
          produtosAtualizados[idxOrigem] = {
            ...produtoOrigem,
            quantidade: novaQuantidade,
          };
        }

        newMov = {
          ...movimentacao,
          id: nextMovId,
          obra_id: forceGlobal ? null : obraAtivaId,
          data: new Date(),
          quantidade,
          executado_por: actionUser,
        };
      }

      return {
        ...prev,
        produtos: produtosAtualizados,
        movimentacoes: [...prev.movimentacoes, newMov],
      };
    });

    return newMov;
  };

  const addRetornoObraFilial = (retorno) => {
    const obraOrigemId = Number(retorno?.obra_origem_id);
    const produtoOrigemId = Number(retorno?.produto_origem_id);
    const quantidade = Number(retorno?.quantidade) || 0;
    const dataRetorno = String(retorno?.data_retorno || '').trim();

    if (!obraOrigemId) {
      throw new Error('Obra de origem é obrigatória');
    }

    if (!produtoOrigemId) {
      throw new Error('Material da obra de origem é obrigatório');
    }

    if (quantidade <= 0) {
      throw new Error('Quantidade retornada deve ser maior que zero');
    }

    if (!dataRetorno) {
      throw new Error('Data do retorno é obrigatória');
    }

    let newMov = null;

    setData((prev) => {
      const produtosAtualizados = [...prev.produtos];
      const produtoOrigemIndex = produtosAtualizados.findIndex((item) => (
        Number(item.id) === produtoOrigemId
        && Number(item.obra_id) === obraOrigemId
      ));

      if (produtoOrigemIndex < 0) {
        throw new Error('Material da obra de origem não encontrado');
      }

      const produtoOrigem = produtosAtualizados[produtoOrigemIndex];
      const saldoOrigem = Number(produtoOrigem.quantidade) || 0;

      if (quantidade > saldoOrigem) {
        throw new Error('Quantidade retornada maior que o saldo da obra de origem');
      }

      produtosAtualizados[produtoOrigemIndex] = {
        ...produtoOrigem,
        quantidade: saldoOrigem - quantidade,
      };

      const nextMovId = Math.max(...prev.movimentacoes.map((item) => Number(item.id) || 0), 0) + 1;
      const estadoItem = String(retorno?.estado_item || '').trim() || 'Boa';

      newMov = {
        id: nextMovId,
        tipo: 'retorno_obra_filial',
        obra_id: obraOrigemId,
        obra_origem_id: obraOrigemId,
        produto_id: null,
        produto_origem_id: produtoOrigemId,
        quantidade,
        estado_item: estadoItem,
        responsavel_devolucao: String(retorno?.responsavel_devolucao || '').trim(),
        responsavel_recebimento: String(retorno?.responsavel_recebimento || '').trim(),
        status_retorno: 'pendente_aceite',
        data_aceite: null,
        observacao: String(retorno?.observacao || '').trim(),
        motivo: 'retorno_obra_filial',
        data: new Date(`${dataRetorno}T12:00:00`),
      };

      return {
        ...prev,
        produtos: produtosAtualizados,
        movimentacoes: [...prev.movimentacoes, newMov],
      };
    });

    return newMov;
  };

  const acceptRetornoObraFilial = ({ movimentacaoId, responsavelRecebimento, observacaoAceite, quantidadeRecebida }) => {
    const targetId = Number(movimentacaoId);
    if (!targetId) {
      throw new Error('Movimentação de retorno inválida');
    }

    let acceptedMovement = null;

    setData((prev) => {
      const movIndex = prev.movimentacoes.findIndex((item) => Number(item.id) === targetId && item.tipo === 'retorno_obra_filial');
      if (movIndex < 0) {
        throw new Error('Retorno não encontrado');
      }

      const movimento = prev.movimentacoes[movIndex];
      if (movimento.status_retorno === 'aceito') {
        throw new Error('Este retorno já foi aceito');
      }

      const quantidade = Number(movimento.quantidade) || 0;
      if (quantidade <= 0) {
        throw new Error('Quantidade inválida para aceite');
      }

      const quantidadeRecebidaFinal = quantidadeRecebida === '' || quantidadeRecebida === null || quantidadeRecebida === undefined
        ? quantidade
        : Number(quantidadeRecebida);
      if (Number.isNaN(quantidadeRecebidaFinal) || quantidadeRecebidaFinal < 0) {
        throw new Error('Quantidade recebida inválida');
      }
      if (quantidadeRecebidaFinal > quantidade) {
        throw new Error('Quantidade recebida não pode ser maior que a quantidade enviada');
      }

      const quantidadeDivergente = quantidade - quantidadeRecebidaFinal;

      const produtoOrigem = prev.produtos.find((item) => Number(item.id) === Number(movimento.produto_origem_id));
      if (!produtoOrigem) {
        throw new Error('Produto de origem não encontrado para aceite');
      }

      const produtosAtualizados = [...prev.produtos];
      const produtoOrigemIndex = produtosAtualizados.findIndex((item) => Number(item.id) === Number(movimento.produto_origem_id));
      if (produtoOrigemIndex < 0) {
        throw new Error('Produto de origem não encontrado para estorno de divergência');
      }

      let produtoFilialId = null;
      if (quantidadeRecebidaFinal > 0) {
        const produtoFilialIndex = produtosAtualizados.findIndex((item) => (
          String(item.codigo || '').trim().toLowerCase() === String(produtoOrigem.codigo || '').trim().toLowerCase()
          && (item.scope === 'global' || item.obra_id === null)
        ));

        if (produtoFilialIndex >= 0) {
          const produtoFilial = produtosAtualizados[produtoFilialIndex];
          produtosAtualizados[produtoFilialIndex] = {
            ...produtoFilial,
            quantidade: (Number(produtoFilial.quantidade) || 0) + quantidadeRecebidaFinal,
          };
          produtoFilialId = Number(produtoFilial.id);
        } else {
          const nextProdutoId = Math.max(...produtosAtualizados.map((item) => Number(item.id) || 0), 0) + 1;
          const novoProdutoFilial = {
            ...produtoOrigem,
            id: nextProdutoId,
            quantidade: quantidadeRecebidaFinal,
            scope: 'global',
            obra_id: null,
            managed_by_admin: true,
          };
          produtosAtualizados.push(novoProdutoFilial);
          produtoFilialId = nextProdutoId;
        }
      }

      if (quantidadeDivergente > 0) {
        const produtoOrigemAtual = produtosAtualizados[produtoOrigemIndex];
        produtosAtualizados[produtoOrigemIndex] = {
          ...produtoOrigemAtual,
          quantidade: (Number(produtoOrigemAtual.quantidade) || 0) + quantidadeDivergente,
        };
      }

      const responsavelRecebimentoFinal = String(responsavelRecebimento || movimento.responsavel_recebimento || '').trim();
      const observacaoFinal = [
        String(movimento.observacao || '').trim(),
        String(observacaoAceite || '').trim(),
        quantidadeDivergente > 0 ? `Divergência: ${quantidadeDivergente} unidade(s) estornada(s) para a obra` : '',
      ].filter(Boolean).join(' | ');

      const movimentacoesAtualizadas = [...prev.movimentacoes];
      acceptedMovement = {
        ...movimento,
        produto_id: produtoFilialId,
        status_retorno: 'aceito',
        quantidade_recebida: quantidadeRecebidaFinal,
        quantidade_divergente: quantidadeDivergente,
        responsavel_recebimento: responsavelRecebimentoFinal,
        data_aceite: new Date(),
        observacao: observacaoFinal,
      };
      movimentacoesAtualizadas[movIndex] = acceptedMovement;

      return {
        ...prev,
        produtos: produtosAtualizados,
        movimentacoes: movimentacoesAtualizadas,
      };
    });

    return acceptedMovement;
  };

  const rejectRetornoObraFilial = ({ movimentacaoId, motivoRecusa }) => {
    const targetId = Number(movimentacaoId);
    if (!targetId) {
      throw new Error('Movimentação de retorno inválida');
    }

    let rejectedMovement = null;

    setData((prev) => {
      const movIndex = prev.movimentacoes.findIndex((item) => Number(item.id) === targetId && item.tipo === 'retorno_obra_filial');
      if (movIndex < 0) {
        throw new Error('Retorno não encontrado');
      }

      const movimento = prev.movimentacoes[movIndex];
      if (movimento.status_retorno === 'aceito') {
        throw new Error('Não é possível recusar um retorno já aceito');
      }
      if (movimento.status_retorno === 'recusado') {
        throw new Error('Este retorno já foi recusado');
      }

      const quantidade = Number(movimento.quantidade) || 0;
      if (quantidade <= 0) {
        throw new Error('Quantidade inválida para recusa');
      }

      const produtosAtualizados = [...prev.produtos];
      const produtoOrigemIndex = produtosAtualizados.findIndex((item) => Number(item.id) === Number(movimento.produto_origem_id));
      if (produtoOrigemIndex < 0) {
        throw new Error('Produto de origem não encontrado para estorno');
      }

      const produtoOrigem = produtosAtualizados[produtoOrigemIndex];
      produtosAtualizados[produtoOrigemIndex] = {
        ...produtoOrigem,
        quantidade: (Number(produtoOrigem.quantidade) || 0) + quantidade,
      };

      const motivoFinal = String(motivoRecusa || '').trim();
      const observacaoFinal = [
        String(movimento.observacao || '').trim(),
        motivoFinal ? `Recusa: ${motivoFinal}` : 'Recusa: sem motivo informado',
      ].filter(Boolean).join(' | ');

      const movimentacoesAtualizadas = [...prev.movimentacoes];
      rejectedMovement = {
        ...movimento,
        status_retorno: 'recusado',
        data_recusa: new Date(),
        motivo_recusa: motivoFinal,
        observacao: observacaoFinal,
      };
      movimentacoesAtualizadas[movIndex] = rejectedMovement;

      return {
        ...prev,
        produtos: produtosAtualizados,
        movimentacoes: movimentacoesAtualizadas,
      };
    });

    return rejectedMovement;
  };

  const getMovimentacoesProduto = (produtoId) => {
    return movimentacoesObra.filter(m => m.produto_id === produtoId);
  };

  // Movimentações de Equipamentos
  const addMovimentacaoEquipamento = (movimentacao) => {
    const equipamentoId = Number(movimentacao?.equipamento_id || 0);
    if (!equipamentoId) {
      throw new Error('Equipamento não encontrado');
    }

    const quantidade = Number(movimentacao.quantidade) || 0;
    if (quantidade <= 0) {
      throw new Error('Quantidade inválida');
    }

    const responsavel = String(movimentacao?.responsavel || '').trim();
    if (!responsavel) {
      throw new Error('Informe o colaborador responsável pela retirada/devolução');
    }

    const responsavelKey = responsavel.toLowerCase();
    const isDevolucao = movimentacao.tipo === 'devolucao';

    let newMov = null;

    setData((prev) => {
      const equipamentoIndex = prev.equipamentos.findIndex((item) => Number(item.id) === equipamentoId);
      if (equipamentoIndex < 0) {
        throw new Error('Equipamento não encontrado');
      }

      const equipamento = prev.equipamentos[equipamentoIndex];
      const saldoAtual = Number(equipamento.quantidade) || 0;

      if (!isDevolucao && quantidade > saldoAtual) {
        throw new Error('Quantidade indisponível para retirada');
      }

      const pendenciasResponsavel = prev.movimentacoes_equipamentos.reduce((acc, item) => {
        if (Number(item.obra_id) !== Number(obraAtivaId)) return acc;
        if (item.tipo !== 'retirada' && item.tipo !== 'devolucao') return acc;

        const itemResponsavelKey = String(item?.responsavel || '').trim().toLowerCase();
        if (!itemResponsavelKey || itemResponsavelKey !== responsavelKey) return acc;

        const qty = Number(item.quantidade) || 0;
        return item.tipo === 'retirada' ? acc + qty : acc - qty;
      }, 0);

      if (!isDevolucao && pendenciasResponsavel > 0) {
        throw new Error(`Colaborador possui ${pendenciasResponsavel} ferramenta(s) pendente(s) da última retirada. Realize a devolução antes de nova retirada.`);
      }

      if (isDevolucao && pendenciasResponsavel <= 0) {
        throw new Error('Não há pendência em aberto para este colaborador na obra atual.');
      }

      if (isDevolucao && quantidade > pendenciasResponsavel) {
        throw new Error(`Devolução inválida: colaborador possui apenas ${pendenciasResponsavel} ferramenta(s) pendente(s).`);
      }

      const novaQuantidade = isDevolucao
        ? saldoAtual + quantidade
        : Math.max(0, saldoAtual - quantidade);

      const equipamentosAtualizados = [...prev.equipamentos];
      equipamentosAtualizados[equipamentoIndex] = {
        ...equipamento,
        quantidade: novaQuantidade,
        quantidade_disponivel: Math.max(0, novaQuantidade),
        status: novaQuantidade > 0 ? 'Disponível' : 'Em uso',
      };

      const nextMovId = Math.max(...prev.movimentacoes_equipamentos.map((item) => Number(item.id) || 0), 0) + 1;
      newMov = {
        ...movimentacao,
        id: nextMovId,
        equipamento_id: equipamentoId,
        responsavel,
        obra_id: obraAtivaId,
        data: new Date(),
        executado_por: getActionUser(),
      };

      return {
        ...prev,
        equipamentos: equipamentosAtualizados,
        movimentacoes_equipamentos: [...prev.movimentacoes_equipamentos, newMov],
      };
    });

    return newMov;
  };

  const addTransferenciaEquipamentoFilial = (payload) => {
    const equipamentoId = Number(payload?.equipamento_id || 0);
    const obraDestinoId = Number(payload?.obra_destino_id || 0);
    const quantidade = 1;

    if (!equipamentoId) {
      throw new Error('Equipamento é obrigatório para transferência');
    }
    if (!obraDestinoId) {
      throw new Error('Obra de destino é obrigatória para transferência');
    }

    const obraDestinoAtual = data.obras.find((obra) => Number(obra.id) === obraDestinoId);
    if (!obraDestinoAtual) {
      throw new Error('Obra de destino não encontrada');
    }

    const equipamentoFilialAtual = data.equipamentos.find((item) => (
      Number(item.id) === equipamentoId && (item.scope === 'global' || item.obra_id === null)
    ));
    if (!equipamentoFilialAtual) {
      throw new Error('Equipamento da Filial não encontrado');
    }

    const patrimonioRef = String(equipamentoFilialAtual.patrimonio || '').trim().toLowerCase();
    if (patrimonioRef) {
      const transferenciaAtivaMesmoPatrimonio = (data.movimentacoes_equipamentos || []).some((mov) => {
        if (mov?.tipo !== 'transferencia_filial_saida') return false;
        if (Number(mov?.obra_destino_id) !== obraDestinoId) return false;

        const statusTransferencia = String(mov?.status_transferencia || '').trim().toLowerCase();
        if (statusTransferencia === 'recusado') return false;

        const equipamentoMov = data.equipamentos.find((item) => Number(item.id) === Number(mov?.equipamento_id));
        const patrimonioMov = String(equipamentoMov?.patrimonio || '').trim().toLowerCase();
        return patrimonioMov && patrimonioMov === patrimonioRef;
      });

      if (transferenciaAtivaMesmoPatrimonio) {
        throw new Error('Este patrimônio já foi transferido para esta obra e ainda não retornou para a Filial');
      }
    }

    const quantidadeDisponivelAtual = Number(equipamentoFilialAtual.quantidade_disponivel ?? equipamentoFilialAtual.quantidade ?? 0) || 0;
    const statusAtual = String(equipamentoFilialAtual.status || '').trim().toLowerCase();

    if (quantidadeDisponivelAtual < 1 || statusAtual !== 'disponível') {
      throw new Error('Equipamento indisponível para transferência');
    }

    let movimentoSaida = null;

    setData((prev) => {
      const equipamentosAtualizados = [...prev.equipamentos];
      const equipamentoFilialIndex = equipamentosAtualizados.findIndex((item) => (
        Number(item.id) === equipamentoId && (item.scope === 'global' || item.obra_id === null)
      ));
      if (equipamentoFilialIndex < 0) {
        return prev;
      }

      const equipamentoFilial = equipamentosAtualizados[equipamentoFilialIndex];
      const saldoFilial = Number(equipamentoFilial.quantidade) || 0;
      if (quantidade > saldoFilial) {
        return prev;
      }

      const quantidadeDisponivelFilial = Number(equipamentoFilial.quantidade_disponivel ?? equipamentoFilial.quantidade ?? 0) || 0;
      const quantidadeTotalFilial = Number(equipamentoFilial.quantidade_total ?? equipamentoFilial.quantidade ?? 0) || 0;

      equipamentosAtualizados[equipamentoFilialIndex] = {
        ...equipamentoFilial,
        quantidade: saldoFilial - quantidade,
        quantidade_disponivel: Math.max(0, quantidadeDisponivelFilial - quantidade),
        quantidade_total: Math.max(0, quantidadeTotalFilial - quantidade),
        status: 'Em uso',
      };

      const nextMovId = Math.max(...prev.movimentacoes_equipamentos.map((item) => Number(item.id) || 0), 0) + 1;
      const observacao = String(payload?.observacao || '').trim();
      const responsavel = String(payload?.responsavel || '').trim();
      const dataMov = new Date();
      const actionUser = getActionUser();

      const movimentoSaidaFilial = {
        id: nextMovId,
        tipo: 'transferencia_filial_saida',
        obra_id: null,
        obra_destino_id: obraDestinoId,
        equipamento_id: equipamentoId,
        equipamento_destino_id: null,
        quantidade,
        responsavel,
        observacao,
        status_transferencia: 'pendente_aceite',
        data_aceite: null,
        responsavel_recebimento: '',
        data: dataMov,
        executado_por: actionUser,
      };

      movimentoSaida = movimentoSaidaFilial;

      return {
        ...prev,
        equipamentos: equipamentosAtualizados,
        movimentacoes_equipamentos: [...prev.movimentacoes_equipamentos, movimentoSaidaFilial],
      };
    });

    return movimentoSaida;
  };

  const acceptTransferenciaEquipamentoFilial = ({ movimentacaoId, responsavelRecebimento, observacaoAceite }) => {
    const targetId = Number(movimentacaoId);
    if (!targetId) {
      throw new Error('Movimentação inválida para aceite');
    }

    let acceptedMovement = null;

    setData((prev) => {
      const movIndex = prev.movimentacoes_equipamentos.findIndex((item) => (
        Number(item.id) === targetId && item.tipo === 'transferencia_filial_saida'
      ));
      if (movIndex < 0) {
        throw new Error('Transferência não encontrada');
      }

      const movimento = prev.movimentacoes_equipamentos[movIndex];
      if (movimento.status_transferencia === 'aceito') {
        throw new Error('Esta transferência já foi aceita');
      }

      const obraDestinoId = Number(movimento.obra_destino_id || 0);
      if (!obraDestinoId) {
        throw new Error('Obra de destino inválida para aceite');
      }

      const quantidade = Number(movimento.quantidade) || 0;
      if (quantidade <= 0) {
        throw new Error('Quantidade inválida para aceite');
      }

      const equipamentosAtualizados = [...prev.equipamentos];
      const equipamentoOrigem = equipamentosAtualizados.find((item) => Number(item.id) === Number(movimento.equipamento_id));
      if (!equipamentoOrigem) {
        throw new Error('Equipamento de origem não encontrado');
      }

      const patrimonioRef = String(equipamentoOrigem.patrimonio || '').trim().toLowerCase();
      const codigoRef = String(equipamentoOrigem.codigo || '').trim().toLowerCase();
      const equipamentoDestinoIndex = equipamentosAtualizados.findIndex((item) => (
        Number(item.obra_id) === obraDestinoId
        && (
          (patrimonioRef && String(item.patrimonio || '').trim().toLowerCase() === patrimonioRef)
          || (!patrimonioRef && String(item.codigo || '').trim().toLowerCase() === codigoRef)
        )
      ));

      let equipamentoDestinoId;
      if (equipamentoDestinoIndex >= 0) {
        const equipamentoDestino = equipamentosAtualizados[equipamentoDestinoIndex];
        const quantidadeDestino = Number(equipamentoDestino.quantidade) || 0;
        const quantidadeDestinoDisponivel = Number(equipamentoDestino.quantidade_disponivel ?? equipamentoDestino.quantidade ?? 0) || 0;
        const quantidadeDestinoTotal = Number(equipamentoDestino.quantidade_total ?? equipamentoDestino.quantidade ?? 0) || 0;

        equipamentosAtualizados[equipamentoDestinoIndex] = {
          ...equipamentoDestino,
          quantidade: quantidadeDestino + quantidade,
          quantidade_disponivel: quantidadeDestinoDisponivel + quantidade,
          quantidade_total: quantidadeDestinoTotal + quantidade,
          status: 'Disponível',
        };
        equipamentoDestinoId = Number(equipamentoDestino.id);
      } else {
        const nextEquipId = Math.max(...equipamentosAtualizados.map((item) => Number(item.id) || 0), 0) + 1;
        const novoEquipamentoObra = {
          ...equipamentoOrigem,
          id: nextEquipId,
          scope: 'obra',
          obra_id: obraDestinoId,
          quantidade,
          quantidade_disponivel: quantidade,
          quantidade_total: quantidade,
          status: 'Disponível',
        };
        equipamentosAtualizados.push(novoEquipamentoObra);
        equipamentoDestinoId = nextEquipId;
      }

      const nextMovId = Math.max(...prev.movimentacoes_equipamentos.map((item) => Number(item.id) || 0), 0) + 1;
      const observacaoFinal = [
        String(movimento.observacao || '').trim(),
        String(observacaoAceite || '').trim(),
      ].filter(Boolean).join(' | ');

      const responsavelRecebimentoFinal = String(responsavelRecebimento || '').trim();
      const movimentoRecebimentoObra = {
        id: nextMovId,
        tipo: 'transferencia_filial_recebimento',
        obra_id: obraDestinoId,
        obra_destino_id: obraDestinoId,
        equipamento_id: equipamentoDestinoId,
        equipamento_origem_id: Number(movimento.equipamento_id),
        quantidade,
        responsavel: responsavelRecebimentoFinal || String(movimento.responsavel || '').trim(),
        observacao: observacaoFinal,
        data: new Date(),
        executado_por: getActionUser(),
      };

      const movimentacoesAtualizadas = [...prev.movimentacoes_equipamentos];
      acceptedMovement = {
        ...movimento,
        status_transferencia: 'aceito',
        data_aceite: new Date(),
        responsavel_recebimento: responsavelRecebimentoFinal,
        equipamento_destino_id: equipamentoDestinoId,
        observacao: observacaoFinal,
        aceito_por: getActionUser(),
      };
      movimentacoesAtualizadas[movIndex] = acceptedMovement;

      return {
        ...prev,
        equipamentos: equipamentosAtualizados,
        movimentacoes_equipamentos: [...movimentacoesAtualizadas, movimentoRecebimentoObra],
      };
    });

    return acceptedMovement;
  };

  const rejectTransferenciaEquipamentoFilial = ({ movimentacaoId, motivoRecusa }) => {
    const targetId = Number(movimentacaoId);
    if (!targetId) {
      throw new Error('Movimentação inválida para recusa');
    }

    let rejectedMovement = null;

    setData((prev) => {
      const movIndex = prev.movimentacoes_equipamentos.findIndex((item) => (
        Number(item.id) === targetId && item.tipo === 'transferencia_filial_saida'
      ));
      if (movIndex < 0) {
        throw new Error('Transferência não encontrada');
      }

      const movimento = prev.movimentacoes_equipamentos[movIndex];
      if (movimento.status_transferencia === 'aceito') {
        throw new Error('Não é possível recusar uma transferência já aceita');
      }
      if (movimento.status_transferencia === 'recusado') {
        throw new Error('Esta transferência já foi recusada');
      }

      const quantidade = Number(movimento.quantidade) || 0;
      if (quantidade <= 0) {
        throw new Error('Quantidade inválida para recusa');
      }

      const equipamentosAtualizados = [...prev.equipamentos];
      const equipamentoOrigemIndex = equipamentosAtualizados.findIndex((item) => (
        Number(item.id) === Number(movimento.equipamento_id)
        && (item.scope === 'global' || item.obra_id === null)
      ));

      if (equipamentoOrigemIndex >= 0) {
        const equipamentoOrigem = equipamentosAtualizados[equipamentoOrigemIndex];
        const quantidadeAtual = Number(equipamentoOrigem.quantidade) || 0;
        const quantidadeDisponivelAtual = Number(equipamentoOrigem.quantidade_disponivel ?? quantidadeAtual) || 0;
        const quantidadeTotalAtual = Number(equipamentoOrigem.quantidade_total ?? quantidadeAtual) || 0;

        const quantidadeEstornada = Math.min(1, quantidadeAtual + quantidade);
        const quantidadeDisponivelEstornada = Math.min(1, quantidadeDisponivelAtual + quantidade);
        const quantidadeTotalEstornada = Math.min(1, quantidadeTotalAtual + quantidade);

        equipamentosAtualizados[equipamentoOrigemIndex] = {
          ...equipamentoOrigem,
          quantidade: quantidadeEstornada,
          quantidade_disponivel: quantidadeDisponivelEstornada,
          quantidade_total: quantidadeTotalEstornada,
          status: quantidadeDisponivelEstornada > 0 ? 'Disponível' : equipamentoOrigem.status,
        };
      }

      const motivoFinal = String(motivoRecusa || '').trim();
      const observacaoFinal = [
        String(movimento.observacao || '').trim(),
        motivoFinal ? `Recusa: ${motivoFinal}` : 'Recusa: sem motivo informado',
      ].filter(Boolean).join(' | ');

      const movimentacoesAtualizadas = [...prev.movimentacoes_equipamentos];
      rejectedMovement = {
        ...movimento,
        status_transferencia: 'recusado',
        data_recusa: new Date(),
        motivo_recusa: motivoFinal,
        observacao: observacaoFinal,
        recusado_por: getActionUser(),
      };
      movimentacoesAtualizadas[movIndex] = rejectedMovement;

      return {
        ...prev,
        equipamentos: equipamentosAtualizados,
        movimentacoes_equipamentos: movimentacoesAtualizadas,
      };
    });

    return rejectedMovement;
  };

  const getMovimentacoesEquipamento = (equipamentoId) => {
    return movimentacoesEquipamentosObra.filter(m => m.equipamento_id === equipamentoId);
  };

  const acceptTransferenciaMaterialFilial = ({ movimentacaoId, responsavelRecebimento, observacaoAceite }) => {
    const targetId = Number(movimentacaoId);
    if (!targetId) throw new Error('Movimentação inválida para aceite');

    let acceptedMovement = null;

    setData((prev) => {
      const movIndex = prev.movimentacoes.findIndex((item) => (
        Number(item.id) === targetId
        && item.tipo === 'transferencia'
        && (item.obra_id === null || item.obra_id === undefined)
      ));
      if (movIndex < 0) throw new Error('Transferência não encontrada');

      const movimento = prev.movimentacoes[movIndex];
      if (movimento.status_transferencia === 'aceito') throw new Error('Esta transferência já foi aceita');
      if (movimento.status_transferencia === 'recusado') throw new Error('Esta transferência já foi recusada');

      const obraDestinoId = Number(movimento.obra_destino_id || 0);
      if (!obraDestinoId) throw new Error('Obra de destino inválida para aceite');

      const quantidade = Number(movimento.quantidade) || 0;
      if (quantidade <= 0) throw new Error('Quantidade inválida para aceite');

      const produtosAtualizados = [...prev.produtos];
      const produtoOrigem = produtosAtualizados.find((item) => Number(item.id) === Number(movimento.produto_id));
      if (!produtoOrigem) throw new Error('Material de origem não encontrado');

      const codigoRef = String(produtoOrigem.codigo || '').trim().toLowerCase();
      const destinoIndex = produtosAtualizados.findIndex((item) => (
        Number(item.obra_id) === obraDestinoId
        && String(item.codigo || '').trim().toLowerCase() === codigoRef
      ));

      if (destinoIndex >= 0) {
        const destino = produtosAtualizados[destinoIndex];
        produtosAtualizados[destinoIndex] = {
          ...destino,
          quantidade: (Number(destino.quantidade) || 0) + quantidade,
        };
      } else {
        const nextProdId = Math.max(...produtosAtualizados.map((item) => Number(item.id) || 0), 0) + 1;
        produtosAtualizados.push({
          ...produtoOrigem,
          id: nextProdId,
          scope: 'obra',
          obra_id: obraDestinoId,
          quantidade,
        });
      }

      const observacaoFinal = [
        String(movimento.observacao || '').trim(),
        String(observacaoAceite || '').trim(),
      ].filter(Boolean).join(' | ');

      const responsavelRecebimentoFinal = String(responsavelRecebimento || '').trim();

      const movimentacoesAtualizadas = [...prev.movimentacoes];
      acceptedMovement = {
        ...movimento,
        status_transferencia: 'aceito',
        data_aceite: new Date(),
        responsavel_recebimento: responsavelRecebimentoFinal,
        observacao: observacaoFinal,
        aceito_por: getActionUser(),
      };
      movimentacoesAtualizadas[movIndex] = acceptedMovement;

      return {
        ...prev,
        produtos: produtosAtualizados,
        movimentacoes: movimentacoesAtualizadas,
      };
    });

    return acceptedMovement;
  };

  const rejectTransferenciaMaterialFilial = ({ movimentacaoId, motivoRecusa }) => {
    const targetId = Number(movimentacaoId);
    if (!targetId) throw new Error('Movimentação inválida para recusa');

    let rejectedMovement = null;

    setData((prev) => {
      const movIndex = prev.movimentacoes.findIndex((item) => (
        Number(item.id) === targetId
        && item.tipo === 'transferencia'
        && (item.obra_id === null || item.obra_id === undefined)
      ));
      if (movIndex < 0) throw new Error('Transferência não encontrada');

      const movimento = prev.movimentacoes[movIndex];
      if (movimento.status_transferencia === 'aceito') throw new Error('Não é possível recusar uma transferência já aceita');
      if (movimento.status_transferencia === 'recusado') throw new Error('Esta transferência já foi recusada');

      const quantidade = Number(movimento.quantidade) || 0;
      if (quantidade <= 0) throw new Error('Quantidade inválida para recusa');

      const produtosAtualizados = [...prev.produtos];
      const produtoOrigemIndex = produtosAtualizados.findIndex((item) => (
        Number(item.id) === Number(movimento.produto_id)
        && (item.scope === 'global' || item.obra_id === null)
      ));

      if (produtoOrigemIndex >= 0) {
        const produtoOrigem = produtosAtualizados[produtoOrigemIndex];
        produtosAtualizados[produtoOrigemIndex] = {
          ...produtoOrigem,
          quantidade: (Number(produtoOrigem.quantidade) || 0) + quantidade,
        };
      }

      const motivoFinal = String(motivoRecusa || '').trim();
      const observacaoFinal = [
        String(movimento.observacao || '').trim(),
        motivoFinal ? `Recusa: ${motivoFinal}` : 'Recusa: sem motivo informado',
      ].filter(Boolean).join(' | ');

      const movimentacoesAtualizadas = [...prev.movimentacoes];
      rejectedMovement = {
        ...movimento,
        status_transferencia: 'recusado',
        data_recusa: new Date(),
        motivo_recusa: motivoFinal,
        observacao: observacaoFinal,
        recusado_por: getActionUser(),
      };
      movimentacoesAtualizadas[movIndex] = rejectedMovement;

      return {
        ...prev,
        produtos: produtosAtualizados,
        movimentacoes: movimentacoesAtualizadas,
      };
    });

    return rejectedMovement;
  };

  // Manutenção de Equipamentos
  const upsertManutencaoEquipamento = (payload) => {
    const equipamentoId = Number(payload?.equipamento_id || 0);
    const forceGlobal = Boolean(payload?.forceGlobal);
    const targetObraId = forceGlobal ? null : obraAtivaId;
    if (!equipamentoId) {
      throw new Error('Equipamento é obrigatório para manutenção');
    }

    const equipamento = forceGlobal
      ? data.equipamentos.find((item) => Number(item.id) === equipamentoId && (item.scope === 'global' || item.obra_id === null))
      : equipamentosObra.find((item) => Number(item.id) === equipamentoId);
    if (!equipamento) {
      throw new Error(forceGlobal ? 'Equipamento não encontrado no estoque da Filial' : 'Equipamento não encontrado na obra atual');
    }

    const periodicidadeDias = Math.max(1, Number(payload?.periodicidade_dias) || 30);
    const ultimaManutencao = normalizeDateInput(payload?.ultima_manutencao);
    const proximaManutencao = payload?.proxima_manutencao
      ? normalizeDateInput(payload.proxima_manutencao)
      : computeNextMaintenanceDate(ultimaManutencao, periodicidadeDias);

    const observacao = String(payload?.observacao || '').trim();
    let savedRecord = null;

    setData((prev) => {
      const matchesTargetScope = (item) => {
        if (targetObraId === null) return item.obra_id === null || item.obra_id === undefined;
        return Number(item.obra_id) === Number(targetObraId);
      };

      const existingIndex = prev.manutencoes_equipamentos.findIndex((item) => (
        Number(item.equipamento_id) === equipamentoId && matchesTargetScope(item)
      ));

      if (existingIndex >= 0) {
        const updated = {
          ...prev.manutencoes_equipamentos[existingIndex],
          periodicidade_dias: periodicidadeDias,
          ultima_manutencao: ultimaManutencao,
          proxima_manutencao: proximaManutencao,
          observacao,
          updated_at: new Date().toISOString(),
        };

        const nextItems = [...prev.manutencoes_equipamentos];
        nextItems[existingIndex] = updated;
        savedRecord = updated;

        return {
          ...prev,
          manutencoes_equipamentos: nextItems,
        };
      }

      const created = {
        id: Math.max(...prev.manutencoes_equipamentos.map((item) => Number(item.id) || 0), 0) + 1,
        equipamento_id: equipamentoId,
        obra_id: targetObraId,
        periodicidade_dias: periodicidadeDias,
        ultima_manutencao: ultimaManutencao,
        proxima_manutencao: proximaManutencao,
        observacao,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      savedRecord = created;

      return {
        ...prev,
        manutencoes_equipamentos: [...prev.manutencoes_equipamentos, created],
      };
    });

    return savedRecord;
  };

  const getManutencaoEquipamento = (equipamentoId) => {
    const id = Number(equipamentoId);
    return manutencoesEquipamentosObra.find((item) => Number(item.equipamento_id) === id) || null;
  };

  // Orçamentos (Materiais e Equipamentos)
  const addOrcamento = (orcamento) => {
    const nome = orcamento?.nome?.trim();
    if (!nome) {
      throw new Error('Nome do item é obrigatório');
    }

    const tipo = orcamento?.tipo === 'equipamento' ? 'equipamento' : 'material';
    const quantidade = Number(orcamento?.quantidade) || 0;
    const valorUnitario = Number(orcamento?.valor_unitario) || 0;
    const obraId = Number(orcamento?.obra_id || obraAtivaId);
    const status = normalizeOrcamentoStatus(orcamento?.status);

    if (quantidade <= 0) {
      throw new Error('Quantidade deve ser maior que zero');
    }

    if (!data.obras.some(o => o.id === obraId)) {
      throw new Error('Obra inválida');
    }

    const novoOrcamento = {
      id: Math.max(...data.orcamentos.map(o => o.id), 0) + 1,
      tipo,
      nome,
      codigo: orcamento?.codigo?.trim() || '',
      categoria: orcamento?.categoria?.trim() || '',
      unidade: orcamento?.unidade?.trim() || 'un',
      quantidade,
      quantidade_consumida: Number(orcamento?.quantidade_consumida) || 0,
      valor_unitario: valorUnitario,
      fornecedor: orcamento?.fornecedor?.trim() || '',
      observacao: orcamento?.observacao?.trim() || '',
      status,
      estoque_integrado: status === 'entregue',
      obra_id: obraId,
      created_at: new Date().toISOString(),
    };

    if (status === 'entregue') {
      const codigoRef = novoOrcamento.codigo?.trim().toLowerCase();
      const nomeRef = novoOrcamento.nome?.trim().toLowerCase();

      if (novoOrcamento.tipo === 'material') {
        const matched = data.produtos.find(item => {
          const sameObra = item.scope === 'global' || item.obra_id === obraId;
          if (!sameObra) return false;
          if (codigoRef && String(item.codigo || '').trim().toLowerCase() === codigoRef) return true;
          return String(item.nome || '').trim().toLowerCase() === nomeRef;
        });

        if (matched) {
          updateProduto(matched.id, {
            quantidade: (Number(matched.quantidade) || 0) + quantidade,
          });
        }
      } else {
        const matched = data.equipamentos.find(item => {
          const sameObra = item.scope === 'global' || item.obra_id === obraId;
          if (!sameObra) return false;
          if (codigoRef && String(item.codigo || '').trim().toLowerCase() === codigoRef) return true;
          return String(item.nome || '').trim().toLowerCase() === nomeRef;
        });

        if (matched) {
          updateEquipamento(matched.id, {
            quantidade: (Number(matched.quantidade) || 0) + quantidade,
          });
        }
      }
    }

    setData(prev => ({
      ...prev,
      orcamentos: [...prev.orcamentos, novoOrcamento],
    }));

    return novoOrcamento;
  };

  const deleteOrcamento = (orcamentoId) => {
    const id = Number(orcamentoId);
    setData(prev => ({
      ...prev,
      orcamentos: prev.orcamentos.filter(o => o.id !== id),
    }));
  };

  const updateOrcamento = (orcamentoId, updates) => {
    const id = Number(orcamentoId);
    const atual = data.orcamentos.find(o => o.id === id);
    if (!atual) {
      throw new Error('Item de orçamento não encontrado');
    }

    const nome = (updates?.nome ?? atual.nome)?.trim();
    const tipo = (updates?.tipo ?? atual.tipo) === 'equipamento' ? 'equipamento' : 'material';
    const quantidade = Number(updates?.quantidade ?? atual.quantidade) || 0;
    const quantidadeConsumida = Number(updates?.quantidade_consumida ?? atual.quantidade_consumida) || 0;
    const valorUnitario = Number(updates?.valor_unitario ?? atual.valor_unitario) || 0;
    const obraId = Number(updates?.obra_id ?? atual.obra_id);
    const status = normalizeOrcamentoStatus(updates?.status ?? atual.status);
    const shouldIntegrateStock = atual.estoque_integrado !== true && status === 'entregue';

    if (!nome) {
      throw new Error('Nome do item é obrigatório');
    }

    if (quantidade <= 0) {
      throw new Error('Quantidade deve ser maior que zero');
    }

    if (quantidadeConsumida < 0) {
      throw new Error('Quantidade consumida não pode ser negativa');
    }

    if (!data.obras.some(o => o.id === obraId)) {
      throw new Error('Obra inválida');
    }

    setData(prev => {
      const baseOrcamentos = prev.orcamentos.map(item => {
        if (item.id !== id) return item;
        return {
          ...item,
          ...updates,
          nome,
          tipo,
          quantidade,
          quantidade_consumida: quantidadeConsumida,
          valor_unitario: valorUnitario,
          obra_id: obraId,
          codigo: (updates?.codigo ?? item.codigo ?? '').trim(),
          categoria: (updates?.categoria ?? item.categoria ?? '').trim(),
          unidade: (updates?.unidade ?? item.unidade ?? 'un').trim() || 'un',
          fornecedor: (updates?.fornecedor ?? item.fornecedor ?? '').trim(),
          observacao: (updates?.observacao ?? item.observacao ?? '').trim(),
          status,
          estoque_integrado: item.estoque_integrado === true || shouldIntegrateStock,
        };
      });

      if (!shouldIntegrateStock) {
        return {
          ...prev,
          orcamentos: baseOrcamentos,
        };
      }

      const targetOrc = baseOrcamentos.find(item => item.id === id);
      if (!targetOrc) {
        return {
          ...prev,
          orcamentos: baseOrcamentos,
        };
      }

      const codigoRef = String(targetOrc.codigo || '').trim().toLowerCase();
      const nomeRef = String(targetOrc.nome || '').trim().toLowerCase();
      const entradaQuantidade = Number(targetOrc.quantidade) || 0;

      if (targetOrc.tipo === 'material') {
        const matched = prev.produtos.find(item => {
          const sameObra = item.scope === 'global' || item.obra_id === targetOrc.obra_id;
          if (!sameObra) return false;
          if (codigoRef && String(item.codigo || '').trim().toLowerCase() === codigoRef) return true;
          return String(item.nome || '').trim().toLowerCase() === nomeRef;
        });

        let produtos = prev.produtos;
        let produtoIdMov = matched?.id;

        if (matched) {
          produtos = prev.produtos.map(item => {
            if (item.id !== matched.id) return item;
            return {
              ...item,
              quantidade: (Number(item.quantidade) || 0) + entradaQuantidade,
            };
          });
        } else {
          const novoProduto = {
            id: Math.max(...prev.produtos.map(p => p.id), 0) + 1,
            nome: targetOrc.nome,
            codigo: targetOrc.codigo || `AUTO-${Date.now()}`,
            categoria: targetOrc.categoria || 'Orçamento',
            quantidade: entradaQuantidade,
            minimo: 0,
            preco: Number(targetOrc.valor_unitario) || 0,
            descricao: targetOrc.observacao || 'Gerado automaticamente via orçamento entregue',
            unidade: targetOrc.unidade || 'un',
            scope: 'obra',
            managed_by_admin: false,
            obra_id: targetOrc.obra_id,
          };
          produtos = [...prev.produtos, novoProduto];
          produtoIdMov = novoProduto.id;
        }

        const novoMov = {
          id: Math.max(...prev.movimentacoes.map(m => m.id), 0) + 1,
          tipo: 'entrada',
          produto_id: produtoIdMov,
          quantidade: entradaQuantidade,
          obra_id: targetOrc.obra_id,
          data: new Date(),
          observacao: `Entrada automática via orçamento entregue #${targetOrc.id}`,
        };

        return {
          ...prev,
          produtos,
          movimentacoes: [...prev.movimentacoes, novoMov],
          orcamentos: baseOrcamentos,
        };
      }

      const matchedEquip = prev.equipamentos.find(item => {
        const sameObra = item.scope === 'global' || item.obra_id === targetOrc.obra_id;
        if (!sameObra) return false;
        if (codigoRef && String(item.codigo || '').trim().toLowerCase() === codigoRef) return true;
        return String(item.nome || '').trim().toLowerCase() === nomeRef;
      });

      let equipamentos = prev.equipamentos;
      if (matchedEquip) {
        equipamentos = prev.equipamentos.map(item => {
          if (item.id !== matchedEquip.id) return item;
          return {
            ...item,
            quantidade: (Number(item.quantidade) || 0) + entradaQuantidade,
          };
        });
      } else {
        const novoEquip = {
          id: Math.max(...prev.equipamentos.map(e => e.id), 0) + 1,
          nome: targetOrc.nome,
          codigo: targetOrc.codigo || `AUTO-EQ-${Date.now()}`,
          categoria: targetOrc.categoria || 'Orçamento',
          quantidade: entradaQuantidade,
          minimo: 0,
          preco: Number(targetOrc.valor_unitario) || 0,
          descricao: targetOrc.observacao || 'Gerado automaticamente via orçamento entregue',
          unidade: targetOrc.unidade || 'un',
          scope: 'obra',
          managed_by_admin: false,
          obra_id: targetOrc.obra_id,
        };
        equipamentos = [...prev.equipamentos, novoEquip];
      }

      return {
        ...prev,
        equipamentos,
        orcamentos: baseOrcamentos,
      };
    });
  };

  const setObraAtiva = (obraId) => {
    const nextId = Number(obraId);
    if (!data.obras.some(o => o.id === nextId)) return;
    setData(prev => ({
      ...prev,
      selected_obra_id: nextId,
    }));
  };

  const addObra = (obra) => {
    if (!obra?.nome?.trim() || !obra?.codigo?.trim()) {
      throw new Error('Nome e código da obra são obrigatórios');
    }

    if (data.obras.some(o => o.codigo.toLowerCase() === obra.codigo.trim().toLowerCase())) {
      throw new Error('Código da obra já cadastrado');
    }

    const newObra = {
      id: Math.max(...data.obras.map(o => o.id), 0) + 1,
      nome: obra.nome.trim(),
      codigo: obra.codigo.trim(),
      status: obra.status || 'ativa',
      data_inicio: obra.data_inicio || new Date().toISOString().slice(0, 10),
      responsavel: obra.responsavel?.trim() || '',
    };

    setData(prev => ({
      ...prev,
      obras: [...prev.obras, newObra],
    }));

    return newObra;
  };

  const updateObra = (obraId, updates) => {
    const id = Number(obraId);
    const obraAtual = data.obras.find(o => o.id === id);
    if (!obraAtual) {
      throw new Error('Obra não encontrada');
    }

    const nome = (updates.nome ?? obraAtual.nome)?.trim();
    const codigo = (updates.codigo ?? obraAtual.codigo)?.trim();

    if (!nome || !codigo) {
      throw new Error('Nome e código da obra são obrigatórios');
    }

    const codigoDuplicado = data.obras.some(
      o => o.id !== id && o.codigo.toLowerCase() === codigo.toLowerCase()
    );
    if (codigoDuplicado) {
      throw new Error('Código da obra já cadastrado');
    }

    setData(prev => ({
      ...prev,
      obras: prev.obras.map(obra => {
        if (obra.id !== id) return obra;
        return {
          ...obra,
          ...updates,
          nome,
          codigo,
          responsavel: (updates.responsavel ?? obra.responsavel ?? '').trim(),
        };
      }),
    }));
  };

  const deleteObra = (obraId) => {
    const id = Number(obraId);
    if (!data.obras.some(o => o.id === id)) {
      throw new Error('Obra não encontrada');
    }

    const obrasRestantes = data.obras.filter(o => o.id !== id);
    const nextSelectedId = obraAtivaId === id
      ? (obrasRestantes[0]?.id ?? null)
      : obraAtivaId;

    setData(prev => ({
      ...prev,
      obras: prev.obras.filter(obra => obra.id !== id),
      produtos: prev.produtos.filter(item => item.obra_id !== id),
      equipamentos: prev.equipamentos.filter(item => item.obra_id !== id),
      movimentacoes: prev.movimentacoes.filter(item => item.obra_id !== id),
      movimentacoes_equipamentos: prev.movimentacoes_equipamentos.filter(item => item.obra_id !== id),
      manutencoes_equipamentos: prev.manutencoes_equipamentos.filter(item => item.obra_id !== id),
      orcamentos: prev.orcamentos.filter(item => item.obra_id !== id),
      contratos: prev.contratos.filter(item => item.obra_id !== id),
      equipe: prev.equipe.filter(item => item.obra_id !== id),
      efetivo_registros: prev.efetivo_registros.filter(item => item.obra_id !== id),
      recursos: prev.recursos.filter(item => item.obra_id !== id),
      terceiros: prev.terceiros.filter(item => item.obra_id !== id),
      medicoes: prev.medicoes.filter(item => item.obra_id !== id),
      cronograma: prev.cronograma.filter(item => item.obra_id !== id),
      selected_obra_id: nextSelectedId,
    }));
  };

  const addRegistroObra = (collectionKey, registro) => {
    const list = data[collectionKey] || [];
    const nome = String(registro?.nome || '').trim();
    if (!nome) {
      throw new Error('Nome é obrigatório');
    }

    const isContrato = collectionKey === 'contratos';

    const obraIdPayload = Number(registro?.obra_id);
    const obraIdFinal = data.obras.some((obra) => obra.id === obraIdPayload)
      ? obraIdPayload
      : obraAtivaId;

    const novoRegistro = {
      ...registro,
      id: Math.max(...list.map(item => item.id), 0) + 1,
      obra_id: obraIdFinal,
      nome,
      status: String(registro?.status || '').trim() || 'ativo',
      descricao: String(registro?.descricao || '').trim(),
      responsavel: String(registro?.responsavel || '').trim(),
      empresa: String(registro?.empresa || '').trim(),
      valor: Number(registro?.valor) || 0,
      data_inicio: registro?.data_inicio || '',
      data_fim: registro?.data_fim || '',
      ...(isContrato ? {
        tipo_contrato: String(registro?.tipo_contrato || 'principal').trim().toLowerCase(),
        texto_contrato: String(registro?.texto_contrato || '').trim(),
        faturamento_direto: Number(registro?.faturamento_direto) || 0,
        aditivo_ref: registro?.aditivo_ref ? Number(registro?.aditivo_ref) : null,
      } : {}),
      created_at: new Date().toISOString(),
    };

    setData(prev => ({
      ...prev,
      [collectionKey]: [...(prev[collectionKey] || []), novoRegistro],
    }));

    return novoRegistro;
  };

  const updateRegistroObra = (collectionKey, id, updates) => {
    const targetId = Number(id);
    const isContrato = collectionKey === 'contratos';
    setData(prev => ({
      ...prev,
      [collectionKey]: (prev[collectionKey] || []).map(item => {
        if (item.id !== targetId) return item;
        const obraIdUpdate = Number(updates?.obra_id);
        const obraIdFinal = prev.obras.some((obra) => obra.id === obraIdUpdate)
          ? obraIdUpdate
          : item.obra_id;
        return {
          ...item,
          ...updates,
          obra_id: obraIdFinal,
          nome: String(updates?.nome ?? item.nome).trim(),
          status: String(updates?.status ?? item.status).trim(),
          descricao: String(updates?.descricao ?? item.descricao).trim(),
          responsavel: String(updates?.responsavel ?? item.responsavel).trim(),
          empresa: String(updates?.empresa ?? item.empresa).trim(),
          valor: Number(updates?.valor ?? item.valor) || 0,
          data_inicio: updates?.data_inicio ?? item.data_inicio,
          data_fim: updates?.data_fim ?? item.data_fim,
          ...(isContrato ? {
            tipo_contrato: String(updates?.tipo_contrato ?? item.tipo_contrato ?? 'principal').trim().toLowerCase(),
            texto_contrato: String(updates?.texto_contrato ?? item.texto_contrato ?? '').trim(),
            faturamento_direto: Number(updates?.faturamento_direto ?? item.faturamento_direto) || 0,
            aditivo_ref: (updates?.aditivo_ref ?? item.aditivo_ref) ? Number(updates?.aditivo_ref ?? item.aditivo_ref) : null,
          } : {}),
        };
      }),
    }));
  };

  const deleteRegistroObra = (collectionKey, id) => {
    const targetId = Number(id);
    setData(prev => ({
      ...prev,
      [collectionKey]: (prev[collectionKey] || []).filter(item => item.id !== targetId),
    }));
  };

  const addContrato = (payload) => addRegistroObra('contratos', payload);
  const updateContrato = (id, payload) => updateRegistroObra('contratos', id, payload);
  const deleteContrato = (id) => deleteRegistroObra('contratos', id);

  const addEquipe = (payload) => addRegistroObra('equipe', payload);
  const updateEquipe = (id, payload) => updateRegistroObra('equipe', id, payload);
  const deleteEquipe = (id) => deleteRegistroObra('equipe', id);

  const upsertEfetivoRegistro = (payload) => {
    const colaboradorId = Number(payload?.colaborador_id);
    const colaboradorUid = String(payload?.colaborador_uid || '').trim().toLowerCase();
    const colaboradorMatricula = String(payload?.colaborador_matricula || '').trim();
    const colaboradorNome = String(payload?.colaborador_nome || '').trim();
    const dataRef = String(payload?.data || '').trim();

    if (!colaboradorId) {
      throw new Error('Colaborador é obrigatório para registrar efetivo');
    }

    if (!dataRef) {
      throw new Error('Data é obrigatória para registrar efetivo');
    }

    let result = null;

    setData((prev) => {
      const list = prev.efetivo_registros || [];
      const existing = list.find((item) => (
        Number(item.obra_id) === Number(obraAtivaId)
        && String(item.data || '') === dataRef
        && (
          (colaboradorUid && String(item.colaborador_uid || '').trim().toLowerCase() === colaboradorUid)
          || (
            !colaboradorUid
            && Number(item.colaborador_id) === colaboradorId
          )
        )
      ));

      const basePayload = {
        colaborador_id: colaboradorId,
        colaborador_uid: colaboradorUid,
        colaborador_matricula: colaboradorMatricula,
        colaborador_nome: colaboradorNome,
        data: dataRef,
        status: String(payload?.status || 'presente').trim().toLowerCase(),
        entrada_inicio: String(payload?.entrada_inicio || '').trim(),
        saida_almoco: String(payload?.saida_almoco || '').trim(),
        retorno_almoco: String(payload?.retorno_almoco || '').trim(),
        saida_fim: String(payload?.saida_fim || '').trim(),
        observacao: String(payload?.observacao || '').trim(),
        updated_at: new Date().toISOString(),
      };

      if (existing) {
        result = { ...existing, ...basePayload };
        return {
          ...prev,
          efetivo_registros: list.map((item) => (item.id === existing.id ? result : item)),
        };
      }

      result = {
        id: Math.max(...list.map((item) => item.id), 0) + 1,
        obra_id: obraAtivaId,
        created_at: new Date().toISOString(),
        ...basePayload,
      };

      return {
        ...prev,
        efetivo_registros: [...list, result],
      };
    });

    return result;
  };

  const deleteEfetivoRegistro = (id) => {
    const targetId = Number(id);
    setData((prev) => ({
      ...prev,
      efetivo_registros: (prev.efetivo_registros || []).filter((item) => item.id !== targetId),
    }));
  };

  const addRecurso = (payload) => addRegistroObra('recursos', payload);
  const updateRecurso = (id, payload) => updateRegistroObra('recursos', id, payload);
  const deleteRecurso = (id) => deleteRegistroObra('recursos', id);

  const addTerceiro = (payload) => addRegistroObra('terceiros', payload);
  const updateTerceiro = (id, payload) => updateRegistroObra('terceiros', id, payload);
  const deleteTerceiro = (id) => deleteRegistroObra('terceiros', id);

  const addMedicao = (payload) => addRegistroObra('medicoes', payload);
  const updateMedicao = (id, payload) => updateRegistroObra('medicoes', id, payload);
  const deleteMedicao = (id) => deleteRegistroObra('medicoes', id);

  const addCronograma = (payload) => addRegistroObra('cronograma', payload);
  const updateCronograma = (id, payload) => updateRegistroObra('cronograma', id, payload);
  const deleteCronograma = (id) => deleteRegistroObra('cronograma', id);

  // Estatísticas
  const getEstatisticas = () => {
    const totalProdutos = produtosObra.length;
    const totalValor = produtosObra.reduce((sum, p) => sum + (p.quantidade * p.preco), 0);
    const entradAsHoje = movimentacoesObra
      .filter(m => {
        const today = new Date();
        const movDate = new Date(m.data);
        return m.tipo === 'entrada' && 
               movDate.toDateString() === today.toDateString();
      })
      .reduce((sum, m) => sum + m.quantidade, 0);

    const saidasHoje = movimentacoesObra
      .filter(m => {
        const today = new Date();
        const movDate = new Date(m.data);
        return m.tipo === 'saida' && 
               movDate.toDateString() === today.toDateString();
      })
      .reduce((sum, m) => sum + m.quantidade, 0);

    const produtosComBaixoEstoque = produtosObra.filter(p => p.quantidade <= p.minimo).length;

    return {
      totalProdutos,
      totalValor,
      entradAsHoje,
      saidasHoje,
      produtosComBaixoEstoque
    };
  };

  // Gráficos
  const getDadosGraficoMovimentacoes = (dias = 7) => {
    const labels = [];
    const entradas = [];
    const saidas = [];

    for (let i = dias - 1; i >= 0; i--) {
      const data_ref = new Date();
      data_ref.setDate(data_ref.getDate() - i);
      const dateStr = data_ref.toLocaleDateString('pt-BR', { month: 'short', day: 'numeric' });
      labels.push(dateStr);

      const dayMovements = movimentacoesObra.filter(m => {
        const movDate = new Date(m.data);
        return movDate.toDateString() === data_ref.toDateString();
      });

      entradas.push(dayMovements.filter(m => m.tipo === 'entrada').reduce((s, m) => s + m.quantidade, 0));
      saidas.push(dayMovements.filter(m => m.tipo === 'saida').reduce((s, m) => s + m.quantidade, 0));
    }

    return { labels, entradas, saidas };
  };

  const getDadosCategoriasEstoque = () => {
    const categorias = {};
    produtosObra.forEach(p => {
      if (!categorias[p.categoria]) {
        categorias[p.categoria] = 0;
      }
      categorias[p.categoria] += p.quantidade;
    });

    return {
      labels: Object.keys(categorias),
      data: Object.values(categorias)
    };
  };

  const value = {
    // Dados
    produtos: produtosObra,
    equipamentos: equipamentosObra,
    movimentacoes: movimentacoesObra,
    movimentacoes_equipamentos: movimentacoesEquipamentosObra,
    manutencoes_equipamentos: manutencoesEquipamentosObra,
    orcamentos: orcamentosObra,
    contratos: contratosObra,
    equipe: equipeObra,
    efetivo_registros: efetivoRegistrosObra,
    recursos: recursosObra,
    terceiros: terceirosObra,
    medicoes: medicoesObra,
    cronograma: cronogramaObra,
    all_produtos: data.produtos,
    all_equipamentos: data.equipamentos,
    all_movimentacoes: data.movimentacoes,
    all_movimentacoes_equipamentos: data.movimentacoes_equipamentos,
    all_manutencoes_equipamentos: data.manutencoes_equipamentos,
    all_orcamentos: data.orcamentos,
    all_contratos: data.contratos,
    all_medicoes: data.medicoes,
    obras: data.obras,
    obraAtivaId,
    obraAtiva: data.obras.find(o => o.id === obraAtivaId) || null,
    setObraAtiva,
    addObra,
    updateObra,
    deleteObra,

    // Produtos
    addProduto,
    addProdutosBulk,
    updateProduto,
    deleteProduto,
    deleteProdutosBulk,
    getProduto,

    // Equipamentos
    addEquipamento,
    addEquipamentosBulk,
    updateEquipamento,
    deleteEquipamento,
    deleteEquipamentosBulk,
    getEquipamento,

    // Movimentações
    addMovimentacao,
    acceptTransferenciaMaterialFilial,
    rejectTransferenciaMaterialFilial,
    addRetornoObraFilial,
    acceptRetornoObraFilial,
    rejectRetornoObraFilial,
    getMovimentacoesProduto,
    addMovimentacaoEquipamento,
    addTransferenciaEquipamentoFilial,
    acceptTransferenciaEquipamentoFilial,
    rejectTransferenciaEquipamentoFilial,
    getMovimentacoesEquipamento,
    upsertManutencaoEquipamento,
    getManutencaoEquipamento,

    // Orçamentos
    addOrcamento,
    deleteOrcamento,
    updateOrcamento,

    // Gestão da Obra
    addContrato,
    updateContrato,
    deleteContrato,
    addEquipe,
    updateEquipe,
    deleteEquipe,
    upsertEfetivoRegistro,
    deleteEfetivoRegistro,
    addRecurso,
    updateRecurso,
    deleteRecurso,
    addTerceiro,
    updateTerceiro,
    deleteTerceiro,
    addMedicao,
    updateMedicao,
    deleteMedicao,
    addCronograma,
    updateCronograma,
    deleteCronograma,

    // Estatísticas
    getEstatisticas,
    getDadosGraficoMovimentacoes,
    getDadosCategoriasEstoque,

    // Reset (para testes)
    resetData: () => setData(INITIAL_DATA),

    // Sincronização/offline
    syncState,
    forceSyncNow,
    maxTotalItems: MAX_TOTAL_ITEMS,
  };

  return (
    <DataContext.Provider value={value}>
      {children}
    </DataContext.Provider>
  );
}

export function useDataContext() {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useDataContext deve ser usado dentro de DataContextProvider');
  }
  return context;
}

export { DataContextProvider };
