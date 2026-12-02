import { createContext, useContext, useState, useCallback } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

function decodeToken(token) {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map(c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'))
        .join('')
    );
    const data = JSON.parse(json);
    if (data.exp && data.exp * 1000 < Date.now()) return null;
    return { id: data.id, email: data.email, role: data.role };
  } catch {
    return null;
  }
}

function loadUser() {
  const token = localStorage.getItem('token');
  if (!token) return null;
  const user = decodeToken(token);
  if (!user) localStorage.removeItem('token');
  return user;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadUser);

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/users/login', { email, password });
    localStorage.setItem('token', data.token);
    setUser(decodeToken(data.token));
  }, []);

  const register = useCallback(async ({ name, email, password, role }) => {
    await api.post('/users/register', { name, email, password, role });
    await login(email, password);
  }, [login]);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
