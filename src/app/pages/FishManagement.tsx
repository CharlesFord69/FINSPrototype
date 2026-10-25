import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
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
import { loadFishSpecies, addFishSpecies, updateFishSpecies, deleteFishSpecies } from '../lib/storage';
import { FishSpecies } from '../types';
import { Fish, Plus, Edit, Trash2, Droplets, Thermometer } from 'lucide-react';
import { toast } from 'sonner';

export function FishManagement() {
  const [species, setSpecies] = useState<FishSpecies[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingSpecies, setEditingSpecies] = useState<FishSpecies | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    scientificName: '',
    waterType: 'freshwater' as 'saltwater' | 'freshwater',
    mortalityRate: '',
    optimalTempMin: '',
    optimalTempMax: '',
    optimalPHMin: '',
    optimalPHMax: '',
    growthRate: '',
    notes: '',
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = () => {
    setSpecies(loadFishSpecies());
  };

  const resetForm = () => {
    setFormData({
      name: '',
      scientificName: '',
      waterType: 'freshwater',
      mortalityRate: '',
      optimalTempMin: '',
      optimalTempMax: '',
      optimalPHMin: '',
      optimalPHMax: '',
      growthRate: '',
      notes: '',
    });
    setEditingSpecies(null);
  };

  const handleOpenDialog = (speciesData?: FishSpecies) => {
    if (speciesData) {
      setEditingSpecies(speciesData);
      setFormData({
        name: speciesData.name,
        scientificName: speciesData.scientificName || '',
        waterType: speciesData.waterType,
        mortalityRate: speciesData.mortalityRate.toString(),
        optimalTempMin: speciesData.optimalTemperature?.min.toString() || '',
        optimalTempMax: speciesData.optimalTemperature?.max.toString() || '',
        optimalPHMin: speciesData.optimalPH?.min.toString() || '',
        optimalPHMax: speciesData.optimalPH?.max.toString() || '',
        growthRate: speciesData.growthRate || '',
        notes: speciesData.notes || '',
      });
    } else {
      resetForm();
    }
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setTimeout(resetForm, 200);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name || !formData.mortalityRate) {
      toast.error('Please fill in all required fields');
      return;
    }

    const speciesData: Omit<FishSpecies, 'id' | 'createdAt'> = {
      name: formData.name,
      scientificName: formData.scientificName || undefined,
      waterType: formData.waterType,
      mortalityRate: parseFloat(formData.mortalityRate),
      optimalTemperature:
        formData.optimalTempMin && formData.optimalTempMax
          ? {
              min: parseFloat(formData.optimalTempMin),
              max: parseFloat(formData.optimalTempMax),
            }
          : undefined,
      optimalPH:
        formData.optimalPHMin && formData.optimalPHMax
          ? {
              min: parseFloat(formData.optimalPHMin),
              max: parseFloat(formData.optimalPHMax),
            }
          : undefined,
      growthRate: formData.growthRate || undefined,
      notes: formData.notes || undefined,
    };

    if (editingSpecies) {
      updateFishSpecies(editingSpecies.id, speciesData);
      toast.success(`${formData.name} updated successfully`);
    } else {
      addFishSpecies(speciesData);
      toast.success(`${formData.name} added successfully`);
    }

    loadData();
    handleCloseDialog();
  };

  const handleDelete = (id: string, name: string) => {
    if (confirm(`Are you sure you want to delete ${name}?`)) {
      deleteFishSpecies(id);
      toast.success(`${name} deleted successfully`);
      loadData();
    }
  };

  const getWaterTypeColor = (waterType: string) => {
    switch (waterType) {
      case 'saltwater':
        return 'bg-blue-500';
      case 'freshwater':
        return 'bg-green-500';
      default:
        return 'bg-gray-500';
    }
  };

  const getGrowthRateBadge = (growthRate?: string) => {
    if (!growthRate) return null;
    const colors = {
      fast: 'bg-green-100 text-green-800',
      moderate: 'bg-yellow-100 text-yellow-800',
      slow: 'bg-orange-100 text-orange-800',
    };
    return (
      <Badge className={colors[growthRate as keyof typeof colors] || 'bg-gray-100 text-gray-800'}>
        {growthRate} growth
      </Badge>
    );
  };

  return (
    <div className="bg-gray-50">
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white py-8 px-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <Fish className="h-10 w-10" />
              <h1 className="text-4xl">Fish Species Management</h1>
            </div>
            <p className="text-blue-100">Manage fish species database for your aquaculture system</p>
          </div>
          <Button
            onClick={() => handleOpenDialog()}
            size="lg"
            className="bg-white text-blue-600 hover:bg-blue-50"
          >
            <Plus className="h-5 w-5 mr-2" />
            Add Species
          </Button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm text-gray-600">Total Species</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl">{species.length}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm text-gray-600">Saltwater</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl">{species.filter((s) => s.waterType === 'saltwater').length}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm text-gray-600">Freshwater</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl">{species.filter((s) => s.waterType === 'freshwater').length}</p>
            </CardContent>
          </Card>
        </div>

        {/* Species List */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {species.map((spec) => (
            <Card key={spec.id} className="hover:shadow-lg transition-shadow">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <CardTitle className="mb-1">{spec.name}</CardTitle>
                    {spec.scientificName && (
                      <p className="text-sm text-gray-500 italic">{spec.scientificName}</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleOpenDialog(spec)}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDelete(spec.id, spec.name)}
                    >
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2">
                  <Droplets className="h-4 w-4 text-gray-400" />
                  <Badge className={`${getWaterTypeColor(spec.waterType)} text-white`}>
                    {spec.waterType}
                  </Badge>
                  {getGrowthRateBadge(spec.growthRate)}
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Mortality Rate:</span>
                    <span className="font-semibold">{spec.mortalityRate}%</span>
                  </div>

                  {spec.optimalTemperature && (
                    <div className="flex items-center gap-2">
                      <Thermometer className="h-4 w-4 text-gray-400" />
                      <span className="text-gray-600">Temp:</span>
                      <span className="text-xs">
                        {spec.optimalTemperature.min}°C - {spec.optimalTemperature.max}°C
                      </span>
                    </div>
                  )}

                  {spec.optimalPH && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">pH Range:</span>
                      <span className="text-xs">
                        {spec.optimalPH.min} - {spec.optimalPH.max}
                      </span>
                    </div>
                  )}

                  {spec.notes && (
                    <div className="pt-2 border-t">
                      <p className="text-xs text-gray-600">{spec.notes}</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {species.length === 0 && (
          <Card>
            <CardContent className="py-12 text-center text-gray-500">
              <Fish className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <p>No fish species added yet. Click "Add Species" to get started.</p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Add/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={handleCloseDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingSpecies ? 'Edit Fish Species' : 'Add New Fish Species'}</DialogTitle>
            <DialogDescription>
              {editingSpecies
                ? 'Update the details of the fish species'
                : 'Enter the details of the new fish species'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit}>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="name">
                    Name <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g., Tilapia"
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="scientificName">Scientific Name</Label>
                  <Input
                    id="scientificName"
                    value={formData.scientificName}
                    onChange={(e) => setFormData({ ...formData, scientificName: e.target.value })}
                    placeholder="e.g., Oreochromis niloticus"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="waterType">
                    Water Type <span className="text-red-500">*</span>
                  </Label>
                  <Select
                    value={formData.waterType}
                    onValueChange={(value) =>
                      setFormData({ ...formData, waterType: value as 'saltwater' | 'freshwater' })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="saltwater">Saltwater</SelectItem>
                      <SelectItem value="freshwater">Freshwater</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="mortalityRate">
                    Mortality Rate (%) <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="mortalityRate"
                    type="number"
                    step="0.1"
                    value={formData.mortalityRate}
                    onChange={(e) => setFormData({ ...formData, mortalityRate: e.target.value })}
                    placeholder="e.g., 2.5"
                    required
                  />
                </div>
              </div>

              <div>
                <Label>Optimal Temperature Range (°C)</Label>
                <div className="grid grid-cols-2 gap-4 mt-2">
                  <Input
                    type="number"
                    step="0.1"
                    value={formData.optimalTempMin}
                    onChange={(e) => setFormData({ ...formData, optimalTempMin: e.target.value })}
                    placeholder="Min temp"
                  />
                  <Input
                    type="number"
                    step="0.1"
                    value={formData.optimalTempMax}
                    onChange={(e) => setFormData({ ...formData, optimalTempMax: e.target.value })}
                    placeholder="Max temp"
                  />
                </div>
              </div>

              <div>
                <Label>Optimal pH Range</Label>
                <div className="grid grid-cols-2 gap-4 mt-2">
                  <Input
                    type="number"
                    step="0.1"
                    value={formData.optimalPHMin}
                    onChange={(e) => setFormData({ ...formData, optimalPHMin: e.target.value })}
                    placeholder="Min pH"
                  />
                  <Input
                    type="number"
                    step="0.1"
                    value={formData.optimalPHMax}
                    onChange={(e) => setFormData({ ...formData, optimalPHMax: e.target.value })}
                    placeholder="Max pH"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="growthRate">Growth Rate</Label>
                <Select
                  value={formData.growthRate}
                  onValueChange={(value) => setFormData({ ...formData, growthRate: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select growth rate" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fast">Fast</SelectItem>
                    <SelectItem value="moderate">Moderate</SelectItem>
                    <SelectItem value="slow">Slow</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="notes">Notes</Label>
                <Textarea
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Additional information about this species..."
                  rows={3}
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleCloseDialog}>
                Cancel
              </Button>
              <Button type="submit">{editingSpecies ? 'Update' : 'Add'} Species</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}