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

function formatShortDateIT(isoStr) {
  const dt = parseIsoDateUTC(isoStr);
  const wd = WEEKDAYS_IT[dt.getUTCDay()];
  const day = dt.getUTCDate();
  const mon = MONTHS_IT[dt.getUTCMonth()];
  return `${wd} ${day} ${mon}`;
}

function getWeekendSessionDateGate(weekend = null, roundNum = null, seasonYear = null) {
  const w = weekend || gameState?.weekend || { phase: 'fp', hasSprint: false, fp: { session: 1 } };
  const rNum = roundNum || w.round || gameState?.round || 1;
  const sYr = seasonYear || gameState?.season || 2026;
  const { fri, sat, sun, isSaturdayRace } = getRoundWeekendDates(rNum, sYr);
  const cur = gameState?.currentDate || '2026-02-23';

  let requiredDate = fri;
  let sessionLabel = 'Prove Libere FP1';

  if (w.phase === 'fp') {
    const sessNum = w.fp?.session || 1;
    if (!w.hasSprint && sessNum >= 3) {
      requiredDate = sat;
      sessionLabel = 'Prove Libere FP3';
    } else {
      requiredDate = fri;
      sessionLabel = `Prove Libere FP${sessNum}`;
    }
  } else if (w.phase === 'sprint_quali') {
    requiredDate = fri;
    sessionLabel = 'Qualifica Sprint';
  } else if (w.phase === 'sprint_strategy' || w.phase === 'sprint_race') {
    requiredDate = sat;
    sessionLabel = 'Gara Sprint';
  } else if (w.phase === 'sprint_summary' || w.phase === 'quali') {
    requiredDate = sat;
    sessionLabel = 'Qualifiche GP';
  } else if (w.phase === 'strategy' || w.phase === 'race') {
    requiredDate = sun;
    sessionLabel = 'Gara GP';
  } else {
    requiredDate = sun;
    sessionLabel = 'Riepilogo GP';
  }

  return {
    requiredDate,
    requiredDateLabel: formatCareerDateIT(requiredDate),
    shortDateLabel: formatShortDateIT(requiredDate),
    isLocked: cur < requiredDate,
    sessionLabel,
    fri,
    sat,
    sun,
    isSaturdayRace
  };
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
      perfBonus: 0.5,
      errorRiskAdd: 0.0,
      paceDelta: -0.22,
      degMult: 0.97
    };
  }
  if (val >= 70) {
    return {
      label: 'In fiducia',
      emoji: '😄',
      color: 'text-sky-300',
      barColor: 'bg-sky-400',
      bg: 'bg-sky-950/40 border-sky-500/35',
      perfBonus: 0.25,
      errorRiskAdd: 0.0,
      paceDelta: -0.11,
      degMult: 0.99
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
      perfBonus: -0.4,
      errorRiskAdd: 0.15,
      paceDelta: 0.18,
      degMult: 1.03
    };
  }
  return {
    label: 'In crisi',
    emoji: '😡',
    color: 'text-red-400',
    barColor: 'bg-red-500',
    bg: 'bg-red-950/60 border-red-500/45',
    perfBonus: -0.9,
    errorRiskAdd: 0.30,
    paceDelta: 0.40,
    degMult: 1.06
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
  if (typeof applyElasticMoraleDelta === 'function') {
    effectiveDelta = applyElasticMoraleDelta(driver, effectiveDelta);
  } else {
    if (effectiveDelta > 0 && prev >= 80) {
      effectiveDelta = effectiveDelta >= 2 ? Math.floor(effectiveDelta * 0.5) : 0;
    } else if (effectiveDelta < 0 && prev <= 25) {
      effectiveDelta = Math.abs(effectiveDelta) >= 2 ? -Math.floor(Math.abs(effectiveDelta) * 0.5) : 0;
    }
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
    1: { puUsed: 1, chassisUsed: 1, electronicsUsed: 1, powerUnitWear: 0, gearboxWear: 0, electronicsWear: 0, gridPenalty: 0 },
    2: { puUsed: 1, chassisUsed: 1, electronicsUsed: 1, powerUnitWear: 0, gearboxWear: 0, electronicsWear: 0, gridPenalty: 0 }
  };
}

function createDefaultTeamHq(team = null) {
  const preset = (typeof INITIAL_TEAM_HQ !== 'undefined' && team?.id && INITIAL_TEAM_HQ[team.id])
    ? INITIAL_TEAM_HQ[team.id]
    : null;
  if (preset) return { ...preset };
  const prestige = Math.max(65, Math.min(96, Number(team?.prestige ?? 78)));
  const baseLvl = Math.max(2, Math.min(8, Math.round(2.5 + ((prestige - 65) / 31) * 5.5)));
  return {
    factory: baseLvl,
    windTunnel: baseLvl,
    simulator: Math.max(2, baseLvl - 1),
    medical: Math.max(3, baseLvl),
    scouting: Math.max(2, baseLvl - 1),
    hqCommercial: Math.max(2, baseLvl)
  };
}

function getTeamHqLevel(team, key) {
  if (!team || !team.hq) return 5;
  const raw = Number(team.hq[key]);
  if (!isFinite(raw) || raw < 1) return 1;
  return Math.min(10, Math.round(raw));
}

function getTeamHqAvgLevel(team) {
  if (!team || !team.hq) return 5.0;
  const keys = typeof HQ_FACILITIES !== 'undefined'
    ? Object.keys(HQ_FACILITIES)
    : ['factory', 'windTunnel', 'simulator', 'medical', 'scouting', 'hqCommercial'];
  const sum = keys.reduce((s, k) => s + getTeamHqLevel(team, k), 0);
  return Number((sum / Math.max(1, keys.length)).toFixed(1));
}

function getTeamMaxRndSlots(team) {
  return getTeamHqLevel(team, 'factory') >= 4 ? 2 : 1;
}

function getTeamSeasonalPackageLimit() {
  return typeof MAX_SEASON_RND_PACKAGES !== 'undefined' ? MAX_SEASON_RND_PACKAGES : 7;
}

function getCurrentAtrPeriod(roundNum = null) {
  const r = Number(roundNum || gameState?.round || 1);
  const total = typeof CALENDAR_2026 !== 'undefined' ? CALENDAR_2026.length : 23;
  return r <= Math.ceil(total / 2) ? 1 : 2;
}

function getTeamsOrderedForAtrRank(teamsList = null) {
  const list = [...(teamsList || gameState?.teams || [])];
  const anyPoints = list.some(t => (t.points || 0) > 0);
  if (anyPoints) {
    return list.sort((a, b) => (b.points || 0) - (a.points || 0) || (b.wins || 0) - (a.wins || 0) || (b.prestige || 75) - (a.prestige || 75));
  }
  return list.sort((a, b) => (b.prestige || 75) - (a.prestige || 75) || ((b.aero + b.pu + b.chassis) - (a.aero + a.pu + a.chassis)));
}

function computeTeamAtrAllocationHours(team, rankIdx = null, teamsList = null) {
  if (!team) return 180;
  let idx = rankIdx;
  if (typeof idx !== 'number' || idx < 0) {
    const ordered = getTeamsOrderedForAtrRank(teamsList);
    idx = ordered.findIndex(t => t.id === team.id);
    if (idx < 0) idx = Math.max(0, Math.min(10, (team.objective || 6) - 1));
  }
  const table = typeof ATR_BASE_HOURS_BY_RANK !== 'undefined'
    ? ATR_BASE_HOURS_BY_RANK
    : [135, 145, 155, 165, 175, 185, 195, 205, 215, 225, 235];
  const clampedIdx = Math.max(0, Math.min(table.length - 1, idx));
  const baseHours = table[clampedIdx];
  const wtLevel = getTeamHqLevel(team, 'windTunnel');
  const wtBonus = (wtLevel - 5) * 4; // -16h a Lv.1 fino a +20h a Lv.10
  return Math.max(100, Math.round(baseHours + wtBonus));
}

