import React from 'react';
import './Sidebar.css';

const DEFAULT_MENU_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: '📊' },
  { id: 'products', label: 'Material/Equipamento', icon: '📦' },
  { id: 'stock', label: 'Lista de Estoque', icon: '📈' },
  { id: 'movements', label: 'Movimentações', icon: '↔️' },
  { id: 'equipment', label: 'Equipamentos', icon: '🛠️' },
  { id: 'reports', label: 'Relatórios', icon: '📋' },
];

function Sidebar({ currentPage, onPageChange, menuItems = DEFAULT_MENU_ITEMS, areaMode = 'almoxarife', onAreaChange, onBackToSelection }) {
  const modulesMap = {
    'almoxarife': { title: 'Almoxarifado', icon: '📦' },
    'filial': { title: 'Filial', icon: '🏢' },
    'gestor': { title: 'Gestor de Obra', icon: '🏗️' },
    'administrativo': { title: 'Administrativo / RH', icon: '👥' },
    'diretoria': { title: 'Diretoria e Gerência', icon: '💼' },
    'suprimentos': { title: 'Suprimentos', icon: '🚚' },
    'comercial': { title: 'Comercial e Orçamentos', icon: '💰' },
    'planejamento': { title: 'Planejamento', icon: '📊' },
    'seguranca': { title: 'Segurança do Trabalho', icon: '🦺' },
    'qualidade': { title: 'Qualidade', icon: '✅' },
    'configuracoes': { title: 'Configurações', icon: '⚙️' }
  };

  const currentModule = modulesMap[areaMode] || modulesMap['almoxarife'];
  const areaTitle = currentModule.title;
  const areaIcon = currentModule.icon;

  return (
    <aside className="sidebar">
      <div className="sidebar-area-switch">
        <div className="current-area-display">
          <span className="area-icon">{areaIcon}</span>
          <span className="area-name">{areaTitle}</span>
        </div>
        {onBackToSelection && (
          <button
            className="btn-change-module"
            onClick={onBackToSelection}
            title="Voltar à seleção de módulos"
          >
            ⬅️ Trocar Módulo
          </button>
        )}
      </div>

      <nav className="sidebar-nav">
        {menuItems.map(item => (
          <button
            key={item.id}
            className={`nav-item ${currentPage === item.id ? 'active' : ''}`}
            onClick={() => onPageChange(item.id)}
            title={item.label}
          >
            <span className="nav-icon">{item.icon}</span>
            <span className="nav-label">{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-footer">
        <p className="version">v1.1</p>
        <p className="date">{new Date().toLocaleDateString('pt-BR')}</p>
      </div>
    </aside>
  );
}

export default React.memo(Sidebar);
