import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password-hasher.js';

describe('password-hasher', () => {
  it('confere a senha certa e recusa a errada', async () => {
    const hash = await hashPassword('abc123');

    await expect(verifyPassword('abc123', hash)).resolves.toBe(true);
    await expect(verifyPassword('abc124', hash)).resolves.toBe(false);
  });

  it('não grava a senha e gera um hash diferente a cada vez (salt)', async () => {
    const first = await hashPassword('abc123');
    const second = await hashPassword('abc123');

    expect(first).not.toContain('abc123');
    expect(first).toMatch(/^scrypt\$/);
    expect(first).not.toBe(second);
  });

  it('recusa hashes em formato desconhecido', async () => {
    await expect(verifyPassword('abc123', 'abc123')).resolves.toBe(false);
    await expect(verifyPassword('abc123', 'bcrypt$a$b')).resolves.toBe(false);
    await expect(
      verifyPassword('abc123', 'scrypt$c2FsdA==$YQ=='),
    ).resolves.toBe(false);
  });
});
