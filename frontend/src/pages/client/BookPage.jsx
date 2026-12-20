import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useLoad, money, Alert } from '../../components/ui';

const VALUE = { standard: 'Звичайна', valuable: 'Цінна', rare: 'Рідкісна' };

export default function BookPage() {
  const { id } = useParams();
  const { user, isStaff } = useAuth();
  const book = useLoad(() => api.book(id), [id]);
  const [days, setDays] = useState(14);
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState(null);

  const calc = async () => {
    setError(null);
    try { setQuote(await api.myQuote({ bookId: Number(id), days: Number(days) })); } catch (e) { setError(e.message); }
  };

  if (book.error) return <Alert>{book.error}</Alert>;
  const b = book.data;
  if (!b) return <div className="page-loading">Завантаження…</div>;
  const available = b.copies.filter((c) => c.status === 'available').length;

  return (
    <div className="book-page">
      <Link to="/" className="back">← до каталогу</Link>
      <div className="book-layout">
        <div className={`book-cover big cover-${(b.genre_id % 6) + 1}`}><span>{b.title}</span></div>
        <div>
          <h1>{b.title}</h1>
          <p className="lead">{b.author}{b.year ? `, ${b.year}` : ''}</p>
          <p>{b.description}</p>
          <dl className="props">
            <dt>Жанр</dt><dd>{b.genre}</dd>
            <dt>Цінність</dt><dd>{VALUE[b.value_class]}</dd>
            <dt>Заставна вартість</dt><dd>{money(b.deposit)}</dd>
            <dt>Базова вартість прокату</dt><dd>{money(b.daily_rate)} / день</dd>
            <dt>Примірники</dt><dd>{available} вільних із {b.copies.filter((c) => c.status !== 'written_off').length}</dd>
          </dl>

          <div className="card calc">
            <h3>Розрахунок вартості прокату</h3>
            {user && !isStaff ? (
              <>
                <div className="row">
                  <label className="field inline">
                    <span>Термін, днів</span>
                    <input className="input" type="number" min="1" max="60" value={days} onChange={(e) => setDays(e.target.value)} />
                  </label>
                  <button type="button" className="btn" onClick={calc}>Розрахувати</button>
                </div>
                <Alert>{error}</Alert>
                {quote && (
                  <div className="quote">
                    {quote.lines.map((l) => (
                      <div key={l.label} className="quote-line"><span>{l.label}</span><b>{money(l.amount)}</b></div>
                    ))}
                    <div className="quote-line total"><span>Вартість прокату (сплачується при поверненні)</span><b>{money(quote.rental)}</b></div>
                    <div className="quote-line"><span>Застава (повертається)</span><b>{money(quote.deposit)}</b></div>
                    <p className="muted">Повернути до {new Date(quote.expected_return).toLocaleDateString('uk-UA')}.
                      Щоб узяти книгу, зверніться на абонемент з документом.</p>
                  </div>
                )}
              </>
            ) : (
              <p className="muted">
                {isStaff ? 'Видача книг оформлюється в адмін-панелі.' : <><Link to="/login">Увійдіть</Link>, щоб розрахувати вартість з урахуванням вашої знижки.</>}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
