import React, { useState, useEffect } from 'react';
import { Link } from 'react-router';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import {
  loadCages,
  loadProduction,
  getCurrentUser,
  loadFarms,
  loadMunicipalities,
  loadProvinces,
} from '../lib/storage';
import { Cage, Farm, Municipality, Province } from '../types';
import {
  Database,
  Fish,
  Package,
  Search,
  ChevronRight,
  Home,
  Edit,
  Trash2,
  Waves,
  ArrowLeft,
  List,
  Grid,
} from 'lucide-react';

export function Dashboard() {
  const currentUser = getCurrentUser();
  const [cages, setCages] = useState<Cage[]>([]);
  const [farms, setFarms] = useState<Farm[]>([]);
  const [municipalities, setMunicipalities] = useState<Municipality[]>([]);
  const [provinces, setProvinces] = useState<Province[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [stats, setStats] = useState({
    totalCages: 0,
    activeCages: 0,
    availableHarvest: 0,
    totalHarvest: 0,
  });

  // Navigation state
  const [selectedProvince, setSelectedProvince] = useState<string | null>(null);
  const [selectedMunicipality, setSelectedMunicipality] = useState<string | null>(null);
  const [selectedOwner, setSelectedOwner] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'drill-down' | 'table'>('drill-down');

  useEffect(() => {
    const currentUser = getCurrentUser();
    const allCages = loadCages();
    const productionData = loadProduction();
    const farmsData = loadFarms();
    const municipalitiesData = loadMunicipalities();
    const provincesData = loadProvinces();

    // Filter cages based on user role
    let cagesData = allCages;
    if (currentUser?.role === 'user') {
      // Regular users only see cages from their assigned farms
      cagesData = allCages.filter(cage =>
        currentUser.assignedFarmIds.includes(cage.farmId)
      );
    }

    setCages(cagesData);
    setFarms(farmsData);
    setMunicipalities(municipalitiesData);
    setProvinces(provincesData);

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

  // Navigation handlers
  const handleProvinceClick = (provinceName: string) => {
    setSelectedProvince(provinceName);
    setSelectedMunicipality(null);
    setSelectedOwner(null);
  };

  const handleMunicipalityClick = (municipalityName: string) => {
    setSelectedMunicipality(municipalityName);
    setSelectedOwner(null);
  };

  const handleOwnerClick = (ownerName: string) => {
    setSelectedOwner(ownerName);
  };

  const handleBackToProvinces = () => {
    setSelectedProvince(null);
    setSelectedMunicipality(null);
    setSelectedOwner(null);
  };

  const handleBackToMunicipalities = () => {
    setSelectedMunicipality(null);
    setSelectedOwner(null);
  };

  const handleBackToOwners = () => {
    setSelectedOwner(null);
  };

  const getLocationInfo = (cage: Cage) => {
    const farm = farms.find(f => f.id === cage.farmId);
    if (!farm) return { farm: 'Unknown', municipality: 'Unknown', province: 'Unknown' };

    const municipality = municipalities.find(m => m.id === farm.municipalityId);
    if (!municipality) return { farm: farm.name, municipality: 'Unknown', province: 'Unknown' };

    const province = provinces.find(p => p.id === municipality.provinceId);
    return {
      farm: farm.name,
      municipality: municipality.name,
      province: province?.name || 'Unknown'
    };
  };

  const filteredCages = cages.filter((cage) => {
    const locationInfo = getLocationInfo(cage);
    const matchesSearch = searchTerm === '' ||
                         cage.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         cage.species.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         locationInfo.province.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         locationInfo.municipality.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         locationInfo.farm.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesSearch;
  });

  // Group cages by Province > Municipality > Owner
  const groupedData = React.useMemo(() => {
    const groups: Record<string, Record<string, Record<string, Cage[]>>> = {};

    filteredCages.forEach((cage) => {
      const farm = farms.find(f => f.id === cage.farmId);
      if (!farm) return;

      const municipality = municipalities.find(m => m.id === farm.municipalityId);
      if (!municipality) return;

      const province = provinces.find(p => p.id === municipality.provinceId);
      if (!province) return;

      const provinceName = province.name;
      const municipalityName = municipality.name;
      const ownerName = farm.manager;

      if (!groups[provinceName]) groups[provinceName] = {};
      if (!groups[provinceName][municipalityName]) groups[provinceName][municipalityName] = {};
      if (!groups[provinceName][municipalityName][ownerName]) groups[provinceName][municipalityName][ownerName] = [];

      groups[provinceName][municipalityName][ownerName].push(cage);
    });

    return groups;
  }, [filteredCages, farms, municipalities, provinces]);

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

        {/* Search */}
        <Card className="mb-6">
          <CardContent className="pt-6">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search by name, province, municipality, farm, or species..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </CardContent>
        </Card>

        {/* Culture Units Overview */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {/* Back Button - only in drill-down mode */}
                {viewMode === 'drill-down' && selectedProvince && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (selectedOwner) {
                        handleBackToOwners();
                      } else if (selectedMunicipality) {
                        handleBackToMunicipalities();
                      } else {
                        handleBackToProvinces();
                      }
                    }}
                  >
                    <ArrowLeft className="h-4 w-4 mr-1" />
                    Back
                  </Button>
                )}
                <CardTitle>Culture Units Overview</CardTitle>
              </div>
              <div className="flex items-center gap-4">
                {/* View Mode Toggle */}
                <div className="flex items-center gap-2 border rounded-lg p-1">
                  <Button
                    variant={viewMode === 'drill-down' ? 'default' : 'ghost'}
                    size="sm"
                    onClick={() => setViewMode('drill-down')}
                  >
                    <Grid className="h-4 w-4 mr-1" />
                    Drill-down
                  </Button>
                  <Button
                    variant={viewMode === 'table' ? 'default' : 'ghost'}
                    size="sm"
                    onClick={() => setViewMode('table')}
                  >
                    <List className="h-4 w-4 mr-1" />
                    Table
                  </Button>
                </div>
                {/* Navigation Label - only in drill-down mode */}
                {viewMode === 'drill-down' && (
                  <>
                    {!selectedProvince && (
                      <div className="flex items-center gap-2 text-blue-600">
                        <Home className="h-4 w-4" />
                        <span className="font-semibold">Provinces</span>
                      </div>
                    )}
                    {selectedProvince && !selectedMunicipality && (
                      <div className="flex items-center gap-2 text-blue-600">
                        <Home className="h-4 w-4" />
                        <span className="font-semibold">{selectedProvince}</span>
                      </div>
                    )}
                    {selectedMunicipality && !selectedOwner && (
                      <div className="flex items-center gap-2 text-blue-600">
                        <Home className="h-4 w-4" />
                        <span className="font-semibold">{selectedMunicipality}</span>
                      </div>
                    )}
                    {selectedOwner && (
                      <div className="flex items-center gap-2 text-blue-600">
                        <Home className="h-4 w-4" />
                        <span className="font-semibold">{selectedOwner}</span>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {filteredCages.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Waves className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No cages or ponds found</p>
              </div>
            ) : viewMode === 'table' ? (
              /* Table View */
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-3 px-4 font-semibold">Owner</th>
                      <th className="text-left py-3 px-4 font-semibold">Culture Unit</th>
                      <th className="text-left py-3 px-4 font-semibold">Area (sqm)</th>
                      <th className="text-left py-3 px-4 font-semibold">Species</th>
                      <th className="text-left py-3 px-4 font-semibold"># of Fingerlings</th>
                      <th className="text-left py-3 px-4 font-semibold">Remarks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCages.map((cage) => {
                      const farm = farms.find(f => f.id === cage.farmId);
                      const ownerName = farm?.manager || 'Unknown';
                      const farmArea = farm?.area || 0;

                      return (
                        <tr key={cage.id} className="border-b hover:bg-gray-50">
                          <td className="py-3 px-4">{ownerName}</td>
                          <td className="py-3 px-4">
                            <div>
                              <div className="font-medium">{cage.name}</div>
                              <div className="text-xs text-muted-foreground">{cage.location}</div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            {Math.round(farmArea > 1000 ? farmArea : farmArea * 10000).toLocaleString()}
                          </td>
                          <td className="py-3 px-4">{cage.species}</td>
                          <td className="py-3 px-4">{cage.currentPopulation.toLocaleString()}</td>
                          <td className="py-3 px-4">
                            <Badge
                              variant={
                                cage.status === 'active'
                                  ? 'default'
                                  : cage.status === 'maintenance'
                                  ? 'secondary'
                                  : 'outline'
                              }
                            >
                              {cage.status}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Province Level */}
                {!selectedProvince && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {provinces.map((province) => {
                      const provinceName = province.name;
                      const municipalities = groupedData[provinceName] || {};
                      const totalUnits = Object.values(municipalities).reduce(
                        (sum, owners) => sum + Object.values(owners).reduce((s, cages) => s + cages.length, 0),
                        0
                      );
                      const municipalityCount = Object.keys(municipalities).length;

                      return (
                        <div
                          key={province.id}
                          className="border-2 border-blue-500 rounded-lg p-4 hover:shadow-lg transition-shadow cursor-pointer"
                          onClick={() => handleProvinceClick(provinceName)}
                        >
                          <div className="flex items-center justify-between mb-3">
                            <h3 className="text-lg font-semibold text-blue-900">{provinceName}</h3>
                            <ChevronRight className="h-5 w-5 text-gray-400" />
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {totalUnits} Culture {totalUnits === 1 ? 'Unit' : 'Units'}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {municipalityCount} {municipalityCount === 1 ? 'Municipality' : 'Municipalities'}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Municipality Level */}
                {selectedProvince && !selectedMunicipality && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {municipalities
                      .filter((mun) => {
                        const prov = provinces.find(p => p.id === mun.provinceId);
                        return prov?.name === selectedProvince;
                      })
                      .map((municipality) => {
                        const municipalityName = municipality.name;
                        const owners = groupedData[selectedProvince]?.[municipalityName] || {};
                        const totalUnits = Object.values(owners).reduce((sum, cages) => sum + cages.length, 0);
                        const ownerCount = Object.keys(owners).length;

                        return (
                          <div
                            key={municipality.id}
                            className="border-2 border-green-500 rounded-lg p-4 hover:shadow-lg transition-shadow cursor-pointer"
                            onClick={() => handleMunicipalityClick(municipalityName)}
                          >
                            <div className="flex items-center justify-between mb-3">
                              <h3 className="text-lg font-semibold text-green-900">{municipalityName}</h3>
                              <ChevronRight className="h-5 w-5 text-gray-400" />
                            </div>
                            <p className="text-sm text-muted-foreground">
                              {totalUnits} Culture {totalUnits === 1 ? 'Unit' : 'Units'}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {ownerCount} {ownerCount === 1 ? 'Owner' : 'Owners'}
                            </p>
                          </div>
                        );
                      })}
                  </div>
                )}

                {/* Owner Level */}
                {selectedProvince && selectedMunicipality && !selectedOwner && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {farms
                      .filter((farm) => {
                        const mun = municipalities.find(m => m.id === farm.municipalityId);
                        const prov = provinces.find(p => p.id === mun?.provinceId);
                        return prov?.name === selectedProvince && mun?.name === selectedMunicipality;
                      })
                      .map((farm) => {
                        const ownerName = farm.manager;
                        const cages = groupedData[selectedProvince]?.[selectedMunicipality]?.[ownerName] || [];

                        return (
                          <div
                            key={farm.id}
                            className="border-2 border-orange-500 rounded-lg p-4 hover:shadow-lg transition-shadow cursor-pointer"
                            onClick={() => handleOwnerClick(ownerName)}
                          >
                            <div className="flex items-center justify-between mb-3">
                              <h3 className="text-lg font-semibold text-orange-900">{ownerName}</h3>
                              <ChevronRight className="h-5 w-5 text-gray-400" />
                            </div>
                            <p className="text-sm text-muted-foreground">
                              {cages.length} Culture {cages.length === 1 ? 'Unit' : 'Units'}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              Farm: {farm.name}
                            </p>
                          </div>
                        );
                      })}
                  </div>
                )}

                {/* Culture Units Level */}
                {selectedProvince && selectedMunicipality && selectedOwner && (
                  <>
                    {(!groupedData[selectedProvince]?.[selectedMunicipality]?.[selectedOwner] ||
                      groupedData[selectedProvince][selectedMunicipality][selectedOwner].length === 0) ? (
                      <div className="text-center py-12 text-muted-foreground">
                        <Waves className="h-12 w-12 mx-auto mb-4 opacity-50" />
                        <p>No culture units found for this owner</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {groupedData[selectedProvince][selectedMunicipality][selectedOwner].map((cage) => {
                          const utilizationRate = (cage.currentPopulation / cage.capacity) * 100;
                          return (
                            <Card key={cage.id} className="hover:shadow-md transition-shadow">
                              <CardHeader>
                                <CardTitle className="flex items-center justify-between">
                                  <div>
                                    <h5 className="font-semibold">{cage.name}</h5>
                                    <p className="text-xs text-muted-foreground font-normal">{cage.species}</p>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <Badge variant={cage.type === 'cage' ? 'default' : 'secondary'} className="text-xs">
                                      {cage.type}
                                    </Badge>
                                  </div>
                                </CardTitle>
                              </CardHeader>
                              <CardContent className="space-y-3">
                                <div className="flex items-center justify-between">
                                  <Badge
                                    variant={
                                      cage.status === 'active'
                                        ? 'default'
                                        : cage.status === 'maintenance'
                                        ? 'secondary'
                                        : 'outline'
                                    }
                                    className="text-xs"
                                  >
                                    {cage.status}
                                  </Badge>
                                  <span className="text-xs text-muted-foreground capitalize">{cage.waterType}</span>
                                </div>

                                <div className="grid grid-cols-2 gap-2 text-sm">
                                  <div>
                                    <span className="text-muted-foreground">Population:</span>
                                    <p className="font-medium">{cage.currentPopulation.toLocaleString()}</p>
                                  </div>
                                  <div>
                                    <span className="text-muted-foreground">Capacity:</span>
                                    <p className="font-medium">{cage.capacity.toLocaleString()}</p>
                                  </div>
                                </div>

                                <div>
                                  <div className="flex items-center justify-between mb-1">
                                    <span className="text-xs text-muted-foreground">Utilization</span>
                                    <span className="text-xs font-medium">{utilizationRate.toFixed(1)}%</span>
                                  </div>
                                  <div className="w-full bg-gray-200 rounded-full h-2">
                                    <div
                                      className={`h-2 rounded-full transition-all ${
                                        utilizationRate > 90
                                          ? 'bg-red-500'
                                          : utilizationRate > 75
                                          ? 'bg-yellow-500'
                                          : 'bg-green-500'
                                      }`}
                                      style={{ width: `${Math.min(utilizationRate, 100)}%` }}
                                    />
                                  </div>
                                </div>
                              </CardContent>
                            </Card>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}