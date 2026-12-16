const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

router.get('/ratings', async (req, res) => {
  const ratings = await prisma.gymReview.groupBy({
    by: ['gymId'], where: { demo: false }, _avg: { stars: true }, _count: { stars: true }
  });
  res.json(Object.fromEntries(ratings.map(row => [row.gymId, {
    average: row._avg.stars, count: row._count.stars
  }])));
});

// 1. Отримання всіх залів (із автозаповненням дефолтного прайсу)
router.get('/', async (req, res) => {
  try {
    let gyms = await prisma.gym.findMany({
      include: { trainers: true, equipment: true, tariffs: true }
    });

    // Магія: якщо у залу немає тарифів у базі, створюємо їх автоматично
    for (let gym of gyms) {
      if (!gym.tariffs || gym.tariffs.length === 0) {
        const isVip = gym.name.toLowerCase().includes('vip');
        const defaultPrices = isVip ? [
          { period: '1 місяць', amount: '1 200 грн', desc: 'VIP доступ', popular: false },
          { period: '3 місяці', amount: '3 200 грн', desc: 'Економія 400 грн', popular: true },
          { period: '6 місяців', amount: '6 000 грн', desc: 'Економія 1 200 грн', popular: false },
          { period: '12 місяців', amount: '10 500 грн', desc: 'Економія 3 900 грн', popular: false },
        ] : [
          { period: '1 місяць', amount: '800 грн', desc: 'Базовий доступ', popular: false },
          { period: '3 місяці', amount: '2 100 грн', desc: 'Економія 300 грн', popular: true },
          { period: '6 місяців', amount: '3 800 грн', desc: 'Економія 1 000 грн', popular: false },
          { period: '12 місяців', amount: '6 500 грн', desc: 'Економія 3 100 грн', popular: false },
        ];

        await prisma.tariff.createMany({
          data: defaultPrices.map(p => ({ ...p, gymId: gym.id }))
        });
      }
    }

    // Перезапитуємо зали вже з тарифами
    gyms = await prisma.gym.findMany({
      include: { trainers: true, equipment: true, tariffs: true }
    });

    res.json(gyms);
  } catch (error) {
    console.error("Помилка при отриманні залів:", error);
    res.status(500).json({ error: "Внутрішня помилка сервера" });
  }
});

// === НОВИЙ МАРШРУТ: СТВОРЕННЯ ЗАЛУ ===
router.post('/', async (req, res) => {
  try {
    const { name, address, lat, lng, capacity } = req.body;
    
    const newGym = await prisma.gym.create({
      data: {
        name,
        address,
        lat: parseFloat(lat),
        lng: parseFloat(lng),
        capacity: parseInt(capacity) || 30,
        current_visitors: 0,
        description: "",
        gallery: "",
        image_url: ""
      }
    });

    // Автоматично створюємо базові тарифи для нового залу
    const defaultPrices = [
      { period: '1 місяць', amount: '800 грн', desc: 'Базовий доступ', popular: false },
      { period: '3 місяці', amount: '2 100 грн', desc: 'Економія 300 грн', popular: true },
      { period: '12 місяців', amount: '6 500 грн', desc: 'Безліміт', popular: false }
    ];
    await prisma.tariff.createMany({
      data: defaultPrices.map(p => ({ ...p, gymId: newGym.id }))
    });

    // Повертаємо зал з усіма зв'язками
    const fullGym = await prisma.gym.findUnique({
      where: { id: newGym.id },
      include: { trainers: true, equipment: true, tariffs: true }
    });

    res.json(fullGym);
  } catch (error) {
    console.error("Помилка створення залу:", error);
    res.status(500).json({ error: "Не вдалося додати зал" });
  }
});

// =====================================================================
// СПЕЦИФІЧНІ МАРШРУТИ (мають бути вище за динамічні /:id)
// =====================================================================

// === Редагування тарифу прайсу ===
router.put('/tariffs/:tariffId', async (req, res) => {
  try {
    const tariffId = parseInt(req.params.tariffId);
    const { period, amount, desc } = req.body;

    const updateData = {};
    if (period !== undefined) updateData.period = period;
    if (amount !== undefined) updateData.amount = amount;
    if (desc !== undefined) updateData.desc = desc;

    const updatedTariff = await prisma.tariff.update({
      where: { id: tariffId },
      data: updateData,
    });
    res.json(updatedTariff);
  } catch (error) {
    console.error("Помилка при оновленні тарифу:", error);
    res.status(500).json({ error: "Не вдалося оновити тариф" });
  }
});

