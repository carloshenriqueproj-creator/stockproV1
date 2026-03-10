import React, { createContext, useContext, useMemo, useState, useCallback } from 'react';

const STORAGE_KEY = 'estoque_auth';
const STORAGE_VERSION = '2026-03-05-v1';
const MAX_USERS = 100;

export const PERMISSION_KEYS = [
  'dashboard',
  'products',
  'movements',
  'equipment',
  'reports',
  'contracts',
  'teamManagement',
  'resourceManagement',
  'thirdParties',
  'measurement',
  'schedule',
  'stock',
  'adminBudget',
  'adminWorks',
  'adminUsers',
  // Chaves de acesso por módulo
  'mod_almoxarife',
  'mod_gestor',
  'mod_administrativo',
  'mod_diretoria',
  'mod_suprimentos',
  'mod_comercial',
  'mod_planejamento',
  'mod_seguranca',
  'mod_qualidade',
  'mod_configuracoes',
];

const ADMIN_PERMISSIONS = PERMISSION_KEYS.reduce((acc, key) => {
  acc[key] = true;
  return acc;
}, {});

const USER_DEFAULT_PERMISSIONS = PERMISSION_KEYS.reduce((acc, key) => {
  acc[key] = false;
  return acc;
}, {});

const INITIAL_AUTH = {
  __version: STORAGE_VERSION,
  users: [
    {
      id: 1,
      nome: 'Administrador',
      username: 'admin',
      password: 'admin123',
      role: 'admin',
      permissions: ADMIN_PERMISSIONS,
      obra_ids: [],
      ativo: true,
    },
    {
      id: 2,
      nome: 'Almoxarife',
      username: 'almoxarife',
      password: '1234',
      role: 'user',
      permissions: USER_DEFAULT_PERMISSIONS,
      obra_ids: [1],
      ativo: true,
    },
  ],
  session: null,
};

const AuthContext = createContext();

function normalizeUser(user) {
  const basePermissions = user.role === 'admin' ? ADMIN_PERMISSIONS : USER_DEFAULT_PERMISSIONS;
  return {
    ...user,
    ativo: user.ativo !== false,
    obra_ids: Array.isArray(user.obra_ids) ? user.obra_ids.map(Number) : [],
    permissions: {
      ...basePermissions,
      ...(user.permissions || {}),
    },
  };
}

