import React, { useEffect, useMemo, useState, useTransition, lazy, Suspense, Component } from 'react';
import './App.css';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import { DataContextProvider } from './context/DataContext';
import { AuthProvider, useAuthContext } from './context/AuthContext';
// Páginas críticas carregadas diretamente
import Login from './pages/Login';
import ModuleSelection from './pages/ModuleSelection';

// Error Boundary Component
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
    this.setState({
      error: error,
      errorInfo: errorInfo
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100vh',
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          color: 'white',
          padding: '20px'
        }}>
          <div style={{ maxWidth: '600px', textAlign: 'center' }}>
            <h1 style={{ marginBottom: '20px' }}>⚠️ Erro no Aplicativo</h1>
            <p style={{ marginBottom: '20px', fontSize: '18px' }}>
              Ocorreu um erro ao carregar a página
            </p>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                onClick={() => window.location.reload()}
                style={{
                  padding: '12px 24px',
                  background: '#fff',
                  color: '#667eea',
                  border: 'none',
                  borderRadius: '5px',
                  cursor: 'pointer',
                  fontSize: '16px',
                  fontWeight: 'bold'
                }}
              >
                Recarregar
              </button>
              <button
                onClick={() => window.location.href = '/limpar-cache.html'}
                style={{
                  padding: '12px 24px',
                  background: 'rgba(255,255,255,0.2)',
                  color: '#fff',
                  border: '1px solid #fff',
                  borderRadius: '5px',
                  cursor: 'pointer',
                  fontSize: '16px'
                }}
              >
                Limpar Cache
              </button>
            </div>
            <details style={{
              marginTop: '20px',
              textAlign: 'left',
              background: 'rgba(0,0,0,0.2)',
              padding: '15px',
              borderRadius: '5px'
            }}>
              <summary style={{ cursor: 'pointer', fontWeight: 'bold' }}>Detalhes técnicos</summary>
              <pre style={{
                marginTop: '10px',
                whiteSpace: 'pre-wrap',
                wordWrap: 'break-word',
                fontSize: '13px',
                fontFamily: 'monospace'
              }}>
                {this.state.error && this.state.error.toString()}
                {this.state.errorInfo && this.state.errorInfo.componentStack}
              </pre>
            </details>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// Lazy loading de páginas secundárias para melhor performance
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Products = lazy(() => import('./pages/Products'));
const Stock = lazy(() => import('./pages/Stock'));
const Movements = lazy(() => import('./pages/Movements'));
const Equipment = lazy(() => import('./pages/Equipment'));
const Reports = lazy(() => import('./pages/Reports'));
const AdminWorks = lazy(() => import('./pages/AdminWorks'));
const AdminUsers = lazy(() => import('./pages/AdminUsers'));
const AdminBudget = lazy(() => import('./pages/AdminBudget'));
const Contracts = lazy(() => import('./pages/Contracts'));
const TeamManagement = lazy(() => import('./pages/TeamManagement'));
const ResourceManagement = lazy(() => import('./pages/ResourceManagement'));
const ThirdParties = lazy(() => import('./pages/ThirdParties'));
const Measurements = lazy(() => import('./pages/Measurements'));
const Schedule = lazy(() => import('./pages/Schedule'));
const Settings = lazy(() => import('./pages/Settings'));
const UserManagement = lazy(() => import('./pages/UserManagement'));
const PrintSettings = lazy(() => import('./pages/PrintSettings'));
const QualityControl = lazy(() => import('./pages/QualityControl'));
const RDO = lazy(() => import('./pages/RDO_NEW'));
const Proposals = lazy(() => import('./pages/Proposals'));
const Maintenance = lazy(() => import('./pages/Maintenance'));

const MENU_ALMOXARIFE = [
  { id: 'dashboard', label: 'Dashboard', icon: '📊', permission: 'dashboard' },
  { id: 'products', label: 'Material/Equipamento', icon: '📦', permission: 'products' },
  { id: 'stock', label: 'Estoque', icon: '📈', permission: 'stock' },
  { id: 'movements', label: 'Movimentações', icon: '↔️', permission: 'movements' },
  { id: 'equipment', label: 'Ferramentas', icon: '🛠️', permission: 'equipment' },
  { id: 'reports', label: 'Relatórios', icon: '📋', permission: 'reports' },
];

