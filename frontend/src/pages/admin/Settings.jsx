import { useState, useEffect } from 'react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useLoad, Field, Alert } from '../../components/ui';

const LABELS = {
  short_term_max_days: ['Короткостроковий прокат — до, днів', 'повна денна ставка'],
  medium_term_max_days: ['Середньостроковий прокат — до, днів', ''],
  medium_term_coef: ['Коефіцієнт середньострокового прокату', 'множник до денної ставки'],
  long_term_coef: ['Коефіцієнт довгострокового прокату', 'діє після першого тижня'],
  overdue_multiplier: ['Множник штрафу за день прострочення', 'штраф = денна ставка × множник'],
  damage_minor_pct: ['Штраф за незначне пошкодження, % застави', ''],
  damage_major_pct: ['Штраф за суттєве пошкодження, % застави', ''],
  max_loan_days: ['Максимальний термін прокату, днів', ''],
};

export default function Settings() {
  const { isAdmin } = useAuth();
  const settings = useLoad(() => api.settings());
  const cats = useLoad(() => api.categories());
  const [f, setF] = useState({});
  const [msg, setMsg] = useState(null);
  useEffect(() => { if (settings.data) setF(settings.data); }, [settings.data]);

  const save = async () => {
    setMsg(null);
    try { await api.saveSettings(f); setMsg({ kind: 'ok', text: 'Тарифи збережено' }); } catch (e) { setMsg({ kind: 'error', text: e.message }); }
  };
  const saveCat = async (c) => {
    try { await api.updateCategory(c.code, { discount_pct: Number(c.discount_pct), max_books: Number(c.max_books) }); cats.reload(); setMsg({ kind: 'ok', text: `Категорію «${c.name}» оновлено` }); } catch (e) { setMsg({ kind: 'error', text: e.message }); }
  };

  return (
    <>
      <div className="page-head"><h1>Тарифи, штрафи та знижки</h1></div>
      {!isAdmin && <Alert kind="info">Змінювати налаштування може лише адміністратор.</Alert>}
      <Alert kind={msg?.kind}>{msg?.text}</Alert>
      <div className="two-col">
        <div className="card">
          <h3>Тарифи прокату і штрафи</h3>
          {Object.entries(LABELS).map(([k, [label, hint]]) => (
            <Field key={k} label={label} hint={hint}>
              <input className="input" type="number" step="0.01" disabled={!isAdmin} value={f[k] ?? ''} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
            </Field>
          ))}
          {isAdmin && <button type="button" className="btn" onClick={save}>Зберегти тарифи</button>}
        </div>
        <div className="card">
          <h3>Категорії читачів і знижки</h3>
          <table className="table">
            <thead><tr><th>Категорія</th><th>Знижка, %</th><th>Ліміт книг</th><th /></tr></thead>
            <tbody>
              {cats.data?.map((c, i) => (
                <tr key={c.code}>
                  <td>{c.name}</td>
                  <td><input className="input sm" type="number" disabled={!isAdmin} value={c.discount_pct}
                    onChange={(e) => { const d = [...cats.data]; d[i] = { ...c, discount_pct: e.target.value }; cats.setData(d); }} /></td>
                  <td><input className="input sm" type="number" disabled={!isAdmin} value={c.max_books}
                    onChange={(e) => { const d = [...cats.data]; d[i] = { ...c, max_books: e.target.value }; cats.setData(d); }} /></td>
                  <td>{isAdmin && <button type="button" className="btn btn-sm btn-ghost" onClick={() => saveCat(c)}>Зберегти</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted">Студенти та пенсіонери отримують знижку на вартість прокату (для пенсіонерів — не менше 5 грн).
            Для пільгової категорії знижка поширюється також на штраф за прострочення.</p>
        </div>
      </div>
    </>
  );
}
