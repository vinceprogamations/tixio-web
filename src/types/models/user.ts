export interface UserData {
  uid?: string;
  email?: string;
  displayName?: string;
  type?: UserType;
  name?: string;
  photoURL?: string;
  city?: string;
  interests?: string[];
  status?: "member" | "guest";
}

export type UserType = "person" | "company";

export interface UserDoc {
  uid: string;
  email: string;
  type: UserType;
  name?: string;
  photoURL?: string;
  city?: string;
  interests?: string[];
  status?: "member" | "guest";
}

