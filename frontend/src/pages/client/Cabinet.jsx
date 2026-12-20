import { useEffect } from 'react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useLoad, money, date, Badge, Empty, Stat } from '../../components/ui';

export default function Cabinet() {
  const { user } = useAuth();
  const loans = useLoad(() => api.myLoans());
  const notes = useLoad(() => api.myNotifications());
  const r = user.reader;

  useEffect(() => {
    if (notes.data?.some((n) => !n.is_read)) api.readNotifications();
  }, [notes.data]);

  const all = loans.data || [];
  const active = all.filter((l) => ['active', 'overdue'].includes(l.state));
  const history = all.filter((l) => !['active', 'overdue'].includes(l.state));
  const spent = history.reduce((s, l) => s + (l.rental_cost || 0) - (l.discount_amount || 0) + (l.fine_amount || 0), 0);

  return (
    <div className="cabinet">
      <h1>Особистий кабінет</h1>
      {r && (
        <div className="card profile">
          <div>
            <h3>{r.last_name} {r.first_name} {r.middle_name}</h3>
            <div className="muted">{r.address} · {r.phone}</div>
          </div>
          <div className="profile-cat">
            <span>Категорія</span>
            <b>{r.category_name}</b>
            <span>{r.discount_pct ? `знижка ${r.discount_pct}%` : 'без знижки'} · до {r.max_books} книг одночасно</span>
          </div>
        </div>
      )}

      <div className="stats">
        <Stat label="Книг на руках" value={active.length} />
        <Stat label="Прострочено" value={active.filter((l) => l.state === 'overdue').length} accent={active.some((l) => l.state === 'overdue') ? 'danger' : ''} />
        <Stat label="Застава на руках" value={money(active.reduce((s, l) => s + l.deposit_paid, 0))} />
        <Stat label="Сплачено за весь час" value={money(spent)} />
      </div>

      <div className="two-col">
        <div>
          <h2>Мої книги</h2>
          {!active.length && <Empty>Зараз у вас немає книг</Empty>}
          {active.map((l) => (
            <div key={l.id} className={`card loan-card ${l.state}`}>
              <div>
                <b>{l.title}</b> <span className="muted">— {l.author}</span>
                <div className="muted">Видано {date(l.issue_date)} · повернути до <b>{date(l.expected_return)}</b></div>
              </div>
              <Badge state={l.state}>{l.state === 'overdue' ? `прострочено ${l.overdue_days} дн.` : l.state_label}</Badge>
            </div>
          ))}

          <h2>Історія звернень</h2>
          <table className="table">
            <thead><tr><th>Книга</th><th>Видано</th><th>Повернено</th><th>Прокат</th><th>Знижка</th><th>Штраф</th></tr></thead>
            <tbody>
              {history.map((l) => (
                <tr key={l.id}>
                  <td>{l.title}</td><td>{date(l.issue_date)}</td><td>{date(l.actual_return)}</td>
                  <td>{money(l.rental_cost)}</td><td>{l.discount_amount ? `−${money(l.discount_amount)}` : '—'}</td>
                  <td className={l.fine_amount ? 'danger' : ''}>{l.fine_amount ? money(l.fine_amount) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!history.length && <Empty>Історія порожня</Empty>}
        </div>
        <div>
          <h2>Сповіщення</h2>
          {!notes.data?.length && <Empty>Сповіщень немає</Empty>}
          <ul className="notes">
            {notes.data?.map((n) => (
              <li key={n.id} className={n.is_read ? '' : 'unread'}>
                <div>{n.message}</div>
                <small className="muted">{new Date(`${n.created_at}Z`).toLocaleString('uk-UA')}</small>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