const MENU_FILIAL = [
  { id: 'filial-stock-general', label: 'Estoque Geral da Empresa', icon: '🏢', permission: 'stock' },
  { id: 'filial-tools', label: 'Ferramentas', icon: '🛠️', permission: 'equipment' },
  { id: 'filial-materials', label: 'Materiais', icon: '📦', permission: 'products' },
  { id: 'filial-returns', label: 'Materiais de Retorno de Obra', icon: '🔁', permission: 'movements' },
  { id: 'filial-transfer-materials', label: 'Transferência de Materiais', icon: '↔️', permission: 'movements' },
  { id: 'filial-transfer-tools', label: 'Transferência de Equipamentos', icon: '🚚', permission: 'equipment' },
  { id: 'filial-maintenance', label: 'Manutenção', icon: '🧰', permission: 'equipment' },
];

const MENU_GESTOR = [
  { id: 'contracts', label: 'Contrato', icon: '📄', permission: 'contracts' },
  { id: 'budget', label: 'Orçamento', icon: '🧾', permission: 'adminBudget' },
  { id: 'team-management', label: 'Gestão de Equipe', icon: '👷', permission: 'teamManagement' },
  { id: 'resource-management', label: 'Gestão de Recursos', icon: '🧰', permission: 'resourceManagement' },
  { id: 'third-parties', label: 'Terceiros', icon: '🤝', permission: 'thirdParties' },
  { id: 'measurement', label: 'Medição', icon: '📐', permission: 'measurement' },
  { id: 'stock', label: 'Estoque', icon: '📦', permission: 'stock' },
  { id: 'schedule', label: 'Cronograma', icon: '🗓️', permission: 'schedule' },
  { id: 'dashboard', label: 'Dashboard', icon: '📊', permission: 'dashboard' },
];

const MENU_ADMINISTRATIVO = [
  { id: 'dashboard', label: 'Dashboard', icon: '📊', permission: 'dashboard' },
  { id: 'employees', label: 'Funcionários', icon: '👤', permission: 'dashboard' },
  { id: 'payroll', label: 'Folha de Pagamento', icon: '💰', permission: 'dashboard' },
  { id: 'attendance', label: 'Controle de Ponto', icon: '⏰', permission: 'dashboard' },
  { id: 'vacation', label: 'Férias e Afastamentos', icon: '🏖️', permission: 'dashboard' },
  { id: 'documents', label: 'Documentação', icon: '📄', permission: 'dashboard' },
  { id: 'benefits', label: 'Benefícios', icon: '🎁', permission: 'dashboard' },
  { id: 'reports', label: 'Relatórios', icon: '📋', permission: 'reports' },
];

const MENU_DIRETORIA = [
  { id: 'dashboard', label: 'Dashboard Executivo', icon: '📊', permission: 'dashboard' },
  { id: 'kpis', label: 'Indicadores KPI', icon: '📈', permission: 'dashboard' },
  { id: 'financial', label: 'Análise Financeira', icon: '💹', permission: 'dashboard' },
  { id: 'strategic', label: 'Planejamento Estratégico', icon: '🎯', permission: 'dashboard' },
  { id: 'reports', label: 'Relatórios Gerenciais', icon: '📋', permission: 'reports' },
  { id: 'goals', label: 'Controle de Metas', icon: '🏆', permission: 'dashboard' },
];

const MENU_SUPRIMENTOS = [
  { id: 'dashboard', label: 'Dashboard', icon: '📊', permission: 'dashboard' },
  { id: 'purchases', label: 'Controle de Compras', icon: '🛒', permission: 'dashboard' },
  { id: 'suppliers', label: 'Fornecedores', icon: '🏭', permission: 'dashboard' },
  { id: 'quotations', label: 'Cotações', icon: '💳', permission: 'dashboard' },
  { id: 'orders', label: 'Pedidos de Compra', icon: '📝', permission: 'dashboard' },
  { id: 'receiving', label: 'Recebimento', icon: '📥', permission: 'dashboard' },
  { id: 'stock', label: 'Gestão de Estoque', icon: '📦', permission: 'stock' },
  { id: 'reports', label: 'Relatórios', icon: '📋', permission: 'reports' },
];

const MENU_COMERCIAL = [
  { id: 'dashboard', label: 'Dashboard', icon: '📊', permission: 'dashboard' },
  { id: 'proposals', label: 'Propostas', icon: '📄', permission: 'dashboard' },
  { id: 'budgets', label: 'Orçamentos', icon: '💰', permission: 'adminBudget' },
  { id: 'clients', label: 'Clientes', icon: '👥', permission: 'dashboard' },
  { id: 'admin-works', label: 'Obras', icon: '🏗️', permission: 'adminWorks' },
  { id: 'pipeline', label: 'Pipeline de Vendas', icon: '📈', permission: 'dashboard' },
  { id: 'contracts', label: 'Contratos', icon: '📋', permission: 'contracts' },
  { id: 'viability', label: 'Análise de Viabilidade', icon: '🔍', permission: 'dashboard' },
  { id: 'reports', label: 'Relatórios', icon: '📋', permission: 'reports' },
];

