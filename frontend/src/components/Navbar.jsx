import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const canCreate = user && ['organizer', 'admin'].includes(user.role);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand">EventFlow</Link>
        <nav>
          <NavLink to="/" end>Eventos</NavLink>
          {user && <NavLink to="/my-tickets">Meus ingressos</NavLink>}
          {canCreate && <NavLink to="/events/new">Criar evento</NavLink>}
          {user ? (
            <>
              <span className="nav-user">{user.email}</span>
              <button className="btn btn-ghost" onClick={handleLogout}>Sair</button>
            </>
          ) : (
            <>
              <NavLink to="/login">Entrar</NavLink>
              <Link to="/register" className="btn btn-primary">Criar conta</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
