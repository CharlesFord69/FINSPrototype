import {
  CALAMITY_ALERT_PARAMETER,
  parseCalamityReport,
} from "./calamity";
import { loadAlerts, loadCages, loadFarms } from "./storage";
import type { Alert, User } from "../types";

interface StockSubmissionData {
  farmName?: string;
  submittedBy?: string;
}

export interface ReviewNotification {
  key: string;
  kind: "Stock Data" | "Calamity Report";
  status: "approved" | "rejected";
  farmName: string;
  cultureUnitName: string;
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  note?: string;
}

const parseStockSubmission = (alert: Alert): StockSubmissionData | null => {
  if (!alert.value) return null;
  try {
    return JSON.parse(alert.value) as StockSubmissionData;
  } catch {
    return null;
  }
};

export const getReviewNotifications = (
  currentUser: User | null,
): ReviewNotification[] => {
  if (currentUser?.role !== "encoder") return [];

  const cages = loadCages();
  const farms = loadFarms();
  const username = currentUser.username.toLowerCase();

  return loadAlerts()
    .reduce<ReviewNotification[]>((items, alert) => {
      const cage = cages.find((item) => item.id === alert.cageId);
      const farm = cage
        ? farms.find((item) => item.id === cage.farmId)
        : undefined;

      if (
        ["culture_unit_validation", "restock_validation"].includes(
          alert.parameter || "",
        )
      ) {
        const submission = parseStockSubmission(alert);
        if (
          alert.status === "active" ||
          submission?.submittedBy?.toLowerCase() !== username
        ) {
          return items;
        }

        const approved = alert.threshold?.startsWith("Approved") ?? false;
        const status = approved ? "approved" : "rejected";
        items.push({
          key: `${alert.id}:${status}:${alert.resolvedAt || alert.timestamp}`,
          kind: "Stock Data",
          status,
          farmName: submission.farmName || farm?.name || "Unknown farm",
          cultureUnitName:
            alert.cageName || cage?.name || "Unknown culture unit",
          submittedAt: alert.timestamp,
          reviewedAt: alert.resolvedAt,
          reviewedBy: alert.resolvedBy,
          note: approved
            ? undefined
            : alert.threshold?.replace(/^Rejected:\s*/, "") ||
              "The submission was rejected.",
        });
        return items;
      }

      if (alert.parameter === CALAMITY_ALERT_PARAMETER) {
        const report = parseCalamityReport(alert);
        if (
          !report ||
          !["approved", "rejected"].includes(report.validationStatus || "") ||
          report.updatedBy.toLowerCase() !== username
        ) {
          return items;
        }

        const status = report.validationStatus as "approved" | "rejected";
        items.push({
          key: `${alert.id}:${status}:${report.validatedAt || alert.timestamp}`,
          kind: "Calamity Report",
          status,
          farmName: farm?.name || "Unknown farm",
          cultureUnitName:
            alert.cageName || cage?.name || "Unknown culture unit",
          submittedAt: report.dateReported || alert.timestamp,
          reviewedAt: report.validatedAt,
          reviewedBy: report.validatedBy,
          note: report.validationNotes,
        });
      }

      return items;
    }, [])
    .sort(
      (a, b) =>
        new Date(b.reviewedAt || b.submittedAt).getTime() -
        new Date(a.reviewedAt || a.submittedAt).getTime(),
    );
};

const seenStorageKey = (userId: string) =>
  `fins_seen_notifications_${userId}`;

export const getUnseenReviewNotifications = (
  currentUser: User | null,
): ReviewNotification[] => {
  if (!currentUser) return [];

  let seenKeys: string[] = [];
  try {
    seenKeys = JSON.parse(
      localStorage.getItem(seenStorageKey(currentUser.id)) || "[]",
    ) as string[];
  } catch {
    seenKeys = [];
  }
  const seen = new Set(seenKeys);
  return getReviewNotifications(currentUser).filter(
    (notification) => !seen.has(notification.key),
  );
};

export const markReviewNotificationsSeen = (
  userId: string,
  notifications: ReviewNotification[],
) => {
  localStorage.setItem(
    seenStorageKey(userId),
    JSON.stringify(notifications.map((notification) => notification.key)),
  );
  window.dispatchEvent(new CustomEvent("fins:notifications-seen"));
};
