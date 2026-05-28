const gymRepository = require('../../dal/repositories/gymRepository');

const getGyms = async () => {
  // Тут ми можемо додавати логіку (наприклад, фільтрацію активних залів)
  const gyms = await gymRepository.getAllGyms();
  return gyms;
};

module.exports = { getGyms };