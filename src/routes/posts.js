const express = require('express');
const Joi = require('joi');
const { prisma } = require('../config');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

const createPostSchema = Joi.object({
  title: Joi.string().required(),
  content: Joi.string().allow('', null).optional(),
  published: Joi.boolean().optional(),
  tags: Joi.array().items(Joi.string()).optional(),
});

const updatePostSchema = Joi.object({
  title: Joi.string().optional(),
  content: Joi.string().allow('', null).optional(),
  published: Joi.boolean().optional(),
  tags: Joi.array().items(Joi.string()).optional(),
}).min(1);

// GET 
router.get('/', async (req, res, next) => {
  try {
    const { search, published, authorId } = req.query;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.max(1, parseInt(req.query.limit) || 10);
    const skip = (page - 1) * limit;

    const where = {};
    if (search) where.title = { contains: search };
    if (published !== undefined) where.published = published === 'true';
    if (authorId !== undefined && !isNaN(parseInt(authorId))) where.authorId = parseInt(authorId);

    const [posts, total] = await Promise.all([
      prisma.post.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          author: { select: { id: true, name: true, email: true, role: true } },
          tags: true,
        },
      }),
      prisma.post.count({ where }),
    ]);

    res.json({
      data: posts,
      meta: { total, page, limit, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
});

// GET 
router.get('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: 'Некорректный ID' });

    const post = await prisma.post.findUnique({
      where: { id },
      include: {
        author: { select: { id: true, name: true, email: true, role: true } },
        tags: true,
      },
    });

    if (!post) return res.status(404).json({ error: 'Пост не найден' });
    res.json(post);
  } catch (err) {
    next(err);
  }
});

// POST 
router.post('/', authenticate, validate(createPostSchema), async (req, res, next) => {
  try {
    const { title, content, published, tags } = req.body;

    const postData = {
      title,
      content,
      published,
      authorId: req.user.id, 
    };

    if (tags && tags.length > 0) {
      postData.tags = {
        connectOrCreate: tags.map((tagName) => ({
          where: { name: tagName },
          create: { name: tagName },
        })),
      };
    }

    const post = await prisma.post.create({
      data: postData,
      include: {
        author: { select: { id: true, name: true, email: true, role: true } },
        tags: true,
      },
    });

    res.status(201).json(post);
  } catch (err) {
    next(err);
  }
});

// PATCH
router.patch('/:id', authenticate, validate(updatePostSchema), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: 'Некорректный ID' });

    const existingPost = await prisma.post.findUnique({ where: { id } });
    if (!existingPost) return res.status(404).json({ error: 'Пост не найден' });

    if (req.user.role === 'USER' && existingPost.authorId !== req.user.id) {
      return res.status(403).json({ error: 'Вы можете редактировать только свои посты' });
    }

    const { title, content, published, tags } = req.body;
    const updateData = { title, content, published };

    if (tags !== undefined) {
      updateData.tags = {
        set: [],
        connectOrCreate: tags.map((tagName) => ({
          where: { name: tagName },
          create: { name: tagName },
        })),
      };
    }

    const post = await prisma.post.update({
      where: { id },
      data: updateData,
      include: {
        author: { select: { id: true, name: true, email: true, role: true } },
        tags: true,
      },
    });

    res.json(post);
  } catch (err) {
    next(err);
  }
});

// DELETE 
router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: 'Некорректный ID' });

    const existingPost = await prisma.post.findUnique({ where: { id } });
    if (!existingPost) return res.status(404).json({ error: 'Пост не найден' });

    if (req.user.role === 'USER' && existingPost.authorId !== req.user.id) {
      return res.status(403).json({ error: 'Вы можете удалять только свои посты' });
    }

    await prisma.post.delete({ where: { id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
