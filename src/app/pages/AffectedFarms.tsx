import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router";
import {
  ArrowLeft,
  BarChart3,
  Building2,
  CheckCircle,
  ChevronRight,
  Fish,
  Search,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { CalamitySummaryDialog } from "../components/CalamitySummaryDialog";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";
import { Label } from "../components/ui/label";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import {
  CALAMITY_ALERT_PARAMETER,
  isApprovedActiveCalamityAlert,
  parseCalamityReport,
  serializeCalamityReport,
} from "../lib/calamity";
import {
  getAssignedMunicipalityIds,
  getCurrentUser,
  loadAlerts,
  loadCages,
  loadFarms,
  loadMunicipalities,
  loadProvinces,
  updateAlert,
} from "../lib/storage";
import type { Alert, Cage, Farm, Municipality, Province } from "../types";

export function AffectedFarms() {
  const currentUser = getCurrentUser();
  const [farms, setFarms] = useState<Farm[]>([]);
  const [cages, setCages] = useState<Cage[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [municipalities, setMunicipalities] = useState<Municipality[]>([]);
  const [provinces, setProvinces] = useState<Province[]>([]);
  const [selectedFarmId, setSelectedFarmId] = useState<string | null>(null);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<{
    src: string;
    alt: string;
  } | null>(null);
  const [rejectionTarget, setRejectionTarget] = useState<Alert | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [approvalTarget, setApprovalTarget] = useState<Alert | null>(null);
  const [computedRevenueLost, setComputedRevenueLost] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [provinceFilter, setProvinceFilter] = useState("");
  const [municipalityFilter, setMunicipalityFilter] = useState("");

  const loadData = () => {
    const allFarms = loadFarms();
    const allCages = loadCages();
    const assignedMunicipalities =
      currentUser?.role === "admin"
        ? loadMunicipalities().map((municipality) => municipality.id)
        : currentUser
          ? getAssignedMunicipalityIds(currentUser, allFarms)
          : [];
    const visibleFarms = allFarms.filter((farm) =>
      assignedMunicipalities.includes(farm.municipalityId),
    );
    const visibleFarmIds = new Set(visibleFarms.map((farm) => farm.id));
    const visibleCages = allCages.filter((cage) =>
      visibleFarmIds.has(cage.farmId),
    );
    const visibleCageIds = new Set(visibleCages.map((cage) => cage.id));
    const calamityAlerts = loadAlerts().filter((alert) => {
      if (
        alert.parameter !== CALAMITY_ALERT_PARAMETER ||
        !visibleCageIds.has(alert.cageId)
      ) {
        return false;
      }
      return currentUser?.role === "admin"
        ? isApprovedActiveCalamityAlert(alert)
        : parseCalamityReport(alert)?.validationStatus !== "rejected";
    });
    setFarms(visibleFarms);
    setCages(visibleCages);
    setAlerts(calamityAlerts);
    setMunicipalities(loadMunicipalities());
    setProvinces(loadProvinces());
  };

  useEffect(() => {
    loadData();
  }, []);

  const affectedFarmIds = useMemo(
    () =>
      new Set(
        alerts
          .map((alert) => cages.find((cage) => cage.id === alert.cageId)?.farmId)
          .filter((farmId): farmId is string => Boolean(farmId)),
      ),
    [alerts, cages],
  );
  const affectedFarms = farms.filter((farm) => affectedFarmIds.has(farm.id));
  const normalizedSearch = searchTerm.trim().toLowerCase();
  const filteredAffectedFarms = affectedFarms.filter((farm) => {
    const municipality = municipalities.find(
      (item) => item.id === farm.municipalityId,
    );
    const province = provinces.find(
      (item) => item.id === municipality?.provinceId,
    );
    return (
      (!normalizedSearch ||
        [farm.name, farm.location, municipality?.name, province?.name].some(
          (value) => value?.toLowerCase().includes(normalizedSearch),
        )) &&
      (!provinceFilter || municipality?.provinceId === provinceFilter) &&
      (!municipalityFilter || farm.municipalityId === municipalityFilter)
    );
  });
  const filteredFarmIds = new Set(filteredAffectedFarms.map((farm) => farm.id));
  const summaryCages = cages.filter((cage) => filteredFarmIds.has(cage.farmId));
  const summaryCageIds = new Set(summaryCages.map((cage) => cage.id));
  const summaryAlerts = alerts.filter((alert) =>
    summaryCageIds.has(alert.cageId),
  );
  const adminFarmGroups = filteredAffectedFarms.reduce<Record<string, Farm[]>>(
    (groups, farm) => {
      const municipality = municipalities.find(
        (item) => item.id === farm.municipalityId,
      );
      const province =
        provinces.find((item) => item.id === municipality?.provinceId)?.name ||
        "Unassigned Province";
      groups[province] = [...(groups[province] || []), farm];
      return groups;
    },
    {},
  );
  const selectedFarm = farms.find((farm) => farm.id === selectedFarmId);
  const selectedCages = cages.filter((cage) => cage.farmId === selectedFarmId);
  const selectedCageIds = new Set(selectedCages.map((cage) => cage.id));
  const selectedAlerts = alerts.filter((alert) =>
    selectedCageIds.has(alert.cageId),
  );

  const reviewReport = (
    alert: Alert,
    approved: boolean,
    notes = "",
    revenueLost?: number,
  ) => {
    const report = parseCalamityReport(alert);
    if (!report || currentUser?.role !== "validator") {
      toast.error("This calamity report is no longer available");
      return;
    }
    const reviewedAt = new Date().toISOString();
    updateAlert(alert.id, {
      message: serializeCalamityReport({
        ...report,
        validationStatus: approved ? "approved" : "rejected",
        validatedBy: currentUser.username,
        validatedAt: reviewedAt,
        validationNotes: notes.trim() || undefined,
        revenueLost: approved ? revenueLost : report.revenueLost,
      }),
      status: approved ? "active" : "resolved",
      resolvedBy: approved ? undefined : currentUser.username,
      resolvedAt: approved ? undefined : reviewedAt,
    });
    toast.success(
      approved ? "Calamity report approved" : "Calamity report rejected",
    );
    setRejectionTarget(null);
    setRejectionReason("");
    setApprovalTarget(null);
    setComputedRevenueLost("");
    loadData();
  };

  const renderFarmCard = (farm: Farm) => {
    const farmCageIds = new Set(
      cages
        .filter((cage) => cage.farmId === farm.id)
        .map((cage) => cage.id),
    );
    const farmAlerts = alerts.filter((alert) => farmCageIds.has(alert.cageId));
    const pending = farmAlerts.filter(
      (alert) =>
        (parseCalamityReport(alert)?.validationStatus ?? "pending") ===
        "pending",
    ).length;
    const municipality = municipalities.find(
      (item) => item.id === farm.municipalityId,
    );

    return (
      <button
        key={farm.id}
        type="button"
        className="text-left"
        onClick={() => setSelectedFarmId(farm.id)}
      >
        <Card className="h-full transition-shadow hover:shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-[#0463ca]" />
                {farm.name}
              </span>
              <ChevronRight className="h-5 w-5 text-slate-400" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{farm.location}</p>
            {municipality && (
              <p className="mt-1 text-xs text-muted-foreground">
                {municipality.name}
              </p>
            )}
            <div className="mt-4 flex gap-2">
              <Badge variant="destructive">
                {farmAlerts.length} affected
              </Badge>
              {pending > 0 && currentUser?.role === "validator" && (
                <Badge variant="secondary">{pending} pending</Badge>
              )}
            </div>
          </CardContent>
        </Card>
      </button>
    );
  };

  if (!currentUser || !["admin", "validator"].includes(currentUser.role)) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen bg-[#f8fcff]">
      <div className="border-b border-[#d7b75f]/60 bg-gradient-to-r from-[#2f7fd5] via-[#126ed0] to-[#0463ca] px-4 py-8 text-white">
        <div className="mx-auto max-w-7xl">
          <div>
            <h1 className="text-4xl">Affected Farms</h1>
            <p className="mt-2 text-white/85">
              {currentUser.role === "admin"
                ? "View approved affected farms organized by province"
                : "Validate culture-unit calamity reports in your assigned province"}
            </p>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8">
        {currentUser.role === "admin" && !selectedFarm && (
          <div className="mb-8 space-y-4">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-2xl font-semibold">Affected Farm Overview</h2>
                <p className="text-sm text-muted-foreground">
                  Search and filter approved calamity reports.
                </p>
              </div>
              <Button
                onClick={() => setSummaryOpen(true)}
                className="border border-[#c6a448] bg-[#e8c66a] text-[#3f3212] hover:bg-[#dfb94f]"
                disabled={summaryAlerts.length === 0}
              >
                <BarChart3 className="mr-2 h-4 w-4" />
                Summary
              </Button>
            </div>
            <div className="grid gap-4 rounded-xl border bg-white p-4 shadow-sm md:grid-cols-3">
              <div>
                <Label htmlFor="affected-farm-search">Search</Label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="affected-farm-search"
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    placeholder="Search farms or locations..."
                    className="pl-9"
                  />
                </div>
              </div>
              <div>
                <Label>Province</Label>
                <Select
                  value={provinceFilter || "all"}
                  onValueChange={(value) => {
                    setProvinceFilter(value === "all" ? "" : value);
                    setMunicipalityFilter("");
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Provinces</SelectItem>
                    {provinces.map((province) => (
                      <SelectItem key={province.id} value={province.id}>
                        {province.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Municipality</Label>
                <Select
                  value={municipalityFilter || "all"}
                  onValueChange={(value) =>
                    setMunicipalityFilter(value === "all" ? "" : value)
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Municipalities</SelectItem>
                    {municipalities
                      .filter(
                        (municipality) =>
                          !provinceFilter ||
                          municipality.provinceId === provinceFilter,
                      )
                      .map((municipality) => (
                        <SelectItem
                          key={municipality.id}
                          value={municipality.id}
                        >
                          {municipality.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        )}
        {selectedFarm ? (
          <>
            <div className="mb-6 flex items-center justify-between gap-4">
              <div>
                <Button
                  variant="ghost"
                  className="mb-2 px-0"
                  onClick={() => setSelectedFarmId(null)}
                >
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back to affected farms
                </Button>
                <h2 className="text-2xl font-semibold">{selectedFarm.name}</h2>
                <p className="text-sm text-muted-foreground">
                  {selectedAlerts.length} affected culture unit(s)
                </p>
              </div>
              <Button
                onClick={() => setSummaryOpen(true)}
                className="border border-[#c6a448] bg-[#e8c66a] text-[#3f3212] hover:bg-[#dfb94f]"
              >
                <BarChart3 className="mr-2 h-4 w-4" />
                Summary
              </Button>
            </div>

            <div className="mb-3 flex items-center gap-2">
              <h3 className="text-lg font-semibold">Affected Culture Units</h3>
              <Badge variant="outline">{selectedAlerts.length}</Badge>
            </div>
            <div className="grid gap-5 md:grid-cols-2">
              {selectedAlerts.map((alert) => {
                const cage = cages.find((item) => item.id === alert.cageId);
                const report = parseCalamityReport(alert);
                if (!cage || !report) return null;
                const validationStatus = report.validationStatus ?? "pending";
                const estimatedDead = Math.round(
                  (cage.currentPopulation ?? 0) *
                    (report.damagePercentage / 100),
                );
                return (
                  <Card key={alert.id}>
                    <CardHeader>
                      <div className="flex items-start justify-between gap-3">
                        <CardTitle className="flex items-center gap-2">
                          <Fish className="h-5 w-5 text-[#0463ca]" />
                          {cage.name}
                        </CardTitle>
                        <Badge
                          variant={
                            validationStatus === "approved"
                              ? "secondary"
                              : "destructive"
                          }
                        >
                          {validationStatus}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <p className="text-muted-foreground">Species</p>
                          <p className="font-medium">
                            {cage.species || "Unassigned"}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Damage</p>
                          <p className="font-medium text-rose-700">
                            {report.damagePercentage}%
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Calamity</p>
                          <p className="font-medium">{report.calamityType}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">
                            Estimated dead fish
                          </p>
                          <p className="font-medium">
                            {estimatedDead.toLocaleString()}
                          </p>
                        </div>
                      </div>
                      {report.description && (
                        <p className="rounded-lg bg-slate-50 p-3 text-sm">
                          {report.description}
                        </p>
                      )}
                      {report.photos.length > 0 && (
                        <div className="grid grid-cols-3 gap-2">
                          {report.photos.map((photo, index) => (
                            <button
                              key={index}
                              type="button"
                              className="overflow-hidden rounded-md border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0463ca]"
                              onClick={() =>
                                setPreviewPhoto({
                                  src: photo,
                                  alt: `${cage.name} evidence ${index + 1}`,
                                })
                              }
                            >
                              <img
                                src={photo}
                                alt={`${cage.name} evidence ${index + 1}`}
                                className="h-24 w-full cursor-zoom-in object-cover transition-transform hover:scale-105"
                              />
                            </button>
                          ))}
                        </div>
                      )}
                      {validationStatus === "pending" &&
                        currentUser.role === "validator" && (
                        <div className="flex gap-2 border-t pt-4">
                          <Button
                            className="flex-1"
                            onClick={() => {
                              setApprovalTarget(alert);
                              setComputedRevenueLost("");
                            }}
                          >
                            <CheckCircle className="mr-2 h-4 w-4" />
                            Approve
                          </Button>
                          <Button
                            className="flex-1"
                            variant="destructive"
                            onClick={() => setRejectionTarget(alert)}
                          >
                            <XCircle className="mr-2 h-4 w-4" />
                            Reject
                          </Button>
                        </div>
                        )}
                      {validationStatus === "approved" &&
                        report.revenueLost !== undefined && (
                          <div className="border-t pt-4 text-sm">
                            <p className="text-muted-foreground">Revenue Lost</p>
                            <p className="text-lg font-semibold text-amber-700">
                              ₱
                              {report.revenueLost.toLocaleString(undefined, {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </p>
                          </div>
                        )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </>
        ) : filteredAffectedFarms.length > 0 ? (
          currentUser.role === "admin" ? (
            <div className="space-y-8">
              {Object.entries(adminFarmGroups)
                .sort(([first], [second]) => first.localeCompare(second))
                .map(([province, provinceFarms]) => (
                  <section key={province}>
                    <div className="mb-3 flex items-center gap-2">
                      <h2 className="text-xl font-semibold">{province}</h2>
                      <Badge variant="outline">{provinceFarms.length}</Badge>
                    </div>
                    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                      {provinceFarms.map(renderFarmCard)}
                    </div>
                  </section>
                ))}
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filteredAffectedFarms.map(renderFarmCard)}
            </div>
          )
        ) : (
          <Card>
            <CardContent className="py-14 text-center text-muted-foreground">
              {currentUser.role === "admin"
                ? "No approved affected farms match the current filters."
                : "No affected farms are currently awaiting review."}
            </CardContent>
          </Card>
        )}
      </div>

      <CalamitySummaryDialog
        open={summaryOpen}
        onOpenChange={setSummaryOpen}
        cages={
          selectedFarm
            ? selectedCages
            : currentUser.role === "admin"
              ? summaryCages
              : cages
        }
        alerts={
          selectedFarm
            ? selectedAlerts
            : currentUser.role === "admin"
              ? summaryAlerts
              : alerts
        }
        title={
          selectedFarm
            ? `${selectedFarm.name} — Dead Fish Summary`
            : "Dead Fish Summary by Species"
        }
        showRevenueLost
      />

      <Dialog
        open={Boolean(approvalTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setApprovalTarget(null);
            setComputedRevenueLost("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Approve Calamity Report</DialogTitle>
            <DialogDescription>
              Enter the computed revenue lost for this affected culture unit.
              This amount will be included in the Total Revenue Lost summary.
            </DialogDescription>
          </DialogHeader>
          <div>
            <Label htmlFor="computedRevenueLost">
              Computed Revenue Lost <span className="text-rose-500">*</span>
            </Label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                ₱
              </span>
              <Input
                id="computedRevenueLost"
                type="number"
                min="0"
                step="0.01"
                value={computedRevenueLost}
                onChange={(event) => setComputedRevenueLost(event.target.value)}
                placeholder="0.00"
                className="pl-8"
                autoFocus
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setApprovalTarget(null);
                setComputedRevenueLost("");
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                const revenueLost = Number(computedRevenueLost);
                if (
                  computedRevenueLost.trim() === "" ||
                  !Number.isFinite(revenueLost) ||
                  revenueLost < 0
                ) {
                  toast.error("Enter a valid computed revenue lost amount");
                  return;
                }
                if (approvalTarget) {
                  reviewReport(approvalTarget, true, "", revenueLost);
                }
              }}
            >
              <CheckCircle className="mr-2 h-4 w-4" />
              Approve Report
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(rejectionTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setRejectionTarget(null);
            setRejectionReason("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Calamity Report</DialogTitle>
            <DialogDescription>
              Explain what the Encoder must correct before resubmitting.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="calamityRejectionReason">Rejection reason</Label>
            <Textarea
              id="calamityRejectionReason"
              value={rejectionReason}
              onChange={(event) => setRejectionReason(event.target.value)}
              placeholder="Enter a clear reason"
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setRejectionTarget(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (!rejectionReason.trim()) {
                  toast.error("Please provide a rejection reason");
                  return;
                }
                if (rejectionTarget) {
                  reviewReport(rejectionTarget, false, rejectionReason);
                }
              }}
            >
              Reject Report
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(previewPhoto)}
        onOpenChange={(open) => {
          if (!open) setPreviewPhoto(null);
        }}
      >
        <DialogContent className="max-w-5xl">
          <DialogHeader>
            <DialogTitle>Calamity Evidence Photo</DialogTitle>
            <DialogDescription>{previewPhoto?.alt}</DialogDescription>
          </DialogHeader>
          {previewPhoto && (
            <div className="flex max-h-[75vh] items-center justify-center overflow-hidden rounded-lg bg-slate-950">
              <img
                src={previewPhoto.src}
                alt={previewPhoto.alt}
                className="max-h-[75vh] max-w-full object-contain"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