function ensureTeamAtrForCurrentPeriod(team, forceReset = false, orderedTeams = null) {
  if (!team) return { period: 1, hoursLeft: 180, hoursMax: 180 };
  const curPeriod = getCurrentAtrPeriod();
  if (forceReset || !team.atr || typeof team.atr.hoursLeft !== 'number' || team.atr.period !== curPeriod) {
    const list = orderedTeams || getTeamsOrderedForAtrRank();
    const rankIdx = list.findIndex(t => t.id === team.id);
    const alloc = computeTeamAtrAllocationHours(team, rankIdx >= 0 ? rankIdx : null, list);
    team.atr = {
      period: curPeriod,
      hoursLeft: alloc,
      hoursMax: alloc,
      rankAtReset: rankIdx >= 0 ? rankIdx + 1 : (team.objective || 6)
    };
  }
  return team.atr;
}

function getMonthlyFixedOperatingCost(team) {
  const minCost = typeof MONTHLY_OPERATING_COST_RANGE !== 'undefined' ? MONTHLY_OPERATING_COST_RANGE.min : 5.5;
  const maxCost = typeof MONTHLY_OPERATING_COST_RANGE !== 'undefined' ? MONTHLY_OPERATING_COST_RANGE.max : 7.5;
  const prestige = Math.max(65, Math.min(96, Number(team?.prestige ?? 78)));
  const ratio = (prestige - 65) / 31;
  const avgHq = getTeamHqAvgLevel(team);
  const hqUpkeepDelta = (avgHq - 5.0) * 0.35;
  return Number(Math.max(4.5, minCost + ratio * (maxCost - minCost) + hqUpkeepDelta).toFixed(1));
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

function createDefaultTeamStaff(team = null) {
  const preset = (team && typeof INITIAL_TEAM_STAFF !== 'undefined') ? INITIAL_TEAM_STAFF[team.id] : null;
  if (preset) {
    return JSON.parse(JSON.stringify(preset));
  }
  const prestige = team?.prestige ?? 78;
  const baseRating = Math.max(75, Math.min(92, Math.round(74 + (prestige - 68) * 0.55)));
  const tShort = team?.short || 'F1';
  return {
    headAero: { id: `ha_${team?.id || 'gen'}`, name: `Ing. ${tShort} Aero`, role: 'headAero', rating: baseRating, specialty: 'Sviluppo aerodinamico', upgradesUsed: 0 },
    raceEngineer: { id: `re_${team?.id || 'gen'}`, name: `Ing. ${tShort} Pista`, role: 'raceEngineer', rating: baseRating, specialty: 'Setup & Strategia', upgradesUsed: 0 }
  };
}

function createInitialStaffMarket(existingTeams = []) {
  const pool = typeof STAFF_CANDIDATES_POOL !== 'undefined' ? JSON.parse(JSON.stringify(STAFF_CANDIDATES_POOL)) : [];
  const hiredIds = new Set();
  (existingTeams || []).forEach(t => {
    if (t?.staff?.headAero?.id) hiredIds.add(t.staff.headAero.id);
    if (t?.staff?.raceEngineer?.id) hiredIds.add(t.staff.raceEngineer.id);
  });
  return pool.filter(c => !hiredIds.has(c.id));
}

function getBoardConfidenceMeta(val) {
  const v = Math.max(0, Math.min(100, Math.round(Number(val ?? 68))));
  if (v >= 80) return { label: 'Entusiasta', color: 'text-emerald-400', barColor: 'bg-emerald-400', badgeBg: 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300' };
  if (v >= 55) return { label: 'Solida', color: 'text-sky-300', barColor: 'bg-sky-400', badgeBg: 'bg-sky-500/20 border-sky-500/40 text-sky-300' };
  if (v >= 32) return { label: 'Sotto Esame', color: 'text-amber-300', barColor: 'bg-amber-400', badgeBg: 'bg-amber-500/20 border-amber-500/40 text-amber-300' };
  return { label: 'Rischio Esonero', color: 'text-red-400', barColor: 'bg-red-500', badgeBg: 'bg-red-500/20 border-red-500/40 text-red-300' };
}

function createEmptyCareerRecords(teamsList = [], driversList = []) {
  const drivers = {};
  const teams = {};
  (teamsList || []).forEach(t => {
    teams[t.id] = {
      id: t.id,
      name: t.name,
      short: t.short,
      color: t.color,
      races: 0,
      wins: Number(t.wins || 0),
      podiums: Number(t.podiums || 0),
      poles: 0,
      fastestLaps: 0,
      points: Number(t.points || 0)
    };
  });
  (driversList || []).forEach(d => {
    drivers[d.id] = {
      id: d.id,
      name: d.name,
      code: d.code,
      teamId: d.teamId || null,
      races: 0,
      wins: Number(d.wins || 0),
      podiums: Number(d.podiums || 0),
      poles: 0,
      fastestLaps: Number(d.fastestLaps || 0),
      points: Number(d.points || 0),
      bestFinish: 99
    };
  });
  return {
    drivers,
    teams,
    bestComebacks: [],
    teammateH2H: {
      season: {},
      allTimePairs: {}
    }
  };
}

function ensureCareerRecordsStructure() {
  if (!gameState) return null;
  if (!gameState.careerRecords || typeof gameState.careerRecords !== 'object') {
    gameState.careerRecords = createEmptyCareerRecords(gameState.teams, [...(gameState.drivers || []), ...(gameState.freeAgents || [])]);
  }
  const cr = gameState.careerRecords;
  cr.drivers = cr.drivers || {};
  cr.teams = cr.teams || {};
  if (!Array.isArray(cr.bestComebacks)) cr.bestComebacks = [];
  if (!cr.teammateH2H || typeof cr.teammateH2H !== 'object') cr.teammateH2H = { season: {}, allTimePairs: {} };
  cr.teammateH2H.season = cr.teammateH2H.season || {};
  cr.teammateH2H.allTimePairs = cr.teammateH2H.allTimePairs || {};

  (gameState.teams || []).forEach(t => {
    if (!cr.teams[t.id]) {
      cr.teams[t.id] = { id: t.id, name: t.name, short: t.short, color: t.color, races: 0, wins: 0, podiums: 0, poles: 0, fastestLaps: 0, points: 0 };
    } else {
      cr.teams[t.id].name = t.name;
      cr.teams[t.id].short = t.short;
      cr.teams[t.id].color = t.color;
    }
  });
  [...(gameState.drivers || []), ...(gameState.freeAgents || [])].forEach(d => {
    if (!cr.drivers[d.id]) {
      cr.drivers[d.id] = { id: d.id, name: d.name, code: d.code, teamId: d.teamId || null, races: 0, wins: 0, podiums: 0, poles: 0, fastestLaps: 0, points: 0, bestFinish: 99 };
    } else {
      cr.drivers[d.id].name = d.name;
      cr.drivers[d.id].code = d.code;
      cr.drivers[d.id].teamId = d.teamId || cr.drivers[d.id].teamId;
    }
  });
  return cr;
}

function updateTeammateH2HPair(teamId, winnerEntry, loserEntry, kind = 'race') {
  const cr = ensureCareerRecordsStructure();
  if (!cr || !winnerEntry || !loserEntry || winnerEntry.driverId === loserEntry.driverId) return;

  if (teamId) {
    const teamDrivers = (gameState.drivers || []).filter(d => d.teamId === teamId);
    const d1 = teamDrivers[0] || winnerEntry;
    const d2 = teamDrivers[1] || loserEntry;
    const prev = cr.teammateH2H.season[teamId];
    if (!prev || prev.d1Id !== d1.id || prev.d2Id !== d2.id) {
      cr.teammateH2H.season[teamId] = {
        teamId,
        d1Id: d1.id,
        d2Id: d2.id,
        d1Name: d1.name,
        d2Name: d2.name,
        d1Code: d1.code,
        d2Code: d2.code,
        quali1: 0,
        quali2: 0,
        race1: 0,
        race2: 0
      };
    }
    const bucket = cr.teammateH2H.season[teamId];
    if (kind === 'quali') {
      if (winnerEntry.driverId === bucket.d1Id) bucket.quali1 += 1;
      else if (winnerEntry.driverId === bucket.d2Id) bucket.quali2 += 1;
    } else {
      if (winnerEntry.driverId === bucket.d1Id) bucket.race1 += 1;
      else if (winnerEntry.driverId === bucket.d2Id) bucket.race2 += 1;
    }
  }

  const sortedPair = [winnerEntry, loserEntry].sort((a, b) => String(a.driverId).localeCompare(String(b.driverId)));
  const pairKey = `${sortedPair[0].driverId}__${sortedPair[1].driverId}`;
  if (!cr.teammateH2H.allTimePairs[pairKey]) {
    cr.teammateH2H.allTimePairs[pairKey] = {
      idA: sortedPair[0].driverId,
      idB: sortedPair[1].driverId,
      nameA: sortedPair[0].name,
      nameB: sortedPair[1].name,
      codeA: sortedPair[0].code,
      codeB: sortedPair[1].code,
      qualiA: 0,
      qualiB: 0,
      raceA: 0,
      raceB: 0
    };
  }
  const pairObj = cr.teammateH2H.allTimePairs[pairKey];
  if (kind === 'quali') {
    if (winnerEntry.driverId === pairObj.idA) pairObj.qualiA += 1;
    else pairObj.qualiB += 1;
  } else {
    if (winnerEntry.driverId === pairObj.idA) pairObj.raceA += 1;
    else pairObj.raceB += 1;
  }
}

function recordCareerQualiResults(q) {
  if (!gameState || !q || q.isSprint || q.careerRecorded) return;
  q.careerRecorded = true;
  const cr = ensureCareerRecordsStructure();
  if (!cr) return;
  const grid = Array.isArray(q.grid) ? q.grid : [];
  if (!grid.length) return;

  const poleRow = grid.find(g => g.qualPos === 1) || grid[0];
  if (poleRow) {
    if (cr.drivers[poleRow.driverId]) cr.drivers[poleRow.driverId].poles += 1;
    if (cr.teams[poleRow.teamId]) cr.teams[poleRow.teamId].poles += 1;
  }

  const byTeam = {};
  grid.forEach(g => {
    if (!g.teamId) return;
    byTeam[g.teamId] = byTeam[g.teamId] || [];
    byTeam[g.teamId].push(g);
  });
  Object.entries(byTeam).forEach(([teamId, list]) => {
    if (list.length < 2) return;
    const sorted = [...list].sort((a, b) => (a.qualPos || 99) - (b.qualPos || 99));
    updateTeammateH2HPair(teamId, sorted[0], sorted[1], 'quali');
  });
}

function recordCareerRaceResults(race, classification, track) {
  if (!gameState || !race || race.isSprint || race.careerRecorded) return;
  race.careerRecorded = true;
  const cr = ensureCareerRecordsStructure();
  if (!cr) return;

  const teamRaceCounted = new Set();
  (classification || []).forEach(row => {
    if (cr.drivers[row.driverId]) {
      const dr = cr.drivers[row.driverId];
      dr.races += 1;
      dr.points += Number(row.pts || 0);
      if (row.pos === 1) dr.wins += 1;
      if (typeof row.pos === 'number' && row.pos <= 3) dr.podiums += 1;
      if (typeof row.pos === 'number' && row.pos < (dr.bestFinish || 99)) dr.bestFinish = row.pos;
      if (race.fastestLap?.driverId === row.driverId && row.pos !== 'SQ') dr.fastestLaps += 1;
    }
    if (cr.teams[row.teamId]) {
      const tr = cr.teams[row.teamId];
      if (!teamRaceCounted.has(row.teamId)) {
        tr.races += 1;
        teamRaceCounted.add(row.teamId);
      }
      tr.points += Number(row.pts || 0);
      if (row.pos === 1) tr.wins += 1;
      if (typeof row.pos === 'number' && row.pos <= 3) tr.podiums += 1;
      if (race.fastestLap?.driverId === row.driverId && row.pos !== 'SQ') tr.fastestLaps += 1;
    }
    if (typeof row.pos === 'number' && typeof row.gridPos === 'number') {
      const gain = row.gridPos - row.pos;
      if (gain >= 3) {
        const tm = getTeam(row.teamId);
        cr.bestComebacks.push({
          gain,
          driverId: row.driverId,
          name: row.name,
          code: row.code,
          teamId: row.teamId,
          teamShort: tm?.short || '',
          teamColor: row.teamColor || tm?.color || '#38bdf8',
          fromGrid: row.gridPos,
          toPos: row.pos,
          round: gameState.round || 1,
          season: gameState.season || 2026,
          gpName: track?.name || ''
        });
      }
    }
  });

  if (cr.bestComebacks.length > 1) {
    cr.bestComebacks.sort((a, b) => (b.gain - a.gain) || (a.toPos - b.toPos) || (b.season - a.season));
    if (cr.bestComebacks.length > 10) cr.bestComebacks.length = 10;
  }

  const byTeam = {};
  (classification || []).forEach((row, idx) => {
    if (!row.teamId) return;
    byTeam[row.teamId] = byTeam[row.teamId] || [];
    byTeam[row.teamId].push({ ...row, _orderIdx: idx });
  });
  Object.entries(byTeam).forEach(([teamId, list]) => {
    if (list.length < 2) return;
    const sorted = [...list].sort((a, b) => a._orderIdx - b._orderIdx);
    if (typeof sorted[0].pos === 'number' || typeof sorted[1].pos === 'number') {
      updateTeammateH2HPair(teamId, sorted[0], sorted[1], 'race');
    }
  });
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
  const empty = {
    carNum: 1,
    puWear: 0,
    powerUnitWear: 0,
    chassisWear: 0,
    gearboxWear: 0,
    electronicsWear: 0,
    maxWear: 0,
    pendingGridPenalty: 0,
    puUsed: 1,
    gearboxUsed: 1,
    electronicsUsed: 1
  };
  if (!gameState || !driverId) return empty;
  const drv = (gameState.drivers || []).find(d => d.id === driverId);
  if (!drv || !drv.teamId) return empty;
  const tm = getTeam(drv.teamId);
  const carNum = getDriverAssignedCarNumber(driverId);
  const parts = (gameState.garageParts?.[drv.teamId] || []).filter(p => p.assignedCar === carNum);
  const puPart = parts.find(p => p.slot === 'pu');
  const chPart = parts.find(p => p.slot === 'chassis');
  const pool = tm?.carComponentPools?.[carNum] || {};
  const powerUnitWear = Math.max(0, Math.min(100, Math.round(pool.powerUnitWear ?? puPart?.wear ?? 0)));
  const gearboxWear = Math.max(0, Math.min(100, Math.round(pool.gearboxWear ?? chPart?.wear ?? 0)));
  const electronicsWear = Math.max(0, Math.min(100, Math.round(pool.electronicsWear ?? 0)));
  const pendingGridPenalty = Number(pool.gridPenalty || 0);
  return {
    carNum,
    puWear: powerUnitWear,
    powerUnitWear,
    chassisWear: gearboxWear,
    gearboxWear,
    electronicsWear,
    maxWear: Math.max(powerUnitWear, gearboxWear, electronicsWear),
    pendingGridPenalty,
    puUsed: Number(pool.puUsed || 1),
    gearboxUsed: Number(pool.chassisUsed || 1),
    electronicsUsed: Number(pool.electronicsUsed || 1)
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
  if (!gameState || !Array.isArray(gameState.teams)) return null;
  return gameState.teams.find(t => t.id === teamId) || gameState.teams[0];
}

function getUserTeam() {
  if (!gameState) return null;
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

function createSeasonSnapshot(stateObj = gameState) {
  if (!stateObj) return null;
  const teamsSnap = {};
  (stateObj.teams || []).forEach(t => {
    const carAvg = Number((((t.aero || 80) + (t.pu || 80) + (t.chassis || 80)) / 3).toFixed(1));
    teamsSnap[t.id] = {
      id: t.id,
      name: t.name,
      short: t.short,
      color: t.color,
      carAvg,
      aero: Number((t.aero || 80).toFixed(1)),
      chassis: Number((t.chassis || 80).toFixed(1)),
      pu: Number((t.pu || 80).toFixed(1)),
      rel: Number((t.rel || 80).toFixed(1)),
      budget: Number((t.budget || 0).toFixed(1))
    };
  });

  const driversSnap = {};
  const captureDriver = (d) => {
    const tm = d.teamId ? (stateObj.teams || []).find(t => t.id === d.teamId) : null;
    driversSnap[d.id] = {
      id: d.id,
      name: d.name,
      code: d.code,
      teamId: d.teamId || null,
      teamName: tm ? tm.name : 'Svincolato',
      teamShort: tm ? tm.short : 'FREE',
      age: Number(d.age || 25),
      ovr: Number(d.ovr || 80),
      ovrFloat: Number((d.ovrFloat ?? d.ovr ?? 80).toFixed(2)),
      morale: Number(d.morale ?? d.mood ?? 65)
    };
  };
  (stateObj.drivers || []).forEach(captureDriver);
  (stateObj.freeAgents || []).forEach(captureDriver);

  return {
    season: stateObj.season || 2026,
    roundStart: stateObj.round || 1,
    capturedDate: stateObj.currentDate || '2026-02-23',
    teams: teamsSnap,
    drivers: driversSnap
  };
}

function createEmptyTeamTelemetryEntry() {
  return {
    upgrades: { minor: 0, standard: 0, major: 0 },
    upgradeSpend: 0,
    crashRetirements: 0,
    mechRetirements: 0,
    crashRepairCost: 0,
    q1: 0,
    q2: 0,
    q3: 0,
    qualiPositions: [],
    racePositions: []
  };
}

function createEmptyDriverTelemetryEntry() {
  return {
    qualiPositions: [],
    racePositions: [],
    crashRetirements: 0,
    mechRetirements: 0
  };
}

function createEmptySeasonTelemetry(stateObj = gameState) {
  const teams = {};
  const drivers = {};
  (stateObj?.teams || []).forEach(t => {
    teams[t.id] = createEmptyTeamTelemetryEntry();
  });
  (stateObj?.drivers || []).forEach(d => {
    drivers[d.id] = createEmptyDriverTelemetryEntry();
  });
  (stateObj?.freeAgents || []).forEach(fa => {
    drivers[fa.id] = createEmptyDriverTelemetryEntry();
  });
  return {
    season: stateObj?.season || 2026,
    teams,
    drivers,
    playerLog: {
      upgrades: [],
      damagesAndPsych: [],
      nextSeasonResearch: []
    }
  };
}

function ensureSeasonTelemetryBucket(teamId = null, driverId = null) {
  if (!gameState) return null;
  if (!gameState.seasonTelemetry || gameState.seasonTelemetry.season !== gameState.season) {
    gameState.seasonTelemetry = createEmptySeasonTelemetry(gameState);
  }
  const tel = gameState.seasonTelemetry;
  tel.teams = tel.teams || {};
  tel.drivers = tel.drivers || {};
  tel.playerLog = tel.playerLog || { upgrades: [], damagesAndPsych: [], nextSeasonResearch: [] };
  tel.playerLog.upgrades = tel.playerLog.upgrades || [];
  tel.playerLog.damagesAndPsych = tel.playerLog.damagesAndPsych || [];
  tel.playerLog.nextSeasonResearch = tel.playerLog.nextSeasonResearch || [];

  if (teamId && !tel.teams[teamId]) {
    tel.teams[teamId] = createEmptyTeamTelemetryEntry();
  }
  if (driverId && !tel.drivers[driverId]) {
    tel.drivers[driverId] = createEmptyDriverTelemetryEntry();
  }
  return tel;
}

function ensureTelemetrySnapshotEntries() {
  if (!gameState) return;
  if (!gameState.seasonSnapshot || !gameState.seasonSnapshot.teams || !gameState.seasonSnapshot.drivers) {
    gameState.seasonSnapshot = createSeasonSnapshot(gameState);
  } else {
    (gameState.teams || []).forEach(t => {
      if (!gameState.seasonSnapshot.teams[t.id]) {
        const carAvg = Number((((t.aero || 80) + (t.pu || 80) + (t.chassis || 80)) / 3).toFixed(1));
        gameState.seasonSnapshot.teams[t.id] = {
          id: t.id, name: t.name, short: t.short, color: t.color,
          carAvg, aero: t.aero, chassis: t.chassis, pu: t.pu, rel: t.rel, budget: t.budget
        };
      }
    });
    const ensureDrvSnap = (d) => {
      if (!gameState.seasonSnapshot.drivers[d.id]) {
        const tm = d.teamId ? (gameState.teams || []).find(t => t.id === d.teamId) : null;
        gameState.seasonSnapshot.drivers[d.id] = {
          id: d.id, name: d.name, code: d.code,
          teamId: d.teamId || null,
          teamName: tm ? tm.name : 'Svincolato',
          teamShort: tm ? tm.short : 'FREE',
          age: Number(d.age || 25),
          ovr: Number(d.ovr || 80),
          ovrFloat: Number((d.ovrFloat ?? d.ovr ?? 80).toFixed(2)),
          morale: Number(d.morale ?? d.mood ?? 65)
        };
      }
    };
    (gameState.drivers || []).forEach(ensureDrvSnap);
    (gameState.freeAgents || []).forEach(ensureDrvSnap);
  }
  ensureSeasonTelemetryBucket();
}

function resetSeasonSnapshotAndTelemetry() {
  if (!gameState) return;
  gameState.seasonSnapshot = createSeasonSnapshot(gameState);
  gameState.seasonTelemetry = createEmptySeasonTelemetry(gameState);
}

function recordTelemetryUpgradeStarted(teamId, tierKey, cost) {
  if (!gameState || !teamId) return;
  const tel = ensureSeasonTelemetryBucket(teamId);
  const bucket = tel?.teams?.[teamId];
  if (!bucket) return;
  bucket.upgradeSpend = Number(((bucket.upgradeSpend || 0) + Number(cost || 0)).toFixed(1));
}

function recordTelemetryUpgradeRefund(teamId, refundAmount) {
  if (!gameState || !teamId) return;
  const tel = ensureSeasonTelemetryBucket(teamId);
  const bucket = tel?.teams?.[teamId];
  if (!bucket) return;
  bucket.upgradeSpend = Math.max(0, Number(((bucket.upgradeSpend || 0) - Number(refundAmount || 0)).toFixed(1)));
}

function recordTelemetryUpgradeCompleted(teamId, tierKey, area, targetCar, deliveredGain, cost, corrFlaw = false) {
  if (!gameState || !teamId) return;
  const tel = ensureSeasonTelemetryBucket(teamId);
  const bucket = tel?.teams?.[teamId];
  if (!bucket) return;
  const normTier = (tierKey === 'major' || tierKey === 'standard' || tierKey === 'minor') ? tierKey : 'minor';
  bucket.upgrades = bucket.upgrades || { minor: 0, standard: 0, major: 0 };
  bucket.upgrades[normTier] = (bucket.upgrades[normTier] || 0) + 1;

  if (teamId === gameState.userTeamId) {
    const tierNames = { minor: 'Piccolo', standard: 'Medio', major: 'Maggiore' };
    const areaNames = { aero: 'Aerodinamica', pu: 'Power Unit', chassis: 'Telaio' };
    const carTxt = targetCar === 1 ? 'Auto #1' : (targetCar === 2 ? 'Auto #2' : 'Entrambe');
    tel.playerLog.upgrades.push({
      round: gameState.round || 1,
      date: gameState.currentDate || '',
      area: areaNames[area] || String(area || '').toUpperCase(),
      tierLabel: tierNames[normTier] || normTier,
      targetCar: carTxt,
      gain: Number(deliveredGain || 0),
      cost: Number(cost || 0),
      corrFlaw: !!corrFlaw
    });
  }
}

function recordTelemetryDirectGarageUpgrade(teamId, areaLabel, cost, targetCarLabel, note) {
  if (!gameState || !teamId) return;
  const tel = ensureSeasonTelemetryBucket(teamId);
  const bucket = tel?.teams?.[teamId];
  if (!bucket) return;
  bucket.upgradeSpend = Number(((bucket.upgradeSpend || 0) + Number(cost || 0)).toFixed(1));
  bucket.upgrades.minor = (bucket.upgrades.minor || 0) + 1;
  if (teamId === gameState.userTeamId) {
    tel.playerLog.upgrades.push({
      round: gameState.round || 1,
      date: gameState.currentDate || '',
      area: areaLabel,
      tierLabel: 'Garage/Affinamento',
      targetCar: targetCarLabel || 'Garage',
      gain: note || '-',
      cost: Number(cost || 0),
      corrFlaw: false
    });
  }
}

function recordTelemetryCrashCost(teamId, driver, sessionLabel, reason, cost) {
  if (!gameState || !teamId || !cost) return;
  const tel = ensureSeasonTelemetryBucket(teamId, driver?.id || null);
  const bucket = tel?.teams?.[teamId];
  if (bucket) {
    bucket.crashRepairCost = Number(((bucket.crashRepairCost || 0) + Number(cost || 0)).toFixed(1));
  }
  if (teamId === gameState.userTeamId && tel) {
    tel.playerLog.damagesAndPsych.push({
      kind: 'Danno Incidente',
      round: gameState.round || 1,
      date: gameState.currentDate || '',
      label: `${driver?.code || 'TEAM'} (${sessionLabel} — ${reason})`,
      cost: Number(cost || 0),
      inCap: true
    });
  }
}

function recordTelemetryPsychCost(cost, label, driverCode = '') {
  if (!gameState || !cost) return;
  const tel = ensureSeasonTelemetryBucket(gameState.userTeamId);
  if (!tel) return;
  tel.playerLog.damagesAndPsych.push({
    kind: 'Supporto Psicologico',
    round: gameState.round || 1,
    date: gameState.currentDate || '',
    label: driverCode ? `${driverCode}: ${label}` : label,
    cost: Number(cost || 0),
    inCap: false
  });
}

function recordTelemetryNextSeasonInvestment(amount) {
  if (!gameState || !amount) return;
  const tel = ensureSeasonTelemetryBucket(gameState.userTeamId);
  if (!tel) return;
  tel.playerLog.nextSeasonResearch.push({
    round: gameState.round || 1,
    date: gameState.currentDate || '',
    cost: Number(amount || 0),
    totalInvested: Number(gameState.nextSeasonResearchInvested || amount)
  });
}

function recordTelemetryQualiSession(q) {
  if (!gameState || !q || q.isSprint || q.telemetryRecorded) return;
  q.telemetryRecorded = true;
  const tel = ensureSeasonTelemetryBucket();
  if (!tel) return;
  const grid = Array.isArray(q.grid) ? q.grid : [];
  const pMap = {};
  (q.participants || []).forEach(p => { pMap[p.driverId] = p; });

  grid.forEach(g => {
    ensureSeasonTelemetryBucket(g.teamId, g.driverId);
    const tBucket = tel.teams[g.teamId];
    const dBucket = tel.drivers[g.driverId];
    const pObj = pMap[g.driverId];
    const elim = pObj?.eliminatedIn || null;

    if (tBucket) {
      tBucket.q1 = (tBucket.q1 || 0) + 1;
      if (!elim || elim !== 'Q1') tBucket.q2 = (tBucket.q2 || 0) + 1;
      if (!elim) tBucket.q3 = (tBucket.q3 || 0) + 1;
      tBucket.qualiPositions.push(Number(g.qualPos));
    }
    if (dBucket) {
      dBucket.qualiPositions.push(Number(g.qualPos));
    }
  });
}

function recordTelemetryRaceSession(race, classification) {
  if (!gameState || !race || race.isSprint || race.telemetryRecorded) return;
  race.telemetryRecorded = true;
  const tel = ensureSeasonTelemetryBucket();
  if (!tel) return;
  const carMap = {};
  (race.cars || []).forEach(c => { carMap[c.driverId] = c; });

  (classification || []).forEach(row => {
    ensureSeasonTelemetryBucket(row.teamId, row.driverId);
    const tBucket = tel.teams[row.teamId];
    const dBucket = tel.drivers[row.driverId];
    const car = carMap[row.driverId];
    if (typeof row.pos === 'number') {
      if (tBucket) tBucket.racePositions.push(row.pos);
      if (dBucket) dBucket.racePositions.push(row.pos);
    }
    if (row.retired) {
      const isCrash = car?.retiredCause === 'crash' || !!row.accidentFault;
      if (tBucket) {
        if (isCrash) tBucket.crashRetirements = (tBucket.crashRetirements || 0) + 1;
        else tBucket.mechRetirements = (tBucket.mechRetirements || 0) + 1;
      }
      if (dBucket) {
        if (isCrash) dBucket.crashRetirements = (dBucket.crashRetirements || 0) + 1;
        else dBucket.mechRetirements = (dBucket.mechRetirements || 0) + 1;
      }
    }
  });
}

function buildTelemetryBalanceReportText(stateSrc = gameState) {
  if (!stateSrc || !stateSrc.teams) return 'Nessuna carriera attiva disponibile per il report.';
  const snap = stateSrc.seasonSnapshot || createSeasonSnapshot(stateSrc);
  const tel = stateSrc.seasonTelemetry || createEmptySeasonTelemetry(stateSrc);
  const userTeam = (stateSrc.teams || []).find(t => t.id === stateSrc.userTeamId) || stateSrc.teams[0];
  const capLimit = Number((stateSrc.budgetCap || BUDGET_CAP_2026 || 200).toFixed(1));
  const capSpent = Number((stateSrc.capSpent || 0).toFixed(1));
  const capRem = Number((capLimit - capSpent).toFixed(1));
  const capPct = capLimit > 0 ? Math.round((capSpent / capLimit) * 100) : 0;
  const isWinter = !!stateSrc.offSeasonMarket?.active;
  const totalRounds = typeof CALENDAR_2026 !== 'undefined' ? CALENDAR_2026.length : 24;

  const avgArr = (arr) => {
    if (!Array.isArray(arr) || !arr.length) return '--';
    return (arr.reduce((s, v) => s + Number(v || 0), 0) / arr.length).toFixed(1);
  };
  const fmtDelta = (d) => {
    const val = Number(d || 0);
    if (Math.abs(val) < 0.05) return '0.0';
    return `${val > 0 ? '+' : ''}${val.toFixed(1)}`;
  };
  const fmtIntDelta = (d) => {
    const val = Math.round(Number(d || 0));
    if (val === 0) return '0';
    return `${val > 0 ? '+' : ''}${val}`;
  };
  const pad = (str, len) => String(str ?? '').slice(0, len).padEnd(len, ' ');

  const lines = [];
  lines.push('================================================================================');
  lines.push(`FORMULA MANAGER ${stateSrc.season} — TELEMETRY & BALANCE REPORT`);
  lines.push('================================================================================');
  lines.push('');

  // 1. RIEPILOGO GENERALE
  lines.push('1. RIEPILOGO GENERALE');
  lines.push('--------------------------------------------------------------------------------');
  const userAtr = userTeam?.atr || { period: 1, hoursLeft: 0, hoursMax: 0 };
  const userPkgUsed = Number(userTeam?.seasonPackagesUsed ?? 0);
  const pkgCap = getTeamSeasonalPackageLimit();
  lines.push(`Stagione:            ${stateSrc.season}`);
  lines.push(`Round Attuale:       ${isWinter ? `Fine Stagione (${totalRounds}/${totalRounds} GP — Finestra Invernale)` : `Round ${stateSrc.round || 1}/${totalRounds}`}`);
  lines.push(`Data Carriera:       ${stateSrc.currentDate || '-'}`);
  lines.push(`Team Giocatore:      ${userTeam?.name || '-'} (Sede HQ Media Lv.${getTeamHqAvgLevel(userTeam).toFixed(1)}/10)`);
  lines.push(`Budget Residuo:      €${Number(userTeam?.budget || 0).toFixed(1)}M`);
  lines.push(`Budget Cap FIA:      €${capSpent.toFixed(1)}M / €${capLimit.toFixed(1)}M (${capPct}% usato · Residuo €${capRem.toFixed(1)}M)`);
  lines.push(`ATR & Pacchetti:     Periodo ${userAtr.period || 1} (${Math.round(userAtr.hoursLeft || 0)}h/${Math.round(userAtr.hoursMax || 0)}h ATR) · Pacchetti ${userPkgUsed}/${pkgCap}`);
  lines.push('');

  // 2. CONFRONTO AUTO (INIZIO VS ATTUALE)
  lines.push('2. CONFRONTO AUTO (INIZIO VS ATTUALE) & SEDE HQ');
  lines.push('--------------------------------------------------------------------------------');
  lines.push(`${pad('Team', 26)} | ${pad('Auto Ini->Att (Delta)', 21)} | ${pad('Reparti (Ae/Te/PU/Af)', 22)} | ${pad('Upg P/M/G', 9)} | ${pad('HQ', 5)} | Spesa`);
  lines.push('--------------------------------------------------------------------------------');

  const sortedByPerf = [...(stateSrc.teams || [])].sort((a, b) => ((b.aero + b.pu + b.chassis) / 3) - ((a.aero + a.pu + a.chassis) / 3));
  sortedByPerf.forEach(t => {
    const sTm = snap?.teams?.[t.id] || {};
    const tTel = tel?.teams?.[t.id] || createEmptyTeamTelemetryEntry();
    const curAvg = Number((((t.aero || 80) + (t.pu || 80) + (t.chassis || 80)) / 3).toFixed(1));
    const iniAvg = Number((sTm.carAvg ?? curAvg).toFixed(1));
    const dAvg = curAvg - iniAvg;
    const tag = t.id === stateSrc.userTeamId ? ' *' : '';
    const autoCol = `${iniAvg.toFixed(1)}->${curAvg.toFixed(1)} (${fmtDelta(dAvg)})`;
    const repCol = `${Number(t.aero).toFixed(1)}/${Number(t.chassis).toFixed(1)}/${Number(t.pu).toFixed(1)}/${Number(t.rel).toFixed(1)}`;
    const upg = tTel.upgrades || { minor: 0, standard: 0, major: 0 };
    const upgCol = `${upg.minor || 0}/${upg.standard || 0}/${upg.major || 0}`;
    const hqCol = `${getTeamHqAvgLevel(t).toFixed(1)}`;
    const spendCol = `€${Number(tTel.upgradeSpend || 0).toFixed(1)}M`;
    lines.push(`${pad(t.name + tag, 26)} | ${pad(autoCol, 21)} | ${pad(repCol, 22)} | ${pad(upgCol, 9)} | ${pad(hqCol, 5)} | ${spendCol}`);
  });
  lines.push('');

  // 3. CLASSIFICA COSTRUTTORI E PERFORMANCE MEDIA
  lines.push('3. CLASSIFICA COSTRUTTORI E PERFORMANCE MEDIA');
  lines.push('--------------------------------------------------------------------------------');
  lines.push(`${pad('Pos', 3)} | ${pad('Team', 27)} | ${pad('Pt', 4)} | ${pad('Vit', 3)} | ${pad('Pod', 3)} | ${pad('Q1/Q2/Q3', 8)} | ${pad('Med.Q', 5)} | ${pad('Med.G', 5)} | Ritiri (Inc/Mec) | Danni`);
  lines.push('--------------------------------------------------------------------------------');

  const sortedTeamsStand = [...(stateSrc.teams || [])].sort((a, b) => (b.points || 0) - (a.points || 0) || (b.wins || 0) - (a.wins || 0));
  sortedTeamsStand.forEach((t, idx) => {
    const tTel = tel?.teams?.[t.id] || createEmptyTeamTelemetryEntry();
    const tag = t.id === stateSrc.userTeamId ? ' *' : '';
    const qCounts = `${tTel.q1 || 0}/${tTel.q2 || 0}/${tTel.q3 || 0}`;
    const avgQ = avgArr(tTel.qualiPositions);
    const avgR = avgArr(tTel.racePositions);
    const totRit = (tTel.crashRetirements || 0) + (tTel.mechRetirements || 0);
    const ritTxt = `${totRit} (${tTel.crashRetirements || 0}/${tTel.mechRetirements || 0})`;
    const dmgTxt = `€${Number(tTel.crashRepairCost || 0).toFixed(1)}M`;
    lines.push(`${pad(`P${idx + 1}`, 3)} | ${pad(t.name + tag, 27)} | ${pad(t.points || 0, 4)} | ${pad(t.wins || 0, 3)} | ${pad(t.podiums || 0, 3)} | ${pad(qCounts, 8)} | ${pad(avgQ, 5)} | ${pad(avgR, 5)} | ${pad(ritTxt, 16)} | ${dmgTxt}`);
  });
  lines.push('');

  // 4. CONFRONTO PILOTI (INIZIO VS ATTUALE)
  lines.push('4. CONFRONTO PILOTI (INIZIO VS ATTUALE)');
  lines.push('--------------------------------------------------------------------------------');
  lines.push(`${pad('Pilota', 22)} | ${pad('Team', 14)} | ${pad('Età', 3)} | ${pad('OVR Ini->Att', 13)} | ${pad('Morale Ini->Att', 15)} | ${pad('Pt', 4)} | ${pad('V/P', 5)} | ${pad('MedQ', 5)} | MedG`);
  lines.push('--------------------------------------------------------------------------------');

  const activeDrivers = [...(stateSrc.drivers || [])].filter(d => d.teamId).sort((a, b) => (b.points || 0) - (a.points || 0) || (b.wins || 0) - (a.wins || 0) || (b.ovr || 0) - (a.ovr || 0));
  activeDrivers.forEach(d => {
    const tm = (stateSrc.teams || []).find(t => t.id === d.teamId);
    const sDrv = snap?.drivers?.[d.id] || {};
    const dTel = tel?.drivers?.[d.id] || createEmptyDriverTelemetryEntry();
    const iniOvr = Number(sDrv.ovr ?? d.ovr ?? 80);
    const curOvr = Number(d.ovr ?? 80);
    const ovrTxt = `${iniOvr}->${curOvr} (${fmtIntDelta(curOvr - iniOvr)})`;
    const iniMor = Number(sDrv.morale ?? d.morale ?? d.mood ?? 65);
    const curMor = Number(d.morale ?? d.mood ?? 65);
    const morTxt = `${iniMor}%->${curMor}%`;
    const vpTxt = `${d.wins || 0}/${d.podiums || 0}`;
    const avgQ = avgArr(dTel.qualiPositions);
    const avgR = avgArr(dTel.racePositions);
    const userMark = d.teamId === stateSrc.userTeamId ? '*' : '';
    lines.push(`${pad(d.name + userMark, 22)} | ${pad(tm?.short || '-', 14)} | ${pad(d.age || 25, 3)} | ${pad(ovrTxt, 13)} | ${pad(morTxt, 15)} | ${pad(d.points || 0, 4)} | ${pad(vpTxt, 5)} | ${pad(avgQ, 5)} | ${avgR}`);
  });
  lines.push('');

  // 5. DETTAGLIO TEAM GIOCATORE
  lines.push(`5. DETTAGLIO TEAM GIOCATORE (${userTeam?.name || '-'})`);
  lines.push('--------------------------------------------------------------------------------');
  const pLog = tel?.playerLog || { upgrades: [], damagesAndPsych: [], nextSeasonResearch: [] };

  lines.push('[Aggiornamenti Sviluppati in Ordine Cronologico]');
  if (!pLog.upgrades || pLog.upgrades.length === 0) {
    lines.push('  - Nessun aggiornamento ancora completato in fabbrica.');
  } else {
    pLog.upgrades.forEach((u, i) => {
      const flawNote = u.corrFlaw ? ' [CORRELAZIONE RIDOTTA]' : '';
      const gainStr = typeof u.gain === 'number' ? `+${u.gain}` : String(u.gain || '-');
      lines.push(`  ${i + 1}. R${u.round} (${u.date || '-'}) · ${u.tierLabel} · ${u.area} · ${u.targetCar} · Resa ${gainStr} · €${Number(u.cost || 0).toFixed(1)}M${flawNote}`);
    });
  }
  lines.push('');

  lines.push('[Spese Riparazione Incidenti & Supporto Psicologico]');
  if (!pLog.damagesAndPsych || pLog.damagesAndPsych.length === 0) {
    lines.push('  - Nessuna spesa extra per incidenti o supporto psicologico registrata.');
  } else {
    pLog.damagesAndPsych.forEach((item, i) => {
      const capTag = item.inCap ? 'Cap+Cassa' : 'Fuori Cap';
      lines.push(`  ${i + 1}. R${item.round} (${item.date || '-'}) · ${item.kind}: ${item.label} · -€${Number(item.cost || 0).toFixed(1)}M (${capTag})`);
    });
  }
  lines.push('');

  lines.push('[Investimenti Ricerca & Sviluppo Prossima Stagione]');
  if (!pLog.nextSeasonResearch || pLog.nextSeasonResearch.length === 0) {
    lines.push(`  - Nessun investimento effettuato (Totale accumulato: €${Number(stateSrc.nextSeasonResearchInvested || 0).toFixed(1)}M).`);
  } else {
    pLog.nextSeasonResearch.forEach((inv, i) => {
      lines.push(`  ${i + 1}. R${inv.round} (${inv.date || '-'}) · Investimento +€${Number(inv.cost || 0).toFixed(1)}M (Totale cumulativo: €${Number(inv.totalInvested || 0).toFixed(1)}M)`);
    });
  }
  lines.push('');
  lines.push('================================================================================');
  return lines.join('\n');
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
  if (!gameState.archivedSeasonReports || typeof gameState.archivedSeasonReports !== 'object') {
    gameState.archivedSeasonReports = {};
  }
  if (typeof gameState.marketReplaceSeat !== 'number') gameState.marketReplaceSeat = 1;
  if (!gameState.marketTabSection) gameState.marketTabSection = 'grid';
  if (typeof gameState.lastAiSillySeasonRound !== 'number') gameState.lastAiSillySeasonRound = 0;
  if (typeof gameState.unreadUpgradesCount !== 'number') gameState.unreadUpgradesCount = 0;
  if (typeof gameState.unreadHqCount !== 'number') gameState.unreadHqCount = 0;
  if (typeof gameState.unreadMarketCount !== 'number') gameState.unreadMarketCount = 0;
  if (!gameState.hqInspectTeamId) gameState.hqInspectTeamId = gameState.userTeamId;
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
  if (!gameState.lastMonthlyBillingYm) {
    gameState.lastMonthlyBillingYm = (gameState.currentDate || '2026-02-23').slice(0, 7);
  }
  if (typeof gameState.boardConfidence !== 'number') gameState.boardConfidence = 68;
  if (!Array.isArray(gameState.boardHistory)) gameState.boardHistory = [];
  if (typeof gameState.boardLastNote !== 'string') gameState.boardLastNote = '';
  if (!Array.isArray(gameState.offSeasonJobOffers)) gameState.offSeasonJobOffers = [];
  if (typeof gameState.boardSacked !== 'boolean') gameState.boardSacked = false;

  const orderedForAtr = getTeamsOrderedForAtrRank(gameState.teams);
  (gameState.teams || []).forEach(t => {
    if (typeof t.capSpent !== 'number') t.capSpent = 0.0;
    if (typeof t.majorUpgradesUsed !== 'number') t.majorUpgradesUsed = 0;
    if (typeof t.aiTotalUpgradesSeason !== 'number') t.aiTotalUpgradesSeason = 0;
    if (typeof t.seasonPackagesUsed !== 'number') {
      t.seasonPackagesUsed = t.id === gameState.userTeamId
        ? (gameState.pendingUpgrades || []).length
        : (t.aiTotalUpgradesSeason || 0);
    }
    if (!t.hq || typeof t.hq.factory !== 'number') {
      t.hq = createDefaultTeamHq(t);
    } else {
      const defHq = createDefaultTeamHq(t);
      Object.keys(defHq).forEach(k => {
        if (typeof t.hq[k] !== 'number') t.hq[k] = defHq[k];
      });
    }
    if (typeof t.pendingHqUpgrade === 'undefined') t.pendingHqUpgrade = null;
    ensureTeamAtrForCurrentPeriod(t, false, orderedForAtr);
    if (!t.hierarchy) t.hierarchy = 'equal';
    if (!t.carComponentPools || !t.carComponentPools[1] || !t.carComponentPools[2]) {
      t.carComponentPools = createDefaultCarComponentPools();
    }
    const parts = gameState.garageParts?.[t.id] || [];
    parts.forEach(p => {
      if (typeof p.wear !== 'number') p.wear = 0;
    });
    [1, 2].forEach(cNum => {
      const pool = t.carComponentPools[cNum];
      const puPart = parts.find(p => p.assignedCar === cNum && p.slot === 'pu');
      const chPart = parts.find(p => p.assignedCar === cNum && p.slot === 'chassis');
      if (typeof pool.puUsed !== 'number') pool.puUsed = 1;
      if (typeof pool.chassisUsed !== 'number') pool.chassisUsed = 1;
      if (typeof pool.electronicsUsed !== 'number') pool.electronicsUsed = 1;
      if (typeof pool.powerUnitWear !== 'number') pool.powerUnitWear = Math.round(puPart?.wear || 0);
      if (typeof pool.gearboxWear !== 'number') pool.gearboxWear = Math.round(chPart?.wear || 0);
      if (typeof pool.electronicsWear !== 'number') pool.electronicsWear = 0;
      if (typeof pool.gridPenalty !== 'number') pool.gridPenalty = 0;
    });
    if (!t.pitCrew || typeof t.pitCrew.skill !== 'number') {
      t.pitCrew = createDefaultPitCrew(t);
    }
    if (!t.staff || !t.staff.headAero || !t.staff.raceEngineer) {
      t.staff = createDefaultTeamStaff(t);
    }
  });

  if (!Array.isArray(gameState.staffMarket)) {
    gameState.staffMarket = createInitialStaffMarket(gameState.teams);
  }
  ensureCareerRecordsStructure();

  const initDriverDefaults = (d) => {
    if (!d.trainingXp) d.trainingXp = createDefaultTrainingXp();
    if (typeof d.staminaShield !== 'number') d.staminaShield = 0;
    if (typeof d.fastestLaps !== 'number') d.fastestLaps = 0;
    const baseMorale = d.morale ?? d.mood ?? 65;
    setDriverMorale(d, baseMorale);
    if (!Array.isArray(d.formStreak)) d.formStreak = [];
    if (typeof d.lowMoraleStreak !== 'number') d.lowMoraleStreak = 0;
    if (typeof d.ovrFloat !== 'number') d.ovrFloat = Number(d.ovr || 80);
    if (!d.attrFloats || typeof d.attrFloats.pace !== 'number') {
      d.attrFloats = {
        pace: Number(d.pace ?? d.ovr ?? 80),
        cons: Number(d.cons ?? d.ovr ?? 80),
        tyreMgmt: Number(d.tyreMgmt ?? d.ovr ?? 80)
      };
    }
    if (typeof d.eliteBreakthroughStreak !== 'number') d.eliteBreakthroughStreak = 0;
    if (typeof d.breakthroughPotentialGained !== 'number') d.breakthroughPotentialGained = 0;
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

  ensureTelemetrySnapshotEntries();
}

function createInitialState(selectedTeamId, selectedSponsorId = 'apex_tech') {
  const rawTeams = JSON.parse(JSON.stringify(INITIAL_TEAMS)).map(t => {
    const hq = createDefaultTeamHq(t);
    return {
      ...t,
      hq,
      pendingHqUpgrade: null,
      capSpent: 0.0,
      majorUpgradesUsed: 0,
      seasonPackagesUsed: 0,
      aiTotalUpgradesSeason: 0,
      points: 0,
      wins: 0,
      podiums: 0,
      carComponentPools: createDefaultCarComponentPools(),
      pitCrew: createDefaultPitCrew(t),
      staff: createDefaultTeamStaff(t)
    };
  });
  const orderedInitAtr = getTeamsOrderedForAtrRank(rawTeams);
  const teams = rawTeams.map(t => {
    const rIdx = orderedInitAtr.findIndex(x => x.id === t.id);
    const alloc = computeTeamAtrAllocationHours(t, rIdx >= 0 ? rIdx : null, orderedInitAtr);
    return {
      ...t,
      atr: { period: 1, hoursLeft: alloc, hoursMax: alloc, rankAtReset: rIdx >= 0 ? rIdx + 1 : (t.objective || 6) }
    };
  });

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
      attrFloats: {
        pace: Number(d.pace ?? d.ovr ?? 80),
        cons: Number(d.cons ?? d.ovr ?? 80),
        tyreMgmt: Number(d.tyreMgmt ?? d.ovr ?? 80)
      },
      eliteBreakthroughStreak: 0,
      breakthroughPotentialGained: 0,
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
      attrFloats: {
        pace: Number(fa.pace ?? fa.ovr ?? 78),
        cons: Number(fa.cons ?? fa.ovr ?? 78),
        tyreMgmt: Number(fa.tyreMgmt ?? fa.ovr ?? 78)
      },
      eliteBreakthroughStreak: 0,
      breakthroughPotentialGained: 0,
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
    lastMonthlyBillingYm: '2026-02',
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
    boardConfidence: 68,
    boardHistory: [],
    boardLastNote: '',
    offSeasonJobOffers: [],
    boardSacked: false,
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
    staffMarket: createInitialStaffMarket(teams),
    garageParts,
    rivalries: seedInitialRivalries(drivers),
    pendingUpgrades: [],
    aiPendingUpgrades: [],
    pendingUpgradeConfirm: null,
    completedRounds: [],
    hallOfFame: [],
    careerRecords: createEmptyCareerRecords(teams, [...drivers, ...freeAgents]),
    archivedSeasonReports: {},
    unreadUpgradesCount: 0,
    unreadHqCount: 0,
    unreadMarketCount: 0,
    hqInspectTeamId: selectedTeamId,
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
      `Budget Cap FIA 2026: €${BUDGET_CAP_2026.toFixed(1)}M per sviluppo, danni e ricerca futura (stipendi piloti e costi operativi mensili fuori Cap).`
    ],
    weekend: initWeekendState(1, selectedTeamId, drivers)
  };

  state.seasonSnapshot = createSeasonSnapshot(state);
  state.seasonTelemetry = createEmptySeasonTelemetry(state);

  gameState = state;
  window.gameState = gameState;
  if (typeof triggerAiPreSeasonDevelopment === 'function') {
    triggerAiPreSeasonDevelopment();
  }
  generatePaddockPressForRound(1);
  return gameState;
}

function getNavBadges() {
  if (!gameState) return {};
  const uDrivers = getUserDrivers();
  const hasExpiring = uDrivers.some(d => (d.contract || 1) <= 1);
  const remCap = getRemainingBudgetCap();
  const marketWin = isTransferWindowOpen();
  const rndAlerts = (gameState.unreadUpgradesCount || 0) + (gameState.unreadHqCount || 0);
  return {
    weekend: isCurrentDateInRaceWeekend() ? 'Pista' : null,
    rnd: rndAlerts > 0 ? `${rndAlerts}` : (remCap < 15 ? 'Cap!' : null),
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
  if (tab === 'rnd') {
    gameState.unreadUpgradesCount = 0;
    gameState.unreadHqCount = 0;
  }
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
