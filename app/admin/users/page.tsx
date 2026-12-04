"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { DocumentSnapshot } from "firebase/firestore";
import { UserProfile, UserRole, getErrorMessage } from "@/types";
import {
  getUsersPaginated,
  getTotalUserCount,
  updateUserRole,
  toggleUserActive,
} from "@/lib/services/user-service";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Flame, AlertCircle } from "lucide-react";

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [totalUserCount, setTotalUserCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    targetUser: UserProfile;
    type: "role" | "active";
  } | null>(null);

  const lastDocRef = useRef<DocumentSnapshot | null>(null);

  const fetchUsersList = useCallback(async (isReset: boolean = true) => {
    if (isReset) {
      setLoading(true);
      lastDocRef.current = null;
    } else {
      setLoadingMore(true);
    }
    setErrorMsg(null);
    try {
      const [res, totalCount] = await Promise.all([
        getUsersPaginated(50, isReset ? null : lastDocRef.current),
        isReset ? getTotalUserCount() : Promise.resolve(null),
      ]);

      if (isReset) {
        setUsers(res.users);
      } else {
        setUsers((prev) => [...prev, ...res.users]);
      }
      lastDocRef.current = res.lastDoc;
      setHasMore(res.hasMore);
      if (totalCount !== null) {
        setTotalUserCount(totalCount);
      }
    } catch (err) {
      console.error("Error loading users:", err);
      setErrorMsg(getErrorMessage(err, "Failed to load candidate records."));
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchUsersList(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchUsersList]);

  const executeConfirmedAction = async () => {
    if (!confirmAction) return;
    const { targetUser, type } = confirmAction;
    setConfirmAction(null);
    setErrorMsg(null);

    if (targetUser.uid === currentUser?.uid) {
      setErrorMsg("For safety, you cannot demote or disable your own active administrator account.");
      return;
    }

    if (type === "role") {
      const newRole: UserRole = targetUser.role === "admin" ? "user" : "admin";
      try {
        await updateUserRole(targetUser.uid, newRole);
        setUsers((prev) =>
          prev.map((u) => (u.uid === targetUser.uid ? { ...u, role: newRole } : u))
        );
      } catch (err) {
        setErrorMsg(getErrorMessage(err, "Failed to update role."));
      }
    } else {
      const newStatus = !targetUser.isActive;
      try {
        await toggleUserActive(targetUser.uid, newStatus);
        setUsers((prev) =>
          prev.map((u) => (u.uid === targetUser.uid ? { ...u, isActive: newStatus } : u))
        );
      } catch (err) {
        setErrorMsg(getErrorMessage(err, "Failed to toggle status."));
      }
    }
  };

  const filteredUsers = users.filter((u) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (u.name && u.name.toLowerCase().includes(q)) ||
      (u.email && u.email.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            User Management (ব্যবহারকারী ব্যবস্থাপনা)
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            View registered candidates, student progress, and assign administrator privileges.
          </p>
        </div>

        <div className="text-xs text-slate-500 font-medium">
          Total Candidates:{" "}
          <strong className="text-slate-900 dark:text-slate-100">
            {totalUserCount > 0 ? totalUserCount.toLocaleString() : users.length}
          </strong>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            type="text"
            aria-label="Search loaded users"
            placeholder="Search loaded candidates by name or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 text-xs"
          />
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-500">
          Loading candidate records...
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800 p-12 text-center text-xs text-slate-500">
          No users match the search query.
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredUsers.map((u) => {
                const isAdmin = u.role === "admin";
                const isSelf = u.uid === currentUser?.uid;

                return (
                  <div
                    key={u.uid}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-sm text-slate-600 dark:text-slate-300 shrink-0">
                        {(u.name || u.email || "U").slice(0, 1).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                            {u.name || "Anonymous Candidate"}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                              isAdmin
                                ? "bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300"
                                : "bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"
                            }`}
                          >
                            {isAdmin ? "Admin" : "Student"}
                          </span>
                          {!u.isActive && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300">
                              Disabled
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500">{u.email}</div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 pl-13 sm:pl-0">
                      <div className="text-right text-xs">
                        <div className="text-slate-700 dark:text-slate-300 font-semibold">
                          {u.totalQuestionsAnswered || 0} Questions
                        </div>
                        <div className="text-[11px] text-amber-600 dark:text-amber-400 flex items-center justify-end gap-1">
                          <Flame className="h-3 w-3 fill-current" />
                          <span>
                            {u.currentStreak || 0} day streak
                            {u.lastPracticeDate ? ` • Last: ${u.lastPracticeDate}` : ""}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isSelf}
                          title={isSelf ? "Cannot change your own role" : undefined}
                          onClick={() => setConfirmAction({ targetUser: u, type: "role" })}
                          className="text-xs h-7"
                        >
                          {isAdmin ? "Make Student" : "Promote to Admin"}
                        </Button>

                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isSelf}
                          title={isSelf ? "Cannot disable your own account" : undefined}
                          onClick={() => setConfirmAction({ targetUser: u, type: "active" })}
                          className={`text-xs h-7 ${
                            u.isActive
                              ? "text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40"
                              : "text-emerald-600 hover:text-emerald-700"
                          }`}
                        >
                          {u.isActive ? "Disable" : "Enable"}
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {hasMore && (
            <div className="text-center">
              <Button
                variant="outline"
                size="sm"
                onClick={() => fetchUsersList(false)}
                isLoading={loadingMore}
                className="text-xs"
              >
                Load More Users
              </Button>
            </div>
          )}
        </div>
      )}

      {confirmAction && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {confirmAction.type === "role" ? "Confirm Role Change" : "Confirm Account Status Change"}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {confirmAction.type === "role"
                ? `Change role for ${confirmAction.targetUser.name || confirmAction.targetUser.email} to ${confirmAction.targetUser.role === "admin" ? "Student" : "Administrator"}?`
                : `${confirmAction.targetUser.isActive ? "Disable" : "Enable"} account access for ${confirmAction.targetUser.name || confirmAction.targetUser.email}?`}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setConfirmAction(null)} className="text-xs">
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={executeConfirmedAction} className="text-xs">
                Confirm
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
