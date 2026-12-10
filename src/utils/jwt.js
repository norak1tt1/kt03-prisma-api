const jwt = require('jsonwebtoken');
const { jwtAccessSecret, jwtRefreshSecret } = require('../config');

const generateTokens = (payload) => {
  const accessToken = jwt.sign(payload, jwtAccessSecret, { expiresIn: '15m' });
  const refreshToken = jwt.sign(payload, jwtRefreshSecret, { expiresIn: '7d' });
  return { accessToken, refreshToken };
};

const verifyAccessToken = (token) => {
  return jwt.verify(token, jwtAccessSecret);
};

const verifyRefreshToken = (token) => {
  return jwt.verify(token, jwtRefreshSecret);
};

module.exports = {
  generateTokens,
  verifyAccessToken,
  verifyRefreshToken,
};
