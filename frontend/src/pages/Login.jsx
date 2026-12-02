import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../services/api';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(form.email, form.password);
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (err) {
      setError(errorMessage(err, 'Não foi possível entrar. Verifique sua conexão.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container narrow">
      <h1>Entrar</h1>
      <form className="form" onSubmit={handleSubmit}>
        <label>E-mail
          <input type="email" required autoComplete="email" value={form.email}
            onChange={e => setForm({ ...form, email: e.target.value })} />
        </label>
        <label>Senha
          <input type="password" required autoComplete="current-password" value={form.password}
            onChange={e => setForm({ ...form, password: e.target.value })} />
        </label>
        {error && <p className="alert" role="alert">{error}</p>}
        <button className="btn btn-primary" disabled={loading}>
          {loading ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
      <p className="muted">Ainda não tem conta? <Link to="/register">Criar conta</Link></p>
    </div>
  );
}
