import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import { loadCages, saveCages, loadFarms, loadFishSpecies, getCurrentUser, loadMunicipalities, loadProvinces } from '../lib/storage';
import { Cage, Farm, FishSpecies, Municipality, Province } from '../types';
import { Plus, Edit, Trash2, Waves, Search } from 'lucide-react';
import { toast } from 'sonner';

export function PondsCagesManagement() {
  const currentUser = getCurrentUser();
  const [cages, setCages] = useState<Cage[]>([]);
  const [farms, setFarms] = useState<Farm[]>([]);
  const [municipalities, setMunicipalities] = useState<Municipality[]>([]);
  const [provinces, setProvinces] = useState<Province[]>([]);
  const [fishSpecies, setFishSpecies] = useState<FishSpecies[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'cage' | 'pond'>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'maintenance' | 'inactive'>('all');
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingCage, setEditingCage] = useState<Cage | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    type: 'pond' as 'cage' | 'pond',
    farmId: '',
    capacity: '',
    currentPopulation: '',
    speciesId: '',
    waterType: 'freshwater' as 'saltwater' | 'freshwater',
    status: 'active' as 'active' | 'maintenance' | 'inactive',
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = () => {
    const cagesData = loadCages();
    const farmsData = loadFarms();
    const municipalitiesData = loadMunicipalities();
    const provincesData = loadProvinces();
    const speciesData = loadFishSpecies();
    setCages(cagesData);
    setFarms(farmsData);
    setMunicipalities(municipalitiesData);
    setProvinces(provincesData);
    setFishSpecies(speciesData);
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

  const resetForm = () => {
    setFormData({
      name: '',
      type: 'pond',
      farmId: '',
      capacity: '',
      currentPopulation: '',
      speciesId: '',
      waterType: 'freshwater',
      status: 'active',
    });
  };

  const handleAdd = () => {
    if (!formData.name || !formData.farmId || !formData.capacity || !formData.speciesId) {
      toast.error('Please fill in all required fields');
      return;
    }

    const farm = farms.find(f => f.id === formData.farmId);
    const species = fishSpecies.find(s => s.id === formData.speciesId);
    
    if (!farm || !species) {
      toast.error('Invalid farm or species');
      return;
    }

    const newCage: Cage = {
      id: Date.now().toString(),
      name: formData.name,
      type: formData.type,
      farmId: formData.farmId,
      location: farm.name,
      capacity: parseInt(formData.capacity),
      currentPopulation: parseInt(formData.currentPopulation) || 0,
      species: species.name,
      speciesId: formData.speciesId,
      waterType: formData.waterType,
      status: formData.status,
      lastUpdated: new Date().toISOString(),
    };

    const updatedCages = [...cages, newCage];
    saveCages(updatedCages);
    setCages(updatedCages);
    setIsAddDialogOpen(false);
    resetForm();
    toast.success('Cage/Pond added successfully');
  };

  const handleEdit = () => {
    if (!editingCage || !formData.name || !formData.farmId || !formData.capacity || !formData.speciesId) {
      toast.error('Please fill in all required fields');
      return;
    }

    const farm = farms.find(f => f.id === formData.farmId);
    const species = fishSpecies.find(s => s.id === formData.speciesId);
    
    if (!farm || !species) {
      toast.error('Invalid farm or species');
      return;
    }

    const updatedCages = cages.map((cage) =>
      cage.id === editingCage.id
        ? {
            ...cage,
            name: formData.name,
            type: formData.type,
            farmId: formData.farmId,
            location: farm.name,
            capacity: parseInt(formData.capacity),
            currentPopulation: parseInt(formData.currentPopulation) || 0,
            species: species.name,
            speciesId: formData.speciesId,
            waterType: formData.waterType,
            status: formData.status,
            lastUpdated: new Date().toISOString(),
          }
        : cage
    );

    saveCages(updatedCages);
    setCages(updatedCages);
    setIsEditDialogOpen(false);
    setEditingCage(null);
    resetForm();
    toast.success('Cage/Pond updated successfully');
  };

  const handleDelete = (id: string) => {
    if (!confirm('Are you sure you want to delete this cage/pond?')) return;
    
    const updatedCages = cages.filter((cage) => cage.id !== id);
    saveCages(updatedCages);
    setCages(updatedCages);
    toast.success('Cage/Pond deleted successfully');
  };

  const openEditDialog = (cage: Cage) => {
    setEditingCage(cage);
    setFormData({
      name: cage.name,
      type: cage.type,
      farmId: cage.farmId,
      capacity: cage.capacity.toString(),
      currentPopulation: cage.currentPopulation.toString(),
      speciesId: cage.speciesId || '',
      waterType: cage.waterType,
      status: cage.status,
    });
    setIsEditDialogOpen(true);
  };

  const filteredCages = cages.filter((cage) => {
    const matchesSearch = cage.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         cage.location.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         cage.species.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = filterType === 'all' || cage.type === filterType;
    const matchesStatus = filterStatus === 'all' || cage.status === filterStatus;
    return matchesSearch && matchesType && matchesStatus;
  });

  const availableSpecies = fishSpecies.filter(
    species => species.waterType === formData.waterType
  );

  return (
    <div className="bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white py-8 px-4">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-4xl mb-2">Ponds/Cages Management</h1>
          <p className="text-blue-100">Manage all cages and ponds across facilities</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Filters and Actions */}
        <Card className="mb-6">
          <CardContent className="pt-6">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                  placeholder="Search by name, location, or species..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Select value={filterType} onValueChange={(value: any) => setFilterType(value)}>
                <SelectTrigger className="w-full md:w-[180px]">
                  <SelectValue placeholder="Filter by type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="cage">Cage</SelectItem>
                  <SelectItem value="pond">Pond</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filterStatus} onValueChange={(value: any) => setFilterStatus(value)}>
                <SelectTrigger className="w-full md:w-[180px]">
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="maintenance">Maintenance</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
              {currentUser?.role === 'user' && (
                <Button onClick={() => setIsAddDialogOpen(true)} className="gap-2">
                  <Plus className="h-4 w-4" />
                  Add New
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{cages.length}</div>
              <p className="text-sm text-muted-foreground">Total Cages/Ponds</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{cages.filter(c => c.status === 'active').length}</div>
              <p className="text-sm text-muted-foreground">Active</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{cages.reduce((sum, c) => sum + c.currentPopulation, 0).toLocaleString()}</div>
              <p className="text-sm text-muted-foreground">Total Population</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{cages.reduce((sum, c) => sum + c.capacity, 0).toLocaleString()}</div>
              <p className="text-sm text-muted-foreground">Total Capacity</p>
            </CardContent>
          </Card>
        </div>

        {/* Cages/Ponds List */}
        <Card>
          <CardHeader>
            <CardTitle>All Cages & Ponds ({filteredCages.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {filteredCages.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Waves className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No cages or ponds found</p>
                  {currentUser?.role === 'user' && (
                    <Button
                      onClick={() => setIsAddDialogOpen(true)}
                      variant="outline"
                      className="mt-4"
                    >
                      Add Your First Cage/Pond
                    </Button>
                  )}
                </div>
              ) : (
                filteredCages.map((cage) => {
                  const utilizationRate = (cage.currentPopulation / cage.capacity) * 100;
                  const locationInfo = getLocationInfo(cage);

                  return (
                    <div key={cage.id} className="border rounded-lg p-4 hover:bg-gray-50 transition-colors">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <h3 className="font-semibold text-lg">{cage.name}</h3>
                          <p className="text-sm text-muted-foreground">
                            {locationInfo.province} &gt; {locationInfo.municipality} &gt; {locationInfo.farm}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={cage.type === 'cage' ? 'default' : 'secondary'}>
                            {cage.type}
                          </Badge>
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
                          {currentUser?.role === 'user' && (
                            <>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openEditDialog(cage)}
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDelete(cage.id)}
                              >
                                <Trash2 className="h-4 w-4 text-red-500" />
                              </Button>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-3">
                        <div>
                          <p className="text-sm text-muted-foreground">Province</p>
                          <p className="font-medium">{locationInfo.province}</p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Municipality</p>
                          <p className="font-medium">{locationInfo.municipality}</p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Farm</p>
                          <p className="font-medium">{locationInfo.farm}</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-3">
                        <div>
                          <p className="text-sm text-muted-foreground">Species</p>
                          <p className="font-medium">{cage.species}</p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Water Type</p>
                          <p className="font-medium capitalize">{cage.waterType}</p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Population</p>
                          <p className="font-medium">{cage.currentPopulation.toLocaleString()}</p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Capacity</p>
                          <p className="font-medium">{cage.capacity.toLocaleString()}</p>
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm text-muted-foreground">Utilization</span>
                          <span className="text-sm font-medium">{utilizationRate.toFixed(1)}%</span>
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
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Add Dialog */}
      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add New Cage/Pond</DialogTitle>
            <DialogDescription>
              Create a new cage or pond facility
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="name">Name *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Pond A1"
                />
              </div>
              <div>
                <Label htmlFor="type">Type *</Label>
                <Select
                  value={formData.type}
                  onValueChange={(value: 'cage' | 'pond') =>
                    setFormData({ ...formData, type: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pond">Pond</SelectItem>
                    <SelectItem value="cage">Cage</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="farm">Farm Location *</Label>
              <Select
                value={formData.farmId}
                onValueChange={(value) => setFormData({ ...formData, farmId: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select farm" />
                </SelectTrigger>
                <SelectContent>
                  {farms.map((farm) => (
                    <SelectItem key={farm.id} value={farm.id}>
                      {farm.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="waterType">Water Type *</Label>
              <Select
                value={formData.waterType}
                onValueChange={(value: 'saltwater' | 'freshwater') =>
                  setFormData({ ...formData, waterType: value, speciesId: '' })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="freshwater">Freshwater</SelectItem>
                  <SelectItem value="saltwater">Saltwater</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="species">Fish Species *</Label>
              <Select
                value={formData.speciesId}
                onValueChange={(value) => setFormData({ ...formData, speciesId: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select species" />
                </SelectTrigger>
                <SelectContent>
                  {availableSpecies.length === 0 ? (
                    <div className="p-2 text-sm text-muted-foreground">
                      No {formData.waterType} species available
                    </div>
                  ) : (
                    availableSpecies.map((species) => (
                      <SelectItem key={species.id} value={species.id}>
                        {species.name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="capacity">Capacity *</Label>
                <Input
                  id="capacity"
                  type="number"
                  value={formData.capacity}
                  onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
                  placeholder="e.g., 10000"
                />
              </div>
              <div>
                <Label htmlFor="currentPopulation">Current Population</Label>
                <Input
                  id="currentPopulation"
                  type="number"
                  value={formData.currentPopulation}
                  onChange={(e) => setFormData({ ...formData, currentPopulation: e.target.value })}
                  placeholder="e.g., 5000"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="status">Status *</Label>
              <Select
                value={formData.status}
                onValueChange={(value: 'active' | 'maintenance' | 'inactive') =>
                  setFormData({ ...formData, status: value })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="maintenance">Maintenance</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setIsAddDialogOpen(false);
              resetForm();
            }}>
              Cancel
            </Button>
            <Button onClick={handleAdd}>Add Cage/Pond</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Cage/Pond</DialogTitle>
            <DialogDescription>
              Update cage or pond details
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit-name">Name *</Label>
                <Input
                  id="edit-name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Pond A1"
                />
              </div>
              <div>
                <Label htmlFor="edit-type">Type *</Label>
                <Select
                  value={formData.type}
                  onValueChange={(value: 'cage' | 'pond') =>
                    setFormData({ ...formData, type: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pond">Pond</SelectItem>
                    <SelectItem value="cage">Cage</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="edit-farm">Farm Location *</Label>
              <Select
                value={formData.farmId}
                onValueChange={(value) => setFormData({ ...formData, farmId: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select farm" />
                </SelectTrigger>
                <SelectContent>
                  {farms.map((farm) => (
                    <SelectItem key={farm.id} value={farm.id}>
                      {farm.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="edit-waterType">Water Type *</Label>
              <Select
                value={formData.waterType}
                onValueChange={(value: 'saltwater' | 'freshwater') =>
                  setFormData({ ...formData, waterType: value, speciesId: '' })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="freshwater">Freshwater</SelectItem>
                  <SelectItem value="saltwater">Saltwater</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="edit-species">Fish Species *</Label>
              <Select
                value={formData.speciesId}
                onValueChange={(value) => setFormData({ ...formData, speciesId: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select species" />
                </SelectTrigger>
                <SelectContent>
                  {availableSpecies.length === 0 ? (
                    <div className="p-2 text-sm text-muted-foreground">
                      No {formData.waterType} species available
                    </div>
                  ) : (
                    availableSpecies.map((species) => (
                      <SelectItem key={species.id} value={species.id}>
                        {species.name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit-capacity">Capacity *</Label>
                <Input
                  id="edit-capacity"
                  type="number"
                  value={formData.capacity}
                  onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
                  placeholder="e.g., 10000"
                />
              </div>
              <div>
                <Label htmlFor="edit-currentPopulation">Current Population</Label>
                <Input
                  id="edit-currentPopulation"
                  type="number"
                  value={formData.currentPopulation}
                  onChange={(e) => setFormData({ ...formData, currentPopulation: e.target.value })}
                  placeholder="e.g., 5000"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="edit-status">Status *</Label>
              <Select
                value={formData.status}
                onValueChange={(value: 'active' | 'maintenance' | 'inactive') =>
                  setFormData({ ...formData, status: value })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="maintenance">Maintenance</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setIsEditDialogOpen(false);
              setEditingCage(null);
              resetForm();
            }}>
              Cancel
            </Button>
            <Button onClick={handleEdit}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
