import type { Alert, Cage } from "../types";
import { calculateCalamitySpeciesSummary } from "../lib/calamity";
import { loadFishSpecies } from "../lib/storage";
import { Badge } from "./ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";

interface CalamitySummaryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cages: Cage[];
  alerts: Alert[];
  title?: string;
  showRevenueLost?: boolean;
}

export function CalamitySummaryDialog({
  open,
  onOpenChange,
  cages,
  alerts,
  title = "Dead Fish Summary by Species",
  showRevenueLost = false,
}: CalamitySummaryDialogProps) {
  const rows = calculateCalamitySpeciesSummary(
    cages,
    alerts,
    showRevenueLost ? loadFishSpecies() : [],
  );
  const totalDeadFish = rows.reduce(
    (sum, row) => sum + row.estimatedDeadFish,
    0,
  );
  const totalRevenueLost = rows.reduce(
    (sum, row) => sum + row.estimatedRevenueLost,
    0,
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Estimated losses use each culture unit&apos;s current population and
            reported percentage of damage.
          </DialogDescription>
        </DialogHeader>

        {rows.length === 0 ? (
          <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
            No active calamity reports are available for this summary.
          </div>
        ) : (
          <div className="space-y-4">
            <div className={showRevenueLost ? "grid gap-4 sm:grid-cols-2" : undefined}>
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-4">
                <p className="text-sm text-rose-700">Total estimated dead fish</p>
                <p className="mt-1 text-3xl font-semibold text-rose-900">
                  {totalDeadFish.toLocaleString()}
                </p>
              </div>
              {showRevenueLost && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <p className="text-sm text-amber-700">
                    Total Estimated Revenue Lost
                  </p>
                  <p className="mt-1 text-3xl font-semibold text-amber-900">
                    ₱
                    {totalRevenueLost.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </p>
                </div>
              )}
            </div>

            <div className="overflow-hidden rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-3 text-left">Species</th>
                    <th className="px-4 py-3 text-right">Culture Units</th>
                    <th className="px-4 py-3 text-right">Fish Affected</th>
                    <th className="px-4 py-3 text-right">Estimated Dead</th>
                    {showRevenueLost && (
                      <th className="px-4 py-3 text-right">Revenue Lost</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.species} className="border-t">
                      <td className="px-4 py-3 font-medium">{row.species}</td>
                      <td className="px-4 py-3 text-right">
                        <Badge variant="secondary">
                          {row.affectedCultureUnits}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {row.affectedFish.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-rose-700">
                        {row.estimatedDeadFish.toLocaleString()}
                      </td>
                      {showRevenueLost && (
                        <td className="px-4 py-3 text-right font-semibold text-amber-700">
                          ₱
                          {row.estimatedRevenueLost.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
