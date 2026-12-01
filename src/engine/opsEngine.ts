import {
  buildInitialCoordinators,
  buildScenarioStations,
  SCENARIO_CONFIGS,
  SECTORS,
  seedInitialAnomalies,
} from '../data/scenarios';
import {
  ActivityLogEntry,
  AuditSummary,
  ChecklistKey,
  CrisisType,
  DispatchCandidate,
  DispatchRecommendation,
  EscalationTier,
  FaultType,
  FieldCoordinator,
  Incident,
  PrioritizedIncident,
  PriorityScoreBreakdown,
  RootCauseOption,
  ScenarioConfig,
  ScenarioId,
  Sector,
  Severity,
  SimulationState,
  SpareKitType,
  Station,
} from '../types/ops';

export const STATE_VERSION = 1;

/**
 * Geographic adjacency hop table between the 4 operational sectors.
 * Central acts as the district hub (1 hop to all outer sectors).
 */
export const SECTOR_HOP_DISTANCE: Record<Sector, Record<Sector, number>> = {
  North: { North: 0, Central: 1, East: 1, South: 2 },
  Central: { North: 1, Central: 0, South: 1, East: 1 },
  South: { North: 2, Central: 1, South: 0, East: 1 },
  East: { North: 1, Central: 1, South: 1, East: 0 },
};

