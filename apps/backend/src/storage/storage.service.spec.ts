import { ConfigService } from '@nestjs/config';
import { S3Client } from '@aws-sdk/client-s3';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StorageService } from './storage.service.js';

const ENV: Record<string, string> = {
  STORAGE_BUCKET: 'iconix-product-images',
  STORAGE_PUBLIC_URL: 'http://localhost:9000/iconix-product-images',
  STORAGE_ENDPOINT: 'http://localhost:9000',
  STORAGE_REGION: 'us-east-1',
  STORAGE_FORCE_PATH_STYLE: 'true',
  STORAGE_ACCESS_KEY_ID: 'iconix',
  STORAGE_SECRET_ACCESS_KEY: 'iconix123',
};

function buildConfigService(): ConfigService {
  return {
    getOrThrow: (key: string) => ENV[key],
    get: (key: string, defaultValue?: string) => ENV[key] ?? defaultValue,
  } as unknown as ConfigService;
}

describe('StorageService', () => {
  let sendSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    sendSpy = vi
      .spyOn(S3Client.prototype, 'send')
      .mockResolvedValue({} as never);
  });

  it('envia o arquivo pro bucket configurado e retorna a url pública', async () => {
    const service = new StorageService(buildConfigService());

    const result = await service.uploadFile({
      key: 'products/some-key.jpg',
      buffer: Buffer.from('fake-image'),
      contentType: 'image/jpeg',
    });

    expect(sendSpy).toHaveBeenCalledOnce();
    expect(result).toEqual({
      key: 'products/some-key.jpg',
      url: 'http://localhost:9000/iconix-product-images/products/some-key.jpg',
    });
  });
});
