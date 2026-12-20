import { useState } from 'react';
import { api } from '../../api/client';
import { useLoad, money, date, Alert } from '../../components/ui';

const TABS = [['fund', 'Книжковий фонд'], ['issued', 'Видані книги'], ['finance', 'Фінансовий стан']];

function cell(v, type) {
  if (type === 'money') return money(v);
  if (type === 'date') return date(v);
  return v ?? '—';
}

export default function Reports() {
  const [code, setCode] = useState('fund');
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const genres = useLoad(() => api.genres());
  const [genreId, setGenreId] = useState('');
  const params = code === 'issued' ? { onlyOverdue: onlyOverdue || undefined } : code === 'finance' ? { from, to } : { genreId };
  const rep = useLoad(() => api.report(code, params), [code, onlyOverdue, from, to, genreId]);
  const r = rep.data;
  const maxIncome = r?.code === 'finance' ? Math.max(...r.rows.map((x) => x.income), 1) : 1;

  return (
    <>
      <div className="page-head no-print">
        <h1>Звіти</h1>
        <button type="button" className="btn btn-ghost" onClick={() => window.print()}>Друк / PDF</button>
      </div>
      <div className="tabs no-print">
        {TABS.map(([c, l]) => <button type="button" key={c} className={code === c ? 'active' : ''} onClick={() => setCode(c)}>{l}</button>)}
      </div>
      <div className="toolbar no-print">
        {code === 'fund' && (
          <select className="input" value={genreId} onChange={(e) => setGenreId(e.target.value)}>
            <option value="">Усі жанри</option>{genres.data?.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        )}
        {code === 'issued' && <label className="check"><input type="checkbox" checked={onlyOverdue} onChange={(e) => setOnlyOverdue(e.target.checked)} /> лише прострочені</label>}
        {code === 'finance' && (
          <>
            <label className="field inline"><span>з</span><input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
            <label className="field inline"><span>по</span><input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
          </>
        )}
      </div>
      <Alert>{rep.error}</Alert>
      {r && (
        <div className="card report">
          <h2>{r.title}</h2>
          <div className="muted">Сформовано {new Date(r.generatedAt).toLocaleString('uk-UA')}
            {r.period && ` · період ${r.period.from ? date(r.period.from) : '…'} – ${r.period.to ? date(r.period.to) : '…'}`}</div>
          <div className="summary">
            {r.summary.map((s) => <div key={s.label}><span>{s.label}</span><b>{s.type === 'money' ? money(s.value) : s.value}</b></div>)}
          </div>
          {r.code === 'finance' && (
            <div className="bars" aria-label="Дохід по місяцях">
              {r.rows.map((x) => (
                <div key={x.month} className="bar-col">
                  <div className="bar-stack" style={{ height: `${(x.income / maxIncome) * 140}px` }}>
                    <div className="bar-fine" style={{ height: `${(x.fines / (x.income || 1)) * 100}%` }} />
                  </div>
                  <small>{x.month}</small>
                </div>
              ))}
              <div className="legend"><span className="lg-rent" /> прокат <span className="lg-fine" /> штрафи</div>
            </div>
          )}
          <table className="table">
            <thead><tr>{r.columns.map((c) => <th key={c.key}>{c.label}</th>)}</tr></thead>
            <tbody>
              {r.rows.map((row, i) => (
                // eslint-disable-next-line react/no-array-index-key
                <tr key={i} className={row.overdue ? 'row-danger' : ''}>
                  {r.columns.map((c) => <td key={c.key}>{cell(row[c.key], c.type)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
          {r.notes.length > 0 && <ul className="notes-list">{r.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
        </div>
      )}
    </>
  );
}