export function formatShiftClock(startHour: number, elapsedMinutes: number): string {
  const totalMinutes = startHour * 60 + Math.max(0, Math.round(elapsedMinutes));
  const hours = Math.floor(totalMinutes / 60) % 24;
  const mins = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function formatShiftSpan(scenario: ScenarioConfig): string {
  const start = `${String(scenario.startHour).padStart(2, '0')}:00`;
  const end = `${String(scenario.endHour).padStart(2, '0')}:00`;
  return `${start} -> ${end}`;
}

export function getRequiredKitForFault(faultType: FaultType): SpareKitType {
  switch (faultType) {
    case 'POWER_OUTAGE':
      return 'Power Bank/UPS';
    case 'SIGNAL_CONGESTION':
      return '4G/5G Bonding Kit';
    case 'CAMERA_TAMPER':
      return 'Backup Camera';
    case 'STORAGE_FULL':
      return 'Storage Card';
  }
}

export function getDefaultRootCauseForFault(faultType: FaultType): RootCauseOption {
  switch (faultType) {
    case 'POWER_OUTAGE':
      return 'Power Restored / UPS Swap';
    case 'SIGNAL_CONGESTION':
      return 'Dual-SIM Failover / Bonding Swap';
    case 'CAMERA_TAMPER':
      return 'Camera Replaced / Repositioned';
    case 'STORAGE_FULL':
      return 'Storage Card Replaced';
  }
}

/**
 * Computes escalation tier from elapsed incident duration vs SLA threshold.
 * L1: Booth Operator (< 50% of SLA)
 * L2: Sector Coordinator (50% - 99% of SLA)
 * L3: District Command Lead (>= 100% SLA breached)
 */
export function computeEscalationTier(
  minutesElapsed: number,
  slaThresholdMinutes: number
): EscalationTier {
  const safeThreshold = Math.max(1, slaThresholdMinutes);
  if (minutesElapsed >= safeThreshold) {
    return 'L3';
  }
  if (minutesElapsed >= Math.ceil(safeThreshold * 0.5)) {
    return 'L2';
  }
  return 'L1';
}

export function isSlaBreached(incident: Pick<Incident, 'minutesElapsed' | 'slaThresholdMinutes'>): boolean {
  return incident.minutesElapsed >= incident.slaThresholdMinutes;
}

/**
 * Deterministic SLA Priority Score formula for triage ordering.
 * Combines severity weight, sensitive booth criticality, SLA time pressure,
 * and active escalation tier into a single transparent score.
 */
export function computeIncidentPriorityScore(incident: Incident): PriorityScoreBreakdown {
  const severityMap: Record<Severity, number> = {
    Critical: 60,
    High: 38,
    Medium: 20,
  };
  const severityWeight = severityMap[incident.severity];
  const criticalityWeight = incident.criticality === 'Sensitive' ? 22 : 0;

  const safeThreshold = Math.max(1, incident.slaThresholdMinutes);
  const ratio = incident.minutesElapsed / safeThreshold;
  const slaPressureWeight =
    ratio < 1
      ? Math.round(ratio * 40)
      : 60 + Math.min(40, Math.round((incident.minutesElapsed - safeThreshold) * 2));

  const escalationMap: Record<EscalationTier, number> = {
    L1: 0,
    L2: 12,
    L3: 26,
  };
  const escalationWeight = escalationMap[incident.escalationTier];

  return {
    severityWeight,
    criticalityWeight,
    slaPressureWeight,
    escalationWeight,
    total: severityWeight + criticalityWeight + slaPressureWeight + escalationWeight,
  };
}

export function toPrioritizedIncident(incident: Incident): PrioritizedIncident {
  const scoreBreakdown = computeIncidentPriorityScore(incident);
  return {
    ...incident,
    priorityScore: scoreBreakdown.total,
    scoreBreakdown,
  };
}

/**
 * Compares two prioritized incidents. Returns > 0 when `a` outranks `b`.
 * Deterministic tie-breaking by minutesElapsed desc, then incident id asc.
 */
function comparePrioritizedIncidents(a: PrioritizedIncident, b: PrioritizedIncident): number {
  if (a.priorityScore !== b.priorityScore) {
    return a.priorityScore - b.priorityScore;
  }
  if (a.minutesElapsed !== b.minutesElapsed) {
    return a.minutesElapsed - b.minutesElapsed;
  }
  return b.id.localeCompare(a.id);
}

/**
 * Explicit Array-Backed Binary Max-Heap Priority Queue for live SLA incident triage.
 * Supports O(log n) push, pop, update, and remove using an internal index map.
 */
export class IncidentPriorityQueue {
  private heap: PrioritizedIncident[] = [];
  private indexMap = new Map<string, number>();

  constructor(initialIncidents: Incident[] = []) {
    for (const incident of initialIncidents) {
      this.push(incident);
    }
  }

  public size(): number {
    return this.heap.length;
  }

  public has(incidentId: string): boolean {
    return this.indexMap.has(incidentId);
  }

  public peek(): PrioritizedIncident | undefined {
    return this.heap[0];
  }

  public push(incident: Incident): PrioritizedIncident {
    const prioritized = toPrioritizedIncident(incident);
    if (this.indexMap.has(prioritized.id)) {
      this.update(incident);
      return prioritized;
    }
    const idx = this.heap.length;
    this.heap.push(prioritized);
    this.indexMap.set(prioritized.id, idx);
    this.siftUp(idx);
    return prioritized;
  }

  public pop(): PrioritizedIncident | undefined {
    if (this.heap.length === 0) {
      return undefined;
    }
    const top = this.heap[0];
    const last = this.heap.pop()!;
    this.indexMap.delete(top.id);

    if (this.heap.length > 0) {
      this.heap[0] = last;
      this.indexMap.set(last.id, 0);
      this.siftDown(0);
    }
    return top;
  }

  public update(incident: Incident): boolean {
    const idx = this.indexMap.get(incident.id);
    if (idx === undefined) {
      return false;
    }
    this.heap[idx] = toPrioritizedIncident(incident);
    this.siftUp(idx);
    const updatedIdx = this.indexMap.get(incident.id);
    if (updatedIdx !== undefined) {
      this.siftDown(updatedIdx);
    }
    return true;
  }

  public remove(incidentId: string): boolean {
    const idx = this.indexMap.get(incidentId);
    if (idx === undefined) {
      return false;
    }
    const lastIdx = this.heap.length - 1;
    this.indexMap.delete(incidentId);

    if (idx === lastIdx) {
      this.heap.pop();
      return true;
    }

    const replacement = this.heap.pop()!;
    this.heap[idx] = replacement;
    this.indexMap.set(replacement.id, idx);
    this.siftUp(idx);
    const currentIdx = this.indexMap.get(replacement.id);
    if (currentIdx !== undefined) {
      this.siftDown(currentIdx);
    }
    return true;
  }

  /**
   * Returns a non-destructive sorted snapshot in exact max-heap extraction order.
   */
  public getSortedSnapshot(): PrioritizedIncident[] {
    const clone = new IncidentPriorityQueue();
    clone.heap = this.heap.map((item) => ({
      ...item,
      scoreBreakdown: { ...item.scoreBreakdown },
    }));
    clone.indexMap = new Map(this.indexMap);

    const ordered: PrioritizedIncident[] = [];
    while (clone.size() > 0) {
      const next = clone.pop();
      if (next) {
        ordered.push(next);
      }
    }
    return ordered;
  }

  private siftUp(startIndex: number): void {
    let idx = startIndex;
    while (idx > 0) {
      const parentIdx = Math.floor((idx - 1) / 2);
      if (comparePrioritizedIncidents(this.heap[idx], this.heap[parentIdx]) > 0) {
        this.swap(idx, parentIdx);
        idx = parentIdx;
      } else {
        break;
      }
    }
  }

  private siftDown(startIndex: number): void {
    let idx = startIndex;
    const length = this.heap.length;

    while (true) {
      const leftIdx = idx * 2 + 1;
      const rightIdx = idx * 2 + 2;
      let highest = idx;

      if (
        leftIdx < length &&
        comparePrioritizedIncidents(this.heap[leftIdx], this.heap[highest]) > 0
      ) {
        highest = leftIdx;
      }
      if (
        rightIdx < length &&
        comparePrioritizedIncidents(this.heap[rightIdx], this.heap[highest]) > 0
      ) {
        highest = rightIdx;
      }

      if (highest !== idx) {
        this.swap(idx, highest);
        idx = highest;
      } else {
        break;
      }
    }
  }

  private swap(i: number, j: number): void {
    const temp = this.heap[i];
    this.heap[i] = this.heap[j];
    this.heap[j] = temp;
    this.indexMap.set(this.heap[i].id, i);
    this.indexMap.set(this.heap[j].id, j);
  }
}

/**
 * Zone-aware Coordinator & Spare Kit Dispatch scoring algorithm.
 * Matches required spare kit + shortest sector hop + lowest active workload.
 */
export function recommendDispatch(
  incident: Pick<Incident, 'faultType' | 'sector'>,
  station: Pick<Station, 'sector'>,
  coordinators: FieldCoordinator[]
): DispatchRecommendation {
  if (coordinators.length === 0) {
    throw new Error('At least one field coordinator is required for dispatch recommendation.');
  }

  const targetSector = station.sector ?? incident.sector;
  const requiredKit = getRequiredKitForFault(incident.faultType);

  const candidates: DispatchCandidate[] = coordinators.map((coordinator) => {
    const sectorHop = SECTOR_HOP_DISTANCE[coordinator.sector][targetSector];
    const kitMatched = coordinator.carriedKits.includes(requiredKit);

    let sectorProximity: DispatchCandidate['sectorProximity'] = 'Cross-District';
    let sectorScore = 6;
    let baseEta = 26;

    if (sectorHop === 0) {
      sectorProximity = 'Same Sector';
      sectorScore = 40;
      baseEta = 8;
    } else if (sectorHop === 1) {
      sectorProximity = 'Adjacent Sector';
      sectorScore = 22;
      baseEta = 16;
    }

    const kitScore = kitMatched ? 45 : 0;
    const workloadPenalty = coordinator.activeWorkload * 18;
    const capacityPenalty = coordinator.activeWorkload >= coordinator.maxWorkload ? 40 : 0;

    const score = kitScore + sectorScore - workloadPenalty - capacityPenalty;
    const etaMinutes = baseEta + coordinator.activeWorkload * 6;

    const reasons: string[] = [
      kitMatched ? `Carries ${requiredKit}` : `Missing ${requiredKit} (fallback)`,
      `${sectorProximity} (${coordinator.sector} -> ${targetSector})`,
      `Load ${coordinator.activeWorkload}/${coordinator.maxWorkload}`,
    ];

    return {
      coordinator,
      score,
      etaMinutes,
      sectorProximity,
      sectorHop,
      kitMatched,
      requiredKit,
      reasons,
    };
  });

  candidates.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.etaMinutes !== b.etaMinutes) return a.etaMinutes - b.etaMinutes;
    return a.coordinator.id.localeCompare(b.coordinator.id);
  });

  return {
    best: candidates[0],
    candidates,
  };
}

