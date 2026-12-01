import {
  FieldCoordinator,
  Incident,
  ScenarioConfig,
  ScenarioId,
  Sector,
  Station,
} from '../types/ops';

export const SECTORS: Sector[] = ['North', 'Central', 'South', 'East'];

export const SCENARIO_CONFIGS: Record<ScenarioId, ScenarioConfig> = {
  'election-48': {
    id: 'election-48',
    name: 'District Election Webcasting -- 48 Polling Stations',
    shortLabel: 'Election Webcasting (48)',
    dayLabel: 'Poll Day',
    startHour: 7,
    endHour: 18,
    shiftDurationMinutes: 660,
    stationCount: 48,
  },
  'exam-36': {
    id: 'exam-36',
    name: 'State Recruitment Exam -- 36 Test Centres',
    shortLabel: 'Recruitment Exam (36)',
    dayLabel: 'Exam Day',
    startHour: 8,
    endHour: 17,
    shiftDurationMinutes: 540,
    stationCount: 36,
  },
};

const ELECTION_LOCALITIES: Record<Sector, string[]> = {
  North: [
    'Govt High School Alwal',
    'ZP Primary School Bowenpally',
    'Mandal Office Yapral',
    'Model High School Kompally',
    'Municipal Hall Tirumalagiri',
    'Community Bhavan Malkajgiri',
    'Junior College Sainikpuri',
    'Degree College Secunderabad N',
    'Panchayat Ghar Gundlapochampally',
    'Polytechnic Block Medchal',
    'Govt Upper Primary Hakimpet',
    'Town Hall Shameerpet',
  ],
  Central: [
    'City College Nampally',
    'Govt Boys School Khairatabad',
    'Mahbubia High School Abids',
    'Technical Institute Masab Tank',
    'Assembly Ward Hall Himayatnagar',
    'ZP School Musheerabad',
    'State Library Hall Afzalgunj',
    'Commerce College Narayanguda',
    'Public School Amberpet',
    'Municipal Ward Centre Begumpet',
    'Arts Academy Jubilee Hills',
    'Science Block Somajiguda',
  ],
  South: [
    'Model School Rajendranagar',
    'Govt High School Falaknuma',
    'ZP School Chandrayangutta',
    'Panchayat Hall Shamshabad',
    'Polytechnic Wing Santoshnagar',
    'Junior College Malakpet',
    'Community Centre Charminar',
    'High School Bahadurpura',
    'Ward Office Saidabad',
    'Girls School Barkas',
    'Mandala Hall Maheswaram',
    'Town School Pahadi Shareef',
  ],
  East: [
    'Govt Campus Uppal',
    'ZP High School Ghatkesar',
    'Degree College LB Nagar',
    'Ward Bhavan Vanasthalipuram',
    'Model School Hayathnagar',
    'Public Hall Tarnaka',
    'Technical Campus Nacharam',
    'School Complex Boduppal',
    'Community Hall Kapra',
    'Junior College Peerzadiguda',
    'Municipal School Saroornagar',
    'Panchayat Block Pocharam',
  ],
};

const EXAM_LOCALITIES: Record<Sector, string[]> = {
  North: [
    'North Engg Block A',
    'Secunderabad Polytechnic Hall',
    'Alwal Science Centre',
    'Medchal Govt Degree Wing',
    'Kompally IT Assessment Lab',
    'Tirumalagiri Jr College',
    'Malkajgiri Central School',
    'Sainikpuri Exam Annex',
    'Bowenpally Vocational Wing',
  ],
  Central: [
    'Nampally State Exam Hub',
    'Abids Central Assessment Wing',
    'Khairatabad Commerce Block',
    'Masab Tank Tech Auditorium',
    'Narayanguda University Hall',
    'Himayatnagar Evaluation Lab',
    'Begumpet Women College',
    'Somajiguda Academic Tower',
    'Musheerabad Civic Centre',
  ],
  South: [
    'Rajendranagar Agri Exam Hall',
    'Malakpet Polytechnic Wing',
    'Santoshnagar Model Campus',
    'Shamshabad Regional Hub',
    'Saidabad Govt High Campus',
    'Chandrayangutta Exam Block',
    'Falaknuma Jr College',
    'Bahadurpura Training Wing',
    'Charminar Heritage School',
  ],
  East: [
    'Uppal Technology Campus',
    'LB Nagar Assessment Hall',
    'Tarnaka Research Wing',
    'Ghatkesar Engg Block B',
    'Vanasthalipuram Exam Hub',
    'Nacharam Industrial Institute',
    'Kapra Municipal Assessment',
    'Boduppal Junior Campus',
    'Saroornagar Degree Wing',
  ],
};

