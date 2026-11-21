/**
 * MinIO Object Storage Client
 * 
 * Handles file storage for question assets, user uploads, and other files.
 * Implements secure presigned URLs for private file access.
 */

import { Client, CopyConditions, type BucketStream } from 'minio';

// Item type yielded by listObjects (not exported by name from 'minio').
export type ListedObject = ReturnType<Client['listObjects']> extends BucketStream<infer T> ? T : never;

// MinIO configuration
const minioClient = new Client({
  endPoint: process.env.MINIO_ENDPOINT || 'localhost',
  port: parseInt(process.env.MINIO_PORT || '9000'),
  useSSL: process.env.MINIO_USE_SSL === 'true',
  accessKey: process.env.MINIO_ACCESS_KEY || '',
  secretKey: process.env.MINIO_SECRET_KEY || '',
});

// Bucket names
export const BUCKETS = {
  QUESTION_ASSETS: 'question-assets',
  USER_UPLOADS: 'user-uploads',
  TEMPORARY: 'temporary',
} as const;

// Initialize buckets
export async function initializeBuckets(): Promise<void> {
  for (const bucketName of Object.values(BUCKETS)) {
    try {
      const exists = await minioClient.bucketExists(bucketName);
      if (!exists) {
        await minioClient.makeBucket(bucketName, 'us-east-1');
        console.log(`Created bucket: ${bucketName}`);
        
        // Set bucket policy for private access (default is private)
        // For question-assets, we need presigned URLs
        if (bucketName === BUCKETS.QUESTION_ASSETS) {
          // Buckets are private by default - no public access
          console.log(`Bucket ${bucketName} is private - use presigned URLs`);
        }
      }
    } catch (error) {
      console.error(`Error initializing bucket ${bucketName}:`, error);
      throw error;
    }
  }
}

// Upload file
export async function uploadFile(
  bucket: string,
  objectName: string,
  file: Buffer | File,
  metaData?: Record<string, string>
): Promise<string> {
  let buffer: Buffer;
  let size: number;
  let contentType = metaData?.['Content-Type'] || 'application/octet-stream';
  
  if (file instanceof File) {
    buffer = Buffer.from(await file.arrayBuffer());
    size = file.size;
    contentType = file.type || contentType;
  } else {
    buffer = file;
    size = file.length;
  }
  
  await minioClient.putObject(bucket, objectName, buffer, size, {
    'Content-Type': contentType,
    ...metaData,
  });
  
  return objectName;
}

// Delete file
export async function deleteFile(bucket: string, objectName: string): Promise<void> {
  await minioClient.removeObject(bucket, objectName);
}

// Check if file exists
export async function fileExists(bucket: string, objectName: string): Promise<boolean> {
  try {
    await minioClient.statObject(bucket, objectName);
    return true;
  } catch {
    return false;
  }
}

// Get file metadata
export async function getFileMetadata(bucket: string, objectName: string) {
  try {
    return await minioClient.statObject(bucket, objectName);
  } catch {
    return null;
  }
}

// Generate presigned URL for download (private access)
export async function getPresignedUrl(
  bucket: string,
  objectName: string,
  expirySeconds: number = 3600 // 1 hour default
): Promise<string> {
  return minioClient.presignedGetObject(bucket, objectName, expirySeconds);
}

// Generate presigned URL for upload
export async function getPresignedUploadUrl(
  bucket: string,
  objectName: string,
  expirySeconds: number = 3600
): Promise<string> {
  return minioClient.presignedPutObject(bucket, objectName, expirySeconds);
}

// List files in a bucket with prefix
export async function listFiles(
  bucket: string,
  prefix?: string,
  recursive: boolean = false
): Promise<ListedObject[]> {
  return new Promise((resolve, reject) => {
    const items: ListedObject[] = [];
    const stream = minioClient.listObjects(bucket, prefix, recursive);
    
    stream.on('data', (item) => items.push(item));
    stream.on('error', reject);
    stream.on('end', () => resolve(items));
  });
}

// Copy file between buckets
export async function copyFile(
  sourceBucket: string,
  sourceObject: string,
  destBucket: string,
  destObject: string
): Promise<void> {
  const conds = new CopyConditions();
  await minioClient.copyObject(
    destBucket,
    destObject,
    `${sourceBucket}/${sourceObject}`,
    conds
  );
}

// Health check
export async function checkMinIOConnection(): Promise<boolean> {
  try {
    await minioClient.listBuckets();
    return true;
  } catch (error) {
    console.error('MinIO connection error:', error);
    return false;
  }
}

// Export client for advanced usage
export { minioClient };
