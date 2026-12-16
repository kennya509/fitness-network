export default function FavoriteButton({ active, toggle }) {
  const label = active ? 'Вилучити з обраних' : 'Додати до обраних';
  return <button type="button" className="favorite-heart" aria-label={label} title={label}
    aria-pressed={active} onClick={toggle}>{active ? '♥' : '♡'}</button>;
}

