import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { logger } from '@/utils/logger';
import { isOrganizerRequest } from '@/lib/require-organizer';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const eventId = searchParams.get('eventId');
    const organizerUid = searchParams.get('organizerUid');
    const page = parseInt(searchParams.get('page') || '1');
    const pageSize = parseInt(searchParams.get('limit') || '50');
    const searchTerm = searchParams.get('search') || '';
    const sortBy = searchParams.get('sortBy') || 'createdAt';
    const sortOrder = searchParams.get('sortOrder') || 'desc';

    if (!eventId || !organizerUid) {
      return NextResponse.json(
        { error: 'eventId e organizerUid são obrigatórios' },
        { status: 400 }
      );
    }

    if (!(await isOrganizerRequest(request, organizerUid))) {

      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

    }


    // Verificar se o organizador é dono do evento
    const eventRef = doc(db, 'events', eventId);
    const eventSnap = await getDoc(eventRef);
    
    if (!eventSnap.exists()) {
      return NextResponse.json(
        { error: 'Evento não encontrado' },
        { status: 404 }
      );
    }

    const eventData = eventSnap.data();
    if (eventData.organizerUid !== organizerUid) {
      return NextResponse.json(
        { error: 'Acesso negado' },
        { status: 403 }
      );
    }

    // Buscar TODOS os tickets (para ordenação e busca client-side)
    // NOTA: Para grandes volumes (>1000 tickets), considere usar Algolia ou similar
    const allTicketsQuery = query(
      collection(db, 'tickets'),
      where('eventId', '==', eventId),
      where('organizerUid', '==', organizerUid)
    );
    const allTicketsSnap = await getDocs(allTicketsQuery);
    
    let participants = allTicketsSnap.docs.map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        buyerName: data.buyerName || 'Não informado',
        buyerEmail: data.buyerEmail || '',
        code: data.code || '',
        quantity: data.quantity || 1,
        createdAt: (() => {
          if (data.createdAt?.toDate) return data.createdAt.toDate().toISOString();
          if (data.createdAt?.seconds) return new Date(data.createdAt.seconds * 1000).toISOString();
          return new Date().toISOString();
        })(),
        checkedIn: data.checkedIn || false,
        checkedInAt: (() => {
          if (data.checkedInAt?.toDate) return data.checkedInAt.toDate().toISOString();
          if (data.checkedInAt?.seconds) return new Date(data.checkedInAt.seconds * 1000).toISOString();
          return null;
        })(),
        status: data.status || 'pendente',
        price: data.price || 0,
      };
    });

    // Filtrar por termo de busca primeiro (client-side)
    if (searchTerm && searchTerm.trim()) {
      const term = searchTerm.toLowerCase().trim();
      participants = participants.filter(p => 
        (p.buyerName || '').toLowerCase().includes(term) ||
        (p.buyerEmail || '').toLowerCase().includes(term) ||
        (p.code || '').toLowerCase().includes(term)
      );
    }

    // Ordenação client-side (para todos os campos, já que buscamos todos)
    if (sortBy === 'name') {
      participants.sort((a, b) => {
        const nameA = (a.buyerName || '').toLowerCase();
        const nameB = (b.buyerName || '').toLowerCase();
        if (sortOrder === 'asc') {
          return nameA.localeCompare(nameB);
        } else {
          return nameB.localeCompare(nameA);
        }
      });
    } else if (sortBy === 'status') {
      participants.sort((a, b) => {
        const statusA = (a.checkedIn ? 'validado' : 'pendente');
        const statusB = (b.checkedIn ? 'validado' : 'pendente');
        if (sortOrder === 'asc') {
          return statusA.localeCompare(statusB);
        } else {
          return statusB.localeCompare(statusA);
        }
      });
    } else if (sortBy === 'date') {
      // Já está ordenado por createdAt do Firestore, mas vamos garantir
      participants.sort((a, b) => {
        const dateA = new Date(a.createdAt).getTime();
        const dateB = new Date(b.createdAt).getTime();
        if (sortOrder === 'asc') {
          return dateA - dateB;
        } else {
          return dateB - dateA;
        }
      });
    }

    // Aplicar paginação client-side
    const total = participants.length;
    const startIndex = (page - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const filteredParticipants = participants.slice(startIndex, endIndex);

    logger.info('Participantes buscados com sucesso', 'API', {
      eventId,
      total,
      returned: filteredParticipants.length,
      page,
      pageSize,
    });
    
    return NextResponse.json({
      success: true,
      participants: filteredParticipants,
      pagination: {
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
        hasNextPage: page * pageSize < total,
        hasPrevPage: page > 1,
        nextPageLastDocId: null, // Não usar cursor com paginação client-side
      },
    });

  } catch (error: any) {
    logger.error('Erro ao buscar participantes', error, 'API');
    return NextResponse.json(
      { error: 'Erro ao buscar participantes', details: error.message },
      { status: 500 }
    );
  }
}

