import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  Clock,
  Send,
  Truck,
  UserCheck,
} from 'lucide-react';
import {
  getDefaultRootCauseForFault,
  IncidentPriorityQueue,
  isSlaBreached,
  recommendDispatch,
} from '../engine/opsEngine';
import {
  FieldCoordinator,
  Incident,
  RootCauseOption,
  Station,
} from '../types/ops';
import { EscalationBadge, SeverityBadge } from './StatusBadge';

const ROOT_CAUSE_OPTIONS: RootCauseOption[] = [
  'Power Restored / UPS Swap',
  'Dual-SIM Failover / Bonding Swap',
  'Camera Replaced / Repositioned',
  'Storage Card Replaced',
  'Auto-Recovered / Link Stabilized',
];

interface IncidentTriageViewProps {
  incidents: Incident[];
  stations: Station[];
  coordinators: FieldCoordinator[];
  selectedIncidentId: string;
  onSelectIncident: (incidentId: string) => void;
  onDispatch: (incidentId: string, coordinatorId?: string) => void;
  onResolve: (incidentId: string, rootCause: RootCauseOption) => void;
}

export const IncidentTriageView: React.FC<IncidentTriageViewProps> = ({
  incidents,
  stations,
  coordinators,
  selectedIncidentId,
  onSelectIncident,
  onDispatch,
  onResolve,
}) => {
  const [rootCauses, setRootCauses] = useState<Record<string, RootCauseOption>>({});

  const prioritizedQueue = useMemo(() => {
    const active = incidents.filter((i) => i.status !== 'Resolved');
    return new IncidentPriorityQueue(active).getSortedSnapshot();
  }, [incidents]);

  const resolvedIncidents = useMemo(() => {
    return incidents
      .filter((i) => i.status === 'Resolved')
      .slice()
      .sort((a, b) => (b.resolvedAtShiftMin ?? 0) - (a.resolvedAtShiftMin ?? 0));
  }, [incidents]);

  const stationById = useMemo(() => {
    const map = new Map<string, Station>();
    for (const s of stations) map.set(s.id, s);
    return map;
  }, [stations]);

  return (
    <section aria-labelledby="triage-heading" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1
            id="triage-heading"
            className="font-display text-lg font-semibold tracking-tight text-[#E6EDF5]"
          >
            Incident Triage &amp; Dispatch
          </h1>
          <p className="text-xs text-[#8FA1B5]">
            Ordered by Binary Max-Heap SLA Priority Queue (Severity + Station Criticality + Elapsed/SLA + Escalation Tier).
          </p>
        </div>
        <div className="rounded border border-[#243242] bg-[#111821] px-2.5 py-1 font-mono text-xs tabular-nums text-[#8FA1B5]">
          Active Queue:{' '}
          <strong className="text-[#E6EDF5]">{prioritizedQueue.length}</strong>
          <span className="mx-2 text-[#243242]">|</span>
          Resolved:{' '}
          <strong className="text-[#4ADE80]">{resolvedIncidents.length}</strong>
        </div>
      </div>

      {/* Active Max-Heap Queue */}
      {prioritizedQueue.length === 0 ? (
        <div className="rounded border border-[#22C55E]/35 bg-[#111821] p-6 text-center">
          <CheckCircle2
            className="mx-auto h-7 w-7 text-[#4ADE80]"
            aria-hidden="true"
          />
          <p className="mt-2 font-display text-sm font-semibold text-[#E6EDF5]">
            SLA Triage Queue Clear
          </p>
          <p className="mt-1 text-xs text-[#8FA1B5]">
            All live field stations are operating within nominal telemetry thresholds.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {prioritizedQueue.map((inc, rankIdx) => {
            const station = stationById.get(inc.stationId);
            const rec = recommendDispatch(
              inc,
              station ?? { sector: inc.sector },
              coordinators
            );
            const breached = isSlaBreached(inc);
            const remainingMin = inc.slaThresholdMinutes - inc.minutesElapsed;
            const isSelected = inc.id === selectedIncidentId;
            const selectedCause =
              rootCauses[inc.id] ?? getDefaultRootCauseForFault(inc.faultType);

            return (
              <article
                key={inc.id}
                className={`rounded border transition-colors ${
                  isSelected
                    ? 'border-[#0EA5E9] bg-[#18222F]'
                    : 'border-[#243242] bg-[#111821] hover:border-[#33465C]'
                }`}
              >
                <div className="p-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => onSelectIncident(inc.id)}
                      className="w-full min-w-0 text-left sm:w-auto sm:min-w-[240px] sm:flex-1 sm:basis-[240px]"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-[#0A0F14] px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-[#0EA5E9]">
                          #{rankIdx + 1} · SCORE {inc.priorityScore}
                        </span>
                        <span className="font-mono text-xs font-semibold text-[#E6EDF5]">
                          {inc.id}
                        </span>
                        <span className="font-mono text-xs text-[#8FA1B5]">
                          {inc.stationId} ({inc.sector})
                        </span>
                        {inc.criticality === 'Sensitive' && (
                          <span className="rounded border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-1.5 py-0.5 font-mono text-[10px] text-[#FBBF24]">
                            SENSITIVE NODE
                          </span>
                        )}
                      </div>
                      <h2 className="mt-1.5 text-sm font-medium text-[#E6EDF5]">
                        {inc.stationName} — {inc.title}
                      </h2>
                    </button>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <SeverityBadge severity={inc.severity} />
                      <EscalationBadge tier={inc.escalationTier} />
                      {/* SLA Countdown Badge */}
                      <span
                        className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                          breached
                            ? 'border-[#EF4444]/50 bg-[#EF4444]/15 text-[#FCA5A5]'
                            : remainingMin <= 8
                              ? 'border-[#F59E0B]/50 bg-[#F59E0B]/10 text-[#FBBF24]'
                              : 'border-[#243242] bg-[#0A0F14] text-[#CBD5E1]'
                        }`}
                      >
                        {breached ? (
                          <>
                            <AlertOctagon className="h-3 w-3" aria-hidden="true" />
                            <span>BREACHED +{Math.abs(remainingMin)}m</span>
                          </>
                        ) : (
                          <>
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            <span>{remainingMin}m left / {inc.slaThresholdMinutes}m SLA</span>
                          </>
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Dispatch Match + Actions Row */}
                  <div className="mt-3 flex flex-col gap-2.5 border-t border-[#243242] pt-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="text-xs">
                      {inc.status === 'Dispatched' ? (
                        <div className="flex flex-wrap items-center gap-2 text-[#7DD3FC]">
                          <Truck className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>
                            En Route: <strong>{inc.assignedCoordinatorName}</strong> ({inc.dispatchedKit})
                          </span>
                          <span className="rounded border border-[#0EA5E9]/40 bg-[#0EA5E9]/10 px-1.5 py-0.5 font-mono text-[11px] tabular-nums">
                            ETA {inc.resolutionEtaRemaining ?? 0}m
                          </span>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2 text-[#CBD5E1]">
                          <UserCheck
                            className="h-4 w-4 shrink-0 text-[#0EA5E9]"
                            aria-hidden="true"
                          />
                          <span>
                            Recommended: <strong>{rec.best.coordinator.name}</strong>
                          </span>
                          <span className="rounded bg-[#0A0F14] px-1.5 py-0.5 font-mono text-[11px] text-[#8FA1B5]">
                            {rec.best.sectorProximity} · ETA {rec.best.etaMinutes}m
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[11px] ${
                              rec.best.kitMatched
                                ? 'bg-[#22C55E]/15 text-[#4ADE80]'
                                : 'bg-[#F59E0B]/15 text-[#FBBF24]'
                            }`}
                          >
                            {rec.best.requiredKit}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {inc.status === 'Open' && (
                        <button
                          type="button"
                          onClick={() =>
                            onDispatch(inc.id, rec.best.coordinator.id)
                          }
                          className="inline-flex h-8 items-center gap-1.5 rounded bg-[#0EA5E9] px-3 text-xs font-semibold text-[#04131D] hover:bg-[#38BDF8]"
                        >
                          <Send className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Dispatch Recommended Crew</span>
                        </button>
                      )}

                      <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
                        <label
                          htmlFor={`cause-${inc.id}`}
                          className="sr-only"
                        >
                          Resolution root cause for {inc.id}
                        </label>
                        <select
                          id={`cause-${inc.id}`}
                          value={selectedCause}
                          onChange={(e) =>
                            setRootCauses((prev) => ({
                              ...prev,
                              [inc.id]: e.target.value as RootCauseOption,
                            }))
                          }
                          className="h-8 w-full rounded border border-[#243242] bg-[#0A0F14] px-2 text-[11px] text-[#E6EDF5] sm:w-auto sm:min-w-[235px]"
                        >
                          {ROOT_CAUSE_OPTIONS.map((cause) => (
                            <option key={cause} value={cause}>
                              {cause}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => onResolve(inc.id, selectedCause)}
                          className="inline-flex h-8 items-center gap-1 rounded border border-[#22C55E]/40 bg-[#22C55E]/15 px-2.5 text-xs font-semibold text-[#4ADE80] hover:bg-[#22C55E]/25"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Mark Resolved</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Field Coordinator Roster */}
      <div className="rounded border border-[#243242] bg-[#111821] p-3.5">
        <h2 className="font-display text-sm font-semibold text-[#E6EDF5]">
          Zone Field Coordinator Roster &amp; Carried Spare Kits
        </h2>
        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {coordinators.map((coord) => (
            <div
              key={coord.id}
              className="rounded border border-[#243242] bg-[#0A0F14] p-2.5 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-[#E6EDF5]">
                    {coord.name}
                  </span>
                  <span className="ml-1.5 font-mono text-[11px] text-[#8FA1B5]">
                    {coord.id} · {coord.sector}
                  </span>
                </div>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums ${
                    coord.activeWorkload === 0
                      ? 'bg-[#22C55E]/15 text-[#4ADE80]'
                      : coord.activeWorkload >= coord.maxWorkload
                        ? 'bg-[#EF4444]/15 text-[#FCA5A5]'
                        : 'bg-[#0EA5E9]/15 text-[#7DD3FC]'
                  }`}
                >
                  {coord.status} ({coord.activeWorkload}/{coord.maxWorkload})
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {coord.carriedKits.map((kit) => (
                  <span
                    key={kit}
                    className="rounded border border-[#243242] bg-[#111821] px-1.5 py-0.5 font-mono text-[10px] text-[#CBD5E1]"
                  >
                    {kit}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Resolved Incident History */}
      {resolvedIncidents.length > 0 && (
        <div className="rounded border border-[#243242] bg-[#111821] p-3.5">
          <h2 className="font-display text-sm font-semibold text-[#E6EDF5]">
            Resolved Incident Log ({resolvedIncidents.length})
          </h2>
          <div className="mt-2 divide-y divide-[#243242]">
            {resolvedIncidents.map((inc) => (
              <div
                key={inc.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
              >
                <div>
                  <span className="font-mono font-semibold text-[#4ADE80]">
                    {inc.id}
                  </span>{' '}
                  <span className="font-mono text-[#8FA1B5]">
                    ({inc.stationId})
                  </span>{' '}
                  <span className="text-[#CBD5E1]">{inc.title}</span>
                  <div className="text-[11px] text-[#8FA1B5]">
                    Root cause: {inc.rootCause ?? 'Verified Restored'}
                    {inc.assignedCoordinatorName
                      ? ` · Crew: ${inc.assignedCoordinatorName}`
                      : ''}
                  </div>
                </div>
                <span className="rounded border border-[#243242] bg-[#0A0F14] px-2 py-0.5 font-mono text-[11px] tabular-nums text-[#8FA1B5]">
                  MTTR {inc.minutesElapsed}m
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
