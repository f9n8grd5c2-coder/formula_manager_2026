let gameState = null;
window.gameState = null;
let simTimer = null;
let animFrameId = null;
let lastAnimTimestamp = 0;
let uiModal = null;

function openModal(type, payload = {}) {
  uiModal = { type, ...payload };
  renderApp();
}

function closeModal() {
  if (typeof window !== 'undefined' && window.__highlightsAutoTimer) {
    clearInterval(window.__highlightsAutoTimer);
    window.__highlightsAutoTimer = null;
  }
  uiModal = null;
  renderApp();
}

function openDriverModal(driverId) {
  if (!gameState || !driverId) return;
  openModal('driver_detail', { driverId });
}

function formatLapTime(sec) {
  if (!sec || typeof sec !== 'number' || !isFinite(sec) || sec >= 890 || sec <= 0) return '--:--.---';
  const totalMs = Math.round(sec * 1000);
  const mins = Math.floor(totalMs / 60000);
  const remMs = totalMs % 60000;
  const wholeSecs = Math.floor(remMs / 1000);
  const millis = remMs % 1000;
  return `${mins}:${String(wholeSecs).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

const WEEKDAYS_IT = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
const MONTHS_IT = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];

function parseIsoDateUTC(isoStr) {
  const [y, m, d] = (isoStr || '2026-02-23').split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function toIsoDateUTC(dateObj) {
  const y = dateObj.getUTCFullYear();
  const m = String(dateObj.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysToIsoDate(isoStr, days) {
  const dt = parseIsoDateUTC(isoStr);
  dt.setUTCDate(dt.getUTCDate() + days);
  return toIsoDateUTC(dt);
}

function formatCareerDateIT(isoStr) {
  const dt = parseIsoDateUTC(isoStr);
  const wd = WEEKDAYS_IT[dt.getUTCDay()];
  const day = dt.getUTCDate();
  const mon = MONTHS_IT[dt.getUTCMonth()];
  const yr = dt.getUTCFullYear();
  return `${wd} ${day} ${mon} ${yr}`;
}

function getRoundWeekendDates(roundNum, seasonYear) {
  const tr = CALENDAR_2026[roundNum - 1] || CALENDAR_2026[0];
  const target = new Date(Date.UTC(seasonYear, tr.startMonth - 1, tr.startDay));
  // Le gare del sabato (es. Baku, Las Vegas) si corrono Giovedì-Venerdì-Sabato
  const anchorWeekday = tr.isSaturdayRace ? 4 : 5;
  let diffToStart = anchorWeekday - target.getUTCDay();
  if (diffToStart < -3) diffToStart += 7;
  if (diffToStart > 3) diffToStart -= 7;
  target.setUTCDate(target.getUTCDate() + diffToStart);

  const fri = toIsoDateUTC(target);
  const sat = addDaysToIsoDate(fri, 1);
  const sun = addDaysToIsoDate(fri, 2);
  return { fri, sat, sun, isSaturdayRace: !!tr.isSaturdayRace };
}

function isCurrentDateInRaceWeekend() {
  if (!gameState || gameState.offSeasonMarket?.active) return false;
  const cur = gameState.currentDate || '2026-02-23';
  const { fri, sun } = getRoundWeekendDates(gameState.round, gameState.season);
  return cur >= fri && cur <= sun;
}

function getTransferWindowStatus() {
  if (!gameState) {
    return { open: true, kind: 'preseason', label: 'Finestra Pre-Stagione', detail: 'Mercato libero fino al venerdì del GP #1.' };
  }
  if (gameState.offSeasonMarket?.active) {
    const endDt = gameState.offSeasonMarket.endDate;
    const curDt = gameState.currentDate || gameState.offSeasonMarket.startDate;
    const daysLeft = Math.max(0, Math.round((parseIsoDateUTC(endDt) - parseIsoDateUTC(curDt)) / 86400000));
    return {
      open: true,
      kind: 'winter',
      label: 'Finestra Invernale Aperta',
      daysLeft,
      endDate: endDt,
      detail: `Mercato aperto fino al ${formatCareerDateIT(endDt)} (${daysLeft} gg rimasti).`
    };
  }
  const gp1Fri = getRoundWeekendDates(1, gameState.season).fri;
  const cur = gameState.currentDate || '2026-02-23';
  if ((gameState.round || 1) === 1 && cur < gp1Fri) {
    const daysLeft = Math.max(1, Math.round((parseIsoDateUTC(gp1Fri) - parseIsoDateUTC(cur)) / 86400000));
    return {
      open: true,
      kind: 'preseason',
      label: 'Finestra Pre-Stagione Aperta',
      daysLeft,
      endDate: gp1Fri,
      detail: `Trasferimenti liberi fino all'inizio del GP #1 (${formatCareerDateIT(gp1Fri)}).`
    };
  }
  return {
    open: false,
    kind: 'closed',
    label: 'Finestra Chiusa · Pre-Accordi',
    daysLeft: 0,
    detail: 'Stagione in corso: puoi firmare Pre-Accordi ufficiali validi dalla Finestra Invernale (post Abu Dhabi).'
  };
}

function isTransferWindowOpen() {
  return getTransferWindowStatus().open;
}

function computeTrackBaseLapSec(track) {
  if (!track) return 85.0;
  if (!track.lengthKm || !track.downforceReq) return Number(track.baseLap || 85.0);
  const dfReq = Math.max(1, Math.min(10, Number(track.downforceReq)));
  const corners = Number(track.corners || 15);
  const drsZones = Number(track.drsZones || 2);
  const topSpd = Number(track.topSpeed ?? Math.max(4, 11 - dfReq));
  const cornerDensity = corners / Math.max(2.5, track.lengthKm);
  // Velocità media F1 coerente con downforceReq, carico curve e zone DRS
  const avgSpeedKmh = Math.max(
    158,
    Math.min(254, 229.0 - (dfReq - 5.5) * 2.5 - (cornerDensity - 3.0) * 11.8 + (topSpd - 7.0) * 3.2 + (drsZones - 2) * 2.2)
  );
  const computed = (track.lengthKm / avgSpeedKmh) * 3600;
  return Number(Math.max(58.0, computed).toFixed(1));
}

