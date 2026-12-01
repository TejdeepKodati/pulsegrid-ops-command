import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CameraOff,
  CheckCircle2,
  ChevronDown,
  Menu,
  Pause,
  Play,
  Radio,
  RotateCcw,
  SignalLow,
  StepForward,
  WifiOff,
  ZapOff,
} from 'lucide-react';
import { SCENARIO_CONFIGS } from '../data/scenarios';
import { formatShiftClock, formatShiftSpan } from '../engine/opsEngine';
import {
  AuditSummary,
  CrisisType,
  ScenarioConfig,
  ScenarioId,
} from '../types/ops';

interface TopTelemetryBarProps {
  scenario: ScenarioConfig;
  elapsedShiftMinutes: number;
  isPlaying: boolean;
  audit: AuditSummary;
  onTogglePlay: () => void;
  onStepTick: () => void;
  onReset: () => void;
  onSwitchScenario: (id: ScenarioId) => void;
  onInjectCrisis: (type: CrisisType) => void;
  onOpenMobileRail: () => void;
}

export const TopTelemetryBar: React.FC<TopTelemetryBarProps> = ({
  scenario,
  elapsedShiftMinutes,
  isPlaying,
  audit,
  onTogglePlay,
  onStepTick,
  onReset,
  onSwitchScenario,
  onInjectCrisis,
  onOpenMobileRail,
}) => {
  const [crisisMenuOpen, setCrisisMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const isShiftComplete = elapsedShiftMinutes >= scenario.shiftDurationMinutes;
  const currentClock = formatShiftClock(scenario.startHour, elapsedShiftMinutes);
  const shiftSpan = formatShiftSpan(scenario);

  useEffect(() => {
    if (!crisisMenuOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCrisisMenuOpen(false);
    };
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setCrisisMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    window.addEventListener('mousedown', handleClick);
    return () => {
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('mousedown', handleClick);
    };
  }, [crisisMenuOpen]);

  const triggerCrisis = (type: CrisisType) => {
    onInjectCrisis(type);
    setCrisisMenuOpen(false);
  };

  return (
    <header className="shrink-0 border-b border-[#243242] bg-[#111821] px-3 py-2.5 md:px-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Left: Brand + Mobile Drawer Trigger + Scenario Switcher */}
        <div className="flex w-full flex-wrap items-center gap-2.5 xl:w-auto">
          <button
            type="button"
            onClick={onOpenMobileRail}
            className="inline-flex h-9 w-9 items-center justify-center rounded border border-[#243242] bg-[#18222F] text-[#E6EDF5] hover:border-[#38BDF8] md:hidden"
            aria-label="Open navigation rail"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded border border-[#243242] bg-[#18222F] text-[#0EA5E9]">
              <Radio className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-2">
                <span className="font-display text-sm font-bold tracking-tight text-[#E6EDF5]">
                  PulseGrid
                </span>
                <span className="hidden rounded border border-[#243242] bg-[#0A0F14] px-1.5 py-0.5 font-mono text-[10px] text-[#8FA1B5] sm:inline-block">
                  OPS CONSOLE
                </span>
              </div>
            </div>
          </div>

          <label className="sr-only" htmlFor="scenario-select">
            Active operational scenario
          </label>
          <select
            id="scenario-select"
            value={scenario.id}
            onChange={(e) => onSwitchScenario(e.target.value as ScenarioId)}
            className="h-8 w-full max-w-full rounded border border-[#243242] bg-[#0A0F14] px-2.5 text-xs font-medium text-[#E6EDF5] hover:border-[#33465C] sm:w-auto"
          >
            {(Object.keys(SCENARIO_CONFIGS) as ScenarioId[]).map((id) => (
              <option key={id} value={id}>
                {SCENARIO_CONFIGS[id].name}
              </option>
            ))}
          </select>
        </div>

        {/* Center/Right: Simulation Clock + Playback + Telemetry Counters + Inject Crisis */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Simulation Clock */}
          <div className="flex items-center gap-2 rounded border border-[#243242] bg-[#0A0F14] px-2.5 py-1">
            <span
              className={`h-2 w-2 rounded-full ${
                isPlaying && !isShiftComplete
                  ? 'bg-[#22C55E] animate-telemetry-pulse'
                  : isShiftComplete
                    ? 'bg-[#0EA5E9]'
                    : 'bg-[#8FA1B5]'
              }`}
              aria-hidden="true"
            />
            <span className="text-[11px] font-medium text-[#8FA1B5]">
              {scenario.dayLabel}
            </span>
            <span className="font-mono text-xs font-semibold tabular-nums text-[#E6EDF5]">
              {currentClock}
            </span>
            <span className="hidden font-mono text-[11px] tabular-nums text-[#8FA1B5] xl:inline">
              ({shiftSpan})
            </span>
          </div>

          {/* Playback Controls */}
          <div className="flex items-center rounded border border-[#243242] bg-[#18222F] p-0.5">
            <button
              type="button"
              onClick={onTogglePlay}
              disabled={isShiftComplete}
              className="inline-flex h-7 items-center gap-1 rounded px-2 text-xs font-medium text-[#E6EDF5] hover:bg-[#243242] disabled:cursor-not-allowed disabled:opacity-45"
              aria-label={isPlaying ? 'Pause simulation' : 'Play simulation'}
            >
              {isPlaying && !isShiftComplete ? (
                <>
                  <Pause className="h-3.5 w-3.5 text-[#FBBF24]" aria-hidden="true" />
                  <span className="hidden sm:inline">Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 text-[#22C55E]" aria-hidden="true" />
                  <span className="hidden sm:inline">Play</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onStepTick}
              disabled={isShiftComplete}
              className="inline-flex h-7 items-center gap-1 rounded px-2 text-xs font-medium text-[#E6EDF5] hover:bg-[#243242] disabled:cursor-not-allowed disabled:opacity-45"
              title="Advance simulation clock by 15 minutes"
            >
              <StepForward className="h-3.5 w-3.5 text-[#0EA5E9]" aria-hidden="true" />
              <span className="font-mono text-[11px]">+15m</span>
            </button>

            <button
              type="button"
              onClick={onReset}
              className="inline-flex h-7 items-center gap-1 rounded px-2 text-xs font-medium text-[#8FA1B5] hover:bg-[#243242] hover:text-[#E6EDF5]"
              aria-label="Reset scenario"
              title="Reset scenario to initial shift state"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          </div>

          {/* Live Stream Uptime & Counts */}
          <div className="flex flex-wrap items-center gap-2 rounded border border-[#243242] bg-[#0A0F14] px-2.5 py-1 font-mono text-xs tabular-nums">
            <span className="text-[#8FA1B5]">
              SLA{' '}
              <strong
                className={
                  audit.overallUptimePct >= 99.5
                    ? 'text-[#4ADE80]'
                    : audit.overallUptimePct >= 98
                      ? 'text-[#FBBF24]'
                      : 'text-[#FCA5A5]'
                }
              >
                {audit.overallUptimePct.toFixed(2)}%
              </strong>
            </span>
            <span className="text-[#243242]" aria-hidden="true">
              |
            </span>
            <span
              className="inline-flex items-center gap-1 text-[#4ADE80]"
              title="Online streams"
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{audit.onlineCount}</span>
              <span className="sr-only">Online</span>
            </span>
            <span
              className="inline-flex items-center gap-1 text-[#FBBF24]"
              title="Degraded streams"
            >
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{audit.degradedCount}</span>
              <span className="sr-only">Degraded</span>
            </span>
            <span
              className="inline-flex items-center gap-1 text-[#FCA5A5]"
              title="Offline streams"
            >
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{audit.offlineCount}</span>
              <span className="sr-only">Offline</span>
            </span>
          </div>

          {/* Inject Crisis Menu */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setCrisisMenuOpen((prev) => !prev)}
              aria-expanded={crisisMenuOpen}
              aria-haspopup="menu"
              className="inline-flex h-8 items-center gap-1.5 rounded border border-[#EF4444]/45 bg-[#EF4444]/15 px-2.5 text-xs font-semibold text-[#FCA5A5] hover:bg-[#EF4444]/25"
            >
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Inject Crisis</span>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            {crisisMenuOpen && (
              <div
                role="menu"
                aria-label="Crisis injection scenarios"
                className="absolute right-0 z-50 mt-1.5 w-60 rounded border border-[#243242] bg-[#18222F] p-1 shadow-xl"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => triggerCrisis('SECTOR_POWER_OUTAGE')}
                  className="flex w-full items-center gap-2.5 rounded px-2.5 py-2 text-left text-xs text-[#E6EDF5] hover:bg-[#243242]"
                >
                  <ZapOff className="h-4 w-4 shrink-0 text-[#FBBF24]" aria-hidden="true" />
                  <div>
                    <div className="font-medium">Sector Power Outage</div>
                    <div className="text-[11px] text-[#8FA1B5]">
                      Drops mains &amp; drains UPS across 4 nodes
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => triggerCrisis('TOWER_CONGESTION')}
                  className="flex w-full items-center gap-2.5 rounded px-2.5 py-2 text-left text-xs text-[#E6EDF5] hover:bg-[#243242]"
                >
                  <SignalLow className="h-4 w-4 shrink-0 text-[#FBBF24]" aria-hidden="true" />
                  <div>
                    <div className="font-medium">4G Tower Congestion</div>
                    <div className="text-[11px] text-[#8FA1B5]">
                      Degrades dBm &amp; forces dual-SIM failover
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => triggerCrisis('CAMERA_TAMPER')}
                  className="flex w-full items-center gap-2.5 rounded px-2.5 py-2 text-left text-xs text-[#E6EDF5] hover:bg-[#243242]"
                >
                  <CameraOff className="h-4 w-4 shrink-0 text-[#FCA5A5]" aria-hidden="true" />
                  <div>
                    <div className="font-medium">Camera Tamper Alert</div>
                    <div className="text-[11px] text-[#8FA1B5]">
                      Critical offline trigger on Sensitive nodes
                    </div>
                  </div>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
