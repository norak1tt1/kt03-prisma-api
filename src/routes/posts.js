const express = require('express');
const Joi = require('joi');
const { prisma } = require('../config');
const validate = require('../middleware/validate');

const router = express.Router();

const createPostSchema = Joi.object({
  title: Joi.string().required(),
  content: Joi.string().allow('', null).optional(),
  published: Joi.boolean().optional(),
  authorId: Joi.number().integer().required(),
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

    if (search) {
      where.title = {
        contains: search, 
      };
    }

    if (published !== undefined) {
      where.published = published === 'true';
    }

    if (authorId !== undefined && !isNaN(parseInt(authorId))) {
      where.authorId = parseInt(authorId);
    }

    const [posts, total] = await Promise.all([
      prisma.post.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          author: true,
          tags: true,
        },
      }),
      prisma.post.count({ where }),
    ]);

    res.json({
      data: posts,
      meta: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit),
      },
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
        author: true,
        tags: true,
      },
    });

    if (!post) {
      return res.status(404).json({ error: 'Пост не найден' });
    }

    res.json(post);
  } catch (err) {
    next(err);
  }
});

// POST 
router.post('/', validate(createPostSchema), async (req, res, next) => {
  try {
    const { title, content, published, authorId, tags } = req.body;

    const postData = {
      title,
      content,
      published,
      authorId,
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
        author: true,
        tags: true,
      },
    });

    res.status(201).json(post);
  } catch (err) {
    next(err);
  }
});

// PATCH 
router.patch('/:id', validate(updatePostSchema), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: 'Некорректный ID' });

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
        author: true,
        tags: true,
      },
    });

    res.json(post);
  } catch (err) {
    next(err);
  }
});

// DELETE 
router.delete('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: 'Некорректный ID' });

    await prisma.post.delete({
      where: { id },
    });

    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