function computeSectorSplits(lapSec, sectorsPct, carSpecs = null, track = null) {
  const total = Math.max(50.0, Number(lapSec || 85.0));
  const pct = Array.isArray(sectorsPct) && sectorsPct.length === 3
    ? sectorsPct
    : [0.33, 0.34, 0.33];
  const pctSum = (pct[0] + pct[1] + pct[2]) || 1.0;
  let w0 = pct[0] / pctSum;
  let w1 = pct[1] / pctSum;
  let w2 = pct[2] / pctSum;

  // Piccola variazione realistica tra rettilinei (PU) e tratti guidati (Aero/Telaio)
  if (carSpecs && track) {
    const puBias = ((carSpecs.pu || 82) - (carSpecs.aero || 82)) * 0.00035;
    w0 = Math.max(0.15, w0 - puBias * 0.6);
    w1 = Math.max(0.15, w1 + puBias);
    w2 = Math.max(0.15, w2 - puBias * 0.4);
  }
  const j0 = 1 + (Math.random() * 0.008 - 0.004);
  const j1 = 1 + (Math.random() * 0.008 - 0.004);
  const j2 = 1 + (Math.random() * 0.008 - 0.004);
  const raw0 = w0 * j0;
  const raw1 = w1 * j1;
  const raw2 = w2 * j2;
  const norm = raw0 + raw1 + raw2;

  const s1 = Number(((total * raw0) / norm).toFixed(3));
  const s2 = Number(((total * raw1) / norm).toFixed(3));
  const s3 = Number(Math.max(5.0, total - s1 - s2).toFixed(3));
  return [s1, s2, s3];
}

function getOvertakingDifficultyLabel(val) {
  const v = Number(val ?? 0.5);
  if (v >= 0.80) return 'Estrema';
  if (v >= 0.58) return 'Alta';
  if (v >= 0.35) return 'Media';
  return 'Facile';
}

function getEstimatedStints(track, rules) {
  const trackDegMult = track.tyreWearFactor
    ? Number(track.tyreWearFactor)
    : (track.tyreDeg === 3 ? 1.24 : track.tyreDeg === 2 ? 1.0 : 0.84);
  const ruleMult = (rules && rules.extraDegMultiplier) ? rules.extraDegMultiplier : 1.0;

  const calcRange = (compoundKey) => {
    const comp = TYRE_COMPOUNDS[compoundKey];
    const rate = comp.degRate * trackDegMult * ruleMult;
    const avgLaps = Math.max(5, Math.round(75 / rate));
    const minLaps = Math.max(4, Math.min(Math.max(6, track.laps - 4), avgLaps - 2));
    const maxLaps = Math.max(minLaps + 2, Math.min(Math.max(8, track.laps - 3), avgLaps + 2));
    return `${minLaps}-${maxLaps}`;
  };

  return { S: calcRange('S'), M: calcRange('M'), H: calcRange('H') };
}

function getMoodMeta(moodValue) {
  const val = Math.max(0, Math.min(100, Number(moodValue ?? 65)));
  if (val >= 85) {
    return {
      label: 'Inarrestabile',
      emoji: '🔥',
      color: 'text-emerald-400',
      barColor: 'bg-emerald-400',
      bg: 'bg-emerald-950/50 border-emerald-500/40',
      perfBonus: 1.5,
      errorRiskAdd: 0.0,
      paceDelta: -0.68,
      degMult: 0.92
    };
  }
  if (val >= 70) {
    return {
      label: 'In fiducia',
      emoji: '😄',
      color: 'text-sky-300',
      barColor: 'bg-sky-400',
      bg: 'bg-sky-950/40 border-sky-500/35',
      perfBonus: 0.7,
      errorRiskAdd: 0.0,
      paceDelta: -0.32,
      degMult: 0.96
    };
  }
  if (val >= 45) {
    return {
      label: 'Stabile',
      emoji: '😐',
      color: 'text-slate-300',
      barColor: 'bg-slate-400',
      bg: 'bg-slate-800/70 border-slate-600/40',
      perfBonus: 0.0,
      errorRiskAdd: 0.0,
      paceDelta: 0.0,
      degMult: 1.0
    };
  }
  if (val >= 30) {
    return {
      label: 'Sotto pressione',
      emoji: '😟',
      color: 'text-amber-300',
      barColor: 'bg-amber-400',
      bg: 'bg-amber-950/50 border-amber-500/40',
      perfBonus: -0.8,
      errorRiskAdd: 0.15,
      paceDelta: 0.36,
      degMult: 1.06
    };
  }
  return {
    label: 'In crisi',
    emoji: '😡',
    color: 'text-red-400',
    barColor: 'bg-red-500',
    bg: 'bg-red-950/60 border-red-500/45',
    perfBonus: -1.8,
    errorRiskAdd: 0.30,
    paceDelta: 0.82,
    degMult: 1.12
  };
}

function getDriverMorale(driver) {
  if (!driver) return 65;
  const val = driver.morale ?? driver.mood ?? 65;
  return Math.max(0, Math.min(100, Number(val)));
}

function setDriverMorale(driver, val) {
  if (!driver) return 65;
  const clamped = Math.max(0, Math.min(100, Math.round(Number(val ?? 65))));
  driver.morale = clamped;
  driver.mood = clamped;
  return clamped;
}

