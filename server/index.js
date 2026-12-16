const express = require('express');
const cors = require('cors');
const gymsRouter = require('./api/routes/gyms'); // Переконайся, що шлях правильний

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
app.use('/api/chat', require('./api/routes/chat'));
app.use('/api/gyms/:gymId/reviews', require('./api/routes/reviews'));

// Підключаємо маршрути
app.use('/api/gyms', gymsRouter);

// ОСЬ ЦЕЙ БЛОК МАЄ БУТИ ТУТ, ЩОБ СЕРВЕР НЕ ВИМИКАВСЯ:
app.listen(PORT, () => {
  console.log(`🚀 Сервер успішно запущено на порту ${PORT}`);
});
