import { initializeApp, getApps, cert, App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

let adminApp: App;
const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

// Inicializar Firebase Admin apenas uma vez
if (getApps().length === 0) {
  // Verificar se temos credenciais do Firebase Admin
  // Em produção, use variáveis de ambiente ou service account
  const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  
  if (serviceAccount) {
    // Se tiver service account JSON como string
    try {
      const serviceAccountJson = JSON.parse(serviceAccount);
      adminApp = initializeApp({
        credential: cert(serviceAccountJson),
      });
    } catch (error) {
      console.error('Erro ao parsear FIREBASE_SERVICE_ACCOUNT_KEY:', error);
      // Fallback: usar Application Default Credentials (GCP)
      adminApp = initializeApp({ projectId });
    }
  } else {
    // Usar Application Default Credentials (funciona no Vercel/Cloud Run)
    adminApp = initializeApp({ projectId });
  }
} else {
  adminApp = getApps()[0];
}

export const adminAuth = getAuth(adminApp);
export const adminDb = getFirestore(adminApp);