const OPERATOR_FIRST_NAMES = [
  'Karthik',
  'Priya',
  'Ramesh',
  'Sneha',
  'Vikram',
  'Ananya',
  'Suresh',
  'Divya',
  'Harish',
  'Meghana',
  'Praveen',
  'Nandini',
  'Deepak',
  'Swathi',
  'Arjun',
  'Kavya',
];

const OPERATOR_LAST_NAMES = [
  'Reddy',
  'Sharma',
  'Naidu',
  'Patel',
  'Rao',
  'Verma',
  'Kulkarni',
  'Iyer',
  'Babu',
  'Goud',
  'Menon',
  'Choudhary',
];

export function buildInitialCoordinators(): FieldCoordinator[] {
  return [
    {
      id: 'FC-N01',
      name: 'Arvind Kumar',
      sector: 'North',
      phone: '+91 98490-11201',
      activeWorkload: 0,
      maxWorkload: 3,
      status: 'Available',
      carriedKits: ['4G/5G Bonding Kit', 'Power Bank/UPS', 'Storage Card'],
    },
    {
      id: 'FC-N02',
      name: 'Bhavana Nair',
      sector: 'North',
      phone: '+91 98490-11202',
      activeWorkload: 0,
      maxWorkload: 3,
      status: 'Available',
      carriedKits: ['Backup Camera', '4G/5G Bonding Kit'],
    },
    {
      id: 'FC-C01',
      name: 'Siddharth Rao',
      sector: 'Central',
      phone: '+91 98490-11203',
      activeWorkload: 0,
      maxWorkload: 3,
      status: 'Available',
      carriedKits: ['4G/5G Bonding Kit', 'Backup Camera', 'Power Bank/UPS'],
    },
    {
      id: 'FC-C02',
      name: 'Lakshmi Devi',
      sector: 'Central',
      phone: '+91 98490-11204',
      activeWorkload: 0,
      maxWorkload: 3,
      status: 'Available',
      carriedKits: ['Power Bank/UPS', 'Storage Card', 'Backup Camera'],
    },
    {
      id: 'FC-S01',
      name: 'Manoj Tiwari',
      sector: 'South',
      phone: '+91 98490-11205',
      activeWorkload: 0,
      maxWorkload: 3,
      status: 'Available',
      carriedKits: ['Power Bank/UPS', '4G/5G Bonding Kit'],
    },
    {
      id: 'FC-S02',
      name: 'Keerthi Varma',
      sector: 'South',
      phone: '+91 98490-11206',
      activeWorkload: 0,
      maxWorkload: 3,
      status: 'Available',
      carriedKits: ['Backup Camera', 'Storage Card', 'Power Bank/UPS'],
    },
    {
      id: 'FC-E01',
      name: 'Nikhil Joshi',
      sector: 'East',
      phone: '+91 98490-11207',
      activeWorkload: 0,
      maxWorkload: 3,
      status: 'Available',
      carriedKits: ['4G/5G Bonding Kit', 'Storage Card', 'Backup Camera'],
    },
    {
      id: 'FC-E02',
      name: 'Pooja Deshmukh',
      sector: 'East',
      phone: '+91 98490-11208',
      activeWorkload: 0,
      maxWorkload: 3,
      status: 'Available',
      carriedKits: ['Power Bank/UPS', '4G/5G Bonding Kit'],
    },
  ];
}

function buildSignalBaseline(seedIndex: number, targetDbm: number): number[] {
  const points: number[] = [];
  for (let i = 0; i < 12; i++) {
    const ripple = ((seedIndex * 7 + i * 3) % 7) - 3;
    const value = Math.max(-108, Math.min(-52, targetDbm + ripple));
    points.push(value);
  }
  points[11] = targetDbm;
  return points;
}

