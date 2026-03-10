import React, { useState } from 'react';
import './ProductForm.css';

export default function ProductForm({ onSubmit, onCancel, initialData = null, showMarca = false }) {
  const [formData, setFormData] = useState(initialData || {
    nome: '',
    codigo: '',
    categoria: '',
    marca: '',
    quantidade: 0,
    minimo: 10,
    preco: '',
    descricao: '',
    unidade: ''
  });

  const [errors, setErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      // manter `preco` como string no formulário (pode ficar vazio);
      // converter apenas `minimo` para número aqui
      [name]: name === 'minimo'
        ? parseFloat(value) || 0
        : value
    }));
    // Limpar erro do campo
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.nome.trim()) newErrors.nome = 'Nome é obrigatório';
    if (!formData.codigo.trim()) newErrors.codigo = 'Código é obrigatório';
    if (!formData.categoria.trim()) newErrors.categoria = 'Categoria é obrigatória';
    if (formData.minimo < 0) newErrors.minimo = 'Mínimo não pode ser negativo';
    // preco agora não é obrigatório; validar somente se preenchido
    if (formData.preco !== '' && Number(formData.preco) < 0) newErrors.preco = 'Preço não pode ser negativo';
    if (!formData.unidade || !formData.unidade.trim()) newErrors.unidade = 'Unidade é obrigatória';
    return newErrors;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const newErrors = validate();
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    // preparar objeto para envio: garantir preco numérico
    const payload = {
      ...formData,
      preco: formData.preco === '' ? 0 : parseFloat(formData.preco)
    };
    
    try {
      onSubmit(payload);
      // Limpar formulário apenas se for novo cadastro (não edição)
      if (!initialData) {
        setFormData({
          nome: '',
          codigo: '',
          categoria: '',
          marca: '',
          quantidade: 0,
          minimo: 10,
          preco: '',
          descricao: '',
          unidade: ''
        });
      }
      setErrors({});
    } catch (error) {
      // Capturar erro de duplicidade e exibir no campo código
      if (error.message && error.message.includes('código')) {
        setErrors({ codigo: error.message });
      } else {
        setErrors({ geral: error.message || 'Erro ao salvar produto' });
      }
    }
  };

  return (
    <form className="product-form" onSubmit={handleSubmit}>
      {errors.geral && <div className="error-msg" style={{marginBottom: '1rem', padding: '0.5rem', backgroundColor: '#fee', borderRadius: '4px'}}>{errors.geral}</div>}
      <div className="form-group">
        <label htmlFor="nome">Nome do Produto *</label>
        <input
          id="nome"
          type="text"
          name="nome"
          value={formData.nome}
          onChange={handleChange}
          className={errors.nome ? 'error' : ''}
          placeholder={"Ex: Válvula Globo 4\""}
        />
        {errors.nome && <span className="error-msg">{errors.nome}</span>}
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="codigo">Código *</label>
          <input
            id="codigo"
            type="text"
            name="codigo"
            value={formData.codigo}
            onChange={handleChange}
            className={errors.codigo ? 'error' : ''}
            placeholder="Ex: 77426"
          />
          {errors.codigo && <span className="error-msg">{errors.codigo}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="categoria">Categoria *</label>
          <input
            id="categoria"
            type="text"
            name="categoria"
            value={formData.categoria}
            onChange={handleChange}
            className={errors.categoria ? 'error' : ''}
            placeholder="Ex: Válvulas"
          />
          {errors.categoria && <span className="error-msg">{errors.categoria}</span>}
        </div>

        {showMarca && (
          <div className="form-group">
            <label htmlFor="marca">Marca</label>
            <input
              id="marca"
              type="text"
              name="marca"
              value={formData.marca}
              onChange={handleChange}
              placeholder="Ex: Tigre"
            />
          </div>
        )}
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="unidade">Unidade *</label>
          <select
            id="unidade"
            name="unidade"
            value={formData.unidade}
            onChange={handleChange}
            className={errors.unidade ? 'error' : ''}
          >
            <option value="">Selecione...</option>
            <option value="un">un (unidade)</option>
            <option value="pc">pc (peça)</option>
            <option value="kg">kg (quilograma)</option>
            <option value="m">m (metro)</option>
            <option value="l">l (litro)</option>
            <option value="cx">cx (caixa)</option>
          </select>
          {errors.unidade && <span className="error-msg">{errors.unidade}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="minimo">Estoque Mínimo *</label>
          <input
            id="minimo"
            type="number"
            name="minimo"
            value={formData.minimo}
            onChange={handleChange}
            className={errors.minimo ? 'error' : ''}
            min="0"
          />
          {errors.minimo && <span className="error-msg">{errors.minimo}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="preco">Preço (R$) *</label>
          <input
            id="preco"
            type="number"
            name="preco"
            value={formData.preco}
            onChange={handleChange}
            className={errors.preco ? 'error' : ''}
            min="0"
            step="0.01"
          />
          {errors.preco && <span className="error-msg">{errors.preco}</span>}
        </div>
      </div>

      <div className="form-group">
        <label htmlFor="descricao">Descrição</label>
        <textarea
          id="descricao"
          name="descricao"
          value={formData.descricao}
          onChange={handleChange}
          placeholder="Descrição detalhada do produto (opcional)"
          rows="3"
        ></textarea>
      </div>

      <div className="form-buttons">
        <button type="submit" className="btn-success">✅ Salvar</button>
        <button type="button" className="btn-cancel" onClick={onCancel}>✖ Cancelar</button>
      </div>
    </form>
  );
}
