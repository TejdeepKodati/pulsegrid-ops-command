import React from 'react';
import {
  Archive,
  Check,
  Download,
  FileJson,
  PackageCheck,
} from 'lucide-react';
import { AuditSummary, Station } from '../types/ops';

interface ClosureAuditViewProps {
  audit: AuditSummary;
  stations: Station[];
  onToggleSignoff: (
    stationId: string,
    field: 'footageVerified' | 'demobVerified'
  ) => void;
  onBulkSignoff: (
    field: 'footageVerified' | 'demobVerified',
    value: boolean
  ) => void;
  onExportCsv: () => void;
  onExportJson: () => void;
}

const PENALTY_BANDS = [
  {
    tier: 'Tier 0',
    band: '>= 99.50%',
    deduction: '0%',
    note: 'Full Contractual SLA Compliance',
    match: (p: number) => p === 0,
  },
  {
    tier: 'Tier 1',
    band: '98.00% - 99.49%',
    deduction: '2%',
    note: 'Minor Signal / Backup Variance',
    match: (p: number) => p === 2,
  },
  {
    tier: 'Tier 2',
    band: '95.00% - 97.99%',
    deduction: '5%',
    note: 'Major SLA Breach Deduction',
    match: (p: number) => p === 5,
  },
  {
    tier: 'Tier 3',
    band: '< 95.00%',
    deduction: '10%',
    note: 'Critical Escalation Penalty Band',
    match: (p: number) => p === 10,
  },
];

