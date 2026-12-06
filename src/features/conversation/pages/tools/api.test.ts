import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  post: vi.fn(),
  get: vi.fn(),
}));

vi.mock('@/lib/conversation-api', () => ({
  conversationApi: {
    post: mocks.post,
    get: mocks.get,
  },
}));

import { importOpenApiTools, importPostgresTool, listToolOptions, seedNativeTools } from './api';

describe('tools import api', () => {
  beforeEach(() => {
    mocks.post.mockReset();
    mocks.get.mockReset();
  });

  it('posts a Postgres query import and returns the result', async () => {
    const result = { action: 'create', dryRun: true, tool: { code: 'patients.byId' } };
    mocks.post.mockResolvedValue({ data: result });

    const payload = {
      code: 'patients.byId',
      name: 'Patient by id',
      connectionRef: 'env:PG',
      statement: 'SELECT 1',
      dryRun: true,
    };
    await expect(importPostgresTool(payload)).resolves.toEqual(result);
    expect(mocks.post).toHaveBeenCalledWith('/tools/import/postgres', payload);
  });

  it('posts an OpenAPI import with filters and dry-run', async () => {
    const result = { sourceRef: 'spec', dryRun: true, summary: {}, entries: [] };
    mocks.post.mockResolvedValue({ data: result });

    const payload = {
      specUrl: 'https://example.test/openapi.json',
      tags: ['patients'],
      operationIds: ['getPatient'],
      dryRun: true,
    };
    await expect(importOpenApiTools(payload)).resolves.toEqual(result);
    expect(mocks.post).toHaveBeenCalledWith('/tools/import/openapi', payload);
  });

  it('seeds native tools through the tools endpoint', async () => {
    mocks.post.mockResolvedValue({ data: { created: 4, updated: 0, skipped: 0 } });
    await expect(seedNativeTools()).resolves.toEqual({
      created: 4,
      updated: 0,
      skipped: 0,
    });
    expect(mocks.post).toHaveBeenCalledWith('/tools/seed/native');
  });

  it('lists active tool options from either response envelope', async () => {
    mocks.get.mockResolvedValueOnce({ data: { data: [{ code: 'a' }] } });
    await expect(listToolOptions()).resolves.toEqual([{ code: 'a' }]);

    mocks.get.mockResolvedValueOnce({ data: [{ code: 'b' }] });
    await expect(listToolOptions()).resolves.toEqual([{ code: 'b' }]);
    expect(mocks.get).toHaveBeenCalledWith('/tools', {
      params: { includeInactive: false },
    });
  });
});
