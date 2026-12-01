import React, { useMemo, useState } from 'react';
import { Check, CheckCheck, Minus } from 'lucide-react';
import { SECTORS } from '../data/scenarios';
import { ChecklistKey, Sector, Station } from '../types/ops';

const CHECKLIST_COLUMNS: { key: ChecklistKey; label: string; short: string }[] = [
  { key: 'cameraUnit', label: 'Camera Unit', short: 'Camera' },
  { key: 'bondingKit', label: '4G/5G Bonding Kit', short: 'Bonding' },
  { key: 'powerBackup', label: 'Power Backup', short: 'Power UPS' },
  { key: 'localStorage', label: 'Local Storage', short: 'Storage' },
  { key: 'operatorSop', label: 'Operator SOP Sign-Off', short: 'SOP Sign-Off' },
];

interface FieldKitLogisticsViewProps {
  stations: Station[];
  selectedStationId: string;
  onSelectStation: (stationId: string) => void;
  onToggleChecklist: (stationId: string, key: ChecklistKey) => void;
  onBulkVerifySector: (sector: Sector | 'ALL', value: boolean) => void;
}

export const FieldKitLogisticsView: React.FC<FieldKitLogisticsViewProps> = ({
  stations,
  selectedStationId,
  onSelectStation,
  onToggleChecklist,
  onBulkVerifySector,
}) => {
  const [sectorFilter, setSectorFilter] = useState<Sector | 'ALL'>('ALL');

  const visibleStations = useMemo(() => {
    return sectorFilter === 'ALL'
      ? stations
      : stations.filter((s) => s.sector === sectorFilter);
  }, [stations, sectorFilter]);

  const stats = useMemo(() => {
    const totalChecks = stations.length * 5;
    let passed = 0;
    let fullyReadyStations = 0;

    for (const s of stations) {
      const values = Object.values(s.checklist);
      const count = values.filter(Boolean).length;
      passed += count;
      if (count === 5) fullyReadyStations += 1;
    }

    return {
      readinessPct: totalChecks > 0 ? Math.round((passed / totalChecks) * 100) : 0,
      passed,
      totalChecks,
      fullyReadyStations,
    };
  }, [stations]);

  return (
    <section aria-labelledby="logistics-heading" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1
            id="logistics-heading"
            className="font-display text-lg font-semibold tracking-tight text-[#E6EDF5]"
          >
            Field Kit Logistics &amp; Pre-Deployment Readiness
          </h1>
          <p className="text-xs text-[#8FA1B5]">
            Track hardware bench tests, SIM bonding verification, UPS battery backup, and booth operator SOP sign-off.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onBulkVerifySector(sectorFilter, true)}
            className="inline-flex h-8 items-center gap-1.5 rounded bg-[#0EA5E9] px-3 text-xs font-semibold text-[#04131D] hover:bg-[#38BDF8]"
          >
            <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Verify {sectorFilter === 'ALL' ? 'All Stations' : `${sectorFilter} Sector`} Ready
            </span>
          </button>
        </div>
      </div>

      {/* Overall Readiness Progress Strip */}
      <div className="rounded border border-[#243242] bg-[#111821] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="font-medium text-[#E6EDF5]">
            District Deployment Readiness:{' '}
            <span className="font-mono font-semibold tabular-nums text-[#4ADE80]">
              {stats.readinessPct}%
            </span>
          </div>
          <div className="font-mono text-[11px] tabular-nums text-[#8FA1B5]">
            {stats.fullyReadyStations}/{stations.length} stations 5/5 verified · {stats.passed}/{stats.totalChecks} checks passed
          </div>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-sm bg-[#0A0F14]">
          <div
            className="h-full bg-[#22C55E] transition-all"
            style={{ width: `${stats.readinessPct}%` }}
          />
        </div>

        {/* Sector filter tabs */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {(['ALL', ...SECTORS] as const).map((sec) => {
            const group = sec === 'ALL' ? stations : stations.filter((s) => s.sector === sec);
            const passedInGroup = group.reduce(
              (acc, st) => acc + Object.values(st.checklist).filter(Boolean).length,
              0
            );
            const pct = group.length > 0 ? Math.round((passedInGroup / (group.length * 5)) * 100) : 0;
            return (
              <button
                key={sec}
                type="button"
                onClick={() => setSectorFilter(sec)}
                aria-pressed={sectorFilter === sec}
                className={`h-7 rounded border px-2.5 font-mono text-[11px] tabular-nums ${
                  sectorFilter === sec
                    ? 'border-[#0EA5E9] bg-[#0EA5E9]/15 text-[#E6EDF5]'
                    : 'border-[#243242] bg-[#0A0F14] text-[#8FA1B5] hover:text-[#E6EDF5]'
                }`}
              >
                {sec === 'ALL' ? 'All' : sec} ({pct}%)
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile Checklist Cards (<640px) */}
      <div className="space-y-2.5 sm:hidden">
        {visibleStations.map((station) => (
          <div
            key={station.id}
            className="rounded border border-[#243242] bg-[#111821] p-3"
          >
            <button
              type="button"
              onClick={() => onSelectStation(station.id)}
              className="flex w-full items-center justify-between text-left"
            >
              <div>
                <div className="font-mono text-xs font-semibold text-[#E6EDF5]">
                  {station.id} · {station.sector}
                </div>
                <div className="text-xs text-[#8FA1B5]">{station.name}</div>
              </div>
              <span className="font-mono text-xs text-[#E6EDF5]">
                {Object.values(station.checklist).filter(Boolean).length}/5
              </span>
            </button>
            <div className="mt-2.5 grid grid-cols-2 gap-1.5">
              {CHECKLIST_COLUMNS.map((col) => {
                const checked = station.checklist[col.key];
                return (
                  <button
                    key={col.key}
                    type="button"
                    onClick={() => onToggleChecklist(station.id, col.key)}
                    aria-pressed={checked}
                    className={`flex min-h-[36px] items-center justify-between rounded border px-2 py-1 text-[11px] ${
                      checked
                        ? 'border-[#22C55E]/40 bg-[#22C55E]/10 text-[#4ADE80]'
                        : 'border-[#243242] bg-[#0A0F14] text-[#8FA1B5]'
                    }`}
                  >
                    <span>{col.short}</span>
                    {checked ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Desktop Logistics Checklist Table (>=640px) */}
      <div className="hidden overflow-x-auto rounded border border-[#243242] bg-[#111821] sm:block">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#243242] bg-[#0A0F14] font-mono text-[11px] uppercase tracking-wider text-[#8FA1B5]">
              <th className="px-3 py-2.5 font-medium">Station</th>
              {CHECKLIST_COLUMNS.map((col) => (
                <th key={col.key} className="px-2.5 py-2.5 text-center font-medium">
                  {col.label}
                </th>
              ))}
              <th className="px-3 py-2.5 text-right font-medium">Ready</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#243242]">
            {visibleStations.map((station) => {
              const passedCount = Object.values(station.checklist).filter(Boolean).length;
              const isSelected = station.id === selectedStationId;

              return (
                <tr
                  key={station.id}
                  onClick={() => onSelectStation(station.id)}
                  className={`cursor-pointer ${
                    isSelected
                      ? 'bg-[#18222F] ring-1 ring-inset ring-[#0EA5E9]'
                      : 'hover:bg-[#18222F]/60'
                  }`}
                >
                  <td className="px-3 py-2">
                    <div className="font-mono font-semibold text-[#E6EDF5]">
                      {station.id}{' '}
                      <span className="font-normal text-[#8FA1B5]">
                        · {station.sector}
                      </span>
                    </div>
                    <div className="max-w-[190px] truncate text-[11px] text-[#8FA1B5]">
                      {station.name}
                    </div>
                  </td>
                  {CHECKLIST_COLUMNS.map((col) => {
                    const checked = station.checklist[col.key];
                    return (
                      <td
                        key={col.key}
                        className="px-2.5 py-2 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => onToggleChecklist(station.id, col.key)}
                          aria-label={`Toggle ${col.label} for ${station.id}`}
                          aria-pressed={checked}
                          className={`inline-flex h-7 w-7 items-center justify-center rounded border transition-colors ${
                            checked
                              ? 'border-[#22C55E]/45 bg-[#22C55E]/15 text-[#4ADE80]'
                              : 'border-[#243242] bg-[#0A0F14] text-[#8FA1B5] hover:border-[#38BDF8]'
                          }`}
                        >
                          {checked ? (
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                      </td>
                    );
                  })}
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    <span
                      className={
                        passedCount === 5 ? 'text-[#4ADE80]' : 'text-[#FBBF24]'
                      }
                    >
                      {passedCount}/5
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};
