import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  query, 
  where, 
  orderBy, 
  limit,
  onSnapshot,
  updateDoc,
  deleteDoc,
  addDoc,
  serverTimestamp,
  type QueryConstraint,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { EventData } from "@/types/models/event";
import { EVENT_STATUS } from "@/constants/status";

const COLLECTION_NAME = "events";

export class EventsService {
  /**
   * Busca um evento por ID
   */
  static async getById(eventId: string): Promise<EventData | null> {
    try {
      const docRef = doc(db, COLLECTION_NAME, eventId);
      const docSnap = await getDoc(docRef);
      
      if (!docSnap.exists()) {
        return null;
      }
      
      return {
        id: docSnap.id,
        ...docSnap.data(),
      } as EventData;
    } catch (error) {
      console.error("Error getting event:", error);
      throw error;
    }
  }

  /**
   * Lista todos os eventos ativos
   */
  static async getActiveEvents(limitCount?: number): Promise<EventData[]> {
    try {
      const constraints: QueryConstraint[] = [
        where("active", "==", true),
        where("draft", "==", false),
        orderBy("date", "asc"),
      ];
      
      if (limitCount) {
        constraints.push(limit(limitCount));
      }
      
      const q = query(collection(db, COLLECTION_NAME), ...constraints);
      const querySnapshot = await getDocs(q);
      
      return querySnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as EventData[];
    } catch (error) {
      console.error("Error getting active events:", error);
      throw error;
    }
  }

  /**
   * Lista eventos de um organizador
   */
  static async getByOrganizer(organizerUid: string): Promise<EventData[]> {
    try {
      const q = query(
        collection(db, COLLECTION_NAME),
        where("organizerUid", "==", organizerUid),
        orderBy("date", "desc")
      );
      const querySnapshot = await getDocs(q);
      
      return querySnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as EventData[];
    } catch (error) {
      console.error("Error getting organizer events:", error);
      throw error;
    }
  }

  /**
   * Cria um novo evento
   */
  static async create(eventData: Omit<EventData, "id">): Promise<string> {
    try {
      const docRef = await addDoc(collection(db, COLLECTION_NAME), {
        ...eventData,
        createdAt: serverTimestamp(),
      });
      return docRef.id;
    } catch (error) {
      console.error("Error creating event:", error);
      throw error;
    }
  }

  /**
   * Atualiza um evento
   */
  static async update(eventId: string, updates: Partial<EventData>): Promise<void> {
    try {
      const docRef = doc(db, COLLECTION_NAME, eventId);
      await updateDoc(docRef, {
        ...updates,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      console.error("Error updating event:", error);
      throw error;
    }
  }

  /**
   * Deleta um evento
   */
  static async delete(eventId: string): Promise<void> {
    try {
      const docRef = doc(db, COLLECTION_NAME, eventId);
      await deleteDoc(docRef);
    } catch (error) {
      console.error("Error deleting event:", error);
      throw error;
    }
  }

  /**
   * Observa mudanças em eventos (real-time)
   */
  static subscribe(
    callback: (events: EventData[]) => void,
    constraints?: QueryConstraint[]
  ): () => void {
    const q = query(
      collection(db, COLLECTION_NAME),
      ...(constraints || [])
    );
    
    return onSnapshot(q, (snapshot) => {
      const events = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as EventData[];
      callback(events);
    });
  }

  /**
   * Filtra eventos por status
   */
  static filterByStatus(events: EventData[], status: typeof EVENT_STATUS[keyof typeof EVENT_STATUS]): EventData[] {
    switch (status) {
      case EVENT_STATUS.ACTIVE:
        return events.filter(e => e.active && !e.draft);
      case EVENT_STATUS.INACTIVE:
        return events.filter(e => !e.active && !e.draft);
      case EVENT_STATUS.DRAFT:
        return events.filter(e => e.draft);
      default:
        return events;
    }
  }
}