function deterministicUnitNoise(tick: number, stationIndex: number, salt: number): number {
  let x = (tick * 73856093) ^ (stationIndex * 19349663) ^ (salt * 83492791);
  x = ((x >> 16) ^ x) * 0x45d9f3b;
  x = ((x >> 16) ^ x) * 0x45d9f3b;
  x = (x >> 16) ^ x;
  return (Math.abs(x) % 1000) / 1000;
}

function deriveStreamStatus(station: Station): Station['streamStatus'] {
  if (
    station.tamperAlert ||
    station.batteryPct <= 0 ||
    station.signalDbm <= -102 ||
    station.storagePct >= 99
  ) {
    return 'Offline';
  }
  if (
    station.signalDbm <= -88 ||
    station.batteryPct <= 25 ||
    !station.mainsPower ||
    station.storagePct >= 92
  ) {
    return 'Degraded';
  }
  return 'Online';
}

function inferFaultType(station: Station): FaultType {
  if (station.tamperAlert) return 'CAMERA_TAMPER';
  if (!station.mainsPower || station.batteryPct <= 25) return 'POWER_OUTAGE';
  if (station.storagePct >= 92) return 'STORAGE_FULL';
  return 'SIGNAL_CONGESTION';
}

function buildFaultTitle(faultType: FaultType, station: Station): string {
  switch (faultType) {
    case 'CAMERA_TAMPER':
      return 'Camera feed lost -- mounting tamper alarm';
    case 'POWER_OUTAGE':
      return station.batteryPct <= 0
        ? 'Total power blackout -- UPS depleted (0%)'
        : `Mains power lost -- UPS reserve at ${station.batteryPct}%`;
    case 'SIGNAL_CONGESTION':
      return `4G/5G bonding degradation (${station.signalDbm} dBm${station.failoverActive ? ', failover active' : ''})`;
    case 'STORAGE_FULL':
      return `Local edge buffer critical (${station.storagePct}% full)`;
  }
}

function makeIncidentId(seq: number): string {
  return `INC-${String(seq).padStart(3, '0')}`;
}

function restoreStationHardware(station: Station): Station {
  const restoredSignal = Math.max(-72, Math.min(-60, station.signalDbm > -82 ? station.signalDbm : -66));
  const nextHistory = [...station.signalHistory.slice(1), restoredSignal];
  return {
    ...station,
    streamStatus: 'Online',
    tamperAlert: false,
    mainsPower: true,
    batteryPct: Math.max(station.batteryPct, 92),
    signalDbm: restoredSignal,
    signalHistory: nextHistory,
    failoverActive: false,
    storagePct: station.storagePct >= 88 ? 18 : station.storagePct,
  };
}

function recalculateCoordinatorRoster(
  coordinators: FieldCoordinator[],
  incidents: Incident[]
): FieldCoordinator[] {
  const counts = new Map<string, number>();
  for (const inc of incidents) {
    if (inc.status === 'Dispatched' && inc.assignedCoordinatorId) {
      counts.set(
        inc.assignedCoordinatorId,
        (counts.get(inc.assignedCoordinatorId) ?? 0) + 1
      );
    }
  }

  return coordinators.map((coord) => {
    const load = counts.get(coord.id) ?? 0;
    return {
      ...coord,
      activeWorkload: load,
      status: load > 0 ? 'En Route' : 'Available',
    };
  });
}

function prependLogs(
  existing: ActivityLogEntry[],
  entries: ActivityLogEntry[]
): ActivityLogEntry[] {
  return [...entries, ...existing].slice(0, 40);
}

