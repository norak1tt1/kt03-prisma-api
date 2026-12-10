const express = require('express');
const Joi = require('joi');
const { prisma } = require('../config');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

const updateRoleSchema = Joi.object({
  role: Joi.string().valid('USER', 'MODERATOR', 'ADMIN').required(),
});

// PATCH
router.patch(
  '/users/:id/role',
  authenticate,
  authorize('ADMIN'),
  validate(updateRoleSchema),
  async (req, res, next) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ error: 'Некорректный ID' });

      const user = await prisma.user.update({
        where: { id },
        data: { role: req.body.role },
        select: { id: true, email: true, name: true, role: true },
      });

      res.json(user);
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
