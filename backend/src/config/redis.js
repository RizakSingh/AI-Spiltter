const Redis = require('ioredis');
const logger = require('../utils/logger');

const redisClient = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: 3,
  retryStrategy: (times) => Math.min(times * 100, 3000),
  // Lazy so merely requiring this module (e.g. transitively, in a unit test
  // that never touches the cache) doesn't open a socket - it connects on the
  // first real command, same as it would on the first live cache read/write.
  lazyConnect: true,
});

redisClient.on('connect', () => logger.info('Redis connected successfully'));
redisClient.on('error', (err) => logger.error(`Redis error: ${err.message}`));

module.exports = redisClient;