export function createInitialSimulationState(
  scenarioId: ScenarioId = 'election-48'
): SimulationState {
  const scenario = SCENARIO_CONFIGS[scenarioId];
  const baseStations = buildScenarioStations(scenarioId);
  const seeded = seedInitialAnomalies(baseStations, scenarioId);
  const coordinators = buildInitialCoordinators();
  const initialClock = formatShiftClock(scenario.startHour, 60);

  return {
    version: STATE_VERSION,
    scenarioId,
    scenario,
    tickCount: 0,
    elapsedShiftMinutes: 60,
    trackedStationMinutes: 60,
    nextIncidentSeq: seeded.nextIncidentSeq,
    stations: seeded.stations,
    incidents: seeded.incidents,
    coordinators,
    activityLog: [
      {
        id: 'LOG-INIT-1',
        timestampLabel: initialClock,
        level: 'warning',
        message: `${scenario.shortLabel} telemetry live -- 4 active SLA triage items queued`,
      },
      {
        id: 'LOG-INIT-0',
        timestampLabel: '07:24',
        level: 'success',
        message: 'INC-000 resolved on site by Arvind Kumar (9m MTTR)',
      },
    ],
  };
}

/**
 * Advances simulation by `stepMinutes` (default +15 min).
 * Pure deterministic update across station telemetry, SLA timers, escalation tiers,
 * auto-generated threshold incidents, and coordinator resolution completions.
 */
export function advanceTelemetryTick(
  state: SimulationState,
  stepMinutes = 15
): SimulationState {
  const remainingShift = Math.max(
    0,
    state.scenario.shiftDurationMinutes - state.elapsedShiftMinutes
  );
  const delta = Math.min(Math.max(0, stepMinutes), remainingShift);

  if (delta === 0) {
    return state;
  }

  const nextTickCount = state.tickCount + 1;
  const nextElapsedShift = state.elapsedShiftMinutes + delta;
  const nextTrackedMinutes = state.trackedStationMinutes + delta;
  const clockLabel = formatShiftClock(state.scenario.startHour, nextElapsedShift);
  const newLogs: ActivityLogEntry[] = [];

  // 1. Update station telemetry deterministically
  let stations: Station[] = state.stations.map((station, idx) => {
    const noise = deterministicUnitNoise(nextTickCount, idx, state.scenarioId.length);
    const dbmDelta = Math.round((noise - 0.48) * 6); // -3 to +3 dBm drift
    let nextSignal = Math.max(-108, Math.min(-54, station.signalDbm + dbmDelta));

    // Dual-SIM failover engages automatically on degraded signal
    let failoverActive = station.failoverActive;
    if (nextSignal <= -88 && !failoverActive) {
      failoverActive = true;
      nextSignal = Math.min(-58, nextSignal + 3);
    } else if (nextSignal > -80 && failoverActive) {
      failoverActive = false;
    }

    let nextBattery = station.batteryPct;
    if (!station.mainsPower) {
      nextBattery = Math.max(0, station.batteryPct - Math.max(4, Math.round(delta * 0.6)));
    } else if (station.batteryPct < 100) {
      nextBattery = Math.min(100, station.batteryPct + Math.max(2, Math.round(delta * 0.25)));
    }

    const storageGrowth = Math.max(1, Math.round(delta * 0.08));
    const nextStorage = Math.min(100, station.storagePct + storageGrowth);

    // Subtle organic signal fault probability (~2.5% per tick when healthy) to keep live ops dynamic
    if (
      station.streamStatus === 'Online' &&
      noise > 0.976 &&
      nextTickCount % 2 === 1
    ) {
      nextSignal = -93;
      failoverActive = true;
    }

    const draft: Station = {
      ...station,
      signalDbm: nextSignal,
      signalHistory: [...station.signalHistory.slice(1), nextSignal],
      failoverActive,
      batteryPct: nextBattery,
      storagePct: nextStorage,
    };

    const nextStatus = deriveStreamStatus(draft);
    const addOffline = nextStatus === 'Offline' ? delta : 0;
    const addDegraded = nextStatus === 'Degraded' ? delta : 0;
    const nextOfflineMin = station.offlineMinutes + addOffline;
    const nextDegradedMin = station.degradedMinutes + addDegraded;
    const nextDowntime = Number(
      (nextOfflineMin + nextDegradedMin * 0.25).toFixed(2)
    );
    const uptimeRaw =
      ((nextTrackedMinutes - nextDowntime) / nextTrackedMinutes) * 100;
    const nextUptime = Number(Math.max(0, Math.min(100, uptimeRaw)).toFixed(2));

    return {
      ...draft,
      streamStatus: nextStatus,
      offlineMinutes: nextOfflineMin,
      degradedMinutes: nextDegradedMin,
      downtimeMinutes: nextDowntime,
      uptimePct: nextUptime,
    };
  });

  // 2. Advance active incidents & auto-complete dispatched crew ETAs
  const resolvedStationIds = new Set<string>();
  const activeStationIds = new Set<string>();

  const incidents: Incident[] = state.incidents.map((incident) => {
    if (incident.status === 'Resolved') {
      return incident;
    }

    const updatedElapsed = incident.minutesElapsed + delta;
    const updatedTier = computeEscalationTier(
      updatedElapsed,
      incident.slaThresholdMinutes
    );

    if (
      updatedTier === 'L3' &&
      incident.escalationTier !== 'L3'
    ) {
      newLogs.push({
        id: `LOG-${nextTickCount}-ESC-${incident.id}`,
        timestampLabel: clockLabel,
        level: 'danger',
        message: `${incident.id} (${incident.stationId}) escalated to L3 District Command Lead`,
      });
    }

    if (
      incident.status === 'Dispatched' &&
      incident.resolutionEtaRemaining !== undefined
    ) {
      const remainingEta = incident.resolutionEtaRemaining - delta;
      if (remainingEta <= 0) {
        resolvedStationIds.add(incident.stationId);
        newLogs.push({
          id: `LOG-${nextTickCount}-RES-${incident.id}`,
          timestampLabel: clockLabel,
          level: 'success',
          message: `${incident.id} (${incident.stationId}) resolved by ${incident.assignedCoordinatorName ?? 'Field Crew'}`,
        });
        return {
          ...incident,
          minutesElapsed: updatedElapsed,
          escalationTier: updatedTier,
          status: 'Resolved',
          resolutionEtaRemaining: 0,
          resolvedAtShiftMin: nextElapsedShift,
          rootCause: getDefaultRootCauseForFault(incident.faultType),
        };
      }

      activeStationIds.add(incident.stationId);
      return {
        ...incident,
        minutesElapsed: updatedElapsed,
        escalationTier: updatedTier,
        resolutionEtaRemaining: remainingEta,
      };
    }

    activeStationIds.add(incident.stationId);
    return {
      ...incident,
      minutesElapsed: updatedElapsed,
      escalationTier: updatedTier,
    };
  });

  // Restore stations whose dispatched crew arrived & completed repair this tick
  if (resolvedStationIds.size > 0) {
    stations = stations.map((station) =>
      resolvedStationIds.has(station.id)
        ? restoreStationHardware(station)
        : station
    );
  }

  // 3. Auto-open incidents for stations entering Degraded or Offline without active incident
  let nextSeq = state.nextIncidentSeq;
  for (const station of stations) {
    if (
      station.streamStatus !== 'Online' &&
      !activeStationIds.has(station.id)
    ) {
      const faultType = inferFaultType(station);
      const isCritical =
        station.streamStatus === 'Offline' || faultType === 'CAMERA_TAMPER';
      const newIncident: Incident = {
        id: makeIncidentId(nextSeq),
        stationId: station.id,
        stationName: station.name,
        sector: station.sector,
        criticality: station.criticality,
        faultType,
        title: buildFaultTitle(faultType, station),
        severity: isCritical ? 'Critical' : 'High',
        slaThresholdMinutes: isCritical ? 15 : 30,
        minutesElapsed: 0,
        escalationTier: 'L1',
        status: 'Open',
        createdAtShiftMin: nextElapsedShift,
      };
      nextSeq += 1;
      incidents.push(newIncident);
      activeStationIds.add(station.id);

      newLogs.push({
        id: `LOG-${nextTickCount}-OPEN-${newIncident.id}`,
        timestampLabel: clockLabel,
        level: isCritical ? 'danger' : 'warning',
        message: `${newIncident.id} opened for ${station.id} (${station.streamStatus}: ${faultType})`,
      });
    }
  }

  const coordinators = recalculateCoordinatorRoster(state.coordinators, incidents);

  return {
    ...state,
    tickCount: nextTickCount,
    elapsedShiftMinutes: nextElapsedShift,
    trackedStationMinutes: nextTrackedMinutes,
    nextIncidentSeq: nextSeq,
    stations,
    incidents,
    coordinators,
    activityLog: prependLogs(state.activityLog, newLogs),
  };
}

