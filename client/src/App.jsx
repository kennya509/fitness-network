import { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents, Polyline } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import './App.css';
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
  const percent = (current / capacity) * 100;
  let color = 'green';
  if (percent > 60 && percent <= 90) color = 'blue';
  if (percent > 90) color = 'red';
  return L.icon({
    iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-${color}.png`,
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
    iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34],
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

const defaultGallery = [
  "https://images.unsplash.com/photo-1534438327276-14e5300c3a48",
  "https://images.unsplash.com/photo-1540497077202-7c8a3999166f",
  "https://images.unsplash.com/photo-1571902251103-640a62349c24"
];

function App() {
  const [gyms, setGyms] = useState([]);
  const [selectedGym, setSelectedGym] = useState(null);
  const [activeTab, setActiveTab] = useState('info');
  const [isHeaderOpen, setIsHeaderOpen] = useState(true);
  const [showPrice, setShowPrice] = useState(false);

  const [showAdminButton, setShowAdminButton] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');

  const [editingField, setEditingField] = useState(null);
  const [editFormValue, setEditFormValue] = useState('');

  const [isAddingTrainer, setIsAddingTrainer] = useState(false);
  const [isAddingEquipment, setIsAddingEquipment] = useState(false);
  const [newEquipment, setNewEquipment] = useState({ name: '', description: '', gif_url: '', muscles: '', is_unique: false });
  const [newTrainer, setNewTrainer] = useState({ name: '', specialization: '', photo_url: '', description: '', achievements: '', contact_info: '' });
  const [selectedTrainer, setSelectedTrainer] = useState(null);
  const [selectedEquipment, setSelectedEquipment] = useState(null);

  const [isAddingGym, setIsAddingGym] = useState(false);
  const [newGymData, setNewGymData] = useState({ name: '', address: '', capacity: 30, lat: '', lng: '' });
  const [pickingLocationForGym, setPickingLocationForGym] = useState(false);

  const [subscribedGymId, setSubscribedGymId] = useState(null);
  const subscribedGymIdRef = useRef(null);
  
  const [currentCity, setCurrentCity] = useState(CITIES[0]);
  const [showCityMenu, setShowCityMenu] = useState(false);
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
const [showGlobalAnalytics, setShowGlobalAnalytics] = useState(false);
const [showPricesOnMap, setShowPricesOnMap] = useState(false);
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
  axios.get('http://192.168.0.114:5000/api/gyms') // Меняем  на IP ноута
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

        setSelectedGym(prevSelected => {
          if (prevSelected) {
            const updated = updatedGyms.find(g => g.id === prevSelected.id);
            if (updated && updated.current_visitors !== prevSelected.current_visitors) {
              return { ...prevSelected, current_visitors: updated.current_visitors };
            }
          }
          return prevSelected;
        });

        return updatedGyms;
      });
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const openImage = (url) => { window.open(url, '_blank'); };

  const handleAdminLoginSubmit = () => {
    if (passwordInput === 'admin') { 
      setIsAdmin(true); setShowAdminLogin(false); setPasswordInput('');
    } else {
      showToast('Невірний пароль!', 'sms'); setPasswordInput('');
    }
  };

  const handleLocalSave = async (field) => {
    const newValue = field === 'current_visitors' ? Number(editFormValue) : editFormValue;
    try {
      const response = await axios.put(`http://192.168.0.114:5000/api/gyms/${selectedGym.id}`, { [field]: newValue });
      const updatedGym = response.data;
      const fullUpdatedGym = { ...selectedGym, ...updatedGym, [field]: newValue };
      setSelectedGym(fullUpdatedGym);
      setGyms(gyms.map(g => g.id === fullUpdatedGym.id ? fullUpdatedGym : g));
      setEditingField(null);
    } catch (error) {
      showToast("Не вдалося зберегти зміни на сервері!", 'sms');
    }
  };

  const handleTrainerSave = async (trainerId, field) => {
    try {
      const response = await axios.put(`http://192.168.0.114:5000/api/gyms/trainers/${trainerId}`, { [field]: editFormValue });
      const updatedTrainer = response.data;
      const updatedTrainers = selectedGym.trainers.map(t => t.id === trainerId ? { ...t, ...updatedTrainer } : t);
      const updatedGym = { ...selectedGym, trainers: updatedTrainers };
      setSelectedGym(updatedGym);
      setGyms(gyms.map(g => g.id === updatedGym.id ? updatedGym : g));
      if (selectedTrainer && selectedTrainer.id === trainerId) setSelectedTrainer({ ...selectedTrainer, ...updatedTrainer });
      setEditingField(null);
    } catch (error) {
      showToast("Не вдалося зберегти зміни тренера!", 'sms');
    }
  };

  const handleTariffSave = async (tariffId, field) => {
    try {
      const response = await axios.put(`http://192.168.0.114:5000/api/gyms/tariffs/${tariffId}`, { [field]: editFormValue });
      const updatedTariff = response.data;
      const updatedTariffs = selectedGym.tariffs.map(t => t.id === tariffId ? updatedTariff : t);
      const updatedGym = { ...selectedGym, tariffs: updatedTariffs };
      setSelectedGym(updatedGym);
      setGyms(gyms.map(g => g.id === updatedGym.id ? updatedGym : g));
      setEditingField(null);
    } catch (error) {
      showToast("Не вдалося зберегти зміну ціни!", 'sms');
    }
  };

  const handleDeleteTrainer = async (trainerId) => {
    if (!window.confirm("Ви точно хочете видалити цього тренера?")) return;
    try {
      await axios.delete(`http://192.168.0.114:5000/api/gyms/trainers/${trainerId}`);
      const updatedGym = { ...selectedGym, trainers: selectedGym.trainers.filter(t => t.id !== trainerId) };
      setSelectedGym(updatedGym);
      setGyms(gyms.map(g => g.id === updatedGym.id ? updatedGym : g));
    } catch (error) {
      showToast("Помилка при видаленні тренера!", 'sms');
    }
  };

  const handleAddTrainer = async () => {
    if (!newTrainer.name || !newTrainer.specialization) return showToast("Заповніть ім'я та спеціалізацію!", 'info');
    try {
      const response = await axios.post(`http://192.168.0.114:5000/api/gyms/${selectedGym.id}/trainers`, newTrainer);
      const addedTrainer = response.data;
      const updatedGym = { ...selectedGym, trainers: [...selectedGym.trainers, addedTrainer] };
      setSelectedGym(updatedGym);
      setGyms(gyms.map(g => g.id === updatedGym.id ? updatedGym : g));
      setIsAddingTrainer(false);
      setNewTrainer({ name: '', specialization: '', photo_url: '', description: '', achievements: '', contact_info: '' });
      showToast("Тренера додано!", 'success');
    } catch (error) {
      showToast("Помилка при додаванні тренера!", 'sms');
    }
  };
  const handleAddEquipment = async () => {
    if (!newEquipment.name || !newEquipment.muscles) return showToast("Заповніть назву та цільові м'язи!", 'info');
    try {
      const response = await axios.post(`http://192.168.0.114:5000/api/gyms/${selectedGym.id}/equipment`, newEquipment);
      const addedEquipment = response.data;
      const updatedGym = { 
        ...selectedGym, 
        equipment: [...(selectedGym.equipment || []), addedEquipment] 
      };
      setSelectedGym(updatedGym);
      setGyms(gyms.map(g => g.id === updatedGym.id ? updatedGym : g));
      setIsAddingEquipment(false);
      setNewEquipment({ name: '', description: '', gif_url: '', muscles: '', is_unique: false });
      showToast("Тренажер додано!", 'success');
    } catch (error) {
      showToast("Помилка при додаванні тренажера!", 'sms');
    }
  };
  const handleEquipmentUpdate = async (equipmentId, field) => {
    try {
      const response = await axios.put(`http://192.168.0.114:5000/api/gyms/equipment/${equipmentId}`, { [field]: editFormValue });
      const updatedEq = response.data;
      
      // Обновляем список тренажеров в текущем выбранном зале
      const updatedList = selectedGym.equipment.map(item => item.id === equipmentId ? { ...item, ...updatedEq } : item);
      const updatedGym = { ...selectedGym, equipment: updatedList };
      
      setSelectedGym(updatedGym);
      setGyms(gyms.map(g => g.id === updatedGym.id ? updatedGym : g));
      
      // Если открыто модальное окно этого тренажера — обновляем и его данные
      if (selectedEquipment && selectedEquipment.id === equipmentId) {
        setSelectedEquipment({ ...selectedEquipment, ...updatedEq });
      }
      
      setEditingField(null);
      showToast("Дані тренажера оновлено!", "success");
    } catch (error) {
      showToast("Не вдалося зберегти зміни тренажера!", 'sms');
    }
  };

  const handleSaveNewGym = async () => {
    if (!newGymData.name || !newGymData.address || !newGymData.lat || !newGymData.lng) {
      return showToast("Заповніть всі поля та виберіть точку на карті!", "sms");
    }
    try {
      const response = await axios.post('http://192.168.0.114:5000/api/gyms', newGymData);
      setGyms([...gyms, response.data]);
      setIsAddingGym(false);
      setNewGymData({ name: '', address: '', capacity: 30, lat: '', lng: '' });
      setTargetView({ coords: [response.data.lat, response.data.lng], zoom: 15 });
      showToast("Новий зал успішно додано!", "success");
    } catch (error) {
      showToast("Помилка при створенні залу", "sms");
    }
  };

  const startEditing = (field, currentValue) => {
    setEditingField(field);
    setEditFormValue(currentValue);
  };

  const fetchRoute = async (startLoc, endLoc, mode = routingProfile) => {
    try {
      let baseUrl = 'https://routing.openstreetmap.de/routed-car/route/v1/driving';
      if (mode === 'walking') baseUrl = 'https://routing.openstreetmap.de/routed-foot/route/v1/driving';
      if (mode === 'cycling') baseUrl = 'https://routing.openstreetmap.de/routed-bike/route/v1/driving';

      const res = await axios.get(`${baseUrl}/${startLoc.lng},${startLoc.lat};${endLoc.lng},${endLoc.lat}?overview=full&geometries=geojson`);
      
      if (res.data.routes && res.data.routes.length > 0) {
        const route = res.data.routes[0];
        const coords = route.geometry.coordinates.map(c => [c[1], c[0]]);
        setRouteCoords(coords);
        setRouteInfo({ duration: route.duration, distance: route.distance });
      }
    } catch (error) {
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
    setSelectedGym(null); 
    setRoutingGym(gym);
    setStartPoint(null);
    setRouteCoords([]);
    setRouteInfo(null);
    setAddressInput('');
    setTargetView({ coords: [gym.lat, gym.lng], zoom: 14 });
  };

  const cancelRouting = () => {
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
const handleDeleteEquipment = async (equipmentId) => {
    if (!window.confirm("Видалити цей тренажер?")) return;
    try {
      await axios.delete(`http://192.168.0.114:5000/api/gyms/equipment/${equipmentId}`);
      const updatedGym = { ...selectedGym, equipment: selectedGym.equipment.filter(item => item.id !== equipmentId) };
      setSelectedGym(updatedGym);
      setGyms(gyms.map(g => g.id === updatedGym.id ? updatedGym : g));
      showToast("Тренажер видалено", "info");
    } catch (error) {
      showToast("Помилка при видаленні", "sms");
    }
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
          <button className="close-btn" style={{top: '10px', right: '10px'}} onClick={cancelRouting}>✖</button>
          <h3 style={{margin: '0 0 10px 0', color: '#007bff'}}>Маршрут до: {routingGym.name}</h3>
          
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
                <strong>{formatDuration(routeInfo.duration)}</strong>
              </div>
              <div className="route-info-item">
                <span className="route-icon">📏</span> 
                <strong>{formatDistance(routeInfo.distance)}</strong>
              </div>
            </div>
          )}
          
          <p style={{fontSize: '13px', color: '#666', marginTop: '15px', fontStyle: 'italic', marginBottom: 0}}>
            * Або просто клікніть будь-де на карті, щоб обрати точку старту.
          </p>
        </div>
      )}

      {showAdminButton && (
        <button className={`admin-toggle-btn ${isAdmin ? 'logged-in' : ''}`} onClick={() => {
          if (isAdmin) { 
            setIsAdmin(false); 
            setEditingField(null); 
            setIsAddingTrainer(false); 
            setSelectedTrainer(null); 
            setShowAdminButton(false); 
          } 
          else setShowAdminLogin(true);
        }}>
          {isAdmin ? '🔴 Вийти з адміна' : '🔐 Вхід для адміна'}
        </button>
      )}

      {isAdmin && (
        <button className="geo-btn add-gym-btn" onClick={() => setIsAddingGym(true)} title="Додати новий зал">
          ➕
        </button>
      )}
      <button
  className="geo-btn analytics-global-btn"
  onClick={() => setShowGlobalAnalytics(true)}
  title="Порівняння залів міста"
