import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../services/api';
import { formatDate } from '../utils/format';

export default function MyTickets() {
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/registrations/me')
      .then(res => setRegistrations(res.data.registrations))
      .catch(err => setError(errorMessage(err, 'Não foi possível carregar seus ingressos.')))
      .finally(() => setLoading(false));
  }, []);

  const handleCancel = async (id) => {
    if (!window.confirm('Cancelar este ingresso?')) return;
    setError('');
    try {
      await api.delete(`/registrations/${id}`);
      setRegistrations(list => list.filter(r => r.id !== id));
    } catch (err) {
      setError(errorMessage(err, 'Não foi possível cancelar o ingresso.'));
    }
  };

  return (
    <div className="container">
      <h1>Meus ingressos</h1>
      {loading && <p className="muted">Carregando…</p>}
      {error && <p className="alert" role="alert">{error}</p>}
      {!loading && registrations.length === 0 && (
        <p className="muted">Você ainda não tem ingressos. <Link to="/">Ver eventos</Link></p>
      )}
      <div className="events-grid">
        {registrations.map(r => {
          const ev = r.event ?? r; // aceita {event: {...}} ou campos no próprio registro
          return (
            <div key={r.id} className="ticket">
              <div className="ticket-main">
                <h2>{ev.title}</h2>
                <p>{formatDate(ev.date)}</p>
                <p className="muted">{ev.location}</p>
              </div>
              <div className="ticket-stub">
                <button className="btn btn-ghost" onClick={() => handleCancel(r.id)}>Cancelar</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