export function buildScenarioStations(scenarioId: ScenarioId): Station[] {
  const config = SCENARIO_CONFIGS[scenarioId];
  const localities =
    scenarioId === 'election-48' ? ELECTION_LOCALITIES : EXAM_LOCALITIES;
  const perSector = config.stationCount / SECTORS.length;
  const prefix = scenarioId === 'election-48' ? 'PS' : 'TC';

  const stations: Station[] = [];
  let globalIdx = 0;

  for (const sector of SECTORS) {
    const sectorCode = sector[0];
    const names = localities[sector];

    for (let i = 0; i < perSector; i++) {
      globalIdx += 1;
      const stationNumber = String(i + 1).padStart(2, '0');
      const id = `${prefix}-${sectorCode}${stationNumber}`;
      const isSensitive =
        globalIdx % 4 === 1 || (scenarioId === 'exam-36' && i === 0);

      const baseSignal = -62 - ((globalIdx * 5) % 18);
      const baseBattery = 88 + ((globalIdx * 3) % 12);
      const baseStorage = 22 + ((globalIdx * 4) % 24);

      const firstName =
        OPERATOR_FIRST_NAMES[globalIdx % OPERATOR_FIRST_NAMES.length];
      const lastName =
        OPERATOR_LAST_NAMES[(globalIdx * 3) % OPERATOR_LAST_NAMES.length];
      const phoneSuffix = String(21000 + globalIdx * 137).slice(-5);

      const checklistPreDone = globalIdx % 7 !== 0;

      stations.push({
        id,
        name: names[i] ?? `${sector} Station ${stationNumber}`,
        sector,
        criticality: isSensitive ? 'Sensitive' : 'Standard',
        streamStatus: 'Online',
        signalDbm: baseSignal,
        signalHistory: buildSignalBaseline(globalIdx, baseSignal),
        primaryCarrier: globalIdx % 2 === 0 ? 'Jio 5G' : 'Airtel 4G',
        backupCarrier: globalIdx % 2 === 0 ? 'Airtel 4G' : 'BSNL 4G',
        failoverActive: false,
        batteryPct: baseBattery,
        mainsPower: true,
        storagePct: baseStorage,
        tamperAlert: false,
        offlineMinutes: 0,
        degradedMinutes: 0,
        downtimeMinutes: 0,
        uptimePct: 100,
        operatorName: `${firstName} ${lastName}`,
        operatorPhone: `+91 98480-${phoneSuffix}`,
        cameraSerial: `CAM-${scenarioId === 'election-48' ? 'EL' : 'EX'}-${String(1000 + globalIdx)}`,
        bondingUnitId: `BND-${sectorCode}-${String(200 + globalIdx)}`,
        checklist: {
          cameraUnit: true,
          bondingKit: true,
          powerBackup: checklistPreDone,
          localStorage: true,
          operatorSop: globalIdx % 5 !== 0,
        },
        footageVerified: false,
        demobVerified: false,
      });
    }
  }

  return stations;
}

