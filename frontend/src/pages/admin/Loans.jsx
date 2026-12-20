import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../api/client';
import { useLoad, money, date, Badge, Modal, Field, Alert, Empty } from '../../components/ui';

const FILTERS = [['', 'Усі'], ['active', 'На руках'], ['overdue', 'Прострочені'], ['returned', 'Повернені'], ['lost', 'Втрачені']];

export default function Loans() {
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState('active');
  const loans = useLoad(() => api.loans({ status }), [status]);
  const [returning, setReturning] = useState(null);
  const [extending, setExtending] = useState(null);
  const [msg, setMsg] = useState(null);
  const issueOpen = params.get('new') === '1';

  const done = (text) => { setMsg(text); loans.reload(); };

  return (
    <>
      <div className="page-head">
        <h1>Видачі та повернення</h1>
        <button type="button" className="btn" onClick={() => setParams({ new: '1' })}>+ Видати книгу</button>
      </div>
      <Alert kind="ok">{msg}</Alert>
      <div className="tabs">
        {FILTERS.map(([v, l]) => <button type="button" key={v} className={status === v ? 'active' : ''} onClick={() => setStatus(v)}>{l}</button>)}
      </div>
      <table className="table">
        <thead><tr><th>№</th><th>Книга</th><th>Інв. №</th><th>Читач</th><th>Видано</th><th>Повернути до</th><th>Застава</th><th>Стан</th><th>Дії</th></tr></thead>
        <tbody>
          {loans.data?.map((l) => (
            <tr key={l.id} className={l.state === 'overdue' ? 'row-danger' : ''}>
              <td>{l.id}</td><td><b>{l.title}</b><div className="muted">{l.author}</div></td><td>{l.inventory_no}</td>
              <td>{l.reader_name}</td><td>{date(l.issue_date)}</td>
              <td>{date(l.expected_return)}{l.actual_return && <div className="muted">факт: {date(l.actual_return)}</div>}</td>
              <td>{money(l.deposit_paid)}</td>
              <td><Badge state={l.state}>{l.state === 'overdue' ? `${l.state_label}: ${l.overdue_days} дн.` : l.state_label}</Badge></td>
              <td className="actions">
                {l.actions.return && <button type="button" className="btn btn-sm" onClick={() => setReturning(l)}>Повернення</button>}
                {l.actions.extend && <button type="button" className="btn btn-sm btn-ghost" onClick={() => setExtending(l)}>Продовжити</button>}
                {!l.actions.return && (l.fine_amount > 0 || l.rental_cost > 0) && (
                  <span className="muted">прокат {money(l.rental_cost - (l.discount_amount || 0))}{l.fine_amount ? `, штраф ${money(l.fine_amount)}` : ''}</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {loans.data && !loans.data.length && <Empty>Видач не знайдено</Empty>}

      {issueOpen && <IssueModal onClose={() => setParams({})} onDone={(l) => { setParams({}); done(`Книгу «${l.title}» видано: ${l.reader_name}, до ${date(l.expected_return)}`); }} />}
      {returning && <ReturnModal loan={returning} onClose={() => setReturning(null)} onDone={(t) => { setReturning(null); done(t); }} />}
      {extending && <ExtendModal loan={extending} onClose={() => setExtending(null)} onDone={(t) => { setExtending(null); done(t); }} />}
    </>
  );
}

function IssueModal({ onClose, onDone }) {
  const readers = useLoad(() => api.readers());
  const books = useLoad(() => api.books({ available: true }));
  const [f, setF] = useState({ readerId: '', bookId: '', days: 14 });
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState(null);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setQuote(null); };
  const payload = { readerId: Number(f.readerId), bookId: Number(f.bookId), days: Number(f.days) };

  const calc = async () => { setError(null); try { setQuote(await api.quote(payload)); } catch (e) { setError(e.message); } };
  const issue = async () => { setError(null); try { onDone(await api.issue(payload)); } catch (e) { setError(e.message); } };

  return (
    <Modal title="Видача книги" onClose={onClose}>
      <Field label="Читач">
        <select className="input" value={f.readerId} onChange={set('readerId')}>
          <option value="">— оберіть читача —</option>
          {readers.data?.map((r) => <option key={r.id} value={r.id}>{r.last_name} {r.first_name} · {r.category_name} · на руках {r.active_loans}</option>)}
        </select>
      </Field>
      <Field label="Книга (лише з вільними примірниками)">
        <select className="input" value={f.bookId} onChange={set('bookId')}>
          <option value="">— оберіть книгу —</option>
          {books.data?.map((b) => <option key={b.id} value={b.id}>{b.title} — {b.author} (вільно {b.copies_available})</option>)}
        </select>
      </Field>
      <Field label="Термін прокату, днів" hint="до 7 днів — повна ставка; 8–21 — знижений коефіцієнт; понад 21 — пільговий тариф">
        <input className="input" type="number" min="1" max="60" value={f.days} onChange={set('days')} />
      </Field>
      <Alert>{error}</Alert>
      {quote && (
        <div className="quote">
          {quote.lines.map((l) => <div key={l.label} className="quote-line"><span>{l.label}</span><b>{money(l.amount)}</b></div>)}
          <div className="quote-line total"><span>Орієнтовна вартість прокату</span><b>{money(quote.rental)}</b></div>
          <div className="quote-line total"><span>Застава до сплати зараз</span><b>{money(quote.deposit)}</b></div>
          <div className="muted">Очікувана дата повернення: {date(quote.expected_return)}</div>
        </div>
      )}
      <div className="modal-actions">
        <button type="button" className="btn btn-ghost" disabled={!f.readerId || !f.bookId} onClick={calc}>Розрахувати</button>
        <button type="button" className="btn" disabled={!quote} onClick={issue}>Прийняти заставу і видати</button>
      </div>
    </Modal>
  );
}

function ReturnModal({ loan, onClose, onDone }) {
  const [damage, setDamage] = useState('none');
  const [note, setNote] = useState('');
  const [error, setError] = useState(null);
  const preview = useLoad(() => api.previewReturn(loan.id, { damage }), [damage]);
  const c = preview.data;

  const submit = async () => {
    try {
      const r = await api.returnBook(loan.id, { damage, note });
      onDone(`Книгу «${loan.title}» повернено. Отримано ${money(r.calculation.total)}, повернено заставу ${money(r.calculation.deposit)}.`);
    } catch (e) { setError(e.message); }
  };
  const lost = async () => {
    if (!window.confirm('Позначити книгу як втрачену? Застава буде утримана, примірник списано.')) return;
    try { await api.markLost(loan.id, { note: note || 'Втрата книги' }); onDone(`Книгу «${loan.title}» списано як втрачену, заставу утримано.`); } catch (e) { setError(e.message); }
  };

  return (
    <Modal title={`Повернення: «${loan.title}»`} onClose={onClose}>
      <p className="muted">{loan.reader_name} · видано {date(loan.issue_date)} · термін до {date(loan.expected_return)}</p>
      <Field label="Стан книги">
        <div className="radio-group">
          {[['none', 'Без пошкоджень'], ['damage_minor', 'Незначне пошкодження'], ['damage_major', 'Суттєве пошкодження']].map(([v, l]) => (
            <label key={v} className={damage === v ? 'active' : ''}><input type="radio" checked={damage === v} onChange={() => setDamage(v)} /> {l}</label>
          ))}
        </div>
      </Field>
      {damage !== 'none' && <Field label="Опис пошкодження"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="напр., порвана обкладинка" /></Field>}
      <Alert>{error || preview.error}</Alert>
      {c && (
        <div className="quote">
          {c.lines.map((l) => <div key={l.label} className={`quote-line ${l.amount < 0 ? 'ok' : ''} ${l.type !== 'rental' && l.amount > 0 ? 'danger' : ''}`}><span>{l.label}</span><b>{money(l.amount)}</b></div>)}
          <div className="quote-line total"><span>До сплати читачем</span><b>{money(c.total)}</b></div>
          <div className="quote-line"><span>Повертається застава</span><b>{money(c.deposit)}</b></div>
          {c.overdueDays > 0 && <div className="danger">Прострочення: {c.overdueDays} дн.</div>}
        </div>
      )}
      <div className="modal-actions">
        <button type="button" className="btn btn-danger-ghost" onClick={lost}>Книгу втрачено</button>
        <button type="button" className="btn" onClick={submit} disabled={!c}>Оформити повернення</button>
      </div>
    </Modal>
  );
}

function ExtendModal({ loan, onClose, onDone }) {
  const [days, setDays] = useState(7);
  const [error, setError] = useState(null);
  const submit = async () => {
    try { const l = await api.extend(loan.id, Number(days)); onDone(`Термін продовжено до ${date(l.expected_return)}`); } catch (e) { setError(e.message); }
  };
  return (
    <Modal title="Продовження терміну" onClose={onClose}>
      <p>«{loan.title}», зараз до {date(loan.expected_return)}</p>
      <Field label="Продовжити на, днів"><input className="input" type="number" min="1" value={days} onChange={(e) => setDays(e.target.value)} /></Field>
      <Alert>{error}</Alert>
      <div className="modal-actions"><button type="button" className="btn" onClick={submit}>Продовжити</button></div>
    </Modal>
  );
}