function getRivalryKey(idA, idB) {
  return [idA, idB].sort().join('__');
}

function getRivalryValue(idA, idB) {
  if (!gameState || !gameState.rivalries || !idA || !idB || idA === idB) return 0;
  return gameState.rivalries[getRivalryKey(idA, idB)] || 0;
}

function bumpRivalry(idA, idB, delta, note = '') {
  if (!gameState || !idA || !idB || idA === idB) return;
  gameState.rivalries = gameState.rivalries || {};
  const key = getRivalryKey(idA, idB);
  const prev = gameState.rivalries[key] || 0;
  const next = Math.max(0, Math.min(100, Math.round(prev + delta)));
  gameState.rivalries[key] = next;

  const dA = gameState.drivers.find(d => d.id === idA);
  const dB = gameState.drivers.find(d => d.id === idB);
  if (dA && dB && next - prev >= 6 && note) {
    pushMediaQuote('Rivalita', `${dA.code} vs ${dB.code} (${next}/100): ${note}`);
  }
}

function pushMediaQuote(sourceTag, text) {
  if (!gameState) return;
  gameState.mediaFeed = gameState.mediaFeed || [];
  gameState.mediaFeed.unshift({
    id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    round: gameState.round,
    season: gameState.season,
    source: sourceTag,
    text
  });
  if (gameState.mediaFeed.length > 60) gameState.mediaFeed.length = 60;
  gameState.newsFeed.unshift(`[${sourceTag}] ${text}`);
}

function adjustDriverMood(driverId, delta, reasonText = '') {
  if (!gameState) return;
  const driver = gameState.drivers.find(d => d.id === driverId);
  if (!driver) return;
  const prev = getDriverMorale(driver);
  let effectiveDelta = Number(delta || 0);
  if (effectiveDelta < 0 && driver.psychShield) {
    effectiveDelta = Math.round(effectiveDelta * 0.35);
  }
  const next = setDriverMorale(driver, prev + effectiveDelta);
  const diff = next - prev;
  if (driver.teamId === gameState.userTeamId && Math.abs(diff) >= 2 && reasonText) {
    const sign = diff > 0 ? `+${diff}` : `${diff}`;
    gameState.newsFeed.unshift(`MORALE ${driver.code} (${sign} -> ${next}%): ${reasonText}`);
  }
}

function createDefaultTrainingXp() {
  return { pace: 0, cons: 0, tyreMgmt: 0 };
}

function createDefaultCarComponentPools() {
  return {
    1: { puUsed: 1, chassisUsed: 1, gridPenalty: 0 },
    2: { puUsed: 1, chassisUsed: 1, gridPenalty: 0 }
  };
}

function createDefaultPitCrew(team = null) {
  const prestige = team?.prestige ?? 78;
  const rel = team?.rel ?? 82;
  const skill = Math.max(73, Math.min(89, Math.round(72 + (prestige - 65) * 0.45)));
  const consistency = Math.max(72, Math.min(89, skill - 1 + (rel >= 86 ? 2 : 0)));
  return {
    skill,
    consistency,
    fatigue: 10,
    trainingXp: 0,
    bestStopSec: null,
    lastStopSec: null,
    errorCount: 0
  };
}

function getTeamCarDriversMap(teamId) {
  if (!gameState || !teamId) return { 1: null, 2: null };
  const teamDrivers = (gameState.drivers || []).filter(d => d.teamId === teamId);
  return {
    1: teamDrivers[0] || null,
    2: teamDrivers[1] || null
  };
}

function getDriverAssignedCarNumber(driverId) {
  if (!gameState || !driverId) return 1;
  const drv = (gameState.drivers || []).find(d => d.id === driverId);
  if (!drv || !drv.teamId) return 1;
  const teamDrivers = (gameState.drivers || []).filter(d => d.teamId === drv.teamId);
  return teamDrivers[1]?.id === driverId ? 2 : 1;
}

function getCarSpecificTeamStats(teamId, carNum = 1) {
  const team = getTeam(teamId);
  if (!team) return { aero: 80, pu: 80, chassis: 80, rel: 80 };
  const parts = (gameState.garageParts?.[teamId] || []).filter(p => p.assignedCar === carNum);
  if (!parts.length) {
    return { aero: team.aero, pu: team.pu, chassis: team.chassis, rel: team.rel };
  }
  const slotVal = (slot, fallback) => {
    const matched = parts.filter(p => p.slot === slot);
    if (!matched.length) return fallback;
    const avgPerf = matched.reduce((acc, p) => acc + p.perf, 0) / matched.length;
    return Number(Math.max(65, Math.min(99, avgPerf / 40)).toFixed(1));
  };
  const avgRel = parts.reduce((acc, p) => acc + (p.rel ?? team.rel), 0) / parts.length;
  return {
    aero: slotVal('steer', team.aero),
    pu: slotVal('pu', team.pu),
    chassis: slotVal('chassis', team.chassis),
    rel: Number(Math.max(65, Math.min(99, avgRel)).toFixed(1))
  };
}

