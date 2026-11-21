/**
 * Health Check API Endpoint
 * 
 * Used by Docker health checks and monitoring systems.
 */

import { NextResponse } from 'next/server';
import { checkDatabaseConnection } from '@/lib/db';
import { checkRedisConnection } from '@/lib/redis';
import { checkMinIOConnection } from '@/lib/storage/minio';

export async function GET() {
  const health = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    services: {
      database: 'unknown',
      redis: 'unknown',
      storage: 'unknown',
    },
  };

  try {
    // Check database
    health.services.database = await checkDatabaseConnection() ? 'healthy' : 'unhealthy';
  } catch {
    health.services.database = 'unhealthy';
  }

  try {
    // Check Redis
    health.services.redis = await checkRedisConnection() ? 'healthy' : 'unhealthy';
  } catch {
    health.services.redis = 'unhealthy';
  }

  try {
    // Check MinIO
    health.services.storage = await checkMinIOConnection() ? 'healthy' : 'unhealthy';
  } catch {
    health.services.storage = 'unhealthy';
  }

  // Determine overall status
  const allHealthy = Object.values(health.services).every(s => s === 'healthy');
  health.status = allHealthy ? 'ok' : 'degraded';

  const statusCode = allHealthy ? 200 : 503;

  return NextResponse.json(health, { status: statusCode });
}
