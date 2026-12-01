# PulseGrid -- Live Field Ops, Stream Telemetry & SLA Command Workbench

PulseGrid is a low-glare District Command Centre telemetry console engineered for live event-day operations across distributed field stations (such as district election webcasting across 48 polling booths or state recruitment exam monitoring across 36 test centres).

It combines a deterministic telemetry simulation engine, an explicit **Binary Max-Heap SLA Priority Queue**, a **Zone-Aware Coordinator & Spare Kit Dispatch** matcher, a pre-deployment hardware readiness tracker, and a post-event SLA billing & archive closure console.

---

## Operational Problem & Domain Context

Large-scale public events require continuous live video telemetry from dozens of decentralized venues operating under tight contractual Service Level Agreements (SLAs):

1. **4G/5G Dual-SIM Bonding & Failover**: Field units stream over primary cellular links (e.g., Jio 5G / Airtel 4G) and automatically fail over to a standby SIM when signal strength degrades below `-88 dBm`.
2. **Power & Edge Storage Continuity**: Mains disconnects push units onto UPS battery reserve; prolonged outages or full local SD rotation buffers risk stream drops (`Offline`).
3. **Escalation Tiers & SLA Windows**:
   - **Critical** outages (offline feed / camera tamper) carry a **15-minute SLA**.
   - **High / Medium** degradations (signal congestion / UPS reserve / buffer warning) carry a **30-minute SLA**.
   - Escalation progresses deterministically from **L1 (Booth Operator)** -> **L2 (Sector Coordinator at 50% SLA)** -> **L3 (District Command Lead at 100% SLA breach)**.
4. **Zone-Based Field Dispatch**: Field coordinators carry fixed spare kits (`4G/5G Bonding Kit`, `Backup Camera`, `Power Bank/UPS`, `Storage Card`) across four operational sectors (`North`, `Central`, `South`, `East`).
5. **Post-Event Billing & Closure**: Final invoicing depends on aggregate uptime bands (`0%`, `2%`, `5%`, `10%` SLA deductions), Mean Time to Resolve (MTTR), footage archive verification, and hardware de-mobilisation sign-offs.

---

## Core Algorithms & Architecture

### 1. Explicit Binary Max-Heap Priority Queue (`IncidentPriorityQueue`)
Located in `src/engine/opsEngine.ts`, `IncidentPriorityQueue` maintains active incidents in an array-backed max-heap paired with an `indexMap` (`Map<string, number>`) for:
- `push(incident)` -- `O(log n)`
- `pop()` -- `O(log n)`
- `peek()` -- `O(1)`
- `update(incident)` -- `O(log n)` in-place re-heapify (`siftUp` / `siftDown`)
- `remove(id)` -- `O(log n)`
- `getSortedSnapshot()` -- non-destructive extraction copy

**Deterministic Priority Score Formula:**
```text
PriorityScore = SeverityWeight
              + CriticalityWeight
              + SLAPressureWeight
              + EscalationWeight
```
- **SeverityWeight**: `Critical` = `60`, `High` = `38`, `Medium` = `20`
- **CriticalityWeight**: `Sensitive` station = `22`, `Standard` = `0`
- **SLAPressureWeight**:
  - Pre-breach (`elapsed / threshold < 1`): `round((elapsed / threshold) * 40)` (`0..39`)
  - Breached (`elapsed >= threshold`): `60 + min(40, round((elapsed - threshold) * 2))` (`60..100`)
- **EscalationWeight**: `L1` = `0`, `L2` = `12`, `L3` = `26`
- Tie-breaking: `minutesElapsed` descending, then `id` ascending.

### 2. Zone-Aware Coordinator & Spare Kit Dispatch (`recommendDispatch`)
Scores every field coordinator using sector topology hop distance (`Central` hub is 1 hop from all outer sectors; `North <-> South` is 2 hops), carried spare kit match, and active workload:
```text
DispatchScore = KitMatch(+45 or 0)
              + SectorProximity(Same:+40 | Adjacent:+22 | Cross-District:+6)
              - (activeWorkload * 18)
              - CapacityPenalty(40 if activeWorkload >= maxWorkload)
```

### 3. Deterministic Telemetry & SLA Downtime Model (`advanceTelemetryTick`, `injectCrisis`)
- Uses a deterministic integer hash PRNG (no `Math.random()`) so tick progression is 100% reproducible across unit tests and scenario replays.
- Tracks effective SLA downtime per station:
  - `Offline` minute = `1.0` min downtime
  - `Degraded` minute = `0.25` min effective SLA impact
  - `uptimePct = ((trackedMinutes - effectiveDowntime) / trackedMinutes) * 100`
- Automatically escalates incidents, transitions dispatched crews through arrival ETAs, resolves restored stations, and logs command events.

### 4. Contractual SLA Penalty Tiers (`computeAuditSummary`)
| Overall Uptime Band | Tier | Deduction | Net Payable |
| :--- | :--- | :---: | :---: |
| `>= 99.50%` | Tier 0 -- Full SLA Compliance | `0%` | `100%` |
| `98.00% - 99.49%` | Tier 1 -- Minor Variance | `2%` | `98%` |
| `95.00% - 97.99%` | Tier 2 -- Major Variance | `5%` | `95%` |
| `< 95.00%` | Tier 3 -- Critical SLA Breach | `10%` | `90%` |

---

## Project Structure

```text
pulsegrid/
├── index.html                        # Google Fonts (Space Grotesk, Inter, IBM Plex Mono)
├── package.json
├── tailwind.config.ts                # Tailwind v3 semantic telemetry tokens
├── tsconfig.json
├── vercel.json                       # SPA rewrite config
├── vitest.config.ts
└── src/
    ├── types/ops.ts                  # Core domain models & TypeScript interfaces
    ├── data/scenarios.ts             # 48-station Election & 36-centre Exam generators + coordinators
    ├── engine/
    │   ├── opsEngine.ts              # Pure TypeScript Max-Heap, dispatch matcher, tick & audit engine
    │   └── opsEngine.test.ts         # Vitest unit test suite
    └── components/
        ├── TopTelemetryBar.tsx       # Simulation clock, Play/Pause/+15m/Reset, Crisis triggers
        ├── CommandRail.tsx           # 220px desktop nav rail + mobile drawer/bar
        ├── LiveMonitorGrid.tsx       # View 1: Filterable telemetry table & wall grid
        ├── IncidentTriageView.tsx    # View 2: Max-Heap queue, SLA countdowns & crew dispatch
        ├── FieldKitLogisticsView.tsx # View 3: 5-point hardware & operator SOP checklist
        ├── ClosureAuditView.tsx      # View 4: Penalty tier billing, sign-offs & CSV/JSON export
        ├── InspectorPanel.tsx        # 360px pinned inspector + mobile accessible drawer
        ├── SignalSparkline.tsx       # Custom SVG 12-tick signal dBm sparkline
        └── StatusBadge.tsx           # Icon + label accessible badges
```

---

## Local Setup, Testing & Build

```bash
# Install dependencies
npm install

# Run unit tests (Vitest)
npm test

# Typecheck
npm run typecheck

# Start local dev server
npm run dev

# Build production bundle
npm run build
```

---

## Deployment

Includes `vercel.json` configured for single-page React/Vite deployments (`npm run build` -> `dist/`).