const MENU_PLANEJAMENTO = [
  { id: 'dashboard', label: 'Dashboard', icon: '📊', permission: 'dashboard' },
  { id: 'schedule', label: 'Cronogramas', icon: '📅', permission: 'schedule' },
  { id: 'projects', label: 'Gestão de Projetos', icon: '🏗️', permission: 'dashboard' },
  { id: 'resources', label: 'Alocação de Recursos', icon: '🧰', permission: 'resourceManagement' },
  { id: 'deadlines', label: 'Controle de Prazos', icon: '⏱️', permission: 'dashboard' },
  { id: 'costs', label: 'Análise de Custos', icon: '💹', permission: 'dashboard' },
  { id: 'reports', label: 'Relatórios de Progresso', icon: '📋', permission: 'reports' },
];

const MENU_SEGURANCA = [
  { id: 'dashboard', label: 'Dashboard', icon: '📊', permission: 'dashboard' },
  { id: 'epi', label: 'Controle de EPIs', icon: '🦺', permission: 'dashboard' },
  { id: 'accidents', label: 'Registros de Acidentes', icon: '⚠️', permission: 'dashboard' },
  { id: 'training', label: 'Treinamentos', icon: '📚', permission: 'dashboard' },
  { id: 'inspections', label: 'Inspeções', icon: '🔍', permission: 'dashboard' },
  { id: 'documentation', label: 'Documentação SST', icon: '📄', permission: 'dashboard' },
  { id: 'risks', label: 'Análise de Riscos', icon: '⚡', permission: 'dashboard' },
  { id: 'reports', label: 'Relatórios', icon: '📋', permission: 'reports' },
];

const MENU_QUALIDADE = [
  { id: 'quality-control', label: 'Controle de Qualidade', icon: '✅', permission: 'dashboard' },
  { id: 'rdo', label: 'RDO - Diário de Obra', icon: '📝✏️', permission: 'dashboard' },
  { id: 'inspections', label: 'Inspeções', icon: '📋', permission: 'dashboard' },
  { id: 'nonconformities', label: 'Não-Conformidades', icon: '⚠️', permission: 'dashboard' },
  { id: 'databook', label: 'Databook', icon: '📁', permission: 'dashboard' },
  { id: 'quality-plan', label: 'Plano de Qualidade', icon: '📝', permission: 'dashboard' },
  { id: 'tests', label: 'Ensaios e Testes', icon: '🔬', permission: 'dashboard' },
  { id: 'certificates', label: 'Certificados', icon: '📜', permission: 'dashboard' },
  { id: 'reports', label: 'Relatórios', icon: '📋', permission: 'reports' },
];

const MENU_CONFIGURACOES = [
  { id: 'dashboard', label: 'Painel de Configurações', icon: '⚙️', permission: 'dashboard' },
  { id: 'admin-users', label: 'Gerenciar Usuários', icon: '👥', permission: 'adminUsers' },
  { id: 'permissions', label: 'Permissões de Acesso', icon: '🔐', permission: 'adminUsers' },
  { id: 'print-settings', label: 'Configurar Impressões', icon: '🖨️', permission: 'dashboard' },
  { id: 'general', label: 'Configurações Gerais', icon: '⚙️', permission: 'dashboard' },
  { id: 'backup', label: 'Backup e Restauração', icon: '💾', permission: 'adminUsers' },
  { id: 'notifications', label: 'Notificações', icon: '🔔', permission: 'dashboard' },
  { id: 'logs', label: 'Logs e Auditoria', icon: '📜', permission: 'adminUsers' },
  { id: 'integrations', label: 'Integrações', icon: '🔗', permission: 'dashboard' },
];

