export default function guestKey() {
  const storageKey = 'fitness-community-guest';
  let key = localStorage.getItem(storageKey);
  if (!key) {
    key = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(storageKey, key);
  }
  return key;
}
