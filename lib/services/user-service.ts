import {
  getDocs,
  getCountFromServer,
  updateDoc,
  query,
  orderBy,
  limit,
  startAfter,
  serverTimestamp,
  QueryConstraint,
  DocumentSnapshot,
} from "firebase/firestore";
import { usersCol, userDoc } from "@/lib/firebase/firestore";
import { evaluateActiveStreak } from "@/lib/calculations/streak";
import { UserProfile, UserRole } from "@/types";

export interface PaginatedUsersResult {
  users: UserProfile[];
  lastDoc: DocumentSnapshot | null;
  hasMore: boolean;
}

/**
 * Returns total registered user count via single aggregation read.
 */
export async function getTotalUserCount(): Promise<number> {
  try {
    const snap = await getCountFromServer(usersCol());
    return snap.data().count;
  } catch (error) {
    console.error("Error counting users:", error);
    return 0;
  }
}

/**
 * Fetches users for administration read-only without background write mutations.
 * Effective streaks are computed in memory on read.
 */
export async function getUsers(maxCount: number = 50): Promise<UserProfile[]> {
  const res = await getUsersPaginated(maxCount, null);
  return res.users;
}

/**
 * Fetches paginated users for administration with cursor support.
 */
export async function getUsersPaginated(
  pageSize: number = 50,
  lastDocSnap: DocumentSnapshot | null = null
): Promise<PaginatedUsersResult> {
  try {
    const constraints: QueryConstraint[] = [
      orderBy("createdAt", "desc"),
    ];
    if (lastDocSnap) {
      constraints.push(startAfter(lastDocSnap));
    }
    constraints.push(limit(pageSize + 1));

    const snapshot = await getDocs(query(usersCol(), ...constraints));
    const hasMore = snapshot.docs.length > pageSize;
    const docs = hasMore ? snapshot.docs.slice(0, pageSize) : snapshot.docs;
    const lastDoc = docs.length > 0 ? docs[docs.length - 1] : null;

    const users: UserProfile[] = docs.map((docSnap) => {
      const data = docSnap.data() as UserProfile & { streak?: number };
      const streakEval = evaluateActiveStreak({
        currentStreak: data.currentStreak ?? data.streak ?? 0,
        lastPracticeDate: data.lastPracticeDate,
      });

      return {
        ...data,
        uid: docSnap.id,
        currentStreak: streakEval.effectiveStreak,
      } as UserProfile;
    });

    return { users, lastDoc, hasMore };
  } catch (error) {
    console.error("Error fetching users:", error);
    return { users: [], lastDoc: null, hasMore: false };
  }
}

/**
 * Admin: Updates user role (user <-> admin)
 */
export async function updateUserRole(uid: string, role: UserRole): Promise<void> {
  await updateDoc(userDoc(uid), {
    role,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Admin: Toggles active status of a user
 */
export async function toggleUserActive(uid: string, isActive: boolean): Promise<void> {
  await updateDoc(userDoc(uid), {
    isActive,
    updatedAt: serverTimestamp(),
  });
}