export function AuthProvider({ children }) {
  const [authData, setAuthData] = useState(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return INITIAL_AUTH;

    const parsed = JSON.parse(stored);
    if (parsed.__version !== STORAGE_VERSION) {
      return INITIAL_AUTH;
    }

    const normalizedUsers = (parsed.users || INITIAL_AUTH.users).map(normalizeUser);
    const sessionUserId = Number(parsed.session?.userId || 0);
    const sessionUser = normalizedUsers.find(u => u.id === sessionUserId && u.ativo !== false);

    return {
      __version: STORAGE_VERSION,
      users: normalizedUsers,
      session: sessionUser
        ? {
          userId: sessionUser.id,
          loginAt: parsed.session?.loginAt || new Date().toISOString(),
        }
        : null,
    };
  });

  const persist = useCallback((next) => {
    const payload = {
      __version: STORAGE_VERSION,
      ...next,
    };
    setAuthData(payload);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  }, []);

  const currentUser = useMemo(() => {
    if (!authData.session?.userId) return null;
    return authData.users.find(u => u.id === authData.session.userId) || null;
  }, [authData]);

  const isAuthenticated = !!currentUser;

  const login = useCallback((username, password) => {
    const user = authData.users.find(u => u.username === username && u.password === password && u.ativo !== false);
    if (!user) {
      return { ok: false, message: 'Usuário ou senha inválidos' };
    }

    const next = {
      ...authData,
      session: {
        userId: user.id,
        loginAt: new Date().toISOString(),
      },
    };

    persist(next);
    return { ok: true };
  }, [authData, persist]);

  const logout = useCallback(() => {
    const next = {
      ...authData,
      session: null,
    };
    persist(next);
  }, [authData, persist]);

  const hasPermission = useCallback((permissionKey) => {
    if (!currentUser) return false;
    if (currentUser.role === 'admin') return true;
    return !!currentUser.permissions?.[permissionKey];
  }, [currentUser]);

  const addUser = useCallback(({ nome, username, password, role = 'user', permissions, obra_ids = [] }) => {
    if (!nome?.trim() || !username?.trim() || !password?.trim()) {
      throw new Error('Preencha nome, usuário e senha');
    }

    if (authData.users.some(u => u.username.toLowerCase() === username.trim().toLowerCase())) {
      throw new Error('Nome de usuário já cadastrado');
    }

    if (authData.users.length >= MAX_USERS) {
      throw new Error(`Limite de usuários atingido (${MAX_USERS})`);
    }

    const isAdmin = role === 'admin';
    const userPermissions = isAdmin ? ADMIN_PERMISSIONS : {
      ...USER_DEFAULT_PERMISSIONS,
      ...(permissions || {}),
    };

    const newUser = normalizeUser({
      id: Math.max(...authData.users.map(u => u.id), 0) + 1,
      nome: nome.trim(),
      username: username.trim(),
      password: password.trim(),
      role: isAdmin ? 'admin' : 'user',
      permissions: userPermissions,
      obra_ids,
      ativo: true,
    });

    const next = {
      ...authData,
      users: [...authData.users, newUser],
    };

    persist(next);
    return newUser;
  }, [authData, persist]);

  const updateUser = useCallback((userId, updates) => {
    const id = Number(userId);
    const current = authData.users.find(u => u.id === id);
    if (!current) {
      throw new Error('Usuário não encontrado');
    }

    const nextUsername = (updates.username ?? current.username)?.trim();
    const nextNome = (updates.nome ?? current.nome)?.trim();
    const nextPassword = updates.password !== undefined ? String(updates.password).trim() : current.password;
    const nextRole = updates.role || current.role;

    if (!nextNome || !nextUsername || !nextPassword) {
      throw new Error('Nome, usuário e senha são obrigatórios');
    }

    const duplicatedUsername = authData.users.some(
      u => u.id !== id && u.username.toLowerCase() === nextUsername.toLowerCase()
    );
    if (duplicatedUsername) {
      throw new Error('Nome de usuário já cadastrado');
    }

    const nextUsers = authData.users.map(user => {
      if (user.id !== id) return user;

      const role = nextRole;

      return normalizeUser({
        ...user,
        ...updates,
        nome: nextNome,
        username: nextUsername,
        password: nextPassword,
        role,
        permissions: updates.permissions || user.permissions || {},
      });
    });

    const next = {
      ...authData,
      users: nextUsers,
    };
    persist(next);
  }, [authData, persist]);

  const deleteUser = useCallback((userId) => {
    const id = Number(userId);
    const user = authData.users.find(u => u.id === id);
    if (!user) {
      throw new Error('Usuário não encontrado');
    }

    if (user.username === 'admin') {
      throw new Error('Não é permitido excluir o usuário administrador padrão');
    }

    const nextUsers = authData.users.filter(u => u.id !== id);
    if (!nextUsers.some(u => u.role === 'admin')) {
      throw new Error('É necessário manter ao menos um usuário administrador');
    }

    const next = {
      ...authData,
      users: nextUsers,
      session: authData.session?.userId === id ? null : authData.session,
    };

    persist(next);
  }, [authData, persist]);

  const updateUserPermissions = useCallback((userId, permissions) => {
    updateUser(userId, { permissions });
  }, [updateUser]);

  const updateUserObras = useCallback((userId, obraIds) => {
    updateUser(userId, { obra_ids: Array.isArray(obraIds) ? obraIds.map(Number) : [] });
  }, [updateUser]);

  const value = useMemo(() => ({
    users: authData.users,
    currentUser,
    isAuthenticated,
    login,
    logout,
    hasPermission,
    addUser,
    updateUser,
    deleteUser,
    updateUserPermissions,
    updateUserObras,
  }), [authData.users, currentUser, isAuthenticated, login, logout, hasPermission, addUser, updateUser, deleteUser, updateUserPermissions, updateUserObras]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuthContext deve ser usado dentro de AuthProvider');
  }
  return ctx;
}