export const ClosureAuditView: React.FC<ClosureAuditViewProps> = ({
  audit,
  stations,
  onToggleSignoff,
  onBulkSignoff,
  onExportCsv,
  onExportJson,
}) => {
  return (
    <section aria-labelledby="audit-heading" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1
            id="audit-heading"
            className="font-display text-lg font-semibold tracking-tight text-[#E6EDF5]"
          >
            Closure &amp; Billing Audit
          </h1>
          <p className="text-xs text-[#8FA1B5]">
            Post-event SLA uptime billing verification, contractual penalty tier calculation, footage archiving, and de-mobilisation sign-off.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex h-8 items-center gap-1.5 rounded bg-[#0EA5E9] px-3 text-xs font-semibold text-[#04131D] hover:bg-[#38BDF8]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export CSV Audit Log</span>
          </button>
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex h-8 items-center gap-1.5 rounded border border-[#243242] bg-[#18222F] px-3 text-xs font-semibold text-[#E6EDF5] hover:border-[#38BDF8]"
          >
            <FileJson className="h-3.5 w-3.5 text-[#0EA5E9]" aria-hidden="true" />
            <span>Export JSON Shift Pack</span>
          </button>
        </div>
      </div>

      {/* SLA & Billing Summary Strip */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <div className="rounded border border-[#243242] bg-[#111821] p-3">
          <div className="font-mono text-[11px] text-[#8FA1B5]">
            AGGREGATE UPTIME
          </div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#E6EDF5]">
            {audit.overallUptimePct.toFixed(2)}%
          </div>
          <div className="mt-0.5 text-[11px] text-[#8FA1B5]">
            {audit.totalStations} stations tracked
          </div>
        </div>

        <div className="rounded border border-[#243242] bg-[#111821] p-3">
          <div className="font-mono text-[11px] text-[#8FA1B5]">
            NET PAYABLE BILLING
          </div>
          <div
            className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
              audit.penaltyPct === 0
                ? 'text-[#4ADE80]'
                : audit.penaltyPct <= 2
                  ? 'text-[#FBBF24]'
                  : 'text-[#FCA5A5]'
            }`}
          >
            {audit.netPayablePct}%
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-[#8FA1B5]">
            Penalty Deduction: {audit.penaltyPct}%
          </div>
        </div>

        <div className="rounded border border-[#243242] bg-[#111821] p-3">
          <div className="font-mono text-[11px] text-[#8FA1B5]">
            MEAN TIME TO RESOLVE
          </div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#E6EDF5]">
            {audit.mttrMinutes} min
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-[#8FA1B5]">
            Breaches: {audit.slaBreachCount} · Resolved: {audit.resolvedIncidents}
          </div>
        </div>

        <div className="rounded border border-[#243242] bg-[#111821] p-3">
          <div className="font-mono text-[11px] text-[#8FA1B5]">
            CLOSURE SIGN-OFFS
          </div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#E6EDF5]">
            {audit.footageArchivePct}% / {audit.demobilisationReadinessPct}%
          </div>
          <div className="mt-0.5 text-[11px] text-[#8FA1B5]">
            Footage Archive / De-mob Ready
          </div>
        </div>
      </div>

      {/* Contractual Penalty Tier Matrix */}
      <div className="rounded border border-[#243242] bg-[#111821] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-[#E6EDF5]">
            Contractual SLA Penalty Tier Matrix
          </h2>
          <span className="rounded border border-[#0EA5E9]/40 bg-[#0EA5E9]/10 px-2 py-0.5 font-mono text-[11px] text-[#7DD3FC]">
            Active: {audit.penaltyBandLabel}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {PENALTY_BANDS.map((row) => {
            const active = row.match(audit.penaltyPct);
            return (
              <div
                key={row.tier}
                className={`rounded border p-2.5 ${
                  active
                    ? 'border-[#0EA5E9] bg-[#18222F]'
                    : 'border-[#243242] bg-[#0A0F14]'
                }`}
              >
                <div className="flex items-center justify-between font-mono text-xs">
                  <span className="font-semibold text-[#E6EDF5]">{row.tier}</span>
                  <span
                    className={
                      active ? 'font-semibold text-[#0EA5E9]' : 'text-[#8FA1B5]'
                    }
                  >
                    -{row.deduction}
                  </span>
                </div>
                <div className="mt-1 font-mono text-[11px] tabular-nums text-[#CBD5E1]">
                  Uptime {row.band}
                </div>
                <div className="mt-0.5 text-[11px] text-[#8FA1B5]">{row.note}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Station Archive & De-mobilisation Verification Table */}
      <div className="rounded border border-[#243242] bg-[#111821] p-3.5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-[#E6EDF5]">
            Station Footage Archive &amp; De-mobilisation Sign-Off
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onBulkSignoff('footageVerified', true)}
              className="inline-flex h-7 items-center gap-1 rounded border border-[#243242] bg-[#18222F] px-2.5 text-[11px] font-medium text-[#E6EDF5] hover:border-[#0EA5E9]"
            >
              <Archive className="h-3.5 w-3.5 text-[#0EA5E9]" aria-hidden="true" />
              <span>Verify All Archives</span>
            </button>
            <button
              type="button"
              onClick={() => onBulkSignoff('demobVerified', true)}
              className="inline-flex h-7 items-center gap-1 rounded border border-[#243242] bg-[#18222F] px-2.5 text-[11px] font-medium text-[#E6EDF5] hover:border-[#22C55E]"
            >
              <PackageCheck className="h-3.5 w-3.5 text-[#4ADE80]" aria-hidden="true" />
              <span>Confirm All De-mob</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#243242] bg-[#0A0F14] font-mono text-[11px] uppercase tracking-wider text-[#8FA1B5]">
                <th className="px-2.5 py-2 font-medium">Station</th>
                <th className="px-2.5 py-2 font-medium">Downtime</th>
                <th className="px-2.5 py-2 font-medium">Uptime %</th>
                <th className="px-2.5 py-2 text-center font-medium">Footage Archive</th>
                <th className="px-2.5 py-2 text-center font-medium">Kit De-mob</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#243242]">
              {stations.map((s) => (
                <tr key={s.id} className="hover:bg-[#18222F]/50">
                  <td className="px-2.5 py-2">
                    <span className="font-mono font-semibold text-[#E6EDF5]">
                      {s.id}
                    </span>{' '}
                    <span className="text-[#8FA1B5]">· {s.name}</span>
                  </td>
                  <td className="px-2.5 py-2 font-mono tabular-nums text-[#CBD5E1]">
                    {s.downtimeMinutes}m
                  </td>
                  <td className="px-2.5 py-2 font-mono tabular-nums text-[#E6EDF5]">
                    {s.uptimePct.toFixed(2)}%
                  </td>
                  <td className="px-2.5 py-2 text-center">
                    <button
                      type="button"
                      onClick={() => onToggleSignoff(s.id, 'footageVerified')}
                      aria-label={`Verify footage archive for ${s.id}`}
                      aria-pressed={s.footageVerified}
                      className={`inline-flex h-7 items-center gap-1 rounded border px-2 font-mono text-[11px] ${
                        s.footageVerified
                          ? 'border-[#22C55E]/45 bg-[#22C55E]/15 text-[#4ADE80]'
                          : 'border-[#243242] bg-[#0A0F14] text-[#8FA1B5] hover:border-[#38BDF8]'
                      }`}
                    >
                      {s.footageVerified && (
                        <Check className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span>{s.footageVerified ? 'Archived' : 'Pending'}</span>
                    </button>
                  </td>
                  <td className="px-2.5 py-2 text-center">
                    <button
                      type="button"
                      onClick={() => onToggleSignoff(s.id, 'demobVerified')}
                      aria-label={`Confirm kit de-mobilisation for ${s.id}`}
                      aria-pressed={s.demobVerified}
                      className={`inline-flex h-7 items-center gap-1 rounded border px-2 font-mono text-[11px] ${
                        s.demobVerified
                          ? 'border-[#22C55E]/45 bg-[#22C55E]/15 text-[#4ADE80]'
                          : 'border-[#243242] bg-[#0A0F14] text-[#8FA1B5] hover:border-[#38BDF8]'
                      }`}
                    >
                      {s.demobVerified && (
                        <Check className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span>{s.demobVerified ? 'Cleared' : 'Fielded'}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
