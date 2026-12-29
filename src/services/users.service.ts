import { doc, getDoc, updateDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { UserDoc, UserData } from "@/types/models/user";

const COLLECTION_NAME = "users";

export class UsersService {
  /**
   * Busca um usuário por UID
   */
  static async getByUid(uid: string): Promise<UserDoc | null> {
    try {
      const docRef = doc(db, COLLECTION_NAME, uid);
      const docSnap = await getDoc(docRef);
      
      if (!docSnap.exists()) {
        return null;
      }
      
      return {
        uid: docSnap.id,
        ...docSnap.data(),
      } as UserDoc;
    } catch (error) {
      console.error("Error getting user:", error);
      throw error;
    }
  }

  /**
   * Cria ou atualiza um usuário
   */
  static async createOrUpdate(uid: string, userData: Partial<UserData>): Promise<void> {
    try {
      const docRef = doc(db, COLLECTION_NAME, uid);
      await setDoc(
        docRef,
        {
          ...userData,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (error) {
      console.error("Error creating/updating user:", error);
      throw error;
    }
  }

  /**
   * Atualiza dados do usuário
   */
  static async update(uid: string, updates: Partial<UserData>): Promise<void> {
    try {
      const docRef = doc(db, COLLECTION_NAME, uid);
      await updateDoc(docRef, {
        ...updates,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      console.error("Error updating user:", error);
      throw error;
    }
  }
}

