import { useState } from 'react';
import axios from 'axios';
import WindowControls from './WindowControls';
import SiteDialog from './SiteDialog';
import FavoriteButton from './FavoriteButton';
import { MapIcon } from './MapDirectory';
import { GymReviewsProvider, GymReviews, GymStars } from './GymReviews';
import { similarGyms } from './similarGyms';

const defaultGallery = [
  "https://images.unsplash.com/photo-1534438327276-14e5300c3a48",
  "https://images.unsplash.com/photo-1540497077202-7c8a3999166f",
  "https://images.unsplash.com/photo-1571902251103-640a62349c24"
];

export default function GymWindow({ entry, selectedGym, cityGyms, setGyms, isAdmin, favorites, toggleFavorite, startRouting, showToast, openWindow, close, compare }) {
  const [activeTab, setActiveTab] = useState('info');
  const selectedTrainer = selectedGym.trainers?.find(t => entry.kind === 'trainer' && t.id === entry.itemId);
  const selectedEquipment = selectedGym.equipment?.find(t => entry.kind === 'equipment' && t.id === entry.itemId);
  const recommendations = entry.kind === 'gym' && activeTab === 'info' ? similarGyms(selectedGym, cityGyms) : [];
  const [editingField, setEditingField] = useState(null);
  const [editFormValue, setEditFormValue] = useState('');

  const [isAddingTrainer, setIsAddingTrainer] = useState(false);
  const [isAddingEquipment, setIsAddingEquipment] = useState(false);
  const [newEquipment, setNewEquipment] = useState({ name: '', description: '', gif_url: '', muscles: '', is_unique: false });
  const [newTrainer, setNewTrainer] = useState({ name: '', specialization: '', photo_url: '', description: '', achievements: '', contact_info: '' });
  const [dialogRequest, setDialogRequest] = useState(null);
  const ask = options => new Promise(resolve => setDialogRequest({ ...options, resolve }));
  const openImage = image => openWindow({ kind: 'photo', gymId: selectedGym.id, image });

  function updateGym(change) {
    setGyms(current => current.map(gym => gym.id === selectedGym.id ? change(gym) : gym));
  }

  const startEditing = (field, currentValue) => {
    setEditingField(field);
    setEditFormValue(currentValue);
  };

  const handleLocalSave = async (field) => {
    const newValue = field === 'current_visitors' ? Number(editFormValue) : editFormValue;
    try {
      const response = await axios.put(`/api/gyms/${selectedGym.id}`, { [field]: newValue });
      updateGym(gym => ({ ...gym, [field]: response.data[field] ?? newValue }));
      setEditingField(null);
    } catch (error) {
      showToast("Не вдалося зберегти зміни на сервері!", 'sms');
    }
  };

  const handleTrainerSave = async (trainerId, field) => {
    try {
      const response = await axios.put(`/api/gyms/trainers/${trainerId}`, { [field]: editFormValue });
      updateGym(gym => ({ ...gym, trainers: gym.trainers.map(t => t.id === trainerId ? { ...t, [field]: response.data[field] } : t) }));
      setEditingField(null);
    } catch (error) {
      showToast("Не вдалося зберегти зміни тренера!", 'sms');
    }
  };

  const handleTariffSave = async (tariffId, field) => {
    try {
      const response = await axios.put(`/api/gyms/tariffs/${tariffId}`, { [field]: editFormValue });
      updateGym(gym => ({ ...gym, tariffs: gym.tariffs.map(t => t.id === tariffId ? { ...t, [field]: response.data[field] } : t) }));
      setEditingField(null);
    } catch (error) {
      showToast("Не вдалося зберегти зміну ціни!", 'sms');
    }
  };

  const handleDeleteTrainer = async (trainerId) => {
    if (!await ask({ title: 'Видалити цього тренера?' })) return;
    try {
      await axios.delete(`/api/gyms/trainers/${trainerId}`);
      updateGym(gym => ({ ...gym, trainers: gym.trainers.filter(t => t.id !== trainerId) }));
    } catch (error) {
      showToast("Помилка при видаленні тренера!", 'sms');
    }
  };

  const handleAddTrainer = async () => {
    if (!newTrainer.name || !newTrainer.specialization) return showToast("Заповніть ім'я та спеціалізацію!", 'info');
    try {
      const response = await axios.post(`/api/gyms/${selectedGym.id}/trainers`, newTrainer);
      updateGym(gym => ({ ...gym, trainers: [...gym.trainers, response.data] }));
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
      const response = await axios.post(`/api/gyms/${selectedGym.id}/equipment`, newEquipment);
      updateGym(gym => ({ ...gym, equipment: [...gym.equipment, response.data] }));
      setIsAddingEquipment(false);
      setNewEquipment({ name: '', description: '', gif_url: '', muscles: '', is_unique: false });
      showToast("Тренажер додано!", 'success');
    } catch (error) {
      showToast("Помилка при додаванні тренажера!", 'sms');
    }
  };
  const handleEquipmentUpdate = async (equipmentId, field, value = editFormValue) => {
    try {
      const response = await axios.put(`/api/gyms/equipment/${equipmentId}`, { [field]: value });
      updateGym(gym => ({ ...gym, equipment: gym.equipment.map(item => item.id === equipmentId ? { ...item, [field]: response.data[field] } : item) }));
      setEditingField(null);
      showToast("Дані тренажера оновлено!", "success");
    } catch (error) {
      showToast("Не вдалося зберегти зміни тренажера!", 'sms');
    }
  };

const handleDeleteEquipment = async (equipmentId) => {
    if (!await ask({ title: 'Видалити цей тренажер?' })) return;
    try {
      await axios.delete(`/api/gyms/equipment/${equipmentId}`);
      updateGym(gym => ({ ...gym, equipment: gym.equipment.filter(item => item.id !== equipmentId) }));
      showToast("Тренажер видалено", "info");
    } catch (error) {
      showToast("Помилка при видаленні", "sms");
    }
  };

  return <>
      {entry.kind === 'gym' && (
        <GymReviewsProvider key={selectedGym.id} gymId={selectedGym.id}>
        <div className="modal-overlay club-overlay" role="dialog" aria-label={selectedGym.name}>
          <div className="modal-wrapper">
            <WindowControls />
            <header className="club-hero" data-window-action="title">
              <div>
                {editingField === 'name' ? (
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                    <input className="edit-input-line" value={editFormValue} onChange={(e) => setEditFormValue(e.target.value)} />
                    <button className="save-btn" onClick={() => handleLocalSave('name')}>✅</button>
                  </div>
                ) : (
                  <h1 className="club-title">{selectedGym.name} <FavoriteButton active={favorites.includes(selectedGym.id)} toggle={() => toggleFavorite(selectedGym.id)} />{isAdmin && <span className="edit-icon" onClick={() => startEditing('name', selectedGym.name)}>✏️</span>}</h1>
                )}
                <div className="club-address"><MapIcon name="pin" />{selectedGym.address}</div>
              </div>
              <GymStars openReviews={() => { setActiveTab('reviews'); setEditingField(null); }} />
              <button className="close-btn" aria-label="Закрити картку залу" onClick={close}>✖</button>
            </header>
            <nav className="club-tabs" aria-label="Розділи залу">
              {[['info','Про зал'], ['trainers','Тренери'], ['equipment','Тренажери'], ['analytics','Аналітика'], ['prices','Тарифи'], ['reviews','Відгуки']].map(([key, label]) =>
                <button key={key} aria-pressed={activeTab === key} onClick={() => {
                  setActiveTab(key); setEditingField(null);
                }}>{label}</button>
              )}
            </nav>
            <div className="modal-content" key={activeTab}>
              <div className="tab-body">
                {activeTab === 'reviews' && <GymReviews />}
                {activeTab === 'info' && (
                  <div>
                    <div className="club-overview">
                      <button className="club-route" onClick={() => startRouting(selectedGym)}><MapIcon name="pin" />Маршрут до залу</button>
                      <strong>Зайняті місця</strong>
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
                      <p className="club-description">{selectedGym.description || "Професійний фітнес-центр із сучасним обладнанням."}{isAdmin && <span className="edit-icon" onClick={() => startEditing('description', selectedGym.description || "Опис...")}>✏️</span>}</p>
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
                          imgUrl.trim() && <img key={i} src={imgUrl.trim()} className="thumb" onClick={(e) => openImage(e.target.src)} alt={`Фото залу ${selectedGym.name}, ${i + 1}`} />
                        ))}
                      </div>
                    )}
                    <section className="similar-clubs">
                      <h3>Схожі зали</h3>
                      {recommendations.length ? <ul>{recommendations.map(({ gym, reasons }) =>
                        <li key={gym.id}>
                          <div><strong>{gym.name}</strong><p>{reasons.join(' · ')}</p></div>
                          <button onClick={() => compare([selectedGym.id, gym.id])}
                            aria-label={'Порівняти з ' + gym.name}>Порівняти</button>
                        </li>
                      )}</ul> : <p>У цьому місті поки недостатньо даних для рекомендацій.</p>}
                    </section>
                  </div>
                )}

                {activeTab === 'trainers' && (
                  <div>
                    {!selectedGym.trainers?.length && <p className="club-empty">Тренерів ще не додано.</p>}
                    <div className="trainers-grid">
                      {selectedGym.trainers?.map(trainer => (
                        <div key={trainer.id} className="trainer-card" style={{position: 'relative'}}>
                          {isAdmin && <button className="delete-badge" onClick={() => handleDeleteTrainer(trainer.id)}>✖</button>}
                          <img src={trainer.photo_url || "https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=500"} alt={trainer.name} className="trainer-img" />
                          <h3>{trainer.name}</h3>
                          <p style={{ color: '#666', height: '40px', fontSize: '14px' }}>{trainer.specialization}</p>
                          <button className="btn-book" onClick={() => openWindow({ kind: 'trainer', gymId: selectedGym.id, itemId: trainer.id })}>Консультація</button>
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
                    {!selectedGym.equipment?.length && <p className="club-empty">Тренажерів ще не додано.</p>}
                    <div className="equipment-grid">
  {selectedGym.equipment?.map(item => (
    <div
      key={item.id}
      className={`equipment-card equipment-card-clickable ${item.is_unique ? 'unique' : ''}`}
      onClick={() => openWindow({ kind: 'equipment', gymId: selectedGym.id, itemId: item.id })}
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
        <div className="eq-open-hint">Техніка виконання →</div>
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

              {activeTab === 'prices' && (
                <div className="price-overlay">
                  <h2>Тарифи та абонементи</h2>
                  <p className="club-price-note">Абонемент можна придбати на рецепції клубу.</p>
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
        </GymReviewsProvider>
      )}
      
{selectedEquipment && (
  <div className="eq-modal-overlay" onClick={close}>
    <div className="eq-modal-box" onClick={e => e.stopPropagation()}>
      <WindowControls />
      <button className="close-btn" onClick={close}>✖</button>

      <div className="eq-modal-header" data-window-action="title">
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
                 <button className="price-btn" style={{fontSize: '12px'}} onClick={async () => {
                   const newUrl = await ask({ title: 'Посилання на нову GIF-анімацію', value: selectedEquipment.gif_url });
                   if (newUrl) handleEquipmentUpdate(selectedEquipment.id, 'gif_url', newUrl);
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
            <WindowControls />
            <button className="close-btn" onClick={close}>✖</button>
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
                <h1 data-window-action="title">{selectedTrainer.name}</h1>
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


      {dialogRequest && <SiteDialog request={dialogRequest} finish={result => {
        setDialogRequest(null);
        dialogRequest.resolve?.(result);
      }} />}


  </>;
}
