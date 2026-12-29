import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  type QueryConstraint,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { TicketData } from "@/types/models/ticket";

const COLLECTION_NAME = "tickets";

export class TicketsService {
  /**
   * Busca um ticket por ID
   */
  static async getById(ticketId: string): Promise<TicketData | null> {
    try {
      const docRef = doc(db, COLLECTION_NAME, ticketId);
      const docSnap = await getDoc(docRef);
      
      if (!docSnap.exists()) {
        return null;
      }
      
      return {
        id: docSnap.id,
        ...docSnap.data(),
      } as TicketData;
    } catch (error) {
      console.error("Error getting ticket:", error);
      throw error;
    }
  }

  /**
   * Lista tickets de um usuário
   */
  static async getByUser(userUid: string): Promise<TicketData[]> {
    try {
      const q = query(
        collection(db, COLLECTION_NAME),
        where("userUid", "==", userUid),
        orderBy("createdAt", "desc")
      );
      const querySnapshot = await getDocs(q);
      
      return querySnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as TicketData[];
    } catch (error) {
      console.error("Error getting user tickets:", error);
      throw error;
    }
  }

  /**
   * Lista tickets de um evento
   */
  static async getByEvent(eventId: string): Promise<TicketData[]> {
    try {
      const q = query(
        collection(db, COLLECTION_NAME),
        where("eventId", "==", eventId),
        orderBy("createdAt", "desc")
      );
      const querySnapshot = await getDocs(q);
      
      return querySnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as TicketData[];
    } catch (error) {
      console.error("Error getting event tickets:", error);
      throw error;
    }
  }

  /**
   * Lista tickets de um organizador
   */
  static async getByOrganizer(organizerUid: string): Promise<TicketData[]> {
    try {
      const q = query(
        collection(db, COLLECTION_NAME),
        where("organizerUid", "==", organizerUid),
        orderBy("createdAt", "desc")
      );
      const querySnapshot = await getDocs(q);
      
      return querySnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as TicketData[];
    } catch (error) {
      console.error("Error getting organizer tickets:", error);
      throw error;
    }
  }

  /**
   * Observa mudanças em tickets (real-time)
   */
  static subscribe(
    callback: (tickets: TicketData[]) => void,
    constraints?: QueryConstraint[]
  ): () => void {
    const q = query(
      collection(db, COLLECTION_NAME),
      ...(constraints || [orderBy("createdAt", "desc")])
    );
    
    return onSnapshot(q, (snapshot) => {
      const tickets = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as TicketData[];
      callback(tickets);
    });
  }

  /**
   * Calcula estatísticas de vendas
   */
  static calculateSalesStats(tickets: TicketData[]): {
    totalSold: number;
    totalRevenue: number;
    byEvent: Record<string, { sold: number; revenue: number }>;
  } {
    const stats = {
      totalSold: 0,
      totalRevenue: 0,
      byEvent: {} as Record<string, { sold: number; revenue: number }>,
    };

    tickets.forEach((ticket) => {
      if (ticket.status === "confirmed") {
        stats.totalSold += ticket.quantity;
        // Assumindo que o revenue vem de outra fonte (evento)
        // Por enquanto apenas contamos
      }
    });

    return stats;
  }
}

