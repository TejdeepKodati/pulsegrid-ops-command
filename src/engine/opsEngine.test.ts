import { describe, expect, it } from 'vitest';
import {
  advanceTelemetryTick,
  bulkSetAuditSignoff,
  bulkVerifySectorChecklist,
  computeAuditSummary,
  computeEscalationTier,
  computeIncidentPriorityScore,
  createInitialSimulationState,
  dispatchCoordinatorToIncident,
  formatShiftClock,
  generateAuditCsv,
  generateShiftPackJson,
  IncidentPriorityQueue,
  injectCrisis,
  recommendDispatch,
  resolveIncident,
  restoreStationStream,
  simulateStationFault,
  toggleStationAuditSignoff,
  toggleStationChecklist,
} from './opsEngine';
import { FieldCoordinator, Incident } from '../types/ops';

function makeIncident(overrides: Partial<Incident>): Incident {
  return {
    id: 'INC-TEST-1',
    stationId: 'PS-N01',
    stationName: 'Test Station',
    sector: 'North',
    criticality: 'Standard',
    faultType: 'SIGNAL_CONGESTION',
    title: 'Test Fault',
    severity: 'Medium',
    slaThresholdMinutes: 30,
    minutesElapsed: 5,
    escalationTier: 'L1',
    status: 'Open',
    createdAtShiftMin: 30,
    ...overrides,
  };
}

describe('IncidentPriorityQueue (Binary Max-Heap)', () => {
  it('orders incidents deterministically by computed SLA priority score and pops highest first', () => {
    const low = makeIncident({
      id: 'INC-LOW',
      severity: 'Medium',
      criticality: 'Standard',
      minutesElapsed: 4,
      escalationTier: 'L1',
    });
    const highSensitive = makeIncident({
      id: 'INC-SENS',
      severity: 'High',
      criticality: 'Sensitive',
      minutesElapsed: 18,
      escalationTier: 'L2',
    });
    const criticalBreached = makeIncident({
      id: 'INC-CRIT',
      severity: 'Critical',
      criticality: 'Sensitive',
      slaThresholdMinutes: 15,
      minutesElapsed: 17,
      escalationTier: 'L3',
    });

    const queue = new IncidentPriorityQueue([low, highSensitive, criticalBreached]);
    expect(queue.size()).toBe(3);
    expect(queue.peek()?.id).toBe('INC-CRIT');

    const snapshot = queue.getSortedSnapshot();
    expect(snapshot.map((i) => i.id)).toEqual(['INC-CRIT', 'INC-SENS', 'INC-LOW']);
    // Snapshot must be non-destructive
    expect(queue.size()).toBe(3);

    expect(queue.pop()?.id).toBe('INC-CRIT');
    expect(queue.pop()?.id).toBe('INC-SENS');
    expect(queue.pop()?.id).toBe('INC-LOW');
    expect(queue.pop()).toBeUndefined();
  });

  it('re-heapifies cleanly on O(log n) update and arbitrary remove', () => {
    const a = makeIncident({ id: 'INC-A', severity: 'Medium', minutesElapsed: 5 });
    const b = makeIncident({ id: 'INC-B', severity: 'High', minutesElapsed: 10 });
    const c = makeIncident({ id: 'INC-C', severity: 'Critical', slaThresholdMinutes: 15, minutesElapsed: 8 });

    const queue = new IncidentPriorityQueue([a, b, c]);
    expect(queue.peek()?.id).toBe('INC-C');

    // Escalate INC-A into an L3 breached Critical outage
    const updated = queue.update({
      ...a,
      severity: 'Critical',
      criticality: 'Sensitive',
      slaThresholdMinutes: 15,
      minutesElapsed: 22,
      escalationTier: 'L3',
    });
    expect(updated).toBe(true);
    expect(queue.peek()?.id).toBe('INC-A');

    // Remove top and verify remaining order
    expect(queue.remove('INC-A')).toBe(true);
    expect(queue.has('INC-A')).toBe(false);
    expect(queue.peek()?.id).toBe('INC-C');
    expect(queue.size()).toBe(2);
  });

  it('breaks identical priority scores deterministically by minutesElapsed desc then id asc', () => {
    const i2 = makeIncident({ id: 'INC-002', minutesElapsed: 6 });
    const i1 = makeIncident({ id: 'INC-001', minutesElapsed: 6 });
    const queue = new IncidentPriorityQueue([i2, i1]);

    expect(queue.pop()?.id).toBe('INC-001');
    expect(queue.pop()?.id).toBe('INC-002');
  });
});

