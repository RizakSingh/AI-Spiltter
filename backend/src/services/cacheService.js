const redisClient = require('../config/redis');
const logger = require('../utils/logger');

const DEFAULT_TTL_SECONDS = 60 * 5; // 5 min - balances shouldn't go stale for long

const settlementCacheKey = (groupId) => `settlement:group:${groupId}`;

async function getCachedSettlement(groupId) {
  try {
    const cached = await redisClient.get(settlementCacheKey(groupId));
    return cached ? JSON.parse(cached) : null;
  } catch (err) {
    // Cache is a performance optimization, not a source of truth -
    // never let a Redis failure break the request, just log and fall through.
    logger.error(`Cache read failed: ${err.message}`);
    return null;
  }
}

async function setCachedSettlement(groupId, data, ttl = DEFAULT_TTL_SECONDS) {
  try {
    await redisClient.set(settlementCacheKey(groupId), JSON.stringify(data), 'EX', ttl);
  } catch (err) {
    logger.error(`Cache write failed: ${err.message}`);
  }
}

async function invalidateSettlementCache(groupId) {
  try {
    await redisClient.del(settlementCacheKey(groupId));
  } catch (err) {
    logger.error(`Cache invalidation failed: ${err.message}`);
  }
}

module.exports = { getCachedSettlement, setCachedSettlement, invalidateSettlementCache };