function createInitialGaragePartsForTeam(team) {
  const puPerf = Math.round((team.pu || 82) * 40);
  const chPerf = Math.round((team.chassis || 82) * 40);
  const stPerf = Math.round((team.aero || 82) * 40);
  const baseRel = Math.min(96, Math.max(70, team.rel || 82));
  return [
    { id: `${team.id}_pu_1`, slot: 'pu', name: `${team.short} Power Unit v1`, perf: puPerf + 6, rel: baseRel, wear: 0, assignedCar: 1 },
    { id: `${team.id}_pu_2`, slot: 'pu', name: `${team.short} Power Unit v1-B`, perf: puPerf - 6, rel: Math.min(98, baseRel + 2), wear: 0, assignedCar: 2 },
    { id: `${team.id}_ch_1`, slot: 'chassis', name: `${team.short} Cambio & Telaio v1`, perf: chPerf + 4, rel: baseRel + 1, wear: 0, assignedCar: 1 },
    { id: `${team.id}_ch_2`, slot: 'chassis', name: `${team.short} Cambio & Telaio v1-B`, perf: chPerf - 4, rel: Math.min(98, baseRel + 2), wear: 0, assignedCar: 2 },
    { id: `${team.id}_st_1`, slot: 'steer', name: `${team.short} Sterzo & Aero Front v1`, perf: stPerf + 6, rel: Math.max(68, baseRel - 1), wear: 0, assignedCar: 1 },
    { id: `${team.id}_st_2`, slot: 'steer', name: `${team.short} Sterzo & Aero Front v1-B`, perf: stPerf - 6, rel: baseRel, wear: 0, assignedCar: 2 }
  ];
}

function getDriverCarWearState(driverId) {
  if (!gameState || !driverId) return { carNum: 1, puWear: 0, chassisWear: 0, maxWear: 0, pendingGridPenalty: 0 };
  const drv = (gameState.drivers || []).find(d => d.id === driverId);
  if (!drv || !drv.teamId) return { carNum: 1, puWear: 0, chassisWear: 0, maxWear: 0, pendingGridPenalty: 0 };
  const tm = getTeam(drv.teamId);
  const carNum = getDriverAssignedCarNumber(driverId);
  const parts = (gameState.garageParts?.[drv.teamId] || []).filter(p => p.assignedCar === carNum);
  const puPart = parts.find(p => p.slot === 'pu');
  const chPart = parts.find(p => p.slot === 'chassis');
  const puWear = Math.round(puPart?.wear || 0);
  const chassisWear = Math.round(chPart?.wear || 0);
  const pendingGridPenalty = Number(tm?.carComponentPools?.[carNum]?.gridPenalty || 0);
  return {
    carNum,
    puWear,
    chassisWear,
    maxWear: Math.max(puWear, chassisWear),
    pendingGridPenalty
  };
}

function syncTeamStatsFromGarage(teamId) {
  const team = getTeam(teamId);
  const parts = gameState.garageParts?.[teamId] || [];
  if (!team || !parts.length) return;
  const avgOfSlot = (slot, field, fallback) => {
    const list = parts.filter(p => p.slot === slot);
    if (!list.length) return fallback;
    return list.reduce((acc, p) => acc + p[field], 0) / list.length;
  };
  const puPerf = avgOfSlot('pu', 'perf', team.pu * 40);
  const chPerf = avgOfSlot('chassis', 'perf', team.chassis * 40);
  const stPerf = avgOfSlot('steer', 'perf', team.aero * 40);
  const avgRel = parts.reduce((acc, p) => acc + p.rel, 0) / parts.length;

  team.pu = Number(Math.max(65, Math.min(99, puPerf / 40)).toFixed(1));
  team.chassis = Number(Math.max(65, Math.min(99, chPerf / 40)).toFixed(1));
  team.aero = Number(Math.max(65, Math.min(99, stPerf / 40)).toFixed(1));
  team.rel = Number(Math.max(65, Math.min(99, avgRel)).toFixed(1));
}

function generatePaddockPressForRound(roundNum) {
  if (!gameState) return;
  const track = CALENDAR_2026[roundNum - 1] || CALENDAR_2026[0];
  const userTeam = getUserTeam();
  const uDrivers = getUserDrivers();
  const sortedTeams = [...gameState.teams].sort((a, b) => b.points - a.points);
  const rivalTeam = sortedTeams.find(t => t.id !== userTeam.id) || sortedTeams[0];
  const rivalDriver = gameState.drivers.find(d => d.teamId === rivalTeam.id);

  const pressureLvl = Math.min(100, Math.max(25, Math.round(userTeam.fanPassion * 0.65 + (11 - userTeam.objective) * 3.5)));
  gameState.paddockPressure = pressureLvl;

  const sprintNote = track.hasSprint ? ' (Weekend Sprint: Venerdi FP1 + Qualifica Sprint, Sabato Gara Sprint + Qualifiche GP)' : '';
  pushMediaQuote('Stampa Pre-GP', `Vigilia GP ${track.name} (${track.dateLabel})${sprintNote}: pressione paddock al ${pressureLvl}%, obiettivo Top ${userTeam.objective}.`);

  if (rivalTeam && rivalDriver) {
    pushMediaQuote('Team Principal', `${rivalTeam.tpName} (${rivalTeam.name}): "A ${track.name} metteremo pressione a ${userTeam.name} in pista."`);
    bumpRivalry(uDrivers[0]?.id, rivalDriver.id, 4, `Dichiarazioni pre-GP a ${track.name}`);
  }
}