describe('Escalation Tiers & Priority Scoring', () => {
  it('transitions cleanly across L1 -> L2 -> L3 at 50% and 100% SLA thresholds', () => {
    expect(computeEscalationTier(0, 15)).toBe('L1');
    expect(computeEscalationTier(7, 15)).toBe('L1');
    expect(computeEscalationTier(8, 15)).toBe('L2');
    expect(computeEscalationTier(14, 15)).toBe('L2');
    expect(computeEscalationTier(15, 15)).toBe('L3');
    expect(computeEscalationTier(22, 15)).toBe('L3');

    expect(computeEscalationTier(14, 30)).toBe('L1');
    expect(computeEscalationTier(15, 30)).toBe('L2');
    expect(computeEscalationTier(30, 30)).toBe('L3');
  });

  it('assigns higher priority score to sensitive breached nodes than standard early warnings', () => {
    const sensitiveBreached = computeIncidentPriorityScore(
      makeIncident({
        severity: 'Critical',
        criticality: 'Sensitive',
        slaThresholdMinutes: 15,
        minutesElapsed: 20,
        escalationTier: 'L3',
      })
    );
    const standardEarly = computeIncidentPriorityScore(
      makeIncident({
        severity: 'Medium',
        criticality: 'Standard',
        slaThresholdMinutes: 30,
        minutesElapsed: 4,
        escalationTier: 'L1',
      })
    );

    expect(sensitiveBreached.total).toBeGreaterThan(standardEarly.total);
    expect(sensitiveBreached.criticalityWeight).toBe(22);
    expect(sensitiveBreached.escalationWeight).toBe(26);
  });
});

describe('Zone-Aware Coordinator & Spare Kit Dispatch', () => {
  const coordinators: FieldCoordinator[] = [
    {
      id: 'FC-1',
      name: 'North Power Lead',
      sector: 'North',
      phone: '9999900001',
      activeWorkload: 0,
      maxWorkload: 3,
      status: 'Available',
      carriedKits: ['Power Bank/UPS', 'Storage Card'],
    },
    {
      id: 'FC-2',
      name: 'Central Camera Lead',
      sector: 'Central',
      phone: '9999900002',
      activeWorkload: 0,
      maxWorkload: 3,
      status: 'Available',
      carriedKits: ['Backup Camera', '4G/5G Bonding Kit'],
    },
    {
      id: 'FC-3',
      name: 'South Overloaded Lead',
      sector: 'South',
      phone: '9999900003',
      activeWorkload: 3,
      maxWorkload: 3,
      status: 'En Route',
      carriedKits: ['Backup Camera'],
    },
  ];

  it('matches required spare kit, shortest sector hop, and lowest workload', () => {
    const powerRec = recommendDispatch(
      { faultType: 'POWER_OUTAGE', sector: 'North' },
      { sector: 'North' },
      coordinators
    );
    expect(powerRec.best.coordinator.id).toBe('FC-1');
    expect(powerRec.best.kitMatched).toBe(true);
    expect(powerRec.best.sectorProximity).toBe('Same Sector');
    expect(powerRec.best.etaMinutes).toBe(8);

    // Camera tamper in North should prefer Central (Adjacent + Backup Camera) over North (no camera) and South (overloaded)
    const camRec = recommendDispatch(
      { faultType: 'CAMERA_TAMPER', sector: 'North' },
      { sector: 'North' },
      coordinators
    );
    expect(camRec.best.coordinator.id).toBe('FC-2');
    expect(camRec.best.kitMatched).toBe(true);
    expect(camRec.best.sectorProximity).toBe('Adjacent Sector');
    expect(camRec.best.etaMinutes).toBe(16);
  });
});

