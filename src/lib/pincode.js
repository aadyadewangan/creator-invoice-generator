import { INDIAN_STATES } from './constants';

// Free India Post API (no key). Returns the post offices for a pincode with District and State.
const API = 'https://api.postalpincode.in/pincode/';
const cache = new Map();

const norm = (s) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z]/g, '');
// India Post still uses some older territory names.
const ALIASES = {
  andamanandnicobar: 'Andaman and Nicobar Islands',
  damananddiu: 'Dadra and Nagar Haveli and Daman and Diu',
  dadraandnagarhaveli: 'Dadra and Nagar Haveli and Daman and Diu',
  pondicherry: 'Puducherry',
  orissa: 'Odisha',
  newdelhi: 'Delhi',
};
const matchState = (name) => {
  const key = norm(name || '');
  return ALIASES[key] || INDIAN_STATES.find((s) => norm(s) === key) || '';
};

/** Resolves to { city, state } or null if the pincode doesn't exist. Rejects on network failure. */
export async function lookupPincode(pin) {
  if (cache.has(pin)) return cache.get(pin);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(API + pin, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const office = data?.[0]?.Status === 'Success' ? data[0].PostOffice?.[0] : null;
    const place = office ? { city: office.District, state: matchState(office.State) } : null;
    cache.set(pin, place);
    return place;
  } finally {
    clearTimeout(timer);
  }
}
