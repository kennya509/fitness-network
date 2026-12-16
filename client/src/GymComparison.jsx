import { useEffect, useState } from 'react';
import axios from 'axios';
import { monthlyTariffs } from './similarGyms';

function monthlyTariff(gym) {
  const tariffs = monthlyTariffs(gym);
  return tariffs?.map(t => t.amount).join(' / ') || 'Не вказано';
}

export default function GymComparison({ gyms, initialIds = [] }) {
  const [selection, setIds] = useState(initialIds);
  const [ratings, setRatings] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    axios.get('/api/gyms/ratings', { signal: controller.signal })
      .then(result => setRatings(result.data))
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, []);
  if (gyms.length < 2) return <p>Для порівняння потрібно два зали у вибраному місті.</p>;
  const ids = selection.length === 2 && selection.every(id => gyms.some(g => g.id === id))
    ? selection : gyms.slice(0, 2).map(g => g.id);
  const pair = ids.map(id => gyms.find(g => g.id === id));
  const rows = [
    ['Абонемент на місяць', monthlyTariff],
    ['Вільні місця', g => Math.max(0, g.capacity - g.current_visitors) + ' із ' + g.capacity],
    ['Оцінка відвідувачів', g => {
      if (!ratings) return failed ? 'Не вдалося завантажити' : 'Завантаження…';
      const rating = ratings[g.id];
      return rating ? '★ ' + rating.average.toLocaleString('uk-UA', { maximumFractionDigits: 1 }) + '/5 · ' + rating.count + ' оц.' : 'Ще немає оцінок';
    }],
    ['Тренажери', g => g.equipment?.map(e => e.name).join(', ') || 'Не вказано'],
  ];
  return <div className="gym-compare">
    <div className="gym-compare-picks">{pair.map((gym, i) => <label key={i}>Зал {i + 1}
      <select value={gym.id} onChange={e => {
        const id = Number(e.target.value);
        setIds(id === ids[1 - i] ? [ids[1], ids[0]] : ids.map((old, j) => j === i ? id : old));
      }}>{gyms.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
    </label>)}</div>
    <table><thead><tr><th>Показник</th>{pair.map(g => <th key={g.id}>{g.name}</th>)}</tr></thead>
      <tbody>{rows.map(([label, value]) => <tr key={label}><th scope="row">{label}</th>{pair.map(g => <td key={g.id}>{value(g)}</td>)}</tr>)}</tbody>
    </table>
  </div>;
}
