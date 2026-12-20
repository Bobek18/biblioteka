import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Alert, Field } from '../../components/ui';

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      const u = await login(email, password);
      nav(['admin', 'librarian'].includes(u.role) ? '/admin' : '/cabinet');
    } catch (err) { setError(err.message); }
  };

  return (
    <form className="card auth-card" onSubmit={submit}>
      <h2>Вхід</h2>
      <Alert>{error}</Alert>
      <Field label="Email"><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
      <Field label="Пароль"><input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
      <button type="submit" className="btn btn-block">Увійти</button>
      <p className="muted center">Немає облікового запису? <Link to="/register">Зареєструватися</Link></p>
      <div className="demo-hint">
        Демо: admin@library.ua / admin123 · librarian@library.ua / lib123 · reader@library.ua / reader123
      </div>
    </form>
  );
}
