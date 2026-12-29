/**
 * SERVER-SIDE Device Detection
 * Este arquivo contém apenas funções que rodam no servidor.
 * Para client-side, use device-detection-client.ts
 */
import 'server-only'; // Protege este arquivo de ser importado em Client Components
import { headers } from 'next/headers';
import { getDeviceFromHeaders } from './device';

/**
 * Detecta o tipo de dispositivo no servidor usando headers
 * Use esta função apenas em Server Components
 * 
 * @deprecated Use getDeviceFromHeaders from './device' instead
 * Mantido para compatibilidade
 */
export async function getDeviceType() {
  const headersList = await headers();
  return getDeviceFromHeaders(headersList);
}
