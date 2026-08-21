const express = require('express');
const { signup, login, refresh, logout, updateProfile } = require('../controllers/authController');
const { signupValidator, loginValidator, updateProfileValidator } = require('../validators/authValidator');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/authMiddleware');
const { authLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

/**
 * @swagger
 * /api/auth/signup:
 *   post:
 *     summary: Register a new user
 *     tags: [Auth]
 */
router.post('/signup', authLimiter, signupValidator, validate, signup);

/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: Login and receive access + refresh tokens
 *     tags: [Auth]
 */
router.post('/login', authLimiter, loginValidator, validate, login);

router.post('/refresh', refresh);
router.post('/logout', logout);
router.patch('/profile', protect, updateProfileValidator, validate, updateProfile);

module.exports = router;