function AppContent() {
  const { isAuthenticated, hasPermission } = useAuthContext();
  const [currentArea, setCurrentArea] = useState(null); // null significa nenhum módulo selecionado
  const [currentPage, setCurrentPage] = useState('dashboard');
  const [, startTransition] = useTransition();

  const handlePageChange = (nextPage) => {
    startTransition(() => {
      setCurrentPage(nextPage);
    });
  };

  const handleModuleSelection = (moduleId) => {
    setCurrentArea(moduleId);
    setCurrentPage('dashboard'); // Volta para dashboard ao trocar de módulo
  };

  const allowedMenu = useMemo(() => {
    if (!isAuthenticated || !currentArea) return [];
    
    let baseMenu;
    switch(currentArea) {
      case 'gestor':
        baseMenu = MENU_GESTOR;
        break;
      case 'almoxarife':
        baseMenu = MENU_ALMOXARIFE;
        break;
      case 'filial':
        baseMenu = MENU_FILIAL;
        break;
      case 'administrativo':
        baseMenu = MENU_ADMINISTRATIVO;
        break;
      case 'diretoria':
        baseMenu = MENU_DIRETORIA;
        break;
      case 'suprimentos':
        baseMenu = MENU_SUPRIMENTOS;
        break;
      case 'comercial':
        baseMenu = MENU_COMERCIAL;
        break;
      case 'planejamento':
        baseMenu = MENU_PLANEJAMENTO;
        break;
      case 'seguranca':
        baseMenu = MENU_SEGURANCA;
        break;
      case 'qualidade':
        baseMenu = MENU_QUALIDADE;
        break;
      case 'configuracoes':
        baseMenu = MENU_CONFIGURACOES;
        break;
      default:
        baseMenu = MENU_ALMOXARIFE;
    }
    
    return baseMenu;
  }, [isAuthenticated, hasPermission, currentArea]);

  useEffect(() => {
    if (!isAuthenticated || !currentArea) return;
    const hasCurrent = allowedMenu.some(item => item.id === currentPage);
    if (!hasCurrent) {
      setCurrentPage(allowedMenu[0]?.id || 'dashboard');
    }
  }, [isAuthenticated, allowedMenu, currentPage, currentArea]);

  // Reset module selection on logout
  useEffect(() => {
    if (!isAuthenticated) {
      setCurrentArea(null);
      setCurrentPage('dashboard');
    }
  }, [isAuthenticated]);

  if (!isAuthenticated) {
    return <Login />;
  }

  // Se autenticado mas sem módulo selecionado, mostra a tela de seleção
  if (!currentArea) {
    return <ModuleSelection onSelectModule={handleModuleSelection} />;
  }

  const renderPage = () => {
    switch (currentPage) {
      case 'filial-stock-general':
        return <Stock mode="filial" />;
      case 'filial-tools':
        return <Equipment mode="filial" />;
      case 'filial-transfer-tools':
        return <Equipment mode="filial-transfer-tools" />;
      case 'filial-materials':
        return <Products mode="filial" />;
      case 'filial-returns':
        return <Movements mode="filial-returns" />;
      case 'filial-transfer-materials':
        return <Movements mode="filial-transfer-materials" />;
      case 'filial-maintenance':
        return <Maintenance mode="filial" />;
      case 'contracts':
        return <Contracts />;
      case 'proposals':
        return <Proposals />;
      case 'budget':
      case 'budgets':
        return <AdminBudget />;
      case 'team-management':
        return <TeamManagement />;
      case 'resource-management':
        return <ResourceManagement />;
      case 'third-parties':
        return <ThirdParties />;
      case 'measurement':
        return <Measurements />;
      case 'dashboard':
        return <Dashboard />;
      case 'stock':
        return <Stock />;
      case 'products':
        return <Products />;
      case 'movements':
        return <Movements />;
      case 'equipment':
        return <Equipment />;
      case 'reports':
        return <Reports />;
      case 'schedule':
        return <Schedule />;
      case 'admin-budget':
        return <AdminBudget />;
      case 'admin-works':
        return <AdminWorks />;
      case 'admin-users':
        return <AdminUsers />;
      case 'users':
        return <UserManagement />;
      case 'print-settings':
        return <PrintSettings />;
      case 'rdo':
        return <RDO />;
      case 'quality-control':
      case 'inspections':
      case 'nonconformities':
      case 'databook':
      case 'quality-plan':
      case 'tests':
      case 'certificates':
        return <QualityControl />;
      case 'permissions':
      case 'general':
      case 'backup':
      case 'notifications':
      case 'logs':
      case 'integrations':
        return <Settings />;
      default:
        return <Dashboard />;
    }
  };

  return (
    <div className="app-container">
      <Header areaMode={currentArea} />
      <div className="app-body">
        <Sidebar
          currentPage={currentPage}
          onPageChange={handlePageChange}
          menuItems={allowedMenu}
          areaMode={currentArea}
          onAreaChange={setCurrentArea}
          onBackToSelection={() => setCurrentArea(null)}
        />
        <main className="content">
          <Suspense fallback={
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              fontSize: '18px',
              color: '#667eea'
            }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{
                  width: '40px',
                  height: '40px',
                  border: '4px solid rgba(102, 126, 234, 0.3)',
                  borderTop: '4px solid #667eea',
                  borderRadius: '50%',
                  animation: 'spin 1s linear infinite',
                  margin: '0 auto 15px'
                }}></div>
                <div>Carregando...</div>
              </div>
            </div>
          }>
            {renderPage()}
          </Suspense>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <DataContextProvider>
          <AppContent />
        </DataContextProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
