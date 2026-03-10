import React, { useState } from 'react';
import './Settings.css';

export default function Settings() {
  const [activeTab, setActiveTab] = useState('users');

  const settingsCards = [
    {
      id: 'users',
      title: 'Gerenciamento de Usuários',
      icon: '👥',
      description: 'Cadastre, edite e gerencie usuários do sistema',
      color: '#667eea'
    },
    {
      id: 'permissions',
      title: 'Permissões e Acessos',
      icon: '🔐',
      description: 'Defina níveis de acesso e permissões por módulo',
      color: '#38b2ac'
    },
    {
      id: 'print',
      title: 'Configurações de Impressão',
      icon: '🖨️',
      description: 'Personalize modelos e formatos de relatórios',
      color: '#805ad5'
    },
    {
      id: 'general',
      title: 'Configurações Gerais',
      icon: '⚙️',
      description: 'Ajustes do sistema, temas e preferências',
      color: '#ed8936'
    },
    {
      id: 'backup',
      title: 'Backup e Restauração',
      icon: '💾',
      description: 'Faça backup e restaure dados do sistema',
      color: '#3182ce'
    },
    {
      id: 'notifications',
      title: 'Notificações',
      icon: '🔔',
      description: 'Configure alertas e notificações do sistema',
      color: '#48bb78'
    },
    {
      id: 'logs',
      title: 'Logs e Auditoria',
      icon: '📜',
      description: 'Visualize logs de atividades e auditoria',
      color: '#e53e3e'
    },
    {
      id: 'integrations',
      title: 'Integrações',
      icon: '🔗',
      description: 'Conecte com sistemas externos e APIs',
      color: '#764ba2'
    }
  ];

  return (
    <div className="settings-page">
      <div className="page-header">
        <div className="header-content">
          <h1>⚙️ Configurações do Sistema</h1>
          <p>Gerencie todas as configurações e preferências do Stock PRO</p>
        </div>
      </div>

      <div className="settings-grid">
        {settingsCards.map((card) => (
          <div
            key={card.id}
            className="settings-card"
            style={{ '--card-color': card.color }}
          >
            <div className="settings-card-icon">{card.icon}</div>
            <h3 className="settings-card-title">{card.title}</h3>
            <p className="settings-card-description">{card.description}</p>
            <button className="btn-settings-action">
              Acessar
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
