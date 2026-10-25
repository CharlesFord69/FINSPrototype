export interface Province {
  id: string;
  name: string;
  region: string;
}

export interface Municipality {
  id: string;
  name: string;
  provinceId: string;
}

export interface User {
  id: string;
  username: string;
  password: string; // In production, this would be hashed
  role: 'admin' | 'user';
  assignedFarmIds: string[]; // For users, which farms they can access
  twoFactorSecret?: string;
  twoFactorEnabled: boolean;
  createdAt: string;
  lastLogin?: string;
}

export interface Farm {
  id: string;
  name: string;
  municipalityId: string;
  location: string;
  area: number;
  established: string;
  manager: string;
  ownerId?: string; // Owner's ID number
  calamityStatus?: {
    isAffected: boolean;
    calamityType?: string;
    dateReported?: string;
    description?: string;
    updatedBy?: string;
    resolutionStatus?: string; // pending, restocked, recovering, resolved
    resolutionNotes?: string;
    resolvedDate?: string;
    photos?: string[]; // base64 encoded photos
  };
}

export interface Cage {
  id: string;
  name: string;
  type: 'cage' | 'pond';
  waterType: 'saltwater' | 'freshwater';
  farmId: string;
  species: string;
  capacity: number;
  currentPopulation: number;
  estimatedLivestockCount?: number; // Estimated number considering mortality rate
  installDate: string;
  stockingDate?: string; // When livestock was put into the cage/pond
  harvestDate?: string; // When it will be harvested
  currentPH?: number; // Current pH level of the water
  status: 'active' | 'maintenance' | 'inactive';
  dimensions: {
    length: number;
    width: number;
    depth: number;
  };
}

export interface WaterQuality {
  id: string;
  cageId: string;
  timestamp: string;
  temperature: number;
  ph: number;
  dissolvedOxygen: number;
  salinity: number;
  ammonia: number;
  turbidity: number;
  recordedBy: string;
}

export interface FishHealth {
  id: string;
  cageId: string;
  timestamp: string;
  observationType: 'routine' | 'investigation' | 'emergency';
  healthStatus: 'excellent' | 'good' | 'fair' | 'poor' | 'critical';
  mortalityCount: number;
  diseaseObserved: string;
  behaviorNotes: string;
  actionTaken: string;
  recordedBy: string;
}

export interface FeedingRecord {
  id: string;
  cageId: string;
  timestamp: string;
  feedType: string;
  quantityKg: number;
  feedingMethod: 'manual' | 'automatic';
  feedingDuration: number;
  feedConversionRate: number;
  notes: string;
  recordedBy: string;
}

export interface Production {
  id: string;
  cageId: string;
  timestamp: string;
  measurementType: 'sampling' | 'harvest' | 'transfer';
  sampleSize: number;
  averageWeight: number;
  totalBiomass: number;
  growthRate: number;
  survivalRate: number;
  notes: string;
  recordedBy: string;
}

export interface Alert {
  id: string;
  cageId: string;
  cageName?: string;
  type: 'water_quality' | 'fish_health' | 'feeding' | 'system';
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  message: string;
  parameter?: string;
  value?: string;
  threshold?: string;
  timestamp: string;
  status: 'active' | 'acknowledged' | 'resolved';
  acknowledgedBy?: string;
  acknowledgedAt?: string;
  resolvedBy?: string;
  resolvedAt?: string;
}

export interface FishSpecies {
  id: string;
  name: string;
  scientificName?: string;
  waterType: 'saltwater' | 'freshwater';
  mortalityRate: number; // percentage
  optimalTemperature?: {
    min: number;
    max: number;
  };
  optimalPH?: {
    min: number;
    max: number;
  };
  growthRate?: string; // e.g., "fast", "moderate", "slow"
  notes?: string;
  createdAt: string;
}

export interface RestockHistory {
  id: string;
  cageId: string;
  timestamp: string;
  reason: 'harvest' | 'calamity' | 'mortality' | 'other';
  reasonDetails?: string;
  previousPopulation: number;
  newPopulation: number;
  newStockingDate: string;
  newHarvestDate?: string;
  recordedBy: string;
}

export interface WaterQualityThreshold {
  parameter: string;
  min?: number;
  max?: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
}

export const waterQualityThresholds: WaterQualityThreshold[] = [
  {
    parameter: 'temperature',
    min: 18,
    max: 32,
    severity: 'high',
    message: 'Temperature outside optimal range',
  },
  {
    parameter: 'ph',
    min: 6.5,
    max: 9.0,
    severity: 'high',
    message: 'pH level outside safe range',
  },
  {
    parameter: 'dissolvedOxygen',
    min: 5.0,
    severity: 'critical',
    message: 'Dissolved oxygen critically low',
  },
  {
    parameter: 'ammonia',
    max: 0.5,
    severity: 'high',
    message: 'Ammonia levels elevated',
  },
  {
    parameter: 'turbidity',
    max: 30,
    severity: 'medium',
    message: 'High turbidity detected',
  },
];