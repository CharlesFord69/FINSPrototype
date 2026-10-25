import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import {
  getCageById,
  getWaterQualityByCage,
  getFishHealthByCage,
  getFeedingByCage,
  getProductionByCage,
  loadAlerts,
  updateCage,
  addRestockHistory,
  getCurrentUser,
  getRestockHistoryByCage,
} from '../lib/storage';
import { Cage, WaterQuality, FishHealth, FeedingRecord, Production, Alert, RestockHistory } from '../types';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { ArrowLeft, Droplets, Activity, Fish, TrendingUp, AlertTriangle, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';

export function CageDetail() {
  const { id } = useParams<{ id: string }>();
  const [cage, setCage] = useState<Cage | null>(null);
  const [waterQuality, setWaterQuality] = useState<WaterQuality[]>([]);
  const [fishHealth, setFishHealth] = useState<FishHealth[]>([]);
  const [feeding, setFeeding] = useState<FeedingRecord[]>([]);
  const [production, setProduction] = useState<Production[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [restockHistory, setRestockHistory] = useState<RestockHistory[]>([]);
  const [isRestockDialogOpen, setIsRestockDialogOpen] = useState(false);
  const [restockForm, setRestockForm] = useState({
    reason: 'harvest' as 'harvest' | 'calamity' | 'mortality' | 'other',
    reasonDetails: '',
    newPopulation: '',
    newStockingDate: new Date().toISOString().split('T')[0],
    newHarvestDate: '',
  });

  useEffect(() => {
    if (id) {
      const cageData = getCageById(id);
      setCage(cageData);

      if (cageData) {
        setWaterQuality(getWaterQualityByCage(id));
        setFishHealth(getFishHealthByCage(id));
        setFeeding(getFeedingByCage(id));
        setProduction(getProductionByCage(id));
        setAlerts(loadAlerts().filter((a) => a.cageId === id && a.status === 'active'));
        setRestockHistory(getRestockHistoryByCage(id));
      }
    }
  }, [id]);

  const handleRestockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const currentUser = getCurrentUser();

    if (!cage || !restockForm.newPopulation) {
      toast.error('Please fill in all required fields');
      return;
    }

    const newPop = parseInt(restockForm.newPopulation);

    // Create restock history record
    addRestockHistory({
      cageId: cage.id,
      timestamp: new Date().toISOString(),
      reason: restockForm.reason,
      reasonDetails: restockForm.reasonDetails,
      previousPopulation: cage.currentPopulation,
      newPopulation: newPop,
      newStockingDate: restockForm.newStockingDate,
      newHarvestDate: restockForm.newHarvestDate || undefined,
      recordedBy: currentUser?.username || 'Unknown',
    });

    // Update cage with new data
    updateCage(cage.id, {
      currentPopulation: newPop,
      stockingDate: restockForm.newStockingDate,
      harvestDate: restockForm.newHarvestDate || undefined,
    });

    // Refresh data
    const updatedCage = getCageById(cage.id);
    if (updatedCage) {
      setCage(updatedCage);
    }
    setRestockHistory(getRestockHistoryByCage(cage.id));

    toast.success('Cage/Pond restocked successfully');
    setIsRestockDialogOpen(false);
  };

  if (!cage) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-500 mb-4">Cage/Pond not found</p>
          <Link to="/farms">
            <Button variant="outline">Back to Farms</Button>
          </Link>
        </div>
      </div>
    );
  }

  const utilizationRate = (cage.currentPopulation / cage.capacity) * 100;

  // Prepare chart data
  const waterQualityChartData = waterQuality.slice(0, 14).reverse().map((wq, index) => ({
    date: new Date(wq.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    temp: parseFloat(wq.temperature.toFixed(1)),
    ph: parseFloat(wq.ph.toFixed(1)),
    oxygen: parseFloat(wq.dissolvedOxygen.toFixed(1)),
    key: `wq-${index}`, // Add unique key for each entry
  }));

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-blue-600 text-white py-6 px-4">
        <div className="max-w-7xl mx-auto">
          <Link to={`/farms/farm/${cage.farmId}`} className="inline-flex items-center gap-2 text-blue-100 hover:text-white mb-4">
            <ArrowLeft className="w-4 h-4" />
            Back to Farm
          </Link>
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-3xl mb-2">{cage.name}</h1>
              <p className="text-blue-100">{cage.species}</p>
            </div>
            <div className="flex gap-2">
              <Button
                onClick={() => setIsRestockDialogOpen(true)}
                size="lg"
                variant="outline"
                className="bg-white hover:bg-gray-50"
              >
                <RefreshCw className="h-5 w-5 mr-2" />
                Restock
              </Button>
              <Badge variant={cage.status === 'active' ? 'default' : 'secondary'} className="text-lg">
                {cage.status}
              </Badge>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Alerts */}
        {alerts.length > 0 && (
          <Card className="mb-6 border-orange-200 bg-orange-50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-orange-900">
                <AlertTriangle className="h-5 w-5" />
                Active Alerts ({alerts.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {alerts.map((alert) => (
                  <div key={alert.id} className="bg-white p-3 rounded-md">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge variant={alert.severity === 'critical' ? 'destructive' : 'secondary'}>
                        {alert.severity}
                      </Badge>
                      <span className="text-sm text-gray-500">
                        {new Date(alert.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-sm">{alert.message}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Overview Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Population</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-lg">{cage.currentPopulation.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground">of {cage.capacity.toLocaleString()} capacity</p>
              {cage.estimatedLivestockCount !== undefined && (
                <p className="text-xs text-green-600 mt-1">
                  Est. harvest: {cage.estimatedLivestockCount.toLocaleString()}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Capacity Utilization</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-lg">{utilizationRate.toFixed(1)}%</p>
              <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                <div
                  className={`h-2 rounded-full ${
                    utilizationRate > 90 ? 'bg-red-500' : utilizationRate > 75 ? 'bg-yellow-500' : 'bg-green-500'
                  }`}
                  style={{ width: `${Math.min(utilizationRate, 100)}%` }}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Stocking & Harvest</CardTitle>
            </CardHeader>
            <CardContent>
              {cage.stockingDate && (
                <p className="text-xs text-gray-600">
                  Stocked: {new Date(cage.stockingDate).toLocaleDateString()}
                </p>
              )}
              {cage.harvestDate && (
                <p className="text-xs text-gray-600">
                  Harvest: {new Date(cage.harvestDate).toLocaleDateString()}
                </p>
              )}
              {cage.currentPH !== undefined && (
                <p className="text-xs text-gray-600 mt-2">pH: {cage.currentPH.toFixed(1)}</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Dimensions</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-lg">
                {cage.dimensions.length} × {cage.dimensions.width} × {cage.dimensions.depth}m
              </p>
              <p className="text-xs text-muted-foreground">L × W × D</p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="water-quality" className="space-y-6">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="water-quality">Water Quality</TabsTrigger>
            <TabsTrigger value="fish-health">Fish Health</TabsTrigger>
            <TabsTrigger value="feeding">Feeding</TabsTrigger>
            <TabsTrigger value="production">Production</TabsTrigger>
            <TabsTrigger value="restock-history">Restock History</TabsTrigger>
          </TabsList>

          <TabsContent value="water-quality">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Water Quality Monitoring</CardTitle>
                  <Link to={`/data-entry?type=water-quality&cageId=${cage.id}`}>
                    <Button size="sm">
                      <Droplets className="w-4 h-4 mr-2" />
                      Add Record
                    </Button>
                  </Link>
                </div>
              </CardHeader>
              <CardContent>
                {waterQualityChartData.length > 0 && (
                  <div className="mb-6">
                    <h3 className="text-sm font-medium mb-4">14-Day Trend</h3>
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart data={waterQualityChartData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="date" />
                        <YAxis />
                        <Tooltip />
                        <Legend />
                        <Line type="monotone" dataKey="temp" stroke="#ef4444" name="Temperature (°C)" />
                        <Line type="monotone" dataKey="ph" stroke="#3b82f6" name="pH" />
                        <Line type="monotone" dataKey="oxygen" stroke="#10b981" name="Oxygen (mg/L)" />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}

                <div className="space-y-3">
                  {waterQuality.slice(0, 5).map((wq) => (
                    <div key={wq.id} className="p-4 bg-gray-50 rounded-lg">
                      <p className="text-sm text-gray-500 mb-2">
                        {new Date(wq.timestamp).toLocaleString()} - {wq.recordedBy}
                      </p>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                        <div>
                          <span className="text-gray-600">Temperature:</span> {wq.temperature.toFixed(1)}°C
                        </div>
                        <div>
                          <span className="text-gray-600">pH:</span> {wq.ph.toFixed(1)}
                        </div>
                        <div>
                          <span className="text-gray-600">DO:</span> {wq.dissolvedOxygen.toFixed(1)} mg/L
                        </div>
                        <div>
                          <span className="text-gray-600">Ammonia:</span> {wq.ammonia.toFixed(2)} mg/L
                        </div>
                        <div>
                          <span className="text-gray-600">Salinity:</span> {wq.salinity.toFixed(1)} ppt
                        </div>
                        <div>
                          <span className="text-gray-600">Turbidity:</span> {wq.turbidity.toFixed(1)} NTU
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="fish-health">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Fish Health Observations</CardTitle>
                  <Link to={`/data-entry?type=fish-health&cageId=${cage.id}`}>
                    <Button size="sm">
                      <Activity className="w-4 h-4 mr-2" />
                      Add Observation
                    </Button>
                  </Link>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {fishHealth.slice(0, 10).map((fh) => (
                    <div key={fh.id} className="p-4 bg-gray-50 rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-sm text-gray-500">
                          {new Date(fh.timestamp).toLocaleString()} - {fh.recordedBy}
                        </p>
                        <div className="flex gap-2">
                          <Badge variant="outline">{fh.observationType}</Badge>
                          <Badge
                            variant={
                              fh.healthStatus === 'excellent' || fh.healthStatus === 'good'
                                ? 'default'
                                : fh.healthStatus === 'fair'
                                ? 'secondary'
                                : 'destructive'
                            }
                          >
                            {fh.healthStatus}
                          </Badge>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                        <div>
                          <span className="text-gray-600">Mortality:</span> {fh.mortalityCount} fish
                        </div>
                        <div>
                          <span className="text-gray-600">Disease:</span> {fh.diseaseObserved || 'None'}
                        </div>
                        {fh.behaviorNotes && (
                          <div className="col-span-2">
                            <span className="text-gray-600">Behavior:</span> {fh.behaviorNotes}
                          </div>
                        )}
                        {fh.actionTaken && (
                          <div className="col-span-2">
                            <span className="text-gray-600">Action:</span> {fh.actionTaken}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="feeding">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Feeding Records</CardTitle>
                  <Link to={`/data-entry?type=feeding&cageId=${cage.id}`}>
                    <Button size="sm">
                      <Fish className="w-4 h-4 mr-2" />
                      Add Record
                    </Button>
                  </Link>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {feeding.slice(0, 10).map((f) => (
                    <div key={f.id} className="p-4 bg-gray-50 rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-sm text-gray-500">
                          {new Date(f.timestamp).toLocaleString()} - {f.recordedBy}
                        </p>
                        <Badge variant="outline">{f.feedingMethod}</Badge>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                        <div>
                          <span className="text-gray-600">Feed Type:</span> {f.feedType}
                        </div>
                        <div>
                          <span className="text-gray-600">Quantity:</span> {f.quantityKg.toFixed(1)} kg
                        </div>
                        <div>
                          <span className="text-gray-600">Duration:</span> {f.feedingDuration} min
                        </div>
                        <div>
                          <span className="text-gray-600">FCR:</span> {f.feedConversionRate.toFixed(2)}
                        </div>
                      </div>
                      {f.notes && (
                        <p className="text-sm text-gray-600 mt-2">
                          <span className="font-medium">Notes:</span> {f.notes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="production">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Production Data</CardTitle>
                  <Link to={`/data-entry?type=production&cageId=${cage.id}`}>
                    <Button size="sm">
                      <TrendingUp className="w-4 h-4 mr-2" />
                      Add Data
                    </Button>
                  </Link>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {production.slice(0, 10).map((p) => (
                    <div key={p.id} className="p-4 bg-gray-50 rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-sm text-gray-500">
                          {new Date(p.timestamp).toLocaleString()} - {p.recordedBy}
                        </p>
                        <Badge variant="outline">{p.measurementType}</Badge>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                        <div>
                          <span className="text-gray-600">Sample Size:</span> {p.sampleSize} fish
                        </div>
                        <div>
                          <span className="text-gray-600">Avg Weight:</span> {p.averageWeight}g
                        </div>
                        <div>
                          <span className="text-gray-600">Total Biomass:</span> {p.totalBiomass.toFixed(0)} kg
                        </div>
                        <div>
                          <span className="text-gray-600">Growth Rate:</span> {p.growthRate.toFixed(1)} g/day
                        </div>
                        <div>
                          <span className="text-gray-600">Survival:</span> {p.survivalRate.toFixed(1)}%
                        </div>
                      </div>
                      {p.notes && (
                        <p className="text-sm text-gray-600 mt-2">
                          <span className="font-medium">Notes:</span> {p.notes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="restock-history">
            <Card>
              <CardHeader>
                <CardTitle>Restock History</CardTitle>
              </CardHeader>
              <CardContent>
                {restockHistory.length > 0 ? (
                  <div className="space-y-4">
                    {restockHistory.map((history) => (
                      <div key={history.id} className="p-4 bg-gray-50 rounded-lg border-l-4 border-blue-500">
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-sm text-gray-500">
                            {new Date(history.timestamp).toLocaleString()} - {history.recordedBy}
                          </p>
                          <Badge variant={
                            history.reason === 'harvest' ? 'default' :
                            history.reason === 'calamity' ? 'destructive' :
                            'secondary'
                          }>
                            {history.reason}
                          </Badge>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                          <div>
                            <span className="text-gray-600">Previous Population:</span>{' '}
                            {history.previousPopulation.toLocaleString()}
                          </div>
                          <div>
                            <span className="text-gray-600">New Population:</span>{' '}
                            {history.newPopulation.toLocaleString()}
                          </div>
                          <div>
                            <span className="text-gray-600">New Stocking Date:</span>{' '}
                            {new Date(history.newStockingDate).toLocaleDateString()}
                          </div>
                          {history.newHarvestDate && (
                            <div>
                              <span className="text-gray-600">New Harvest Date:</span>{' '}
                              {new Date(history.newHarvestDate).toLocaleDateString()}
                            </div>
                          )}
                          {history.reasonDetails && (
                            <div className="col-span-2 md:col-span-3">
                              <span className="text-gray-600">Details:</span> {history.reasonDetails}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-center text-gray-500 py-8">
                    No restock history yet. Click the "Restock" button to record the first restock.
                  </p>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Restock Dialog */}
      <Dialog open={isRestockDialogOpen} onOpenChange={setIsRestockDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Restock Cage/Pond</DialogTitle>
            <DialogDescription>
              Record a restock event for {cage.name}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleRestockSubmit}>
            <div className="grid gap-4 py-4">
              <div>
                <Label htmlFor="reason">
                  Reason for Restock <span className="text-red-500">*</span>
                </Label>
                <Select
                  value={restockForm.reason}
                  onValueChange={(value) =>
                    setRestockForm({ ...restockForm, reason: value as any })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="harvest">After Harvest</SelectItem>
                    <SelectItem value="calamity">Due to Calamity</SelectItem>
                    <SelectItem value="mortality">High Mortality</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="reasonDetails">Additional Details</Label>
                <Input
                  id="reasonDetails"
                  value={restockForm.reasonDetails}
                  onChange={(e) =>
                    setRestockForm({ ...restockForm, reasonDetails: e.target.value })
                  }
                  placeholder="Optional description"
                />
              </div>

              <div>
                <Label htmlFor="newPopulation">
                  New Population Count <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="newPopulation"
                  type="number"
                  value={restockForm.newPopulation}
                  onChange={(e) =>
                    setRestockForm({ ...restockForm, newPopulation: e.target.value })
                  }
                  placeholder="e.g., 50000"
                  required
                />
              </div>

              <div>
                <Label htmlFor="newStockingDate">
                  New Stocking Date <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="newStockingDate"
                  type="date"
                  value={restockForm.newStockingDate}
                  onChange={(e) =>
                    setRestockForm({ ...restockForm, newStockingDate: e.target.value })
                  }
                  required
                />
              </div>

              <div>
                <Label htmlFor="newHarvestDate">Expected Harvest Date</Label>
                <Input
                  id="newHarvestDate"
                  type="date"
                  value={restockForm.newHarvestDate}
                  onChange={(e) =>
                    setRestockForm({ ...restockForm, newHarvestDate: e.target.value })
                  }
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsRestockDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Record Restock</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}