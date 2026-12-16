import WindowControls, { PopupWindowControls } from './WindowControls';
import SiteDialog from './SiteDialog';
import { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import CommunityChat, { chatApi } from './CommunityChat';
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents, Polyline } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import './App.css';
import MapDirectory, { MapIcon } from './MapDirectory';
import CityTraffic from './CityTraffic';
import GymComparison from './GymComparison';
import GymWindow from './GymWindow';
import FavoriteButton from './FavoriteButton';
import { raiseWindow } from './windowStack';
import { conditionAt, interval as trafficInterval, roadDistances } from './trafficModel';
import trafficRoads from './trafficRoads.json';
import './MapScreen.css';
import './GymScreen.css';
import L from 'leaflet';

const CITIES = [
  { name: 'Чернівці', coords: [48.28, 25.93] },
  { name: 'Львів', coords: [49.8397, 24.0297] },
  { name: 'Київ', coords: [50.4501, 30.5234] },
  { name: 'Одеса', coords: [46.4825, 30.7233] }
];

const MAP_LAYERS = [
  { name: '🗺️ Стандартна', url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png' },
  { name: '🛰️ Супутник', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}' },
  { name: '🌙 Темна', url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png' }
];

const FAQS = [
  { q: "Не вантажиться зал", a: "Спробуйте оновити сторінку (клавіша F5) або перевірте інтернет-з'єднання." },
  { q: "Маршрут будується неправильно", a: "Переконайтеся, що ви обрали правильний транспорт (пішки/авто). Автомаршрут не йде через парки." },
  { q: "Як купити абонемент?", a: "Натисніть 'Детальніше' на залі, перейдіть у вкладку 'Прайс' та оберіть тариф." }
];

function MapController({ targetView }) {
  const map = useMap();
  useEffect(() => {
    if (targetView) {
      map.flyTo(targetView.coords, targetView.zoom, { animate: true, duration: 1.5 });
    }
  }, [targetView, map]);
  return null;
}

function MapClickHandler({ routingGym, onLocationSelect, pickingLocationForGym, onNewGymLocationSelect }) {
  useMapEvents({
    click(e) {
      if (routingGym) onLocationSelect(e.latlng);
      if (pickingLocationForGym) onNewGymLocationSelect(e.latlng);
    }
  });
  return null;
}

const getMarkerIcon = (current, capacity) => {
  return L.divIcon({
    className: 'atlas-marker',
    html: '<span style="--marker-color:' + getDotColor(current, capacity) + '"><i></i></span>',
    iconSize: [32, 38], iconAnchor: [16, 38], popupAnchor: [0, -34],
  });
};

const getDotColor = (current, capacity) => {
  const percent = (current / capacity) * 100;
  if (percent <= 60) return '#28a745';
  if (percent <= 90) return '#007bff';
  return '#dc3545';
};

const getUserIcon = () => {
  return L.divIcon({
    className: 'user-location-marker',
    html: `<div class="user-loc-dot"></div><div class="user-loc-pulse"></div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10]
  });
};

const getStartRouteIcon = () => {
  return L.divIcon({
    className: 'start-route-marker',
    html: `📍`,
    iconSize: [30, 30],
    iconAnchor: [15, 30]
  });
};

const formatDuration = (seconds) => {
  const m = Math.round(seconds / 60);
  if (m < 60) return `${m} хв`;
  const h = Math.floor(m / 60);
  const mins = m % 60;
  return `${h} год ${mins} хв`;
};

const formatDistance = (meters) => {
  if (meters < 1000) return `${meters.toFixed(0)} м`;
  return `${(meters / 1000).toFixed(1)} км`;
};

function App() {
  const [favorites, setFavorites] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('fitness-favorite-gyms') || '[]');
      return Array.isArray(saved) ? saved.filter(Number.isInteger) : [];
    } catch { return []; }
  });
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  function toggleFavorite(id) {
    const next = favorites.includes(id) ? favorites.filter(value => value !== id) : [...favorites, id];
    setFavorites(next);
    try { localStorage.setItem('fitness-favorite-gyms', JSON.stringify(next)); }
    catch { showToast('Не вдалося зберегти обрані зали в браузері.', 'info'); }
  }
  const [gyms, setGyms] = useState([]);
  const [isHeaderOpen, setIsHeaderOpen] = useState(() => window.innerWidth > 700);
  const mapRef = useRef(null);
  const markerRefs = useRef(new Map());

  const [showAdminButton, setShowAdminButton] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminToken, setAdminToken] = useState('');
  const [communityOpen, setCommunityOpen] = useState(false);
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');

  const [isAddingGym, setIsAddingGym] = useState(false);
  const [newGymData, setNewGymData] = useState({ name: '', address: '', capacity: 30, lat: '', lng: '' });
  const [pickingLocationForGym, setPickingLocationForGym] = useState(false);

  const [subscribedGymId, setSubscribedGymId] = useState(null);
  const subscribedGymIdRef = useRef(null);
  
  const [currentCity, setCurrentCity] = useState(CITIES[0]);
  const cityGyms = gyms.filter(gym => L.latLng(currentCity.coords).distanceTo([gym.lat, gym.lng]) < 30000);
  const visibleGyms = onlyFavorites ? gyms.filter(g => favorites.includes(g.id)) : gyms;
  const [targetView, setTargetView] = useState(null); 
  const [userLocation, setUserLocation] = useState(null);

  const [activeLayer, setActiveLayer] = useState(MAP_LAYERS[0]);
  const [showLayerMenu, setShowLayerMenu] = useState(false);

  const [routingGym, setRoutingGym] = useState(null); 
  const [startPoint, setStartPoint] = useState(null);
  const [routeCoords, setRouteCoords] = useState([]);
  const [addressInput, setAddressInput] = useState('');
  
  const [routingProfile, setRoutingProfile] = useState('driving'); 
  const [routeInfo, setRouteInfo] = useState(null); 

  // === СТАНИ ЧАТУ ПІДТРИМКИ ===
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState([{ id: 1, sender: 'admin', text: 'Привіт! Чим можу допомогти?' }]);
  const [chatInput, setChatInput] = useState('');
  const [hasUnreadAdmin, setHasUnreadAdmin] = useState(false);
  const [hasUnreadUser, setHasUnreadUser] = useState(false);
  const chatBodyRef = useRef(null);

  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const toastTimeout = useRef(null);
  const [windows, setWindows] = useState([]);
  function openWindow(entry) {
    const id = JSON.stringify([entry.kind, entry.gymId, entry.itemId, entry.image, entry.ids, entry.city?.name]);
    const existing = document.getElementById('workspace-' + id);
    if (existing) {
      const panel = existing.querySelector('.window-draggable');
      if (panel) raiseWindow(panel);
      return;
    }
    setWindows(prev => prev.some(w => w.id === id) ? prev : [...prev, { ...entry, id }]);
  }
  function closeWindow(id) { setWindows(prev => prev.filter(w => w.id !== id)); }
  function gymCity(gym) {
    return CITIES.find(city => L.latLng(city.coords).distanceTo([gym.lat, gym.lng]) < 30000);
  }
const [showPricesOnMap, setShowPricesOnMap] = useState(false);
  const [showTraffic, setShowTraffic] = useState(false);
  const routeRequest = useRef(0);
  const [trafficTick, setTrafficTick] = useState(() => Math.floor(Date.now() / trafficInterval));
  const needsTraffic = showTraffic || routeInfo?.mode === 'driving';
  useEffect(() => {
    if (!needsTraffic) return;
    const update = () => setTrafficTick(Math.floor(Date.now() / trafficInterval));
    update();
    const timer = setInterval(update, trafficInterval);
    return () => clearInterval(timer);
  }, [needsTraffic]);
  const delaySeconds = routeInfo?.coverage?.reduce((sum, { distances, phase }) =>
    sum + distances.reduce((delay, meters, i) => delay + meters / 1000 * conditionAt(trafficTick, i, phase).secondsPerKm, 0), 0) || 0;
  const showToast = (message, type = 'success') => {
    if (toastTimeout.current) clearTimeout(toastTimeout.current);
    setToast({ show: true, message, type });
    toastTimeout.current = setTimeout(() => {
      setToast(prev => ({ ...prev, show: false }));
    }, 5000);
  };

  useEffect(() => {
    if (chatBodyRef.current) {
      chatBodyRef.current.scrollTop = chatBodyRef.current.scrollHeight;
    }
  }, [chatMessages, isChatOpen]);

  useEffect(() => {
    let keySequence = '';
    const handleKeyDown = (e) => {
      if (e.key.length === 1) { 
        keySequence += e.key.toLowerCase();
        if (keySequence.length > 5) keySequence = keySequence.slice(-5);
        if (keySequence === 'admin') {
          setShowAdminButton(true);
          showToast("🔑 Доступ до панелі відкрито!", "info");
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
  axios.get('/api/gyms')
    .then(res => setGyms(res.data))
    .catch(e => console.error(e));
}, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setGyms(prevGyms => {
        if (prevGyms.length === 0) return prevGyms;
        let smsTriggered = false;
        let smsGymName = '';

        const updatedGyms = prevGyms.map(gym => {
          const change = Math.floor(Math.random() * 3) - 1; 
          let newCount = gym.current_visitors + change;
          if (newCount < 0) newCount = 0;
          if (newCount > gym.capacity) newCount = gym.capacity;

          if (subscribedGymIdRef.current === gym.id) {
            if (gym.current_visitors >= gym.capacity && newCount < gym.capacity) {
              smsTriggered = true;
              smsGymName = gym.name;
            }
          }
          return { ...gym, current_visitors: newCount };
        });

        if (smsTriggered) {
          setTimeout(() => {
            showToast(`📱 Нове повідомлення: З'явилося вільне місце в залі "${smsGymName}"! Можете виходити.`, 'sms');
            setSubscribedGymId(null);
          }, 0);
          subscribedGymIdRef.current = null;
        }

        return updatedGyms;
      });
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const handleAdminLoginSubmit = async () => {
    try {
      const { data } = await chatApi.post('/session', { password: passwordInput });
      setAdminToken(data.token);
      setIsAdmin(true); setShowAdminLogin(false); setPasswordInput('');
    } catch (error) {
      showToast(error.response?.status === 403 ? 'Невірний пароль!' : 'Не вдалося з’єднатися із сервером.', 'sms');
      setPasswordInput('');
    }
  };

  const handleSaveNewGym = async () => {
    if (!newGymData.name || !newGymData.address || !newGymData.lat || !newGymData.lng) {
      return showToast("Заповніть всі поля та виберіть точку на карті!", "sms");
    }
    try {
      const response = await axios.post('/api/gyms', newGymData);
      setGyms(current => [...current, response.data]);
      setIsAddingGym(false);
      setNewGymData({ name: '', address: '', capacity: 30, lat: '', lng: '' });
      setTargetView({ coords: [response.data.lat, response.data.lng], zoom: 15 });
      showToast("Новий зал успішно додано!", "success");
    } catch (error) {
      showToast("Помилка при створенні залу", "sms");
    }
  };

  const fetchRoute = async (startLoc, endLoc, mode = routingProfile) => {
    const request = ++routeRequest.current;
    setRouteInfo(null);
    setRouteCoords([]);
    try {
      let baseUrl = 'https://routing.openstreetmap.de/routed-car/route/v1/driving';
      if (mode === 'walking') baseUrl = 'https://routing.openstreetmap.de/routed-foot/route/v1/driving';
      if (mode === 'cycling') baseUrl = 'https://routing.openstreetmap.de/routed-bike/route/v1/driving';

      const res = await axios.get(`${baseUrl}/${startLoc.lng},${startLoc.lat};${endLoc.lng},${endLoc.lat}?overview=full&geometries=geojson`);
      
      if (request !== routeRequest.current) return;
      if (res.data.routes && res.data.routes.length > 0) {
        const route = res.data.routes[0];
        const coords = route.geometry.coordinates.map(c => [c[1], c[0]]);
        setRouteCoords(coords);
        const coverage = mode === 'driving' ? CITIES.map(city => ({
          phase: city.coords[0], distances: roadDistances(coords, trafficRoads[city.name], city.coords)
        })) : [];
        setRouteInfo({ duration: route.duration, distance: route.distance, coverage, mode });
      }
    } catch (error) {
      if (request !== routeRequest.current) return;
      showToast("Не вдалося побудувати маршрут. Спробуйте інший транспорт.", "sms");
    }
  };

  const changeRouteMode = (mode) => {
    setRoutingProfile(mode);
    if (startPoint && routingGym) {
      setRouteInfo(null); 
      fetchRoute(startPoint, { lat: routingGym.lat, lng: routingGym.lng }, mode);
    }
  };

  const handleMapClickForRoute = (latlng) => {
    setStartPoint(latlng);
    fetchRoute(latlng, { lat: routingGym.lat, lng: routingGym.lng });
  };

  const handleRoutingFindMe = () => {
    if (!navigator.geolocation) return showToast("Геолокація не підтримується", "sms");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserLocation(loc);
        setStartPoint(loc);
        setTargetView({ coords: [loc.lat, loc.lng], zoom: 14 });
        if (routingGym) fetchRoute(loc, { lat: routingGym.lat, lng: routingGym.lng }, routingProfile);
      },
      () => showToast("Дозвольте доступ до геоданих", "sms")
    );
  };

  const handleAddressSearch = async () => {
    if (!addressInput) return;
    try {
      const res = await axios.get(`https://nominatim.openstreetmap.org/search?format=json&q=${addressInput}&limit=1`);
      if (res.data && res.data.length > 0) {
        const loc = { lat: parseFloat(res.data[0].lat), lng: parseFloat(res.data[0].lon) };
        setStartPoint(loc);
        setTargetView({ coords: [loc.lat, loc.lng], zoom: 14 });
        if (routingGym) fetchRoute(loc, { lat: routingGym.lat, lng: routingGym.lng }, routingProfile);
      } else {
        showToast("Вулицю не знайдено!", "sms");
      }
    } catch (e) {
      showToast("Помилка пошуку адреси", "sms");
    }
  };

  const startRouting = (gym) => {
    routeRequest.current++;

    setRoutingGym(gym);
    setStartPoint(null);
    setRouteCoords([]);
    setRouteInfo(null);
    setAddressInput('');
    setTargetView({ coords: [gym.lat, gym.lng], zoom: 14 });
  };

  const cancelRouting = () => {
    routeRequest.current++;
    setRoutingGym(null);
    setStartPoint(null);
    setRouteCoords([]);
    setRouteInfo(null);
  };

  const findNearestFreeGym = () => {
    const originPoint = startPoint || userLocation;
    if (!originPoint) {
      showToast("Спочатку виберіть точку на карті, введіть адресу або натисніть '🎯 Моя позиція'!", "info");
      return;
    }
    
    let nearestGym = null;
    let minDistance = Infinity;
    
    gyms.forEach(gym => {
      if (gym.current_visitors < gym.capacity) {
        const dist = L.latLng(originPoint.lat, originPoint.lng).distanceTo([gym.lat, gym.lng]);
        if (dist < minDistance) {
          minDistance = dist;
          nearestGym = gym;
        }
      }
    });

    if (nearestGym) {
      showToast(`Найближчий вільний зал: ${nearestGym.name}`, "success");
      setRoutingGym(nearestGym);
      setStartPoint(originPoint); 
      setTargetView({ coords: [nearestGym.lat, nearestGym.lng], zoom: 14 });
      fetchRoute(originPoint, { lat: nearestGym.lat, lng: nearestGym.lng }, routingProfile);
    } else {
      showToast("Зараз абсолютно всі зали забиті на 100%! 😔", "sms");
    }
  };

  // === ОБРОБНИКИ ЧАТУ ===
  const handleSendChat = () => {
    if (!chatInput.trim()) return;
    const newMsg = { id: Date.now(), sender: isAdmin ? 'admin' : 'user', text: chatInput };
    setChatMessages(prev => [...prev, newMsg]);
    setChatInput('');
    if (isAdmin) setHasUnreadUser(true);
    else setHasUnreadAdmin(true);
  };

  const handleFAQClick = (q, a) => {
    const userMsg = { id: Date.now(), sender: 'user', text: q };
    const autoReply = { id: Date.now() + 1, sender: 'admin', text: a };
    setChatMessages(prev => [...prev, userMsg, autoReply]);
    if (isAdmin) setHasUnreadUser(true);
  };
  return (
    <div className="fullscreen-map-wrapper">
      <div className={`custom-toast ${toast.show ? 'show' : ''} ${toast.type}`}>
        <div className="toast-icon">
          {toast.type === 'sms' ? '💬' : toast.type === 'info' ? 'ℹ️' : '✅'}
        </div>
        <div className="toast-text">{toast.message}</div>
      </div>

      {routingGym && (
        <div className="routing-panel">
          <WindowControls />
          <button className="close-btn" style={{top: '10px', right: '10px'}} onClick={cancelRouting}>✖</button>
          <h3 data-window-action="title" style={{margin: '0 0 10px 0', color: '#007bff'}}>Маршрут до: {routingGym.name}</h3>
          
          <div className="routing-input-group">
            <input 
              type="text" 
              placeholder="Введіть вулицю або місто..." 
              value={addressInput} 
              onChange={e => setAddressInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleAddressSearch()}
            />
            <button className="search-btn" onClick={handleAddressSearch}>🔍</button>
          </div>

          <div style={{display: 'flex', gap: '10px', marginTop: '15px'}}>
            <button className="routing-action-btn geo" onClick={handleRoutingFindMe}>
              🎯 Моя позиція
            </button>
            <button className="routing-action-btn nearest" onClick={findNearestFreeGym}>
              🏋️ Найближчий вільний
            </button>
          </div>

          <div className="transport-modes">
            <button className={`mode-btn ${routingProfile === 'driving' ? 'active' : ''}`} onClick={() => changeRouteMode('driving')} title="На авто">🚗</button>
            <button className={`mode-btn ${routingProfile === 'walking' ? 'active' : ''}`} onClick={() => changeRouteMode('walking')} title="Пішки">🚶</button>
            <button className={`mode-btn ${routingProfile === 'cycling' ? 'active' : ''}`} onClick={() => changeRouteMode('cycling')} title="На велосипеді">🚴</button>
          </div>

          {routeInfo && (
            <div className="route-info-box">
              <div className="route-info-item">
                <span className="route-icon">⏱️</span> 
                <strong>{formatDuration(routeInfo.duration + delaySeconds)}</strong>
              </div>
              <div className="route-info-item">
                <span className="route-icon">📏</span> 
                <strong>{formatDistance(routeInfo.distance)}</strong>
              </div>
            </div>
          )}
          {routeInfo?.mode === 'driving' && <p className="route-traffic-note">
            Демо-трафік: {delaySeconds > 0 ? '+' + (delaySeconds < 60 ? 'менше хвилини' : formatDuration(delaySeconds)) : 'без додаткової затримки'}
          </p>}
          
          <p style={{fontSize: '13px', color: '#666', marginTop: '15px', fontStyle: 'italic', marginBottom: 0}}>
            * Або просто клікніть будь-де на карті, щоб обрати точку старту.
          </p>
        </div>
      )}

      {showAdminButton && (
        <button className={`admin-toggle-btn ${isAdmin ? 'logged-in' : ''}`} onClick={() => {
          if (isAdmin) { 
            chatApi.delete('/session', { headers: { Authorization: 'Bearer ' + adminToken } }).catch(() => {});
            setAdminToken('');
            setIsAdmin(false); 
 
            setShowAdminButton(false); 
          } 
          else setShowAdminLogin(true);
        }}>
          {isAdmin ? '🔴 Вийти з адміна' : '🔐 Вхід для адміна'}
        </button>
      )}

      {isAdmin && (
        <button className="geo-btn add-gym-btn" onClick={() => setIsAddingGym(true)} title="Додати новий зал">
          <MapIcon name="plus" />
        </button>
      )}
      <button
  className="geo-btn analytics-global-btn"
  onClick={() => openWindow({ kind: 'compare', ids: [], city: currentCity })}
  title="Порівняння залів міста"
>
  <MapIcon name="chart" />
</button>

      <button className="geo-btn layer-btn" onClick={() => setShowLayerMenu(!showLayerMenu)} title="Змінити вид карти">
        <MapIcon name="layers" />
      </button>
      
      {showLayerMenu && (
        <div className="layer-dropdown-menu">
          <WindowControls />
          {MAP_LAYERS.map(layer => (
            <div 
              key={layer.name} 
              className={`layer-option ${activeLayer.name === layer.name ? 'active' : ''}`} 
              onClick={() => { setActiveLayer(layer); setShowLayerMenu(false); }}
            >
              {layer.name}
            </div>
          ))}
        </div>
      )}

      <button className="geo-btn" onClick={() => { handleRoutingFindMe(); if(!routingGym) showToast("Локацію знайдено!", "success"); }} title="Моє місцезнаходження">
        <svg fill="#007bff" width="26px" height="26px" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 8c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4zm8.94 3A8.994 8.994 0 0 0 13 3.06V1h-2v2.06A8.994 8.994 0 0 0 3.06 11H1v2h2.06A8.994 8.994 0 0 0 11 20.94V23h2v-2.06A8.994 8.994 0 0 0 20.94 13H23v-2h-2.06zM12 19c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7z"/>
        </svg>
      </button>

      {showAdminLogin && (
        <div className="admin-login-overlay">
          <div className="admin-login-box">
            <WindowControls />
            <button className="close-btn" onClick={() => setShowAdminLogin(false)}>✖</button>
            <h2 data-window-action="title">Вхід в панель</h2>
            <input type="password" placeholder="Пароль..." value={passwordInput} onChange={(e) => setPasswordInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleAdminLoginSubmit()} />
            <button className="admin-submit-btn" onClick={handleAdminLoginSubmit}>Увійти</button>
          </div>
        </div>
      )}

      {isAddingGym && (
        <div className="admin-login-overlay">
          <div className="admin-login-box" style={{width: '450px', maxWidth: '90%', textAlign: 'left', padding: '30px'}}>
            <WindowControls />
            <button className="close-btn" onClick={() => { setIsAddingGym(false); setPickingLocationForGym(false); }}>✖</button>
            <h2 data-window-action="title" style={{color: '#007bff', marginTop: 0, textAlign: 'center'}}>🏢 Новий зал</h2>

            <label style={{fontWeight: 'bold', fontSize: '13px', color: '#555', marginBottom: '5px', display: 'block'}}>Назва залу:</label>
            <input type="text" placeholder="Напр: Fitness VIP" value={newGymData.name} onChange={e => setNewGymData({...newGymData, name: e.target.value})} style={{width: '100%', padding: '12px', marginBottom: '15px', border: '1px solid #ccc', borderRadius: '8px', boxSizing: 'border-box'}} />

            <label style={{fontWeight: 'bold', fontSize: '13px', color: '#555', marginBottom: '5px', display: 'block'}}>Адреса:</label>
            <input type="text" placeholder="Напр: вул. Головна, 100" value={newGymData.address} onChange={e => setNewGymData({...newGymData, address: e.target.value})} style={{width: '100%', padding: '12px', marginBottom: '15px', border: '1px solid #ccc', borderRadius: '8px', boxSizing: 'border-box'}} />

            <label style={{fontWeight: 'bold', fontSize: '13px', color: '#555', marginBottom: '5px', display: 'block'}}>Максимальна кількість людей (Capacity):</label>
            <input type="number" value={newGymData.capacity} onChange={e => setNewGymData({...newGymData, capacity: parseInt(e.target.value) || 0})} style={{width: '100%', padding: '12px', marginBottom: '15px', border: '1px solid #ccc', borderRadius: '8px', boxSizing: 'border-box'}} />

            <div style={{background: '#f8f9fa', padding: '15px', borderRadius: '8px', marginBottom: '20px', border: '2px dashed #007bff', textAlign: 'center'}}>
              {newGymData.lat && newGymData.lng ? (
                <div style={{color: '#28a745', fontWeight: 'bold', marginBottom: '10px'}}>✅ Координати встановлено!</div>
              ) : (
                <div style={{color: '#ff4757', fontWeight: 'bold', marginBottom: '10px'}}>❌ Виберіть точку на карті</div>
              )}
              <button
                className="save-btn"
                style={{width: '100%', background: pickingLocationForGym ? '#ffc107' : '#007bff', color: pickingLocationForGym ? '#000' : '#fff'}}
                onClick={() => {
                  setPickingLocationForGym(!pickingLocationForGym);
                  if (!pickingLocationForGym) {
                    setIsAddingGym(false); 
                    showToast("Клікніть будь-де на карті, щоб встановити маркер нового залу", "info");
                  }
                }}
              >
                {pickingLocationForGym ? 'Скасувати вибір' : '📍 Встановити ЛКМ на карті'}
              </button>
            </div>

            <button className="admin-submit-btn" style={{background: '#28a745', fontSize: '18px'}} onClick={handleSaveNewGym}>➕ Створити зал</button>
          </div>
        </div>
      )}

      <MapDirectory onOpen={gym => openWindow({ kind: 'gym', gymId: gym.id })} cities={CITIES} city={currentCity} gyms={onlyFavorites ? cityGyms.filter(g => favorites.includes(g.id)) : cityGyms}
        onlyFavorites={onlyFavorites} toggleFavorites={() => setOnlyFavorites(prev => !prev)}
        showTraffic={showTraffic} toggleTraffic={() => setShowTraffic(value => !value)}
        expanded={isHeaderOpen && !routingGym && !pickingLocationForGym}
        toggle={() => { if (routingGym) cancelRouting(); setIsHeaderOpen(prev => routingGym || !prev); }}
        changeCity={city => { setCurrentCity(city); setTargetView({ coords: city.coords, zoom: 13 }); }}
        onChoose={gym => {
          if (window.innerWidth <= 700) setIsHeaderOpen(false);
          mapRef.current?.stop().setView([gym.lat, gym.lng], 16, { animate: false });
          markerRefs.current.get(gym.id)?.openPopup();
        }}
        showPrices={showPricesOnMap} togglePrices={() => setShowPricesOnMap(prev => !prev)} />

      <MapContainer ref={mapRef} center={[48.28, 25.93]} zoom={14} scrollWheelZoom={true} style={{ height: '100%', width: '100%' }}>
        <TileLayer url={activeLayer.url} />
        {showTraffic && <CityTraffic city={currentCity} tick={trafficTick} />}
        <MapController targetView={targetView} />
        
        <MapClickHandler 
          routingGym={routingGym} 
          onLocationSelect={handleMapClickForRoute} 
          pickingLocationForGym={pickingLocationForGym}
          onNewGymLocationSelect={async (latlng) => {
            setNewGymData(prev => ({ ...prev, lat: latlng.lat, lng: latlng.lng }));
            setPickingLocationForGym(false);
            setIsAddingGym(true);

            try {
              const res = await axios.get(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latlng.lat}&lon=${latlng.lng}`);
              if (res.data && res.data.display_name) {
                setNewGymData(prev => ({ ...prev, address: res.data.display_name }));
                showToast("Адресу підтягнуто автоматично! 🗺️", "success");
              }
            } catch (error) {
              console.error("Помилка отримання адреси:", error);
            }
          }}
        />

        {userLocation && !routingGym && (
          <Marker position={userLocation} icon={getUserIcon()}>
            <Popup><PopupWindowControls /><div style={{fontWeight: 'bold'}}>Ви знаходитесь тут! 📍</div></Popup>
          </Marker>
        )}

        {newGymData.lat && newGymData.lng && isAddingGym && (
           <Marker position={[newGymData.lat, newGymData.lng]} icon={getMarkerIcon(0, 1)} />
        )}

        {startPoint && routingGym && (
          <Marker position={startPoint} icon={getStartRouteIcon()} />
        )}

        {routeCoords.length > 0 && (
          <Polyline positions={routeCoords} color="#007bff" weight={6} opacity={0.8} dashArray="10, 10" />
        )}

        {visibleGyms.map(gym => (
          <Marker
            key={gym.id}
            ref={marker => { if (marker) markerRefs.current.set(gym.id, marker); else markerRefs.current.delete(gym.id); }}
            title={gym.name}
            position={[gym.lat, gym.lng]}
            icon={getMarkerIcon(gym.current_visitors, gym.capacity)}
          >
            <Popup className="club-popup" autoClose={false} closeOnClick={false}>
              <div style={{ textAlign: 'center', minWidth: '160px' }}>
                <h3 data-window-action="title" className="club-popup-name">{gym.name} <FavoriteButton active={favorites.includes(gym.id)} toggle={() => toggleFavorite(gym.id)} /></h3><p className="club-popup-address">{gym.address}</p>
                
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '12px' }}>
                  <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: getDotColor(gym.current_visitors, gym.capacity), flexShrink: 0 }}></div>
                  <span style={{ fontWeight: 'bold', fontSize: '15px', color: gym.current_visitors >= gym.capacity ? '#dc3545' : '#333' }}>
                    Зайнято {gym.current_visitors} із {gym.capacity} місць
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (gym.current_visitors < gym.capacity) {
                        showToast("В залі ще є вільні місця, підписка не потрібна!", "info");
                        return;
                      }
                      const isSub = subscribedGymId === gym.id;
                      if (isSub) {
                        setSubscribedGymId(null);
                        subscribedGymIdRef.current = null;
                        showToast("Відстеження скасовано.", "info");
                      } else {
                        setSubscribedGymId(gym.id);
                        subscribedGymIdRef.current = gym.id;
                        showToast("Відстеження увімкнено! Ви отримаєте СМС, коли місце звільниться.", "success");
                      }
                    }}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '18px', padding: 0, filter: subscribedGymId === gym.id ? 'drop-shadow(0 0 5px gold)' : 'grayscale(100%)', transition: '0.2s', outline: 'none' }}
                    title="Сповістити, коли звільниться місце"
                  >
                    🔔
                  </button>
                </div>

                <div className="club-popup-actions">
                  <button onClick={() => openWindow({ kind: 'gym', gymId: gym.id })} style={{ background: '#007bff', color: 'white', border: 'none', padding: '8px', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold', flex: 1 }}>Про зал</button>
                  <button onClick={() => startRouting(gym)} style={{ background: '#28a745', color: 'white', border: 'none', padding: '8px', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold', flex: 1 }}>Маршрут</button>
                  <PopupWindowControls />
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
        {showPricesOnMap && visibleGyms.map(gym => {
          const firstTariff = gym.tariffs && gym.tariffs.length > 0 ? gym.tariffs[0] : null;
          if (!firstTariff) return null;
          return (
            <Marker
              key={`price-${gym.id}`}
              position={[gym.lat, gym.lng]}
              interactive={false}
              icon={L.divIcon({
                className: '',
                html: `<div style="
                  background: white;
                  border: 2px solid #007bff;
                  border-radius: 12px;
                  padding: 3px 10px;
                  font-size: 12px;
                  font-weight: bold;
                  color: #007bff;
                  white-space: nowrap;
                  box-shadow: 0 2px 8px rgba(0,0,0,0.2);
                  margin-top: 3px;
                  margin-left: -20px;
                ">${firstTariff.amount}</div>`,
                iconSize: [90, 28],
                iconAnchor: [45, 0],
              })}
            />
          );
        })}
      </MapContainer>

      {/* === ВІКНО ЧАТУ === */}
      <button className="community-launch" title="Чат спільноти" aria-label="Чат спільноти"
        aria-expanded={communityOpen} onClick={() => { setCommunityOpen(!communityOpen); }}>
        <span className="community-glyph" aria-hidden="true"><i /></span>
      </button>
      {communityOpen && <CommunityChat key={adminToken || 'guest'} token={adminToken} close={() => setCommunityOpen(false)} />}
      {isChatOpen && (
        <div className="chat-window">
          <WindowControls />
          <div className="chat-header" data-window-action="title">
            <h3>{isAdmin ? 'Повідомлення клієнтів' : 'Служба підтримки'}</h3>
            <button className="chat-close-btn" onClick={() => setIsChatOpen(false)}>✖</button>
          </div>
          
          <div className="chat-body" ref={chatBodyRef}>
            {chatMessages.map(msg => {
              const isMyMessage = (isAdmin && msg.sender === 'admin') || (!isAdmin && msg.sender === 'user');
              return (
                <div key={msg.id} className={`chat-msg-row ${isMyMessage ? 'my-msg' : 'other-msg'}`}>
                  <div className="chat-bubble">{msg.text}</div>
                </div>
              )
            })}
          </div>

          {!isAdmin && (
            <div className="chat-faq-list">
              {FAQS.map((faq, i) => (
                <button key={i} className="chat-faq-btn" onClick={() => handleFAQClick(faq.q, faq.a)}>{faq.q}</button>
              ))}
            </div>
          )}

          <div className="chat-footer">
            <input 
              type="text" 
              placeholder="Напишіть повідомлення..." 
              value={chatInput} 
              onChange={e => setChatInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSendChat()}
            />
            <button className="chat-send-btn" onClick={handleSendChat}>➤</button>
          </div>
        </div>
      )}

      {/* === КНОПКА ВИКЛИКУ ЧАТУ === */}
      <button 
        className="chat-toggle-btn geo-btn" 
        title="Служба підтримки" aria-label="Служба підтримки"
        onClick={() => {
          setIsChatOpen(!isChatOpen);
          if (isAdmin) setHasUnreadAdmin(false);
          else setHasUnreadUser(false);
        }}
      >
        <MapIcon name="headset" />
        {((isAdmin && hasUnreadAdmin) || (!isAdmin && hasUnreadUser)) && !isChatOpen && (
          <span className="chat-badge">!</span>
        )}
      </button>

      {windows.map((entry, index) => {
        const gym = gyms.find(g => g.id === entry.gymId);
        const city = entry.city || (gym && gymCity(gym));
        const comparisonGyms = city === currentCity ? cityGyms : city ? gyms.filter(g => L.latLng(city.coords).distanceTo([g.lat, g.lng]) < 30000) : [];
        const close = () => closeWindow(entry.id);
        return <div key={entry.id} id={'workspace-' + entry.id} className="workspace-entry" style={{ '--cascade': (index % 5) * 12 + 'px' }}>
          {entry.kind === 'photo' ? <SiteDialog request={{ image: entry.image, title: gym?.name || 'Фото залу' }} finish={close} /> :
           entry.kind !== 'compare' && gym ? <GymWindow key={isAdmin ? 'admin' : 'guest'} entry={entry} selectedGym={gym} cityGyms={comparisonGyms}
             setGyms={setGyms} isAdmin={isAdmin} favorites={favorites} toggleFavorite={toggleFavorite} startRouting={startRouting}
             showToast={showToast} openWindow={openWindow} close={close} compare={ids => openWindow({ kind: 'compare', ids, city })} /> : entry.kind === 'compare' && (
        <div className="admin-login-overlay" role="dialog" aria-label="Порівняння залів" onClick={close}>
          <div className="admin-login-box analytics-modal" onClick={e => e.stopPropagation()}>
            <WindowControls />
            <button className="close-btn" aria-label="Закрити порівняння" onClick={close}>✖</button>
            <h2 data-window-action="title" style={{ color: '#007bff', textAlign: 'center', marginTop: 0 }}>
              📊 Порівняння залів — {city.name}
            </h2>
            <div className="comparison-container">
              <GymComparison key={city.name} gyms={comparisonGyms} initialIds={entry.ids} />
              <h3>Завантаженість залів</h3>
              {comparisonGyms.map(gym => {
                const percent = Math.round((gym.current_visitors / gym.capacity) * 100);
                const fillClass = percent > 80 ? 'high' : percent > 50 ? 'medium' : 'low';
                return (
                  <div key={gym.id} className="comparison-row">
                    <div className="comparison-info">
                      <strong>{gym.name}</strong>
                      <span style={{ color: '#666' }}>{gym.current_visitors}/{gym.capacity} чол.</span>
                    </div>
                    <div className="comparison-bar-bg">
                      <div
                        className={`comparison-bar-fill ${fillClass}`}
                        style={{ width: `${percent}%` }}
                      />
                      <span className="comparison-percent">{percent}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}</div>;
      })}

    </div>
  );
}

export default App;
