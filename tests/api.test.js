const request = require('supertest');
const app = require('../src/app');
const { prisma } = require('../src/config');
const { generateTokens, verifyAccessToken } = require('../src/utils/jwt');

beforeAll(async () => {
  await prisma.post.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.user.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('Unit-тест JWT утилит', () => {
  test('1. Генерация и верификация access токена работают корректно', () => {
    const payload = { id: 99, email: 'unit@test.ru', role: 'USER' };
    const { accessToken } = generateTokens(payload);
    const decoded = verifyAccessToken(accessToken);

    expect(decoded.id).toBe(99);
    expect(decoded.email).toBe('unit@test.ru');
    expect(decoded.role).toBe('USER');
  });
});

describe('Интеграционные тесты Auth, Security и RBAC', () => {
  let user1Token;
  let user2Token;
  let user1PostId;

  test('2. Регистрация: успех (201)', async () => {
    const res = await request(app).post('/auth/register').send({
      email: 'user1@test.ru',
      password: 'password123',
      name: 'User One',
    });

    expect(res.statusCode).toBe(201);
    expect(res.body.email).toBe('user1@test.ru');
    expect(res.body.password).toBeUndefined();
  });

  test('3. Регистрация: дублирующийся email возвращает 409', async () => {
    const res = await request(app).post('/auth/register').send({
      email: 'user1@test.ru',
      password: 'password123',
      name: 'User Duplicate',
    });

    expect(res.statusCode).toBe(409);
  });

  test('4. Логин: успех, выдача accessToken и httpOnly cookie (200)', async () => {
    const res = await request(app).post('/auth/login').send({
      email: 'user1@test.ru',
      password: 'password123',
    });

    expect(res.statusCode).toBe(200);
    expect(res.body.accessToken).toBeDefined();
    expect(res.headers['set-cookie']).toBeDefined();
    user1Token = res.body.accessToken;
  });

  test('5. Логин: неверный пароль возвращает 401', async () => {
    const res = await request(app).post('/auth/login').send({
      email: 'user1@test.ru',
      password: 'wrongpassword',
    });

    expect(res.statusCode).toBe(401);
  });

  test('6. Защищённый маршрут /auth/me: без токена возвращает 401', async () => {
    const res = await request(app).get('/auth/me');
    expect(res.statusCode).toBe(401);
  });

  test('7. Защищённый маршрут /auth/me: с валидным токеном возвращает данные пользователя (200)', async () => {
    const res = await request(app)
      .get('/auth/me')
      .set('Authorization', `Bearer ${user1Token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.email).toBe('user1@test.ru');
  });

  test('8. Безопасность: заголовки Helmet X-Frame-Options и X-Content-Type-Options присутствуют', async () => {
    const res = await request(app).get('/api/posts');
    expect(res.headers['x-frame-options']).toBeDefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  test('9. RBAC: другой пользователь получает 403 при удалении чужого поста, владелец удаляет свой (204)', async () => {
    const postRes = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ title: 'Post by User 1', content: 'Content' });

    expect(postRes.statusCode).toBe(201);
    user1PostId = postRes.body.id;

    await request(app).post('/auth/register').send({
      email: 'user2@test.ru',
      password: 'password123',
      name: 'User Two',
    });
    const login2 = await request(app).post('/auth/login').send({
      email: 'user2@test.ru',
      password: 'password123',
    });
    user2Token = login2.body.accessToken;

    // 403
    const forbiddenDelete = await request(app)
      .delete(`/api/posts/${user1PostId}`)
      .set('Authorization', `Bearer ${user2Token}`);
    expect(forbiddenDelete.statusCode).toBe(403);

    // 204
    const ownerDelete = await request(app)
      .delete(`/api/posts/${user1PostId}`)
      .set('Authorization', `Bearer ${user1Token}`);
    expect(ownerDelete.statusCode).toBe(204);
  });
});
