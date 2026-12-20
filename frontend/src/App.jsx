import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import AdminLayout from './components/AdminLayout';
import Catalog from './pages/client/Catalog';
import BookPage from './pages/client/BookPage';
import Login from './pages/client/Login';
import Register from './pages/client/Register';
import Cabinet from './pages/client/Cabinet';
import Dashboard from './pages/admin/Dashboard';
import Books from './pages/admin/Books';
import Readers from './pages/admin/Readers';
import Loans from './pages/admin/Loans';
import Reports from './pages/admin/Reports';
import Settings from './pages/admin/Settings';

function RequireAuth({ staff, children }) {
  const { user, loading, isStaff } = useAuth();
  if (loading) return <div className="page-loading">Завантаження…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (staff && !isStaff) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Catalog />} />
        <Route path="books/:id" element={<BookPage />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="cabinet" element={<RequireAuth><Cabinet /></RequireAuth>} />
      </Route>
      <Route path="admin" element={<RequireAuth staff><AdminLayout /></RequireAuth>}>
        <Route index element={<Dashboard />} />
        <Route path="loans" element={<Loans />} />
        <Route path="books" element={<Books />} />
        <Route path="readers" element={<Readers />} />
        <Route path="reports" element={<Reports />} />
        <Route path="settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
