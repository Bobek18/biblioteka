import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { useLoad, money, date, Stat, Badge } from '../../components/ui';

export default function Dashboard() {
  const d = useLoad(() => api.dashboard());
  const overdue = useLoad(() => api.loans({ status: 'overdue' }));
  if (!d.data) return <div className="page-loading">Завантаження…</div>;
  const s = d.data;
  return (
    <>
      <div className="page-head"><h1>Огляд абонемента</h1>
        <Link to="/admin/loans?new=1" className="btn">+ Видати книгу</Link></div>
      <div className="stats">
        <Stat label="Найменувань книг" value={s.books} />
        <Stat label="Примірників у фонді" value={`${s.available} / ${s.copies}`} />
        <Stat label="Читачів у картотеці" value={s.readers} />
        <Stat label="Книг на руках" value={s.activeLoans} />
        <Stat label="Прострочено" value={s.overdueLoans} accent={s.overdueLoans ? 'danger' : ''} />
        <Stat label="Застави на руках" value={money(s.depositsHeld)} />
        <Stat label="Дохід за місяць" value={money(s.incomeMonth)} accent="ok" />
        <Stat label="Дохід за весь час" value={money(s.incomeTotal)} accent="ok" />
      </div>
      <div className="two-col">
        <div className="card">
          <h3>Прострочені видачі</h3>
          <table className="table">
            <thead><tr><th>Книга</th><th>Читач</th><th>Термін</th><th /></tr></thead>
            <tbody>
              {overdue.data?.map((l) => (
                <tr key={l.id}><td>{l.title}</td><td>{l.reader_name}</td><td>{date(l.expected_return)}</td>
                  <td><Badge state="overdue">{l.overdue_days} дн.</Badge></td></tr>
              ))}
            </tbody>
          </table>
          {!overdue.data?.length && <p className="muted">Прострочених книг немає</p>}
        </div>
        <div className="card">
          <h3>Найпопулярніші книги</h3>
          <ol className="popular">
            {s.popular.map((b) => <li key={b.id}><b>{b.title}</b> <span className="muted">{b.author}</span><span className="pill">{b.n} видач</span></li>)}
          </ol>
        </div>
      </div>
    </>
  );
}