>
  📊
</button>

      <button className="geo-btn layer-btn" onClick={() => setShowLayerMenu(!showLayerMenu)} title="Змінити вид карти">
        🗺️
      </button>
      
      {showLayerMenu && (
        <div className="layer-dropdown-menu">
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
            <button className="close-btn" onClick={() => setShowAdminLogin(false)}>✖</button>
            <h2>Вхід в панель</h2>
            <input type="password" placeholder="Пароль..." value={passwordInput} onChange={(e) => setPasswordInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleAdminLoginSubmit()} />
            <button className="admin-submit-btn" onClick={handleAdminLoginSubmit}>Увійти</button>
          </div>
        </div>
      )}

      {isAddingGym && (
        <div className="admin-login-overlay">
          <div className="admin-login-box" style={{width: '450px', maxWidth: '90%', textAlign: 'left', padding: '30px'}}>
            <button className="close-btn" onClick={() => { setIsAddingGym(false); setPickingLocationForGym(false); }}>✖</button>
            <h2 style={{color: '#007bff', marginTop: 0, textAlign: 'center'}}>🏢 Новий зал</h2>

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

      <button
        className="price-map-btn"
        onClick={() => setShowPricesOnMap(prev => !prev)}
        title="Показати ціни на карті"
      >
        {showPricesOnMap ? '🏷️ Сховати ціни' : '🏷️ Ціни на карті'}
      </button>

      <div className="top-header-panel">
        <div className={`header-content ${isHeaderOpen ? 'visible' : 'hidden'}`}>
          <div className="city-selector-container">
            <h1 className="main-title"><span className="gradient-text">Fitness Clubs</span></h1>
            
            <div className="city-dropdown-wrapper">
              <button className="city-switch-btn" onClick={() => setShowCityMenu(!showCityMenu)}>
                📍 {currentCity.name} ▼
              </button>
              {showCityMenu && (
                <div className="city-dropdown-menu">
                  {CITIES.map(city => (
                    <div key={city.name} className="city-option" onClick={() => {
                      setCurrentCity(city);
                      setTargetView({ coords: city.coords, zoom: 13 });
                      setShowCityMenu(false);
                    }}>
                      {city.name}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          <p className="subtitle-text">Оберіть зал на карті для деталей</p>
        </div>
        <button className="header-toggle-btn" style={{ position: isHeaderOpen ? 'relative' : 'fixed', top: isHeaderOpen ? 'auto' : '0' }} onMouseDown={() => setIsHeaderOpen(prev => !prev)}>
          {isHeaderOpen ? '▲ Сховати' : '▼ Показати'}
        </button>
      </div>

      <MapContainer center={[48.28, 25.93]} zoom={14} scrollWheelZoom={true} style={{ height: '100%', width: '100%' }}>
        <TileLayer url={activeLayer.url} />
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
            <Popup><div style={{fontWeight: 'bold'}}>Ви знаходитесь тут! 📍</div></Popup>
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

        {gyms.map(gym => (
          <Marker
            key={gym.id}
            position={[gym.lat, gym.lng]}
            icon={getMarkerIcon(gym.current_visitors, gym.capacity)}
            eventHandlers={{
              mouseover: (e) => {
                const el = e.target.getElement();
                if (!el) return;
                el.style.transition = 'margin-top 0.2s ease, filter 0.2s ease';
                el.style.marginTop = '-46px'; 
                el.style.filter = 'drop-shadow(0px 8px 6px rgba(0,0,0,0.4)) brightness(1.1)'; 
              },
              mouseout: (e) => {
                const el = e.target.getElement();
                if (!el) return;
                el.style.marginTop = '-41px'; 
                el.style.filter = 'none'; 
              },
            }}
          >
            <Popup>
              <div style={{ textAlign: 'center', minWidth: '160px' }}>
                <div style={{ border: '2px solid #007bff', color: '#007bff', borderRadius: '10px', padding: '6px 16px', marginBottom: '12px', fontWeight: 'bold', fontSize: '16px' }}>{gym.name}</div>
                
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '12px' }}>
                  <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: getDotColor(gym.current_visitors, gym.capacity), flexShrink: 0 }}></div>
                  <span style={{ fontWeight: 'bold', fontSize: '15px', color: gym.current_visitors >= gym.capacity ? '#dc3545' : '#333' }}>
                    Місця: {gym.current_visitors}/{gym.capacity}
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

                <div style={{display: 'flex', gap: '5px', marginTop: '10px'}}>
                  <button onClick={() => { setSelectedGym(gym); setActiveTab('info'); setShowPrice(false); setEditingField(null); setIsAddingTrainer(false); setSelectedTrainer(null); cancelRouting(); }} style={{ background: '#007bff', color: 'white', border: 'none', padding: '8px', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold', flex: 1 }}>ДЕТАЛЬНІШЕ</button>
                  <button onClick={() => startRouting(gym)} style={{ background: '#28a745', color: 'white', border: 'none', padding: '8px', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold', flex: 1 }}>🗺️ МАРШРУТ</button>
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
        {showPricesOnMap && gyms.map(gym => {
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

      {selectedGym && (
        <div className="modal-overlay">
          <div className="modal-wrapper">
            <div className="floating-gym-title-wrapper">
              <div className="floating-gym-title-bubble">
                {editingField === 'name' ? (
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                    <input className="edit-input-line" value={editFormValue} onChange={(e) => setEditFormValue(e.target.value)} />
                    <button className="save-btn" onClick={() => handleLocalSave('name')}>✅</button>
                  </div>
                ) : (
                  <h1 className="floating-gym-title-text">{selectedGym.name}{isAdmin && <span className="edit-icon" onClick={() => startEditing('name', selectedGym.name)}>✏️</span>}</h1>
                )}
              </div>
            </div>

            <div className="modal-content">
              <button className="close-btn" onClick={() => { setSelectedGym(null); setShowPrice(false); setEditingField(null); setIsAddingTrainer(false); setSelectedTrainer(null); }}>✖</button>

             <div className="tabs-container" style={{ marginTop: '10px' }}>
                <button className={`tab-btn ${activeTab === 'info' ? 'active' : ''}`} onClick={() => setActiveTab('info')}>ПРО ЗАЛ</button>
                <button className={`tab-btn ${activeTab === 'trainers' ? 'active' : ''}`} onClick={() => setActiveTab('trainers')}>ТРЕНЕРИ</button>
                <button className={`tab-btn ${activeTab === 'equipment' ? 'active' : ''}`} onClick={() => setActiveTab('equipment')}>ТРЕНАЖЕРИ ТА ТЕХНІКА</button>
                {/* НОВА КНОПКА АНАЛІТИКИ */}
                <button className={`tab-btn ${activeTab === 'analytics' ? 'active' : ''}`} onClick={() => setActiveTab('analytics')}>📊 АНАЛІТИКА</button>
              </div>

              <div className="tab-body">
                {activeTab === 'info' && (
                  <div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', marginBottom: '16px' }}>
                      <div />
                      <h3 style={{ color: '#888', fontWeight: 600, margin: 0, textAlign: 'center' }}>Адреса: {selectedGym.address}</h3>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                        <button className="price-btn" onClick={() => { setShowPrice(true); setEditingField(null); }}>💳 Прайс</button>
                        <button className="price-btn" style={{background: '#28a745'}} onClick={() => startRouting(selectedGym)}>🗺️ Маршрут</button>
                      </div>
                    </div>

                    <div style={{ textAlign: 'center', marginBottom: '15px', padding: '10px', background: '#f8f9fa', borderRadius: '10px' }}>
                      <strong style={{fontSize: '18px', color: '#333'}}>Завантаженість залу: </strong>
                      {editingField === 'current_visitors' ? (
                        <div style={{ display: 'inline-flex', gap: '5px', alignItems: 'center', marginLeft: '10px' }}>
                          <input type="number" className="edit-input-line" style={{ width: '60px', textAlign: 'center' }} value={editFormValue} onChange={(e) => setEditFormValue(e.target.value)} />
                          <span style={{fontSize: '18px'}}>/ {selectedGym.capacity}</span>
                          <button className="save-btn" onClick={() => handleLocalSave('current_visitors')}>✅</button>
                        </div>
                      ) : (
                        <>
                          <span style={{fontSize: '18px', color: selectedGym.current_visitors >= selectedGym.capacity ? '#dc3545' : '#007bff', fontWeight: 'bold', marginLeft: '5px'}}>
                            {selectedGym.current_visitors} / {selectedGym.capacity}
                            {isAdmin && <span className="edit-icon" onClick={() => startEditing('current_visitors', selectedGym.current_visitors)}>✏️</span>}
                          </span>
                        </>
                      )}
                    </div>

                    {editingField === 'description' ? (
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '10px' }}>
                        <textarea className="edit-textarea" value={editFormValue} onChange={(e) => setEditFormValue(e.target.value)} rows={4} />
                        <button className="save-btn" style={{padding: '5px 20px'}} onClick={() => handleLocalSave('description')}>✅ Зберегти опис</button>
                      </div>
                    ) : (
                      <p style={{ fontSize: '20px', lineHeight: '1.8', color: '#222', fontStyle: 'italic', fontFamily: 'Georgia, serif', margin: '16px 0' }}>{selectedGym.description || "Професійний фітнес-центр із сучасним обладнанням."}{isAdmin && <span className="edit-icon" onClick={() => startEditing('description', selectedGym.description || "Опис...")}>✏️</span>}</p>
                    )}
                    
                    <h3 style={{ display: 'flex', alignItems: 'center' }}>Галерея{isAdmin && <span className="edit-icon" onClick={() => startEditing('gallery', selectedGym.gallery || defaultGallery.join('\n'))}>✏️</span>}</h3>

                    {editingField === 'gallery' ? (
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '10px' }}>
                        <p style={{fontSize: '13px', color: '#888', margin: 0, width: '100%', textAlign: 'left'}}>Вставте посилання на картинки (через кому або кожне з нового рядка):</p>
                        <textarea className="edit-textarea" value={editFormValue} onChange={(e) => setEditFormValue(e.target.value)} rows={4} />
                        <button className="save-btn" onClick={() => handleLocalSave('gallery')}>✅ Зберегти галерею</button>
                      </div>
                    ) : (
                      <div className="gallery">
                        {(selectedGym.gallery ? selectedGym.gallery.split(/[,\n]+/) : defaultGallery).map((imgUrl, i) => (
                          imgUrl.trim() && <img key={i} src={imgUrl.trim()} className="thumb" onClick={(e) => openImage(e.target.src)} alt={`G${i}`} />
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'trainers' && (
                  <div>
                    <div className="trainers-grid">
                      {selectedGym.trainers?.map(trainer => (
                        <div key={trainer.id} className="trainer-card" style={{position: 'relative'}}>
                          {isAdmin && <button className="delete-badge" onClick={() => handleDeleteTrainer(trainer.id)}>✖</button>}
                          <img src={trainer.photo_url || "https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=500"} alt={trainer.name} className="trainer-img" />
                          <h3>{trainer.name}</h3>
                          <p style={{ color: '#666', height: '40px', fontSize: '14px' }}>{trainer.specialization}</p>
                          <button className="btn-book" onClick={() => { setSelectedTrainer(trainer); setEditingField(null); }}>КОНСУЛЬТАЦІЯ</button>
                        </div>
                      ))}
                    </div>

                    {isAdmin && (
                      <div style={{ marginTop: '30px', textAlign: 'center' }}>
                        {!isAddingTrainer ? (
                          <button className="save-btn" style={{padding: '10px 30px'}} onClick={() => setIsAddingTrainer(true)}>➕ Додати тренера</button>
                        ) : (
                          <div className="add-trainer-form">
                            <h3 style={{margin: '0 0 15px 0', color: '#007bff'}}>Новий тренер</h3>
                            <input type="text" placeholder="Ім'я тренера *" value={newTrainer.name} onChange={e => setNewTrainer({...newTrainer, name: e.target.value})} />
                            <input type="text" placeholder="Спеціалізація *" value={newTrainer.specialization} onChange={e => setNewTrainer({...newTrainer, specialization: e.target.value})} />
                            <input type="text" placeholder="Посилання на фото" value={newTrainer.photo_url} onChange={e => setNewTrainer({...newTrainer, photo_url: e.target.value})} />
                            <textarea placeholder="Про тренера (необов'язково)" className="edit-textarea" style={{fontSize: '15px'}} value={newTrainer.description} onChange={e => setNewTrainer({...newTrainer, description: e.target.value})} rows={2} />
                            <textarea placeholder="Досягнення (необов'язково)" className="edit-textarea" style={{fontSize: '15px'}} value={newTrainer.achievements} onChange={e => setNewTrainer({...newTrainer, achievements: e.target.value})} rows={2} />
                            <input type="text" placeholder="Контакти (телефон/інстаграм) (необов'язково)" value={newTrainer.contact_info} onChange={e => setNewTrainer({...newTrainer, contact_info: e.target.value})} />
                            
                            <div style={{display: 'flex', gap: '15px', justifyContent: 'center', marginTop: '15px'}}>
                              <button className="save-btn" onClick={handleAddTrainer}>✅ Зберегти</button>
                              <button className="back-btn" style={{marginBottom: 0}} onClick={() => setIsAddingTrainer(false)}>Скасувати</button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

               {activeTab === 'equipment' && (
                  <div>
                    <div className="equipment-grid">
  {selectedGym.equipment?.map(item => (
    <div
      key={item.id}
      className={`equipment-card equipment-card-clickable ${item.is_unique ? 'unique' : ''}`}
      onClick={() => setSelectedEquipment(item)}
      style={{ position: 'relative' }} /* 👈 Добавили для позиционирования крестика */
    >
      {/* 👈 ВОТ ОНА, КНОПКА УДАЛЕНИЯ ДЛЯ АДМИНА */}
      {isAdmin && (
        <button 
          className="delete-badge" 
          onClick={(e) => {
            e.stopPropagation(); // Чтобы при клике на крестик не открывалась модалка
            handleDeleteEquipment(item.id);
          }}
        >
          ✖
        </button>
      )}

      <img src={item.gif_url} alt="gif" className="eq-gif" />
      <div style={{ flex: 1 }}>
        <h2 style={{ fontSize: '20px', margin: '0 0 10px 0', color: '#1a1a1a' }}>
          {item.name} {item.is_unique && "⭐"}
        </h2>
        <p style={{ fontSize: '15px', color: '#666' }}>{item.description}</p>
        <div style={{ marginTop: '12px' }}>
          <strong>Цільові м'язи:</strong>
          <div style={{ marginTop: '5px' }}>
            {item.muscles.split(',').map((m, i) => (
              <span key={i} className="muscle-tag">{m.trim()}</span>
            ))}
          </div>
        </div>
        <div className="eq-open-hint">Натисніть для детальніше →</div>
      </div>
    </div>
  ))}
</div>

                    {isAdmin && (
                      <div style={{ marginTop: '30px', textAlign: 'center' }}>
                        {!isAddingEquipment ? (
                          <button className="save-btn" style={{padding: '10px 30px'}} onClick={() => setIsAddingEquipment(true)}>➕ Додати тренажер</button>
                        ) : (
                          <div className="add-trainer-form">
                            <h3 style={{margin: '0 0 15px 0', color: '#007bff'}}>Новий тренажер</h3>
                            <input type="text" placeholder="Назва (напр. Жим ногами) *" value={newEquipment.name} onChange={e => setNewEquipment({...newEquipment, name: e.target.value})} />
                            <input type="text" placeholder="Цільові м'язи (через кому, напр. Квадрицепс, Сідниці) *" value={newEquipment.muscles} onChange={e => setNewEquipment({...newEquipment, muscles: e.target.value})} />
                            <input type="text" placeholder="Посилання на GIF (https://...)" value={newEquipment.gif_url} onChange={e => setNewEquipment({...newEquipment, gif_url: e.target.value})} />
                            <textarea placeholder="Опис / техніка виконання" className="edit-textarea" style={{fontSize: '15px'}} value={newEquipment.description} onChange={e => setNewEquipment({...newEquipment, description: e.target.value})} rows={3} />
                            
                            <label style={{display: 'flex', alignItems: 'center', gap: '10px', justifyContent: 'center', marginTop: '10px', cursor: 'pointer'}}>
                              <input type="checkbox" checked={newEquipment.is_unique} onChange={e => setNewEquipment({...newEquipment, is_unique: e.target.checked})} style={{width: 'auto', marginBottom: 0}} />
                              <span style={{fontWeight: 'bold', color: '#555'}}>Унікальний тренажер ⭐</span>
                            </label>
                            
                            <div style={{display: 'flex', gap: '15px', justifyContent: 'center', marginTop: '15px'}}>
                              <button className="save-btn" onClick={handleAddEquipment}>✅ Зберегти</button>
                              <button className="back-btn" style={{marginBottom: 0}} onClick={() => setIsAddingEquipment(false)}>Скасувати</button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
             {activeTab === 'analytics' && (
  <div className="analytics-tab">
    <div className="ai-prediction-box">
      <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#007bff', margin: '0 0 10px 0' }}>
        🤖 AI-Прогноз на сьогодні
      </h3>
      <p style={{ margin: '0 0 8px 0', fontSize: '15px' }}>
        <strong>Поточний тренд:</strong> {
          selectedGym.id % 3 === 0 ? 'Зазвичай о 18:00 зал переповнений (година пік).' :
          selectedGym.id % 3 === 1 ? 'Найбільше відвідувачів о 12:00 (обідня перерва).' :
          'Рівномірне завантаження протягом дня, пік о 20:00.'
        }
      </p>
      <p style={{ margin: 0, fontSize: '15px', color: '#28a745', fontWeight: 'bold' }}>
        💡 Рекомендація: {
          selectedGym.id % 3 === 0 ? 'Найкращий час — після 20:30. Прогнозується спад до 30%.' :
          selectedGym.id % 3 === 1 ? 'Приходьте вранці (8:00–10:00) або ввечері після 21:00.' :
          'Ранкові тренування 7:00–9:00 — найспокійніший час.'
        }
      </p>
    </div>

    <h3 style={{ marginTop: '25px', textAlign: 'center', color: '#444' }}>Графік завантаженості</h3>

    <div className="chart-container">
      {(() => {
        const profiles = {
          0: [15, 40, 30, 55, 95, 35, 10],
          1: [20, 75, 45, 30, 60, 40, 15],
          2: [25, 35, 50, 65, 70, 80, 20],
        };
        const times = ['08:00', '10:00', '12:00', '15:00', '18:00', '20:30', '22:00'];
        const loads = profiles[selectedGym.id % 3];
        return loads.map((load, index) => (
          <div key={index} className="chart-bar-wrapper">
            <span className="chart-val">{load}%</span>
            <div className="chart-bar">
              <div
                className={`chart-bar-fill ${load > 80 ? 'high' : load > 50 ? 'medium' : 'low'}`}
                style={{ height: `${load}%` }}
              ></div>
            </div>
            <span className="chart-time">{times[index]}</span>
          </div>
        ));
      })()}
    </div>
  </div>
)}

              {showPrice && (
                <div className="price-overlay">
                  <div style={{ textAlign: 'center', marginTop: '15px' }}>
                    <button className="back-btn" onClick={() => { setShowPrice(false); setEditingField(null); }}>← Назад до опису</button>
                  </div>
                  <h2 style={{ textAlign: 'center', color: '#444', marginTop: '15px', marginBottom: '5px' }}>Тарифи та абонементи</h2>
                  
                  {/* === НОВИЙ ТЕКСТ-ПОПЕРЕДЖЕННЯ ПРО ПОКУПКУ === */}
                  <div style={{ 
                    background: '#fff3cd', 
                    color: '#856404', 
                    padding: '10px 15px', 
                    borderRadius: '8px', 
                    border: '1px solid #ffeeba',
                    fontSize: '14px',
                    fontWeight: '600',
                    textAlign: 'center',
                    maxWidth: '80%',
                    margin: '10px auto 20px auto',
                    lineHeight: '1.4'
                  }}>
                    ⚠️ Зверніть увагу: придбати абонемент можна лише безпосередньо на рецепції фітнес-клубу. На сайті вказані виключно поточні ціни для ознайомлення.
                  </div>
                  
                  <div className="price-grid" style={{marginTop: '20px'}}>
                    {selectedGym.tariffs?.map((price) => (
                      <div key={price.id} className={`price-card ${price.popular ? 'popular' : ''}`}>
                        {price.popular && <div className="price-badge">Популярний</div>}
                        
                        {editingField === `tariff_period_${price.id}` ? (
                          <div style={{display:'flex', gap:'5px', marginBottom:'10px'}}>
                            <input className="edit-input-line" style={{fontSize:'16px', width:'100%'}} value={editFormValue} onChange={e => setEditFormValue(e.target.value)} />
                            <button className="save-btn" style={{padding:'2px 8px', fontSize:'12px'}} onClick={() => handleTariffSave(price.id, 'period')}>✅</button>
                          </div>
                        ) : (
                          <div className="price-period">
                            {price.period} 
                            {isAdmin && <span className="edit-icon" style={{fontSize:'12px'}} onClick={() => startEditing(`tariff_period_${price.id}`, price.period)}>✏️</span>}
                          </div>
                        )}

                        {editingField === `tariff_amount_${price.id}` ? (
                          <div style={{display:'flex', gap:'5px', marginBottom:'10px'}}>
                            <input className="edit-input-line" style={{fontSize:'20px', width:'100%', textAlign:'center'}} value={editFormValue} onChange={e => setEditFormValue(e.target.value)} />
                            <button className="save-btn" style={{padding:'2px 8px', fontSize:'12px'}} onClick={() => handleTariffSave(price.id, 'amount')}>✅</button>
                          </div>
                        ) : (
                          <div className="price-amount">
                            {price.amount} 
                            {isAdmin && <span className="edit-icon" style={{fontSize:'14px'}} onClick={() => startEditing(`tariff_amount_${price.id}`, price.amount)}>✏️</span>}
                          </div>
                        )}

                        {editingField === `tariff_desc_${price.id}` ? (
                          <div style={{display:'flex', gap:'5px'}}>
                            <input className="edit-input-line" style={{fontSize:'13px', width:'100%'}} value={editFormValue} onChange={e => setEditFormValue(e.target.value)} />
                            <button className="save-btn" style={{padding:'2px 8px', fontSize:'12px'}} onClick={() => handleTariffSave(price.id, 'desc')}>✅</button>
                          </div>
                        ) : (
                          <div className="price-desc">
                            {price.desc} 
                            {isAdmin && <span className="edit-icon" style={{fontSize:'12px'}} onClick={() => startEditing(`tariff_desc_${price.id}`, price.desc)}>✏️</span>}
                          </div>
                        )}

                      </div>
                    ))}
                  </div>
                </div>
              )}

            </div>
          </div>
        </div>
      )}
      
{selectedEquipment && (
  <div className="eq-modal-overlay" onClick={() => setSelectedEquipment(null)}>
    <div className="eq-modal-box" onClick={e => e.stopPropagation()}>
      <button className="close-btn" onClick={() => setSelectedEquipment(null)}>✖</button>

      <div className="eq-modal-header">
        <h2 className="eq-modal-title">
          {editingField === 'eq_name' ? (
            <div style={{ display: 'flex', gap: '10px' }}>
              <input className="edit-input-line" value={editFormValue} onChange={(e) => setEditFormValue(e.target.value)} />
              <button className="save-btn" onClick={() => handleEquipmentUpdate(selectedEquipment.id, 'name')}>✅</button>
            </div>
          ) : (
            <>
              {selectedEquipment.name}
              {isAdmin && <span className="edit-icon" onClick={() => startEditing('eq_name', selectedEquipment.name)}>✏️</span>}
              {selectedEquipment.is_unique && <span className="eq-unique-badge">⭐ Унікальний</span>}
            </>
          )}
        </h2>
      </div>

      <div className="eq-modal-body">
        <div className="eq-modal-left">
          <div className="eq-gif-wrapper">
            <img src={selectedEquipment.gif_url} alt={selectedEquipment.name} className="eq-modal-gif" />
            {isAdmin && (
              <div style={{marginTop: '10px', textAlign: 'center'}}>
                 <button className="price-btn" style={{fontSize: '12px'}} onClick={() => {
                   const newUrl = prompt("Введіть посилання на нову GIF:", selectedEquipment.gif_url);
                   if(newUrl) { setEditFormValue(newUrl); handleEquipmentUpdate(selectedEquipment.id, 'gif_url'); }
                 }}>Змінити GIF 🖼️</button>
              </div>
            )}
          </div>
          
          <div className="eq-muscles-block">
            <div className="eq-muscles-title">
              💪 Задіяні м'язи 
              {isAdmin && <span className="edit-icon" onClick={() => startEditing('eq_muscles', selectedEquipment.muscles)}>✏️</span>}
            </div>
            {editingField === 'eq_muscles' ? (
              <div style={{display: 'flex', gap: '5px'}}>
                <input className="edit-input-line" value={editFormValue} onChange={(e) => setEditFormValue(e.target.value)} />
                <button className="save-btn" onClick={() => handleEquipmentUpdate(selectedEquipment.id, 'muscles')}>✅</button>
              </div>
            ) : (
              <div className="eq-muscles-tags">
                {selectedEquipment.muscles.split(',').map((m, i) => (
                  <span key={i} className="eq-muscle-pill">{m.trim()}</span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="eq-modal-right">
          <h3 className="eq-technique-title">
            📋 Як виконувати 
            {isAdmin && <span className="edit-icon" onClick={() => startEditing('eq_desc', selectedEquipment.description)}>✏️</span>}
          </h3>
          
          {editingField === 'eq_desc' ? (
            <div style={{display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '5px'}}>
              <textarea className="edit-textarea" value={editFormValue} onChange={(e) => setEditFormValue(e.target.value)} rows={4} />
              <button className="save-btn" onClick={() => handleEquipmentUpdate(selectedEquipment.id, 'description')}>✅</button>
            </div>
          ) : (
            <p className="eq-description">{selectedEquipment.description}</p>
          )}

          <div className="eq-steps">
             <div className="eq-step"><span className="eq-step-num">1</span><span>Налаштуй обладнання під свій зріст та вагу</span></div>
             <div className="eq-step"><span className="eq-step-num">2</span><span>Прийми правильне вихідне положення</span></div>
             <div className="eq-step"><span className="eq-step-num">3</span><span>Виконуй рух плавно, без ривків</span></div>
             <div className="eq-step"><span className="eq-step-num">4</span><span>Слідкуй за диханням: видих на зусиллі</span></div>
             <div className="eq-step"><span className="eq-step-num">5</span><span>Зупиняйся у верхній точці на 1 секунду</span></div>
          </div>
        </div>
      </div>
    </div>
  </div>
)}
      {selectedTrainer && (
        <div className="trainer-modal-overlay">
          <div className="trainer-modal-box">
            <button className="close-btn" onClick={() => { setSelectedTrainer(null); setEditingField(null); }}>✖</button>
            <div className="trainer-split">
              <div className="trainer-left">
                <img src={selectedTrainer.photo_url || "https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=500"} alt="Trainer" />
                <div className="trainer-contacts">
                  <h4 style={{display: 'flex', alignItems: 'center', gap: '10px'}}>Зв'язок {isAdmin && <span className="edit-icon" onClick={() => startEditing('contact_info', selectedTrainer.contact_info)}>✏️</span>}</h4>
                  {editingField === 'contact_info' ? (
                    <div style={{display: 'flex', flexDirection: 'column', gap: '5px'}}>
                      <input className="edit-input-line" style={{width: '100%', fontSize: '15px'}} value={editFormValue} onChange={(e) => setEditFormValue(e.target.value)} />
                      <button className="save-btn" style={{padding: '5px'}} onClick={() => handleTrainerSave(selectedTrainer.id, 'contact_info')}>✅</button>
                    </div>
                  ) : (
                    <p style={{background: '#eef2f5', padding: '10px', borderRadius: '8px', fontSize: '15px', margin: 0, color: '#111', fontWeight: 600, border: '1px solid #d1d9e0'}}>{selectedTrainer.contact_info || "Контакти ще не вказані."}</p>
                  )}
                </div>
              </div>
              <div className="trainer-right">
                <h1>{selectedTrainer.name}</h1>
                <h3>{selectedTrainer.specialization}</h3>
                <div className="trainer-info-block">
                  <h4 style={{display: 'flex', alignItems: 'center', gap: '10px'}}>Про тренера {isAdmin && <span className="edit-icon" onClick={() => startEditing('description', selectedTrainer.description)}>✏️</span>}</h4>
                  {editingField === 'description' ? (
                    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '5px'}}>
                      <textarea className="edit-textarea" value={editFormValue} onChange={(e) => setEditFormValue(e.target.value)} rows={3} />
                      <button className="save-btn" style={{padding: '5px 15px'}} onClick={() => handleTrainerSave(selectedTrainer.id, 'description')}>✅</button>
                    </div>
                  ) : (
                    <p>{selectedTrainer.description || "Тренер ще не додав інформацію про себе."}</p>
                  )}
                </div>
                <div className="trainer-info-block">
                  <h4 style={{display: 'flex', alignItems: 'center', gap: '10px'}}>Досягнення та заслуги {isAdmin && <span className="edit-icon" onClick={() => startEditing('achievements', selectedTrainer.achievements)}>✏️</span>}</h4>
                  {editingField === 'achievements' ? (
                    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '5px'}}>
                      <textarea className="edit-textarea" value={editFormValue} onChange={(e) => setEditFormValue(e.target.value)} rows={3} />
                      <button className="save-btn" style={{padding: '5px 15px'}} onClick={() => handleTrainerSave(selectedTrainer.id, 'achievements')}>✅</button>
                    </div>
                  ) : (
                    <ul style={{paddingLeft: '20px', margin: 0, color: '#222'}}>
                      {(selectedTrainer.achievements ? selectedTrainer.achievements.split(/[;\n]+/) : ["Інформація відсутня"]).map((achieve, i) => (
                        achieve.trim() && <li key={i} style={{marginBottom: '5px'}}>{achieve.trim()}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* === ВІКНО ЧАТУ === */}
      {isChatOpen && (
        <div className="chat-window">
          <div className="chat-header">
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
        onClick={() => {
          setIsChatOpen(!isChatOpen);
          if (isAdmin) setHasUnreadAdmin(false);
          else setHasUnreadUser(false);
        }}
      >
        💬
        {((isAdmin && hasUnreadAdmin) || (!isAdmin && hasUnreadUser)) && !isChatOpen && (
          <span className="chat-badge">!</span>
        )}
      </button>

      {showGlobalAnalytics && (
        <div className="admin-login-overlay" onClick={() => setShowGlobalAnalytics(false)}>
          <div className="admin-login-box analytics-modal" onClick={e => e.stopPropagation()}>
            <button className="close-btn" onClick={() => setShowGlobalAnalytics(false)}>✖</button>
            <h2 style={{ color: '#007bff', textAlign: 'center', marginTop: 0 }}>
              📊 Порівняння залів — {currentCity.name}
            </h2>
            <div className="comparison-container">
              {gyms.map(gym => {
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
      )}

    </div>
  );
}

export default App;