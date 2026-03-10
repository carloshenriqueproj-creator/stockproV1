import React, { useState } from 'react';
import './PrintSettings.css';

export default function PrintSettings() {
  const [settings, setSettings] = useState({
    paperSize: 'A4',
    orientation: 'portrait',
    margins: 'normal',
    showLogo: true,
    showHeader: true,
    showFooter: true,
    showPageNumbers: true,
    fontSize: 'medium',
    companyName: 'Stock PRO Ltda',
    companyAddress: 'Rua Example, 123 - São Paulo, SP',
    companyPhone: '(11) 1234-5678',
    companyEmail: 'contato@stockpro.com'
  });

  const handleChange = (field, value) => {
    setSettings({ ...settings, [field]: value });
  };

  const handleSave = () => {
    alert('Configurações de impressão salvas com sucesso!');
  };

  const handlePreview = () => {
    window.print();
  };

  return (
    <div className="print-settings-page">
      <div className="page-header">
        <div className="header-content">
          <h1>🖨️ Configurações de Impressão</h1>
          <p>Personalize os relatórios e documentos impressos do sistema</p>
        </div>
        <div className="header-actions">
          <button className="btn-secondary" onClick={handlePreview}>
            👁️ Visualizar
          </button>
          <button className="btn-primary" onClick={handleSave}>
            💾 Salvar Configurações
          </button>
        </div>
      </div>

      <div className="settings-container">
        <div className="settings-section">
          <h3>📄 Configurações de Página</h3>
          <div className="settings-grid">
            <div className="form-group">
              <label>Tamanho do Papel</label>
              <select value={settings.paperSize} onChange={(e) => handleChange('paperSize', e.target.value)}>
                <option value="A4">A4 (21 x 29,7 cm)</option>
                <option value="Letter">Carta (21,6 x 27,9 cm)</option>
                <option value="Legal">Ofício (21,6 x 35,6 cm)</option>
              </select>
            </div>

            <div className="form-group">
              <label>Orientação</label>
              <select value={settings.orientation} onChange={(e) => handleChange('orientation', e.target.value)}>
                <option value="portrait">Retrato</option>
                <option value="landscape">Paisagem</option>
              </select>
            </div>

            <div className="form-group">
              <label>Margens</label>
              <select value={settings.margins} onChange={(e) => handleChange('margins', e.target.value)}>
                <option value="narrow">Estreitas (1 cm)</option>
                <option value="normal">Normais (2 cm)</option>
                <option value="wide">Largas (3 cm)</option>
              </select>
            </div>

            <div className="form-group">
              <label>Tamanho da Fonte</label>
              <select value={settings.fontSize} onChange={(e) => handleChange('fontSize', e.target.value)}>
                <option value="small">Pequena</option>
                <option value="medium">Média</option>
                <option value="large">Grande</option>
              </select>
            </div>
          </div>
        </div>

        <div className="settings-section">
          <h3>🏢 Informações da Empresa</h3>
          <div className="settings-grid">
            <div className="form-group full-width">
              <label>Nome da Empresa</label>
              <input
                type="text"
                value={settings.companyName}
                onChange={(e) => handleChange('companyName', e.target.value)}
              />
            </div>

            <div className="form-group full-width">
              <label>Endereço</label>
              <input
                type="text"
                value={settings.companyAddress}
                onChange={(e) => handleChange('companyAddress', e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Telefone</label>
              <input
                type="text"
                value={settings.companyPhone}
                onChange={(e) => handleChange('companyPhone', e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Email</label>
              <input
                type="email"
                value={settings.companyEmail}
                onChange={(e) => handleChange('companyEmail', e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="settings-section">
          <h3>⚙️ Elementos do Documento</h3>
          <div className="checkboxes-grid">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={settings.showLogo}
                onChange={(e) => handleChange('showLogo', e.target.checked)}
              />
              <span>Exibir Logo da Empresa</span>
            </label>

            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={settings.showHeader}
                onChange={(e) => handleChange('showHeader', e.target.checked)}
              />
              <span>Exibir Cabeçalho</span>
            </label>

            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={settings.showFooter}
                onChange={(e) => handleChange('showFooter', e.target.checked)}
              />
              <span>Exibir Rodapé</span>
            </label>

            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={settings.showPageNumbers}
                onChange={(e) => handleChange('showPageNumbers', e.target.checked)}
              />
              <span>Numerar Páginas</span>
            </label>
          </div>
        </div>

        <div className="settings-section">
          <h3>📋 Modelos de Relatório</h3>
          <div className="templates-grid">
            <div className="template-card">
              <div className="template-icon">📊</div>
              <h4>Relatório de Estoque</h4>
              <p>Configure o formato do relatório de produtos</p>
              <button className="btn-template">Personalizar</button>
            </div>

            <div className="template-card">
              <div className="template-icon">↔️</div>
              <h4>Movimentações</h4>
              <p>Configure o formato do relatório de movimentações</p>
              <button className="btn-template">Personalizar</button>
            </div>

            <div className="template-card">
              <div className="template-icon">💰</div>
              <h4>Orçamentos</h4>
              <p>Configure o formato de orçamentos e propostas</p>
              <button className="btn-template">Personalizar</button>
            </div>

            <div className="template-card">
              <div className="template-icon">📄</div>
              <h4>Contratos</h4>
              <p>Configure o formato de contratos</p>
              <button className="btn-template">Personalizar</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
