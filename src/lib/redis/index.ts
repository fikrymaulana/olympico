/**
 * Redis Client
 * 
 * Connection to Redis for background jobs, caching, and real-time features.
 */

import Redis from 'ioredis';

// Get Redis URL from environment
const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

// Create Redis client
export const redis = new Redis(redisUrl, {
  maxRetriesPerRequest: 3,
  retryDelayOnFailover: 100,
  enableReadyCheck: true,
  lazyConnect: true,
});

// Handle connection events
redis.on('connect', () => {
  console.log('Redis: Connecting...');
});

redis.on('ready', () => {
  console.log('Redis: Ready');
});

redis.on('error', (error) => {
  console.error('Redis error:', error);
});

redis.on('close', () => {
  console.log('Redis: Connection closed');
});

// Cache utilities
export const cache = {
  // Get cached value
  async get<T>(key: string): Promise<T | null> {
    const value = await redis.get(key);
    if (!value) return null;
    try {
      return JSON.parse(value) as T;
    } catch {
      return value as unknown as T;
    }
  },
  
  // Set cached value with expiry (seconds)
  async set(key: string, value: unknown, expirySeconds?: number): Promise<void> {
    const stringValue = typeof value === 'string' ? value : JSON.stringify(value);
    if (expirySeconds) {
      await redis.setex(key, expirySeconds, stringValue);
    } else {
      await redis.set(key, stringValue);
    }
  },
  
  // Delete cached value
  async del(key: string): Promise<void> {
    await redis.del(key);
  },
  
  // Delete cached values by pattern
  async delPattern(pattern: string): Promise<void> {
    const keys = await redis.keys(pattern);
    if (keys.length > 0) {
      await redis.del(...keys);
    }
  },
  
  // Check if key exists
  async exists(key: string): Promise<boolean> {
    const result = await redis.exists(key);
    return result === 1;
  },
  
  // Increment counter
  async incr(key: string): Promise<number> {
    return redis.incr(key);
  },
  
  // Set expiry on key
  async expire(key: string, seconds: number): Promise<void> {
    await redis.expire(key, seconds);
  },
  
  // Get remaining TTL
  async ttl(key: string): Promise<number> {
    return redis.ttl(key);
  },
};

// Job queue utilities for background tasks
export const queue = {
  // Add job to queue
  async add(queueName: string, jobData: unknown): Promise<void> {
    await redis.lpush(`queue:${queueName}`, JSON.stringify(jobData));
  },
  
  // Get next job from queue (blocking)
  async pop(queueName: string, timeout: number = 0): Promise<unknown | null> {
    const result = await redis.brpop(`queue:${queueName}`, timeout);
    if (!result) return null;
    try {
      return JSON.parse(result[1]);
    } catch {
      return result[1];
    }
  },
  
  // Get queue length
  async length(queueName: string): Promise<number> {
    return redis.llen(`queue:${queueName}`);
  },
};

// Health check
export async function checkRedisConnection(): Promise<boolean> {
  try {
    const result = await redis.ping();
    return result === 'PONG';
  } catch (error) {
    console.error('Redis connection error:', error);
    return false;
  }
}

// Graceful shutdown
export async function closeRedisConnection(): Promise<void> {
  await redis.quit();
}
