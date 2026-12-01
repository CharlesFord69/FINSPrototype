import { useState, useEffect } from 'react';
import { Link } from 'react-router';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { loadAlerts, updateAlert, loadCages, getCurrentUser, loadFarms, loadFishSpecies, getAssignedMunicipalityIds, updateCage } from '../lib/storage';
import { Alert, Cage, Farm, FishSpecies } from '../types';
import { AlertTriangle, CheckCircle, Info, XCircle } from 'lucide-react';
import { Tooltip, TooltipTrigger, TooltipContent } from '../components/ui/tooltip';
import { toast } from 'sonner';

interface ValidationData extends Partial<Cage> {
  farmId?: string;
  farmName?: string;
  submittedBy?: string;
}

export function Alerts() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [cages, setCages] = useState<Cage[]>([]);
  const [farms, setFarms] = useState<Farm[]>([]);
  const [fishSpecies, setFishSpecies] = useState<FishSpecies[]>([]);
  const currentUser = getCurrentUser();

  useEffect(() => {
    loadAlertsData();
    setCages(loadCages());
    setFarms(loadFarms());
    setFishSpecies(loadFishSpecies());
  }, []);

  const loadAlertsData = () => {
    const allAlerts = loadAlerts();
    const allCages = loadCages();
    const allFarms = loadFarms();

    // Create alerts for calamity-affected farms
    const calamityAlerts: Alert[] = [];
    allFarms.forEach(farm => {
      if (farm.calamityStatus?.isAffected) {
        // Get all cages in this farm
        const farmCages = allCages.filter(cage => cage.farmId === farm.id);

        farmCages.forEach(cage => {
          // Create a calamity alert for each cage in the affected farm
          calamityAlerts.push({
            id: `calamity-${farm.id}-${cage.id}`,
            cageId: cage.id,
            cageName: cage.name,
            type: 'system',
            severity: 'critical',
            title: 'Calamity Affected',
            message: `${farm.calamityStatus.calamityType || 'Calamity'}: ${farm.calamityStatus.description || 'This cage is in a calamity-affected farm'}`,
            parameter: 'Calamity Type',
            value: farm.calamityStatus.calamityType || 'Unknown',
            threshold: 'N/A',
            timestamp: farm.calamityStatus.dateReported || new Date().toISOString(),
            status: 'active',
          });
        });
      }
    });

    // Combine regular alerts with calamity alerts
    const combinedAlerts = [...allAlerts, ...calamityAlerts];

    // Filter alerts based on user role
    if (currentUser && currentUser.role !== 'admin') {
      const assignedMunicipalityIds = getAssignedMunicipalityIds(currentUser, allFarms);
      const visibleFarmIds = allFarms
        .filter(farm => assignedMunicipalityIds.includes(farm.municipalityId))
        .map(farm => farm.id);
      const userCages = allCages.filter(cage => visibleFarmIds.includes(cage.farmId));
      const userCageIds = new Set(userCages.map(c => c.id));
      const scopedAlerts = combinedAlerts.filter(alert => userCageIds.has(alert.cageId));
      setAlerts(
        currentUser.role === 'validator'
          ? scopedAlerts.filter(
              (alert) => alert.parameter === 'culture_unit_validation'
            )
          : scopedAlerts
      );
    } else {
      // Admins see all alerts
      setAlerts(combinedAlerts);
    }
  };

  const getCageName = (cageId: string): string => {
    const cage = cages.find(c => c.id === cageId);
    return cage?.name || 'Unknown Cage';
  };

  const filteredAlerts = [...alerts].sort((a, b) => {
    // Sort by severity first
    const severityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
    const severityDiff = severityOrder[a.severity] - severityOrder[b.severity];
    if (severityDiff !== 0) return severityDiff;

    // Then by timestamp (newest first)
    return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
  });

  const handleResolve = (alertId: string) => {
    // Encoders resolve operational alerts; Validators handle review requests.
    if (currentUser?.role !== 'encoder') {
      toast.error('Only Encoders can resolve operational alerts');
      return;
    }
    // Don't allow resolving calamity alerts (they're virtual)
    if (alertId.startsWith('calamity-')) {
      toast.error('Calamity alerts can only be resolved by updating the farm calamity status');
      return;
    }
    const alert = alerts.find((item) => item.id === alertId);
    if (alert?.parameter === 'culture_unit_validation') {
      toast.error('Validation requests must be reviewed by a Validator');
      return;
    }
    updateAlert(alertId, {
      status: 'resolved',
      resolvedBy: currentUser?.username || 'Current User',
      resolvedAt: new Date().toISOString(),
    });
    loadAlertsData();
    toast.success('Alert resolved');
  };

  const getValidationData = (alert: Alert): ValidationData | null => {
    if (alert.parameter !== 'culture_unit_validation' || !alert.value) return null;
    try {
      return JSON.parse(alert.value) as ValidationData;
    } catch {
      return null;
    }
  };

  const handleValidation = (alert: Alert, approved: boolean) => {
    if (currentUser?.role !== 'validator') {
      toast.error('Only Validators can review Encoder submissions');
      return;
    }

    const proposedData = getValidationData(alert);
    const cage = cages.find((item) => item.id === alert.cageId);
    if (!proposedData || !cage) {
      toast.error('The submitted data is incomplete or no longer available');
      return;
    }

    let reviewNote = 'Approved';
    if (!approved) {
      const reason = window.prompt('Why is this data being rejected?');
      if (reason === null) return;
      if (!reason.trim()) {
        toast.error('Please provide a rejection reason');
        return;
      }
      reviewNote = `Rejected: ${reason.trim()}`;
    }

    if (approved) {
      updateCage(alert.cageId, {
        waterType: proposedData.waterType,
        species: proposedData.species,
        currentPopulation: proposedData.currentPopulation,
        stockingDate: proposedData.stockingDate,
        harvestDate: proposedData.harvestDate,
        status: proposedData.status,
      });
      setCages(loadCages());
    }

    updateAlert(alert.id, {
      status: 'resolved',
      resolvedBy: currentUser.username,
      resolvedAt: new Date().toISOString(),
      threshold: reviewNote,
    });
    loadAlertsData();
    toast.success(
      approved
        ? 'Culture-unit data approved and applied'
        : 'Culture-unit data returned to the Encoder'
    );
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'destructive';
      case 'high':
        return 'default';
      case 'medium':
        return 'secondary';
      default:
        return 'outline';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'water_quality':
        return '💧';
      case 'health':
        return '🏥';
      case 'feeding':
        return '🍽️';
      case 'production':
        return '📊';
      default:
        return '⚠️';
    }
  };

  const stats = {
    total: alerts.length,
  };

  if (currentUser?.role === 'validator') {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="bg-blue-600 text-white py-8 px-4">
          <div className="max-w-7xl mx-auto">
            <h1 className="text-4xl mb-2">Data Validation</h1>
            <p className="text-blue-100">
              Review culture-unit data submitted by Encoders
            </p>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 py-8">
          <Card className="mb-8 max-w-xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Validation Submissions</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl">{filteredAlerts.length}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Culture Unit Data for Review</CardTitle>
            </CardHeader>
            <CardContent>
              {filteredAlerts.length === 0 ? (
                <div className="py-12 text-center">
                  <CheckCircle className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500">
                    No culture-unit data is waiting for review
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-3 px-4 font-semibold">Farm</th>
                        <th className="text-left py-3 px-4 font-semibold">Culture Unit</th>
                        <th className="text-left py-3 px-4 font-semibold">Submitted By</th>
                        <th className="text-left py-3 px-4 font-semibold">Water Type</th>
                        <th className="text-left py-3 px-4 font-semibold">Species</th>
                        <th className="text-left py-3 px-4 font-semibold">Population</th>
                        <th className="text-left py-3 px-4 font-semibold">Stocking Date</th>
                        <th className="text-left py-3 px-4 font-semibold">Harvest Date</th>
                        <th className="text-left py-3 px-4 font-semibold">Review Status</th>
                        <th className="text-left py-3 px-4 font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredAlerts.map((alert) => {
                        const proposedData = getValidationData(alert);
                        const cage = cages.find((item) => item.id === alert.cageId);
                        const farm = cage
                          ? farms.find((item) => item.id === cage.farmId)
                          : null;
                        const reviewStatus =
                          alert.status === 'active'
                            ? 'Pending'
                            : alert.threshold || 'Reviewed';

                        return (
                          <tr key={alert.id} className="border-b hover:bg-gray-50">
                            <td className="py-3 px-4">
                              {proposedData?.farmName || farm?.name || 'Unknown'}
                            </td>
                            <td className="py-3 px-4 font-medium">
                              {alert.cageName || getCageName(alert.cageId)}
                            </td>
                            <td className="py-3 px-4">
                              {proposedData?.submittedBy || 'Unknown'}
                            </td>
                            <td className="py-3 px-4 capitalize">
                              {proposedData?.waterType || '—'}
                            </td>
                            <td className="py-3 px-4">
                              {proposedData?.species || '—'}
                            </td>
                            <td className="py-3 px-4">
                              {proposedData?.currentPopulation?.toLocaleString() || '0'}
                            </td>
                            <td className="py-3 px-4">
                              {proposedData?.stockingDate || '—'}
                            </td>
                            <td className="py-3 px-4">
                              {proposedData?.harvestDate || '—'}
                            </td>
                            <td className="py-3 px-4">
                              <Badge
                                variant={
                                  alert.status === 'active'
                                    ? 'secondary'
                                    : reviewStatus.startsWith('Approved')
                                    ? 'default'
                                    : 'destructive'
                                }
                              >
                                {reviewStatus}
                              </Badge>
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex gap-2">
                                {alert.status === 'active' && (
                                  <>
                                    <Button
                                      size="sm"
                                      onClick={() => handleValidation(alert, true)}
                                    >
                                      <CheckCircle className="w-3 h-3 mr-1" />
                                      Approve
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="destructive"
                                      onClick={() => handleValidation(alert, false)}
                                    >
                                      <XCircle className="w-3 h-3 mr-1" />
                                      Reject
                                    </Button>
                                  </>
                                )}
                                {cage && (
                                  <Link to={`/cages/${alert.cageId}`}>
                                    <Button variant="outline" size="sm">View</Button>
                                  </Link>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-blue-600 text-white py-8 px-4">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-4xl mb-2">
            {currentUser?.role === 'validator' ? 'Data Validation' : 'Alert Management'}
          </h1>
          <p className="text-blue-100">
            {currentUser?.role === 'validator'
              ? 'Review culture-unit data submitted by Encoders'
              : 'Monitor and manage system alerts'}
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-1 gap-6 mb-8 max-w-xs">
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-1.5">
                <CardTitle className="text-sm">Total Alerts</CardTitle>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info className="h-3.5 w-3.5 text-muted-foreground cursor-help" />
                  </TooltipTrigger>
                  <TooltipContent side="right">
                    Total active alerts including water quality, fish health, and calamity events
                  </TooltipContent>
                </Tooltip>
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl">{stats.total}</div>
            </CardContent>
          </Card>
        </div>

        {/* Alerts Table */}
        <Card>
          <CardHeader>
            <CardTitle>Alerts</CardTitle>
          </CardHeader>
          <CardContent>
            {filteredAlerts.length === 0 ? (
              <div className="py-12 text-center">
                <AlertTriangle className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500">No alerts found matching your criteria</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-3 px-4 font-semibold">Owner</th>
                      <th className="text-left py-3 px-4 font-semibold">Owner's ID</th>
                      <th className="text-left py-3 px-4 font-semibold">Culture Unit</th>
                      <th className="text-left py-3 px-4 font-semibold">
                        <Tooltip>
                          <TooltipTrigger className="flex items-center gap-1 cursor-help">
                            Calamity Type <Info className="h-3 w-3 text-muted-foreground" />
                          </TooltipTrigger>
                          <TooltipContent>Type of calamity event affecting this culture unit (e.g. flood, storm)</TooltipContent>
                        </Tooltip>
                      </th>
                      <th className="text-left py-3 px-4 font-semibold">
                        <Tooltip>
                          <TooltipTrigger className="flex items-center gap-1 cursor-help">
                            Area (sqm) <Info className="h-3 w-3 text-muted-foreground" />
                          </TooltipTrigger>
                          <TooltipContent>Total farm area in square meters</TooltipContent>
                        </Tooltip>
                      </th>
                      <th className="text-left py-3 px-4 font-semibold">Species</th>
                      <th className="text-left py-3 px-4 font-semibold">
                        <Tooltip>
                          <TooltipTrigger className="flex items-center gap-1 cursor-help">
                            # of Fingerlings Affected <Info className="h-3 w-3 text-muted-foreground" />
                          </TooltipTrigger>
                          <TooltipContent>Current live fish count at the time of the calamity event</TooltipContent>
                        </Tooltip>
                      </th>
                      <th className="text-left py-3 px-4 font-semibold">
                        <Tooltip>
                          <TooltipTrigger className="flex items-center gap-1 cursor-help">
                            Price Damage <Info className="h-3 w-3 text-muted-foreground" />
                          </TooltipTrigger>
                          <TooltipContent>Estimated monetary value of fish lost, calculated from stocking age × market price per species</TooltipContent>
                        </Tooltip>
                      </th>
                      <th className="text-left py-3 px-4 font-semibold">Remarks</th>
                      <th className="text-left py-3 px-4 font-semibold">
                        <Tooltip>
                          <TooltipTrigger className="flex items-center gap-1 cursor-help">
                            Actions <Info className="h-3 w-3 text-muted-foreground" />
                          </TooltipTrigger>
                          <TooltipContent>Encoders can resolve operational alerts after taking corrective action</TooltipContent>
                        </Tooltip>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAlerts.map((alert) => {
                      const cage = cages.find(c => c.id === alert.cageId);
                      const proposedData = getValidationData(alert);
                      const farm = cage ? farms.find(f => f.id === cage.farmId) : null;
                      const ownerName = farm?.manager || 'Unknown';
                      const ownerId = farm?.ownerId || `OID-${farm?.id.slice(0, 8)}`;
                      const farmArea = farm?.area || 0;
                      const species = proposedData?.species || cage?.species || 'Unknown';
                      const fingerlings = proposedData?.currentPopulation || cage?.currentPopulation || 0;
                      const status = proposedData
                        ? alert.status === 'active'
                          ? 'pending validation'
                          : alert.threshold || 'reviewed'
                        : cage?.status || 'inactive';

                      // Calculate price damage
                      let priceDamage = 0;
                      if (cage?.stockingDate) {
                        const speciesData = cage.species ? fishSpecies.find(s => s.name.toLowerCase() === cage.species!.toLowerCase()) : undefined;
                        if (speciesData?.priceLevels && speciesData.priceLevels.length > 0) {
                          const stockingDate = new Date(cage.stockingDate);
                          const currentDate = new Date();
                          const monthsDiff = Math.floor((currentDate.getTime() - stockingDate.getTime()) / (1000 * 60 * 60 * 24 * 30));
                          const monthIndex = Math.min(Math.max(monthsDiff, 0), speciesData.priceLevels.length - 1);
                          const pricePerFingerling = speciesData.priceLevels[monthIndex] || 0;
                          priceDamage = fingerlings * pricePerFingerling;
                        }
                      }

                      return (
                        <tr
                          key={alert.id}
                          className={`border-b hover:bg-gray-50 ${
                            alert.severity === 'critical'
                              ? 'bg-red-50'
                              : alert.severity === 'high'
                              ? 'bg-orange-50'
                              : ''
                          }`}
                        >
                          <td className="py-3 px-4">{ownerName}</td>
                          <td className="py-3 px-4">
                            <span className="text-sm text-gray-600">{ownerId}</span>
                          </td>
                          <td className="py-3 px-4">
                            <div>
                              <div className="font-medium">{alert.cageName || getCageName(alert.cageId)}</div>
                              <div className="text-xs text-muted-foreground">{alert.title}</div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            {alert.id.startsWith('calamity-') ? (
                              <span className="text-red-600 font-medium">{farm?.calamityStatus?.calamityType || 'Unknown'}</span>
                            ) : (
                              <span className="text-gray-400">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            {Math.round(farmArea > 1000 ? farmArea : farmArea * 10000).toLocaleString()}
                          </td>
                          <td className="py-3 px-4">{species}</td>
                          <td className="py-3 px-4">{fingerlings.toLocaleString()}</td>
                          <td className="py-3 px-4">
                            {priceDamage > 0 ? (
                              <span className="font-medium text-red-600">₱{priceDamage.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                            ) : (
                              <span className="text-gray-400">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <Badge
                              variant={
                                status === 'active'
                                  ? 'default'
                                  : status === 'maintenance'
                                  ? 'secondary'
                                  : 'outline'
                              }
                            >
                              {status}
                            </Badge>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex gap-2">
                              {alert.status === 'active' &&
                                alert.parameter === 'culture_unit_validation' &&
                                currentUser?.role === 'validator' && (
                                <>
                                  <Button
                                    size="sm"
                                    onClick={() => handleValidation(alert, true)}
                                  >
                                    <CheckCircle className="w-3 h-3 mr-1" />
                                    Approve
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="destructive"
                                    onClick={() => handleValidation(alert, false)}
                                  >
                                    <XCircle className="w-3 h-3 mr-1" />
                                    Reject
                                  </Button>
                                </>
                              )}
                              {alert.status === 'active' &&
                                alert.parameter !== 'culture_unit_validation' &&
                                !alert.id.startsWith('calamity-') &&
                                currentUser?.role === 'encoder' && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      size="sm"
                                      variant="default"
                                      onClick={() => handleResolve(alert.id)}
                                    >
                                      <CheckCircle className="w-3 h-3 mr-1" />
                                      Resolve
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Mark this alert as resolved after taking corrective action</TooltipContent>
                                </Tooltip>
                              )}
                              {cages.find(c => c.id === alert.cageId) && (
                                alert.id.startsWith('calamity-') ? (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Link to={`/farms/farm/${cages.find(c => c.id === alert.cageId)?.farmId}`}>
                                        <Button variant="outline" size="sm">View Farm</Button>
                                      </Link>
                                    </TooltipTrigger>
                                    <TooltipContent>Go to the farm detail page to update calamity status</TooltipContent>
                                  </Tooltip>
                                ) : (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Link to={`/cages/${alert.cageId}`}>
                                        <Button variant="outline" size="sm">View</Button>
                                      </Link>
                                    </TooltipTrigger>
                                    <TooltipContent>Open the culture unit detail page</TooltipContent>
                                  </Tooltip>
                                )
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
