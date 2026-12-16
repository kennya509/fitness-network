import { conditions, conditionAt } from './trafficModel';
import { Pane, Polyline } from 'react-leaflet';
import roads from './trafficRoads.json';

export default function CityTraffic({ city, tick }) {
  const segments = roads[city.name];
  if (!segments?.length) return null;
  const states = segments.map((_, index) => conditionAt(tick, index, city.coords[0]));
  return <>
    <Pane name="city-traffic" style={{ zIndex: 390, pointerEvents: 'none' }}>
      {segments.map((positions, index) => <Polyline key={index} positions={positions}
        interactive={false} pathOptions={{ color: states[index].color, weight: 6, opacity: 0.88 }}
        attribution='Дороги: &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · OSRM' />)}
    </Pane>
    <aside className="traffic-legend" aria-label="Модель дорожнього руху">
      <strong>{city.name} · Демо-трафік</strong>
      <div>{conditions.map(state => <span key={state.label}><i style={{ background: state.color }} />{state.label}
        <b>{states.filter(value => value === state).length}</b></span>)}</div>
      <small>Кількість ділянок · оновлення кожні 15 с</small>
    </aside>
  </>;
}
