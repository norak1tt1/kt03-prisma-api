const { nodeEnv } = require('../config');

const errorHandler = (err, req, res, next) => {
  if (nodeEnv !== 'test') {
    console.error(err);
  }

  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Размер тела запроса превышает 10kb' });
  }

  if (err.code === 'P2002') {
    return res.status(409).json({
      error: 'Запись с такими уникальными данными уже существует',
      fields: err.meta?.target,
    });
  }

  if (err.code === 'P2025') {
    return res.status(404).json({ error: 'Запрашиваемая запись не найдена' });
  }

  if (err.code === 'P2003') {
    return res.status(400).json({ error: 'Указан несуществующий связанный объект' });
  }

  const status = err.status || 500;
  const response = {
    error: err.message || 'Внутренняя ошибка сервера',
  };

  if (nodeEnv !== 'production') {
    response.stack = err.stack;
  }

  res.status(status).json(response);
};

module.exports = errorHandler;
