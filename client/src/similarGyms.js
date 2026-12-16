export function monthlyTariffs(gym) {
  return (gym.tariffs ?? []).filter(t => /^(?:1\s*)?місяць$/iu.test(t.period.trim()));
}

function features(gym) {
  const prices = monthlyTariffs(gym).map(t => {
    const match = t.amount.replace(/\s/g, '').match(/^(\d+(?:[.,]\d{1,2})?)(?:грн\.?|₴|UAH)?$/iu);
    return match ? Number(match[1].replace(',', '.')) : NaN;
  }).filter(Number.isFinite);
  const equipment = new Set((gym.equipment ?? []).map(item =>
    item.name.normalize('NFKC').toLocaleLowerCase('uk').replace(/i/g, 'і').replace(/[’'ʼ]/g, '’').replace(/\s+/g, ' ').trim()
  ).filter(Boolean));
  return { gym, price: prices.length ? Math.min(...prices) : null, capacity: gym.capacity > 0 ? gym.capacity : null, equipment };
}

export function similarGyms(source, cityGyms) {
  const target = features(source);
  const candidates = cityGyms.filter(g => g.id !== source.id).map(features);
  const ranges = {};
  for (const key of ['price', 'capacity']) {
    const values = [target, ...candidates].map(f => f[key]).filter(Number.isFinite);
    ranges[key] = values.length ? Math.max(...values) - Math.min(...values) : 0;
  }
  const ranked = [];
  for (const candidate of candidates) {
    const distances = [];
    const reasons = [];
    for (const key of ['price', 'capacity']) {
      if (target[key] === null) continue;
      if (candidate[key] === null) { distances.push(1); continue; }
      const gap = Math.abs(candidate[key] - target[key]);
      distances.push(ranges[key] ? gap / ranges[key] : 0);
      if (key === 'price') reasons.push(gap ? 'Різниця в ціні: ' + gap.toLocaleString('uk-UA') + ' грн/міс.' : 'Така сама місячна ціна');
      else reasons.push(gap ? 'Різниця в місткості: ' + gap + ' ос.' : 'Однакова місткість');
    }
    if (target.equipment.size) {
      const shared = [...target.equipment].filter(name => candidate.equipment.has(name));
      const union = new Set([...target.equipment, ...candidate.equipment]);
      distances.push(1 - shared.length / union.size);
      if (shared.length) reasons.unshift('Спільні тренажери: ' + shared.length);
    }
    if (!reasons.length && !(target.equipment.size && candidate.equipment.size)) continue;
    const latGap = candidate.gym.lat - source.lat;
    const lngGap = (candidate.gym.lng - source.lng) * Math.cos(source.lat * Math.PI / 180);
    ranked.push({ gym: candidate.gym, reasons: reasons.length ? reasons : ['Інший набір тренажерів'],
      distance: distances.reduce((sum, value) => sum + value, 0) / distances.length,
      proximity: Math.hypot(latGap, lngGap) });
  }
  // For equally similar clubs, prefer the one closer to the selected gym.
  return ranked.sort((a, b) => a.distance - b.distance || a.proximity - b.proximity || a.gym.id - b.gym.id).slice(0, 3);
}
