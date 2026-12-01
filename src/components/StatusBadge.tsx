import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import { EscalationTier, Severity, StreamStatus } from '../types/ops';

export const StreamStatusBadge: React.FC<{
  status: StreamStatus;
  compact?: boolean;
}> = ({ status, compact = false }) => {
  if (status === 'Online') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded border border-[#22C55E]/35 bg-[#22C55E]/10 px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wide text-[#4ADE80]">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{compact ? 'ON' : 'Online'}</span>
      </span>
    );
  }
  if (status === 'Degraded') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wide text-[#FBBF24]">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{compact ? 'DEG' : 'Degraded'}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded border border-[#EF4444]/45 bg-[#EF4444]/15 px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wide text-[#FCA5A5]">
      <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{compact ? 'OFF' : 'Offline'}</span>
    </span>
  );
};

export const SeverityBadge: React.FC<{ severity: Severity }> = ({ severity }) => {
  if (severity === 'Critical') {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-[#EF4444]/45 bg-[#EF4444]/15 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase text-[#FCA5A5]">
        <ShieldAlert className="h-3 w-3 shrink-0" aria-hidden="true" />
        Critical
      </span>
    );
  }
  if (severity === 'High') {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase text-[#FBBF24]">
        <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
        High
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded border border-[#0EA5E9]/40 bg-[#0EA5E9]/10 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase text-[#7DD3FC]">
      <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
      Medium
    </span>
  );
};

export const EscalationBadge: React.FC<{ tier: EscalationTier }> = ({ tier }) => {
  const styles: Record<EscalationTier, { label: string; classes: string }> = {
    L1: {
      label: 'L1 Booth Op',
      classes: 'border-[#243242] bg-[#18222F] text-[#CBD5E1]',
    },
    L2: {
      label: 'L2 Sector Coord',
      classes: 'border-[#F59E0B]/45 bg-[#F59E0B]/10 text-[#FBBF24]',
    },
    L3: {
      label: 'L3 Cmd Lead',
      classes: 'border-[#EF4444]/50 bg-[#EF4444]/15 text-[#FCA5A5]',
    },
  };

  const config = styles[tier];
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[11px] font-medium ${config.classes}`}
    >
      {config.label}
    </span>
  );
};
