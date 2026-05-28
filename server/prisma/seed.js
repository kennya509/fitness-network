const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  await prisma.gym.createMany({
    data: [
      {
        name: 'VIP Gym',
        address: 'вул. Головна, 1, Чернівці',
        description: 'Преміум фітнес-центр з найсучаснішим обладнанням у центрі міста.',
        lat: 48.2921,
        lng: 25.9345,
        current_visitors: 23,
        capacity: 30,
      },
      {
        name: 'Power Club',
        address: 'вул. Незалежності, 15, Чернівці',
        description: 'Зал для справжніх спортсменів. Великий вибір вільних ваг та тренажерів.',
        lat: 48.2789,
        lng: 25.9201,
        current_visitors: 8,
        capacity: 40,
      },
      {
        name: 'FitZone',
        address: 'вул. Шевченка, 32, Чернівці',
        description: 'Сучасний фітнес-центр для всієї родини. Групові заняття щодня.',
        lat: 48.2698,
        lng: 25.9312,
        current_visitors: 28,
        capacity: 30,
      },
    ]
  });

  console.log('Зали додано!');

  const gyms = await prisma.gym.findMany();

  // Тренери для VIP Gym
  await prisma.trainer.createMany({
    data: [
      { gymId: gyms[0].id, name: 'Арнольд Стронг', specialization: 'Бодібілдинг, силові тренування', photo_url: '/trainers/arnold.jpg', preview_gif_url: '' },
      { gymId: gyms[0].id, name: 'Рон Флекс', specialization: 'Класичний бодібілдинг', photo_url: '/trainers/flex.jpg', preview_gif_url: '' },
    ]
  });

  // Тренери для Power Club
  await prisma.trainer.createMany({
    data: [
      { gymId: gyms[1].id, name: 'Кевін Маси', specialization: 'Пауерліфтинг, маса', photo_url: '/trainers/kevin.jpg', preview_gif_url: '' },
      { gymId: gyms[1].id, name: 'Філ Хіт', specialization: 'Професійний бодібілдинг', photo_url: '/trainers/phil.jpg', preview_gif_url: '' },
    ]
  });

  // Тренери для FitZone
  await prisma.trainer.createMany({
    data: [
      { gymId: gyms[2].id, name: 'Кай Грін', specialization: 'Арт-бодібілдинг, мотивація', photo_url: '/trainers/kai.jpg', preview_gif_url: '' },
      { gymId: gyms[2].id, name: 'Дж Катлер', specialization: 'Класичний бодібілдинг', photo_url: '/trainers/jey.jpg', preview_gif_url: '' },
    ]
  });

  // Тренажери для VIP Gym
  await prisma.equipment.createMany({
    data: [
      { gymId: gyms[0].id, name: 'Жим лежачи', description: 'Класична вправа для грудних м\'язів.', gif_url: 'https://media.giphy.com/media/3o7TKtnuHOHHUjR38Y/giphy.gif', muscles: 'Груди, Трицепс, Плечі', is_unique: false },
      { gymId: gyms[0].id, name: 'Присідання зі штангою', description: 'Базова вправа для ніг та сідниць.', gif_url: 'https://media.giphy.com/media/l0HlBO7eyXzSZkJri/giphy.gif', muscles: 'Квадрицепс, Сідниці, Спина', is_unique: false },
    ]
  });

  // Тренажери для Power Club
  await prisma.equipment.createMany({
    data: [
      { gymId: gyms[1].id, name: 'Станова тяга', description: 'Королева всіх вправ для спини та ніг.', gif_url: 'https://media.giphy.com/media/3o7TKtnuHOHHUjR38Y/giphy.gif', muscles: 'Спина, Сідниці, Ноги', is_unique: true },
      { gymId: gyms[1].id, name: 'Тяга верхнього блоку', description: 'Відмінна вправа для широкої спини.', gif_url: 'https://media.giphy.com/media/l0HlBO7eyXzSZkJri/giphy.gif', muscles: 'Спина, Біцепс', is_unique: false },
    ]
  });

  // Тренажери для FitZone
  await prisma.equipment.createMany({
    data: [
      { gymId: gyms[2].id, name: 'Бігова доріжка', description: 'Кардіо тренування для схуднення.', gif_url: 'https://media.giphy.com/media/3o7TKtnuHOHHUjR38Y/giphy.gif', muscles: 'Ноги, Серцево-судинна система', is_unique: false },
      { gymId: gyms[2].id, name: 'Велотренажер', description: 'М\'яке кардіо навантаження для всіх рівнів.', gif_url: 'https://media.giphy.com/media/l0HlBO7eyXzSZkJri/giphy.gif', muscles: 'Ноги, Сідниці', is_unique: false },
    ]
  });

  console.log('Всі дані додано успішно!');
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });