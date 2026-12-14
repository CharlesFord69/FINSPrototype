import { useEffect } from "react";
import { Bell, CheckCircle2, XCircle } from "lucide-react";
import { Navigate } from "react-router";
import { Badge } from "../components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { getCurrentUser } from "../lib/storage";
import {
  getReviewNotifications,
  markReviewNotificationsSeen,
} from "../lib/notifications";

export function Notification() {
  const currentUser = getCurrentUser();
  const notifications = getReviewNotifications(currentUser);
  const notificationKeys = notifications
    .map((notification) => notification.key)
    .join("|");

  useEffect(() => {
    if (currentUser?.role === "encoder") {
      markReviewNotificationsSeen(currentUser.id, notifications);
    }
  }, [currentUser?.id, currentUser?.role, notificationKeys]);

  if (currentUser?.role !== "encoder") {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen bg-[#f8fcff]">
      <div className="border-b border-[#d7b75f]/60 bg-gradient-to-r from-[#2f7fd5] via-[#126ed0] to-[#0463ca] px-4 py-8 text-white">
        <div className="mx-auto max-w-7xl">
          <h1 className="text-4xl">Notification</h1>
          <p className="mt-2 text-white/85">
            Review the results of your stock data and calamity report submissions
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 py-8">
        {notifications.length === 0 ? (
          <Card>
            <CardContent className="py-14 text-center">
              <Bell className="mx-auto mb-4 h-12 w-12 text-slate-300" />
              <p className="font-medium text-slate-700">
                No reviewed submissions yet
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Approved or rejected stock data and calamity reports will appear
                here.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {notifications.map((notification) => {
              const approved = notification.status === "approved";
              const StatusIcon = approved ? CheckCircle2 : XCircle;

              return (
                <Card
                  key={notification.key}
                  className={
                    approved
                      ? "border-l-4 border-l-emerald-500"
                      : "border-l-4 border-l-rose-500"
                  }
                >
                  <CardHeader className="pb-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <CardTitle className="flex items-center gap-2 text-lg">
                          <StatusIcon
                            className={
                              approved
                                ? "h-5 w-5 text-emerald-600"
                                : "h-5 w-5 text-rose-600"
                            }
                          />
                          {notification.kind}
                        </CardTitle>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {notification.farmName} ·{" "}
                          {notification.cultureUnitName}
                        </p>
                      </div>
                      <Badge variant={approved ? "default" : "destructive"}>
                        {approved ? "Approved" : "Rejected"}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid gap-3 text-sm sm:grid-cols-2">
                      <div>
                        <p className="text-muted-foreground">Submitted</p>
                        <p>
                          {new Date(
                            notification.submittedAt,
                          ).toLocaleString("en-US")}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Reviewed</p>
                        <p>
                          {notification.reviewedAt
                            ? new Date(
                                notification.reviewedAt,
                              ).toLocaleString("en-US")
                            : "Date unavailable"}
                          {notification.reviewedBy
                            ? ` by ${notification.reviewedBy}`
                            : ""}
                        </p>
                      </div>
                    </div>
                    {notification.note && (
                      <div
                        className={
                          approved
                            ? "rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900"
                            : "rounded-lg bg-rose-50 p-3 text-sm text-rose-900"
                        }
                      >
                        <span className="font-medium">
                          {approved ? "Review note: " : "Reason: "}
                        </span>
                        {notification.note}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
