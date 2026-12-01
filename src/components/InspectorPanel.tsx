import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  CheckCircle2,
  HardDrive,
  Phone,
  RotateCw,
  Send,
  ShieldAlert,
  User,
  Wrench,
  X,
} from 'lucide-react';
import {
  computeIncidentPriorityScore,
  recommendDispatch,
} from '../engine/opsEngine';
import {
  FaultType,
  FieldCoordinator,
  Incident,
  RootCauseOption,
  Station,
} from '../types/ops';
import { OpsViewId } from './CommandRail';
import { SignalSparkline } from './SignalSparkline';
import { EscalationBadge, SeverityBadge, StreamStatusBadge } from './StatusBadge';

interface InspectorPanelProps {
  activeView: OpsViewId;
  station: Station | undefined;
  incident: Incident | undefined;
  activeStationIncident: Incident | undefined;
  coordinators: FieldCoordinator[];
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onDispatchIncident: (incidentId: string, coordinatorId?: string) => void;
  onResolveIncident: (incidentId: string, rootCause?: RootCauseOption) => void;
  onSimulateFault: (stationId: string, faultType: FaultType) => void;
  onRestoreStation: (stationId: string) => void;
  onJumpToTriage: (incidentId: string) => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  activeView,
  station,
  incident,
  activeStationIncident,
  coordinators,
  mobileOpen,
  onCloseMobile,
  onDispatchIncident,
  onResolveIncident,
  onSimulateFault,
  onRestoreStation,
  onJumpToTriage,
}) => {
  const [faultToSimulate, setFaultToSimulate] =
    useState<FaultType>('SIGNAL_CONGESTION');

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const renderIncidentInspector = (targetIncident: Incident) => {
    const score = computeIncidentPriorityScore(targetIncident);
    const rec = recommendDispatch(
      targetIncident,
      station ?? { sector: targetIncident.sector },
      coordinators
    );

    return (
      <div className="space-y-4">
        <div className="border-b border-[#243242] pb-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs font-semibold text-[#0EA5E9]">
              {targetIncident.id} · {targetIncident.stationId}
            </span>
            <SeverityBadge severity={targetIncident.severity} />
          </div>
          <h2 className="mt-1.5 font-display text-base font-semibold text-[#E6EDF5]">
            {targetIncident.stationName}
          </h2>
          <p className="mt-1 text-xs text-[#CBD5E1]">{targetIncident.title}</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <EscalationBadge tier={targetIncident.escalationTier} />
            <span className="rounded border border-[#243242] bg-[#0A0F14] px-2 py-0.5 font-mono text-[11px] tabular-nums text-[#8FA1B5]">
              {targetIncident.minutesElapsed}m / {targetIncident.slaThresholdMinutes}m SLA
            </span>
          </div>
        </div>

        {/* Max-Heap Priority Breakdown */}
        <div className="rounded border border-[#243242] bg-[#0A0F14] p-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#8FA1B5]">
              Max-Heap Priority Score
            </span>
            <span className="font-mono text-sm font-bold tabular-nums text-[#0EA5E9]">
              {score.total} pts
            </span>
          </div>
          <dl className="mt-2 grid grid-cols-2 gap-1.5 font-mono text-[11px] tabular-nums">
            <div className="flex justify-between rounded bg-[#111821] px-2 py-1">
              <dt className="text-[#8FA1B5]">Severity</dt>
              <dd className="text-[#E6EDF5]">+{score.severityWeight}</dd>
            </div>
            <div className="flex justify-between rounded bg-[#111821] px-2 py-1">
              <dt className="text-[#8FA1B5]">Criticality</dt>
              <dd className="text-[#E6EDF5]">+{score.criticalityWeight}</dd>
            </div>
            <div className="flex justify-between rounded bg-[#111821] px-2 py-1">
              <dt className="text-[#8FA1B5]">SLA Pressure</dt>
              <dd className="text-[#E6EDF5]">+{score.slaPressureWeight}</dd>
            </div>
            <div className="flex justify-between rounded bg-[#111821] px-2 py-1">
              <dt className="text-[#8FA1B5]">Escalation</dt>
              <dd className="text-[#E6EDF5]">+{score.escalationWeight}</dd>
            </div>
          </dl>
        </div>

        {/* Zone-Aware Dispatch Candidates */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#8FA1B5]">
              Zone Dispatch Match ({rec.best.requiredKit})
            </span>
          </div>
          <div className="space-y-1.5">
            {rec.candidates.slice(0, 3).map((cand, idx) => (
              <div
                key={cand.coordinator.id}
                className={`rounded border p-2.5 text-xs ${
                  idx === 0
                    ? 'border-[#0EA5E9]/50 bg-[#18222F]'
                    : 'border-[#243242] bg-[#0A0F14]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[#E6EDF5]">
                      {cand.coordinator.name}
                    </div>
                    <div className="font-mono text-[10px] text-[#8FA1B5]">
                      {cand.sectorProximity} · ETA {cand.etaMinutes}m · Score {cand.score}
                    </div>
                  </div>
                  {targetIncident.status === 'Open' && (
                    <button
                      type="button"
                      onClick={() =>
                        onDispatchIncident(targetIncident.id, cand.coordinator.id)
                      }
                      className={`inline-flex h-7 items-center gap-1 rounded px-2 text-[11px] font-semibold ${
                        idx === 0
                          ? 'bg-[#0EA5E9] text-[#04131D] hover:bg-[#38BDF8]'
                          : 'border border-[#243242] bg-[#111821] text-[#E6EDF5] hover:border-[#38BDF8]'
                      }`}
                    >
                      <Send className="h-3 w-3" aria-hidden="true" />
                      <span>Assign</span>
                    </button>
                  )}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {cand.reasons.map((r) => (
                    <span
                      key={r}
                      className="rounded bg-[#111821] px-1.5 py-0.5 font-mono text-[10px] text-[#CBD5E1]"
                    >
                      {r}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {station && <SignalSparkline values={station.signalHistory} stationId={station.id} />}
      </div>
    );
  };

  const renderStationInspector = (targetStation: Station) => {
    const rec = activeStationIncident
      ? recommendDispatch(activeStationIncident, targetStation, coordinators)
      : null;

    return (
      <div className="space-y-4">
        <div className="border-b border-[#243242] pb-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-xs font-semibold text-[#0EA5E9]">
                {targetStation.id}
              </span>
              <span className="rounded bg-[#0A0F14] px-1.5 py-0.5 font-mono text-[10px] text-[#8FA1B5]">
                {targetStation.sector}
              </span>
            </div>
            <StreamStatusBadge status={targetStation.streamStatus} />
          </div>
          <h2 className="mt-1.5 font-display text-base font-semibold text-[#E6EDF5]">
            {targetStation.name}
          </h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-[#8FA1B5]">
            <span>
              Criticality:{' '}
              <strong
                className={
                  targetStation.criticality === 'Sensitive'
                    ? 'text-[#FBBF24]'
                    : 'text-[#E6EDF5]'
                }
              >
                {targetStation.criticality}
              </strong>
            </span>
            <span>·</span>
            <span className="font-mono tabular-nums">
              Uptime {targetStation.uptimePct.toFixed(2)}% ({targetStation.downtimeMinutes}m loss)
            </span>
          </div>
        </div>

        {/* Custom SVG Sparkline */}
        <SignalSparkline
          values={targetStation.signalHistory}
          stationId={targetStation.id}
        />

        {/* Hardware & Dual-SIM Telemetry */}
        <div className="rounded border border-[#243242] bg-[#0A0F14] p-3 space-y-2.5 text-xs">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#8FA1B5]">
            Field Kit Telemetry
          </div>

          <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
            <div className="rounded bg-[#111821] p-2">
              <div className="text-[#8FA1B5]">PRIMARY SIM</div>
              <div className="mt-0.5 text-[#E6EDF5]">
                {targetStation.primaryCarrier}
              </div>
            </div>
            <div className="rounded bg-[#111821] p-2">
              <div className="text-[#8FA1B5]">FAILOVER SIM</div>
              <div
                className={`mt-0.5 ${
                  targetStation.failoverActive
                    ? 'font-semibold text-[#FBBF24]'
                    : 'text-[#CBD5E1]'
                }`}
              >
                {targetStation.backupCarrier}
                {targetStation.failoverActive ? ' (ACTIVE)' : ' (Standby)'}
              </div>
            </div>
          </div>

          {/* Battery & Storage */}
          <div className="space-y-2 pt-1">
            <div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1 text-[#8FA1B5]">
                  <BatteryCharging className="h-3.5 w-3.5" aria-hidden="true" />
                  Power ({targetStation.mainsPower ? 'AC Mains' : 'UPS Battery'})
                </span>
                <span className="font-mono tabular-nums text-[#E6EDF5]">
                  {targetStation.batteryPct}%
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-sm bg-[#111821]">
                <div
                  className={`h-full ${
                    targetStation.batteryPct <= 25
                      ? 'bg-[#EF4444]'
                      : 'bg-[#22C55E]'
                  }`}
                  style={{ width: `${targetStation.batteryPct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1 text-[#8FA1B5]">
                  <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                  Edge SD Buffer
                </span>
                <span className="font-mono tabular-nums text-[#E6EDF5]">
                  {targetStation.storagePct}%
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-sm bg-[#111821]">
                <div
                  className={`h-full ${
                    targetStation.storagePct >= 92
                      ? 'bg-[#EF4444]'
                      : 'bg-[#0EA5E9]'
                  }`}
                  style={{ width: `${targetStation.storagePct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="border-t border-[#243242] pt-2 font-mono text-[10px] text-[#8FA1B5]">
            <div>Camera: {targetStation.cameraSerial}</div>
            <div>Bonding Unit: {targetStation.bondingUnitId}</div>
          </div>
        </div>

        {/* Booth Operator Contact */}
        <div className="rounded border border-[#243242] bg-[#0A0F14] p-3 text-xs">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#8FA1B5]">
            Booth / Centre Operator
          </div>
          <div className="mt-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#E6EDF5]">
              <User className="h-3.5 w-3.5 text-[#0EA5E9]" aria-hidden="true" />
              {targetStation.operatorName}
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#CBD5E1]">
              <Phone className="h-3 w-3 text-[#8FA1B5]" aria-hidden="true" />
              {targetStation.operatorPhone}
            </span>
          </div>
        </div>

        {/* Station Actions: Active Incident Dispatch / Restore OR Simulate Fault */}
        <div className="rounded border border-[#243242] bg-[#0A0F14] p-3 space-y-2.5">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#8FA1B5]">
            Command Actions
          </div>

          {activeStationIncident ? (
            <div className="space-y-2">
              <div className="rounded border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-2 text-xs text-[#FBBF24]">
                <div className="flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    Active {activeStationIncident.id} ({activeStationIncident.escalationTier})
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#E6EDF5]">
                  {activeStationIncident.title}
                </p>
              </div>

              {activeStationIncident.status === 'Open' && rec && (
                <button
                  type="button"
                  onClick={() =>
                    onDispatchIncident(
                      activeStationIncident.id,
                      rec.best.coordinator.id
                    )
                  }
                  className="flex h-8 w-full items-center justify-center gap-1.5 rounded bg-[#0EA5E9] px-3 text-xs font-semibold text-[#04131D] hover:bg-[#38BDF8]"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    Dispatch {rec.best.coordinator.name} ({rec.best.etaMinutes}m)
                  </span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onRestoreStation(targetStation.id)}
                  className="inline-flex h-8 items-center justify-center gap-1 rounded border border-[#22C55E]/40 bg-[#22C55E]/15 px-2 text-xs font-semibold text-[#4ADE80] hover:bg-[#22C55E]/25"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Restore Stream</span>
                </button>
                <button
                  type="button"
                  onClick={() => onJumpToTriage(activeStationIncident.id)}
                  className="inline-flex h-8 items-center justify-center gap-1 rounded border border-[#243242] bg-[#18222F] px-2 text-xs font-medium text-[#E6EDF5] hover:border-[#38BDF8]"
                >
                  <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Open in Triage</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <label
                htmlFor="inspector-fault-select"
                className="block text-[11px] text-[#8FA1B5]"
              >
                Simulate Station-Level Fault
              </label>
              <div className="flex gap-1.5">
                <select
                  id="inspector-fault-select"
                  value={faultToSimulate}
                  onChange={(e) =>
                    setFaultToSimulate(e.target.value as FaultType)
                  }
                  className="h-8 flex-1 rounded border border-[#243242] bg-[#111821] px-2 text-xs text-[#E6EDF5]"
                >
                  <option value="SIGNAL_CONGESTION">4G Signal Drop (-96 dBm)</option>
                  <option value="POWER_OUTAGE">Mains Disconnect (UPS 12%)</option>
                  <option value="CAMERA_TAMPER">Camera Tamper (Offline)</option>
                  <option value="STORAGE_FULL">SD Storage Full (95%)</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    onSimulateFault(targetStation.id, faultToSimulate)
                  }
                  className="inline-flex h-8 items-center gap-1 rounded border border-[#EF4444]/45 bg-[#EF4444]/15 px-2.5 text-xs font-semibold text-[#FCA5A5] hover:bg-[#EF4444]/25"
                >
                  <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Fault</span>
                </button>
              </div>
              {targetStation.streamStatus !== 'Online' && (
                <button
                  type="button"
                  onClick={() => onRestoreStation(targetStation.id)}
                  className="flex h-8 w-full items-center justify-center gap-1.5 rounded border border-[#22C55E]/40 bg-[#22C55E]/15 text-xs font-semibold text-[#4ADE80]"
                >
                  <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Restore Stream</span>
                </button>
              )}
            </div>
          )}

          {activeStationIncident && activeStationIncident.status === 'Dispatched' && (
            <button
              type="button"
              onClick={() => onResolveIncident(activeStationIncident.id)}
              className="flex h-8 w-full items-center justify-center gap-1.5 rounded border border-[#0EA5E9]/45 bg-[#0EA5E9]/10 text-xs font-semibold text-[#7DD3FC] hover:bg-[#0EA5E9]/20"
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Confirm Crew On-Site Resolution</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  const body =
    activeView === 'triage' && incident && incident.status !== 'Resolved' ? (
      renderIncidentInspector(incident)
    ) : station ? (
      renderStationInspector(station)
    ) : (
      <div className="p-4 text-xs text-[#8FA1B5]">
        Select a station or incident from the workspace to inspect live telemetry.
      </div>
    );

  return (
    <>
      {/* Desktop Pinned Right Inspector (360px on >=1024px) */}
      <aside
        aria-label="Node telemetry inspector"
        className="hidden w-[360px] shrink-0 overflow-y-auto border-l border-[#243242] bg-[#111821] p-4 lg:block"
      >
        <div className="mb-3 flex items-center justify-between">
          <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#8FA1B5]">
            Telemetry Inspector
          </span>
        </div>
        {body}
      </aside>

      {/* Mobile / Tablet Accessible Slide-Over Drawer (<1024px) */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Node telemetry inspector"
        >
          <div
            className="fixed inset-0 bg-[#0A0F14]/80"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full w-full max-w-[360px] overflow-y-auto border-l border-[#243242] bg-[#111821] p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#8FA1B5]">
                Telemetry Inspector
              </span>
              <button
                type="button"
                onClick={onCloseMobile}
                className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#243242] bg-[#18222F] text-[#E6EDF5]"
                aria-label="Close inspector"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {body}
          </div>
        </div>
      )}
    </>
  );
};
