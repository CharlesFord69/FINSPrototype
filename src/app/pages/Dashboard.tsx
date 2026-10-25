import { useState, useEffect } from 'react';
import { Link } from 'react-router';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import {
  loadCages,
  loadProduction,
  getCurrentUser,
} from '../lib/storage';
import { Cage } from '../types';
import {
  Database,
  Fish,
  Package,
} from 'lucide-react';

export function Dashboard() {
  const [cages, setCages] = useState<Cage[]>([]);
  const [stats, setStats] = useState({
    totalCages: 0,
    activeCages: 0,
    availableHarvest: 0,
    totalHarvest: 0,
  });

  useEffect(() => {
    const currentUser = getCurrentUser();
    const allCages = loadCages();
    const productionData = loadProduction();

    // Filter cages based on user role
    let cagesData = allCages;
    if (currentUser?.role === 'user') {
      // Regular users only see cages from their assigned farms
      cagesData = allCages.filter(cage =>
        currentUser.assignedFarmIds.includes(cage.farmId)
      );
    }

    setCages(cagesData);

    const activeCages = cagesData.filter((c) => c.status === 'active');
    const availableHarvest = cagesData.reduce((sum, c) => sum + c.currentPopulation, 0);

    // Calculate total harvest from production records for visible cages
    const visibleCageIds = new Set(cagesData.map(c => c.id));
    const totalHarvest = productionData
      .filter(p => visibleCageIds.has(p.cageId))
      .reduce((sum, p) => {
        return sum + (p.harvestWeight || 0);
      }, 0);

    setStats({
      totalCages: cagesData.length,
      activeCages: activeCages.length,
      availableHarvest,
      totalHarvest,
    });
  }, []);

  return (
    <div className="bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white py-8 px-4">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-4xl mb-2">Dashboard</h1>
          <p className="text-blue-100">Real-time monitoring overview</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm">Total Culture Units</CardTitle>
              <Database className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl">{stats.totalCages}</div>
              <p className="text-xs text-muted-foreground mt-1">
                {stats.activeCages} active
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm">Available Harvest</CardTitle>
              <Fish className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl">{stats.availableHarvest.toLocaleString()}</div>
              <p className="text-xs text-muted-foreground mt-1">
                Across all facilities
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm">Total Harvest</CardTitle>
              <Package className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl">{stats.totalHarvest.toLocaleString()}</div>
              <p className="text-xs text-muted-foreground mt-1">
                From production records
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Cages Overview */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Culture Units Overview</CardTitle>
              <Link to="/ponds-cages-management">
                <Button variant="outline" size="sm">
                  View All
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {cages.map((cage) => {
                const utilizationRate = (cage.currentPopulation / cage.capacity) * 100;

                return (
                  <Link
                    key={cage.id}
                    to={`/cages/${cage.id}`}
                    className="block p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <h3 className="font-semibold">{cage.name}</h3>
                        <p className="text-sm text-muted-foreground">{cage.location}</p>
                      </div>
                      <Badge variant={cage.type === 'cage' ? 'default' : 'secondary'}>
                        {cage.type}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-muted-foreground">Species:</span>
                        <p>{cage.species}</p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Population:</span>
                        <p>{cage.currentPopulation.toLocaleString()}</p>
                      </div>
                      <div className="col-span-2">
                        <span className="text-muted-foreground">Capacity:</span>
                        <div className="flex items-center gap-2 mt-1">
                          <div className="flex-1 bg-gray-200 rounded-full h-2">
                            <div
                              className={`h-2 rounded-full ${
                                utilizationRate > 90
                                  ? 'bg-red-500'
                                  : utilizationRate > 75
                                  ? 'bg-yellow-500'
                                  : 'bg-green-500'
                              }`}
                              style={{ width: `${Math.min(utilizationRate, 100)}%` }}
                            />
                          </div>
                          <span className="text-sm">{utilizationRate.toFixed(1)}%</span>
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}