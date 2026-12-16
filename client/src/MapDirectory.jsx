import WindowControls from './WindowControls';
import { useState } from 'react';

const paths = {
  pin: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
  layers: 'm3 8 9-5 9 5-9 5-9-5Zm0 5 9 5 9-5M3 18l9 5 9-5',
  chart: 'M4 20V11m7 9V4m7 16v-7',
  traffic: 'm3 17 3-9h12l3 9M5 13h14M4 17h16v3h-3v-2H7v2H4zM7 15h2m6 0h2',
  plus: 'M12 4v16M4 12h16',
  headset: 'M4 14v-3a8 8 0 1 1 16 0v5c0 4-3 5-7 5M4 12h3v6H4zm13 0h3v6h-3z',
  tag: 'M3 3h8l10 10-8 8L3 11Zm4 4h.1',
  chevron: 'm9 5 7 7-7 7',
};

export function MapIcon({ name }) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

export default function MapDirectory({ cities, city, gyms, changeCity, onChoose, onOpen, expanded, toggle, showPrices, togglePrices, showTraffic, toggleTraffic, onlyFavorites, toggleFavorites }) {
  const [query, setQuery] = useState('');
  const results = gyms.filter(gym => (gym.name + ' ' + gym.address).toLocaleLowerCase('uk').includes(query.trim().toLocaleLowerCase('uk')));
  return <>
    <header className="atlas-header">
      <div className="atlas-brand"><span className="atlas-mark" aria-hidden="true"><i /><i /><i /></span>Fitness Clubs</div>
      <span className="atlas-page">Карта залів</span>
      <button className="atlas-traffic" aria-label="Дорожній рух" title="Дорожній рух" aria-pressed={showTraffic} onClick={toggleTraffic}>
        <MapIcon name="traffic" /><span>Дорожній рух</span>
      </button>
      <label className="atlas-city"><MapIcon name="pin" />
        <select aria-label="Оберіть місто" value={city.name} onChange={e => { setQuery(''); changeCity(cities.find(c => c.name === e.target.value)); }}>
          {cities.map(c => <option key={c.name}>{c.name}</option>)}
        </select>
      </label>
    </header>
    <aside className="atlas-directory">
      <WindowControls key={expanded ? "open" : "closed"} />
      <button className="atlas-heading" aria-expanded={expanded} onClick={toggle}>
        <span>Зали поруч</span><b>{gyms.length}</b><span className="atlas-fold" aria-hidden="true">{expanded ? '−' : '+'}</span>
      </button>
      {expanded && <div className="atlas-directory-body">
        <label className="atlas-search"><MapIcon name="search" /><input type="search" aria-label="Пошук залів" placeholder="Назва залу або адреса" value={query} onChange={e => setQuery(e.target.value)} /></label>
        <div className="atlas-results">
          {results.map(gym => <div className="atlas-result-row" key={gym.id}><button className="atlas-result" onClick={() => onChoose(gym)}>
            <span className="atlas-result-text"><strong>{gym.name}</strong><small>{gym.address}</small></span>
            <MapIcon name="chevron" />
          </button><button className="atlas-open" aria-label={'Відкрити картку ' + gym.name} onClick={() => onOpen(gym)}>Про зал</button></div>)}
          {!results.length && <p>{onlyFavorites && !gyms.length ? 'У цьому місті ще немає обраних залів.' : 'Залів не знайдено'}</p>}
        </div>
        <button className="atlas-prices" aria-pressed={showPrices} onClick={togglePrices}><MapIcon name="tag" />Ціни на карті<span aria-hidden="true" /></button>
        <button className="atlas-prices" aria-pressed={onlyFavorites} onClick={toggleFavorites}><b aria-hidden="true">♡</b>Лише обрані<span aria-hidden="true" /></button>
      </div>}
    </aside>
  </>;
}
