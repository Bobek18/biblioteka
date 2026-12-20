import { useState } from 'react';
import { api } from '../../api/client';
import { useLoad, money, Modal, Field, Alert, Badge } from '../../components/ui';

const VALUE = { standard: 'Звичайна', valuable: 'Цінна', rare: 'Рідкісна' };
const COPY = { available: 'В наявності', issued: 'Видано', damaged: 'Пошкоджено', written_off: 'Списано' };
const EMPTY = { title: '', author: '', genre_id: '', year: '', value_class: 'standard', deposit: '', daily_rate: '', description: '', copies_count: 1 };

export default function Books() {
  const [q, setQ] = useState('');
  const books = useLoad(() => api.books({ q }), [q]);
  const genres = useLoad(() => api.genres());
  const [edit, setEdit] = useState(null);
  const [copiesOf, setCopiesOf] = useState(null);
  const [msg, setMsg] = useState(null);

  const remove = async (b) => {
    if (!window.confirm(`Видалити книгу «${b.title}»?`)) return;
    try { await api.deleteBook(b.id); books.reload(); setMsg({ kind: 'ok', text: 'Книгу видалено' }); } catch (e) { setMsg({ kind: 'error', text: e.message }); }
  };

  return (
    <>
      <div className="page-head">
        <h1>Книжковий фонд</h1>
        <button type="button" className="btn" onClick={() => setEdit(EMPTY)}>+ Додати книгу</button>
      </div>
      <Alert kind={msg?.kind}>{msg?.text}</Alert>
      <div className="toolbar">
        <input className="input grow" placeholder="Пошук за назвою або автором" value={q} onChange={(e) => setQ(e.target.value)} />
        <NewGenre onAdded={genres.reload} />
      </div>
      <table className="table">
        <thead><tr><th>Назва</th><th>Автор</th><th>Жанр</th><th>Цінність</th><th>Застава</th><th>Прокат/день</th><th>Примірники</th><th /></tr></thead>
        <tbody>
          {books.data?.map((b) => (
            <tr key={b.id}>
              <td><b>{b.title}</b></td><td>{b.author}</td><td>{b.genre}</td>
              <td><Badge state={b.value_class}>{VALUE[b.value_class]}</Badge></td>
              <td>{money(b.deposit)}</td><td>{money(b.daily_rate)}</td>
              <td>{b.copies_available} / {b.copies_total}</td>
              <td className="actions">
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => setCopiesOf(b.id)}>Примірники</button>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => setEdit(b)}>Змінити</button>
                <button type="button" className="btn btn-sm btn-danger-ghost" onClick={() => remove(b)}>×</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {edit && <BookForm book={edit} genres={genres.data || []} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); books.reload(); setMsg({ kind: 'ok', text: 'Збережено' }); }} />}
      {copiesOf && <CopiesModal bookId={copiesOf} onClose={() => { setCopiesOf(null); books.reload(); }} />}
    </>
  );
}

function NewGenre({ onAdded }) {
  const [name, setName] = useState('');
  const [err, setErr] = useState(null);
  const add = async () => { setErr(null); try { await api.createGenre(name); setName(''); onAdded(); } catch (e) { setErr(e.message); } };
  return (
    <div className="inline-form">
      <input className="input" placeholder="Новий жанр" value={name} onChange={(e) => setName(e.target.value)} />
      <button type="button" className="btn btn-ghost" disabled={!name} onClick={add}>Додати жанр</button>
      {err && <span className="danger">{err}</span>}
    </div>
  );
}

function BookForm({ book, genres, onClose, onSaved }) {
  const [f, setF] = useState({ ...book });
  const [error, setError] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault();
    const data = { ...f, genre_id: Number(f.genre_id), deposit: Number(f.deposit), daily_rate: Number(f.daily_rate), year: f.year ? Number(f.year) : null };
    try { if (book.id) await api.updateBook(book.id, data); else await api.createBook(data); onSaved(); } catch (err) { setError(err.message); }
  };
  return (
    <Modal title={book.id ? 'Редагування книги' : 'Нова книга'} onClose={onClose}>
      <form onSubmit={save}>
        <Field label="Назва"><input className="input" value={f.title} onChange={set('title')} required /></Field>
        <Field label="Автор"><input className="input" value={f.author} onChange={set('author')} required /></Field>
        <div className="grid-3">
          <Field label="Жанр">
            <select className="input" value={f.genre_id} onChange={set('genre_id')} required>
              <option value="">—</option>{genres.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </Field>
          <Field label="Рік"><input className="input" type="number" value={f.year || ''} onChange={set('year')} /></Field>
          <Field label="Цінність">
            <select className="input" value={f.value_class} onChange={set('value_class')}>
              {Object.entries(VALUE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
        </div>
        <div className="grid-3">
          <Field label="Заставна вартість, грн"><input className="input" type="number" step="0.01" min="0" value={f.deposit} onChange={set('deposit')} required /></Field>
          <Field label="Прокат за день, грн"><input className="input" type="number" step="0.01" min="0" value={f.daily_rate} onChange={set('daily_rate')} required /></Field>
          {!book.id && <Field label="Примірників"><input className="input" type="number" min="1" max="20" value={f.copies_count} onChange={set('copies_count')} /></Field>}
        </div>
        <Field label="Опис"><textarea className="input" rows="3" value={f.description || ''} onChange={set('description')} /></Field>
        <Alert>{error}</Alert>
        <div className="modal-actions"><button type="submit" className="btn">Зберегти</button></div>
      </form>
    </Modal>
  );
}

function CopiesModal({ bookId, onClose }) {
  const book = useLoad(() => api.book(bookId), [bookId]);
  const [error, setError] = useState(null);
  const act = (fn) => async () => { setError(null); try { await fn(); book.reload(); } catch (e) { setError(e.message); } };
  return (
    <Modal title={`Примірники: ${book.data?.title || ''}`} onClose={onClose}>
      <Alert>{error}</Alert>
      <table className="table">
        <thead><tr><th>Інв. №</th><th>Стан</th><th>Примітка</th><th /></tr></thead>
        <tbody>
          {book.data?.copies.map((c) => (
            <tr key={c.id}>
              <td>{c.inventory_no}</td><td><Badge state={c.status}>{COPY[c.status]}</Badge></td><td className="muted">{c.condition_note}</td>
              <td className="actions">
                {c.status === 'damaged' && <button type="button" className="btn btn-sm btn-ghost" onClick={act(() => api.updateCopy(c.id, { status: 'available', condition_note: 'Відремонтовано' }))}>Відремонтовано</button>}
                {['available', 'damaged'].includes(c.status) && <button type="button" className="btn btn-sm btn-danger-ghost" onClick={act(() => api.updateCopy(c.id, { status: 'written_off', condition_note: 'Списано' }))}>Списати</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="modal-actions"><button type="button" className="btn" onClick={act(() => api.addCopy(bookId, {}))}>+ Додати примірник</button></div>
    </Modal>
  );
}
