import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import axios from 'axios';
import guestKey from './guestKey';
import './GymReviews.css';

const Reviews = createContext(null);

export function GymReviewsProvider({ gymId, children }) {
  const [client] = useState(() => axios.create({
    baseURL: '/api/gyms/' + gymId + '/reviews',
    headers: { 'X-Chat-Guest': guestKey() }
  }));
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [offline, setOffline] = useState(false);
  const revision = useRef(0);
  useEffect(() => {
    const controller = new AbortController();
    let timer;
    async function refresh() {
      const version = revision.current;
      try {
        const result = await client.get('', { signal: controller.signal });
        if (!controller.signal.aborted && version === revision.current) {
          setData(result.data);
          setOffline(false);
        }
      } catch {
        if (!controller.signal.aborted) setOffline(true);
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(refresh, 5000);
      }
    }
    refresh();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [client]);

  async function save(stars, text) {
    if (busy) return false;
    setBusy(true);
    setError('');
    try {
      await client.put('', { stars, text });
      revision.current++;
      const result = await client.get('');
      revision.current++;
      setData(result.data);
      setOffline(false);
      return true;
    } catch {
      setError('Не вдалося підтвердити збереження. Спробуйте ще раз.');
      return false;
    } finally {
      setBusy(false);
    }
  }
  return <Reviews.Provider value={{ data, busy, save, error: error || (offline ? 'Немає зв’язку з відгуками.' : '') }}>{children}</Reviews.Provider>;
}

export function GymStars({ openReviews }) {
  const { data, save, busy, error } = useContext(Reviews);
  const [preview, setPreview] = useState(null);
  const mine = data?.mine?.stars;
  const value = preview ?? mine ?? Math.round(data?.average || 0);
  return <div className="gym-rating">
    <div role="group" aria-label="Ваша оцінка залу" className="gym-stars" onMouseLeave={() => setPreview(null)}>
      {[1, 2, 3, 4, 5].map(n => <button key={n} aria-label={'Оцінити на ' + n + ' із 5'} aria-pressed={mine === n}
        disabled={!data || busy} onMouseEnter={() => setPreview(n)} onFocus={() => setPreview(n)} onBlur={() => setPreview(null)}
        onClick={() => { setPreview(null); save(n); }} className={n <= value ? 'filled' : ''}>{n <= value ? '★' : '☆'}</button>)}
    </div>
    <button className="gym-rating-summary" onClick={openReviews}>
      {data?.count ? data.average.toLocaleString('uk-UA', { maximumFractionDigits: 1 }) + '/5 · ' + data.count + ' оц.' : 'Оцінити зал'} · Відгуки
    </button>
    {mine && <small>Ваша оцінка: {mine}/5</small>}
    {error && <small role="status">{error}</small>}
  </div>;
}

export function GymReviews() {
  const inputId = useId();
  const { data, busy, error, save } = useContext(Reviews);
  const [draft, setDraft] = useState(null);
  const text = draft ?? data?.mine?.text ?? '';
  return <section className="gym-reviews">
    <h2>Відгуки про зал</h2>
    <form onSubmit={async e => { e.preventDefault(); if (await save(data.mine.stars, text)) setDraft(null); }}>
      <label htmlFor={inputId}>Ваш відгук</label>
      <textarea id={inputId} maxLength={800} rows={3} value={text} onChange={e => setDraft(e.target.value)}
        placeholder="Що вам сподобалося в залі?" />
      <div>{!data?.mine && <small>Спочатку оберіть зірки біля назви залу.</small>}
        <button disabled={!data?.mine || draft === null || busy}>Зберегти відгук</button></div>
    </form>
    {!data && <p role="status">{error || 'Завантаження відгуків…'}</p>}
    {data?.reviews.map(review => <article key={review.name + review.updatedAt}>
      <header><strong>{review.mine ? 'Ви' : review.name}</strong>{review.demo && <small>Демо-відгук</small>}
        <b aria-label={review.stars + ' із 5'}>★ {review.stars}/5</b></header>
      <p>{review.text}</p>
    </article>)}
  </section>;
}
