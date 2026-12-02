import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../services/api';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'participant' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await register(form);
      navigate('/', { replace: true });
    } catch (err) {
      setError(errorMessage(err, 'Não foi possível criar a conta. Verifique os dados.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container narrow">
      <h1>Criar conta</h1>
      <form className="form" onSubmit={handleSubmit}>
        <label>Nome
          <input required autoComplete="name" value={form.name}
            onChange={e => setForm({ ...form, name: e.target.value })} />
        </label>
        <label>E-mail
          <input type="email" required autoComplete="email" value={form.email}
            onChange={e => setForm({ ...form, email: e.target.value })} />
        </label>
        <label>Senha
          <input type="password" required minLength={6} autoComplete="new-password" value={form.password}
            onChange={e => setForm({ ...form, password: e.target.value })} />
        </label>
        <label>Quero
          <select value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
            <option value="participant">Participar de eventos</option>
            <option value="organizer">Organizar eventos</option>
          </select>
        </label>
        {error && <p className="alert" role="alert">{error}</p>}
        <button className="btn btn-primary" disabled={loading}>
          {loading ? 'Criando conta…' : 'Criar conta'}
        </button>
      </form>
      <p className="muted">Já tem conta? <Link to="/login">Entrar</Link></p>
    </div>
  );
}
