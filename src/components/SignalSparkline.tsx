import React from 'react';

interface SignalSparklineProps {
  values: number[];
  stationId: string;
}

/**
 * Custom SVG telemetry sparkline rendering 4G/5G bonding signal dBm history
 * (-110 dBm floor to -50 dBm ceiling) with an explicit -88 dBm degraded threshold line.
 */
export const SignalSparkline: React.FC<SignalSparklineProps> = ({
  values,
  stationId,
}) => {
  const width = 300;
  const height = 74;
  const padX = 8;
  const padY = 8;
  const minDbm = -110;
  const maxDbm = -50;
  const span = maxDbm - minDbm;

  const safeValues = values.length > 0 ? values : [-70];

  const toY = (dbm: number) => {
    const clamped = Math.max(minDbm, Math.min(maxDbm, dbm));
    const ratio = (clamped - minDbm) / span;
    return height - padY - ratio * (height - padY * 2);
  };

  const toX = (idx: number) => {
    if (safeValues.length === 1) return width / 2;
    return padX + (idx / (safeValues.length - 1)) * (width - padX * 2);
  };

  const points = safeValues
    .map((val, idx) => `${toX(idx).toFixed(1)},${toY(val).toFixed(1)}`)
    .join(' ');

  const areaPoints = `${toX(0).toFixed(1)},${height - padY} ${points} ${toX(
    safeValues.length - 1
  ).toFixed(1)},${height - padY}`;

  const thresholdY = toY(-88);
  const latest = safeValues[safeValues.length - 1];
  const minSeen = Math.min(...safeValues);
  const maxSeen = Math.max(...safeValues);

  const strokeColor =
    latest <= -102 ? '#EF4444' : latest <= -88 ? '#F59E0B' : '#0EA5E9';

  return (
    <div className="rounded border border-[#243242] bg-[#0A0F14] p-2.5">
      <div className="mb-1.5 flex items-center justify-between text-[11px] font-mono">
        <span className="text-[#8FA1B5]">4G/5G SIGNAL HISTORY (12 TICKS)</span>
        <span className="tabular-nums text-[#E6EDF5] font-medium">{latest} dBm</span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-[74px] w-full overflow-visible"
        role="img"
        aria-label={`Signal strength sparkline for ${stationId}: latest ${latest} dBm, range ${minSeen} to ${maxSeen} dBm`}
      >
        <defs>
          <linearGradient id={`spark-${stationId}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* -88 dBm Degraded SLA Threshold Line */}
        <line
          x1={padX}
          y1={thresholdY}
          x2={width - padX}
          y2={thresholdY}
          stroke="#F59E0B"
          strokeOpacity="0.5"
          strokeWidth="1"
          strokeDasharray="3 3"
        />

        <polygon points={areaPoints} fill={`url(#spark-${stationId})`} />
        <polyline
          fill="none"
          stroke={strokeColor}
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={points}
        />
        <circle
          cx={toX(safeValues.length - 1)}
          cy={toY(latest)}
          r="3.2"
          fill={strokeColor}
          stroke="#0A0F14"
          strokeWidth="1.5"
        />

        {/* SLA threshold label pill rendered cleanly above stroke */}
        <rect
          x={width - padX - 68}
          y={thresholdY - 14}
          width="68"
          height="13"
          rx="2.5"
          fill="#111821"
          fillOpacity="0.92"
          stroke="#243242"
          strokeWidth="0.75"
        />
        <text
          x={width - padX - 4}
          y={thresholdY - 5}
          textAnchor="end"
          fill="#FBBF24"
          fontSize="9"
          fontFamily="IBM Plex Mono, monospace"
        >
          -88 dBm SLA
        </text>
      </svg>
      <div className="mt-1 flex items-center justify-between font-mono text-[10px] tabular-nums text-[#8FA1B5]">
        <span>Min {minSeen} dBm</span>
        <span>Peak {maxSeen} dBm</span>
      </div>
    </div>
  );
};