function generatePostSessionPress(sessionType, payload = {}) {
  if (!gameState) return;
  const track = CALENDAR_2026[gameState.round - 1] || CALENDAR_2026[0];
  const userTeam = getUserTeam();
  const uDrivers = getUserDrivers();

  if (sessionType === 'quali' && payload.gridOrder) {
    const bestUserIdx = payload.gridOrder.findIndex(e => e.teamId === userTeam.id);
    const bestPos = bestUserIdx >= 0 ? bestUserIdx + 1 : 15;
    if (bestPos <= 3) {
      gameState.paddockPressure = Math.max(20, (gameState.paddockPressure || 65) - 8);
      pushMediaQuote('Stampa Qualifiche', `Grande sabato per ${userTeam.name} a ${track.name}: miglior auto in P${bestPos}!`);
    } else if (bestPos > userTeam.objective * 2 + 4) {
      gameState.paddockPressure = Math.min(100, (gameState.paddockPressure || 65) + 10);
      pushMediaQuote('Stampa Qualifiche', `Qualifiche in salita per ${userTeam.name} (P${bestPos}): la stampa chiede risposte.`);
    }
  }

  if (sessionType === 'race' && payload.classification) {
    const uRows = payload.classification.filter(r => r.isUser);
    const bestRow = uRows[0];
    const bestPos = typeof bestRow?.pos === 'number' ? bestRow.pos : 22;

    if (bestPos === 1) {
      gameState.paddockPressure = Math.max(15, (gameState.paddockPressure || 65) - 15);
      pushMediaQuote('Stampa Post-GP', `VITTORIA ${userTeam.name}! ${bestRow.name} trionfa a ${track.name}.`);
    } else if (bestPos <= 3) {
      gameState.paddockPressure = Math.max(20, (gameState.paddockPressure || 65) - 10);
      pushMediaQuote('Stampa Post-GP', `Podio per ${userTeam.name} con ${bestRow.name} (P${bestPos}) a ${track.name}.`);
    } else if (bestPos <= 10) {
      pushMediaQuote('Stampa Post-GP', `A punti con ${bestRow.name} (P${bestPos}) a ${track.name}: bottino utile per la classifica.`);
    } else {
      gameState.paddockPressure = Math.min(100, (gameState.paddockPressure || 65) + 12);
      pushMediaQuote('Stampa Post-GP', `Domenica difficile per ${userTeam.name} fuori dai punti a ${track.name}: sale la pressione.`);
    }
  }
}

function getActiveSaveSlot() {
  try {
    const slot = localStorage.getItem(ACTIVE_SLOT_KEY);
    return SAVE_SLOTS.includes(slot) ? slot : 'slot_1';
  } catch (e) {
    return 'slot_1';
  }
}

function setActiveSaveSlot(slotId) {
  if (!SAVE_SLOTS.includes(slotId)) return;
  try {
    localStorage.setItem(ACTIVE_SLOT_KEY, slotId);
  } catch (e) {}
}

function getSaveSlotKey(slotId = getActiveSaveSlot()) {
  return `${STORAGE_KEY}_${slotId}`;
}

function saveGame() {
  if (!gameState) return;
  try {
    const slotKey = getSaveSlotKey();
    localStorage.setItem(slotKey, JSON.stringify(gameState));
    if (getActiveSaveSlot() === 'slot_1') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(gameState));
    }
  } catch (e) {
    console.warn('Errore salvataggio locale:', e);
  }
}

