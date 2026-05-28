const prisma = require('../db');

const getAllGyms = async () => {
  // Отримуємо всі зали з бази
  return await prisma.gym.findMany();
};

module.exports = { getAllGyms };