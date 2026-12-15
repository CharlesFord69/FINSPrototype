import { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { DatePicker } from '../components/ui/date-picker';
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../components/ui/alert-dialog';
import { getFarmById, getCagesByFarm, getMunicipalityById, addCage, updateCage, deleteCage, loadFishSpecies, getCurrentUser, addHarvestRecord, loadHarvestHistory, loadCages, saveCages, canManageFarm, addAlert, updateAlert, loadAlerts, loadUsers, getAssignedMunicipalityIds } from '../lib/storage';
import { Farm, Cage, Alert } from '../types';
import { ArrowLeft, Waves, Map, Plus, Edit, Trash2, AlertCircle, CheckCircle, BarChart3 } from 'lucide-react';
import { toast } from 'sonner';
import { formatSquareMeters } from '../lib/units';
import {
  CALAMITY_ALERT_PARAMETER,
  compressPhotoToDataUrl,
  findCalamityAlert,
  parseCalamityReport,
  serializeCalamityReport,
} from '../lib/calamity';
import { CalamitySummaryDialog } from '../components/CalamitySummaryDialog';

const CALAMITY_TYPES = [
  'Typhoon',
  'Flood',
  'Drought',
  'Earthquake',
  'Disease Outbreak',
];
const DAMAGE_PERCENTAGES = Array.from({ length: 8 }, (_, index) =>
  String((index + 1) * 10),
);

export function FarmDetail() {
  const { farmId } = useParams<{ farmId: string }>();
  const currentUser = getCurrentUser();
  const [farm, setFarm] = useState<Farm | null>(null);
  const [cages, setCages] = useState<Cage[]>([]);
  const [municipalityName, setMunicipalityName] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isCalamityDialogOpen, setIsCalamityDialogOpen] = useState(false);
  const [isHarvestDialogOpen, setIsHarvestDialogOpen] = useState(false);
  const [isInputDialogOpen, setIsInputDialogOpen] = useState(false);
  const [editingCage, setEditingCage] = useState<Cage | null>(null);
  const [harvestingCage, setHarvestingCage] = useState<Cage | null>(null);
  const [actualHarvestQuantity, setActualHarvestQuantity] = useState('');
  const [inputCage, setInputCage] = useState<Cage | null>(null);
  const [calamityCage, setCalamityCage] = useState<Cage | null>(null);
  const [deletingCage, setDeletingCage] = useState<Cage | null>(null);
  const [isDeletingCage, setIsDeletingCage] = useState(false);
  const [isCalamitySummaryOpen, setIsCalamitySummaryOpen] = useState(false);
  const [calamityAlerts, setCalamityAlerts] = useState<Alert[]>([]);
  const [fishSpeciesList, setFishSpeciesList] = useState<string[]>([]);
  const [calamityForm, setCalamityForm] = useState({
    calamityType: '',
    otherCalamityType: '',
    damagePercentage: '',
    otherDamagePercentage: '',
    description: '',
    resolutionStatus: '',
    resolutionNotes: '',
    photos: [] as string[],
  });
  
  const [formData, setFormData] = useState({
    name: '',
    type: 'cage' as 'cage' | 'pond' | 'pen',
    capacity: '',
    status: 'active' as 'active' | 'maintenance' | 'inactive',
    length: '',
    width: '',
  });

  const [inputFormData, setInputFormData] = useState({
    waterType: 'freshwater' as 'brackish' | 'freshwater',
    species: '',
    currentPopulation: '',
    stockingDate: '',
    harvestDate: '',
  });

  useEffect(() => {
    if (farmId) {
      const farmData = getFarmById(farmId);
      const accessibleFarm = canManageFarm(currentUser, farmData) ? farmData : null;
      setFarm(accessibleFarm);
      if (accessibleFarm) {
        loadCagesData();
        const mun = getMunicipalityById(accessibleFarm.municipalityId);
        setMunicipalityName(mun?.name || '');
      }
    }
  }, [farmId, currentUser?.id]);


  const loadCagesData = () => {
    if (farmId) {
      setCages(getCagesByFarm(farmId));
      setCalamityAlerts(
        loadAlerts().filter(
          (alert) => alert.parameter === CALAMITY_ALERT_PARAMETER,
        ),
      );
    }
  };

  const hasPendingCultureUnitValidation = (cageId: string) =>
    loadAlerts().some(
      (alert) =>
        alert.cageId === cageId &&
        ['culture_unit_validation', 'restock_validation'].includes(
          alert.parameter || '',
        ) &&
        alert.status === 'active',
    );

  const hasInitialCultureUnitData = (cage: Cage) =>
    Boolean(
      cage.species ||
        cage.stockingDate ||
        (cage.currentPopulation !== undefined && cage.currentPopulation > 0),
    );

  const resetForm = () => {
    setFormData({
      name: '',
      type: 'cage',
      capacity: '',
      status: 'active',
      length: '',
      width: '',
    });
    setEditingCage(null);
  };

  const handleOpenDialog = (cage?: Cage) => {
    if (cage) {
      setEditingCage(cage);
      setFormData({
        name: cage.name,
        type: cage.type,
        capacity: cage.capacity.toString(),
        status: cage.status || 'active',
        length: cage.dimensions?.length?.toString() || '',
        width: cage.dimensions?.width?.toString() || '',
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

    if (!formData.name || !formData.capacity) {
      toast.error('Please fill in all required fields');
      return;
    }

    const cageData: Omit<Cage, 'id'> = {
      name: formData.name,
      type: formData.type,
      farmId: farmId!,
      capacity: parseInt(formData.capacity),
      status: formData.status,
      installDate: editingCage?.installDate || new Date().toISOString(),
      dimensions: {
        length: parseFloat(formData.length) || 20,
        width: parseFloat(formData.width) || 20,
      },
    };

    if (editingCage) {
      updateCage(editingCage.id, cageData);
      toast.success(`${formData.name} updated successfully`);
    } else {
      addCage(cageData);
      toast.success(`${formData.name} added successfully`);
    }

    loadCagesData();
    handleCloseDialog();
  };

  const handleDelete = (cage: Cage, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDeletingCage(cage);
  };

  const confirmDeleteCage = async () => {
    if (!deletingCage) return;
    setIsDeletingCage(true);
    try {
      const deleted = await deleteCage(deletingCage.id);
      if (!deleted) {
        toast.error(`${deletingCage.name} could not be found`);
        return;
      }
      toast.success(`${deletingCage.name} and its associated data were deleted`);
      setDeletingCage(null);
      loadCagesData();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : `Could not delete ${deletingCage.name}`,
      );
    } finally {
      setIsDeletingCage(false);
    }
  };

  const handleEdit = (cage: Cage, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (hasInitialCultureUnitData(cage)) {
      toast.error('Approved culture-unit data cannot be edited');
      return;
    }
    handleOpenDialog(cage);
  };

  const handleOpenHarvestDialog = (cage: Cage, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setHarvestingCage(cage);
    setActualHarvestQuantity('');
    setIsHarvestDialogOpen(true);
  };

  const handleHarvest = () => {
    if (!harvestingCage || !farm) {
      toast.error('Invalid harvest data');
      return;
    }

    if (!harvestingCage.currentPopulation || harvestingCage.currentPopulation === 0) {
      toast.error('No fish to harvest');
      return;
    }

    const actualHarvest = Number(actualHarvestQuantity.replace(/,/g, ''));
    if (!Number.isInteger(actualHarvest) || actualHarvest <= 0) {
      toast.error('Enter the actual number of fish harvested');
      return;
    }
    if (actualHarvest > harvestingCage.currentPopulation) {
      toast.error(
        `Actual harvest cannot exceed the current population of ${harvestingCage.currentPopulation.toLocaleString()}`,
      );
      return;
    }

    // Create harvest record
    addHarvestRecord({
      cageId: harvestingCage.id,
      cageName: harvestingCage.name,
      farmId: farm.id,
      farmName: farm.name,
      species: harvestingCage.species || 'Unknown',
      harvestedQuantity: actualHarvest,
      stockingDate: harvestingCage.stockingDate,
      harvestDate: new Date().toISOString(),
      waterType: harvestingCage.waterType,
      recordedBy: currentUser?.username || 'Unknown User',
    });

    // Reset the cage after harvest — clear all stock data
    const allCages = loadCages();
    const updatedCages = allCages.map((c) =>
      c.id === harvestingCage.id
        ? {
            ...c,
            currentPopulation: 0,
            species: undefined,
            speciesId: undefined,
            waterType: undefined,
            stockingDate: undefined,
            harvestDate: undefined,
            status: 'inactive' as const,
          }
        : c
    );
    saveCages(updatedCages);

    toast.success(
      `Successfully recorded an actual harvest of ${actualHarvest.toLocaleString()} fish from ${harvestingCage.name}`,
    );
    loadCagesData();
    setIsHarvestDialogOpen(false);
    setHarvestingCage(null);
    setActualHarvestQuantity('');
  };

  const handleOpenInputDialog = (cage: Cage, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (hasPendingCultureUnitValidation(cage.id)) {
      toast.warning(
        'This culture unit already has data awaiting Validator review.',
      );
      return;
    }

    setInputCage(cage);

    // Auto-fill stocking date with today's date if not set
    const todayDate = new Date().toISOString().split('T')[0];
    const stockingDate = cage.stockingDate || todayDate;
    const waterType = cage.waterType || 'freshwater';
    const availableSpecies = loadFishSpecies()
      .filter((species) => species.waterType === waterType)
      .map((species) => species.name);

    // Calculate harvest date if species is available
    let harvestDate = cage.harvestDate || '';
    if (cage.species && stockingDate) {
      harvestDate = calculateHarvestDate(stockingDate, cage.species);
    }

    setInputFormData({
      waterType,
      species: cage.species || '',
      currentPopulation: cage.currentPopulation?.toString() || '',
      stockingDate: stockingDate,
      harvestDate: harvestDate,
    });

    setFishSpeciesList(availableSpecies);

    setIsInputDialogOpen(true);
  };

  const handleCultureUnitDataAction = (
    cage: Cage,
    event: React.MouseEvent,
  ) => {
    if (hasInitialCultureUnitData(cage)) {
      event.preventDefault();
      event.stopPropagation();
      toast.error('This culture unit already has approved stock data');
      return;
    }

    handleOpenInputDialog(cage, event);
  };

  const calculateHarvestDate = (stockingDate: string, speciesName: string): string => {
    if (!stockingDate || !speciesName) return '';

    const species = loadFishSpecies().find(s => s.name === speciesName);
    if (!species || !species.maxGrowth) return '';

    const stocking = new Date(stockingDate);
    stocking.setMonth(stocking.getMonth() + species.maxGrowth);
    return stocking.toISOString().split('T')[0];
  };

  const handleInputSpeciesChange = (speciesName: string) => {
    setInputFormData(prev => {
      const newData = { ...prev, species: speciesName };

      // Auto-calculate harvest date if stocking date exists
      if (prev.stockingDate) {
        newData.harvestDate = calculateHarvestDate(prev.stockingDate, speciesName);
      }

      return newData;
    });
  };

  const handleInputStockingDateChange = (date: string) => {
    setInputFormData(prev => {
      const newData = { ...prev, stockingDate: date };

      // Auto-calculate harvest date if species is selected
      if (prev.species) {
        newData.harvestDate = calculateHarvestDate(date, prev.species);
      }

      return newData;
    });
  };

  const handleInputPiecesChange = (value: string) => {
    const previousPieces = Number(inputFormData.currentPopulation) || 0;
    const nextPieces = Number(value) || 0;

    if (
      inputCage &&
      nextPieces > inputCage.capacity &&
      previousPieces <= inputCage.capacity
    ) {
      toast.warning(
        `Entered Pieces (${nextPieces.toLocaleString()}) exceeds the configured density of ${inputCage.capacity.toLocaleString()}. You may still submit this value.`,
      );
    }

    setInputFormData({ ...inputFormData, currentPopulation: value });
  };

  const handleInputSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (currentUser?.role !== 'encoder') {
      toast.error('Only Encoders can submit culture-unit data');
      return;
    }

    if (!inputCage || !inputFormData.species) {
      toast.error('Please select a species');
      return;
    }

    const submittedForm = new FormData(e.currentTarget);
    const population = Number(
      String(submittedForm.get('pieces') || '').replace(/,/g, ''),
    );

    if (!Number.isInteger(population) || population <= 0) {
      toast.error('Please enter a valid Pieces value greater than zero');
      return;
    }

    const hasPendingValidation = hasPendingCultureUnitValidation(inputCage.id);
    if (hasPendingValidation) {
      toast.error('This culture unit already has data awaiting validation');
      return;
    }

    const hasAssignedValidator = farm && loadUsers().some(
      (user) =>
        user.role === 'validator' &&
        getAssignedMunicipalityIds(user).includes(farm.municipalityId)
    );
    if (!hasAssignedValidator) {
      toast.error('No Validator is assigned to this municipality');
      return;
    }

    const cageData: Partial<Cage> = {
      waterType: inputFormData.waterType,
      species: inputFormData.species,
      currentPopulation: population,
      stockingDate: inputFormData.stockingDate || undefined,
      harvestDate: inputFormData.harvestDate || undefined,
      status: 'active',
    };
    const isRestock = loadHarvestHistory().some(
      (record) => record.cageId === inputCage.id,
    );
    const selectedSpecies = loadFishSpecies().find(
      (species) => species.name === inputFormData.species,
    );

    if (isRestock && !selectedSpecies) {
      toast.error('The selected species is no longer available');
      return;
    }

    const validationData = isRestock
      ? {
          ...cageData,
          speciesId: selectedSpecies!.id,
          previousPopulation: inputCage.currentPopulation ?? 0,
          newPopulation: population,
          newStockingDate: inputFormData.stockingDate,
          newHarvestDate: inputFormData.harvestDate || undefined,
          reason: 'harvest' as const,
          farmId: farm?.id,
          farmName: farm?.name,
          submittedBy: currentUser.username,
        }
      : {
          ...cageData,
          pieces: population,
          farmId: farm?.id,
          farmName: farm?.name,
          submittedBy: currentUser.username,
        };

    addAlert({
      cageId: inputCage.id,
      cageName: inputCage.name,
      type: 'system',
      severity: 'medium',
      title: isRestock ? 'Restock Validation' : 'Culture Unit Data Validation',
      message: `You submitted ${
        isRestock ? 'restock' : 'culture-unit'
      } data for validator review.`,
      parameter: isRestock ? 'restock_validation' : 'culture_unit_validation',
      value: JSON.stringify(validationData),
      timestamp: new Date().toISOString(),
      status: 'active',
    });
    toast.success(
      `${isRestock ? 'Restock' : 'Stock data'} for ${
        inputCage.name
      } was sent to the Validator`,
    );
    setIsInputDialogOpen(false);
    setInputCage(null);
  };

  const handleInputWaterTypeChange = (waterType: 'brackish' | 'freshwater') => {
    setInputFormData(prev => ({ ...prev, waterType, species: '', harvestDate: '' }));
    const species = loadFishSpecies();
    const filtered = species.filter(s => s.waterType === waterType).map(s => s.name);
    setFishSpeciesList(filtered);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const maxSizeInBytes = 5 * 1024 * 1024;
    const newPhotos: string[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];

      // Check if adding this photo would exceed the limit
      if (calamityForm.photos.length + newPhotos.length >= 5) {
        toast.warning('Maximum 5 photos allowed');
        break;
      }

      if (file.size > maxSizeInBytes) {
        toast.error(`${file.name} exceeds the 5 MB file size limit`);
        continue;
      }

      try {
        const photo = await compressPhotoToDataUrl(file, maxSizeInBytes);
        newPhotos.push(photo.dataUrl);
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : `Could not process ${file.name}`,
        );
      }
    }

    if (newPhotos.length > 0) {
      setCalamityForm({
        ...calamityForm,
        photos: [...calamityForm.photos, ...newPhotos],
      });
      toast.success(`${newPhotos.length} photo(s) added`);
    }

    // Reset the input
    e.target.value = '';
  };

  const handleRemovePhoto = (index: number) => {
    setCalamityForm({
      ...calamityForm,
      photos: calamityForm.photos.filter((_, i) => i !== index),
    });
  };

  const handleOpenCalamityDialog = (
    cage: Cage,
    event?: React.MouseEvent,
  ) => {
    event?.preventDefault();
    event?.stopPropagation();
    const existingAlert = findCalamityAlert(calamityAlerts, cage.id);
    const report = parseCalamityReport(existingAlert);

    if (report && report.validationStatus !== 'rejected') {
      toast.error(
        report.validationStatus === 'approved'
          ? 'This calamity report has already been approved'
          : 'This calamity report is awaiting validation',
      );
      return;
    }
    if (currentUser?.role !== 'encoder') {
      toast.error('Only Encoders can report a calamity');
      return;
    }

    setCalamityCage(cage);
    setCalamityForm({
      calamityType: '',
      otherCalamityType: '',
      damagePercentage: '',
      otherDamagePercentage: '',
      description: '',
      resolutionStatus: '',
      resolutionNotes: '',
      photos: [],
    });
    setIsCalamityDialogOpen(true);
  };

  const handleCalamitySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const currentUser = getCurrentUser();

    if (!farm || !calamityCage) return;
    const existingAlert = findCalamityAlert(calamityAlerts, calamityCage.id);
    const existingReport = parseCalamityReport(existingAlert);

    if (currentUser?.role === 'admin' && !existingReport) {
      toast.error('Only Encoders can report a calamity');
      return;
    }

    if (!calamityForm.calamityType) {
      toast.error('Please select a calamity type');
      return;
    }
    if (
      calamityForm.calamityType === 'Other' &&
      !calamityForm.otherCalamityType.trim()
    ) {
      toast.error('Please specify the calamity type');
      return;
    }
    if (!calamityForm.damagePercentage) {
      toast.error('Please select the percentage of damage');
      return;
    }
    const damagePercentage = Number(
      calamityForm.damagePercentage === 'Other'
        ? calamityForm.otherDamagePercentage
        : calamityForm.damagePercentage,
    );
    if (
      !Number.isFinite(damagePercentage) ||
      damagePercentage <= 0 ||
      damagePercentage > 100
    ) {
      toast.error('Please specify a damage percentage from 1% to 100%');
      return;
    }
    if (currentUser?.role === 'encoder' && calamityForm.photos.length === 0) {
      toast.error('Please upload at least one photo to confirm the calamity');
      return;
    }

    const shouldClearCalamity = calamityForm.resolutionStatus === 'restocked' ||
                                calamityForm.resolutionStatus === 'resolved';
    const calamityType =
      calamityForm.calamityType === 'Other'
        ? calamityForm.otherCalamityType.trim()
        : calamityForm.calamityType;
    const report = {
      calamityType,
      damagePercentage,
      description: calamityForm.description.trim() || undefined,
      photos: calamityForm.photos,
      dateReported:
        existingReport?.validationStatus === 'rejected'
          ? new Date().toISOString()
          : existingReport?.dateReported || new Date().toISOString(),
      updatedBy: currentUser?.username || 'Unknown',
      resolutionStatus: calamityForm.resolutionStatus || undefined,
      resolutionNotes: calamityForm.resolutionNotes.trim() || undefined,
      resolvedDate: shouldClearCalamity
        ? new Date().toISOString()
        : existingReport?.resolvedDate,
      validationStatus:
        currentUser?.role === 'encoder'
          ? 'pending' as const
          : existingReport?.validationStatus,
      validatedBy:
        currentUser?.role === 'encoder'
          ? undefined
          : existingReport?.validatedBy,
      validatedAt:
        currentUser?.role === 'encoder'
          ? undefined
          : existingReport?.validatedAt,
      validationNotes:
        currentUser?.role === 'encoder'
          ? undefined
          : existingReport?.validationNotes,
    };
    const alertValues = {
      cageId: calamityCage.id,
      cageName: calamityCage.name,
      type: 'system' as const,
      severity: 'critical' as const,
      title: 'Culture Unit Affected by Calamity',
      message: serializeCalamityReport(report),
      parameter: CALAMITY_ALERT_PARAMETER,
      value: calamityType,
      threshold: `${damagePercentage}% damage`,
      timestamp: report.dateReported,
      status: shouldClearCalamity ? 'resolved' as const : 'active' as const,
      resolvedBy: shouldClearCalamity
        ? currentUser?.username || 'Unknown'
        : undefined,
      resolvedAt: shouldClearCalamity ? new Date().toISOString() : undefined,
    };

    if (existingAlert) {
      updateAlert(existingAlert.id, alertValues);
    } else {
      addAlert(alertValues);
    }
    setCalamityAlerts(
      loadAlerts().filter(
        (alert) => alert.parameter === CALAMITY_ALERT_PARAMETER,
      ),
    );

    const message = shouldClearCalamity
      ? `${calamityCage.name} marked as ${calamityForm.resolutionStatus}.`
      : `Calamity status for ${calamityCage.name} updated successfully`;

    toast.success(message);
    setIsCalamityDialogOpen(false);
    setCalamityCage(null);
  };

  if (!farm) {
    return <div className="p-8 text-center">Farm not found</div>;
  }
  const approvedCalamityCount = calamityAlerts.filter(
    (alert) =>
      alert.status === 'active' &&
      parseCalamityReport(alert)?.validationStatus === 'approved',
  ).length;
  const harvestedCageIds = new Set(
    loadHarvestHistory().map((record) => record.cageId),
  );

  return (
    <>
    <div className="bg-[#f8fcff]">
      <div className="bg-gradient-to-r from-[#2f7fd5] via-[#126ed0] to-[#0463ca] text-white border-b border-[#d7b75f]/60 [&_p]:text-white/85 [&_a]:text-white/90 py-8 px-4">
        <div className="max-w-7xl mx-auto">
          <Link
            to={currentUser?.role === 'admin'
              ? `/farms/municipality/${farm.municipalityId}`
              : '/my-farms'}
            className="inline-flex items-center gap-2 text-brand-800 hover:text-brand-950 mb-4"
          >
            <ArrowLeft className="w-4 h-4" />
            {currentUser?.role === 'admin'
              ? `Back to ${municipalityName}`
              : 'Back to My Farms'}
          </Link>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl mb-2">{farm.name}</h1>
              <p className="text-brand-800">{farm.location}</p>
            </div>
            {currentUser?.role === 'encoder' && (
              <div className="flex gap-2">
                <Button
                  onClick={() => handleOpenDialog()}
                  size="lg"
                  className="border border-[#c6a448] bg-[#e8c66a] text-[#3f3212] shadow-sm hover:bg-[#dfb94f]"
                >
                  <Plus className="h-5 w-5 mr-2" />
                  Add Culture Unit
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Farm Details */}
        <Card className="mb-6">
          <CardHeader className="px-5 py-4">
            <CardTitle className="text-lg">Farm Information</CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-4 pt-0">
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-6">
              <div className="rounded-md border bg-slate-50 px-3 py-2">
                <p className="text-xs text-gray-500">Owner</p>
                <p className="truncate text-sm font-medium" title={farm.manager}>{farm.manager}</p>
              </div>
              <div className="rounded-md border bg-slate-50 px-3 py-2">
                <p className="text-xs text-gray-500">Ownership Type</p>
                <p className="text-sm font-medium capitalize">
                  {farm.ownershipType || 'private'}
                </p>
              </div>
              {farm.ownerId && (
                <div className="rounded-md border bg-slate-50 px-3 py-2">
                  <p className="text-xs text-gray-500">Fish R ID</p>
                  <p className="truncate text-sm font-medium" title={farm.ownerId}>{farm.ownerId}</p>
                </div>
              )}
              {farm.ownerPhone && (
                <div className="rounded-md border bg-slate-50 px-3 py-2">
                  <p className="text-xs text-gray-500">Owner's Phone Number</p>
                  <p className="text-sm font-medium">
                    <a className="hover:text-brand-700 hover:underline" href={`tel:${farm.ownerPhone}`}>
                      {farm.ownerPhone}
                    </a>
                  </p>
                </div>
              )}
              <div className="rounded-md border bg-slate-50 px-3 py-2">
                <p className="text-xs text-gray-500">Established</p>
                <p className="text-sm font-medium">{new Date(farm.established).toLocaleDateString('en-US')}</p>
              </div>
              <div className="rounded-md border bg-slate-50 px-3 py-2">
                <p className="text-xs text-gray-500">Area</p>
                <p className="text-sm font-medium">{formatSquareMeters(farm.area)} sqm</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Culture Units */}
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-2xl">Culture Units ({cages.length})</h2>
          <Button
            variant="outline"
            onClick={() => setIsCalamitySummaryOpen(true)}
            disabled={approvedCalamityCount === 0}
          >
            <BarChart3 className="mr-2 h-4 w-4" />
            Summary
          </Button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {cages.map((cage) => {
            const utilizationRate = ((cage.currentPopulation || 0) / cage.capacity) * 100;
            const hasPendingValidation =
              hasPendingCultureUnitValidation(cage.id);
            const hasInitialData = hasInitialCultureUnitData(cage);
            const hasBeenHarvested = harvestedCageIds.has(cage.id);
            const calamityAlert = findCalamityAlert(calamityAlerts, cage.id);
            const parsedCalamityReport = parseCalamityReport(calamityAlert);
            const calamityValidationStatus = parsedCalamityReport
              ? parsedCalamityReport.validationStatus ?? 'pending'
              : null;
            const isApprovedCalamity =
              calamityValidationStatus === 'approved' &&
              calamityAlert?.status === 'active';
            const canSubmitCalamity =
              !parsedCalamityReport ||
              calamityValidationStatus === 'rejected';

            return (
              <div key={cage.id} className="relative">
                <Card className="relative h-full">
                  <Link to={`/cages/${cage.id}`}>
                    <div className="hover:bg-[#f8fcff] transition-colors">
                      <CardHeader className={currentUser?.role === 'encoder' ? 'pr-28' : undefined}>
                        <div>
                          <CardTitle className="flex items-center gap-2 mb-1">
                            {cage.type === 'pond' ? (
                              <Map className="h-5 w-5 text-green-500" />
                            ) : (
                              <Waves className="h-5 w-5 text-brand-500" />
                            )}
                            {cage.name}
                            {isApprovedCalamity && parsedCalamityReport && (
                              <>
                                <Badge variant="destructive" className="ml-1">
                                  Affected
                                </Badge>
                                {currentUser?.role === 'encoder' && (
                                  <Badge className="bg-emerald-600 text-white">
                                    Approved
                                  </Badge>
                                )}
                                <span className="text-xs font-normal text-rose-700">
                                  {parsedCalamityReport.calamityType} ·{' '}
                                  {parsedCalamityReport.damagePercentage}% damage
                                </span>
                              </>
                            )}
                            {currentUser?.role === 'encoder' &&
                              calamityValidationStatus === 'pending' && (
                                <Badge className="ml-1 border-amber-300 bg-amber-100 text-amber-800">
                                  Pending Validation
                                </Badge>
                              )}
                            {currentUser?.role === 'encoder' &&
                              calamityValidationStatus === 'rejected' && (
                                <Badge
                                  variant="outline"
                                  className="ml-1 border-rose-300 bg-rose-50 text-rose-700"
                                >
                                  Rejected
                                </Badge>
                              )}
                          </CardTitle>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <div className="grid grid-cols-2 gap-2 text-sm">
                          <div>
                            <p className="text-gray-600">Type</p>
                            <Badge variant={cage.type === 'cage' ? 'default' : 'secondary'}>
                              {cage.type}
                            </Badge>
                          </div>
                          <div>
                            <p className="text-gray-600">Status</p>
                            <Badge variant={cage.status === 'active' ? 'default' : 'outline'}>
                              {cage.status || 'N/A'}
                            </Badge>
                          </div>
                        </div>

                        <div>
                          <p className="text-sm text-gray-600 mb-1">Species</p>
                          <p className="text-sm">
                            {cage.status === 'inactive' ? 'N/A' : (cage.species || 'Not assigned')}
                          </p>
                        </div>

                        <div>
                          <p className="text-sm text-gray-600 mb-1">Population</p>
                              {cage.status === 'inactive' ? (
                            <p className="text-sm">N/A</p>
                          ) : (
                            <>
                              <p className="text-sm">
                                {(cage.currentPopulation || 0).toLocaleString()} / {cage.capacity.toLocaleString()}
                              </p>
                              <div className="flex items-center gap-2 mt-1">
                                <div className="flex-1 bg-gray-200 rounded-full h-2">
                                  <div
                                    className={`h-2 rounded-full ${
                                      utilizationRate > 90
                                        ? 'bg-rose-500'
                                        : utilizationRate > 75
                                        ? 'bg-yellow-500'
                                        : 'bg-green-500'
                                    }`}
                                    style={{ width: `${Math.min(utilizationRate, 100)}%` }}
                                  />
                                </div>
                                <span className="text-xs">{utilizationRate.toFixed(0)}%</span>
                              </div>
                            </>
                          )}
                        </div>

                      </CardContent>
                    </div>
                  </Link>

                  {currentUser?.role === 'encoder' && (
                    <div className="absolute right-4 top-4 z-10 flex items-center gap-1">
                      {!hasInitialData && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={(e) => handleEdit(cage, e)}
                          className="h-8 w-8 p-0"
                          title="Edit culture unit"
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={(e) => handleDelete(cage, e)}
                        className="h-8 w-8 p-0"
                        title="Delete culture unit"
                      >
                        <Trash2 className="h-4 w-4 text-rose-500" />
                      </Button>
                      {canSubmitCalamity && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={(event) =>
                            handleOpenCalamityDialog(cage, event)
                          }
                          className="h-8 w-8 p-0 text-rose-600 hover:text-rose-700"
                          title="Report calamity"
                          aria-label={`Report calamity for ${cage.name}`}
                        >
                          <AlertCircle className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  )}

                  {currentUser?.role === 'encoder' && (
                    <CardContent className="pt-0 pb-4 space-y-2">
                      <Button
                        className="w-full"
                        variant="outline"
                        onClick={(event) =>
                          handleCultureUnitDataAction(cage, event)
                        }
                        disabled={hasPendingValidation || hasInitialData}
                        title={
                          hasPendingValidation
                            ? 'Stock data is awaiting Validator review'
                            : hasInitialData
                              ? 'This culture unit already has approved stock data'
                            : hasBeenHarvested
                              ? 'Restock this culture unit'
                              : 'Stock this culture unit'
                        }
                      >
                        {hasPendingValidation
                          ? 'Pending Validation'
                          : hasInitialData
                            ? 'Stocked'
                            : hasBeenHarvested
                              ? 'Restock'
                              : 'Stock'}
                      </Button>
                      {cage.currentPopulation && cage.currentPopulation > 0 && (
                        <Button
                          className="w-full"
                          variant="default"
                          onClick={(e) => handleOpenHarvestDialog(cage, e)}
                        >
                          <CheckCircle className="h-4 w-4 mr-2" />
                          Submit Harvest
                        </Button>
                      )}
                    </CardContent>
                  )}
                </Card>
              </div>
            );
          })}
        </div>

        {cages.length === 0 && (
          <Card>
            <CardContent className="py-12 text-center text-gray-500">
              No culture units at this farm yet. Click "Add Culture Unit" to get started.
            </CardContent>
          </Card>
        )}
      </div>

      {/* Add/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={handleCloseDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingCage ? 'Edit Culture Unit' : 'Add New Culture Unit'}</DialogTitle>
            <DialogDescription>
              {editingCage ? 'Update the details of the culture unit' : 'Enter the details of the new culture unit'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit}>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="name">
                    Name <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g., Cage A"
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="type">
                    Type <span className="text-rose-500">*</span>
                  </Label>
                  <Select
                    value={formData.type}
                    onValueChange={(value) => setFormData({ ...formData, type: value as 'cage' | 'pond' | 'pen' })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cage">Cage</SelectItem>
                      <SelectItem value="pond">Pond</SelectItem>
                      <SelectItem value="pen">Pen</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label htmlFor="capacity">
                  Density <span className="text-rose-500">*</span>
                </Label>
                <Input
                  id="capacity"
                  type="number"
                  value={formData.capacity}
                  onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
                  placeholder="e.g., 50000"
                  required
                />
              </div>

              <div>
                <Label htmlFor="status">Status</Label>
                <Select
                  value={formData.status}
                  onValueChange={(value) => setFormData({ ...formData, status: value as 'active' | 'maintenance' | 'inactive' })}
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

              <div>
                <Label className="mb-2 block">Dimensions (meters)</Label>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Input
                      type="number"
                      step="0.1"
                      value={formData.length}
                      onChange={(e) => setFormData({ ...formData, length: e.target.value })}
                      placeholder="Length"
                    />
                  </div>
                  <div>
                    <Input
                      type="number"
                      step="0.1"
                      value={formData.width}
                      onChange={(e) => setFormData({ ...formData, width: e.target.value })}
                      placeholder="Width"
                    />
                  </div>
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleCloseDialog}>
                Cancel
              </Button>
              <Button type="submit">{editingCage ? 'Update' : 'Add'} Culture Unit</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Calamity Status Dialog */}
      <Dialog open={isCalamityDialogOpen} onOpenChange={setIsCalamityDialogOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {currentUser?.role === 'admin' ? 'Manage' : 'Report'} Calamity Status
            </DialogTitle>
            <DialogDescription>
              {currentUser?.role === 'admin'
                ? `Update ${calamityCage?.name || 'this culture unit'} and its resolution progress`
                : `Report damage for ${calamityCage?.name || 'this culture unit'}`}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCalamitySubmit}>
            <div className="grid gap-4 py-4">
                  <div>
                    <Label htmlFor="calamityType">
                      Calamity Type <span className="text-rose-500">*</span>
                    </Label>
                    <Select
                      value={calamityForm.calamityType}
                      disabled={currentUser?.role === 'admin'}
                      onValueChange={(value) =>
                        setCalamityForm({ ...calamityForm, calamityType: value })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select calamity type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Typhoon">Typhoon</SelectItem>
                        <SelectItem value="Flood">Flood</SelectItem>
                        <SelectItem value="Drought">Drought</SelectItem>
                        <SelectItem value="Earthquake">Earthquake</SelectItem>
                        <SelectItem value="Disease Outbreak">Disease Outbreak</SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {calamityForm.calamityType === 'Other' && (
                    <div>
                      <Label htmlFor="otherCalamityType">
                        Specify Calamity Type <span className="text-rose-500">*</span>
                      </Label>
                      <Input
                        id="otherCalamityType"
                        value={calamityForm.otherCalamityType}
                        disabled={currentUser?.role === 'admin'}
                        onChange={(e) =>
                          setCalamityForm({
                            ...calamityForm,
                            otherCalamityType: e.target.value,
                          })
                        }
                        placeholder="Enter the calamity type"
                        required
                      />
                    </div>
                  )}

                  <div>
                    <Label htmlFor="damagePercentage">
                      Percentage of Damage <span className="text-rose-500">*</span>
                    </Label>
                    <Select
                      value={calamityForm.damagePercentage}
                      disabled={currentUser?.role === 'admin'}
                      onValueChange={(value) =>
                        setCalamityForm({
                          ...calamityForm,
                          damagePercentage: value,
                          otherDamagePercentage:
                            value === 'Other'
                              ? calamityForm.otherDamagePercentage
                              : '',
                        })
                      }
                    >
                      <SelectTrigger id="damagePercentage">
                        <SelectValue placeholder="Select damage percentage" />
                      </SelectTrigger>
                      <SelectContent>
                        {DAMAGE_PERCENTAGES.map((percentage) => (
                          <SelectItem key={percentage} value={percentage}>
                            {percentage}%
                          </SelectItem>
                        ))}
                        <SelectItem value="Other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {calamityForm.damagePercentage === 'Other' && (
                    <div>
                      <Label htmlFor="otherDamagePercentage">
                        Specify Damage Percentage <span className="text-rose-500">*</span>
                      </Label>
                      <div className="relative">
                        <Input
                          id="otherDamagePercentage"
                          type="number"
                          min="1"
                          max="100"
                          value={calamityForm.otherDamagePercentage}
                          disabled={currentUser?.role === 'admin'}
                          onChange={(e) =>
                            setCalamityForm({
                              ...calamityForm,
                              otherDamagePercentage: e.target.value,
                            })
                          }
                          placeholder="Enter 1 to 100"
                          className="pr-8"
                          required
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-500">
                          %
                        </span>
                      </div>
                    </div>
                  )}

                  <div>
                    <Label htmlFor="calamityDescription">Description</Label>
                    <Input
                      id="calamityDescription"
                      value={calamityForm.description}
                      disabled={currentUser?.role === 'admin'}
                      onChange={(e) =>
                        setCalamityForm({ ...calamityForm, description: e.target.value })
                      }
                      placeholder="Describe the impact..."
                    />
                  </div>

                  <div>
                    <Label htmlFor="calamityPhotos">
                      Photos {currentUser?.role !== 'admin' && <span className="text-rose-500">*</span>} (Max 5 photos, 5 MB each)
                    </Label>
                    <Input
                      id="calamityPhotos"
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handlePhotoUpload}
                      className="h-11 cursor-pointer py-1.5 file:mr-3 file:h-8 file:cursor-pointer file:rounded-md file:bg-[#e8c66a] file:px-4 file:font-semibold file:text-[#3f3212] hover:file:bg-[#dfb94f]"
                      disabled={currentUser?.role === 'admin'}
                    />
                    {calamityForm.photos.length > 0 && (
                      <div className="mt-3 grid grid-cols-3 gap-2">
                        {calamityForm.photos.map((photo, index) => (
                          <div key={index} className="relative group">
                            <img
                              src={photo}
                              alt={`Calamity photo ${index + 1}`}
                              className="w-full h-24 object-cover rounded border"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemovePhoto(index)}
                              disabled={currentUser?.role === 'admin'}
                              className="absolute top-1 right-1 bg-rose-500 text-white rounded-full w-5 h-5 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <p className="text-xs text-gray-500 mt-1">
                      {calamityForm.photos.length}/5 photos uploaded. Maximum
                      file size: 5 MB per image.
                    </p>
                  </div>

                  {currentUser?.role === 'admin' && (
                    <>
                      <div className="border-t pt-4">
                        <h4 className="text-sm font-semibold mb-3">Resolution Status (Admin Only)</h4>

                        <div>
                          <Label htmlFor="resolutionStatus">Resolution Status</Label>
                          <Select
                            value={calamityForm.resolutionStatus || 'none'}
                            onValueChange={(value) =>
                              setCalamityForm({ ...calamityForm, resolutionStatus: value === 'none' ? '' : value })
                            }
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select resolution status" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">Not Set</SelectItem>
                              <SelectItem value="pending">Pending Assessment</SelectItem>
                              <SelectItem value="restocked">Restocked</SelectItem>
                              <SelectItem value="recovering">Recovering</SelectItem>
                              <SelectItem value="resolved">Fully Resolved</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        {calamityForm.resolutionStatus && (
                          <div className="mt-3">
                            <Label htmlFor="resolutionNotes">Resolution Notes</Label>
                            <Input
                              id="resolutionNotes"
                              value={calamityForm.resolutionNotes}
                              onChange={(e) =>
                                setCalamityForm({ ...calamityForm, resolutionNotes: e.target.value })
                              }
                              placeholder="Details about restocking, recovery actions, etc."
                            />
                          </div>
                        )}
                      </div>
                    </>
                  )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsCalamityDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Update Status</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Harvest Confirmation Dialog */}
      <Dialog
        open={isHarvestDialogOpen}
        onOpenChange={(open) => {
          setIsHarvestDialogOpen(open);
          if (!open) {
            setHarvestingCage(null);
            setActualHarvestQuantity('');
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Confirm Harvest</DialogTitle>
            <DialogDescription>
              Enter the actual harvest and confirm the completed harvest for{' '}
              {harvestingCage?.name}.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="space-y-3 bg-[#f8fcff] p-4 rounded-md">
              <div className="flex justify-between">
                <span className="text-gray-600">Culture Unit:</span>
                <span className="font-medium">{harvestingCage?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Species:</span>
                <span className="font-medium">{harvestingCage?.species || 'Not assigned'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Current Population:</span>
                <span className="font-medium">{harvestingCage?.currentPopulation?.toLocaleString() || 0} fish</span>
              </div>
              {harvestingCage?.stockingDate && (
                <div className="flex justify-between">
                  <span className="text-gray-600">Stocking Date:</span>
                  <span className="font-medium">{new Date(harvestingCage.stockingDate).toLocaleDateString('en-US')}</span>
                </div>
              )}
            </div>
            <div className="mt-4 space-y-2">
              <Label htmlFor="actualHarvestQuantity">
                Actual Number of Harvest{' '}
                <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="actualHarvestQuantity"
                type="text"
                inputMode="numeric"
                value={actualHarvestQuantity}
                onChange={(event) =>
                  setActualHarvestQuantity(event.target.value)
                }
                placeholder="Enter actual harvested fish"
                required
              />
              <p className="text-xs text-muted-foreground">
                Enter the final number of fish actually harvested.
              </p>
            </div>
            <p className="text-sm text-gray-500 mt-4">
              This will record the harvest in the history and reset the culture unit population to zero.
            </p>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsHarvestDialogOpen(false);
                setHarvestingCage(null);
                setActualHarvestQuantity('');
              }}
            >
              Cancel
            </Button>
            <Button onClick={handleHarvest}>
              <CheckCircle className="h-4 w-4 mr-2" />
              Confirm Harvest
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Stock Dialog */}
      <Dialog open={isInputDialogOpen} onOpenChange={setIsInputDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {inputCage && harvestedCageIds.has(inputCage.id)
                ? 'Restock'
                : 'Stock'}{' '}
              {inputCage?.name}
            </DialogTitle>
            <DialogDescription>
              Enter the{' '}
              {inputCage && harvestedCageIds.has(inputCage.id)
                ? 'new'
                : 'initial'}{' '}
              stock information for this culture unit
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleInputSubmit}>
            <div className="grid gap-4 py-4">
              <div>
                <Label htmlFor="input-waterType">
                  Water Type <span className="text-rose-500">*</span>
                </Label>
                <Select
                  value={inputFormData.waterType}
                  onValueChange={handleInputWaterTypeChange}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="brackish">Brackish Water</SelectItem>
                    <SelectItem value="freshwater">Freshwater</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="input-species">
                  Species <span className="text-rose-500">*</span>
                </Label>
                <Select
                  value={inputFormData.species}
                  onValueChange={handleInputSpeciesChange}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select species" />
                  </SelectTrigger>
                  <SelectContent>
                    {fishSpeciesList.length === 0 ? (
                      <div className="p-2 text-sm text-muted-foreground">
                        No {inputFormData.waterType} species available
                      </div>
                    ) : (
                      fishSpeciesList.map((species) => (
                        <SelectItem key={species} value={species}>
                          {species}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>

              <div>
                  <Label htmlFor="input-currentPopulation">Pieces</Label>
                <Input
                  id="input-currentPopulation"
                  name="pieces"
                  type="text"
                  inputMode="numeric"
                  value={inputFormData.currentPopulation}
                  onChange={(e) => handleInputPiecesChange(e.target.value)}
                  placeholder="e.g., 40000"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="input-stockingDate">Stocking Date</Label>
                  <DatePicker
                    value={inputFormData.stockingDate}
                    onChange={handleInputStockingDateChange}
                    placeholder="Select stocking date"
                  />
                </div>

                <div>
                  <Label htmlFor="input-harvestDate">Expected Harvest Date (Auto-calculated)</Label>
                  <DatePicker
                    value={inputFormData.harvestDate}
                    onChange={() => {}}
                    placeholder="Auto-calculated"
                    disabled={true}
                    className="bg-[#f8fcff]"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Based on species max growth period
                  </p>
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsInputDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">
                Submit{' '}
                {inputCage && harvestedCageIds.has(inputCage.id)
                  ? 'Restock'
                  : 'Stock'}{' '}
                Data
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <CalamitySummaryDialog
        open={isCalamitySummaryOpen}
        onOpenChange={setIsCalamitySummaryOpen}
        cages={cages}
        alerts={calamityAlerts}
        title={`${farm.name} — Dead Fish Summary`}
        showRevenueLost
      />

      <AlertDialog
        open={Boolean(deletingCage)}
        onOpenChange={(open) => {
          if (!open && !isDeletingCage) setDeletingCage(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Culture Unit</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to permanently delete{" "}
              <strong>{deletingCage?.name}</strong>? This will also remove its
              monitoring records, alerts, calamity reports, restocks, and
              harvest history. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeletingCage}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 hover:bg-rose-700"
              disabled={isDeletingCage}
              onClick={(event) => {
                event.preventDefault();
                void confirmDeleteCage();
              }}
            >
              {isDeletingCage ? "Deleting…" : "Delete Permanently"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
    </>
  );
}
