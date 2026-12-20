import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const items = [
  ['/admin', 'Огляд', true],
  ['/admin/loans', 'Видачі та повернення'],
  ['/admin/books', 'Книжковий фонд'],
  ['/admin/readers', 'Картотека читачів'],
  ['/admin/reports', 'Звіти'],
  ['/admin/settings', 'Тарифи та знижки'],
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  return (
    <div className="admin">
      <aside className="sidebar">
        <Link to="/" className="brand brand-light">
          <span className="brand-mark">Б</span>
          <span>Бібліотека<small>адмін-панель</small></span>
        </Link>
        <nav>
          {items.map(([to, label, end]) => <NavLink key={to} to={to} end={end}>{label}</NavLink>)}
        </nav>
        <div className="sidebar-foot">
          <div>{user.email}</div>
          <div className="muted">{user.role === 'admin' ? 'Адміністратор' : 'Бібліотекар'}</div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => { logout(); nav('/'); }}>Вийти</button>
        </div>
      </aside>
      <section className="admin-main"><Outlet /></section>
    </div>
  );
}
