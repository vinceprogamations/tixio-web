import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore, initializeFirestore, type Firestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { initializeApp, type FirebaseApp } from "firebase/app";

// Configure as variáveis em .env.local (veja .env.example)
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

// Validação das variáveis de ambiente (apenas em produção no Vercel)
// Verifica se está rodando no Vercel (não apenas NODE_ENV=production)
const isVercelProduction = process.env.VERCEL === "1" && process.env.NODE_ENV === "production";

if (isVercelProduction) {
  const requiredVars = [
    "NEXT_PUBLIC_FIREBASE_API_KEY",
    "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
    "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
  ];
  
  const missingVars = requiredVars.filter(
    (varName) => !process.env[varName]
  );
  
  if (missingVars.length > 0) {
    throw new Error(
      `Missing required Firebase environment variables: ${missingVars.join(", ")}. ` +
      "Please configure them in Vercel (Settings → Environment Variables). "
    );
  }
}

let app: FirebaseApp;

try {
  app = initializeApp(firebaseConfig);
} catch (error) {
  // App já inicializado
  const { getApps } = require("firebase/app");
  const apps = getApps();
  app = apps[0];
}

export const auth = getAuth(app);

// Campos opcionais vazios (undefined) são ignorados em vez de causar erro ao salvar
function createDb(): Firestore {
  try {
    return initializeFirestore(app, { ignoreUndefinedProperties: true });
  } catch {
    return getFirestore(app);
  }
}
export const db = createDb();
export const storage = getStorage(app);

// Desenvolvimento local com os emuladores do Firebase (npm run emulators)
if (process.env.NEXT_PUBLIC_USE_EMULATORS === "true" && !auth.emulatorConfig) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8085);
}

export default app;

