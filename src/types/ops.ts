export type ScenarioId = 'election-48' | 'exam-36';

export type Sector = 'North' | 'Central' | 'South' | 'East';

export type StreamStatus = 'Online' | 'Degraded' | 'Offline';

export type Criticality = 'Sensitive' | 'Standard';

export type Severity = 'Critical' | 'High' | 'Medium';

export type EscalationTier = 'L1' | 'L2' | 'L3';

export type SpareKitType =
  | '4G/5G Bonding Kit'
  | 'Backup Camera'
  | 'Power Bank/UPS'
  | 'Storage Card';

export type FaultType =
  | 'POWER_OUTAGE'
  | 'SIGNAL_CONGESTION'
  | 'CAMERA_TAMPER'
  | 'STORAGE_FULL';

export type CrisisType =
  | 'SECTOR_POWER_OUTAGE'
  | 'TOWER_CONGESTION'
  | 'CAMERA_TAMPER';

export type ChecklistKey =
  | 'cameraUnit'
  | 'bondingKit'
  | 'powerBackup'
  | 'localStorage'
  | 'operatorSop';

export type RootCauseOption =
  | 'Power Restored / UPS Swap'
  | 'Dual-SIM Failover / Bonding Swap'
  | 'Camera Replaced / Repositioned'
  | 'Storage Card Replaced'
  | 'Auto-Recovered / Link Stabilized';

export interface StationChecklist {
  cameraUnit: boolean;
  bondingKit: boolean;
  powerBackup: boolean;
  localStorage: boolean;
  operatorSop: boolean;
}

export interface Station {
  id: string;
  name: string;
  sector: Sector;
  criticality: Criticality;
  streamStatus: StreamStatus;
  signalDbm: number;
  signalHistory: number[];
  primaryCarrier: 'Jio 5G' | 'Airtel 4G';
  backupCarrier: 'Airtel 4G' | 'BSNL 4G';
  failoverActive: boolean;
  batteryPct: number;
  mainsPower: boolean;
  storagePct: number;
  tamperAlert: boolean;
  offlineMinutes: number;
  degradedMinutes: number;
  downtimeMinutes: number;
  uptimePct: number;
  operatorName: string;
  operatorPhone: string;
  cameraSerial: string;
  bondingUnitId: string;
  checklist: StationChecklist;
  footageVerified: boolean;
  demobVerified: boolean;
}

export interface Incident {
  id: string;
  stationId: string;
  stationName: string;
  sector: Sector;
  criticality: Criticality;
  faultType: FaultType;
  title: string;
  severity: Severity;
  slaThresholdMinutes: number;
  minutesElapsed: number;
  escalationTier: EscalationTier;
  status: 'Open' | 'Dispatched' | 'Resolved';
  createdAtShiftMin: number;
  assignedCoordinatorId?: string;
  assignedCoordinatorName?: string;
  dispatchedKit?: SpareKitType;
  resolutionEtaRemaining?: number;
  resolvedAtShiftMin?: number;
  rootCause?: RootCauseOption;
}

export interface PriorityScoreBreakdown {
  severityWeight: number;
  criticalityWeight: number;
  slaPressureWeight: number;
  escalationWeight: number;
  total: number;
}

export interface PrioritizedIncident extends Incident {
  priorityScore: number;
  scoreBreakdown: PriorityScoreBreakdown;
}

export interface FieldCoordinator {
  id: string;
  name: string;
  sector: Sector;
  phone: string;
  activeWorkload: number;
  maxWorkload: number;
  status: 'Available' | 'En Route' | 'On Site';
  carriedKits: SpareKitType[];
}

export interface DispatchCandidate {
  coordinator: FieldCoordinator;
  score: number;
  etaMinutes: number;
  sectorProximity: 'Same Sector' | 'Adjacent Sector' | 'Cross-District';
  sectorHop: number;
  kitMatched: boolean;
  requiredKit: SpareKitType;
  reasons: string[];
}

export interface DispatchRecommendation {
  best: DispatchCandidate;
  candidates: DispatchCandidate[];
}

export interface AuditSummary {
  overallUptimePct: number;
  onlineCount: number;
  degradedCount: number;
  offlineCount: number;
  totalStations: number;
  totalIncidents: number;
  openIncidents: number;
  resolvedIncidents: number;
  slaBreachCount: number;
  mttrMinutes: number;
  penaltyBandLabel: string;
  penaltyPct: number;
  netPayablePct: number;
  footageArchivePct: number;
  demobilisationReadinessPct: number;
  kitReadinessPct: number;
}

export interface ActivityLogEntry {
  id: string;
  timestampLabel: string;
  level: 'info' | 'warning' | 'danger' | 'success';
  message: string;
}

export interface ScenarioConfig {
  id: ScenarioId;
  name: string;
  shortLabel: string;
  dayLabel: string;
  startHour: number;
  endHour: number;
  shiftDurationMinutes: number;
  stationCount: number;
}

export interface SimulationState {
  version: number;
  scenarioId: ScenarioId;
  scenario: ScenarioConfig;
  tickCount: number;
  elapsedShiftMinutes: number;
  trackedStationMinutes: number;
  nextIncidentSeq: number;
  stations: Station[];
  incidents: Incident[];
  coordinators: FieldCoordinator[];
  activityLog: ActivityLogEntry[];
}