/**
 * Injects an operational crisis into the live grid for tabletop SLA & dispatch testing.
 */
export function injectCrisis(
  state: SimulationState,
  crisisType: CrisisType,
  preferredSector?: Sector
): SimulationState {
  const clockLabel = formatShiftClock(
    state.scenario.startHour,
    state.elapsedShiftMinutes
  );

  const sectorToHit =
    preferredSector ?? SECTORS[state.tickCount % SECTORS.length];

  const activeIncidentStations = new Set(
    state.incidents.filter((i) => i.status !== 'Resolved').map((i) => i.stationId)
  );

  let stations = state.stations.map((s) => ({
    ...s,
    signalHistory: [...s.signalHistory],
  }));
  const incidents = [...state.incidents];
  let nextSeq = state.nextIncidentSeq;
  let logMessage = '';

  if (crisisType === 'SECTOR_POWER_OUTAGE') {
    const targets = stations
      .filter((s) => s.sector === sectorToHit && s.streamStatus !== 'Offline')
      .slice(0, 4);

    targets.forEach((target, idx) => {
      const sIdx = stations.findIndex((s) => s.id === target.id);
      const batteryDrop = idx < 2 ? 0 : 14;
      const nextStatus = batteryDrop === 0 ? 'Offline' : 'Degraded';
      stations[sIdx] = {
        ...stations[sIdx],
        mainsPower: false,
        batteryPct: batteryDrop,
        streamStatus: nextStatus,
      };

      if (!activeIncidentStations.has(target.id)) {
        const isCritical = nextStatus === 'Offline';
        incidents.push({
          id: makeIncidentId(nextSeq),
          stationId: target.id,
          stationName: target.name,
          sector: target.sector,
          criticality: target.criticality,
          faultType: 'POWER_OUTAGE',
          title: buildFaultTitle('POWER_OUTAGE', stations[sIdx]),
          severity: isCritical ? 'Critical' : 'High',
          slaThresholdMinutes: isCritical ? 15 : 30,
          minutesElapsed: 1,
          escalationTier: 'L1',
          status: 'Open',
          createdAtShiftMin: state.elapsedShiftMinutes,
        });
        nextSeq += 1;
        activeIncidentStations.add(target.id);
      }
    });
    logMessage = `CRISIS: ${sectorToHit} Sector power outage impacted ${targets.length} stations`;
  } else if (crisisType === 'TOWER_CONGESTION') {
    const targets = stations
      .filter((s) => s.sector === sectorToHit)
      .slice(0, 4);

    targets.forEach((target, idx) => {
      const sIdx = stations.findIndex((s) => s.id === target.id);
      const congestedSignal = idx === 0 ? -103 : -95;
      const nextStatus = congestedSignal <= -102 ? 'Offline' : 'Degraded';
      stations[sIdx] = {
        ...stations[sIdx],
        signalDbm: congestedSignal,
        signalHistory: [...stations[sIdx].signalHistory.slice(1), congestedSignal],
        failoverActive: true,
        streamStatus: nextStatus,
      };

      if (!activeIncidentStations.has(target.id)) {
        const isCritical = nextStatus === 'Offline';
        incidents.push({
          id: makeIncidentId(nextSeq),
          stationId: target.id,
          stationName: target.name,
          sector: target.sector,
          criticality: target.criticality,
          faultType: 'SIGNAL_CONGESTION',
          title: buildFaultTitle('SIGNAL_CONGESTION', stations[sIdx]),
          severity: isCritical ? 'Critical' : 'High',
          slaThresholdMinutes: isCritical ? 15 : 30,
          minutesElapsed: 1,
          escalationTier: 'L1',
          status: 'Open',
          createdAtShiftMin: state.elapsedShiftMinutes,
        });
        nextSeq += 1;
        activeIncidentStations.add(target.id);
      }
    });
    logMessage = `CRISIS: 4G/5G tower congestion degraded ${targets.length} nodes in ${sectorToHit} Sector`;
  } else {
    // CAMERA_TAMPER: target up to 2 Sensitive stations currently Online
    const sensitiveCandidates = stations.filter(
      (s) => s.criticality === 'Sensitive' && s.streamStatus !== 'Offline'
    );
    const fallbackCandidates = stations.filter((s) => s.streamStatus !== 'Offline');
    const targets = (sensitiveCandidates.length > 0 ? sensitiveCandidates : fallbackCandidates).slice(0, 2);

    targets.forEach((target) => {
      const sIdx = stations.findIndex((s) => s.id === target.id);
      stations[sIdx] = {
        ...stations[sIdx],
        tamperAlert: true,
        streamStatus: 'Offline',
      };

      if (!activeIncidentStations.has(target.id)) {
        incidents.push({
          id: makeIncidentId(nextSeq),
          stationId: target.id,
          stationName: target.name,
          sector: target.sector,
          criticality: target.criticality,
          faultType: 'CAMERA_TAMPER',
          title: buildFaultTitle('CAMERA_TAMPER', stations[sIdx]),
          severity: 'Critical',
          slaThresholdMinutes: 15,
          minutesElapsed: 2,
          escalationTier: 'L1',
          status: 'Open',
          createdAtShiftMin: state.elapsedShiftMinutes,
        });
        nextSeq += 1;
        activeIncidentStations.add(target.id);
      }
    });
    logMessage = `ALERT: Camera tamper triggered at ${targets.map((t) => t.id).join(', ')}`;
  }

  return {
    ...state,
    tickCount: state.tickCount + 1,
    nextIncidentSeq: nextSeq,
    stations,
    incidents,
    activityLog: prependLogs(state.activityLog, [
      {
        id: `LOG-CRISIS-${state.tickCount}-${nextSeq}`,
        timestampLabel: clockLabel,
        level: 'danger',
        message: logMessage,
      },
    ]),
  };
}

