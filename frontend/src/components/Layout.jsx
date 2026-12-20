import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Layout() {
  const { user, isStaff, logout } = useAuth();
  const nav = useNavigate();
  return (
    <div className="site">
      <header className="topbar">
        <Link to="/" className="brand">
          <span className="brand-mark">Б</span>
          <span>Бібліотека<small>абонемент</small></span>
        </Link>
        <nav>
          <NavLink to="/" end>Каталог</NavLink>
          {user && !isStaff && <NavLink to="/cabinet">Мій кабінет</NavLink>}
          {isStaff && <NavLink to="/admin">Адмін-панель</NavLink>}
        </nav>
        <div className="topbar-user">
          {user ? (
            <>
              <span className="muted">{user.reader ? `${user.reader.first_name} ${user.reader.last_name}` : user.email}</span>
              <button type="button" className="btn btn-ghost" onClick={() => { logout(); nav('/'); }}>Вийти</button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost">Увійти</Link>
              <Link to="/register" className="btn">Реєстрація</Link>
            </>
          )}
        </div>
      </header>
      <main className="container"><Outlet /></main>
      <footer className="footer">Бібліотека · курсовий проєкт · {new Date().getFullYear()}</footer>
    </div>
  );
}
