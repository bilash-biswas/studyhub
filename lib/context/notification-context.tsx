"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { AppNotification } from "@/types";
import {
  subscribeToNotifications,
  getReadNotificationIds,
  markNotificationsRead,
} from "@/lib/services/notification-service";
import { useAuth } from "@/hooks/useAuth";
import { getEffectiveUserStreak } from "@/lib/calculations/streak";

interface NotificationContextValue {
  notifications: AppNotification[];
  readIds: string[];
  unreadCount: number;
  activeToast: AppNotification | null;
  dismissToast: () => void;
  markAllRead: () => void;
  markAsRead: (ids: string[]) => void;
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);

/**
 * Provides a single shared Firestore real-time notification subscription across
 * desktop sidebar, mobile header, and dashboard pinned announcements.
 */
export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, profile } = useAuth();

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [readIds, setReadIds] = useState<string[]>(() => getReadNotificationIds());
  const [activeToast, setActiveToast] = useState<AppNotification | null>(null);

  const userStreak = getEffectiveUserStreak(profile);
  const userTargetExam = profile?.targetExam || null;

  useEffect(() => {
    if (!user) {
      return;
    }

    const unsubscribe = subscribeToNotifications(
      userStreak,
      (list) => {
        setNotifications(list);
      },
      (newNotif) => {
        setActiveToast(newNotif);

        if (
          typeof window !== "undefined" &&
          "Notification" in window &&
          window.Notification.permission === "granted"
        ) {
          try {
            const sysNotif = new window.Notification(newNotif.title, {
              body: newNotif.body,
            });
            sysNotif.onclick = () => {
              window.focus();
              if (newNotif.actionUrl) {
                router.push(newNotif.actionUrl);
              }
            };
          } catch {
            // ignore on unsupported mobile browsers
          }
        }
      },
      25,
      userTargetExam
    );

    return () => {
      unsubscribe();
    };
  }, [user, userStreak, userTargetExam, router]);

  useEffect(() => {
    if (!activeToast) return;
    const timer = setTimeout(() => setActiveToast(null), 7000);
    return () => clearTimeout(timer);
  }, [activeToast]);

  const markAllRead = useCallback(() => {
    const allIds = notifications.map((item) => item.id);
    markNotificationsRead(allIds);
    setReadIds(getReadNotificationIds());
  }, [notifications]);

  const markAsRead = useCallback((ids: string[]) => {
    markNotificationsRead(ids);
    setReadIds(getReadNotificationIds());
  }, []);

  const dismissToast = useCallback(() => {
    setActiveToast(null);
  }, []);

  const activeNotifications = user ? notifications : [];
  const unreadCount = activeNotifications.filter((item) => !readIds.includes(item.id)).length;

  return (
    <NotificationContext.Provider
      value={{
        notifications: activeNotifications,
        readIds,
        unreadCount,
        activeToast: user ? activeToast : null,
        dismissToast,
        markAllRead,
        markAsRead,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications(): NotificationContextValue {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    return {
      notifications: [],
      readIds: [],
      unreadCount: 0,
      activeToast: null,
      dismissToast: () => {},
      markAllRead: () => {},
      markAsRead: () => {},
    };
  }
  return ctx;
}
