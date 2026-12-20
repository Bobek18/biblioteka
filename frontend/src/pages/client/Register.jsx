import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Alert, Field } from '../../components/ui';

export default function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ last_name: '', first_name: '', middle_name: '', address: '', phone: '+380', email: '', password: '' });
  const [error, setError] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    try { await register(f); nav('/cabinet'); } catch (err) { setError(err.message); }
  };

  return (
    <form className="card auth-card wide" onSubmit={submit}>
      <h2>Реєстрація читача</h2>
      <p className="muted">Дані потрапляють до картотеки бібліотеки. Пільгову категорію (студент, пенсіонер, пільговик)
        бібліотекар встановить після перевірки документа.</p>
      <Alert>{error}</Alert>
      <div className="grid-3">
        <Field label="Прізвище"><input className="input" value={f.last_name} onChange={set('last_name')} required /></Field>
        <Field label="Ім'я"><input className="input" value={f.first_name} onChange={set('first_name')} required /></Field>
        <Field label="По батькові"><input className="input" value={f.middle_name} onChange={set('middle_name')} /></Field>
      </div>
      <Field label="Адреса"><input className="input" value={f.address} onChange={set('address')} required /></Field>
      <div className="grid-3">
        <Field label="Телефон"><input className="input" value={f.phone} onChange={set('phone')} required /></Field>
        <Field label="Email"><input className="input" type="email" value={f.email} onChange={set('email')} required /></Field>
        <Field label="Пароль" hint="щонайменше 6 символів"><input className="input" type="password" value={f.password} onChange={set('password')} required /></Field>
      </div>
      <button type="submit" className="btn">Зареєструватися</button>
    </form>
  );
}
