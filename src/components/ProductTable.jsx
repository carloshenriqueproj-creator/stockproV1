import React, { useState } from 'react';
import './ProductTable.css';
import ProductForm from './ProductForm';

export default function ProductTable({
  products,
  onEdit,
  onDelete,
  editingId,
  onCancelEdit,
  onSaveEdit,
  showMarca = false,
  selectedIds = [],
  onToggleSelect,
  onToggleSelectAll,
}) {
  const productBeingEdited = products.find(p => p.id === editingId);
  const selectedSet = new Set(selectedIds);
  const allSelected = products.length > 0 && products.every(p => selectedSet.has(p.id));

  if (products.length === 0) {
    return (
      <div className="empty-state">
        <p>📦 Nenhum produto cadastrado</p>
      </div>
    );
  }

  return (
    <div className="products-table-container">
      {editingId && (
        <div className="edit-form-container">
          <h3>Editar Produto</h3>
          <ProductForm
            initialData={productBeingEdited}
            onSubmit={(data) => onSaveEdit(editingId, data)}
            onCancel={onCancelEdit}
            showMarca={showMarca}
          />
        </div>
      )}

      <table className="products-table">
        <thead>
          <tr>
            <th>
              <input
                type="checkbox"
                checked={allSelected}
                onChange={(e) => onToggleSelectAll?.(e.target.checked)}
                title="Selecionar todos"
              />
            </th>
            <th>Código</th>
            <th>Nome</th>
            <th>Categoria</th>
            <th>Qtd</th>
            <th>Mín</th>
            <th>Preço</th>
            <th>Valor Total</th>
            <th>Ações</th>
          </tr>
        </thead>
        <tbody>
          {products.map(product => (
            <tr key={product.id} className={product.quantidade <= product.minimo ? 'low-stock' : ''}>
              <td>
                <input
                  type="checkbox"
                  checked={selectedSet.has(product.id)}
                  onChange={() => onToggleSelect?.(product.id)}
                  title="Selecionar item"
                />
              </td>
              <td className="code">{product.codigo}</td>
              <td className="name">{product.nome}</td>
              <td className="category">{product.categoria}</td>
              <td className="qty">
                <span className={product.quantidade <= product.minimo ? 'alert' : ''}>
                  {product.quantidade}
                </span>
              </td>
              <td className="minimum">{product.minimo}</td>
              <td className="price">R$ {product.preco.toFixed(2)}</td>
              <td className="total">R$ {(product.quantidade * product.preco).toFixed(2)}</td>
              <td className="actions">
                <button
                  className="btn-small btn-edit"
                  onClick={() => onEdit(product.id)}
                  title="Editar"
                >
                  ✏️
                </button>
                <button
                  className="btn-small btn-delete"
                  onClick={() => onDelete(product.id)}
                  title="Deletar"
                >
                  🗑️
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