export function dispatchCoordinatorToIncident(
  state: SimulationState,
  incidentId: string,
  coordinatorId?: string
): SimulationState {
  const targetIncident = state.incidents.find((i) => i.id === incidentId);
  if (!targetIncident || targetIncident.status === 'Resolved') {
    return state;
  }

  const station = state.stations.find((s) => s.id === targetIncident.stationId);
  if (!station) {
    return state;
  }

  const recommendation = recommendDispatch(
    targetIncident,
    station,
    state.coordinators
  );
  const chosen = coordinatorId
    ? recommendation.candidates.find((c) => c.coordinator.id === coordinatorId) ??
      recommendation.best
    : recommendation.best;

  const incidents = state.incidents.map((inc) =>
    inc.id === incidentId
      ? {
          ...inc,
          status: 'Dispatched' as const,
          assignedCoordinatorId: chosen.coordinator.id,
          assignedCoordinatorName: chosen.coordinator.name,
          dispatchedKit: chosen.requiredKit,
          resolutionEtaRemaining: chosen.etaMinutes,
        }
      : inc
  );

  const coordinators = recalculateCoordinatorRoster(state.coordinators, incidents);
  const clockLabel = formatShiftClock(
    state.scenario.startHour,
    state.elapsedShiftMinutes
  );

  return {
    ...state,
    incidents,
    coordinators,
    activityLog: prependLogs(state.activityLog, [
      {
        id: `LOG-DISP-${incidentId}-${Date.now()}`,
        timestampLabel: clockLabel,
        level: 'info',
        message: `Dispatched ${chosen.coordinator.name} (${chosen.sectorProximity}, ETA ${chosen.etaMinutes}m, ${chosen.requiredKit}) to ${targetIncident.stationId}`,
      },
    ]),
  };
}

