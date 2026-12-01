import React from 'react';
import {
  ClipboardCheck,
  FileCheck2,
  LayoutGrid,
  LucideIcon,
  Siren,
  X,
} from 'lucide-react';
import { SECTORS } from '../data/scenarios';
import { ActivityLogEntry, Sector, Station } from '../types/ops';

export type OpsViewId = 'monitor' | 'triage' | 'logistics' | 'audit';

interface NavItem {
  id: OpsViewId;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'monitor',
    label: 'Live Monitor Grid',
    shortLabel: 'Monitor Grid',
    icon: LayoutGrid,
  },
  {
    id: 'triage',
    label: 'Incident Triage & Dispatch',
    shortLabel: 'Triage & Dispatch',
    icon: Siren,
  },
  {
    id: 'logistics',
    label: 'Field Kit Logistics',
    shortLabel: 'Field Kits',
    icon: ClipboardCheck,
  },
  {
    id: 'audit',
    label: 'Closure & Billing Audit',
    shortLabel: 'Closure Audit',
    icon: FileCheck2,
  },
];

interface CommandRailProps {
  activeView: OpsViewId;
  onSelectView: (view: OpsViewId) => void;
  openIncidentCount: number;
  breachedCount: number;
  stations: Station[];
  activityLog: ActivityLogEntry[];
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const CommandRail: React.FC<CommandRailProps> = ({
  activeView,
  onSelectView,
  openIncidentCount,
  breachedCount,
  stations,
  activityLog,
  mobileOpen,
  onCloseMobile,
}) => {
  const sectorStats = SECTORS.map((sector: Sector) => {
    const inSector = stations.filter((s) => s.sector === sector);
    const healthy = inSector.filter((s) => s.streamStatus === 'Online').length;
    return { sector, healthy, total: inSector.length };
  });

  const renderRailContent = (isMobileDrawer: boolean) => (
    <div className="flex h-full flex-col justify-between overflow-y-auto p-3">
      <div>
        <div className="mb-2 flex items-center justify-between px-1.5">
          <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#8FA1B5]">
            Command Views
          </span>
          {isMobileDrawer && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#243242] bg-[#18222F] text-[#E6EDF5]"
              aria-label="Close navigation menu"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <nav aria-label="Operational views" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectView(item.id);
                  if (isMobileDrawer) onCloseMobile();
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`flex w-full items-center justify-between rounded-r border-l-2 px-2.5 py-2 text-left text-[13px] font-medium transition-colors ${
                  isActive
                    ? 'border-[#0EA5E9] bg-[#18222F] text-[#E6EDF5]'
                    : 'border-transparent text-[#8FA1B5] hover:bg-[#18222F]/60 hover:text-[#E6EDF5]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-[#0EA5E9]' : 'text-[#8FA1B5]'
                    }`}
                    aria-hidden={true}
                  />
                  <span>{item.label}</span>
                </span>
                {item.id === 'triage' && openIncidentCount > 0 && (
                  <span
                    className={`ml-1.5 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${
                      breachedCount > 0
                        ? 'bg-[#EF4444]/20 text-[#FCA5A5]'
                        : 'bg-[#F59E0B]/20 text-[#FBBF24]'
                    }`}
                  >
                    {openIncidentCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sector Coverage Mini Breakdown */}
        <div className="mt-5 border-t border-[#243242] pt-3">
          <div className="mb-2 px-1.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[#8FA1B5]">
            Sector Health
          </div>
          <div className="space-y-1.5 px-1.5">
            {sectorStats.map(({ sector, healthy, total }) => {
              const pct = total > 0 ? Math.round((healthy / total) * 100) : 100;
              return (
                <div key={sector} className="text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#CBD5E1]">{sector}</span>
                    <span className="font-mono text-[11px] tabular-nums text-[#8FA1B5]">
                      {healthy}/{total}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-sm bg-[#0A0F14]">
                    <div
                      className={`h-full ${
                        pct === 100
                          ? 'bg-[#22C55E]'
                          : pct >= 75
                            ? 'bg-[#F59E0B]'
                            : 'bg-[#EF4444]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Ops Feed */}
      <div className="mt-5 border-t border-[#243242] pt-3">
        <div className="mb-2 px-1.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[#8FA1B5]">
          Command Event Log
        </div>
        <ul className="space-y-2 px-1.5" aria-label="Recent command events">
          {activityLog.slice(0, 4).map((entry) => {
            const dotColor =
              entry.level === 'danger'
                ? 'bg-[#EF4444]'
                : entry.level === 'warning'
                  ? 'bg-[#F59E0B]'
                  : entry.level === 'success'
                    ? 'bg-[#22C55E]'
                    : 'bg-[#0EA5E9]';
            return (
              <li key={entry.id} className="text-[11px] leading-snug">
                <div className="flex items-center gap-1.5 font-mono text-[10px] text-[#8FA1B5]">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${dotColor}`}
                    aria-hidden="true"
                  />
                  <span>{entry.timestampLabel}</span>
                </div>
                <p className="mt-0.5 text-[#CBD5E1]">{entry.message}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Vertical Command Rail (220px) */}
      <aside className="hidden w-[220px] shrink-0 border-r border-[#243242] bg-[#111821] md:block">
        {renderRailContent(false)}
      </aside>

      {/* Mobile Compact 4-View Nav Strip (<768px) */}
      <nav
        aria-label="Mobile operational views"
        className="grid grid-cols-2 gap-1.5 border-b border-[#243242] bg-[#111821] p-2 md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex min-h-[40px] items-center justify-between rounded border px-2.5 py-1.5 text-left text-xs font-medium ${
                isActive
                  ? 'border-[#0EA5E9] bg-[#18222F] text-[#E6EDF5]'
                  : 'border-[#243242] bg-[#0A0F14] text-[#8FA1B5]'
              }`}
            >
              <span className="flex items-center gap-1.5 truncate">
                <Icon
                  className={`h-3.5 w-3.5 shrink-0 ${
                    isActive ? 'text-[#0EA5E9]' : 'text-[#8FA1B5]'
                  }`}
                  aria-hidden={true}
                />
                <span className="truncate">{item.shortLabel}</span>
              </span>
              {item.id === 'triage' && openIncidentCount > 0 && (
                <span className="ml-1 rounded bg-[#EF4444]/20 px-1 font-mono text-[10px] text-[#FCA5A5]">
                  {openIncidentCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Mobile Full Slide-Over Drawer for Command Rail + Sector Stats + Event Log */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Command navigation and sector health"
        >
          <div
            className="fixed inset-0 bg-[#0A0F14]/80"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full w-[260px] border-r border-[#243242] bg-[#111821]">
            {renderRailContent(true)}
          </div>
        </div>
      )}
    </>
  );
};
