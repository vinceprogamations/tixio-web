import { Metadata } from 'next';
import { db } from '@/lib/firebase';
import { doc, getDoc } from 'firebase/firestore';

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  try {
    const eventRef = doc(db, 'events', params.id);
    const eventSnap = await getDoc(eventRef);
    
    if (!eventSnap.exists()) {
      return {
        title: 'Evento não encontrado - Tixio',
      };
    }
    
    const event = eventSnap.data();
    const eventName = event.eventName || 'Evento';
    const description = event.description || `${eventName} em ${event.location}`;
    const imageUrl = event.imageUrl || '/favicon.ico';
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://tixio.vercel.app';
    const url = `${baseUrl}/evento/${params.id}`;
    const price = event.price ? `R$ ${event.price.toFixed(2)}` : '';
    const date = event.date || '';
    const location = event.location || '';
    
    return {
      title: `${eventName} - Tixio`,
      description: description.length > 160 ? description.substring(0, 157) + '...' : description,
      keywords: `${eventName}, eventos, ingressos, ${event.category || ''}, ${location}`,
      openGraph: {
        title: eventName,
        description: description.length > 200 ? description.substring(0, 197) + '...' : description,
        images: [
          {
            url: imageUrl,
            width: 1200,
            height: 630,
            alt: eventName,
          }
        ],
        type: 'website',
        url,
        siteName: 'Tixio',
        locale: 'pt_BR',
      },
      twitter: {
        card: 'summary_large_image',
        title: eventName,
        description: description.length > 200 ? description.substring(0, 197) + '...' : description,
        images: [imageUrl],
      },
      alternates: {
        canonical: url,
      },
    };
  } catch (error) {
    return {
      title: 'Evento - Tixio',
    };
  }
}

