import React from 'react';
import './ModuleSelection.css';
import logoSvg from '../assets/logo.svg';
import { useAuthContext } from '../context/AuthContext';

/* Mapeia cada módulo à sua chave de permissão exclusiva. */
const MODULE_PERMISSIONS = {
  almoxarife:     ['mod_almoxarife'],
  filial:         ['mod_almoxarife'],
  gestor:         ['mod_gestor'],
  administrativo: ['mod_administrativo'],
  diretoria:      ['mod_diretoria'],
  suprimentos:    ['mod_suprimentos'],
  comercial:      ['mod_comercial'],
  planejamento:   ['mod_planejamento'],
  seguranca:      ['mod_seguranca'],
  qualidade:      ['mod_qualidade'],
  configuracoes:  ['mod_configuracoes'],
};

export default function ModuleSelection({ onSelectModule }) {
  const { user, logout, hasPermission } = useAuthContext();

  /* Verifica se o usuário tem pelo menos 1 permissão do módulo */
  const canAccessModule = (moduleId) => {
    const keys = MODULE_PERMISSIONS[moduleId];
    if (!keys) return true; // módulo sem restrição
    return keys.some(k => hasPermission(k));
  };

  const buildModules = (import.meta.env.VITE_BUILD_MODULES || '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  const modules = [
    {
      id: 'almoxarife',
      title: 'Almoxarifado',
      icon: '📦',
      description: 'Gestão de estoque, produtos, materiais e equipamentos',
      features: [
        'Controle de Estoque',
        'Cadastro de Produtos',
        'Movimentações',
        'Ferramentas',
        'Relatórios',
        'Dashboard'
      ],
      color: '#112b4a'
    },
    {
      id: 'filial',
      title: 'Filial',
      icon: '🏢',
      description: 'Controle de estoque geral da empresa e operações entre obras',
      features: [
        'Estoque Geral da Empresa',
        'Ferramentas',
        'Materiais',
        'Materiais de Retorno de Obra',
        'Transferência de Materiais',
        'Transferência de Equipamentos'
      ],
      color: '#0f766e'
    },
    {
      id: 'gestor',
      title: 'Gestor de Obra',
      icon: '🏗️',
      description: 'Gestão completa de obras, equipes e recursos',
      features: [
        'Contratos',
        'Orçamento',
        'Gestão de Equipe',
        'Gestão de Recursos',
        'Medição',
        'Cronograma'
      ],
      color: '#3b82f6'
    },
    {
      id: 'administrativo',
      title: 'Administrativo / RH',
      icon: '👥',
      description: 'Gestão administrativa e recursos humanos',
      features: [
        'Funcionários',
        'Folha de Pagamento',
        'Ponto',
        'Férias',
        'Documentação',
        'Benefícios'
      ],
      color: '#10b981'
    },
    {
      id: 'diretoria',
      title: 'Diretoria e Gerência',
      icon: '💼',
      description: 'Gestão estratégica e tomada de decisões',
      features: [
        'Dashboard Executivo',
        'KPIs',
        'Análise Financeira',
        'Planejamento',
        'Relatórios',
        'Metas'
      ],
      color: '#6366f1'
    },
    {
      id: 'suprimentos',
      title: 'Suprimentos',
      icon: '🚚',
      description: 'Gestão de compras, fornecedores e logística',
      features: [
        'Compras',
        'Fornecedores',
        'Cotações',
        'Pedidos',
        'Recebimento',
        'Estoque'
      ],
      color: '#f59e0b'
    },
    {
      id: 'comercial',
      title: 'Comercial e Orçamentos',
      icon: '💰',
      description: 'Gestão comercial e elaboração de orçamentos',
      features: [
        'Propostas',
        'Orçamentos',
        'Clientes',
        'Pipeline',
        'Contratos',
        'Viabilidade'
      ],
      color: '#ef4444'
    },
    {
      id: 'planejamento',
      title: 'Planejamento',
      icon: '📊',
      description: 'Planejamento e controle de projetos',
      features: [
        'Cronogramas',
        'Projetos',
        'Recursos',
        'Prazos',
        'Custos',
        'Progresso'
      ],
      color: '#0ea5e9'
    },
    {
      id: 'seguranca',
      title: 'Segurança do Trabalho',
      icon: '🦺',
      description: 'Gestão de segurança, saúde e meio ambiente',
      features: [
        'EPIs',
        'Acidentes',
        'Treinamentos',
        'Inspeções',
        'Documentação SST',
        'Riscos'
      ],
      color: '#22c55e'
    },
    {
      id: 'qualidade',
      title: 'Qualidade',
      icon: '✅',
      description: 'Controle de qualidade e databook da obra',
      features: [
        'Inspeções',
        'Não-Conformidades',
        'Databook',
        'Plano de Qualidade',
        'Ensaios',
        'Certificados'
      ],
      color: '#8b5cf6'
    },
    {
      id: 'configuracoes',
      title: 'Configurações',
      icon: '⚙️',
      description: 'Administração e configurações do sistema',
      features: [
        'Usuários',
        'Permissões',
        'Impressões',
        'Backup',
        'Logs',
        'Integrações'
      ],
      color: '#64748b'
    }
  ];

  const moduleAliasMap = {
    almoxarifado: ['almoxarife', 'configuracoes'],
    almoxarife: ['almoxarife'],
    filial: ['filial'],
    configuracoes: ['configuracoes']
  };

  const allowedModuleIds = buildModules.length
    ? [...new Set(buildModules.flatMap((item) => moduleAliasMap[item] || [item]))]
    : null;

  const visibleModules = allowedModuleIds
    ? modules.filter((module) => allowedModuleIds.includes(module.id))
    : modules;

  return (
    <div className="module-selection-page">
      <div className="module-selection-header">
        <div className="module-brand">
          <img src={logoSvg} alt="Stock PRO" className="module-logo" />
          <h1 className="module-brand-title">
            <span>Stock</span>
            <span className="pro-text">PRO</span>
          </h1>
        </div>
        <div className="user-info">
          <span className="welcome-text">Bem-vindo, <strong>{user?.name || user?.username}</strong>!</span>
          <button onClick={logout} className="btn-logout" title="Sair">
            🚪 Sair
          </button>
        </div>
      </div>

      <div className="module-selection-content">
        <div className="selection-intro">
          <h2>Selecione o Módulo</h2>
          <p>Escolha qual área do sistema você deseja acessar</p>
        </div>

        <div className="modules-grid">
          {visibleModules.map((module) => {
            const allowed = canAccessModule(module.id);
            return (
              <div
                key={module.id}
                className={`module-card${allowed ? '' : ' module-locked'}`}
                onClick={() => allowed && onSelectModule(module.id)}
                style={{ '--module-color': allowed ? module.color : '#94a3b8' }}
                title={allowed ? '' : 'Você não tem permissão para acessar este módulo'}
              >
                <div className="module-card-header">
                  <div className="module-icon">{allowed ? module.icon : '🔒'}</div>
                  <h3 className="module-title">{module.title}</h3>
                </div>
                
                <p className="module-description">{module.description}</p>
                
                <div className="module-features">
                  <h4>Funcionalidades:</h4>
                  <ul>
                    {module.features.map((feature, index) => (
                      <li key={index}>
                        <span className="feature-check">✓</span>
                        {feature}
                      </li>
                    ))}
                  </ul>
                </div>
                
                <button className="btn-select-module" disabled={!allowed}>
                  {allowed ? `Acessar ${module.title}` : '🔒 Sem Permissão'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="module-selection-footer">
        <p>Stock PRO © 2026 - Sistema de Controle de Estoque e Gestão de Obras</p>
      </div>
    </div>
  );
}
