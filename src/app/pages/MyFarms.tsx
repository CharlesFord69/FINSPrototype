import { useState, useEffect } from 'react';
import { Link } from 'react-router';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { getCurrentUser, loadFarms, getCagesByFarm } from '../lib/storage';
import { Farm } from '../types';
import { Warehouse, ChevronRight } from 'lucide-react';

export function MyFarms() {
  const [farms, setFarms] = useState<Farm[]>([]);

  useEffect(() => {
    const currentUser = getCurrentUser();
    if (currentUser && currentUser.role === 'user') {
      const allFarms = loadFarms();
      const myFarms = allFarms.filter((farm) =>
        currentUser.assignedFarmIds.includes(farm.id)
      );
      setFarms(myFarms);
    }
  }, []);

  return (
    <div className="bg-gray-50">
      <div className="bg-blue-600 text-white py-8 px-4">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-4xl mb-2">My Farms</h1>
          <p className="text-blue-100">Farms assigned to you</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8">
        {farms.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {farms.map((farm) => {
              const cageCount = getCagesByFarm(farm.id).length;

              return (
                <Link key={farm.id} to={`/farms/farm/${farm.id}`}>
                  <Card className="hover:shadow-lg transition-shadow cursor-pointer h-full">
                    <CardHeader>
                      <CardTitle className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Warehouse className="h-5 w-5 text-orange-500" />
                          {farm.name}
                        </div>
                        <ChevronRight className="h-5 w-5 text-gray-400" />
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <p className="text-sm text-gray-600">{farm.location}</p>
                      <div className="flex gap-2 flex-wrap">
                        <Badge variant="outline">Area: {Math.round(farm.area > 1000 ? farm.area : farm.area * 10000).toLocaleString()} sqm</Badge>
                        <Badge variant="secondary">{cageCount} Culture Units</Badge>
                      </div>
                      <p className="text-xs text-gray-500">Owner: {farm.manager}</p>
                      {farm.calamityStatus?.isAffected && (
                        <Badge variant="destructive" className="mt-2">
                          Calamity Affected
                        </Badge>
                      )}
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        ) : (
          <Card>
            <CardContent className="py-12 text-center text-gray-500">
              No farms have been assigned to you yet. Please contact your administrator.
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}