export function seedInitialAnomalies(
  stations: Station[],
  scenarioId: ScenarioId
): { stations: Station[]; incidents: Incident[]; nextIncidentSeq: number } {
  const cloned = stations.map((s) => ({
    ...s,
    signalHistory: [...s.signalHistory],
    checklist: { ...s.checklist },
  }));

  const trackedMinutes = 60;
  const incidents: Incident[] = [];

  // Station index 0 (Sensitive, North) -> Offline camera tamper (9 min elapsed on 15m SLA)
  const s0 = cloned[0];
  s0.streamStatus = 'Offline';
  s0.tamperAlert = true;
  s0.signalDbm = -104;
  s0.signalHistory[s0.signalHistory.length - 1] = -104;
  s0.offlineMinutes = 3;
  s0.downtimeMinutes = 3;
  s0.uptimePct = Number((((trackedMinutes - 3) / trackedMinutes) * 100).toFixed(2));

  incidents.push({
    id: 'INC-001',
    stationId: s0.id,
    stationName: s0.name,
    sector: s0.sector,
    criticality: s0.criticality,
    faultType: 'CAMERA_TAMPER',
    title: 'Camera feed lost -- mounting tamper alarm',
    severity: 'Critical',
    slaThresholdMinutes: 15,
    minutesElapsed: 11,
    escalationTier: 'L2',
    status: 'Open',
    createdAtShiftMin: 49,
  });

  // Station in Central (Degraded signal congestion, 16 min elapsed -> L2)
  const centralIdx = cloned.findIndex((s) => s.sector === 'Central');
  const sCentral = cloned[centralIdx];
  sCentral.streamStatus = 'Degraded';
  sCentral.signalDbm = -94;
  sCentral.failoverActive = true;
  sCentral.signalHistory = [
    ...sCentral.signalHistory.slice(0, 9),
    -89,
    -92,
    -94,
  ];
  sCentral.degradedMinutes = 8;
  sCentral.downtimeMinutes = 2;
  sCentral.uptimePct = Number((((trackedMinutes - 2) / trackedMinutes) * 100).toFixed(2));

  incidents.push({
    id: 'INC-002',
    stationId: sCentral.id,
    stationName: sCentral.name,
    sector: sCentral.sector,
    criticality: sCentral.criticality,
    faultType: 'SIGNAL_CONGESTION',
    title: '4G/5G bonding throughput drop (-94 dBm, failover active)',
    severity: 'High',
    slaThresholdMinutes: 30,
    minutesElapsed: 16,
    escalationTier: 'L2',
    status: 'Open',
    createdAtShiftMin: 44,
  });

  // Station in South (Mains outage -> battery 18%, Degraded, 6 min elapsed -> L1)
  const southIdx = cloned.findIndex((s) => s.sector === 'South');
  const sSouth = cloned[southIdx];
  sSouth.streamStatus = 'Degraded';
  sSouth.mainsPower = false;
  sSouth.batteryPct = 18;
  sSouth.degradedMinutes = 4;
  sSouth.downtimeMinutes = 1;
  sSouth.uptimePct = Number((((trackedMinutes - 1) / trackedMinutes) * 100).toFixed(2));

  incidents.push({
    id: 'INC-003',
    stationId: sSouth.id,
    stationName: sSouth.name,
    sector: sSouth.sector,
    criticality: sSouth.criticality,
    faultType: 'POWER_OUTAGE',
    title: 'Mains power disconnected -- running on 18% UPS reserve',
    severity: 'High',
    slaThresholdMinutes: 30,
    minutesElapsed: 6,
    escalationTier: 'L1',
    status: 'Open',
    createdAtShiftMin: 54,
  });

  // Station in East (Storage 93%, Degraded, 4 min elapsed -> L1)
  const eastIdx = cloned.findIndex((s) => s.sector === 'East');
  const sEast = cloned[eastIdx];
  sEast.streamStatus = 'Degraded';
  sEast.storagePct = 93;
  sEast.degradedMinutes = 2;
  sEast.downtimeMinutes = 0.5;
  sEast.uptimePct = Number((((trackedMinutes - 0.5) / trackedMinutes) * 100).toFixed(2));

  incidents.push({
    id: 'INC-004',
    stationId: sEast.id,
    stationName: sEast.name,
    sector: sEast.sector,
    criticality: sEast.criticality,
    faultType: 'STORAGE_FULL',
    title: 'Local edge buffer at 93% -- SD rotation stall risk',
    severity: 'Medium',
    slaThresholdMinutes: 30,
    minutesElapsed: 4,
    escalationTier: 'L1',
    status: 'Open',
    createdAtShiftMin: 56,
  });

  // Seed one early resolved incident for realistic MTTR baseline
  const resolvedStation = cloned[2];
  resolvedStation.downtimeMinutes = 2;
  resolvedStation.offlineMinutes = 2;
  resolvedStation.uptimePct = Number((((trackedMinutes - 2) / trackedMinutes) * 100).toFixed(2));

  incidents.push({
    id: 'INC-000',
    stationId: resolvedStation.id,
    stationName: resolvedStation.name,
    sector: resolvedStation.sector,
    criticality: resolvedStation.criticality,
    faultType: 'SIGNAL_CONGESTION',
    title: `Early morning SIM link recalibration (${scenarioId === 'election-48' ? 'Polling' : 'Exam'} pre-check)`,
    severity: 'Medium',
    slaThresholdMinutes: 30,
    minutesElapsed: 9,
    escalationTier: 'L1',
    status: 'Resolved',
    createdAtShiftMin: 15,
    resolvedAtShiftMin: 24,
    assignedCoordinatorId: 'FC-N01',
    assignedCoordinatorName: 'Arvind Kumar',
    dispatchedKit: '4G/5G Bonding Kit',
    rootCause: 'Dual-SIM Failover / Bonding Swap',
  });

  return {
    stations: cloned,
    incidents,
    nextIncidentSeq: 5,
  };
}
