import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { errorMessage } from '../services/api';

export default function CreateEvent() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: '', description: '', date: '', location: '', price: '0', capacity: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post('/events', {
        ...form,
        date: new Date(form.date).toISOString(),
        price: Number(form.price),
        capacity: Number(form.capacity),
      });
      navigate('/');
    } catch (err) {
      setError(errorMessage(err, 'Não foi possível publicar o evento.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container narrow">
      <h1>Criar evento</h1>
      <form className="form" onSubmit={handleSubmit}>
        <label>Nome do evento
          <input required value={form.title} onChange={set('title')} />
        </label>
        <label>Descrição
          <textarea rows={4} value={form.description} onChange={set('description')} />
        </label>
        <label>Data e horário
          <input type="datetime-local" required value={form.date} onChange={set('date')} />
        </label>
        <label>Local
          <input required value={form.location} onChange={set('location')} />
        </label>
        <div className="row">
          <label>Preço (R$)
            <input type="number" min="0" step="0.01" required value={form.price} onChange={set('price')} />
          </label>
          <label>Número de vagas
            <input type="number" min="1" required value={form.capacity} onChange={set('capacity')} />
          </label>
        </div>
        {error && <p className="alert" role="alert">{error}</p>}
        <button className="btn btn-primary" disabled={loading}>
          {loading ? 'Publicando…' : 'Publicar evento'}
        </button>
      </form>
    </div>
  );
}
