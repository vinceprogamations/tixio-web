import { NextResponse } from "next/server";
import { db } from "@/lib/firebase";
import { getAuth } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

interface UserData {
  type?: string;
}

export async function GET() {
  try {
    const current = getAuth().currentUser;
    if (!current) {
      return NextResponse.json({ type: null }, { status: 200 });
    }
    const snap = await getDoc(doc(db, "users", current.uid));
    const type = snap.exists() ? (snap.data() as UserData).type : null;
    return NextResponse.json({ type }, { status: 200 });
  } catch {
    return NextResponse.json({ type: null }, { status: 200 });
  }
}


