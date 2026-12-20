import { useState } from 'react';
import { api } from '../../api/client';
import { useLoad, money, date, Modal, Field, Alert, Badge } from '../../components/ui';

const EMPTY = { last_name: '', first_name: '', middle_name: '', address: '', phone: '+380', category_code: 'regular', email: '', password: '' };

export default function Readers() {
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const readers = useLoad(() => api.readers({ q, category }), [q, category]);
  const cats = useLoad(() => api.categories());
  const [edit, setEdit] = useState(null);
  const [view, setView] = useState(null);

  return (
    <>
      <div className="page-head">
        <h1>Картотека читачів</h1>
        <button type="button" className="btn" onClick={() => setEdit(EMPTY)}>+ Зареєструвати читача</button>
      </div>
      <div className="toolbar">
        <input className="input grow" placeholder="ПІБ або телефон" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Усі категорії</option>
          {cats.data?.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </select>
      </div>
      <table className="table">
        <thead><tr><th>ПІБ</th><th>Адреса</th><th>Телефон</th><th>Категорія</th><th>Знижка</th><th>На руках</th><th>Звернень</th><th /></tr></thead>
        <tbody>
          {readers.data?.map((r) => (
            <tr key={r.id}>
              <td><b>{r.last_name} {r.first_name}</b> {r.middle_name}</td><td>{r.address}</td><td>{r.phone}</td>
              <td><Badge state={r.category_code}>{r.category_name}</Badge></td><td>{r.discount_pct}%</td>
              <td>{r.active_loans}</td><td>{r.total_loans}</td>
              <td className="actions">
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => setView(r.id)}>Картка</button>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => setEdit(r)}>Змінити</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {edit && <ReaderForm reader={edit} cats={cats.data || []} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); readers.reload(); }} />}
      {view && <ReaderCard id={view} onClose={() => setView(null)} />}
    </>
  );
}

function ReaderForm({ reader, cats, onClose, onSaved }) {
  const [f, setF] = useState({ ...reader });
  const [error, setError] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault();
    try {
      const data = { ...f };
      if (!data.email) { delete data.email; delete data.password; }
      if (reader.id) await api.updateReader(reader.id, data); else await api.createReader(data);
      onSaved();
    } catch (err) { setError(err.message); }
  };
  return (
    <Modal title={reader.id ? 'Редагування анкети' : 'Новий читач'} onClose={onClose}>
      <form onSubmit={save}>
        <div className="grid-3">
          <Field label="Прізвище"><input className="input" value={f.last_name} onChange={set('last_name')} required /></Field>
          <Field label="Ім'я"><input className="input" value={f.first_name} onChange={set('first_name')} required /></Field>
          <Field label="По батькові"><input className="input" value={f.middle_name || ''} onChange={set('middle_name')} /></Field>
        </div>
        <Field label="Адреса"><input className="input" value={f.address} onChange={set('address')} required /></Field>
        <div className="grid-3">
          <Field label="Телефон"><input className="input" value={f.phone} onChange={set('phone')} required /></Field>
          <Field label="Категорія">
            <select className="input" value={f.category_code} onChange={set('category_code')}>
              {cats.map((c) => <option key={c.code} value={c.code}>{c.name} ({c.discount_pct}%)</option>)}
            </select>
          </Field>
        </div>
        {!reader.id && (
          <div className="grid-3">
            <Field label="Email для кабінету" hint="необов'язково"><input className="input" type="email" value={f.email} onChange={set('email')} /></Field>
            <Field label="Пароль"><input className="input" type="password" value={f.password} onChange={set('password')} /></Field>
          </div>
        )}
        <Alert>{error}</Alert>
        <div className="modal-actions"><button type="submit" className="btn">Зберегти</button></div>
      </form>
    </Modal>
  );
}

function ReaderCard({ id, onClose }) {
  const r = useLoad(() => api.reader(id), [id]).data;
  if (!r) return null;
  const fines = r.loans.reduce((s, l) => s + (l.fine_amount || 0), 0);
  const paid = r.loans.reduce((s, l) => s + (l.rental_cost || 0) - (l.discount_amount || 0), 0);
  return (
    <Modal title={`${r.last_name} ${r.first_name} ${r.middle_name || ''}`} onClose={onClose} wide>
      <dl className="props">
        <dt>Адреса</dt><dd>{r.address}</dd><dt>Телефон</dt><dd>{r.phone}</dd>
        <dt>Категорія</dt><dd>{r.category_name}, знижка {r.discount_pct}%, ліміт {r.max_books} книг</dd>
        <dt>У картотеці з</dt><dd>{date(r.registered_at)}</dd><dt>Кабінет</dt><dd>{r.email || 'не створено'}</dd>
        <dt>Сплачено за прокат</dt><dd>{money(paid)}</dd><dt>Штрафів</dt><dd>{money(fines)}</dd>
      </dl>
      <h3>Звернення ({r.loans.length})</h3>
      <table className="table">
        <thead><tr><th>Книга</th><th>Видано</th><th>Повернути до</th><th>Повернено</th><th>Стан</th><th>Штраф</th></tr></thead>
        <tbody>
          {r.loans.map((l) => (
            <tr key={l.id}><td>{l.title}</td><td>{date(l.issue_date)}</td><td>{date(l.expected_return)}</td><td>{date(l.actual_return)}</td>
              <td><Badge state={l.state}>{l.state_label}</Badge></td><td>{l.fine_amount ? money(l.fine_amount) : '—'}</td></tr>
          ))}
        </tbody>
      </table>
    </Modal>
  );
}
