import { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import { getMunicipalityById, getFarmsByMunicipality, getCagesByFarm, getProvinceById, addFarm, getCurrentUser } from '../lib/storage';
import { Municipality, Farm } from '../types';
import { ArrowLeft, Warehouse, ChevronRight, Plus, AlertCircle, CheckCircle } from 'lucide-react';
import { toast } from 'sonner';

export function Farms() {
  const { municipalityId } = useParams<{ municipalityId: string }>();
  const navigate = useNavigate();
  const currentUser = getCurrentUser();
  const [municipality, setMunicipality] = useState<Municipality | null>(null);
  const [provinceName, setProvinceName] = useState<string>('');
  const [farms, setFarms] = useState<Farm[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    location: '',
    width: '',
    length: '',
    manager: '',
    ownerId: '',
  });

  useEffect(() => {
    if (municipalityId) {
      const mun = getMunicipalityById(municipalityId);
      setMunicipality(mun);
      if (mun) {
        const prov = getProvinceById(mun.provinceId);
        setProvinceName(prov?.name || '');
        loadFarmsData();
      }
    }
  }, [municipalityId]);

  const loadFarmsData = () => {
    if (municipalityId) {
      const currentUser = getCurrentUser();
      let allFarms = getFarmsByMunicipality(municipalityId);

      // Filter farms based on user role
      if (currentUser?.role === 'user') {
        // Users can only see their assigned farms
        allFarms = allFarms.filter((farm) =>
          currentUser.assignedFarmIds.includes(farm.id)
        );
      }

      setFarms(allFarms);
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      location: '',
      width: '',
      length: '',
      manager: '',
      ownerId: '',
    });
  };

  const handleOpenDialog = () => {
    resetForm();
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setTimeout(resetForm, 200);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name || !formData.location || !formData.width || !formData.length || !formData.manager) {
      toast.error('Please fill in all required fields');
      return;
    }

    // Calculate area from width * length (in square meters)
    const areaSqm = Math.round(parseFloat(formData.width) * parseFloat(formData.length));

    const farmData: Omit<Farm, 'id'> = {
      name: formData.name,
      municipalityId: municipalityId!,
      location: formData.location,
      area: areaSqm, // Store area in square meters
      established: new Date().toISOString(),
      manager: formData.manager,
      ownerId: formData.ownerId || undefined,
    };

    const newFarmId = addFarm(farmData);
    toast.success(`${formData.name} added successfully`);
    loadFarmsData();
    handleCloseDialog();

    // Navigate to the newly created farm
    navigate(`/farms/farm/${newFarmId}`);
  };

  if (!municipality) {
    return <div className="p-8 text-center">Municipality not found</div>;
  }

  return (
    <div className="bg-gray-50">
      <div className="bg-blue-600 text-white py-8 px-4">
        <div className="max-w-7xl mx-auto">
          <Link to={`/farms/province/${municipality.provinceId}`} className="inline-flex items-center gap-2 text-blue-100 hover:text-white mb-4">
            <ArrowLeft className="w-4 h-4" />
            Back to {provinceName}
          </Link>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl mb-2">{municipality.name} Farms</h1>
              <p className="text-blue-100">
                {currentUser?.role === 'admin'
                  ? 'Select a farm to view details'
                  : 'Your assigned farms'}
              </p>
            </div>
            {currentUser?.role === 'admin' && (
              <Button
                onClick={handleOpenDialog}
                size="lg"
                className="bg-white text-blue-600 hover:bg-blue-50"
              >
                <Plus className="h-5 w-5 mr-2" />
                Add Farm
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {farms.map((farm) => {
            const cageCount = getCagesByFarm(farm.id).length;
            
            return (
              <Link key={farm.id} to={`/farms/farm/${farm.id}`}>
                <Card className={`hover:shadow-lg transition-shadow cursor-pointer h-full ${
                  farm.calamityStatus?.isAffected && !farm.calamityStatus?.resolutionStatus
                    ? 'border-red-300'
                    : ''
                }`}>
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Warehouse className="h-5 w-5 text-orange-500" />
                        {farm.name}
                      </div>
                      <div className="flex items-center gap-2">
                        {farm.calamityStatus?.isAffected && (
                          <>
                            {farm.calamityStatus.resolutionStatus === 'resolved' ? (
                              <CheckCircle className="h-5 w-5 text-green-500" />
                            ) : (
                              <AlertCircle className={`h-5 w-5 ${
                                farm.calamityStatus.resolutionStatus === 'restocked'
                                  ? 'text-blue-500'
                                  : 'text-red-500'
                              }`} />
                            )}
                          </>
                        )}
                        <ChevronRight className="h-5 w-5 text-gray-400" />
                      </div>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <p className="text-sm text-gray-600">{farm.location}</p>
                    <div className="flex gap-2 flex-wrap">
                      <Badge variant="outline">Area: {Math.round(farm.area > 1000 ? farm.area : farm.area * 10000).toLocaleString()} sqm</Badge>
                      <Badge variant="secondary">{cageCount} Culture Units</Badge>
                      {farm.calamityStatus?.isAffected && (
                        <Badge variant={
                          farm.calamityStatus.resolutionStatus === 'resolved'
                            ? 'default'
                            : farm.calamityStatus.resolutionStatus === 'restocked'
                            ? 'secondary'
                            : 'destructive'
                        }>
                          {farm.calamityStatus.resolutionStatus
                            ? farm.calamityStatus.resolutionStatus
                            : 'Calamity'}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-gray-500">Owner: {farm.manager}</p>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Add Farm Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={handleCloseDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add New Farm</DialogTitle>
            <DialogDescription>
              Enter the details of the new farm in {municipality.name}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit}>
            <div className="grid gap-4 py-4">
              <div>
                <Label htmlFor="name">
                  Farm Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Coastal Aqua Farm"
                  required
                />
              </div>

              <div>
                <Label htmlFor="location">
                  Location <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="location"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  placeholder="e.g., Barangay San Juan"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="width">
                    Width (meters) <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="width"
                    type="number"
                    step="0.1"
                    value={formData.width}
                    onChange={(e) => setFormData({ ...formData, width: e.target.value })}
                    placeholder="e.g., 50"
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="length">
                    Length (meters) <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="length"
                    type="number"
                    step="0.1"
                    value={formData.length}
                    onChange={(e) => setFormData({ ...formData, length: e.target.value })}
                    placeholder="e.g., 100"
                    required
                  />
                </div>
              </div>

              {formData.width && formData.length && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <p className="text-sm text-blue-900">
                    <span className="font-semibold">Total Area: </span>
                    {Math.round(parseFloat(formData.width) * parseFloat(formData.length)).toLocaleString()} sqm
                  </p>
                </div>
              )}

              <div>
                <Label htmlFor="manager">
                  Owner <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="manager"
                  value={formData.manager}
                  onChange={(e) => setFormData({ ...formData, manager: e.target.value })}
                  placeholder="e.g., Juan dela Cruz"
                  required
                />
              </div>

              <div>
                <Label htmlFor="ownerId">
                  Owner's ID
                </Label>
                <Input
                  id="ownerId"
                  value={formData.ownerId}
                  onChange={(e) => setFormData({ ...formData, ownerId: e.target.value })}
                  placeholder="e.g., ID-12345"
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleCloseDialog}>
                Cancel
              </Button>
              <Button type="submit">Add Farm</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}