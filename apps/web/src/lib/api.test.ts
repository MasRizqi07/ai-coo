import { describe, it, expect } from 'vitest';
import { ApiError } from './api';

describe('ApiError envelope extraction', () => {
  it('extracts message from NestJS standard error envelope', () => {
    const err = new ApiError(400, {
      error: {
        code: 'BAD_REQUEST',
        message: 'Stok Kopi Susu tidak mencukupi',
      },
    });
    expect(err.message).toBe('Stok Kopi Susu tidak mencukupi');
    expect(err.status).toBe(400);
  });

  it('falls back cleanly on unexpected payloads', () => {
    const err = new ApiError(502, null);
    expect(err.message).toBe('Terjadi kesalahan saat menghubungi server API.');
  });
});
