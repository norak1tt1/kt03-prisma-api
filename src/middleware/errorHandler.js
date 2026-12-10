const errorHandler = (err, req, res, next) => {
  console.error(err);

  if (err.code === 'P2002') {
    return res.status(409).json({
      error: 'Запись с такими уникальными данными уже существует',
      fields: err.meta?.target,
    });
  }

  if (err.code === 'P2025') {
    return res.status(404).json({
      error: 'Запрашиваемая запись не найдена',
    });
  }

  
  if (err.code === 'P2003') {
    return res.status(400).json({
      error: 'Указан несуществующий связанный объект (например, authorId)',
    });
  }

  res.status(err.status || 500).json({
    error: err.message || 'Внутренняя ошибка сервера',
  });
};

module.exports = errorHandler;