// === Редагування тренера ===
router.put('/trainers/:trainerId', async (req, res) => {
  try {
    const trainerId = parseInt(req.params.trainerId);
    const { name, specialization, photo_url, description, achievements, contact_info } = req.body;

    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (specialization !== undefined) updateData.specialization = specialization;
    if (photo_url !== undefined) updateData.photo_url = photo_url;
    if (description !== undefined) updateData.description = description;
    if (achievements !== undefined) updateData.achievements = achievements;
    if (contact_info !== undefined) updateData.contact_info = contact_info;

    const updatedTrainer = await prisma.trainer.update({
      where: { id: trainerId },
      data: updateData,
    });
    res.json(updatedTrainer);
  } catch (error) {
    res.status(500).json({ error: "Не вдалося оновити тренера" });
  }
});

// === Видалення тренера ===
router.delete('/trainers/:trainerId', async (req, res) => {
  try {
    const trainerId = parseInt(req.params.trainerId);
    await prisma.trainer.delete({ where: { id: trainerId } });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: "Не вдалося видалити тренера" });
  }
});

// === Редагування тренажера ===
router.put('/equipment/:equipmentId', async (req, res) => {
  try {
    const equipmentId = parseInt(req.params.equipmentId);
    const { name, description, gif_url, muscles, is_unique } = req.body;

    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (description !== undefined) updateData.description = description;
    if (gif_url !== undefined) updateData.gif_url = gif_url;
    if (muscles !== undefined) updateData.muscles = muscles;
    if (is_unique !== undefined) updateData.is_unique = is_unique === true || is_unique === 'true';

    const updatedEquipment = await prisma.equipment.update({
      where: { id: equipmentId },
      data: updateData,
    });
    res.json(updatedEquipment);
  } catch (error) {
    console.error("Помилка при оновленні тренажера:", error);
    res.status(500).json({ error: "Не вдалося оновити тренажер" });
  }
});

// === Видалення тренажера ===
router.delete('/equipment/:equipmentId', async (req, res) => {
  try {
    const equipmentId = parseInt(req.params.equipmentId);
    await prisma.equipment.delete({ where: { id: equipmentId } });
    res.json({ success: true });
  } catch (error) {
    console.error("Помилка при видаленні тренажера:", error);
    res.status(500).json({ error: "Не вдалося видалити тренажер" });
  }
});

// =====================================================================
// ДИНАМІЧНІ МАРШРУТИ ДЛЯ ЗАЛІВ (Завжди мають бути в самому низу!)
// =====================================================================

// === Додавання тренажера ===
router.post('/:id/equipment', async (req, res) => {
  try {
    const gymId = parseInt(req.params.id);
    const { name, description, gif_url, muscles, is_unique } = req.body;

    const newEquipment = await prisma.equipment.create({
      data: {
        gymId,
        name,
        description: description || "",
        gif_url: gif_url || "",
        muscles: muscles || "",
        is_unique: is_unique === true || is_unique === 'true'
      }
    });
    res.json(newEquipment);
  } catch (error) {
    console.error("Помилка при додаванні тренажера:", error);
    res.status(500).json({ error: "Не вдалося додати тренажер" });
  }
});

router.post('/:id/trainers', async (req, res) => {
  try {
    const gymId = parseInt(req.params.id);
    const { name, specialization, photo_url, description, achievements, contact_info } = req.body;

    const newTrainer = await prisma.trainer.create({
      data: {
        gymId, name, specialization,
        photo_url: photo_url || "https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=500",
        preview_gif_url: photo_url || "",
        description: description || "",
        achievements: achievements || "",
        contact_info: contact_info || ""
      }
    });
    res.json(newTrainer);
  } catch (error) {
    res.status(500).json({ error: "Не вдалося додати тренера" });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const gymId = parseInt(req.params.id);
    const { name, description, current_visitors, gallery } = req.body;

    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (description !== undefined) updateData.description = description;
    if (current_visitors !== undefined) updateData.current_visitors = current_visitors;
    if (gallery !== undefined) updateData.gallery = gallery;

    const updatedGym = await prisma.gym.update({
      where: { id: gymId },
      data: updateData,
    });
    res.json(updatedGym);
  } catch (error) {
    res.status(500).json({ error: "Не вдалося оновити зал" });
  }
});

module.exports = router;
