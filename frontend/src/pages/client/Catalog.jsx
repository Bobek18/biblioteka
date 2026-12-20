import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { useLoad, money, Empty, Alert } from '../../components/ui';

const VALUE = { standard: 'Звичайна', valuable: 'Цінна', rare: 'Рідкісна' };

export default function Catalog() {
  const [q, setQ] = useState('');
  const [genreId, setGenreId] = useState('');
  const [available, setAvailable] = useState(false);
  const genres = useLoad(() => api.genres());
  const books = useLoad(() => api.books({ q, genreId, available: available || undefined }), [q, genreId, available]);

  return (
    <>
      <section className="hero">
        <h1>Книжковий абонемент</h1>
        <p>Беріть книги напрокат: вносите заставу, читаєте, повертаєте — і отримуєте заставу назад.
          Вартість прокату залежить від книги та терміну, а для студентів, пенсіонерів і пільговиків діють знижки.</p>
      </section>

      <div className="toolbar">
        <input className="input grow" placeholder="Пошук за назвою або автором…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input" value={genreId} onChange={(e) => setGenreId(e.target.value)}>
          <option value="">Усі жанри</option>
          {genres.data?.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
        <label className="check">
          <input type="checkbox" checked={available} onChange={(e) => setAvailable(e.target.checked)} /> лише в наявності
        </label>
      </div>

      <Alert>{books.error}</Alert>
      {books.data && !books.data.length && <Empty>Нічого не знайдено</Empty>}
      <div className="book-grid">
        {books.data?.map((b) => (
          <Link to={`/books/${b.id}`} key={b.id} className="book-card">
            <div className={`book-cover cover-${(b.genre_id % 6) + 1}`}>
              <span>{b.title}</span>
              {b.value_class !== 'standard' && <em className={`tag tag-${b.value_class}`}>{VALUE[b.value_class]}</em>}
            </div>
            <div className="book-info">
              <strong>{b.title}</strong>
              <span className="muted">{b.author}</span>
              <span className="genre">{b.genre}</span>
              <div className="book-prices">
                <span>від {money(b.daily_rate)}/день</span>
                <span className={b.copies_available ? 'ok' : 'no'}>
                  {b.copies_available ? `в наявності: ${b.copies_available} з ${b.copies_total}` : 'усі примірники видано'}
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