export function resolveIncident(
  state: SimulationState,
  incidentId: string,
  rootCause?: RootCauseOption
): SimulationState {
  const targetIncident = state.incidents.find((i) => i.id === incidentId);
  if (!targetIncident || targetIncident.status === 'Resolved') {
    return state;
  }

  const finalRootCause =
    rootCause ?? getDefaultRootCauseForFault(targetIncident.faultType);

  const incidents = state.incidents.map((inc) =>
    inc.id === incidentId
      ? {
          ...inc,
          status: 'Resolved' as const,
          resolutionEtaRemaining: 0,
          resolvedAtShiftMin: state.elapsedShiftMinutes,
          rootCause: finalRootCause,
        }
      : inc
  );

  const hasOtherOpenForStation = incidents.some(
    (inc) =>
      inc.stationId === targetIncident.stationId && inc.status !== 'Resolved'
  );

  const stations = hasOtherOpenForStation
    ? state.stations
    : state.stations.map((s) =>
        s.id === targetIncident.stationId ? restoreStationHardware(s) : s
      );

  const coordinators = recalculateCoordinatorRoster(state.coordinators, incidents);
  const clockLabel = formatShiftClock(
    state.scenario.startHour,
    state.elapsedShiftMinutes
  );

  return {
    ...state,
    stations,
    incidents,
    coordinators,
    activityLog: prependLogs(state.activityLog, [
      {
        id: `LOG-CLOSE-${incidentId}-${state.tickCount}`,
        timestampLabel: clockLabel,
        level: 'success',
        message: `${incidentId} (${targetIncident.stationId}) marked resolved: ${finalRootCause}`,
      },
    ]),
  };
}

export function simulateStationFault(
  state: SimulationState,
  stationId: string,
  faultType: FaultType = 'SIGNAL_CONGESTION'
): SimulationState {
  const station = state.stations.find((s) => s.id === stationId);
  if (!station) return state;

  const updatedStations = state.stations.map((s) => {
    if (s.id !== stationId) return s;
    if (faultType === 'CAMERA_TAMPER') {
      return { ...s, tamperAlert: true, streamStatus: 'Offline' as const };
    }
    if (faultType === 'POWER_OUTAGE') {
      return {
        ...s,
        mainsPower: false,
        batteryPct: 12,
        streamStatus: 'Degraded' as const,
      };
    }
    if (faultType === 'STORAGE_FULL') {
      return { ...s, storagePct: 95, streamStatus: 'Degraded' as const };
    }
    return {
      ...s,
      signalDbm: -96,
      signalHistory: [...s.signalHistory.slice(1), -96],
      failoverActive: true,
      streamStatus: 'Degraded' as const,
    };
  });

  const existingOpen = state.incidents.some(
    (i) => i.stationId === stationId && i.status !== 'Resolved'
  );
  const targetUpdated = updatedStations.find((s) => s.id === stationId)!;
  const incidents = [...state.incidents];
  let nextSeq = state.nextIncidentSeq;

  if (!existingOpen) {
    const isCritical = targetUpdated.streamStatus === 'Offline';
    incidents.push({
      id: makeIncidentId(nextSeq),
      stationId: targetUpdated.id,
      stationName: targetUpdated.name,
      sector: targetUpdated.sector,
      criticality: targetUpdated.criticality,
      faultType,
      title: buildFaultTitle(faultType, targetUpdated),
      severity: isCritical ? 'Critical' : 'High',
      slaThresholdMinutes: isCritical ? 15 : 30,
      minutesElapsed: 0,
      escalationTier: 'L1',
      status: 'Open',
      createdAtShiftMin: state.elapsedShiftMinutes,
    });
    nextSeq += 1;
  }

  return {
    ...state,
    nextIncidentSeq: nextSeq,
    stations: updatedStations,
    incidents,
  };
}

export function restoreStationStream(
  state: SimulationState,
  stationId: string
): SimulationState {
  const activeForStation = state.incidents.filter(
    (i) => i.stationId === stationId && i.status !== 'Resolved'
  );

  let nextState = state;
  for (const inc of activeForStation) {
    nextState = resolveIncident(
      nextState,
      inc.id,
      'Auto-Recovered / Link Stabilized'
    );
  }

  return {
    ...nextState,
    stations: nextState.stations.map((s) =>
      s.id === stationId ? restoreStationHardware(s) : s
    ),
  };
}

export function toggleStationChecklist(
  state: SimulationState,
  stationId: string,
  key: ChecklistKey
): SimulationState {
  return {
    ...state,
    stations: state.stations.map((s) =>
      s.id === stationId
        ? {
            ...s,
            checklist: {
              ...s.checklist,
              [key]: !s.checklist[key],
            },
          }
        : s
    ),
  };
}

export function bulkVerifySectorChecklist(
  state: SimulationState,
  sector: Sector | 'ALL',
  value: boolean
): SimulationState {
  return {
    ...state,
    stations: state.stations.map((s) =>
      sector === 'ALL' || s.sector === sector
        ? {
            ...s,
            checklist: {
              cameraUnit: value,
              bondingKit: value,
              powerBackup: value,
              localStorage: value,
              operatorSop: value,
            },
          }
        : s
    ),
  };
}

export function toggleStationAuditSignoff(
  state: SimulationState,
  stationId: string,
  field: 'footageVerified' | 'demobVerified'
): SimulationState {
  return {
    ...state,
    stations: state.stations.map((s) =>
      s.id === stationId ? { ...s, [field]: !s[field] } : s
    ),
  };
}

export function bulkSetAuditSignoff(
  state: SimulationState,
  field: 'footageVerified' | 'demobVerified',
  value: boolean
): SimulationState {
  return {
    ...state,
    stations: state.stations.map((s) => ({ ...s, [field]: value })),
  };
}

/**
 * Computes SLA compliance, contractual penalty tier, MTTR, and closure readiness.
 */