describe('Deterministic Telemetry Tick, Crisis Injection & Auto-Resolution', () => {
  it('produces identical state transitions for identical ticks and accumulates downtime accurately', () => {
    const s1 = createInitialSimulationState('election-48');
    const s2 = createInitialSimulationState('election-48');

    const next1 = advanceTelemetryTick(s1, 15);
    const next2 = advanceTelemetryTick(s2, 15);

    expect(next1.elapsedShiftMinutes).toBe(75);
    expect(formatShiftClock(next1.scenario.startHour, next1.elapsedShiftMinutes)).toBe('08:15');
    expect(next1.stations).toEqual(next2.stations);
    expect(next1.incidents).toEqual(next2.incidents);

    // Offline station PS-N01 started with 3 offline min; +15 min tick => 18 offline min
    const n01 = next1.stations.find((s) => s.id === 'PS-N01')!;
    expect(n01.offlineMinutes).toBe(18);
    expect(n01.uptimePct).toBeLessThan(100);

    // INC-001 started at 11 min elapsed with 15 min SLA; +15 min => 26 min & L3 escalation
    const inc1 = next1.incidents.find((i) => i.id === 'INC-001')!;
    expect(inc1.minutesElapsed).toBe(26);
    expect(inc1.escalationTier).toBe('L3');
  });

  it('injects sector crises and automatically resolves dispatched incidents when ETA finishes', () => {
    const initial = createInitialSimulationState('exam-36');
    expect(initial.stations).toHaveLength(36);

    const afterCrisis = injectCrisis(initial, 'SECTOR_POWER_OUTAGE', 'East');
    const eastFaulted = afterCrisis.stations.filter(
      (s) => s.sector === 'East' && s.streamStatus !== 'Online'
    );
    expect(eastFaulted.length).toBeGreaterThanOrEqual(3);

    const openEastIncident = afterCrisis.incidents.find(
      (i) => i.sector === 'East' && i.status === 'Open'
    )!;
    const dispatched = dispatchCoordinatorToIncident(afterCrisis, openEastIncident.id);
    const activeInc = dispatched.incidents.find((i) => i.id === openEastIncident.id)!;
    expect(activeInc.status).toBe('Dispatched');
    expect(activeInc.assignedCoordinatorId).toBeDefined();

    // Advance enough ticks to finish coordinator ETA (max 24-30 min)
    let progressed = dispatched;
    for (let i = 0; i < 3; i++) {
      progressed = advanceTelemetryTick(progressed, 15);
    }

    const resolvedInc = progressed.incidents.find((i) => i.id === openEastIncident.id)!;
    expect(resolvedInc.status).toBe('Resolved');
    const restoredStation = progressed.stations.find(
      (s) => s.id === openEastIncident.stationId
    )!;
    expect(restoredStation.streamStatus).toBe('Online');
  });

  it('clamps simulation clock at shift end without exceeding endHour', () => {
    let state = createInitialSimulationState('exam-36');
    // Exam shift is 540 min (08:00 -> 17:00); starts at 60 min
    state = advanceTelemetryTick(state, 1000);
    expect(state.elapsedShiftMinutes).toBe(540);
    expect(formatShiftClock(state.scenario.startHour, state.elapsedShiftMinutes)).toBe('17:00');

    const extra = advanceTelemetryTick(state, 15);
    expect(extra).toBe(state);
  });
});

