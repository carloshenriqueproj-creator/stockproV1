import React, { useState } from 'react';
import { useAuthContext } from '../context/AuthContext';
import './Login.css';
import logoSvg from '../assets/logo.svg';

export default function Login() {
  const { login } = useAuthContext();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    const result = login(username.trim(), password.trim());
    if (!result.ok) {
      setError(result.message || 'Falha no login');
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-brand">
          <img src={logoSvg} alt="Stock PRO" className="login-logo" />
        </div>
        <h1 className="login-brand-title">
          <span>Stock</span>
          <img src={logoSvg} alt="Logo Stock PRO" className="login-brand-inline-logo" />
          <span>PRO</span>
        </h1>
        <p className="login-subtitle">Acesse sua conta para continuar</p>

        <form onSubmit={handleSubmit} className="login-form">
          <div className="form-group">
            <label htmlFor="username">Usuário</label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Digite seu usuário"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Senha</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Digite sua senha"
              required
            />
          </div>

          {error && <div className="login-error">{error}</div>}

          <button type="submit" className="btn-primary login-btn">Entrar</button>
        </form>
      </div>
    </div>
  );
}