export function computeAuditSummary(state: SimulationState): AuditSummary {
  const totalStations = state.stations.length;
  let onlineCount = 0;
  let degradedCount = 0;
  let offlineCount = 0;
  let uptimeSum = 0;
  let footageVerifiedCount = 0;
  let demobVerifiedCount = 0;
  let passedChecks = 0;
  const totalChecks = totalStations * 5;

  for (const s of state.stations) {
    if (s.streamStatus === 'Online') onlineCount += 1;
    else if (s.streamStatus === 'Degraded') degradedCount += 1;
    else offlineCount += 1;

    uptimeSum += s.uptimePct;
    if (s.footageVerified) footageVerifiedCount += 1;
    if (s.demobVerified) demobVerifiedCount += 1;

    const c = s.checklist;
    if (c.cameraUnit) passedChecks += 1;
    if (c.bondingKit) passedChecks += 1;
    if (c.powerBackup) passedChecks += 1;
    if (c.localStorage) passedChecks += 1;
    if (c.operatorSop) passedChecks += 1;
  }

  const overallUptimePct =
    totalStations > 0 ? Number((uptimeSum / totalStations).toFixed(2)) : 100;

  let penaltyBandLabel = 'Tier 0 -- Full SLA Compliance (>= 99.50%)';
  let penaltyPct = 0;
  if (overallUptimePct < 95) {
    penaltyBandLabel = 'Tier 3 -- Critical SLA Breach (< 95.00%)';
    penaltyPct = 10;
  } else if (overallUptimePct < 98) {
    penaltyBandLabel = 'Tier 2 -- Major Variance (95.00% - 97.99%)';
    penaltyPct = 5;
  } else if (overallUptimePct < 99.5) {
    penaltyBandLabel = 'Tier 1 -- Minor Variance (98.00% - 99.49%)';
    penaltyPct = 2;
  }

  const totalIncidents = state.incidents.length;
  const openIncidents = state.incidents.filter((i) => i.status !== 'Resolved').length;
  const resolvedList = state.incidents.filter((i) => i.status === 'Resolved');
  const resolvedIncidents = resolvedList.length;
  const slaBreachCount = state.incidents.filter((i) => isSlaBreached(i)).length;

  const mttrMinutes =
    resolvedIncidents > 0
      ? Number(
          (
            resolvedList.reduce((acc, inc) => acc + inc.minutesElapsed, 0) /
            resolvedIncidents
          ).toFixed(1)
        )
      : 0;

  return {
    overallUptimePct,
    onlineCount,
    degradedCount,
    offlineCount,
    totalStations,
    totalIncidents,
    openIncidents,
    resolvedIncidents,
    slaBreachCount,
    mttrMinutes,
    penaltyBandLabel,
    penaltyPct,
    netPayablePct: 100 - penaltyPct,
    footageArchivePct:
      totalStations > 0
        ? Math.round((footageVerifiedCount / totalStations) * 100)
        : 0,
    demobilisationReadinessPct:
      totalStations > 0
        ? Math.round((demobVerifiedCount / totalStations) * 100)
        : 0,
    kitReadinessPct:
      totalChecks > 0 ? Math.round((passedChecks / totalChecks) * 100) : 0,
  };
}

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateAuditCsv(state: SimulationState): string {
  const summary = computeAuditSummary(state);
  const currentClock = formatShiftClock(
    state.scenario.startHour,
    state.elapsedShiftMinutes
  );

  const lines: string[] = [
    [
      'Scenario',
      'Clock',
      'OverallUptimePct',
      'PenaltyTier',
      'PenaltyPct',
      'NetPayablePct',
      'SLABreachCount',
      'MTTR_Min',
    ]
      .map(escapeCsvCell)
      .join(','),
    [
      state.scenario.name,
      currentClock,
      summary.overallUptimePct,
      summary.penaltyBandLabel,
      summary.penaltyPct,
      summary.netPayablePct,
      summary.slaBreachCount,
      summary.mttrMinutes,
    ]
      .map(escapeCsvCell)
      .join(','),
    '',
    [
      'StationID',
      'StationName',
      'Sector',
      'Criticality',
      'StreamStatus',
      'SignalDbm',
      'BatteryPct',
      'StoragePct',
      'OfflineMin',
      'DegradedMin',
      'EffectiveDowntimeMin',
      'UptimePct',
      'FootageVerified',
      'DemobVerified',
      'Operator',
    ]
      .map(escapeCsvCell)
      .join(','),
  ];

  for (const s of state.stations) {
    lines.push(
      [
        s.id,
        s.name,
        s.sector,
        s.criticality,
        s.streamStatus,
        s.signalDbm,
        s.batteryPct,
        s.storagePct,
        s.offlineMinutes,
        s.degradedMinutes,
        s.downtimeMinutes,
        s.uptimePct,
        s.footageVerified,
        s.demobVerified,
        s.operatorName,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return lines.join('\n');
}

export function generateShiftPackJson(state: SimulationState): string {
  const summary = computeAuditSummary(state);
  const queue = new IncidentPriorityQueue(
    state.incidents.filter((i) => i.status !== 'Resolved')
  );

  return JSON.stringify(
    {
      exportedAtClock: formatShiftClock(
        state.scenario.startHour,
        state.elapsedShiftMinutes
      ),
      scenario: state.scenario,
      auditSummary: summary,
      activePriorityQueue: queue.getSortedSnapshot(),
      coordinators: state.coordinators,
      stations: state.stations,
      resolvedIncidents: state.incidents.filter((i) => i.status === 'Resolved'),
    },
    null,
    2
  );
}