function loadGame(slotId = null) {
  try {
    const active = slotId || getActiveSaveSlot();
    let raw = localStorage.getItem(getSaveSlotKey(active));
    if (!raw && active === 'slot_1') {
      raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        localStorage.setItem(getSaveSlotKey('slot_1'), raw);
      }
    }
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

function listSaveSlotsMeta() {
  return SAVE_SLOTS.map((slotId, idx) => {
    const data = loadGame(slotId);
    if (!data || !data.teams) {
      return { slotId, label: `Slot ${idx + 1}`, empty: true };
    }
    const tm = data.teams.find(t => t.id === data.userTeamId) || data.teams[0];
    return {
      slotId,
      label: `Slot ${idx + 1}`,
      empty: false,
      teamName: tm?.name || 'Scuderia',
      teamColor: tm?.color || '#e10600',
      season: data.season || 2026,
      round: data.round || 1,
      dateLabel: formatCareerDateIT(data.currentDate || '2026-02-23'),
      budget: Number(tm?.budget || 0).toFixed(1)
    };
  });
}

function switchSaveSlot(slotId) {
  if (!SAVE_SLOTS.includes(slotId)) return;
  if (gameState) saveGame();
  stopAllLoops();
  setActiveSaveSlot(slotId);
  uiModal = null;
  const loaded = loadGame(slotId);
  if (loaded && loaded.teams && loaded.drivers) {
    gameState = loaded;
    window.gameState = gameState;
    ensureMarketAndAiDefaults();
    if (gameState.weekend && ['quali', 'sprint_quali', 'race', 'sprint_race'].includes(gameState.weekend.phase)) {
      startSessionAnimationLoop();
    }
    showToast(`Caricato ${slotId.replace('_', ' ').toUpperCase()}`, 'success');
  } else {
    gameState = null;
    window.gameState = null;
    showToast(`${slotId.replace('_', ' ').toUpperCase()} vuoto: scegli una scuderia!`, 'info');
  }
  renderApp();
}

function deleteSaveSlot(slotId) {
  if (!SAVE_SLOTS.includes(slotId)) return;
  try {
    localStorage.removeItem(getSaveSlotKey(slotId));
    if (slotId === 'slot_1') localStorage.removeItem(STORAGE_KEY);
  } catch (e) {}
  if (getActiveSaveSlot() === slotId) {
    stopAllLoops();
    gameState = null;
    window.gameState = null;
  }
  showToast(`Salvataggio ${slotId.replace('_', ' ').toUpperCase()} eliminato.`, 'info');
  renderApp();
}

function resetCareer() {
  stopAllLoops();
  const active = getActiveSaveSlot();
  try {
    localStorage.removeItem(getSaveSlotKey(active));
    if (active === 'slot_1') localStorage.removeItem(STORAGE_KEY);
  } catch (e) {}
  gameState = null;
  window.gameState = null;
  uiModal = null;
  renderApp();
}

function stopAllLoops() {
  if (simTimer) {
    clearInterval(simTimer);
    simTimer = null;
  }
  if (animFrameId) {
    cancelAnimationFrame(animFrameId);
    animFrameId = null;
  }
}

function getTeam(teamId) {
  return gameState.teams.find(t => t.id === teamId) || gameState.teams[0];
}

function getUserTeam() {
  return getTeam(gameState.userTeamId);
}

function getUserDrivers() {
  if (!gameState || !gameState.drivers) return [];
  return gameState.drivers.filter(d => d.teamId === gameState.userTeamId);
}

function getActiveSponsor() {
  return SPONSOR_OPTIONS.find(s => s.id === gameState.sponsorId) || SPONSOR_OPTIONS[0];
}

function getBudgetCapLimit() {
  return Number((gameState?.budgetCap || BUDGET_CAP_2026).toFixed(1));
}

function getCapSpent() {
  return Number((gameState?.capSpent || 0).toFixed(1));
}

function getRemainingBudgetCap() {
  return Number((getBudgetCapLimit() - getCapSpent()).toFixed(1));
}

function getDriversWageBill(teamId) {
  return Number((gameState?.drivers || [])
    .filter(d => d.teamId === teamId)
    .reduce((sum, d) => sum + Number(d.salary || 0), 0)
    .toFixed(1));
}

function chargeTeamExpense(amount, countsTowardCap = true, label = '') {
  const team = getUserTeam();
  if (!team) return false;
  const cost = Number(amount.toFixed(1));

  if (team.budget < cost) {
    showToast(`Cassa insufficiente (€${team.budget.toFixed(1)}M disponibili, servono €${cost.toFixed(1)}M).`, 'danger');
    return false;
  }

  if (countsTowardCap) {
    const remCap = getRemainingBudgetCap();
    if (remCap < cost) {
      showToast(`Budget Cap FIA esaurito! Restano €${Math.max(0, remCap).toFixed(1)}M su €${getBudgetCapLimit().toFixed(1)}M.`, 'danger');
      return false;
    }
    gameState.capSpent = Number((getCapSpent() + cost).toFixed(1));
  }

  team.budget = Number((team.budget - cost).toFixed(1));
  if (label) {
    const tag = countsTowardCap ? 'Dentro Cap' : 'Fuori Cap';
    gameState.newsFeed.unshift(`FINANZE (-€${cost.toFixed(1)}M • ${tag}): ${label}`);
  }
  return true;
}

function refundTeamExpense(amount, refundedCap = true, label = '') {
  const team = getUserTeam();
  if (!team) return;
  const ref = Number(amount.toFixed(1));
  team.budget = Number((team.budget + ref).toFixed(1));
  if (refundedCap) {
    gameState.capSpent = Math.max(0, Number((getCapSpent() - ref).toFixed(1)));
  }
  if (label) {
    gameState.newsFeed.unshift(`RIMBORSO (+€${ref.toFixed(1)}M): ${label}`);
  }
}

function showToast(msg, type = 'info') {
  const existing = document.getElementById('fm-toast');
  if (existing) existing.remove();
  const colors = {
    info: 'bg-slate-800 border-sky-500/60 text-sky-100',
    success: 'bg-emerald-950 border-emerald-500/70 text-emerald-100',
    danger: 'bg-red-950 border-red-500/70 text-red-100'
  };
  const div = document.createElement('div');
  div.id = 'fm-toast';
  div.className = `fixed top-3 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-xl border text-xs font-bold shadow-xl max-w-[92vw] text-center ${colors[type] || colors.info}`;
  div.textContent = msg;
  document.body.appendChild(div);
  setTimeout(() => div.remove(), 3200);
}

function seedInitialRivalries(drivers) {
  const map = {};
  const pairs = [
    ['lec', 'ham', 28],
    ['ver', 'nor', 45],
    ['nor', 'pia', 36],
    ['rus', 'ant', 22],
    ['alo', 'str', 20],
    ['ver', 'had', 22],
    ['sai', 'alb', 18],
    ['law', 'lindblad', 24],
    ['oco', 'bea', 25]
  ];
  pairs.forEach(([a, b, val]) => {
    if (drivers.some(d => d.id === a) && drivers.some(d => d.id === b)) {
      map[getRivalryKey(a, b)] = val;
    }
  });
  return map;
}

function pushMarketHistory(type, text) {
  if (!gameState) return;
  gameState.marketHistory = gameState.marketHistory || [];
  gameState.marketHistory.unshift({
    id: `mkt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    season: gameState.season,
    round: gameState.round,
    type,
    text
  });
  if (gameState.marketHistory.length > 50) gameState.marketHistory.length = 50;
  if (gameState.activeTab !== 'market') {
    gameState.unreadMarketCount = (gameState.unreadMarketCount || 0) + 1;
  }
}

function ensureMarketAndAiDefaults() {
  if (!gameState) return;
  if (typeof gameState.capSpent !== 'number') gameState.capSpent = 0.0;
  if (!gameState.budgetCap) gameState.budgetCap = BUDGET_CAP_2026;
  if (!Array.isArray(gameState.aiPendingUpgrades)) gameState.aiPendingUpgrades = [];
  if (!Array.isArray(gameState.marketHistory)) gameState.marketHistory = [];
  if (!Array.isArray(gameState.preAgreements)) gameState.preAgreements = [];
  if (typeof gameState.offSeasonMarket === 'undefined') gameState.offSeasonMarket = null;
  if (!Array.isArray(gameState.hallOfFame)) gameState.hallOfFame = [];
  if (typeof gameState.marketReplaceSeat !== 'number') gameState.marketReplaceSeat = 1;
  if (!gameState.marketTabSection) gameState.marketTabSection = 'grid';
  if (typeof gameState.lastAiSillySeasonRound !== 'number') gameState.lastAiSillySeasonRound = 0;
  if (typeof gameState.unreadUpgradesCount !== 'number') gameState.unreadUpgradesCount = 0;
  if (typeof gameState.unreadMarketCount !== 'number') gameState.unreadMarketCount = 0;
  if (typeof gameState.filmingDaysUsed !== 'number') gameState.filmingDaysUsed = 0;
  if (!gameState.windTunnelAtr || typeof gameState.windTunnelAtr.used !== 'number') {
    const period = (gameState.round || 1) <= Math.ceil(CALENDAR_2026.length / 2) ? 1 : 2;
    gameState.windTunnelAtr = { period, used: 0, limit: 3 };
  }
  if (typeof gameState.simPrepRound === 'undefined') gameState.simPrepRound = null;
  if (typeof gameState.lastMediaDayRound === 'undefined') gameState.lastMediaDayRound = null;
  if (typeof gameState.nextSeasonResearchInvested !== 'number') gameState.nextSeasonResearchInvested = 0.0;
  if (typeof gameState.recentUpgradeCompletedDay !== 'number') gameState.recentUpgradeCompletedDay = 0;
  if (typeof gameState.recentUpgradeCompletedRound !== 'number') gameState.recentUpgradeCompletedRound = 0;

  (gameState.teams || []).forEach(t => {
    if (typeof t.capSpent !== 'number') t.capSpent = 0.0;
    if (typeof t.majorUpgradesUsed !== 'number') t.majorUpgradesUsed = 0;
    if (typeof t.aiTotalUpgradesSeason !== 'number') t.aiTotalUpgradesSeason = 0;
    if (!t.hierarchy) t.hierarchy = 'equal';
    if (!t.carComponentPools || !t.carComponentPools[1] || !t.carComponentPools[2]) {
      t.carComponentPools = createDefaultCarComponentPools();
    }
    if (!t.pitCrew || typeof t.pitCrew.skill !== 'number') {
      t.pitCrew = createDefaultPitCrew(t);
    }
    const parts = gameState.garageParts?.[t.id] || [];
    parts.forEach(p => {
      if (typeof p.wear !== 'number') p.wear = 0;
    });
  });

  const initDriverDefaults = (d) => {
    if (!d.trainingXp) d.trainingXp = createDefaultTrainingXp();
    if (typeof d.staminaShield !== 'number') d.staminaShield = 0;
    if (typeof d.fastestLaps !== 'number') d.fastestLaps = 0;
    const baseMorale = d.morale ?? d.mood ?? 65;
    setDriverMorale(d, baseMorale);
    if (!Array.isArray(d.formStreak)) d.formStreak = [];
    if (typeof d.lowMoraleStreak !== 'number') d.lowMoraleStreak = 0;
    if (typeof d.ovrFloat !== 'number') d.ovrFloat = Number(d.ovr || 80);
    if (typeof d.weeklyFocus === 'undefined') d.weeklyFocus = null;
    if (typeof d.weeklyFocusDay !== 'number') d.weeklyFocusDay = 0;
    if (typeof d.psychShield !== 'boolean') d.psychShield = false;
  };

  // Deduplica eventuali piloti con lo stesso ID in drivers/freeAgents
  const seenIds = new Set();
  gameState.drivers = (gameState.drivers || []).filter(d => {
    if (!d || !d.teamId || seenIds.has(d.id)) return false;
    seenIds.add(d.id);
    initDriverDefaults(d);
    return true;
  });
  gameState.freeAgents = (gameState.freeAgents || []).filter(fa => {
    if (!fa || seenIds.has(fa.id)) return false;
    seenIds.add(fa.id);
    fa.teamId = null;
    initDriverDefaults(fa);
    return true;
  });
}

function createInitialState(selectedTeamId, selectedSponsorId = 'apex_tech') {
  const teams = JSON.parse(JSON.stringify(INITIAL_TEAMS)).map(t => ({
    ...t,
    capSpent: 0.0,
    majorUpgradesUsed: 0,
    aiTotalUpgradesSeason: 0,
    points: 0,
    wins: 0,
    podiums: 0,
    carComponentPools: createDefaultCarComponentPools(),
    pitCrew: createDefaultPitCrew(t)
  }));

  const sponsor = SPONSOR_OPTIONS.find(s => s.id === selectedSponsorId) || SPONSOR_OPTIONS[0];
  const userTm = teams.find(t => t.id === selectedTeamId) || teams[0];
  userTm.budget = Number((userTm.budget + sponsor.upfront).toFixed(1));

  const drivers = JSON.parse(JSON.stringify(INITIAL_DRIVERS)).map((d) => {
    const baseMorale = d.morale ?? d.mood ?? 65;
    return {
      ...d,
      morale: baseMorale,
      mood: baseMorale,
      formStreak: [],
      lowMoraleStreak: 0,
      ovrFloat: Number(d.ovr || 80),
      weeklyFocus: null,
      weeklyFocusDay: 0,
      psychShield: false,
      fatigue: d.fatigue ?? 15,
      trainingBoost: 0,
      trainingXp: createDefaultTrainingXp(),
      staminaShield: 0,
      points: 0,
      wins: 0,
      podiums: 0,
      fastestLaps: 0,
      transferRequest: false
    };
  });

  const initialProspects = (typeof ACADEMY_ROOKIES_POOL !== 'undefined' ? ACADEMY_ROOKIES_POOL.slice(0, 3) : []);
  const freeAgents = JSON.parse(JSON.stringify([...FREE_AGENTS_POOL, ...initialProspects])).map((fa) => {
    const baseMorale = fa.morale ?? fa.mood ?? 65;
    return {
      ...fa,
      teamId: null,
      morale: baseMorale,
      mood: baseMorale,
      formStreak: [],
      lowMoraleStreak: 0,
      ovrFloat: Number(fa.ovr || 78),
      weeklyFocus: null,
      weeklyFocusDay: 0,
      psychShield: false,
      fatigue: fa.fatigue ?? 12,
      trainingBoost: 0,
      trainingXp: createDefaultTrainingXp(),
      staminaShield: 0,
      points: 0,
      wins: 0,
      podiums: 0,
      fastestLaps: 0,
      transferRequest: false
    };
  });

  const garageParts = {};
  teams.forEach(t => {
    garageParts[t.id] = createInitialGaragePartsForTeam(t);
  });

  const state = {
    season: 2026,
    maxSeasons: 2026 + BASE_CAREER_YEARS - 1,
    careerDay: 1,
    currentDate: '2026-02-23', // Lunedì 23 Febbraio 2026
    isRaceWeekendActive: false,
    round: 1,
    userTeamId: selectedTeamId,
    sponsorId: sponsor.id,
    activeTab: 'hub',
    hubMediaFilter: 'all',
    rndSection: 'garage',
    garageCarTab: 1,
    marketReplaceSeat: 1,
    marketTabSection: 'grid',
    lastAiSillySeasonRound: 0,
    paddockPressure: 62,
    budgetCap: BUDGET_CAP_2026,
    capSpent: 0.0,
    nextSeasonResearchInvested: 0.0,
    recentUpgradeCompletedDay: 0,
    recentUpgradeCompletedRound: 0,
    rules: {
      pointsTop12: false,
      extraDegMultiplier: 1.0
    },
    teams,
    drivers,
    freeAgents,
    garageParts,
    rivalries: seedInitialRivalries(drivers),
    pendingUpgrades: [],
    aiPendingUpgrades: [],
    pendingUpgradeConfirm: null,
    completedRounds: [],
    hallOfFame: [],
    unreadUpgradesCount: 0,
    unreadMarketCount: 0,
    lastExtraActivityDate: null,
    trainingTargetDriverId: drivers.find(d => d.teamId === selectedTeamId)?.id || null,
    simPrepRound: null,
    lastMediaDayRound: null,
    windTunnelAtr: { period: 1, used: 0, limit: 3 },
    filmingDaysUsed: 0,
    preAgreements: [],
    offSeasonMarket: null,
    marketHistory: [],
    mediaFeed: [],
    newsFeed: [
      `Stagione 2026 avviata con ${userTm.name} e sponsor ${sponsor.name} (+€${sponsor.upfront.toFixed(1)}M alla firma).`,
      `Budget Cap FIA 2026: €${BUDGET_CAP_2026.toFixed(1)}M per sviluppo, danni e ricerca futura (stipendi piloti e team building fuori Cap).`
    ],
    weekend: initWeekendState(1, selectedTeamId, drivers)
  };

  gameState = state;
  window.gameState = gameState;
  generatePaddockPressForRound(1);
  return gameState;
}

function getNavBadges() {
  if (!gameState) return {};
  const uDrivers = getUserDrivers();
  const hasExpiring = uDrivers.some(d => (d.contract || 1) <= 1);
  const remCap = getRemainingBudgetCap();
  const marketWin = isTransferWindowOpen();
  return {
    weekend: isCurrentDateInRaceWeekend() ? 'Pista' : null,
    rnd: (gameState.unreadUpgradesCount || 0) > 0 ? `${gameState.unreadUpgradesCount}` : (remCap < 15 ? 'Cap!' : null),
    market: (gameState.unreadMarketCount || 0) > 0 ? `${gameState.unreadMarketCount}` : (marketWin ? 'Aperto' : (hasExpiring ? 'Scad.' : null))
  };
}

function getWeekendDayBadge(weekend) {
  if (!weekend) return 'GIORNO';
  const track = gameState ? (CALENDAR_2026[(gameState.round || 1) - 1] || CALENDAR_2026[0]) : null;
  const isSat = !!track?.isSaturdayRace;
  const d1 = isSat ? 'GIO' : 'VEN';
  const d2 = isSat ? 'VEN' : 'SAB';
  const d3 = isSat ? 'SAB' : 'DOM';
  if (weekend.phase === 'fp') {
    if (weekend.hasSprint) return `${d1} • FP1`;
    if (weekend.fp?.session === 1) return `${d1} • FP1`;
    if (weekend.fp?.session === 2) return `${d1} • FP2`;
    return `${d2} • FP3`;
  }
  if (weekend.phase === 'sprint_quali') return `${d1} • QUAL. SPRINT`;
  if (weekend.phase === 'sprint_strategy') return `${d2} • PRE-SPRINT`;
  if (weekend.phase === 'sprint_race' || weekend.phase === 'sprint_summary') return `${d2} • SPRINT`;
  if (weekend.phase === 'quali') return `${d2} • QUALIFICHE`;
  if (weekend.phase === 'strategy') return `${d3} • PRE-GARA`;
  if (weekend.phase === 'race' || weekend.phase === 'live_strategy' || weekend.phase === 'summary') return `${d3} • GARA`;
  return 'WEEKEND';
}

function selectTeamAndStart(teamId, sponsorId = 'apex_tech') {
  gameState = createInitialState(teamId, sponsorId);
  window.gameState = gameState;
  uiModal = null;
  saveGame();
  renderApp();
}

function setActiveTab(tab) {
  if (!gameState) return;
  gameState.activeTab = tab;
  if (tab === 'rnd') gameState.unreadUpgradesCount = 0;
  if (tab === 'market') gameState.unreadMarketCount = 0;
  saveGame();
  renderApp();
}

function setHubMediaFilter(flt) {
  if (!gameState) return;
  gameState.hubMediaFilter = flt;
  saveGame();
  renderApp();
}
