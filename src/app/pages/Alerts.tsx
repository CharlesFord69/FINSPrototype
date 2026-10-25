import { useState, useEffect } from 'react';
import { Link } from 'react-router';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { loadAlerts, updateAlert, loadCages, getCurrentUser, loadFarms, loadFishSpecies } from '../lib/storage';
import { Alert, Cage, Farm, FishSpecies } from '../types';
import { AlertTriangle, CheckCircle, XCircle } from 'lucide-react';
import { toast } from 'sonner';

export function Alerts() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [cages, setCages] = useState<Cage[]>([]);
  const [farms, setFarms] = useState<Farm[]>([]);
  const [fishSpecies, setFishSpecies] = useState<FishSpecies[]>([]);
  const [filter, setFilter] = useState<'all' | 'active' | 'acknowledged' | 'resolved'>('active');
  const [severityFilter, setSeverityFilter] = useState<'all' | 'critical' | 'high' | 'medium' | 'low'>('all');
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
    if (currentUser?.role === 'user') {
      // Users see only alerts for cages in their assigned farms
      const userCages = allCages.filter(cage => currentUser.assignedFarmIds.includes(cage.farmId));
      const userCageIds = new Set(userCages.map(c => c.id));
      setAlerts(combinedAlerts.filter(alert => userCageIds.has(alert.cageId)));
    } else {
      // Admins see all alerts
      setAlerts(combinedAlerts);
    }
  };

  const getCageName = (cageId: string): string => {
    const cage = cages.find(c => c.id === cageId);
    return cage?.name || 'Unknown Cage';
  };

  const filteredAlerts = alerts.filter((alert) => {
    const matchesStatus = filter === 'all' || alert.status === filter;
    const matchesSeverity = severityFilter === 'all' || alert.severity === severityFilter;
    return matchesStatus && matchesSeverity;
  }).sort((a, b) => {
    // Sort by severity first
    const severityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
    const severityDiff = severityOrder[a.severity] - severityOrder[b.severity];
    if (severityDiff !== 0) return severityDiff;
    
    // Then by timestamp (newest first)
    return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
  });

  const handleAcknowledge = (alertId: string) => {
    // Don't allow acknowledging calamity alerts (they're virtual)
    if (alertId.startsWith('calamity-')) {
      toast.error('Calamity alerts can only be resolved by updating the farm calamity status');
      return;
    }
    updateAlert(alertId, {
      status: 'acknowledged',
      acknowledgedBy: currentUser?.username || 'Current User',
      acknowledgedAt: new Date().toISOString(),
    });
    loadAlertsData();
    toast.success('Alert acknowledged');
  };

  const handleResolve = (alertId: string) => {
    // Don't allow resolving calamity alerts (they're virtual)
    if (alertId.startsWith('calamity-')) {
      toast.error('Calamity alerts can only be resolved by updating the farm calamity status');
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
    active: alerts.filter((a) => a.status === 'active').length,
    critical: alerts.filter((a) => a.severity === 'critical' && a.status === 'active').length,
    acknowledged: alerts.filter((a) => a.status === 'acknowledged').length,
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-blue-600 text-white py-8 px-4">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-4xl mb-2">Alert Management</h1>
          <p className="text-blue-100">Monitor and manage system alerts</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Total Alerts</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl">{stats.total}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Active Alerts</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl text-orange-600">{stats.active}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Critical Alerts</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl text-red-600">{stats.critical}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Acknowledged</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl text-blue-600">{stats.acknowledged}</div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card className="mb-6">
          <CardContent className="pt-6">
            <div className="flex flex-wrap gap-4">
              <div>
                <label className="text-sm text-gray-600 mr-2">Status:</label>
                <select
                  value={filter}
                  onChange={(e) => setFilter(e.target.value as any)}
                  className="px-3 py-2 border rounded-md bg-white"
                >
                  <option value="all">All Status</option>
                  <option value="active">Active</option>
                  <option value="acknowledged">Acknowledged</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
              <div>
                <label className="text-sm text-gray-600 mr-2">Severity:</label>
                <select
                  value={severityFilter}
                  onChange={(e) => setSeverityFilter(e.target.value as any)}
                  className="px-3 py-2 border rounded-md bg-white"
                >
                  <option value="all">All Severity</option>
                  <option value="critical">Critical</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
            </div>
          </CardContent>
        </Card>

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
                      <th className="text-left py-3 px-4 font-semibold">Calamity Type</th>
                      <th className="text-left py-3 px-4 font-semibold">Area (sqm)</th>
                      <th className="text-left py-3 px-4 font-semibold">Species</th>
                      <th className="text-left py-3 px-4 font-semibold"># of Fingerlings Affected</th>
                      <th className="text-left py-3 px-4 font-semibold">Price Damage</th>
                      <th className="text-left py-3 px-4 font-semibold">Remarks</th>
                      <th className="text-left py-3 px-4 font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAlerts.map((alert) => {
                      const cage = cages.find(c => c.id === alert.cageId);
                      const farm = cage ? farms.find(f => f.id === cage.farmId) : null;
                      const ownerName = farm?.manager || 'Unknown';
                      const ownerId = farm?.ownerId || `OID-${farm?.id.slice(0, 8)}`;
                      const farmArea = farm?.area || 0;
                      const species = cage?.species || 'Unknown';
                      const fingerlings = cage?.currentPopulation || 0;
                      const status = cage?.status || 'inactive';

                      // Calculate price damage
                      let priceDamage = 0;
                      if (cage?.stockingDate) {
                        const speciesData = fishSpecies.find(s => s.name.toLowerCase() === cage.species.toLowerCase());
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
                              {alert.status === 'active' && !alert.id.startsWith('calamity-') && (
                                <>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleAcknowledge(alert.id)}
                                  >
                                    <CheckCircle className="w-3 h-3" />
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="default"
                                    onClick={() => handleResolve(alert.id)}
                                  >
                                    <XCircle className="w-3 h-3" />
                                  </Button>
                                </>
                              )}
                              {cages.find(c => c.id === alert.cageId) && (
                                alert.id.startsWith('calamity-') ? (
                                  <Link to={`/farms/farm/${cages.find(c => c.id === alert.cageId)?.farmId}`}>
                                    <Button variant="outline" size="sm">
                                      View Farm
                                    </Button>
                                  </Link>
                                ) : (
                                  <Link to={`/cages/${alert.cageId}`}>
                                    <Button variant="outline" size="sm">
                                      View
                                    </Button>
                                  </Link>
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
