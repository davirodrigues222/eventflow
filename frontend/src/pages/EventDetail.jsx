import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatDate, formatPrice } from '../utils/format';

export default function EventDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [event, setEvent] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get(`/events/${id}`)
      .then(res => setEvent(res.data.event))
      .catch(err => setError(errorMessage(err, 'Evento não encontrado.')));
  }, [id]);

  const handleRegister = async () => {
    if (!user) {
      navigate('/login', { state: { from: location } });
      return;
    }
    setError('');
    setMessage('');
    setBusy(true);
    try {
      await api.post('/registrations', { eventId: id });
      setEvent(ev => ({ ...ev, seats_available: ev.seats_available - 1 }));
      setMessage('Inscrição confirmada! Enviamos a confirmação para o seu e-mail.');
    } catch (err) {
      setError(errorMessage(err, 'Não foi possível concluir a inscrição.'));
    } finally {
      setBusy(false);
    }
  };

  if (error && !event) return <div className="container"><p className="alert" role="alert">{error}</p></div>;
  if (!event) return <div className="container"><p className="muted">Carregando…</p></div>;

  const soldOut = event.seats_available <= 0;

  return (
    <div className="container narrow">
      <Link to="/" className="muted">Voltar aos eventos</Link>
      <h1>{event.title}</h1>
      <p>{event.description}</p>
      <dl className="details">
        <dt>Data</dt><dd>{formatDate(event.date)}</dd>
        <dt>Local</dt><dd>{event.location}</dd>
        <dt>Vagas disponíveis</dt><dd>{event.seats_available} de {event.capacity}</dd>
        <dt>Valor</dt><dd>{formatPrice(event.price)}</dd>
      </dl>
      {message && <p className="success" role="status">{message}</p>}
      {error && <p className="alert" role="alert">{error}</p>}
      <button className="btn btn-primary" onClick={handleRegister} disabled={busy || soldOut}>
        {soldOut ? 'Esgotado' : busy ? 'Confirmando…' : user ? 'Comprar ingresso' : 'Entrar para comprar'}
      </button>
    </div>
  );
}
