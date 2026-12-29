import type { NextRequest } from 'next/server';
import { adminAuth } from '@/lib/firebase-admin';
import { isOrganizerRequest } from '@/lib/require-organizer';

jest.mock('@/lib/firebase-admin', () => ({ adminAuth: { verifyIdToken: jest.fn() } }));

const verifyIdToken = adminAuth.verifyIdToken as jest.Mock;
const request = (authorization?: string) =>
  ({ headers: { get: () => authorization ?? null } }) as unknown as NextRequest;

describe('acesso aos relatórios', () => {
  beforeEach(() => verifyIdToken.mockReset());

  it('recusa requisição sem token', async () => {
    expect(await isOrganizerRequest(request(), 'org-1')).toBe(false);
    expect(verifyIdToken).not.toHaveBeenCalled();
  });

  it('recusa token inválido', async () => {
    verifyIdToken.mockRejectedValue(new Error('invalid'));
    expect(await isOrganizerRequest(request('Bearer x'), 'org-1')).toBe(false);
  });

  it('recusa o token de outro usuário', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'org-2' });
    expect(await isOrganizerRequest(request('Bearer x'), 'org-1')).toBe(false);
  });

  it('aceita o token do próprio organizador', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'org-1' });
    expect(await isOrganizerRequest(request('Bearer x'), 'org-1')).toBe(true);
  });
});
