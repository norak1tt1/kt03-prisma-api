const app = require('./app');
const { port } = require('./config');

app.listen(port, () => {
  console.log(`Сервер запущен на http://localhost:${port}`);
});