describe('Closure & Billing Audit Summary & Exports', () => {
  it('calculates SLA penalty tiers, MTTR, checklist readiness, and valid CSV/JSON exports', () => {
    let state = createInitialSimulationState('election-48');
    // Resolve all initial incidents cleanly so uptime stays high, then test penalty bands
    for (const inc of state.incidents) {
      if (inc.status !== 'Resolved') {
        state = resolveIncident(state, inc.id);
      }
    }

    state = bulkVerifySectorChecklist(state, 'ALL', true);
    state = bulkSetAuditSignoff(state, 'footageVerified', true);
    state = bulkSetAuditSignoff(state, 'demobVerified', true);

    const summaryHigh = computeAuditSummary(state);
    expect(summaryHigh.overallUptimePct).toBeGreaterThanOrEqual(99.5);
    expect(summaryHigh.penaltyPct).toBe(0);
    expect(summaryHigh.netPayablePct).toBe(100);
    expect(summaryHigh.kitReadinessPct).toBe(100);
    expect(summaryHigh.footageArchivePct).toBe(100);
    expect(summaryHigh.demobilisationReadinessPct).toBe(100);
    expect(summaryHigh.mttrMinutes).toBeGreaterThan(0);

    // Simulate severe multi-sector outage + 60 min ticks to push uptime below 95% (10% penalty tier)
    let degradedState = createInitialSimulationState('exam-36');
    degradedState = injectCrisis(degradedState, 'SECTOR_POWER_OUTAGE', 'North');
    degradedState = injectCrisis(degradedState, 'SECTOR_POWER_OUTAGE', 'Central');
    degradedState = injectCrisis(degradedState, 'SECTOR_POWER_OUTAGE', 'South');
    for (let i = 0; i < 6; i++) {
      degradedState = advanceTelemetryTick(degradedState, 15);
    }
    const summaryBreached = computeAuditSummary(degradedState);
    expect(summaryBreached.overallUptimePct).toBeLessThan(98);
    expect(summaryBreached.penaltyPct).toBeGreaterThanOrEqual(5);
    expect(summaryBreached.slaBreachCount).toBeGreaterThan(0);

    const csv = generateAuditCsv(state);
    expect(csv).toContain('StationID,StationName,Sector');
    expect(csv).toContain('PS-N01');

    const jsonStr = generateShiftPackJson(state);
    const parsed = JSON.parse(jsonStr);
    expect(parsed.scenario.id).toBe('election-48');
    expect(parsed.stations).toHaveLength(48);
  });

  it('supports individual station fault simulation, restoration, checklist toggles, and crisis modes', () => {
    let state = createInitialSimulationState('election-48');
    const healthyStation = state.stations.find((s) => s.streamStatus === 'Online')!;

    // Simulate single-station fault
    state = simulateStationFault(state, healthyStation.id, 'CAMERA_TAMPER');
    const faulted = state.stations.find((s) => s.id === healthyStation.id)!;
    expect(faulted.streamStatus).toBe('Offline');
    expect(faulted.tamperAlert).toBe(true);

    // Restore stream resolves active incident and returns station Online
    state = restoreStationStream(state, healthyStation.id);
    const restored = state.stations.find((s) => s.id === healthyStation.id)!;
    expect(restored.streamStatus).toBe('Online');
    expect(restored.tamperAlert).toBe(false);

    // Checklist & archive signoff toggles
    const prevCheck = restored.checklist.cameraUnit;
    state = toggleStationChecklist(state, healthyStation.id, 'cameraUnit');
    expect(
      state.stations.find((s) => s.id === healthyStation.id)!.checklist.cameraUnit
    ).toBe(!prevCheck);

    state = toggleStationAuditSignoff(state, healthyStation.id, 'footageVerified');
    expect(
      state.stations.find((s) => s.id === healthyStation.id)!.footageVerified
    ).toBe(true);

    // Inject Tower Congestion & Camera Tamper crises
    const afterTower = injectCrisis(state, 'TOWER_CONGESTION', 'Central');
    const centralCongested = afterTower.stations.filter(
      (s) => s.sector === 'Central' && s.signalDbm <= -94
    );
    expect(centralCongested.length).toBeGreaterThanOrEqual(4);

    const afterTamper = injectCrisis(afterTower, 'CAMERA_TAMPER');
    const tamperIncidents = afterTamper.incidents.filter(
      (i) => i.faultType === 'CAMERA_TAMPER' && i.status === 'Open'
    );
    expect(tamperIncidents.length).toBeGreaterThanOrEqual(2);
  });
});
