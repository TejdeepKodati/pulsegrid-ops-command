import { useEffect, useMemo, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { ClosureAuditView } from './components/ClosureAuditView';
import { CommandRail, OpsViewId } from './components/CommandRail';
import { FieldKitLogisticsView } from './components/FieldKitLogisticsView';
import { IncidentTriageView } from './components/IncidentTriageView';
import { InspectorPanel } from './components/InspectorPanel';
import { LiveMonitorGrid } from './components/LiveMonitorGrid';
import { TopTelemetryBar } from './components/TopTelemetryBar';
import {
  advanceTelemetryTick,
  bulkSetAuditSignoff,
  bulkVerifySectorChecklist,
  computeAuditSummary,
  createInitialSimulationState,
  dispatchCoordinatorToIncident,
  generateAuditCsv,
  generateShiftPackJson,
  injectCrisis,
  isSlaBreached,
  resolveIncident,
  restoreStationStream,
  simulateStationFault,
  STATE_VERSION,
  toggleStationAuditSignoff,
  toggleStationChecklist,
} from './engine/opsEngine';
import {
  ChecklistKey,
  CrisisType,
  FaultType,
  RootCauseOption,
  ScenarioId,
  Sector,
  SimulationState,
} from './types/ops';

const STORAGE_KEY = 'pulsegrid.ops.state.v1';

function loadPersistedState(): SimulationState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSimulationState('election-48');
    const parsed = JSON.parse(raw) as SimulationState;
    if (
      parsed &&
      parsed.version === STATE_VERSION &&
      Array.isArray(parsed.stations) &&
      Array.isArray(parsed.incidents) &&
      Array.isArray(parsed.coordinators) &&
      parsed.scenario
    ) {
      return parsed;
    }
  } catch {
    // Ignore storage corruption or restricted browsing context
  }
  return createInitialSimulationState('election-48');
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function App() {
  const [simState, setSimState] = useState<SimulationState>(() =>
    loadPersistedState()
  );
  const [activeView, setActiveView] = useState<OpsViewId>('monitor');
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedStationId, setSelectedStationId] = useState<string>(
    () => simState.stations[0]?.id ?? ''
  );
  const [selectedIncidentId, setSelectedIncidentId] = useState<string>(
    () =>
      simState.incidents.find((i) => i.status !== 'Resolved')?.id ??
      simState.incidents[0]?.id ??
      ''
  );
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);

  // Persist simulation state cleanly in localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(simState));
    } catch {
      // Ignore quota or privacy-mode storage errors
    }
  }, [simState]);

  // Auto-advance simulation clock during Play mode (+5m every 2s)
  useEffect(() => {
    if (!isPlaying) return;
    const isComplete =
      simState.elapsedShiftMinutes >= simState.scenario.shiftDurationMinutes;
    if (isComplete) {
      setIsPlaying(false);
      return;
    }

    const timer = window.setInterval(() => {
      setSimState((prev) => {
        if (prev.elapsedShiftMinutes >= prev.scenario.shiftDurationMinutes) {
          return prev;
        }
        return advanceTelemetryTick(prev, 5);
      });
    }, 2000);

    return () => window.clearInterval(timer);
  }, [
    isPlaying,
    simState.elapsedShiftMinutes,
    simState.scenario.shiftDurationMinutes,
  ]);

  const auditSummary = useMemo(() => computeAuditSummary(simState), [simState]);

  const openIncidents = useMemo(
    () => simState.incidents.filter((i) => i.status !== 'Resolved'),
    [simState.incidents]
  );

  const breachedCount = useMemo(
    () => openIncidents.filter((i) => isSlaBreached(i)).length,
    [openIncidents]
  );

  const selectedStation = useMemo(
    () =>
      simState.stations.find((s) => s.id === selectedStationId) ??
      simState.stations[0],
    [simState.stations, selectedStationId]
  );

  const selectedIncident = useMemo(
    () =>
      simState.incidents.find((i) => i.id === selectedIncidentId) ??
      openIncidents[0],
    [simState.incidents, openIncidents, selectedIncidentId]
  );

  const activeStationIncident = useMemo(
    () =>
      selectedStation
        ? simState.incidents.find(
            (i) => i.stationId === selectedStation.id && i.status !== 'Resolved'
          )
        : undefined,
    [simState.incidents, selectedStation]
  );

  const handleSwitchScenario = (id: ScenarioId) => {
    setIsPlaying(false);
    const fresh = createInitialSimulationState(id);
    setSimState(fresh);
    setSelectedStationId(fresh.stations[0]?.id ?? '');
    setSelectedIncidentId(
      fresh.incidents.find((i) => i.status !== 'Resolved')?.id ?? ''
    );
  };

  const handleReset = () => {
    setIsPlaying(false);
    const fresh = createInitialSimulationState(simState.scenarioId);
    setSimState(fresh);
    setSelectedStationId(fresh.stations[0]?.id ?? '');
    setSelectedIncidentId(
      fresh.incidents.find((i) => i.status !== 'Resolved')?.id ?? ''
    );
  };

  const handleStepTick = () => {
    setSimState((prev) => advanceTelemetryTick(prev, 15));
  };

  const handleInjectCrisis = (type: CrisisType) => {
    setSimState((prev) => injectCrisis(prev, type));
  };

  const handleSelectStation = (stationId: string) => {
    setSelectedStationId(stationId);
    if (window.innerWidth < 1024) {
      setMobileInspectorOpen(true);
    }
  };

  const handleSelectIncident = (incidentId: string) => {
    setSelectedIncidentId(incidentId);
    const inc = simState.incidents.find((i) => i.id === incidentId);
    if (inc) setSelectedStationId(inc.stationId);
    if (window.innerWidth < 1024) {
      setMobileInspectorOpen(true);
    }
  };

  const handleDispatch = (incidentId: string, coordinatorId?: string) => {
    setSimState((prev) =>
      dispatchCoordinatorToIncident(prev, incidentId, coordinatorId)
    );
  };

  const handleResolve = (incidentId: string, rootCause?: RootCauseOption) => {
    setSimState((prev) => resolveIncident(prev, incidentId, rootCause));
  };

  const handleSimulateFault = (stationId: string, faultType: FaultType) => {
    setSimState((prev) => simulateStationFault(prev, stationId, faultType));
  };

  const handleRestoreStation = (stationId: string) => {
    setSimState((prev) => restoreStationStream(prev, stationId));
  };

  const handleToggleChecklist = (stationId: string, key: ChecklistKey) => {
    setSimState((prev) => toggleStationChecklist(prev, stationId, key));
  };

  const handleBulkVerifySector = (sector: Sector | 'ALL', value: boolean) => {
    setSimState((prev) => bulkVerifySectorChecklist(prev, sector, value));
  };

  const handleToggleSignoff = (
    stationId: string,
    field: 'footageVerified' | 'demobVerified'
  ) => {
    setSimState((prev) => toggleStationAuditSignoff(prev, stationId, field));
  };

  const handleBulkSignoff = (
    field: 'footageVerified' | 'demobVerified',
    value: boolean
  ) => {
    setSimState((prev) => bulkSetAuditSignoff(prev, field, value));
  };

  const handleExportCsv = () => {
    const csv = generateAuditCsv(simState);
    triggerDownload(
      `pulsegrid-audit-${simState.scenarioId}.csv`,
      csv,
      'text/csv;charset=utf-8;'
    );
  };

  const handleExportJson = () => {
    const json = generateShiftPackJson(simState);
    triggerDownload(
      `pulsegrid-shift-pack-${simState.scenarioId}.json`,
      json,
      'application/json;charset=utf-8;'
    );
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0A0F14] text-[#E6EDF5] lg:h-screen lg:overflow-hidden">
      {/* Top Telemetry Ticker Bar */}
      <TopTelemetryBar
        scenario={simState.scenario}
        elapsedShiftMinutes={simState.elapsedShiftMinutes}
        isPlaying={isPlaying}
        audit={auditSummary}
        onTogglePlay={() => setIsPlaying((p) => !p)}
        onStepTick={handleStepTick}
        onReset={handleReset}
        onSwitchScenario={handleSwitchScenario}
        onInjectCrisis={handleInjectCrisis}
        onOpenMobileRail={() => setMobileRailOpen(true)}
      />

      {/* Main Command Workspace */}
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <CommandRail
          activeView={activeView}
          onSelectView={setActiveView}
          openIncidentCount={openIncidents.length}
          breachedCount={breachedCount}
          stations={simState.stations}
          activityLog={simState.activityLog}
          mobileOpen={mobileRailOpen}
          onCloseMobile={() => setMobileRailOpen(false)}
        />

        {/* Scrollable Master View Pane */}
        <main className="min-w-0 flex-1 p-3.5 md:p-5 lg:overflow-y-auto">
          {/* Mobile Quick Inspector Button (<1024px) */}
          <div className="mb-3 flex items-center justify-between rounded border border-[#243242] bg-[#111821] px-3 py-2 lg:hidden">
            <span className="font-mono text-[11px] text-[#8FA1B5]">
              Node Focus:{' '}
              <strong className="text-[#E6EDF5]">
                {selectedStation?.id ?? 'None'}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => setMobileInspectorOpen(true)}
              className="inline-flex h-7 items-center gap-1.5 rounded border border-[#0EA5E9]/45 bg-[#0EA5E9]/10 px-2.5 text-xs font-medium text-[#7DD3FC]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Inspect Node</span>
            </button>
          </div>

          {activeView === 'monitor' && (
            <LiveMonitorGrid
              stations={simState.stations}
              selectedStationId={selectedStation?.id ?? ''}
              onSelectStation={handleSelectStation}
            />
          )}

          {activeView === 'triage' && (
            <IncidentTriageView
              incidents={simState.incidents}
              stations={simState.stations}
              coordinators={simState.coordinators}
              selectedIncidentId={selectedIncident?.id ?? ''}
              onSelectIncident={handleSelectIncident}
              onDispatch={handleDispatch}
              onResolve={handleResolve}
            />
          )}

          {activeView === 'logistics' && (
            <FieldKitLogisticsView
              stations={simState.stations}
              selectedStationId={selectedStation?.id ?? ''}
              onSelectStation={handleSelectStation}
              onToggleChecklist={handleToggleChecklist}
              onBulkVerifySector={handleBulkVerifySector}
            />
          )}

          {activeView === 'audit' && (
            <ClosureAuditView
              audit={auditSummary}
              stations={simState.stations}
              onToggleSignoff={handleToggleSignoff}
              onBulkSignoff={handleBulkSignoff}
              onExportCsv={handleExportCsv}
              onExportJson={handleExportJson}
            />
          )}
        </main>

        {/* Pinned Desktop Inspector (360px) / Mobile Drawer */}
        <InspectorPanel
          activeView={activeView}
          station={selectedStation}
          incident={selectedIncident}
          activeStationIncident={activeStationIncident}
          coordinators={simState.coordinators}
          mobileOpen={mobileInspectorOpen}
          onCloseMobile={() => setMobileInspectorOpen(false)}
          onDispatchIncident={handleDispatch}
          onResolveIncident={handleResolve}
          onSimulateFault={handleSimulateFault}
          onRestoreStation={handleRestoreStation}
          onJumpToTriage={(incId) => {
            setSelectedIncidentId(incId);
            setActiveView('triage');
            setMobileInspectorOpen(false);
          }}
        />
      </div>

      {/* Console Footer Bar with Bottom-Right Attribution */}
      <footer className="shrink-0 border-t border-[#243242] bg-[#111821] px-4 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-mono text-[11px] text-[#8FA1B5]">
            PulseGrid Telemetry Workbench · Max-Heap SLA Queue · Local Persistence
          </span>
          <a
            href="https://github.com/TejdeepKodati/pulsegrid-ops-command"
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto font-mono text-xs text-[#8FA1B5] transition-colors hover:text-[#38BDF8]"
          >
            made with {'\u2665'} by Tejdeep
          </a>
        </div>
      </footer>
    </div>
  );
}

export default App;
