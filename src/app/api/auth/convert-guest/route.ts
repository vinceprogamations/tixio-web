import { NextRequest, NextResponse } from 'next/server';
import { adminAuth } from '@/lib/firebase-admin';
import { doc, updateDoc, query, where, getDocs, collection, writeBatch } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { logger } from '@/utils/logger';
import { withRateLimit } from '@/utils/rateLimiter';
import { createErrorResponse } from '@/utils/apiErrorHandler';

async function handleConvertGuest(request: NextRequest) {
  try {
    const { email, password } = await request.json();

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email e senha são obrigatórios' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'A senha deve ter pelo menos 6 caracteres' },
        { status: 400 }
      );
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Buscar usuário guest no Firestore
    const usersQuery = query(
      collection(db, 'users'),
      where('email', '==', normalizedEmail)
    );
    const usersSnapshot = await getDocs(usersQuery);

    if (usersSnapshot.empty) {
      return NextResponse.json(
        { error: 'Usuário não encontrado. Faça uma compra primeiro.' },
        { status: 404 }
      );
    }

    const userDoc = usersSnapshot.docs[0];
    const userData = userDoc.data();
    const userDocId = userDoc.id;

    // Verificar se já é member
    if (userData.status === 'member' && userData.uid) {
      return NextResponse.json(
        { error: 'Este email já possui uma conta ativa' },
        { status: 400 }
      );
    }

    // Criar usuário no Firebase Auth
    let firebaseUid: string;
    try {
      const userRecord = await adminAuth.createUser({
        email: normalizedEmail,
        password: password,
        displayName: userData.name || '',
      });
      firebaseUid = userRecord.uid;
    } catch (error) {
      // Se o usuário já existe no Auth (caso raro), tentar obter
      if (error && typeof error === 'object' && 'code' in error && error.code === 'auth/email-already-exists') {
        // Buscar usuário existente
        const existingUser = await adminAuth.getUserByEmail(normalizedEmail);
        firebaseUid = existingUser.uid;
      } else {
        throw error;
      }
    }

    // Atualizar documento no Firestore: guest -> member
    await updateDoc(doc(db, 'users', userDocId), {
      status: 'member',
      uid: firebaseUid,
      updatedAt: new Date(),
    });

    // Atualizar todos os tickets do guest para usar o novo uid do Firebase Auth
    const ticketsQuery = query(
      collection(db, 'tickets'),
      where('userUid', '==', userDocId)
    );
    const ticketsSnapshot = await getDocs(ticketsQuery);
    
    const updatePromises = ticketsSnapshot.docs.map((ticketDoc) =>
      updateDoc(doc(db, 'tickets', ticketDoc.id), {
        userUid: firebaseUid,
      })
    );
    
    await Promise.all(updatePromises);

    logger.info('Guest converted to member', 'convert-guest', { 
      email: normalizedEmail, 
      userDocId,
      firebaseUid,
      ticketsUpdated: ticketsSnapshot.docs.length
    });

    return NextResponse.json({
      success: true,
      message: 'Conta criada com sucesso!',
      uid: firebaseUid,
    });

  } catch (error) {
    logger.error('Error converting guest to member', error, {});
    return createErrorResponse(error, 500, 'GUEST_CONVERSION_ERROR');
  }
}

// Aplicar rate limiting: 5 requisições por minuto por IP (criação de conta é crítica)
export const POST = withRateLimit(async (req: Request) => {
  const nextReq = req as unknown as NextRequest;
  return handleConvertGuest(nextReq);
}, {
  maxRequests: 5,
  windowMs: 60 * 1000, // 1 minuto
});

