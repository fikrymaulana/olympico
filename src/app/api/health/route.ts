/**
 * Health Check API Endpoint
 * 
 * Used by Docker health checks and monitoring systems.
 */

import { NextResponse } from 'next/server';
import { checkDatabaseConnection } from '@/lib/db';
import { checkMinIOConnection } from '@/lib/storage/minio';

// Health must be checked per request; never prerender or cache it at build time.
export const dynamic = 'force-dynamic';

export async function GET() {
  const health = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    services: {
      database: 'unknown',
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
