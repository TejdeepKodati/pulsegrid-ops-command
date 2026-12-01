import React, { useMemo, useState } from 'react';
import {
  Battery,
  HardDrive,
  LayoutGrid,
  List,
  Search,
  Signal,
  ShieldAlert,
} from 'lucide-react';
import { SECTORS } from '../data/scenarios';
import { Sector, Station, StreamStatus } from '../types/ops';
import { StreamStatusBadge } from './StatusBadge';

interface LiveMonitorGridProps {
  stations: Station[];
  selectedStationId: string;
  onSelectStation: (stationId: string) => void;
}

export const LiveMonitorGrid: React.FC<LiveMonitorGridProps> = ({
  stations,
  selectedStationId,
  onSelectStation,
}) => {
  const [sectorFilter, setSectorFilter] = useState<Sector | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<StreamStatus | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [layoutMode, setLayoutMode] = useState<'table' | 'grid'>('table');

  const filteredStations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return stations.filter((s) => {
      if (sectorFilter !== 'ALL' && s.sector !== sectorFilter) return false;
      if (statusFilter !== 'ALL' && s.streamStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        s.id.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.operatorName.toLowerCase().includes(q)
      );
    });
  }, [stations, sectorFilter, statusFilter, searchQuery]);

  const counts = useMemo(() => {
    let online = 0;
    let degraded = 0;
    let offline = 0;
    for (const s of stations) {
      if (s.streamStatus === 'Online') online += 1;
      else if (s.streamStatus === 'Degraded') degraded += 1;
      else offline += 1;
    }
    return { online, degraded, offline };
  }, [stations]);

  return (
    <section aria-labelledby="monitor-grid-heading" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1
            id="monitor-grid-heading"
            className="font-display text-lg font-semibold tracking-tight text-[#E6EDF5]"
          >
            Live Monitor Grid
          </h1>
          <p className="text-xs text-[#8FA1B5]">
            Click any station node to inspect 4G/5G bonding sparklines, operator contacts, and dispatch controls.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded border border-[#243242] bg-[#111821] p-0.5">
          <button
            type="button"
            onClick={() => setLayoutMode('table')}
            aria-pressed={layoutMode === 'table'}
            className={`inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-xs font-medium ${
              layoutMode === 'table'
                ? 'bg-[#18222F] text-[#E6EDF5]'
                : 'text-[#8FA1B5] hover:text-[#E6EDF5]'
            }`}
          >
            <List className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Table</span>
          </button>
          <button
            type="button"
            onClick={() => setLayoutMode('grid')}
            aria-pressed={layoutMode === 'grid'}
            className={`inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-xs font-medium ${
              layoutMode === 'grid'
                ? 'bg-[#18222F] text-[#E6EDF5]'
                : 'text-[#8FA1B5] hover:text-[#E6EDF5]'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Wall Grid</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-2 rounded border border-[#243242] bg-[#111821] p-2.5">
        <div className="relative min-w-[180px] flex-1">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8FA1B5]"
            aria-hidden="true"
          />
          <label htmlFor="station-search" className="sr-only">
            Search by Station ID, name, or operator
          </label>
          <input
            id="station-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Station ID, locality, or operator..."
            className="h-8 w-full rounded border border-[#243242] bg-[#0A0F14] pl-8 pr-3 text-xs text-[#E6EDF5] placeholder:text-[#8FA1B5]/70"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="sector-filter" className="sr-only">
            Filter by sector
          </label>
          <select
            id="sector-filter"
            value={sectorFilter}
            onChange={(e) => setSectorFilter(e.target.value as Sector | 'ALL')}
            className="h-8 rounded border border-[#243242] bg-[#0A0F14] px-2.5 text-xs text-[#E6EDF5]"
          >
            <option value="ALL">All Sectors ({stations.length})</option>
            {SECTORS.map((sec) => (
              <option key={sec} value={sec}>
                {sec} Sector
              </option>
            ))}
          </select>

          <div
            role="group"
            aria-label="Filter by stream status"
            className="flex flex-wrap items-center gap-1"
          >
            {(
              [
                { key: 'ALL', label: `All (${stations.length})` },
                { key: 'Online', label: `Online (${counts.online})` },
                { key: 'Degraded', label: `Degraded (${counts.degraded})` },
                { key: 'Offline', label: `Offline (${counts.offline})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setStatusFilter(opt.key)}
                aria-pressed={statusFilter === opt.key}
                className={`h-8 rounded border px-2.5 font-mono text-[11px] font-medium tabular-nums transition-colors ${
                  statusFilter === opt.key
                    ? 'border-[#0EA5E9] bg-[#0EA5E9]/15 text-[#E6EDF5]'
                    : 'border-[#243242] bg-[#0A0F14] text-[#8FA1B5] hover:text-[#E6EDF5]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Empty state */}
      {filteredStations.length === 0 ? (
        <div className="rounded border border-[#243242] bg-[#111821] p-8 text-center">
          <p className="text-sm font-medium text-[#E6EDF5]">
            No stations match the active filters.
          </p>
          <p className="mt-1 text-xs text-[#8FA1B5]">
            Clear your search term or reset sector/status filters to restore the live telemetry wall.
          </p>
          <button
            type="button"
            onClick={() => {
              setSectorFilter('ALL');
              setStatusFilter('ALL');
              setSearchQuery('');
            }}
            className="mt-3 rounded border border-[#243242] bg-[#18222F] px-3 py-1.5 text-xs font-medium text-[#E6EDF5] hover:border-[#0EA5E9]"
          >
            Reset Filters
          </button>
        </div>
      ) : layoutMode === 'grid' ? (
        /* Wall Tile Grid */
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {filteredStations.map((station) => {
            const isSelected = station.id === selectedStationId;
            return (
              <button
                key={station.id}
                type="button"
                onClick={() => onSelectStation(station.id)}
                className={`flex flex-col justify-between rounded border p-3 text-left transition-colors ${
                  isSelected
                    ? 'border-[#0EA5E9] bg-[#18222F]'
                    : 'border-[#243242] bg-[#111821] hover:border-[#33465C] hover:bg-[#18222F]/60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs font-semibold text-[#E6EDF5]">
                        {station.id}
                      </span>
                      <span className="rounded bg-[#0A0F14] px-1.5 py-0.5 font-mono text-[10px] text-[#8FA1B5]">
                        {station.sector}
                      </span>
                      {station.criticality === 'Sensitive' && (
                        <span className="inline-flex items-center gap-0.5 rounded border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-1 py-0.5 font-mono text-[10px] text-[#FBBF24]">
                          <ShieldAlert className="h-2.5 w-2.5" aria-hidden="true" />
                          SENS
                        </span>
                      )}
                    </div>
                    <div className="mt-1 truncate text-xs font-medium text-[#CBD5E1]">
                      {station.name}
                    </div>
                  </div>
                  <StreamStatusBadge status={station.streamStatus} compact />
                </div>

                <div className="mt-3 grid grid-cols-4 gap-1.5 border-t border-[#243242] pt-2.5 font-mono text-[11px] tabular-nums">
                  <div>
                    <div className="text-[10px] text-[#8FA1B5]">SIGNAL</div>
                    <div
                      className={
                        station.signalDbm <= -102
                          ? 'text-[#FCA5A5]'
                          : station.signalDbm <= -88
                            ? 'text-[#FBBF24]'
                            : 'text-[#E6EDF5]'
                      }
                    >
                      {station.signalDbm}dBm
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#8FA1B5]">BATT</div>
                    <div
                      className={
                        station.batteryPct <= 25
                          ? 'text-[#FBBF24]'
                          : 'text-[#E6EDF5]'
                      }
                    >
                      {station.batteryPct}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#8FA1B5]">STOR</div>
                    <div
                      className={
                        station.storagePct >= 92
                          ? 'text-[#FBBF24]'
                          : 'text-[#E6EDF5]'
                      }
                    >
                      {station.storagePct}%
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-[#8FA1B5]">UPTIME</div>
                    <div className="text-[#E6EDF5]">
                      {station.uptimePct.toFixed(1)}%
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        /* Telemetry Table (Desktop) + Stacked Compact Rows (Mobile <640px) */
        <>
          <div className="space-y-2 sm:hidden">
            {filteredStations.map((station) => {
              const isSelected = station.id === selectedStationId;
              return (
                <button
                  key={station.id}
                  type="button"
                  onClick={() => onSelectStation(station.id)}
                  className={`w-full rounded border p-3 text-left ${
                    isSelected
                      ? 'border-[#0EA5E9] bg-[#18222F]'
                      : 'border-[#243242] bg-[#111821]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#E6EDF5]">
                      {station.id} · {station.sector}
                    </span>
                    <StreamStatusBadge status={station.streamStatus} />
                  </div>
                  <div className="mt-1 truncate text-xs text-[#CBD5E1]">
                    {station.name}
                  </div>
                  <div className="mt-2 flex items-center justify-between font-mono text-[11px] tabular-nums text-[#8FA1B5]">
                    <span>{station.signalDbm} dBm</span>
                    <span>Batt {station.batteryPct}%</span>
                    <span>Stor {station.storagePct}%</span>
                    <span className="text-[#E6EDF5]">{station.uptimePct.toFixed(2)}%</span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="hidden overflow-x-auto rounded border border-[#243242] bg-[#111821] sm:block">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#243242] bg-[#0A0F14] font-mono text-[11px] uppercase tracking-wider text-[#8FA1B5]">
                  <th className="px-3 py-2.5 font-medium">Station</th>
                  <th className="px-3 py-2.5 font-medium">Sector</th>
                  <th className="px-3 py-2.5 font-medium">Stream State</th>
                  <th className="px-3 py-2.5 font-medium">
                    <span className="inline-flex items-center gap-1">
                      <Signal className="h-3 w-3" aria-hidden="true" />
                      Bonding
                    </span>
                  </th>
                  <th className="px-3 py-2.5 font-medium">
                    <span className="inline-flex items-center gap-1">
                      <Battery className="h-3 w-3" aria-hidden="true" />
                      Battery
                    </span>
                  </th>
                  <th className="px-3 py-2.5 font-medium">
                    <span className="inline-flex items-center gap-1">
                      <HardDrive className="h-3 w-3" aria-hidden="true" />
                      Storage
                    </span>
                  </th>
                  <th className="px-3 py-2.5 text-right font-medium">Uptime</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#243242]">
                {filteredStations.map((station) => {
                  const isSelected = station.id === selectedStationId;
                  return (
                    <tr
                      key={station.id}
                      onClick={() => onSelectStation(station.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectStation(station.id);
                        }
                      }}
                      tabIndex={0}
                      aria-selected={isSelected}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#18222F] ring-1 ring-inset ring-[#0EA5E9]'
                          : 'hover:bg-[#18222F]/70'
                      }`}
                    >
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-semibold text-[#E6EDF5]">
                            {station.id}
                          </span>
                          {station.criticality === 'Sensitive' && (
                            <span className="rounded border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-1 py-0.5 font-mono text-[10px] text-[#FBBF24]">
                              SENS
                            </span>
                          )}
                        </div>
                        <div className="max-w-[210px] truncate text-[11px] text-[#8FA1B5]">
                          {station.name}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-[#CBD5E1]">{station.sector}</td>
                      <td className="px-3 py-2">
                        <StreamStatusBadge status={station.streamStatus} />
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums">
                        <div
                          className={
                            station.signalDbm <= -102
                              ? 'text-[#FCA5A5]'
                              : station.signalDbm <= -88
                                ? 'text-[#FBBF24]'
                                : 'text-[#E6EDF5]'
                          }
                        >
                          {station.signalDbm} dBm
                        </div>
                        <div className="text-[10px] text-[#8FA1B5]">
                          {station.failoverActive
                            ? `Failover: ${station.backupCarrier}`
                            : station.primaryCarrier}
                        </div>
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-12 overflow-hidden rounded-sm bg-[#0A0F14]">
                            <div
                              className={`h-full ${
                                station.batteryPct <= 25
                                  ? 'bg-[#EF4444]'
                                  : station.batteryPct <= 50
                                    ? 'bg-[#F59E0B]'
                                    : 'bg-[#22C55E]'
                              }`}
                              style={{ width: `${station.batteryPct}%` }}
                            />
                          </div>
                          <span className="text-[#E6EDF5]">{station.batteryPct}%</span>
                        </div>
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-12 overflow-hidden rounded-sm bg-[#0A0F14]">
                            <div
                              className={`h-full ${
                                station.storagePct >= 92
                                  ? 'bg-[#EF4444]'
                                  : station.storagePct >= 75
                                    ? 'bg-[#F59E0B]'
                                    : 'bg-[#0EA5E9]'
                              }`}
                              style={{ width: `${station.storagePct}%` }}
                            />
                          </div>
                          <span className="text-[#E6EDF5]">{station.storagePct}%</span>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-medium tabular-nums text-[#E6EDF5]">
                        {station.uptimePct.toFixed(2)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
};
