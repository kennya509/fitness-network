import { useId, useState } from 'react';
import WindowControls from './WindowControls';

export default function SiteDialog({ request, finish }) {
  const titleId = useId();
  const [value, setValue] = useState(request.value || '');
  return <dialog open className="site-dialog" aria-labelledby={titleId}
    onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); finish(null); } }}>
    <WindowControls />
    <h3 id={titleId} data-window-action="title">{request.title}</h3>
    {request.image ? <>
      <img src={request.image} alt={request.title} />
      <button autoFocus onClick={() => finish(null)}>Закрити</button>
    </> : <form onSubmit={e => { e.preventDefault(); finish(request.value === undefined ? true : value.trim()); }}>
      {request.value !== undefined && <input autoFocus aria-label={request.title} value={value} onChange={e => setValue(e.target.value)} />}
      <button autoFocus={request.value === undefined} type="button" onClick={() => finish(null)}>Скасувати</button>
      <button type="submit">{request.value === undefined ? 'Видалити' : 'Зберегти'}</button>
    </form>}
  </dialog>;
}
