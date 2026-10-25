import { useState, useEffect } from 'react';
import { Link } from 'react-router';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { loadAlerts, updateAlert, loadCages, getCurrentUser, loadFarms } from '../lib/storage';
import { Alert, Cage, Farm } from '../types';
import { AlertTriangle, CheckCircle, XCircle } from 'lucide-react';
import { toast } from 'sonner';

export function Alerts() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [cages, setCages] = useState<Cage[]>([]);
  const [filter, setFilter] = useState<'all' | 'active' | 'acknowledged' | 'resolved'>('active');
  const [severityFilter, setSeverityFilter] = useState<'all' | 'critical' | 'high' | 'medium' | 'low'>('all');
  const currentUser = getCurrentUser();

  useEffect(() => {
    loadAlertsData();
    setCages(loadCages());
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

        {/* Alerts List */}
        <div className="space-y-4">
          {filteredAlerts.map((alert) => (
            <Card
              key={alert.id}
              className={
                alert.severity === 'critical'
                  ? 'border-red-200 bg-red-50'
                  : alert.severity === 'high'
                  ? 'border-orange-200 bg-orange-50'
                  : ''
              }
            >
              <CardContent className="pt-6">
                <div className="flex items-start gap-4">
                  <div className="text-3xl">{getTypeIcon(alert.type)}</div>
                  <div className="flex-1">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <Badge variant="outline">{alert.cageName || getCageName(alert.cageId)}</Badge>
                          <Badge variant={getSeverityColor(alert.severity)}>{alert.severity}</Badge>
                          <Badge variant="secondary">{alert.type.replace('_', ' ')}</Badge>
                          {alert.status !== 'active' && (
                            <Badge variant="outline">{alert.status}</Badge>
                          )}
                        </div>
                        <h3 className="text-lg font-semibold mb-1">{alert.title || alert.message}</h3>
                        <p className="text-sm text-gray-600">
                          {new Date(alert.timestamp).toLocaleString()}
                        </p>
                      </div>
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
                              View Details
                            </Button>
                          </Link>
                        )
                      )}
                    </div>

                    {alert.message && (
                      <p className="text-sm mb-3">{alert.message}</p>
                    )}

                    {(alert.parameter || alert.value || alert.threshold) && (
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm mt-3 mb-3">
                        {alert.parameter && (
                          <div>
                            <span className="text-gray-600">Parameter:</span> {alert.parameter}
                          </div>
                        )}
                        {alert.value && (
                          <div>
                            <span className="text-gray-600">Value:</span> {alert.value}
                          </div>
                        )}
                        {alert.threshold && (
                          <div>
                            <span className="text-gray-600">Threshold:</span> {alert.threshold}
                          </div>
                        )}
                        {alert.acknowledgedBy && (
                          <div>
                            <span className="text-gray-600">Acknowledged by:</span> {alert.acknowledgedBy}
                          </div>
                        )}
                      </div>
                    )}

                    {alert.status === 'active' && (
                      <div className="mt-3">
                        {alert.id.startsWith('calamity-') ? (
                          <p className="text-sm text-orange-600 italic">
                            To resolve this alert, update the calamity status of the farm in the Farm Details page.
                          </p>
                        ) : (
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleAcknowledge(alert.id)}
                              className="gap-1"
                            >
                              <CheckCircle className="w-4 h-4" />
                              Acknowledge
                            </Button>
                            <Button
                              size="sm"
                              variant="default"
                              onClick={() => handleResolve(alert.id)}
                              className="gap-1"
                            >
                              <XCircle className="w-4 h-4" />
                              Resolve
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}

          {filteredAlerts.length === 0 && (
            <Card>
              <CardContent className="py-12 text-center">
                <AlertTriangle className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500">No alerts found matching your criteria</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
