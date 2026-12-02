import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../services/api';
import { formatDate, formatPrice } from '../utils/format';

export default function Home() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/events')
      .then(res => setEvents(res.data.events))
      .catch(err => setError(errorMessage(err, 'Não foi possível carregar os eventos.')))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="container">
      <h1>Eventos e shows</h1>
      {loading && <p className="muted">Carregando eventos…</p>}
      {error && <p className="alert" role="alert">{error}</p>}
      {!loading && !error && events.length === 0 && (
        <p className="muted">Nenhum evento publicado ainda.</p>
      )}
      <div className="events-grid">
        {events.map(event => (
          <Link key={event.id} to={`/events/${event.id}`} className="ticket">
            <div className="ticket-main">
              <h2>{event.title}</h2>
              <p>{formatDate(event.date)}</p>
              <p className="muted">{event.location}</p>
            </div>
            <div className="ticket-stub">
              <strong>{formatPrice(event.price)}</strong>
              <span>{event.seats_available > 0 ? `${event.seats_available} vagas` : 'Esgotado'}</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
