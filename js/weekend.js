function initWeekendState(roundNum, userTeamId, drivers) {
  const track = CALENDAR_2026[roundNum - 1] || CALENDAR_2026[0];
  const userDrivers = drivers.filter(d => d.teamId === userTeamId);
  const d1 = userDrivers[0];
  const d2 = userDrivers[1];

  const dfReq = track.downforceReq ?? track.downforce ?? 6;
  const highDeg = (track.tyreWearFactor ?? 1.0) >= 1.24 || track.tyreDeg === 3;
  const baseSusp = Math.max(1, Math.min(10, Math.round((dfReq + (10 - track.topSpeed)) / 2)));
  const baseBrake = Math.max(1, Math.min(10, 11 - track.topSpeed));
  const baseRide = Math.max(1, Math.min(10, highDeg ? 6 : (dfReq >= 8 ? 5 : 7)));
  const baseDiff = Math.max(1, Math.min(10, highDeg ? 6 : 5));

  const targetD1 = { wing: dfReq, susp: baseSusp, brake: baseBrake, ride: baseRide, diff: baseDiff };
  const targetD2 = {
    wing: Math.max(1, Math.min(10, dfReq - (dfReq > 6 ? 1 : -1))),
    susp: Math.max(1, Math.min(10, baseSusp + (baseSusp < 8 ? 1 : -1))),
    brake: baseBrake,
    ride: Math.max(1, Math.min(10, baseRide + (baseRide < 9 ? 1 : -1))),
    diff: Math.max(1, Math.min(10, baseDiff - (baseDiff > 2 ? 1 : 0)))
  };

  const uTeamObj = (typeof gameState !== 'undefined' && gameState?.teams && typeof getTeam === 'function')
    ? getTeam(userTeamId)
    : null;
  const reMember = uTeamObj && typeof getTeamStaffMember === 'function'
    ? getTeamStaffMember(uTeamObj, 'raceEngineer')
    : (typeof INITIAL_TEAM_STAFF !== 'undefined' ? INITIAL_TEAM_STAFF[userTeamId]?.raceEngineer : null);
  const reInitBonus = reMember ? Math.max(0, Math.round(((reMember.rating || 80) - 78) * 0.5)) : 0;
  const makeDriverSetup = (initWing = 5, initSusp = 5, initBrake = 5, initRide = 5, initDiff = 5) => ({
    wing: initWing, susp: initSusp, brake: initBrake, ride: initRide, diff: initDiff,
    confidence: Math.min(60, 35 + reInitBonus),
    plan: 'race', // 'quali' | 'race' | 'tyre'
    programs: { quali: 0, race: 0, tyre: 0 }, // 0..100% conoscenza programma
    fpRunsDone: 0,
    lastError: null,
    feedback: 'Scegli un programma di lavoro, regola assetto ed esegui i run.'
  });

  const w = {
    round: roundNum,
    hasSprint: !!track.hasSprint,
    day: 'friday',
    phase: 'fp',
    targets: { wing: targetD1.wing, susp: targetD1.susp, brake: targetD1.brake, ride: targetD1.ride, diff: targetD1.diff },
    driverTargets: { d1: targetD1, d2: targetD2 },
    fp: {
      session: 1,
      runsLeftInSession: track.hasSprint ? 4 : 3,
      activeSlot: 'd1',
      d1: d1 ? makeDriverSetup(4, 5, 6, 5, 5) : null,
      d2: d2 ? makeDriverSetup(6, 5, 4, 6, 5) : null
    },
    sprintQuali: null,
    sprintStrategy: null,
    sprintRace: null,
    sprintResults: null,
    quali: null,
    preRaceStrategy: createDefaultPreRaceStrategy(track),
    raceWeatherPlan: null,
    sprintWeatherPlan: null,
    race: null,
    results: null,
    weekendCrashRepairs: [],
    aiSetupConf: {}
  };
  ensureAiWeekendSetups(w, drivers);
  if (typeof gameState !== 'undefined' && gameState?.simPrepRound === roundNum && typeof applyCircuitSimPrepToFp === 'function') {
    applyCircuitSimPrepToFp(w, track);
  }
  return w;
}

function ensureAiWeekendSetups(w, driversList = null) {
  if (!w) return {};
  w.aiSetupConf = w.aiSetupConf || {};
  const list = driversList || gameState?.drivers || [];
  const teamsPool = gameState?.teams || (typeof INITIAL_TEAMS !== 'undefined' ? INITIAL_TEAMS : []);
  list.forEach(d => {
    if (!d || !d.teamId) return;
    if (typeof w.aiSetupConf[d.id] !== 'number') {
      const tm = teamsPool.find(t => t.id === d.teamId) || null;
      const prestigeBoost = Math.max(0, ((tm?.prestige ?? 78) - 70) * 0.25);
      const consBoost = Math.max(0, ((d.cons ?? 80) - 74) * 0.22);
      const raw = 75 + prestigeBoost + consBoost + (Math.random() * 8.5);
      w.aiSetupConf[d.id] = Math.max(75, Math.min(92, Math.round(raw)));
    }
  });
  return w.aiSetupConf;
}

function getDriverWeekendSetupConf(driverId, wObj = null) {
  const w = wObj || gameState?.weekend;
  if (!w) return 82;
  const uDrivers = typeof getUserDrivers === 'function' ? getUserDrivers() : [];
  if (driverId && driverId === uDrivers[0]?.id) return w.fp?.d1?.confidence ?? 55;
  if (driverId && driverId === uDrivers[1]?.id) return w.fp?.d2?.confidence ?? 55;
  ensureAiWeekendSetups(w);
  if (driverId && typeof w.aiSetupConf?.[driverId] === 'number') {
    return w.aiSetupConf[driverId];
  }
  return 82;
}

function isWeatherPlanWetAtStart(plan, qualiIsWet = false) {
  if (plan && plan.type) {
    return plan.type === 'steady_wet' || plan.type === 'rain_clearing';
  }
  return !!qualiIsWet;
}

function doesWeatherPlanHaveRain(plan, qualiIsWet = false) {
  return isWeatherPlanWetAtStart(plan, qualiIsWet) || plan?.type === 'rain_coming';
}

function buildPilotRecommendedStrategy(track, driver, gridPos = 10, isWet = false, weatherPlan = null) {
  const laps = track.laps || 56;
  const tyreSkill = driver?.tyreMgmt ?? 84;
  const isHighDeg = (track.tyreWearFactor ?? 1.0) >= 1.24 || track.tyreDeg === 3;
  const isLowDeg = (track.tyreWearFactor ?? 1.0) <= 0.85 || track.tyreDeg === 1;

  if (isWet) {
    const startWetTyre = weatherPlan?.heavy ? 'W' : 'I';
    const isClearing = weatherPlan?.type === 'rain_clearing';
    const p1 = isClearing
      ? Math.max(5, Math.min(laps - 4, Number(weatherPlan.endLap || Math.round(laps * 0.48))))
      : Math.round(laps * 0.50);
    const nextTyre = isClearing ? 'M' : (weatherPlan?.heavy ? 'W' : 'I');
    return {
      stints: 2,
      startTyre: startWetTyre,
      pit1Lap: p1,
      pit1Tyre: nextTyre,
      pit2Lap: Math.min(laps - 3, p1 + 14),
      pit2Tyre: 'M',
      push: 'balanced',
      note: isClearing
        ? `${driver?.code || 'Pilota'}: "Via su ${startWetTyre === 'W' ? 'Full Wet' : 'Intermedie'}, poi passaggio su Slick (${nextTyre}) intorno al giro ${p1} quando si asciuga."`
        : `${driver?.code || 'Pilota'}: "Pista bagnata: partiamo su ${startWetTyre === 'W' ? 'Full Wet (W)' : 'Intermedie (I)'} con cambio attorno al giro ${p1}."`
    };
  }

  if (weatherPlan?.type === 'rain_coming') {
    const rainLap = Math.max(4, Math.min(laps - 4, Number(weatherPlan.changeLap || Math.round(laps * 0.42))));
    const wetTyre = weatherPlan.heavy ? 'W' : 'I';
    const clearsBeforeEnd = Number(weatherPlan.endLap || 999) < laps - 4;
    if (clearsBeforeEnd) {
      const clearLap = Math.max(rainLap + 4, Math.min(laps - 3, Number(weatherPlan.endLap) + 1));
      return {
        stints: 3,
        startTyre: gridPos <= 8 ? 'S' : 'M',
        pit1Lap: rainLap,
        pit1Tyre: wetTyre,
        pit2Lap: clearLap,
        pit2Tyre: 'M',
        push: 'balanced',
        note: `${driver?.code || 'Pilota'}: "Pioggia attesa al giro ${rainLap} (${wetTyre}) e schiarita verso il ${clearLap}: strategia a 2 soste pronta al meteo!"`
      };
    }
    return {
      stints: 2,
      startTyre: gridPos <= 8 ? 'S' : 'M',
      pit1Lap: rainLap,
      pit1Tyre: wetTyre,
      pit2Lap: Math.min(laps - 3, rainLap + 12),
      pit2Tyre: 'M',
      push: 'balanced',
      note: `${driver?.code || 'Pilota'}: "Partenza su ${gridPos <= 8 ? 'Soft' : 'Medium'} e sosta per ${wetTyre === 'W' ? 'Full Wet (W)' : 'Intermedie (I)'} all'arrivo della pioggia (~G${rainLap})."`
    };
  }

  // Circuito ad alto degrado o pilota che consuma molto -> 2 soste (3 stint)
  if (isHighDeg && tyreSkill < 89) {
    const p1 = Math.max(8, Math.round(laps * 0.30));
    const p2 = Math.max(p1 + 10, Math.round(laps * 0.64));
    return {
      stints: 3,
      startTyre: gridPos <= 6 ? 'S' : 'M',
      pit1Lap: p1,
      pit1Tyre: 'H',
      pit2Lap: p2,
      pit2Tyre: 'M',
      push: 'balanced',
      note: `${driver?.code || 'Pilota'}: "Degrado alto qui: consiglio 3 stint (${gridPos <= 6 ? 'S' : 'M'} → H → M) con pit ai giri ${p1} e ${p2}."`
    };
  }

  // Circuito a basso degrado o pilota molto gentile sulle gomme -> 1 sosta aggressiva (2 stint)
  if (isLowDeg || tyreSkill >= 88) {
    const p1 = Math.round(laps * (gridPos <= 8 ? 0.38 : 0.55));
    const s1 = gridPos <= 8 ? 'M' : 'H';
    const s2 = gridPos <= 8 ? 'H' : 'M';
    return {
      stints: 2,
      startTyre: s1,
      pit1Lap: p1,
      pit1Tyre: s2,
      pit2Lap: Math.min(laps - 3, p1 + 14),
      pit2Tyre: 'S',
      push: 'balanced',
      note: `${driver?.code || 'Pilota'}: "Gestisco bene le gomme: 1 sola sosta al giro ${p1} (${s1} → ${s2}) è la scelta più veloce."`
    };
  }

  // Strategia bilanciata standard a 2 stint (1 pit)
  const p1 = Math.round(laps * 0.44);
  return {
    stints: 2,
    startTyre: 'M',
    pit1Lap: p1,
    pit1Tyre: 'H',
    pit2Lap: Math.min(laps - 3, p1 + 14),
    pit2Tyre: 'S',
    push: 'balanced',
    note: `${driver?.code || 'Pilota'}: "Partenza su Medium e passaggio su Hard al giro ${p1} per arrivare in fondo senza cali."`
  };
}

function createDefaultPreRaceStrategy(track) {
  const uDrivers = typeof getUserDrivers === 'function' ? getUserDrivers() : [];
  const grid = gameState?.weekend?.quali?.grid || [];
  const weatherPlan = ensurePreRaceWeatherPlan(track, false);
  const isWet = isWeatherPlanWetAtStart(weatherPlan, !!gameState?.weekend?.quali?.isWet);

  const getPos = (drv) => grid.find(g => g.driverId === drv?.id)?.gridPos || 10;
  const rec1 = buildPilotRecommendedStrategy(track, uDrivers[0], getPos(uDrivers[0]), isWet, weatherPlan);
  const rec2 = buildPilotRecommendedStrategy(track, uDrivers[1], getPos(uDrivers[1]), isWet, weatherPlan);

  return {
    d1: { ...rec1, recommended: { ...rec1 } },
    d2: { ...rec2, recommended: { ...rec2 } }
  };
}

function ensurePreRaceStrategy(track) {
  const w = gameState.weekend;
  if (!w) return createDefaultPreRaceStrategy(track);
  ensurePreRaceWeatherPlan(track, false);
  if (!w.preRaceStrategy || !w.preRaceStrategy.d1 || typeof w.preRaceStrategy.d1.stints !== 'number') {
    w.preRaceStrategy = createDefaultPreRaceStrategy(track);
  }
  if (!w.preRaceStrategy.d1.recommended) {
    const fresh = createDefaultPreRaceStrategy(track);
    w.preRaceStrategy.d1.recommended = fresh.d1.recommended;
    w.preRaceStrategy.d2.recommended = fresh.d2.recommended;
  }
  return w.preRaceStrategy;
}

function applyPilotRecommendedStrategy(slotKey) {
  const w = gameState.weekend;
  const track = CALENDAR_2026[gameState.round - 1] || CALENDAR_2026[0];
  if (!w) return;
  const strat = ensurePreRaceStrategy(track);
  const cur = strat[slotKey];
  if (!cur?.recommended) return;
  const rec = cur.recommended;
  strat[slotKey] = {
    ...rec,
    recommended: { ...rec }
  };
  showToast('Strategia consigliata dal pilota applicata!', 'success');
  saveGame();
  renderApp();
}

function getDriverTargetSetup(weekend, slotKey) {
  if (weekend.driverTargets && weekend.driverTargets[slotKey]) {
    return weekend.driverTargets[slotKey];
  }
  return weekend.targets;
}

function updateFpSlider(param, val) {
  const w = gameState.weekend;
  if (!w || w.phase !== 'fp') return;
  const slot = w.fp.activeSlot || 'd1';
  const setup = w.fp[slot];
  if (!setup) return;
  setup[param] = Number(val);
  saveGame();
  renderApp();
}

function setFpActiveSlot(slot) {
  const w = gameState.weekend;
  if (!w || !w.fp[slot]) return;
  w.fp.activeSlot = slot;
  saveGame();
  renderApp();
}

function setFpProgram(slot, programId) {
  const w = gameState.weekend;
  if (!w || w.phase !== 'fp' || !w.fp[slot]) return;
  w.fp[slot].plan = programId;
  saveGame();
  renderApp();
}

function evaluateSingleDriverFpRun(w, slotKey, drv) {
  const setup = w.fp[slotKey];
  if (!setup || !drv) return;
  const target = getDriverTargetSetup(w, slotKey);
  const diffWing = setup.wing - target.wing;
  const diffSusp = setup.susp - target.susp;
  const diffBrake = setup.brake - target.brake;
  const diffRide = setup.ride - target.ride;
  const diffDiff = setup.diff - target.diff;

  const totalErr = Math.abs(diffWing) + Math.abs(diffSusp) + Math.abs(diffBrake) + Math.abs(diffRide) + Math.abs(diffDiff);
  const uTeamFp = typeof getUserTeam === 'function' ? getUserTeam() : null;
  const reFp = typeof getTeamStaffMember === 'function' ? getTeamStaffMember(uTeamFp, 'raceEngineer') : null;
  const reRunBonus = reFp ? (reFp.rating >= 90 ? 3 : (reFp.rating >= 84 ? 2 : (reFp.rating >= 78 ? 1 : 0))) : 0;
  const gain = Math.max(8, Math.min(31, 28 - totalErr * 2 + reRunBonus));
  setup.confidence = Math.min(100, setup.confidence + gain);
  setup.fpRunsDone = (setup.fpRunsDone || 0) + 1;
  setup.lastError = totalErr;

  // Avanza conoscenza del programma selezionato (Giro Secco, Passo Gara o Gestione Gomme)
  setup.programs = setup.programs || { quali: 0, race: 0, tyre: 0 };
  const progKey = setup.plan || 'race';
  const progGain = Math.max(20, Math.min(40, 38 - totalErr * 2));
  setup.programs[progKey] = Math.min(100, (setup.programs[progKey] || 0) + progGain);

  const progLabels = { quali: 'Giro Secco', race: 'Passo Gara', tyre: 'Gestione Gomme' };
  const hints = [];
  if (Math.abs(diffWing) >= 2) hints.push(diffWing > 0 ? 'ala troppo carica' : 'ala troppo scarica');
  if (Math.abs(diffSusp) >= 2) hints.push(diffSusp > 0 ? 'sospensioni troppo rigide' : 'sospensioni troppo morbide');
  if (Math.abs(diffBrake) >= 2) hints.push(diffBrake > 0 ? 'freni troppo aggressivi' : 'freni troppo conservativi');
  if (Math.abs(diffRide) >= 2) hints.push(diffRide > 0 ? 'assetto troppo alto' : 'assetto troppo basso');
  if (Math.abs(diffDiff) >= 2) hints.push(diffDiff > 0 ? 'differenziale troppo chiuso' : 'differenziale troppo aperto');

  setup.feedback = hints.length
    ? `${drv.code} [${progLabels[progKey]} ${setup.programs[progKey]}%]: feeling ${setup.confidence}% — ${hints.slice(0, 2).join(', ')}.`
    : `${drv.code} [${progLabels[progKey]} ${setup.programs[progKey]}%]: assetto perfetto (${setup.confidence}%)!`;
}

function runFpStint() {
  const w = gameState.weekend;
  if (!w || w.phase !== 'fp') return;
  if (typeof getWeekendSessionDateGate === 'function') {
    const gate = getWeekendSessionDateGate(w);
    if (gate.isLocked) {
      showToast(`🔒 ${gate.sessionLabel} disponibile da ${gate.shortDateLabel}!`, 'danger');
      return;
    }
  }
  const uDrivers = getUserDrivers();

  if ((w.fp.runsLeftInSession ?? 0) <= 0) {
    showToast('Run esauriti in questa sessione: passa alla sessione successiva!', 'info');
    return;
  }

  if (uDrivers[0] && w.fp.d1) evaluateSingleDriverFpRun(w, 'd1', uDrivers[0]);
  if (uDrivers[1] && w.fp.d2) evaluateSingleDriverFpRun(w, 'd2', uDrivers[1]);

  w.fp.runsLeftInSession = Math.max(0, w.fp.runsLeftInSession - 1);
  showToast('Run completato per entrambi i piloti: feedback aggiornati!', 'success');
  saveGame();
  renderApp();
}

function advanceFpSession() {
  const w = gameState.weekend;
  if (!w || w.phase !== 'fp') return;
  const maxSessions = w.hasSprint ? 1 : 3;
  const { fri, sat } = getRoundWeekendDates(gameState.round, gameState.season);
  const cur = gameState.currentDate || '2026-02-23';

  if (w.fp.session < maxSessions) {
    if (cur < fri) {
      showToast(`🔒 Prove Libere disponibili da ${formatShortDateIT(fri)}!`, 'danger');
      return;
    }
    w.fp.session += 1;
    w.fp.runsLeftInSession = 3;

    if (!w.hasSprint && w.fp.session === 3 && cur < sat) {
      showToast(`📅 FP3 pronta: disponibile da ${formatShortDateIT(sat)} (usa "Avanza al giorno della sessione").`, 'info');
    } else {
      showToast(`Passati a FP${w.fp.session}!`, 'info');
    }
  } else if (w.hasSprint) {
    if (cur < fri) {
      showToast(`🔒 Qualifica Sprint disponibile da ${formatShortDateIT(fri)}!`, 'danger');
      return;
    }
    initLiveQualifyingSession(true);
    showToast('Venerdì pomeriggio: via alle Qualifiche Sprint (SQ1)!', 'info');
  } else {
    if (cur < sat) {
      showToast(`🔒 FP3 e Qualifiche GP disponibili da ${formatShortDateIT(sat)}!`, 'danger');
      return;
    }
    initLiveQualifyingSession(false);
    showToast(`Sabato ${formatCareerDateIT(cur)}: Qualifiche ufficiali Q1!`, 'info');
  }
  saveGame();
  renderApp();
}

function getFpTelemetryPreview(w, slotKey) {
  const setup = w?.fp?.[slotKey];
  if (!setup) {
    return { conf: 35, setupDeltaSec: 0, qualiPct: 0, racePct: 0, tyrePct: 0, qualiDeltaSec: 0, raceDeltaSec: 0, tyreWearRedPct: 0, tyreDegDeltaPct: 0 };
  }
  const conf = setup.confidence ?? 35;
  const confScore = ((conf - 50) / 50) * 1.15;
  const qualiPct = setup.programs?.quali ?? 0;
  const racePct = setup.programs?.race ?? 0;
  const tyrePct = setup.programs?.tyre ?? 0;

  return {
    conf,
    setupDeltaSec: Number((-confScore * 0.175).toFixed(2)),
    qualiPct,
    racePct,
    tyrePct,
    qualiDeltaSec: 0,
    raceDeltaSec: 0,
    tyreWearRedPct: 0,
    tyreDegDeltaPct: 0
  };
}

function computeCarPaceScore(driver, team, track, setupConf = 80, isWet = false, sessionMode = 'race') {
  const moraleVal = typeof getDriverMorale === 'function' ? getDriverMorale(driver) : (driver.morale ?? driver.mood ?? 65);
  const mood = getMoodMeta(moraleVal);
  const isSprintMode = sessionMode === 'sprint' || sessionMode === 'sprint_quali';
  const carNum = typeof getDriverAssignedCarNumber === 'function' ? getDriverAssignedCarNumber(driver.id) : 1;
  const carSpecs = typeof getCarSpecificTeamStats === 'function' ? getCarSpecificTeamStats(team.id, carNum) : team;

  const dfReq = track.downforceReq ?? track.downforce ?? 6;
  const aeroFocus = (dfReq - 5.5) / 4.5;
  const aeroChassisScore = carSpecs.aero * 0.62 + carSpecs.chassis * 0.38;
  const drsFactor = ((track.drsZones || 2) - 2) * ((carSpecs.pu - 80) * 0.06);

  // Peso puro della monoposto (78% vettura / 22% pilota) identico per Giocatore e IA
  const baseCar = isSprintMode
    ? (carSpecs.aero * 0.40 + carSpecs.pu * 0.38 + carSpecs.chassis * 0.22)
    : (carSpecs.aero * 0.36 + carSpecs.pu * 0.34 + carSpecs.chassis * 0.30);

  const trackDnaBonus = isSprintMode
    ? (aeroFocus * (aeroChassisScore - 80) * 0.24 - aeroFocus * (carSpecs.pu - 80) * 0.20 + drsFactor * 1.15)
    : (aeroFocus * (aeroChassisScore - 80) * 0.22 - aeroFocus * (carSpecs.pu - 80) * 0.18 + drsFactor);

  const driverSkill = isSprintMode
    ? (driver.pace * 0.58 + driver.cons * 0.27 + driver.tyreMgmt * 0.15)
    : (driver.pace * 0.45 + driver.cons * 0.35 + driver.tyreMgmt * 0.20);

  // Impatto setup calibrato su massimo 0.35 - 0.45s/giro tra 0% e 100% (identico per Giocatore e IA)
  const confBonus = ((setupConf - 50) / 50) * (isSprintMode ? 1.18 : 1.15);

  const traitModPace = (isSprintMode && driver.trait === 'attacker' ? 0.50 : (sessionMode === 'race' && driver.trait === 'tactician' ? 0.28 : 0));
  const wetBonus = isWet && driver.trait === 'wet_ace' ? 1.6 : 0;
  const fatiguePen = Math.max(0, ((driver.fatigue ?? 15) - 55) * 0.045);
  const wearState = typeof getDriverCarWearState === 'function'
    ? getDriverCarWearState(driver.id)
    : { powerUnitWear: 0, gearboxWear: 0, electronicsWear: 0 };
  const puW = wearState.powerUnitWear ?? wearState.puWear ?? 0;
  const gbW = wearState.gearboxWear ?? wearState.chassisWear ?? 0;
  const elW = wearState.electronicsWear ?? 0;
  const puWearPen = puW > 70 ? ((puW - 70) / 30) * 1.40 : 0;
  const chWearPen = gbW > 70 ? ((gbW - 70) / 30) * 0.90 : 0;
  const elWearPen = elW > 70 ? ((elW - 70) / 30) * 0.70 : 0;
  // Bonus morale contenuto (max +0.5 punti per morale 85-100%)
  const moralePerfBonus = mood.perfBonus ?? 0;
  return baseCar * 0.78 + driverSkill * 0.22 + trackDnaBonus + confBonus + traitModPace + wetBonus + moralePerfBonus - fatiguePen - puWearPen - chWearPen - elWearPen;
}

function checkTwoCompoundRuleCompliance(compoundsList) {
  const list = (compoundsList || []).filter(Boolean);
  if (list.some(c => c === 'I' || c === 'W')) {
    return { compliant: true, waivedWet: true, dryCount: 2 };
  }
  const uniqueDry = new Set(list.filter(c => c === 'S' || c === 'M' || c === 'H'));
  return {
    compliant: uniqueDry.size >= 2,
    waivedWet: false,
    dryCount: uniqueDry.size,
    compounds: [...uniqueDry]
  };
}

function buildGridFromQuali(track, isWet) {
  const w = gameState.weekend;
  const entries = gameState.drivers.filter(d => d.teamId).map(d => {
    const tm = getTeam(d.teamId);
    const conf = getDriverWeekendSetupConf(d.id, w);
    const trackBase = typeof computeTrackBaseLapSec === 'function' ? computeTrackBaseLapSec(track) : (track.baseLap || 85.0);
    const score = computeCarPaceScore(d, tm, track, conf, isWet, 'quali') + (isWet ? (Math.random() * 0.8 - 0.4) : (Math.random() * 0.30 - 0.15));
    const rawSec = trackBase - (score - 82) * 0.175 + (Math.random() * 0.10 - 0.05);
    const gridPenalty = typeof getDriverCarWearState === 'function' ? (getDriverCarWearState(d.id).pendingGridPenalty || 0) : 0;
    return {
      driverId: d.id,
      name: d.name,
      code: d.code,
      teamId: tm.id,
      teamName: tm.name,
      teamColor: tm.color,
      isUser: tm.id === gameState.userTeamId,
      score,
      gridPenalty,
      bestLap: Math.max(58.0, Number(rawSec.toFixed(3)))
    };
  });
  entries.sort((a, b) => b.score - a.score);
  entries.forEach((e, i) => { e.qualPos = i + 1; });
  entries.sort((a, b) => (a.qualPos + a.gridPenalty) - (b.qualPos + b.gridPenalty) || a.gridPenalty - b.gridPenalty || a.qualPos - b.qualPos);
  entries.forEach((e, i) => { e.gridPos = i + 1; });
  return entries;
}

function getSprintLaps(track) {
  return Math.max(14, Math.min(26, Math.round((track?.laps || 56) / 3)));
}

function buildPilotRecommendedSprintStrategy(track, driver, gridPos = 10, isWet = false, weatherPlan = null) {
  const sprintLaps = getSprintLaps(track);
  const tyreSkill = driver?.tyreMgmt ?? 84;
  if (isWet) {
    const wetCompound = weatherPlan?.heavy ? 'W' : 'I';
    return {
      tyre: wetCompound,
      push: 'balanced',
      note: `${driver?.code || 'Pilota'}: "Sprint bagnata (${sprintLaps} giri): partiamo su ${wetCompound === 'W' ? 'Full Wet (W)' : 'Intermedie (I)'} senza sosta prevista."`
    };
  }
  if (weatherPlan?.type === 'rain_coming' && Number(weatherPlan.changeLap || 99) <= Math.ceil(sprintLaps * 0.45)) {
    const wetCompound = weatherPlan.heavy ? 'W' : 'I';
    return {
      tyre: 'I',
      push: 'balanced',
      note: `${driver?.code || 'Pilota'}: "Pioggia attesa presto (~G${weatherPlan.changeLap}): puoi azzardare già con ${wetCompound === 'W' ? 'W/I' : 'Intermedie (I)'} o partire aggressivo su Soft."`
    };
  }
  const highWear = (track.tyreWearFactor ?? 1.0) >= 1.24 || track.tyreDeg === 3;
  const lowWear = (track.tyreWearFactor ?? 1.0) <= 0.85 || track.tyreDeg === 1;
  const useMedium = highWear && (tyreSkill < 88 || sprintLaps >= 19);
  const tyre = useMedium ? 'M' : 'S';
  const push = useMedium ? 'push' : (lowWear ? 'push' : 'balanced');
  const note = useMedium
    ? `${driver?.code || 'Pilota'}: "Degrado alto sui ${sprintLaps} giri: con la Medium evito il crollo nel finale e non devo fermarmi."`
    : `${driver?.code || 'Pilota'}: "Gara secca da ${sprintLaps} giri senza pit obbligatorio: vado su Soft per attaccare subito!"`;
  return { tyre, push, note };
}

function createDefaultSprintStrategy(track, grid = [], isWet = false) {
  const uDrivers = typeof getUserDrivers === 'function' ? getUserDrivers() : [];
  const weatherPlan = ensurePreRaceWeatherPlan(track, true);
  const effectiveWet = isWeatherPlanWetAtStart(weatherPlan, isWet);
  const getPos = (drv) => (grid || []).find(g => g.driverId === drv?.id)?.gridPos || 10;
  const rec1 = buildPilotRecommendedSprintStrategy(track, uDrivers[0], getPos(uDrivers[0]), effectiveWet, weatherPlan);
  const rec2 = buildPilotRecommendedSprintStrategy(track, uDrivers[1], getPos(uDrivers[1]), effectiveWet, weatherPlan);
  return {
    d1: { ...rec1, recommended: { ...rec1 } },
    d2: { ...rec2, recommended: { ...rec2 } }
  };
}

function ensureSprintStrategy(track) {
  const w = gameState.weekend;
  if (!w) return createDefaultSprintStrategy(track);
  ensurePreRaceWeatherPlan(track, true);
  if (!w.sprintStrategy || !w.sprintStrategy.d1) {
    w.sprintStrategy = createDefaultSprintStrategy(track, w.sprintQuali?.grid || [], !!w.sprintQuali?.isWet);
  }
  return w.sprintStrategy;
}

function setPreSprintChoice(slotKey, field, val) {
  const w = gameState.weekend;
  const track = CALENDAR_2026[gameState.round - 1] || CALENDAR_2026[0];
  if (!w) return;
  const strat = ensureSprintStrategy(track);
  if (!strat[slotKey]) return;
  strat[slotKey][field] = val;
  saveGame();
  renderApp();
}

function applyPilotRecommendedSprintStrategy(slotKey) {
  const w = gameState.weekend;
  const track = CALENDAR_2026[gameState.round - 1] || CALENDAR_2026[0];
  if (!w) return;
  const strat = ensureSprintStrategy(track);
  const cur = strat[slotKey];
  if (!cur?.recommended) return;
  strat[slotKey] = { ...cur.recommended, recommended: { ...cur.recommended } };
  showToast('Assetto gomme Sprint consigliato applicato!', 'success');
  saveGame();
  renderApp();
}

// =========================================================
// QUALIFICHE REALI (Q1/Q2/Q3) E QUALIFICHE SPRINT (SQ1/SQ2/SQ3)
// =========================================================
const QUALI_STAGES = [
  { stage: 1, label: 'Q1', durationSec: 18 * 60, advanceCount: 16, mandatoryDryTyre: null },
  { stage: 2, label: 'Q2', durationSec: 15 * 60, advanceCount: 10, mandatoryDryTyre: null },
  { stage: 3, label: 'Q3', durationSec: 12 * 60, advanceCount: 10, mandatoryDryTyre: null }
];

const SPRINT_QUALI_STAGES = [
  { stage: 1, label: 'SQ1', durationSec: 12 * 60, advanceCount: 16, mandatoryDryTyre: 'M' },
  { stage: 2, label: 'SQ2', durationSec: 10 * 60, advanceCount: 10, mandatoryDryTyre: 'M' },
  { stage: 3, label: 'SQ3', durationSec: 8 * 60, advanceCount: 10, mandatoryDryTyre: 'S' }
];

function getActiveQualiContext() {
  const w = gameState?.weekend;
  if (!w) return { q: null, stages: QUALI_STAGES, isSprint: false };
  if (w.phase === 'sprint_quali') {
    return { q: w.sprintQuali, stages: SPRINT_QUALI_STAGES, isSprint: true };
  }
  return { q: w.quali, stages: QUALI_STAGES, isSprint: false };
}

function initLiveQualifyingSession(isSprint = false) {
  const w = gameState.weekend;
  const { fri, sat } = getRoundWeekendDates(gameState.round, gameState.season);
  const reqDate = isSprint ? fri : sat;
  if ((gameState.currentDate || '2026-02-23') < reqDate) {
    showToast(`🔒 ${isSprint ? 'Qualifica Sprint' : 'Qualifiche GP'} disponibili da ${formatShortDateIT(reqDate)}!`, 'danger');
    return false;
  }
  const track = CALENDAR_2026[gameState.round - 1] || CALENDAR_2026[0];
  const stages = isSprint ? SPRINT_QUALI_STAGES : QUALI_STAGES;
  const isWet = Math.random() < (isSprint ? track.rainChance * 0.85 : track.rainChance);
  // Pista più gommata rispetto al passato, così sull'asciutto Q3 arriva al 95–100%
  const initialGrip = isSprint ? (isWet ? 40 : 56) : (isWet ? 44 : 60);
  const defaultTyre = isWet ? 'I' : (stages[0].mandatoryDryTyre || 'S');

  const participants = gameState.drivers.filter(d => d.teamId).map((d, idx) => {
    const tm = getTeam(d.teamId);
    const isUser = tm.id === gameState.userTeamId;
    return {
      driverId: d.id,
      name: d.name,
      code: d.code,
      teamId: tm.id,
      teamName: tm.name,
      teamColor: tm.color,
      isUser,
      eliminatedIn: null,
      finalGridPos: null,
      tyre: defaultTyre,
      bestLapTyre: null,
      risk: 'balanced',
      status: 'pit', // 'pit' | 'outlap' | 'hotlap' | 'inlap'
      trackProgress: 0,
      pitProgress: 0.2 + ((idx % 11) * 0.06),
      lapStartTime: 0,
      expectedLapSec: typeof computeTrackBaseLapSec === 'function' ? computeTrackBaseLapSec(track) : (track.baseLap || 85.0),
      bestLapSec: 999,
      lastSectors: null,
      bestSectors: null,
      personalBestSectors: [999, 999, 999],
      lastSectorEval: [null, null, null],
      pendingHotlap: null,
      hotlapSectorStage: 0,
      lastErrorNote: '',
      seriousError: false,
      accidentFault: false,
      crashCharged: false,
      runsDone: 0,
      nextAiReleaseSec: (isSprint ? 25 : 40) + idx * (isSprint ? 18 : 28)
    };
  });

  const qualiObj = {
    isSprint,
    stageIndex: 0,
    stageLabel: stages[0].label,
    timeLeftSec: stages[0].durationSec,
    isWet,
    trackGrip: initialGrip,
    speed: 2,
    paused: false,
    stageFinished: false,
    allFinished: false,
    eventsExpanded: false,
    overallBestSectors: [999, 999, 999],
    overallBestSectorDriverIds: [null, null, null],
    participants,
    events: [
      isSprint
        ? `⚡ Via a ${stages[0].label} (${track.name}) — ${isWet ? 'Bagnato' : `Gomma obbligatoria ${defaultTyre}`} • Grip ${initialGrip}%!`
        : `Via al Q1 (${track.name}) — Aderenza pista iniziale ${initialGrip}%!`
    ]
  };

  if (isSprint) {
    w.sprintQuali = qualiObj;
    w.phase = 'sprint_quali';
  } else {
    w.quali = qualiObj;
    w.phase = 'quali';
  }
  startSessionAnimationLoop();
  return true;
}

function toggleLiveEventsLog() {
  const w = gameState?.weekend;
  if (!w) return;
  if (w.phase === 'sprint_quali' && w.sprintQuali) {
    w.sprintQuali.eventsExpanded = !w.sprintQuali.eventsExpanded;
  } else if (w.phase === 'quali' && w.quali) {
    w.quali.eventsExpanded = !w.quali.eventsExpanded;
  } else if (w.phase === 'sprint_race' && w.sprintRace) {
    w.sprintRace.eventsExpanded = !w.sprintRace.eventsExpanded;
  } else if (w.phase === 'race' && w.race) {
    w.race.eventsExpanded = !w.race.eventsExpanded;
  }
  renderApp();
}

function setLiveMobileTab(tab, shouldScrollTop = false) {
  const w = gameState?.weekend;
  if (!w) return;
  w.liveMobileTab = tab === 'timing' ? 'timing' : 'pitwall';
  renderApp();
  if (shouldScrollTop && typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function setQualiSpeed(spd) {
  const { q } = getActiveQualiContext();
  if (!q) return;
  if (spd === 0) {
    q.paused = true;
  } else {
    q.paused = false;
    q.speed = spd;
  }
  saveGame();
  renderApp();
}

function setQualiDriverChoice(driverId, field, value) {
  const { q, stages } = getActiveQualiContext();
  if (!q) return;
  const stageObj = stages[q.stageIndex] || stages[0];
  if (q.isSprint && !q.isWet && field === 'tyre' && stageObj.mandatoryDryTyre && value !== stageObj.mandatoryDryTyre) {
    showToast(`Regola Sprint Quali: in ${stageObj.label} sull'asciutto è obbligatoria la mescola ${stageObj.mandatoryDryTyre}!`, 'info');
    return;
  }
  const p = q.participants.find(x => x.driverId === driverId);
  if (!p) return;
  p[field] = value;
  saveGame();
  renderApp();
}

function sendQualiDriverOut(driverId) {
  const { q, stages } = getActiveQualiContext();
  const track = CALENDAR_2026[gameState.round - 1] || CALENDAR_2026[0];
  if (!q || q.stageFinished) return;
  if (typeof getWeekendSessionDateGate === 'function') {
    const gate = getWeekendSessionDateGate(gameState.weekend);
    if (gate.isLocked) {
      showToast(`🔒 ${gate.sessionLabel} disponibile da ${gate.shortDateLabel}!`, 'danger');
      return;
    }
  }
  const p = q.participants.find(x => x.driverId === driverId);
  if (!p || p.eliminatedIn) return;
  if (p.status !== 'pit') {
    showToast(`${p.code} è già in pista (${p.status})!`, 'info');
    return;
  }
  const stageObj = stages[q.stageIndex] || stages[0];
  if (q.isSprint && !q.isWet && stageObj.mandatoryDryTyre) {
    p.tyre = stageObj.mandatoryDryTyre;
  }
  p.status = 'outlap';
  p.pitProgress = 0.85;
  p.trackProgress = 0.0;
  const trackBase = typeof computeTrackBaseLapSec === 'function' ? computeTrackBaseLapSec(track) : (track.baseLap || 85.0);
  p.expectedLapSec = trackBase + 6.5;
  p.lastErrorNote = '';
  q.events.unshift(`BOX ${p.code}: esce in pista con gomme ${p.tyre} (rischio ${p.risk}).`);
  saveGame();
  renderApp();
}

function abortQualiDriverToPit(driverId) {
  const { q } = getActiveQualiContext();
  if (!q) return;
  const p = q.participants.find(x => x.driverId === driverId);
  if (!p || p.status === 'pit') return;
  p.status = 'pit';
  p.trackProgress = 0;
  p.pitProgress = 0.45;
  p.pendingHotlap = null;
  p.hotlapSectorStage = 0;
  q.events.unshift(`BOX ${p.code}: rientra anticipatamente ai box.`);
  saveGame();
  renderApp();
}

function ensureQualiSectorTracking(q) {
  if (!q) return;
  if (!Array.isArray(q.overallBestSectors) || q.overallBestSectors.length !== 3) {
    q.overallBestSectors = [999, 999, 999];
  }
  if (!Array.isArray(q.overallBestSectorDriverIds) || q.overallBestSectorDriverIds.length !== 3) {
    q.overallBestSectorDriverIds = [null, null, null];
  }
}

function ensureParticipantSectorTracking(p) {
  if (!p) return;
  if (!Array.isArray(p.personalBestSectors) || p.personalBestSectors.length !== 3) {
    p.personalBestSectors = [999, 999, 999];
  }
  if (!Array.isArray(p.lastSectorEval) || p.lastSectorEval.length !== 3) {
    p.lastSectorEval = [null, null, null];
  }
}

function recordQualiSectorSplit(q, p, sectorIdx, sectorSec) {
  if (!q || !p || sectorIdx < 0 || sectorIdx > 2 || typeof sectorSec !== 'number' || !Number.isFinite(sectorSec)) return;
  ensureQualiSectorTracking(q);
  ensureParticipantSectorTracking(p);
  if (!Array.isArray(p.lastSectors) || p.lastSectors.length !== 3) {
    p.lastSectors = [null, null, null];
  }

  const prevPersonalBest = p.personalBestSectors[sectorIdx] ?? 999;
  const improvedSelf = sectorSec <= prevPersonalBest + 0.0005;
  if (sectorSec < prevPersonalBest) {
    p.personalBestSectors[sectorIdx] = sectorSec;
  }

  p.lastSectors[sectorIdx] = sectorSec;
  p.lastSectorEval[sectorIdx] = improvedSelf ? 'pb' : 'slower';

  const prevOverall = q.overallBestSectors[sectorIdx] ?? 999;
  if (sectorSec < prevOverall) {
    q.overallBestSectors[sectorIdx] = sectorSec;
    q.overallBestSectorDriverIds[sectorIdx] = p.driverId;
  }
}

function getQualiSectorStatus(q, p, sectorIdx) {
  if (!p || !Array.isArray(p.lastSectors) || p.lastSectors[sectorIdx] == null) return null;
  const val = p.lastSectors[sectorIdx];
  const ovBest = q?.overallBestSectors?.[sectorIdx] ?? 999;
  const ovDrv = q?.overallBestSectorDriverIds?.[sectorIdx] || null;
  if ((ovDrv === p.driverId || val <= ovBest + 0.0005) && val <= ovBest + 0.001) {
    return 'purple';
  }
  if (p.lastSectorEval?.[sectorIdx] === 'pb') {
    return 'green';
  }
  return 'yellow';
}

function renderQualiSectorStripHtml(q, p) {
  const hasAnySector = Array.isArray(p?.lastSectors) && p.lastSectors.some(v => typeof v === 'number');
  if (!hasAnySector) {
    return `
      <div class="grid grid-cols-3 gap-1.5 text-[10px] font-mono-num">
        ${['S1', 'S2', 'S3'].map(lbl => `
          <div class="px-2 py-1 rounded-lg border bg-f1bg/80 border-f1border/60 text-slate-500 flex items-center justify-between">
            <span class="font-black">${lbl}</span>
            <span>--</span>
          </div>
        `).join('')}
      </div>
    `;
  }
  const clsMap = {
    purple: {
      box: 'bg-purple-600/35 border-purple-400 text-purple-100',
      label: 'text-purple-300',
      style: '',
      title: 'Miglior settore assoluto di tutti'
    },
    green: {
      box: 'bg-emerald-600/30 border-emerald-400 text-emerald-100',
      label: 'text-emerald-300',
      style: '',
      title: 'Migliora il proprio record personale'
    },
    yellow: {
      box: 'border text-yellow-400',
      label: 'text-yellow-500',
      style: 'background-color: rgba(133, 77, 14, 0.48); border-color: #a16207; color: #facc15;',
      title: 'Peggiora rispetto al proprio miglior settore'
    },
    pending: {
      box: 'bg-f1bg/80 border-f1border/60 text-slate-500',
      label: 'text-slate-500',
      style: '',
      title: 'Settore in corso'
    }
  };
  return `
    <div class="space-y-1">
      <div class="grid grid-cols-3 gap-1.5 text-[10px] font-mono-num">
        ${[0, 1, 2].map(idx => {
          const val = p.lastSectors[idx];
          const status = val != null ? getQualiSectorStatus(q, p, idx) : 'pending';
          const st = clsMap[status] || clsMap.pending;
          return `
            <div title="${st.title}" style="${st.style}" class="px-2 py-1 rounded-lg border flex items-center justify-between ${st.box}">
              <span class="font-black ${st.label}">S${idx + 1}</span>
              <span class="font-bold">${val != null ? `${val.toFixed(2)}s` : '--'}</span>
            </div>
          `;
        }).join('')}
      </div>
      <div class="flex items-center justify-end gap-2.5 text-[9px] text-slate-400 px-0.5">
        <span class="inline-flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-full bg-purple-400"></span>Miglior tutti</span>
        <span class="inline-flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>Migliora</span>
        <span class="inline-flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-full" style="background:#a16207"></span>Peggiora</span>
      </div>
    </div>
  `;
}

function renderQualiTimingMiniSectorsHtml(q, p) {
  if (!p?.isUser || !Array.isArray(p.lastSectors) || !p.lastSectors.some(v => typeof v === 'number')) {
    return '';
  }
  const colorMap = {
    purple: 'background-color: rgba(147, 51, 234, 0.42); border-color: #c084fc; color: #f3e8ff;',
    green: 'background-color: rgba(5, 150, 105, 0.35); border-color: #34d399; color: #d1fae5;',
    yellow: 'background-color: rgba(133, 77, 14, 0.55); border-color: #a16207; color: #facc15;',
    pending: 'background-color: rgba(15, 23, 42, 0.7); border-color: #334155; color: #64748b;'
  };
  return [0, 1, 2].map(idx => {
    const val = p.lastSectors[idx];
    const st = val != null ? getQualiSectorStatus(q, p, idx) : 'pending';
    return `<span style="${colorMap[st]}" class="inline-flex items-center justify-center px-1 py-0.5 rounded border text-[8px] font-mono-num font-black leading-none">S${idx + 1}</span>`;
  }).join('');
}

function chargeCrashRepairCost(teamId, driver, sessionLabel, reason, minCost = 1.2, maxCost = 2.8) {
  if (!gameState || !teamId) return 0;
  const tm = getTeam(teamId);
  if (!tm) return 0;
  const cost = Number((minCost + Math.random() * (maxCost - minCost)).toFixed(1));
  tm.budget = Number(Math.max(0, tm.budget - cost).toFixed(1));
  tm.capSpent = Number(((tm.capSpent || 0) + cost).toFixed(1));
  if (typeof recordTelemetryCrashCost === 'function') {
    recordTelemetryCrashCost(tm.id, driver, sessionLabel, reason, cost);
  }
  if (tm.id === gameState.userTeamId) {
    gameState.capSpent = Number(((gameState.capSpent || 0) + cost).toFixed(1));
    if (gameState.weekend) {
      gameState.weekend.weekendCrashRepairs = gameState.weekend.weekendCrashRepairs || [];
      gameState.weekend.weekendCrashRepairs.push({
        driverId: driver?.id || null,
        code: driver?.code || '---',
        name: driver?.name || '',
        session: sessionLabel,
        reason,
        cost
      });
    }
    gameState.newsFeed.unshift(`💸 RIPARAZIONI DANNI (-€${cost.toFixed(1)}M · Cassa & Cap): ${driver?.code || tm.short} (${sessionLabel} — ${reason})`);
    pushMediaQuote('Danni & Riparazioni', `Conto riparazioni di €${cost.toFixed(1)}M per ${tm.name} (${driver?.name || tm.short}): ${reason} in ${sessionLabel}.`);
  }
  return cost;
}

function computeCarPotentialExpectedPositions() {
  if (!gameState) return {};
  const list = (gameState.drivers || []).filter(d => d.teamId).map(d => {
    const tm = getTeam(d.teamId);
    const carNum = typeof getDriverAssignedCarNumber === 'function' ? getDriverAssignedCarNumber(d.id) : 1;
    const specs = typeof getCarSpecificTeamStats === 'function' ? getCarSpecificTeamStats(d.teamId, carNum) : tm;
    const carScore = (specs.aero + specs.pu + specs.chassis) / 3;
    return {
      driverId: d.id,
      score: carScore + (d.ovr || 80) * 0.04
    };
  }).sort((a, b) => b.score - a.score);
  const map = {};
  list.forEach((item, idx) => {
    map[item.driverId] = idx + 1;
  });
  return map;
}

function evaluatePostSessionDriverMoraleAndOvr(sessionType, entries, track) {
  if (!gameState || !Array.isArray(entries) || !entries.length) return;
  const expMap = computeCarPotentialExpectedPositions();
  const isRace = sessionType === 'race';
  const isQuali = sessionType === 'quali';
  const sessionTag = isQuali ? 'Q' : (isRace ? 'G' : 'S');

  entries.forEach(entry => {
    const drv = gameState.drivers.find(d => d.id === entry.driverId);
    if (!drv) return;
    const myPos = typeof entry.pos === 'number' ? entry.pos : 22;
    const expPos = expMap[drv.id] || 11;
    const mateEntry = entries.find(e => e.teamId === entry.teamId && e.driverId !== entry.driverId);
    const matePos = mateEntry ? (typeof mateEntry.pos === 'number' ? mateEntry.pos : 22) : myPos;
    const isMechDnf = !!entry.retired && !entry.accidentFault && !entry.dsqCompoundRule;
    const effectivePos = isMechDnf ? Math.min(myPos, expPos + 2) : myPos;

    // 1) Risultato rispetto al potenziale reale dell'auto (peso 60%)
    const carDiff = expPos - effectivePos;
    const carScore = Math.max(-6, Math.min(6, carDiff * 1.05));

    // 2) Risultato rispetto al compagno di squadra (peso 25%)
    const mateDiff = mateEntry ? (matePos - myPos) : 0;
    const mateScore = isMechDnf ? 0 : Math.max(-5, Math.min(5, mateDiff * 0.90));

    // 3) Errori o incidenti causati dal pilota (peso 15%)
    const errScore = (entry.accidentFault || entry.dsqCompoundRule)
      ? -5.0
      : (entry.seriousError ? -2.8 : 0.7);

    const tmObj = getTeam(drv.teamId);
    const isTopTeamSeat = !!tmObj && ((tmObj.objective || 6) <= 3 || (tmObj.prestige || 75) >= 90);

    const weighted = carScore * 0.60 + mateScore * 0.25 + errScore * 0.15;
    let rawDelta = isRace
      ? Math.max(-5, Math.min(5, Math.round(weighted)))
      : Math.max(-3, Math.min(3, Math.round(weighted * 0.65)));

    // Effetto pressione Top Team: in una scuderia da titolo i risultati sotto attese pesano di più sul morale
    if (isTopTeamSeat && !isMechDnf && rawDelta < 0 && (carDiff <= -3 || entry.accidentFault)) {
      rawDelta = Math.max(-7, Math.round(rawDelta * 1.35));
      if (isRace && myPos >= 8 && expPos <= 6 && rawDelta <= -4) {
        pushMediaQuote('Pressione Top Team', `🔥 Pressione alta su ${drv.name} in ${tmObj.name}: solo P${myPos} con una monoposto da vertice.`);
      }
    }

    const reasonParts = [];
    reasonParts.push(carDiff >= 2 ? `oltre il potenziale auto (P${myPos} vs atteso P${expPos})` : (carDiff <= -3 ? `sotto il potenziale auto (P${myPos} vs atteso P${expPos})` : `in linea col potenziale (P${myPos})`));
    if (mateEntry && !isMechDnf) {
      reasonParts.push(mateDiff > 0 ? `davanti al compagno (+${mateDiff})` : (mateDiff < 0 ? `dietro al compagno (${mateDiff})` : 'alla pari col compagno'));
    }
    if (entry.accidentFault) reasonParts.push('incidente causato');
    else if (isMechDnf) reasonParts.push('ritiro tecnico');
    else if (entry.seriousError) reasonParts.push('errore in pista');

    if (rawDelta !== 0) {
      adjustDriverMood(drv.id, rawDelta, `${isQuali ? 'Qualifiche' : 'GP'} ${track?.name || ''}: ${reasonParts.join(', ')}`);
    }
    if (isRace && typeof applyPostGpMoraleMeanReversion === 'function') {
      applyPostGpMoraleMeanReversion(drv, myPos, !!entry.retired);
    }

    // Aggiorna formStreak (ultimi 5 risultati rispetto alle aspettative)
    drv.formStreak = Array.isArray(drv.formStreak) ? drv.formStreak : [];
    const formGrade = (entry.accidentFault || entry.dsqCompoundRule || carDiff <= -3)
      ? 'down'
      : (carDiff >= 2 ? 'up' : 'eq');
    drv.formStreak.unshift({
      round: gameState.round,
      session: sessionTag,
      pos: myPos,
      expPos,
      delta: Math.round(carDiff),
      grade: formGrade
    });
    if (drv.formStreak.length > 5) drv.formStreak.length = 5;

    // Salva prestazione in Qualifica per integrarla nella valutazione completa del weekend domenicale
    if (isQuali) {
      drv._lastQualiPerf = {
        round: gameState.round,
        carDiff,
        mateDiff,
        accidentFault: !!entry.accidentFault
      };
    }

    // Crescita / Calo OVR dinamici basati su prestazioni in pista, auto, compagno, età e forza attuale
    if (isRace) {
      const curMorale = typeof getDriverMorale === 'function' ? getDriverMorale(drv) : (drv.morale ?? drv.mood ?? 65);
      if (curMorale < 35) {
        drv.lowMoraleStreak = (drv.lowMoraleStreak || 0) + 1;
      } else {
        drv.lowMoraleStreak = 0;
      }

      const age = drv.age || 25;
      const curOvr = Number(drv.ovr || 80);
      const cap = Math.min(99, Math.max(curOvr, drv.potential || curOvr));
      const currentFloat = typeof drv.ovrFloat === 'number' ? drv.ovrFloat : curOvr;
      const potGap = Math.max(0, cap - currentFloat);

      // Confronto pesato col compagno in base alla forza relativa del compagno
      const mateDriver = mateEntry ? gameState.drivers.find(d => d.id === mateEntry.driverId) : null;
      const mateOvrGap = mateDriver ? ((mateDriver.ovr || 80) - curOvr) : 0;
      const mateWeightBoost = mateDiff > 0
        ? (1 + Math.max(-0.20, Math.min(0.40, mateOvrGap * 0.04)))
        : (1 + Math.max(-0.20, Math.min(0.40, -mateOvrGap * 0.04)));
      const effectiveMateTerm = isMechDnf ? 0 : (Math.max(-5, Math.min(5, mateDiff * 0.55)) * mateWeightBoost);

      // Bonus risultato assoluto per evitare che chi vince sull'auto migliore abbia carDiff ~ 0
      const excellenceBonus = entry.retired
        ? 0
        : (myPos === 1 ? 2.1 : (myPos <= 3 ? 1.25 : (myPos <= 6 ? 0.55 : (myPos <= 10 && expPos >= 13 ? 0.5 : 0))));

      // Contributo della Qualifica del weekend
      const qPerf = (drv._lastQualiPerf && drv._lastQualiPerf.round === gameState.round) ? drv._lastQualiPerf : null;
      let qualiContribution = 0;
      if (qPerf) {
        qualiContribution = Math.max(-1.4, Math.min(1.4, qPerf.carDiff * 0.24 + qPerf.mateDiff * 0.14 - (qPerf.accidentFault ? 0.9 : 0)));
      }
      delete drv._lastQualiPerf;

      const faultPenalty = (entry.accidentFault || entry.dsqCompoundRule) ? -2.3 : (entry.seriousError ? -1.0 : 0);
      let perfScore = (carDiff * 0.60) + excellenceBonus + (effectiveMateTerm * 0.65) + qualiContribution + faultPenalty;
      if (isMechDnf) {
        // Un guasto tecnico (es. PU o cambio) non penalizza la valutazione del pilota
        perfScore = Math.max(0, perfScore);
      }
      perfScore = Number(Math.max(-6.5, Math.min(6.5, perfScore)).toFixed(2));

      // Sblocco potenziale dinamico (+1/+2) per talenti under 24 che sfondano il proprio tetto con prestazioni eccellenti
      if (age <= 24 && !entry.retired && !entry.accidentFault && !entry.dsqCompoundRule) {
        const canBreakthrough = cap < 97 && (drv.breakthroughPotentialGained || 0) < 2;
        if (canBreakthrough && perfScore >= 1.8 && currentFloat >= cap - 2.0) {
          drv.eliteBreakthroughStreak = (drv.eliteBreakthroughStreak || 0) + 1;
          if (drv.eliteBreakthroughStreak >= 5) {
            drv.potential = Math.min(97, (drv.potential || curOvr) + 1);
            drv.breakthroughPotentialGained = (drv.breakthroughPotentialGained || 0) + 1;
            drv.eliteBreakthroughStreak = 0;
            const btMsg = `🌟 SCOPERTA TALENTO: ${drv.name} (${drv.age} anni) supera ogni aspettativa e sblocca +1 Potenziale (nuovo tetto ${drv.potential})!`;
            gameState.newsFeed.unshift(btMsg);
            pushMediaQuote('Talenti & Crescita', btMsg);
          }
        } else if (perfScore < 0.5 && !isMechDnf) {
          drv.eliteBreakthroughStreak = Math.max(0, (drv.eliteBreakthroughStreak || 0) - 1);
        }
      }

      // Rendimenti decrescenti in base alla forza attuale (OVR) e alla vicinanza al potenziale
      const activeCap = Math.min(99, Math.max(curOvr, drv.potential || curOvr));
      const activePotGap = Math.max(0, activeCap - currentFloat);
      let ovrGrowMult = curOvr >= 92 ? 0.40 : (curOvr >= 88 ? 0.65 : (curOvr >= 84 ? 0.85 : 1.08));
      if (activePotGap < 1.5) {
        ovrGrowMult *= Math.max(0.35, activePotGap / 1.5);
      }
      const moralePosMult = curMorale >= 75 ? 1.15 : (curMorale >= 50 ? 0.90 : 0.55);
      const moraleNegMult = curMorale < 40 ? 1.25 : (curMorale >= 70 ? 0.80 : 1.0);

      let ovrDelta = 0;
      if (age <= 23) {
        // Giovani (18-23): alta reattività ai risultati in pista (possono salire forte ma anche frenare/calare se sbagliano spesso)
        if (perfScore >= 0.7 && currentFloat < activeCap) {
          const norm = Math.min(1, (perfScore - 0.5) / 4.5);
          ovrDelta = (0.045 + norm * 0.145) * ovrGrowMult * moralePosMult;
        } else if (!isMechDnf && perfScore <= -2.0) {
          const badNorm = Math.min(1, (Math.abs(perfScore) - 1.8) / 3.5);
          ovrDelta = -(0.03 + badNorm * 0.065) * moraleNegMult;
        }
      } else if (age <= 29) {
        // Pieno carriera (24-29): crescita e calo guidati direttamente dal confronto con macchina e compagno
        if (!isMechDnf && drv.lowMoraleStreak >= 3) {
          ovrDelta = -0.15 - Math.min(0.10, (35 - curMorale) * 0.005);
          if (drv.teamId === gameState.userTeamId || curOvr >= 86) {
            pushMediaQuote('Crisi Pilota', `📉 CROLLO DI RENDIMENTO per ${drv.name}: ${drv.lowMoraleStreak} GP di fila con morale critico (${curMorale}%), OVR in calo.`);
          }
        } else if (perfScore >= 1.1 && currentFloat < activeCap) {
          const norm = Math.min(1, (perfScore - 0.9) / 4.5);
          ovrDelta = (0.025 + norm * 0.085) * ovrGrowMult * moralePosMult;
        } else if (!isMechDnf && perfScore <= -1.6) {
          const badNorm = Math.min(1, (Math.abs(perfScore) - 1.4) / 3.8);
          ovrDelta = -(0.035 + badNorm * 0.095) * moraleNegMult;
        }
      } else if (age <= 32) {
        // Esperti (30-32): picco maturo — leggero guadagno solo su grandi exploit, calo se in flessione netta
        if (perfScore >= 2.2 && currentFloat < activeCap) {
          const norm = Math.min(1, (perfScore - 2.0) / 3.5);
          ovrDelta = (0.02 + norm * 0.035) * ovrGrowMult * moralePosMult;
        } else if (!isMechDnf && (drv.lowMoraleStreak >= 3 || curMorale < 35)) {
          ovrDelta = -0.14;
        } else if (!isMechDnf && perfScore <= -1.4) {
          const badNorm = Math.min(1, (Math.abs(perfScore) - 1.2) / 3.5);
          ovrDelta = -(0.03 + badNorm * 0.08) * moraleNegMult;
        }
      } else {
        // Veterani (33+): declino fisiologico legato all'età, fortemente frenabile con grandi prestazioni e focus fisico
        const baseDecline = age >= 40 ? -0.085 : (age >= 37 ? -0.065 : (age >= 34 ? -0.045 : -0.025));
        const hasPhysicalPrep = (typeof getActiveWeeklyFocus === 'function' && getActiveWeeklyFocus(drv) === 'physical') || (drv.trainingBoost || 0) > 0;
        let dec = baseDecline;
        if (perfScore >= 1.5 && curMorale >= 55) {
          dec *= hasPhysicalPrep ? 0.20 : 0.35;
        } else if (perfScore >= 0.3 && hasPhysicalPrep && curMorale >= 65) {
          dec *= 0.45;
        } else if (!isMechDnf && perfScore <= -1.5) {
          dec -= Math.min(0.11, (Math.abs(perfScore) - 1.2) * 0.025);
        }
        if (!isMechDnf && curMorale < 35) {
          dec -= 0.11;
        }
        ovrDelta = dec;
      }

      // Effetto pressione Top Team anche sull'OVR in caso di crollo prolungato
      if (ovrDelta < 0 && isTopTeamSeat && !isMechDnf && perfScore <= -1.6) {
        ovrDelta *= 1.25;
      }
      if (ovrDelta < 0 && drv.psychShield) {
        ovrDelta *= 0.50;
      }
      ovrDelta = Number(ovrDelta.toFixed(2));

      // Crescita/calo separati per Velocità (Pace), Costanza (Cons) e Gestione Gomme (TyreMgmt)
      if (ovrDelta !== 0 && typeof applyDriverAttributeDeltas === 'function') {
        const oldOvr = drv.ovr;
        let paceWeight = 1.0;
        let consWeight = 1.0;
        let tyreWeight = 1.0;

        if (ovrDelta > 0) {
          // Qualifica forte + Giro veloce premiano Pace
          const qualiPaceSignal = qPerf ? Math.max(-0.25, Math.min(0.45, qPerf.carDiff * 0.08 + qPerf.mateDiff * 0.06)) : 0;
          paceWeight = Math.max(0.65, 1.0 + qualiPaceSignal + (entry.hasFastestLap ? 0.25 : 0));
          // Gara pulita senza errori e rimonte premia Costanza
          const gridGain = (typeof entry.gridPos === 'number' && typeof entry.pos === 'number') ? (entry.gridPos - entry.pos) : 0;
          consWeight = Math.max(0.65, 1.0 + (!entry.seriousError && !entry.accidentFault ? 0.18 : -0.35) + (gridGain >= 3 ? 0.15 : 0));
          // Fine gara con usura gomme controllata premia TyreMgmt
          const wearEnd = typeof entry.tyreWearEnd === 'number' ? entry.tyreWearEnd : 55;
          const tyreSignal = !entry.retired ? (wearEnd <= 52 ? 0.30 : (wearEnd >= 78 ? -0.25 : 0.05)) : 0;
          tyreWeight = Math.max(0.60, 1.0 + tyreSignal);
        } else {
          // Calo mirato sull'aspetto dove il pilota ha faticato di più
          const badQuali = qPerf && (qPerf.carDiff <= -3 || qPerf.accidentFault);
          paceWeight = badQuali ? 1.25 : 0.85;
          consWeight = (entry.accidentFault || entry.seriousError) ? 1.35 : 0.90;
          const highWear = typeof entry.tyreWearEnd === 'number' && entry.tyreWearEnd >= 80;
          tyreWeight = highWear ? 1.25 : 0.85;
        }

        const wNorm = (paceWeight * 0.38 + consWeight * 0.34 + tyreWeight * 0.28) || 1.0;
        const paceDelta = Number((ovrDelta * (paceWeight / wNorm)).toFixed(2));
        const consDelta = Number((ovrDelta * (consWeight / wNorm)).toFixed(2));
        const tyreDelta = Number((ovrDelta * (tyreWeight / wNorm)).toFixed(2));

        const { intDiff, attrChanges } = applyDriverAttributeDeltas(drv, { paceDelta, consDelta, tyreDelta });
        if (drv.teamId === gameState.userTeamId && (intDiff !== 0 || Object.keys(attrChanges).length > 0)) {
          const parts = [];
          if (attrChanges.pace) parts.push(`Vel ${attrChanges.pace > 0 ? '+' : ''}${attrChanges.pace}`);
          if (attrChanges.cons) parts.push(`Cos ${attrChanges.cons > 0 ? '+' : ''}${attrChanges.cons}`);
          if (attrChanges.tyreMgmt) parts.push(`Gom ${attrChanges.tyreMgmt > 0 ? '+' : ''}${attrChanges.tyreMgmt}`);
          const attrNote = parts.length ? ` [${parts.join(', ')}]` : '';
          const arrow = (intDiff > 0 || (intDiff === 0 && ovrDelta > 0)) ? '📈' : '📉';
          const reasonHint = perfScore >= 1.2 ? 'ottime prestazioni' : (perfScore <= -1.4 ? 'rendimento sotto attese' : `Morale ${curMorale}%`);
          gameState.newsFeed.unshift(`${arrow} VALUTAZIONE ${drv.code}: Overall ${oldOvr} → ${drv.ovr}${attrNote} (${reasonHint}).`);
        }
      }
    }
  });
}

function computeQualiHotLapResult(p, track, isWet, qObj = null) {
  const w = gameState.weekend;
  const q = qObj || getActiveQualiContext().q;
  const drv = gameState.drivers.find(d => d.id === p.driverId);
  const tm = getTeam(p.teamId);
  const conf = getDriverWeekendSetupConf(p.driverId, w);

  const grip = q?.trackGrip ?? (isWet ? 45 : 75);
  const gripTimePenalty = Number((((100 - grip) / 100) * 1.35).toFixed(3));
  const lowGripErrorBonus = grip < 66 ? ((66 - grip) / 100) * 0.10 : 0;

  const comp = TYRE_COMPOUNDS[p.tyre] || TYRE_COMPOUNDS.S;
  const weatherMismatchPen = (isWet && comp.wet === 0) ? 9.5 : ((!isWet && comp.wet > 0) ? 5.5 : 0);

  const riskCfg = {
    safe: { paceGain: 0.25, errorChance: 0.006 },
    balanced: { paceGain: 0.0, errorChance: 0.018 },
    push: { paceGain: -0.34, errorChance: 0.039 }
  }[p.risk || 'balanced'];

  const moodMeta = getMoodMeta(typeof getDriverMorale === 'function' ? getDriverMorale(drv) : (drv?.mood ?? 65));
  const traitMod = (drv?.trait === 'attacker' ? -0.012 : (drv?.trait === 'hothead' ? 0.022 : 0)) * 0.70;
  const consFactor = Math.max(0.42, 1.0 - Math.max(0, (drv?.cons ?? 82) - 82) * 0.032);
  const totalErrorProb = Math.max(0.0035, (riskCfg.errorChance * consFactor + traitMod + lowGripErrorBonus * (isWet ? 0.63 : 0.28)) * (1 + (moodMeta.errorRiskAdd || 0)));
  const errorRoll = Math.random();
  let errorPenalty = 0;
  let errorMsg = '';
  let heavyCrash = false;
  let minorError = false;

  if (errorRoll < totalErrorProb) {
    if (Math.random() < (p.risk === 'push' ? 0.20 : 0.09)) {
      heavyCrash = true;
      errorPenalty = 4.4;
      errorMsg = grip < 68 ? '💥 Contatto/Testacoda grave su asfalto scivoloso!' : '💥 Contatto alle barriere! Giro rovinato e danni';
    } else {
      minorError = true;
      errorPenalty = 0.75 + Math.random() * 0.75;
      errorMsg = grip < 68
        ? `⚠️ Poco grip (${Math.round(grip)}%): bloccaggio (+${errorPenalty.toFixed(2)}s)`
        : `⚠️ Bloccaggio/Track limits (+${errorPenalty.toFixed(2)}s)`;
    }
  }

  const sessionMode = q?.isSprint ? 'sprint_quali' : 'quali';
  const trackBase = typeof computeTrackBaseLapSec === 'function' ? computeTrackBaseLapSec(track) : (track.baseLap || 85.0);
  const score = computeCarPaceScore(drv, tm, track, conf, isWet, sessionMode);
  const qualiVariance = isWet ? (Math.random() * 0.26 - 0.13) : (Math.random() * 0.10 - 0.05);
  const rawLap = trackBase - (score - 82) * 0.175 + (comp.paceBonus * 0.65) + riskCfg.paceGain + gripTimePenalty + weatherMismatchPen + errorPenalty + qualiVariance;
  const lapSec = Math.max(58.0, Number(rawLap.toFixed(3)));
  const carNum = typeof getDriverAssignedCarNumber === 'function' ? getDriverAssignedCarNumber(drv?.id) : 1;
  const carSpecs = typeof getCarSpecificTeamStats === 'function' ? getCarSpecificTeamStats(tm?.id, carNum) : tm;
  const sectors = typeof computeSectorSplits === 'function'
    ? computeSectorSplits(lapSec, track.sectorsPct, carSpecs, track)
    : [Number((lapSec * 0.33).toFixed(3)), Number((lapSec * 0.34).toFixed(3)), Number((lapSec * 0.33).toFixed(3))];
  return {
    lapSec,
    sectors,
    errorMsg,
    heavyCrash,
    minorError
  };
}

function tickLiveQualifying(dtSec) {
  const { q, stages } = getActiveQualiContext();
  if (!q || q.paused || q.stageFinished || q.allFinished) return;

  const track = CALENDAR_2026[gameState.round - 1] || CALENDAR_2026[0];
  const simDelta = dtSec * (q.speed || 1) * 9.5;
  q.timeLeftSec = Math.max(0, q.timeLeftSec - simDelta);

  const activeList = q.participants.filter(p => !p.eliminatedIn);
  const stageObj = stages[q.stageIndex] || stages[0];
  const elapsedInStage = stageObj.durationSec - q.timeLeftSec;
  const hotlapCars = activeList.filter(p => p.status === 'hotlap').length;
  const cruisingCars = activeList.filter(p => p.status === 'outlap' || p.status === 'inlap').length;
  const carsOnTrack = hotlapCars + cruisingCars;
  const trafficLoad = hotlapCars * 1.25 + cruisingCars * 0.75;
  const curGrip = Number(q.trackGrip ?? (q.isWet ? 44 : 60));
  if (q.isWet) {
    if (carsOnTrack > 0) {
      q.trackGrip = Math.min(66, Number((curGrip + simDelta * trafficLoad * 0.0012).toFixed(3)));
    } else {
      q.trackGrip = Math.max(36, Number((curGrip - simDelta * 0.0038).toFixed(3)));
    }
  } else {
    if (carsOnTrack > 0) {
      q.trackGrip = Math.min(100, Number((curGrip + simDelta * trafficLoad * 0.0023).toFixed(3)));
    } else {
      q.trackGrip = Math.max(50, Number((curGrip - simDelta * 0.0016).toFixed(3)));
    }
  }

  const minReleaseLeft = q.isSprint ? 105 : 130;
  const pushWindowLeft = q.isSprint ? 240 : 320;
  const maxAiRuns = q.isSprint ? (q.stageIndex === 2 ? 1 : 2) : 2;

  const trackBase = typeof computeTrackBaseLapSec === 'function' ? computeTrackBaseLapSec(track) : (track.baseLap || 85.0);
  const sPcts = Array.isArray(track.sectorsPct) && track.sectorsPct.length === 3 ? track.sectorsPct : [0.33, 0.34, 0.33];
  const s1Boundary = sPcts[0];
  const s2Boundary = sPcts[0] + sPcts[1];

  activeList.forEach((p, idx) => {
    if (!p.isUser && p.status === 'pit' && q.timeLeftSec > minReleaseLeft && elapsedInStage >= p.nextAiReleaseSec && p.runsDone < maxAiRuns) {
      p.tyre = q.isWet ? 'I' : (stageObj.mandatoryDryTyre || 'S');
      p.risk = q.timeLeftSec < pushWindowLeft ? 'push' : 'balanced';
      p.status = 'outlap';
      p.pitProgress = 0.85;
      p.trackProgress = 0;
      p.expectedLapSec = trackBase + 6.0;
      p.nextAiReleaseSec = elapsedInStage + (q.isSprint ? 260 : 420) + (idx % 5) * 16;
    }

    if (p.status === 'outlap' || p.status === 'hotlap' || p.status === 'inlap') {
      const lapDuration = Math.max(55, p.expectedLapSec || trackBase);
      p.trackProgress += simDelta / lapDuration;

      if (p.status === 'hotlap') {
        if (!p.pendingHotlap) {
          p.pendingHotlap = computeQualiHotLapResult(p, track, q.isWet, q);
          p.expectedLapSec = p.pendingHotlap.lapSec;
          p.hotlapSectorStage = 0;
        }
        if (p.hotlapSectorStage === 0 && p.trackProgress >= s1Boundary) {
          p.lastSectors = [null, null, null];
          p.lastSectorEval = [null, null, null];
          recordQualiSectorSplit(q, p, 0, p.pendingHotlap.sectors[0]);
          p.hotlapSectorStage = 1;
        }
        if (p.hotlapSectorStage <= 1 && p.trackProgress >= s2Boundary) {
          recordQualiSectorSplit(q, p, 1, p.pendingHotlap.sectors[1]);
          p.hotlapSectorStage = 2;
        }
      }

      if (p.trackProgress >= 1.0) {
        p.trackProgress -= 1.0;
        if (p.status === 'outlap') {
          p.status = 'hotlap';
          p.pendingHotlap = computeQualiHotLapResult(p, track, q.isWet, q);
          p.expectedLapSec = p.pendingHotlap.lapSec;
          p.hotlapSectorStage = 0;
          if (p.isUser) q.events.unshift(`⏱️ ${p.code} lancia il giro veloce (${p.tyre} • ${p.risk})!`);
        } else if (p.status === 'hotlap') {
          const res = p.pendingHotlap || computeQualiHotLapResult(p, track, q.isWet, q);
          if ((p.hotlapSectorStage || 0) === 0) {
            p.lastSectors = [null, null, null];
            p.lastSectorEval = [null, null, null];
            recordQualiSectorSplit(q, p, 0, res.sectors[0]);
          }
          if ((p.hotlapSectorStage || 0) <= 1) {
            recordQualiSectorSplit(q, p, 1, res.sectors[1]);
          }
          recordQualiSectorSplit(q, p, 2, res.sectors[2]);
          p.pendingHotlap = null;
          p.hotlapSectorStage = 0;

          p.runsDone += 1;
          p.lastErrorNote = res.errorMsg;
          if (res.minorError) p.seriousError = true;
          if (res.heavyCrash) {
            p.accidentFault = true;
            if (!p.crashCharged) {
              p.crashCharged = true;
              const drvObj = gameState.drivers.find(d => d.id === p.driverId);
              const cost = chargeCrashRepairCost(p.teamId, drvObj, q.isSprint ? 'Qualifica Sprint' : 'Qualifiche', 'Uscita/contatto in qualifica', 1.2, 2.3);
              if (p.isUser && cost > 0) {
                q.events.unshift(`💸 ${p.code}: danni in qualifica (-€${cost.toFixed(1)}M Cassa/Cap)!`);
              }
            }
          }
          if (res.lapSec < p.bestLapSec) {
            p.bestLapSec = res.lapSec;
            p.bestLapTyre = p.tyre;
            p.bestSectors = [...res.sectors];
          }
          if (res.errorMsg) {
            q.events.unshift(`${p.code}: ${formatLapTime(res.lapSec)} — ${res.errorMsg}`);
          } else if (p.isUser || res.lapSec <= getSortedQualiActive(q)[0]?.bestLapSec) {
            q.events.unshift(`⚡ ${p.code} chiude in ${formatLapTime(res.lapSec)} (${p.tyre})`);
          }
          p.status = 'inlap';
          p.expectedLapSec = trackBase + 8.0;
        } else if (p.status === 'inlap') {
          p.status = 'pit';
          p.trackProgress = 0;
          p.pitProgress = 0.25 + ((idx % 10) * 0.05);
          if (p.isUser) q.events.unshift(`BOX ${p.code}: rientrato in pit-lane.`);
        }
      }
    }
  });

  if (q.timeLeftSec <= 0) {
    finishCurrentQualiStage();
  }
}

function getSortedQualiActive(q) {
  return q.participants
    .filter(p => !p.eliminatedIn)
    .sort((a, b) => a.bestLapSec - b.bestLapSec);
}

function skipToEndOfCurrentQualiStage() {
  const { q, stages } = getActiveQualiContext();
  const track = CALENDAR_2026[gameState.round - 1] || CALENDAR_2026[0];
  if (!q || q.stageFinished) return;
  if (typeof getWeekendSessionDateGate === 'function') {
    const gate = getWeekendSessionDateGate(gameState.weekend);
    if (gate.isLocked) {
      showToast(`🔒 ${gate.sessionLabel} disponibile da ${gate.shortDateLabel}!`, 'danger');
      return;
    }
  }
  const stageObj = stages[q.stageIndex] || stages[0];
  const maxAiRunsSkip = q.isSprint ? (q.stageIndex === 2 ? 1 : 2) : 2;
  const activeRemaining = q.participants.filter(p => !p.eliminatedIn);
  const carsOutNow = activeRemaining.filter(p => p.status !== 'pit').length;
  const pendingAiRuns = activeRemaining.reduce((acc, p) => {
    if (p.isUser) return acc + (p.status !== 'pit' ? 1 : 0);
    return acc + Math.max(0, maxAiRunsSkip - (p.runsDone || 0));
  }, 0);
  const effectiveTraffic = Math.min(activeRemaining.length, Math.max(carsOutNow, pendingAiRuns * 0.45));
  const simRemaining = Math.max(0, q.timeLeftSec || 0);
  const curGripSkip = Number(q.trackGrip ?? (q.isWet ? 44 : 60));
  if (q.isWet) {
    const delta = effectiveTraffic > 0
      ? simRemaining * effectiveTraffic * 0.00055
      : -simRemaining * 0.0020;
    q.trackGrip = Math.max(36, Math.min(66, Number((curGripSkip + delta).toFixed(3))));
  } else {
    const delta = effectiveTraffic > 0
      ? simRemaining * effectiveTraffic * 0.00115
      : -simRemaining * 0.0010;
    q.trackGrip = Math.max(50, Math.min(100, Number((curGripSkip + delta).toFixed(3))));
  }
  q.participants.filter(p => !p.eliminatedIn).forEach(p => {
    if (p.bestLapSec >= 900 || p.status !== 'pit') {
      if (!p.isUser) {
        p.tyre = q.isWet ? 'I' : (stageObj.mandatoryDryTyre || 'S');
        p.risk = 'push';
      } else if (q.isSprint && !q.isWet && stageObj.mandatoryDryTyre) {
        p.tyre = stageObj.mandatoryDryTyre;
      }
      const res = (p.status === 'hotlap' && p.pendingHotlap)
        ? p.pendingHotlap
        : computeQualiHotLapResult(p, track, q.isWet, q);
      const startStage = (p.status === 'hotlap' && p.pendingHotlap) ? (p.hotlapSectorStage || 0) : 0;
      if (startStage === 0) {
        p.lastSectors = [null, null, null];
        p.lastSectorEval = [null, null, null];
      }
      for (let s = startStage; s < 3; s++) {
        recordQualiSectorSplit(q, p, s, res.sectors[s]);
      }
      if (res.lapSec < p.bestLapSec) {
        p.bestLapSec = res.lapSec;
        p.bestLapTyre = p.tyre;
        p.bestSectors = [...res.sectors];
      }
      if (res.minorError) p.seriousError = true;
      if (res.heavyCrash) {
        p.accidentFault = true;
        if (!p.crashCharged) {
          p.crashCharged = true;
          const drvObj = gameState.drivers.find(d => d.id === p.driverId);
          chargeCrashRepairCost(p.teamId, drvObj, q.isSprint ? 'Qualifica Sprint' : 'Qualifiche', 'Uscita/contatto in qualifica', 1.2, 2.3);
        }
      }
      p.lastErrorNote = res.errorMsg;
    }
    p.pendingHotlap = null;
    p.hotlapSectorStage = 0;
    p.status = 'pit';
    p.trackProgress = 0;
  });

  q.timeLeftSec = 0;
  finishCurrentQualiStage();
  saveGame();
  renderApp();
}

function finishCurrentQualiStage() {
  const { q, stages } = getActiveQualiContext();
  if (!q || q.stageFinished) return;
  const stageObj = stages[q.stageIndex] || stages[0];
  const sortedActive = getSortedQualiActive(q);

  sortedActive.forEach((p, idx) => {
    p.status = 'pit';
    p.trackProgress = 0;
    if (idx >= stageObj.advanceCount) {
      p.eliminatedIn = stageObj.label;
      p.finalGridPos = idx + 1;
    }
  });

  q.stageFinished = true;
  q.paused = true;

  if (q.stageIndex >= stages.length - 1) {
    sortedActive.forEach((p, idx) => {
      p.finalGridPos = idx + 1;
    });
    const rawOrder = [...q.participants]
      .sort((a, b) => (a.finalGridPos || 99) - (b.finalGridPos || 99))
      .map((p, idx) => {
        const gridPenalty = !q.isSprint && typeof getDriverCarWearState === 'function'
          ? (getDriverCarWearState(p.driverId).pendingGridPenalty || 0)
          : 0;
        return {
          qualPos: idx + 1,
          gridPenalty,
          driverId: p.driverId,
          name: p.name,
          code: p.code,
          teamId: p.teamId,
          teamName: p.teamName,
          teamColor: p.teamColor,
          isUser: p.isUser,
          tyre: p.bestLapTyre || p.tyre,
          bestLap: p.bestLapSec < 900 ? p.bestLapSec : ((typeof computeTrackBaseLapSec === 'function' ? computeTrackBaseLapSec(CALENDAR_2026[gameState.round - 1]) : (CALENDAR_2026[gameState.round - 1]?.baseLap || 85)) + 3.0)
        };
      });

    if (!q.isSprint) {
      rawOrder.sort((a, b) => (a.qualPos + a.gridPenalty) - (b.qualPos + b.gridPenalty) || a.gridPenalty - b.gridPenalty || a.qualPos - b.qualPos);
    }
    const fullGrid = rawOrder.map((entry, idx) => ({
      ...entry,
      gridPos: idx + 1
    }));

    q.grid = fullGrid;
    q.poleLap = rawOrder.find(x => x.qualPos === 1)?.bestLap || fullGrid[0]?.bestLap;
    q.allFinished = true;
    if (!q.isSprint) {
      const penalized = fullGrid.filter(g => g.gridPenalty > 0);
      if (penalized.length) {
        q.events.unshift(`⚖️ Penalità PU/Cambio applicate in griglia: ${penalized.map(g => `${g.code} +${g.gridPenalty}→P${g.gridPos}`).join(', ')}.`);
      }
      const pMap = {};
      q.participants.forEach(p => { pMap[p.driverId] = p; });
      const trackNow = CALENDAR_2026[gameState.round - 1] || CALENDAR_2026[0];
      evaluatePostSessionDriverMoraleAndOvr('quali', fullGrid.map(g => ({
        driverId: g.driverId,
        teamId: g.teamId,
        pos: g.qualPos,
        accidentFault: !!pMap[g.driverId]?.accidentFault,
        seriousError: !!pMap[g.driverId]?.seriousError
      })), trackNow);
      generatePostSessionPress('quali', { gridOrder: fullGrid });
      if (typeof recordTelemetryQualiSession === 'function') {
        recordTelemetryQualiSession(q);
      }
      if (typeof recordCareerQualiResults === 'function') {
        recordCareerQualiResults(q);
      }
      q.events.unshift(`🏁 Fine Q3! Pole Position per ${fullGrid[0]?.name} (P1 al via).`);
    } else {
      pushMediaQuote('Stampa Sprint', `Sprint Pole a ${CALENDAR_2026[gameState.round - 1]?.name || ''} per ${fullGrid[0]?.name} (${formatLapTime(fullGrid[0]?.bestLap)})!`);
      q.events.unshift(`⚡ Fine SQ3! Sprint Pole per ${fullGrid[0]?.name} (${formatLapTime(fullGrid[0]?.bestLap)}).`);
    }
  } else {
    q.events.unshift(`🏁 Fine ${stageObj.label}! Eliminati i piloti dalla P${stageObj.advanceCount + 1} in giù.`);
  }
}

function advanceToNextQualiStage() {
  const { q, stages } = getActiveQualiContext();
  if (!q) return;
  const track = CALENDAR_2026[gameState.round - 1] || CALENDAR_2026[0];

  if (q.allFinished) {
    if (q.isSprint) {
      const { sat } = getRoundWeekendDates(gameState.round, gameState.season);
      gameState.weekend.sprintStrategy = createDefaultSprintStrategy(track, q.grid || [], !!q.isWet);
      gameState.weekend.phase = 'sprint_strategy';
      if ((gameState.currentDate || '2026-02-23') < sat) {
        showToast(`📅 Gara Sprint pronta: disponibile da ${formatShortDateIT(sat)}.`, 'info');
      } else {
        showToast(`📅 Sabato ${formatCareerDateIT(gameState.currentDate)}: preparazione Gara Sprint!`, 'info');
      }
    } else {
      ensurePreRaceStrategy(track);
      gameState.weekend.phase = 'strategy';
    }
    saveGame();
    renderApp();
    return;
  }

  q.stageIndex += 1;
  const nextStage = stages[q.stageIndex] || stages[0];
  q.stageLabel = nextStage.label;
  q.timeLeftSec = nextStage.durationSec;
  q.stageFinished = false;
  q.paused = false;

  q.overallBestSectors = [999, 999, 999];
  q.overallBestSectorDriverIds = [null, null, null];

  q.participants.filter(p => !p.eliminatedIn).forEach((p, idx) => {
    p.bestLapSec = 999;
    p.bestLapTyre = null;
    p.lastSectors = null;
    p.bestSectors = null;
    p.personalBestSectors = [999, 999, 999];
    p.lastSectorEval = [null, null, null];
    p.pendingHotlap = null;
    p.hotlapSectorStage = 0;
    p.status = 'pit';
    p.trackProgress = 0;
    p.runsDone = 0;
    p.lastErrorNote = '';
    if (q.isSprint && !q.isWet && nextStage.mandatoryDryTyre) {
      p.tyre = nextStage.mandatoryDryTyre;
    }
    p.nextAiReleaseSec = (q.isSprint ? 20 : 35) + idx * (q.isSprint ? 16 : 25);
  });

  q.events.unshift(`🟢 Semaforo verde per ${nextStage.label} (${Math.round(nextStage.durationSec / 60)} min)${q.isSprint && !q.isWet ? ` • Gomma ${nextStage.mandatoryDryTyre}` : ''}!`);
  saveGame();
  renderApp();
}

// =========================================================
// STRATEGIA PRE-GARA & IN GARA (1, 2 O 3 STINT)
// =========================================================
function setPreRaceChoice(slotKey, field, val) {
  const w = gameState.weekend;
  const track = CALENDAR_2026[gameState.round - 1] || CALENDAR_2026[0];
  if (!w) return;
  const strat = ensurePreRaceStrategy(track);
  const st = strat[slotKey];
  if (!st) return;

  const maxLap = Math.max(10, track.laps);
  if (field === 'stints') {
    st.stints = Math.max(1, Math.min(3, Number(val) || 2));
  } else if (field === 'pit1Lap') {
    const parsed = parseInt(val, 10);
    if (isNaN(parsed)) return;
    st.pit1Lap = Math.max(3, Math.min(maxLap - 3, parsed));
  } else if (field === 'pit2Lap') {
    const parsed = parseInt(val, 10);
    if (isNaN(parsed)) return;
    st.pit2Lap = Math.max(Math.min(maxLap - 2, st.pit1Lap + 3), Math.min(maxLap - 2, parsed));
  } else {
    st[field] = val;
  }

  if (st.pit2Lap < st.pit1Lap + 3) {
    st.pit2Lap = Math.min(maxLap - 2, st.pit1Lap + 3);
  }

  // Se siamo in pausa strategica durante la gara, aggiorna in tempo reale la monoposto
  if (w.race && w.race.cars) {
    const uDrivers = getUserDrivers();
    const targetDrv = slotKey === 'd1' ? uDrivers[0] : uDrivers[1];
    const car = w.race.cars.find(c => c.driverId === targetDrv?.id);
    if (car && !car.retired) {
      car.plannedStops = st.stints - 1;
      car.pit1Lap = st.pit1Lap;
      car.pit1Tyre = st.pit1Tyre;
      car.pit2Lap = st.pit2Lap;
      car.pit2Tyre = st.pit2Tyre;
      car.pushMode = st.push;
    }
  }

  saveGame();
  renderApp();
}

function stepPreRacePitLap(slotKey, field, delta) {
  const w = gameState.weekend;
  const track = CALENDAR_2026[gameState.round - 1] || CALENDAR_2026[0];
  if (!w) return;
  const strat = ensurePreRaceStrategy(track);
  const st = strat[slotKey];
  if (!st) return;
  const cur = Number(st[field] || 15);
  setPreRaceChoice(slotKey, field, cur + delta);
}

function toggleLiveRaceStrategyModal(openState) {
  const race = gameState.weekend?.race;
  const track = CALENDAR_2026[gameState.round - 1] || CALENDAR_2026[0];
  if (!race) return;
  ensurePreRaceStrategy(track);
  race.strategyOpen = openState;
  if (openState) {
    race.paused = true;
  }
  saveGame();
  renderApp();
}

// =========================================================
// MOTORE GARA FLUIDO (GARA SPRINT LIVE & GRAN PREMIO LIVE)
// =========================================================
function getActiveRaceContext() {
  const w = gameState?.weekend;
  if (!w) return null;
  if (w.phase === 'sprint_race') return w.sprintRace;
  return w.race;
}

function buildRaceWeatherPlan(track, initialWet, totalLaps, isSprint = false) {
  const rainProb = Math.min(0.68, (track?.rainChance || 0.1) * (isSprint ? 0.95 : 1.15));
  if (initialWet) {
    const heavy = Math.random() < 0.35;
    if (Math.random() < 0.48 && totalLaps >= 16) {
      const endLap = Math.max(6, Math.round(totalLaps * (0.42 + Math.random() * 0.28)));
      return { type: 'rain_clearing', changeLap: 0, endLap, heavy, rainProbPct: Math.round(rainProb * 100) };
    }
    return { type: 'steady_wet', changeLap: 0, endLap: 999, heavy, rainProbPct: Math.round(rainProb * 100) };
  }

  if (Math.random() < rainProb && totalLaps >= 16) {
    const changeLap = Math.max(4, Math.min(totalLaps - 5, Math.round(totalLaps * (0.28 + Math.random() * 0.36))));
    const duration = isSprint ? (5 + Math.floor(Math.random() * 6)) : (7 + Math.floor(Math.random() * 11));
    const endLap = changeLap + duration < totalLaps - 3 ? changeLap + duration : 999;
    return { type: 'rain_coming', changeLap, endLap, heavy: Math.random() < 0.34, rainProbPct: Math.round(rainProb * 100) };
  }

  return { type: 'steady_dry', changeLap: 999, endLap: 999, heavy: false, rainProbPct: Math.round(rainProb * 100) };
}

function ensurePreRaceWeatherPlan(track, isSprint = false) {
  const w = gameState?.weekend;
  if (!w) return buildRaceWeatherPlan(track, false, track?.laps || 56, isSprint);
  const key = isSprint ? 'sprintWeatherPlan' : 'raceWeatherPlan';
  const totalLaps = isSprint ? getSprintLaps(track) : (track?.laps || 56);
  const qualiWet = isSprint ? !!w.sprintQuali?.isWet : !!w.quali?.isWet;
  if (!w[key]) {
    const startWet = qualiWet
      ? (Math.random() < 0.78)
      : (Math.random() < Math.min(0.32, (track?.rainChance || 0.1) * 0.45));
    w[key] = buildRaceWeatherPlan(track, startWet, totalLaps, isSprint);
  }
  return w[key];
}

function getPreRaceWeatherForecastSummary(plan, totalLaps, isSprint = false) {
  const wp = plan || { type: 'steady_dry', changeLap: 999, endLap: 999, heavy: false, rainProbPct: 10 };
  if (wp.type === 'steady_wet') {
    return {
      startLabel: wp.heavy ? '⛈️ Pioggia forte' : '🌧️ Bagnato',
      midLabel: wp.heavy ? '⛈️ Pioggia forte' : '🌧️ Pioggia costante',
      endLabel: '🌧️ Finale bagnato',
      headline: `Pioggia persistente attesa per tutta la ${isSprint ? 'Sprint' : 'gara'} (${wp.heavy ? 'rischio Full Wet' : 'finestra Intermedie'}).`,
      tone: 'text-sky-300',
      borderTone: 'border-sky-500/50 bg-sky-950/30'
    };
  }
  if (wp.type === 'rain_clearing') {
    return {
      startLabel: wp.heavy ? '⛈️ Partenza bagnata' : '🌧️ Partenza bagnata',
      midLabel: wp.endLap <= Math.round(totalLaps * 0.55) ? `🌤️ Schiarita ~G${wp.endLap}` : '🌦️ Pioggia leggera',
      endLabel: '☀️ Pista in asciugatura',
      headline: `Partenza su pista bagnata, schiarita attesa intorno al giro ${wp.endLap}: possibile passaggio a Slick!`,
      tone: 'text-amber-300',
      borderTone: 'border-amber-500/50 bg-amber-950/30'
    };
  }
  if (wp.type === 'rain_coming') {
    const endTxt = wp.endLap < totalLaps ? ` fino a ~G${wp.endLap}` : ' fino al traguardo';
    return {
      startLabel: '☀️ Partenza asciutta',
      midLabel: `${wp.heavy ? '⛈️' : '🌧️'} Rovescio ~G${wp.changeLap}`,
      endLabel: wp.endLap < totalLaps ? '🌤️ Ritorno asciutto' : '🌧️ Finale bagnato',
      headline: `Radar Meteo: ${wp.heavy ? 'temporale forte' : 'pioggia'} probabile attorno al giro ${wp.changeLap}${endTxt} (affidabilità ~85%).`,
      tone: 'text-amber-300',
      borderTone: 'border-amber-500/50 bg-amber-950/30'
    };
  }
  return {
    startLabel: '☀️ Asciutto',
    midLabel: '☀️ Sereno',
    endLabel: '☀️ Asciutto',
    headline: `Previsione serena e stabile su tutta la durata (${wp.rainProbPct || 5}% rischio pioggia marginale).`,
    tone: 'text-emerald-300',
    borderTone: 'border-emerald-500/40 bg-emerald-950/20'
  };
}

function getRaceWeatherRadar(race) {
  if (!race) return { label: 'Sereno', detail: 'Meteo stabile', tone: 'text-slate-300' };
  const wp = race.weatherPlan || { type: 'steady_dry', changeLap: 999, endLap: 999, heavy: false };
  const lap = race.currentLap || 0;
  const total = race.totalLaps || 56;
  const wetness = Math.round(race.trackWetness ?? (race.isWet ? 45 : 0));
  const rainInt = race.rainIntensity ?? (race.isWet ? (wp.heavy ? 2 : 1) : 0);

  if (rainInt > 0) {
    const zoneHint = wetness >= 62 ? 'zona Full Wet (W)' : (wetness >= 20 ? 'zona Intermedie (I)' : 'asfalto umido, Slick ancora veloci');
    if (wp.endLap < total && lap < wp.endLap) {
      const inLaps = Math.max(1, wp.endLap - lap);
      return {
        label: rainInt === 2 ? 'Pioggia Forte' : 'Pioggia',
        detail: `Schiarita tra ~${inLaps}g (G${wp.endLap}) · Acqua ${wetness}% (${zoneHint})`,
        tone: 'text-sky-300'
      };
    }
    return {
      label: rainInt === 2 ? 'Pioggia Forte' : 'Pioggia',
      detail: `Pioggia continua · Acqua ${wetness}% (${zoneHint})`,
      tone: 'text-sky-300'
    };
  }

  if (wetness > 2) {
    return {
      label: wetness >= 20 ? 'In Asciugatura' : 'Umido',
      detail: wetness >= 20
        ? `Pista in asciugatura (${wetness}% acqua): crossover Slick vicino (<20%)`
        : `Traiettoria quasi asciutta (${wetness}% acqua): Slick già vantaggiose!`,
      tone: 'text-amber-300'
    };
  }

  if (wp.type === 'rain_coming' && lap < wp.changeLap) {
    const inLaps = Math.max(1, wp.changeLap - lap);
    const windowEnd = wp.endLap < total ? `–G${wp.endLap}` : '+';
    return {
      label: 'Asciutto',
      detail: `Radar: pioggia tra ~${inLaps} giri (G${wp.changeLap}${windowEnd})`,
      tone: 'text-amber-300'
    };
  }

  return {
    label: 'Asciutto',
    detail: 'Cielo stabile · 0% acqua in pista',
    tone: 'text-emerald-300'
  };
}

function startLiveSprintRace() {
  const w = gameState.weekend;
  const { sat } = getRoundWeekendDates(gameState.round, gameState.season);
  if ((gameState.currentDate || '2026-02-23') < sat) {
    showToast(`🔒 Gara Sprint disponibile da ${formatShortDateIT(sat)}!`, 'danger');
    return;
  }
  const track = CALENDAR_2026[gameState.round - 1] || CALENDAR_2026[0];
  const uDrivers = getUserDrivers();
  const baseGrid = w.sprintQuali?.grid || buildGridFromQuali(track, false);
  const strat = ensureSprintStrategy(track);
  const sprintLaps = getSprintLaps(track);
  const weatherPlan = ensurePreRaceWeatherPlan(track, true);
  const isWet = isWeatherPlanWetAtStart(weatherPlan, !!w.sprintQuali?.isWet);
  const initRainIntensity = isWet ? (weatherPlan.heavy ? 2 : 1) : 0;
  const initWetness = isWet ? (weatherPlan.heavy ? 66 : 36) : 0;
  const prevSqGrip = Number(w.sprintQuali?.trackGrip ?? 68);
  const initGrip = isWet
    ? (w.sprintQuali?.isWet ? prevSqGrip : 46)
    : (w.sprintQuali?.isWet ? 62 : prevSqGrip);

  const trackBase = typeof computeTrackBaseLapSec === 'function' ? computeTrackBaseLapSec(track) : (track.baseLap || 85.0);
  const cars = baseGrid.map((g, idx) => {
    const drv = gameState.drivers.find(d => d.id === g.driverId);
    const tm = getTeam(g.teamId);
    const isD1 = drv?.id === uDrivers[0]?.id;
    const isD2 = drv?.id === uDrivers[1]?.id;
    const myStrat = isD1 ? strat.d1 : (isD2 ? strat.d2 : null);

    // Nella Sprint non c'è sosta obbligatoria: IA parte su Soft o Medium (su degrado alto)
    const highDegTrack = (track.tyreWearFactor ?? 1.0) >= 1.24 || track.tyreDeg === 3;
    const aiUseMed = highDegTrack && ((drv?.tyreMgmt ?? 84) < 88 || idx % 2 === 1);
    const initTyre = myStrat ? myStrat.tyre : (isWet ? (weatherPlan.heavy ? 'W' : 'I') : (aiUseMed ? 'M' : 'S'));
    const pushMode = myStrat ? myStrat.push : (initTyre === 'M' ? 'push' : 'balanced');

    const startGapSec = Number((idx * 0.28).toFixed(2));
    const startOffsetLap = -(startGapSec / Math.max(56.0, trackBase));
    const carObj = {
      driverId: drv.id,
      name: drv.name,
      code: drv.code,
      teamId: tm.id,
      teamName: tm.name,
      teamColor: tm.color,
      isUser: tm.id === gameState.userTeamId,
      gridPos: g.gridPos,
      pos: g.gridPos,
      lap: 0,
      lapProgress: Math.max(0, 1 + startOffsetLap),
      distanceLaps: startOffsetLap,
      totalTime: startGapSec,
      gapToLeader: startGapSec,
      tyre: initTyre,
      tyreWear: 0,
      pitStops: 0,
      plannedStops: 0,
      pit1Lap: 999,
      pit1Tyre: 'M',
      pit2Lap: 999,
      pit2Tyre: 'S',
      inPit: false,
      pitTimer: 0,
      pitDurationBase: Number(track.pitLaneLossSec || 21.5),
      wasPitLap: false,
      pushMode,
      errorPenaltySec: 0,
      lastLapErrorSec: 0,
      retired: false,
      lastLapSec: g.bestLap,
      bestLapSec: 999,
      lastSectors: null,
      bestSectors: null,
      baseLapDuration: Math.max(56.0, trackBase),
      currentLapDuration: Math.max(56.0, trackBase)
    };
    const initRaceMeta = { isSprint: true, trackWetness: initWetness, trackGrip: initGrip, safetyCar: false, vsc: false };
    carObj.currentLapDuration = computeDynamicLapDuration(carObj, track, initRaceMeta);
    return carObj;
  });

  const userPitCompounds = {};
  uDrivers.forEach(ud => { userPitCompounds[ud.id] = isWet ? 'I' : 'S'; });

  w.sprintRace = {
    isSprint: true,
    totalLaps: sprintLaps,
    currentLap: 0,
    finished: false,
    paused: false,
    strategyOpen: false,
    eventsExpanded: false,
    speed: 2,
    safetyCar: false,
    scLapsLeft: 0,
    vsc: false,
    vscLapsLeft: 0,
    teamOrderCooldownLap: 0,
    trackGrip: initGrip,
    trackWetness: initWetness,
    rainIntensity: initRainIntensity,
    fastestLap: null,
    weather: isWet ? (weatherPlan.heavy ? 'Pioggia Forte' : 'Pioggia') : 'Asciutto',
    isWet,
    weatherPlan,
    userPitCompounds,
    cars,
    teamRadio: [],
    radioFlags: {},
    radioExpanded: false,
    events: [`⚡ Semafori verdi! Parte la Gara Sprint di ${track.name} (${sprintLaps} giri, nessuna sosta obbligatoria)!`]
  };
  w.phase = 'sprint_race';
  startSessionAnimationLoop();
  saveGame();
  renderApp();
}

function startLiveRace() {
  const w = gameState.weekend;
  const { sun } = getRoundWeekendDates(gameState.round, gameState.season);
  if ((gameState.currentDate || '2026-02-23') < sun) {
    showToast(`🔒 Gran Premio disponibile da ${formatShortDateIT(sun)}!`, 'danger');
    return;
  }
  const track = CALENDAR_2026[gameState.round - 1] || CALENDAR_2026[0];
  const uDrivers = getUserDrivers();
  const baseGrid = w.quali?.grid || buildGridFromQuali(track, false);
  const strat = ensurePreRaceStrategy(track);
  const weatherPlan = ensurePreRaceWeatherPlan(track, false);
  const isWet = isWeatherPlanWetAtStart(weatherPlan, !!w.quali?.isWet);
  const initRainIntensity = isWet ? (weatherPlan.heavy ? 2 : 1) : 0;
  const initWetness = isWet ? (weatherPlan.heavy ? 68 : 38) : 0;
  const prevQGrip = Number(w.quali?.trackGrip ?? 74);
  const initGrip = isWet
    ? (w.quali?.isWet ? prevQGrip : 48)
    : (w.quali?.isWet ? 62 : prevQGrip);

  const trackBase = typeof computeTrackBaseLapSec === 'function' ? computeTrackBaseLapSec(track) : (track.baseLap || 85.0);
  const cars = baseGrid.map((g, idx) => {
    const drv = gameState.drivers.find(d => d.id === g.driverId);
    const tm = getTeam(g.teamId);
    const isD1 = drv?.id === uDrivers[0]?.id;
    const isD2 = drv?.id === uDrivers[1]?.id;
    const myStrat = isD1 ? strat.d1 : (isD2 ? strat.d2 : null);

    const aiTwoStops = ((track.tyreWearFactor ?? 1.0) >= 1.24 || track.tyreDeg === 3) && (idx % 3 === 0);
    const initTyre = myStrat ? myStrat.startTyre : (isWet ? (weatherPlan.heavy ? 'W' : 'I') : (idx % 2 === 0 ? 'M' : 'H'));
    const pit1Lap = myStrat ? myStrat.pit1Lap : Math.round(track.laps * (aiTwoStops ? 0.33 : 0.46 + (idx % 4) * 0.03));
    let pit1Tyre = myStrat ? myStrat.pit1Tyre : (initTyre === 'H' ? 'M' : 'H');
    if (!myStrat && !isWet && pit1Tyre === initTyre) {
      pit1Tyre = initTyre === 'M' ? 'H' : 'M';
    }
    const pit2Lap = myStrat ? myStrat.pit2Lap : Math.round(track.laps * 0.67);
    const pit2Tyre = myStrat ? myStrat.pit2Tyre : 'M';
    const plannedStops = myStrat ? (myStrat.stints - 1) : (aiTwoStops ? 2 : 1);
    const pushMode = myStrat ? myStrat.push : 'balanced';

    const startGapSec = Number((idx * 0.36).toFixed(2));
    const startOffsetLap = -(startGapSec / Math.max(56.0, trackBase));
    const carObj = {
      driverId: drv.id,
      name: drv.name,
      code: drv.code,
      teamId: tm.id,
      teamName: tm.name,
      teamColor: tm.color,
      isUser: tm.id === gameState.userTeamId,
      gridPos: g.gridPos,
      pos: g.gridPos,
      lap: 0,
      lapProgress: Math.max(0, 1 + startOffsetLap),
      distanceLaps: startOffsetLap,
      totalTime: startGapSec,
      gapToLeader: startGapSec,
      tyre: initTyre,
      tyreWear: 0,
      engineLoadLaps: 0,
      stintStartLap: 0,
      completedStints: [],
      pitStops: 0,
      plannedStops,
      pit1Lap,
      pit1Tyre,
      pit2Lap,
      pit2Tyre,
      inPit: false,
      pitTimer: 0,
      pitDurationBase: Number(track.pitLaneLossSec || 21.5),
      wasPitLap: false,
      pushMode,
      errorPenaltySec: 0,
      lastLapErrorSec: 0,
      retired: false,
      lastLapSec: g.bestLap,
      bestLapSec: 999,
      lastSectors: null,
      bestSectors: null,
      baseLapDuration: Math.max(56.0, trackBase),
      currentLapDuration: Math.max(56.0, trackBase)
    };
    const initRaceMeta = { isSprint: false, trackWetness: initWetness, trackGrip: initGrip, safetyCar: false, vsc: false };
    carObj.currentLapDuration = computeDynamicLapDuration(carObj, track, initRaceMeta);
    return carObj;
  });

  // Le penalità in griglia pendenti per PU/Cambio vengono scontate alla partenza del GP della domenica
  (gameState.teams || []).forEach(tm => {
    if (tm.carComponentPools) {
      if (tm.carComponentPools[1]) tm.carComponentPools[1].gridPenalty = 0;
      if (tm.carComponentPools[2]) tm.carComponentPools[2].gridPenalty = 0;
    }
  });

  const userPitCompounds = {};
  uDrivers.forEach((ud, i) => {
    const myStrat = i === 0 ? strat.d1 : strat.d2;
    const hasPlanned = myStrat && (myStrat.stints || 1) >= 2;
    userPitCompounds[ud.id] = isWet ? (weatherPlan.heavy ? 'W' : 'I') : (hasPlanned ? (myStrat.pit1Tyre || 'H') : 'H');
  });

  w.race = {
    isSprint: false,
    totalLaps: track.laps,
    currentLap: 0,
    finished: false,
    paused: false,
    strategyOpen: false,
    eventsExpanded: false,
    speed: 2,
    safetyCar: false,
    scLapsLeft: 0,
    vsc: false,
    vscLapsLeft: 0,
    teamOrderCooldownLap: 0,
    trackGrip: initGrip,
    trackWetness: initWetness,
    rainIntensity: initRainIntensity,
    fastestLap: null,
    weather: isWet ? (weatherPlan.heavy ? 'Pioggia Forte' : 'Pioggia') : 'Asciutto',
    isWet,
    weatherPlan,
    userPitCompounds,
    cars,
    teamRadio: [],
    radioFlags: {},
    radioExpanded: false,
    events: [`🚦 Semafori verdi! Parte il GP ${track.name} (${track.laps} giri)!`]
  };
  w.phase = 'race';
  startSessionAnimationLoop();
  saveGame();
  renderApp();
}

function setLiveRaceSpeed(spd) {
  const race = getActiveRaceContext();
  if (!race) return;
  if (spd === 0) {
    race.paused = true;
  } else {
    race.paused = false;
    race.speed = spd;
  }
  saveGame();
  renderApp();
}

function setLiveCarPush(driverId, mode) {
  const race = getActiveRaceContext();
  const track = CALENDAR_2026[gameState.round - 1] || CALENDAR_2026[0];
  const car = race?.cars?.find(c => c.driverId === driverId);
  if (car) {
    car.pushMode = mode;
    if (!car.inPit && !car.retired) {
      car.currentLapDuration = computeDynamicLapDuration(car, track, race);
    }
    saveGame();
    renderApp();
  }
}

function getCarNextScheduledPit(car, totalLaps) {
  if (!car) return { active: false };
  const curLap = car.lap || 0;
  if (car.forcePitCompound) {
    const targetLap = Math.min(totalLaps, curLap + 1);
    return { active: true, forced: true, lap: targetLap, compound: car.forcePitCompound, lapsLeft: 1 };
  }
  if (car.pitStops === 0 && car.plannedStops >= 1) {
    const lap = Math.max(curLap + 1, Math.min(totalLaps - 1, car.pit1Lap || Math.round(totalLaps * 0.45)));
    return { active: true, forced: false, pitIdx: 1, lap, compound: car.pit1Tyre || 'H', lapsLeft: Math.max(1, lap - curLap) };
  }
  if (car.pitStops === 1 && car.plannedStops >= 2) {
    const lap = Math.max(curLap + 1, Math.min(totalLaps - 1, car.pit2Lap || Math.round(totalLaps * 0.72)));
    return { active: true, forced: false, pitIdx: 2, lap, compound: car.pit2Tyre || 'M', lapsLeft: Math.max(1, lap - curLap) };
  }
  return { active: false };
}

function buildCarStintTimeline(car, race) {
  const totalLaps = Math.max(1, race?.totalLaps || 56);
  const segs = [];
  let cursor = 0;

  (car.completedStints || []).forEach(st => {
    const s = Math.max(cursor, st.startLap ?? cursor);
    const e = Math.min(totalLaps, Math.max(s + 1, st.endLap ?? s + 1));
    segs.push({ startLap: s, endLap: e, compound: st.compound || 'M', status: 'done' });
    cursor = e;
  });

  const curStart = Math.max(cursor, car.stintStartLap ?? cursor);
  if (race?.isSprint) {
    segs.push({ startLap: curStart, endLap: totalLaps, compound: car.tyre || 'S', status: 'current' });
    return segs;
  }

  const nextPit = getCarNextScheduledPit(car, totalLaps);
  if (car.pitStops === 0 && car.plannedStops >= 1 && !car.forcePitCompound) {
    const p1 = Math.max(curStart + 1, Math.min(totalLaps - 1, car.pit1Lap || Math.round(totalLaps * 0.45)));
    segs.push({ startLap: curStart, endLap: p1, compound: car.tyre || 'M', status: 'current' });
    if (car.plannedStops >= 2) {
      const p2 = Math.max(p1 + 2, Math.min(totalLaps - 1, car.pit2Lap || Math.round(totalLaps * 0.72)));
      segs.push({ startLap: p1, endLap: p2, compound: car.pit1Tyre || 'H', status: 'planned' });
      segs.push({ startLap: p2, endLap: totalLaps, compound: car.pit2Tyre || 'M', status: 'planned' });
    } else {
      segs.push({ startLap: p1, endLap: totalLaps, compound: car.pit1Tyre || 'H', status: 'planned' });
    }
  } else if (car.pitStops === 1 && car.plannedStops >= 2 && !car.forcePitCompound) {
    const p2 = Math.max(curStart + 1, Math.min(totalLaps - 1, car.pit2Lap || Math.round(totalLaps * 0.72)));
    segs.push({ startLap: curStart, endLap: p2, compound: car.tyre || 'H', status: 'current' });
    segs.push({ startLap: p2, endLap: totalLaps, compound: car.pit2Tyre || 'M', status: 'planned' });
  } else if (nextPit.active && nextPit.forced) {
    const pNow = Math.max(curStart + 1, Math.min(totalLaps - 1, nextPit.lap));
    segs.push({ startLap: curStart, endLap: pNow, compound: car.tyre || 'M', status: 'current' });
    segs.push({ startLap: pNow, endLap: totalLaps, compound: nextPit.compound || 'H', status: 'planned' });
  } else {
    segs.push({ startLap: curStart, endLap: totalLaps, compound: car.tyre || 'H', status: 'current' });
  }
  return segs;
}

function pushRaceTeamRadio(race, car, senderRole, text, tone = 'sky') {
  if (!race || !car || !text) return;
  race.teamRadio = race.teamRadio || [];
  let senderLabel = `${car.code} · Pilota`;
  if (senderRole === 'engineer') {
    const uTeam = typeof getUserTeam === 'function' ? getUserTeam() : null;
    const reMember = typeof getTeamStaffMember === 'function' ? getTeamStaffMember(uTeam, 'raceEngineer') : null;
    const shortName = reMember?.name ? `Ing. ${reMember.name.split(' ').slice(-1)[0]}` : 'Ingegnere di Pista';
    senderLabel = `${shortName} → ${car.code}`;
  }
  race.teamRadio.unshift({
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    lap: Math.max(1, race.currentLap || car.lap || 1),
    driverId: car.driverId,
    code: car.code,
    teamColor: car.teamColor,
    senderRole,
    senderLabel,
    text,
    tone
  });
  if (race.teamRadio.length > 14) {
    race.teamRadio.length = 14;
  }
}

function toggleLiveTeamRadioLog() {
  const race = getActiveRaceContext();
  if (!race) return;
  race.radioExpanded = !race.radioExpanded;
  saveGame();
  renderApp();
}

function computeIdealPitWindowForCar(car, race, track) {
  if (!car || !race || race.isSprint || car.retired) {
    return { active: false, label: 'Nessuna sosta (Sprint)' };
  }
  const totalLaps = Math.max(10, race.totalLaps || track?.laps || 56);
  const curLap = Math.max(1, car.lap || 1);
  const comp = TYRE_COMPOUNDS[car.tyre] || TYRE_COMPOUNDS.M;
  const wetness = Number(race.trackWetness ?? (race.isWet ? 45 : 0));
  const rainInt = Number(race.rainIntensity ?? (race.isWet ? 1 : 0));

  if (comp.wet === 0 && (wetness >= 22 || (rainInt >= 1 && wetness >= 14))) {
    return {
      active: true,
      urgent: true,
      inWindow: true,
      overdue: false,
      startLap: curLap,
      endLap: Math.min(totalLaps - 1, curLap + 2),
      label: `BOX ORA → ${wetness >= 58 || rainInt === 2 ? 'Full Wet' : 'Inter'}`,
      reason: 'wet'
    };
  }
  if (comp.wet > 0 && rainInt === 0 && wetness <= 18) {
    return {
      active: true,
      urgent: true,
      inWindow: true,
      overdue: false,
      startLap: curLap,
      endLap: Math.min(totalLaps - 1, curLap + 2),
      label: 'BOX ORA → Slick',
      reason: 'dry'
    };
  }

  const wearPerLap = Math.max(0.55, computeTyreWearPerLap(car, track || CALENDAR_2026[0], race));
  const curWear = Number(car.tyreWear || 0);
  const lapsRemainingRace = Math.max(0, totalLaps - curLap);
  const projectedEndWear = curWear + wearPerLap * lapsRemainingRace;
  const usedCompounds = [...(car.completedStints || []).map(s => s.compound), car.tyre];
  const ruleMet = typeof checkTwoCompoundRuleCompliance === 'function'
    ? checkTwoCompoundRuleCompliance(usedCompounds).compliant
    : (car.pitStops >= 1);

  if (car.pitStops >= Math.max(1, car.plannedStops || 1) && ruleMet && projectedEndWear <= 82) {
    return {
      active: true,
      toEnd: true,
      inWindow: false,
      overdue: false,
      startLap: totalLaps,
      endLap: totalLaps,
      label: `Fino al traguardo (~${Math.round(projectedEndWear)}% fine)`
    };
  }

  const lapsTo60 = Math.max(0, (60 - curWear) / wearPerLap);
  const lapsTo74 = Math.max(1.5, (74 - curWear) / wearPerLap);
  const startLap = Math.max(curLap + (curWear >= 60 ? 0 : 1), Math.min(totalLaps - 3, Math.round(curLap + lapsTo60)));
  const endLap = Math.max(startLap + 2, Math.min(totalLaps - 1, Math.round(curLap + lapsTo74)));
  const inWindow = curLap >= startLap && curLap <= endLap;
  const overdue = curLap > endLap || curWear >= 75;
  const scBonus = (race.safetyCar || race.vsc) && curLap >= Math.max(2, startLap - 5) && curLap < totalLaps - 2;

  let label = `Giro ${startLap}–${endLap}`;
  if (scBonus) label = `BOX OPPORTUNO (${race.safetyCar ? 'SC' : 'VSC'}) · G${startLap}–${endLap}`;
  else if (overdue) label = `OLTRE FINESTRA (${startLap}–${endLap})`;
  else if (inWindow) label = `IN FINESTRA ORA (G${startLap}–${endLap})`;

  return {
    active: true,
    toEnd: false,
    inWindow,
    overdue,
    scBonus,
    startLap,
    endLap,
    label
  };
}

function computeLiveUndercutRadar(car, race, track) {
  if (!car || !race || car.retired) return [];
  const totalLaps = Math.max(10, race.totalLaps || track?.laps || 56);
  const trackBase = typeof computeTrackBaseLapSec === 'function' ? computeTrackBaseLapSec(track) : (track?.baseLap || 85.0);
  const activeCars = (race.cars || []).filter(c => !c.retired).sort((a, b) => b.distanceLaps - a.distanceLaps);
  const myIdx = activeCars.findIndex(c => c.driverId === car.driverId);
  if (myIdx < 0) return [];

  const alerts = [];
  // Avversari davanti entro 3.0s
  for (let i = myIdx - 1; i >= 0; i--) {
    const ahead = activeCars[i];
    if (ahead.teamId === car.teamId) continue;
    const gapSec = Math.max(0, (ahead.distanceLaps - car.distanceLaps) * trackBase);
    if (gapSec > 3.05) break;
    if (!race.isSprint && !race.safetyCar && (car.tyreWear || 0) >= 38 && (ahead.tyreWear || 0) >= 34 && (car.lap || 0) >= 4 && (car.lap || 0) < totalLaps - 3) {
      alerts.push({
        type: 'undercut',
        code: ahead.code,
        gapSec: Number(gapSec.toFixed(1)),
        tone: 'emerald',
        text: `⚡ Undercut su ${ahead.code} (-${gapSec.toFixed(1)}s)`
      });
    } else if (!race.isSprint && (ahead.inPit || ahead.wasPitLap)) {
      alerts.push({
        type: 'overcut_opp',
        code: ahead.code,
        gapSec: Number(gapSec.toFixed(1)),
        tone: 'sky',
        text: `🟦 ${ahead.code} ai box (-${gapSec.toFixed(1)}s): valuta overcut`
      });
    } else {
      alerts.push({
        type: 'duel_ahead',
        code: ahead.code,
        gapSec: Number(gapSec.toFixed(1)),
        tone: 'slate',
        text: `🎯 In scia a ${ahead.code} (-${gapSec.toFixed(1)}s)`
      });
    }
    break;
  }

  // Avversari dietro entro 3.0s
  for (let i = myIdx + 1; i < activeCars.length; i++) {
    const behind = activeCars[i];
    if (behind.teamId === car.teamId) continue;
    const gapSec = Math.max(0, (car.distanceLaps - behind.distanceLaps) * trackBase);
    if (gapSec > 3.05) break;
    if (!race.isSprint && (behind.inPit || behind.wasPitLap)) {
      alerts.push({
        type: 'cover',
        code: behind.code,
        gapSec: Number(gapSec.toFixed(1)),
        tone: 'rose',
        text: `🛡️ ${behind.code} tenta undercut (+${gapSec.toFixed(1)}s): copri ora`
      });
    } else if (!race.isSprint && (behind.tyreWear || 0) >= 40 && (car.tyreWear || 0) >= 34 && (car.lap || 0) >= 4 && (car.lap || 0) < totalLaps - 3) {
      alerts.push({
        type: 'undercut_risk',
        code: behind.code,
        gapSec: Number(gapSec.toFixed(1)),
        tone: 'amber',
        text: `⚠️ Rischio undercut ${behind.code} (+${gapSec.toFixed(1)}s)`
      });
    } else {
      alerts.push({
        type: 'pressure',
        code: behind.code,
        gapSec: Number(gapSec.toFixed(1)),
        tone: 'slate',
        text: `👀 ${behind.code} vicino (+${gapSec.toFixed(1)}s)`
      });
    }
    break;
  }
  return alerts;
}

function syncCarStrategyToPreRace(car) {
  const w = gameState.weekend;
  if (!w || !w.preRaceStrategy || !car) return;
  const uDrivers = getUserDrivers();
  const slotKey = car.driverId === uDrivers[0]?.id ? 'd1' : (car.driverId === uDrivers[1]?.id ? 'd2' : null);
  const st = slotKey ? w.preRaceStrategy[slotKey] : null;
  if (!st) return;
  st.stints = Math.max(1, Math.min(3, (car.plannedStops || 0) + 1));
  st.pit1Lap = car.pit1Lap;
  st.pit1Tyre = car.pit1Tyre;
  st.pit2Lap = car.pit2Lap;
  st.pit2Tyre = car.pit2Tyre;
}

function setUserNextPitCompound(driverId, compound) {
  const race = getActiveRaceContext();
  if (!race || !TYRE_COMPOUNDS[compound]) return;
  race.userPitCompounds = race.userPitCompounds || {};
  race.userPitCompounds[driverId] = compound;
  const car = race.cars?.find(c => c.driverId === driverId);
  if (car) {
    if (car.forcePitCompound) {
      car.forcePitCompound = compound;
    } else if (!race.isSprint) {
      if (car.pitStops === 0 && car.plannedStops >= 1) car.pit1Tyre = compound;
      else if (car.pitStops === 1 && car.plannedStops >= 2) car.pit2Tyre = compound;
      syncCarStrategyToPreRace(car);
    }
  }
  saveGame();
  renderApp();
}

function shiftUserLivePitLap(driverId, delta) {
  const race = getActiveRaceContext();
  if (!race || race.isSprint) return;
  const totalLaps = race.totalLaps || 56;
  const car = race.cars?.find(c => c.driverId === driverId);
  if (!car || car.retired || car.inPit) return;

  const minAllowed = Math.max((car.lap || 0) + 1, 3);
  const maxAllowed = Math.max(minAllowed, totalLaps - 2);

  if (car.pitStops === 0 && car.plannedStops >= 1) {
    car.pit1Lap = Math.max(minAllowed, Math.min(maxAllowed, (car.pit1Lap || Math.round(totalLaps * 0.45)) + delta));
    if (car.plannedStops >= 2 && car.pit2Lap < car.pit1Lap + 3) {
      car.pit2Lap = Math.min(maxAllowed, car.pit1Lap + 3);
    }
  } else if (car.pitStops === 1 && car.plannedStops >= 2) {
    const minP2 = Math.max(minAllowed, (car.pit1Lap || 10) + 3);
    car.pit2Lap = Math.max(minP2, Math.min(maxAllowed, (car.pit2Lap || Math.round(totalLaps * 0.72)) + delta));
  } else {
    return;
  }

  syncCarStrategyToPreRace(car);
  saveGame();
  renderApp();
}

function addExtraLivePit(driverId) {
  const race = getActiveRaceContext();
  if (!race || race.isSprint) return;
  const totalLaps = race.totalLaps || 56;
  const car = race.cars?.find(c => c.driverId === driverId);
  if (!car || car.retired || car.inPit) return;
  const curLap = car.lap || 0;
  if (curLap >= totalLaps - 2) {
    showToast('Troppo vicino al traguardo per programmare una sosta.', 'info');
    return;
  }
  const chosenComp = race.userPitCompounds?.[driverId] || (race.isWet ? 'I' : 'M');

  if (car.pitStops === 0 && car.plannedStops === 0) {
    car.plannedStops = 1;
    car.pit1Lap = Math.min(totalLaps - 2, Math.max(curLap + 3, Math.round((curLap + totalLaps) / 2)));
    car.pit1Tyre = chosenComp;
    race.events.unshift(`📻 ${car.code}: pianificata sosta al Giro ${car.pit1Lap} (${chosenComp}).`);
  } else if (car.pitStops === 1 && car.plannedStops <= 1) {
    car.plannedStops = 2;
    car.pit2Lap = Math.min(totalLaps - 2, Math.max(curLap + 3, Math.round((curLap + totalLaps) / 2)));
    car.pit2Tyre = chosenComp;
    race.events.unshift(`📻 ${car.code}: aggiunta 2ª sosta al Giro ${car.pit2Lap} (${chosenComp}).`);
  } else if (car.pitStops === 0 && car.plannedStops === 1) {
    car.plannedStops = 2;
    car.pit2Lap = Math.min(totalLaps - 2, Math.max((car.pit1Lap || curLap) + 5, Math.round(((car.pit1Lap || curLap) + totalLaps) / 2)));
    car.pit2Tyre = chosenComp === 'H' ? 'M' : chosenComp;
    race.events.unshift(`📻 ${car.code}: aggiunta 2ª sosta al Giro ${car.pit2Lap} (${car.pit2Tyre}).`);
  } else {
    showToast('Massimo 2 soste programmate già attive.', 'info');
    return;
  }

  syncCarStrategyToPreRace(car);
  saveGame();
  renderApp();
}

function skipNextLivePit(driverId) {
  const race = getActiveRaceContext();
  if (!race || race.isSprint) return;
  const car = race.cars?.find(c => c.driverId === driverId);
  if (!car || car.retired) return;

  if (car.forcePitCompound) {
    car.forcePitCompound = null;
    race.events.unshift(`📻 ${car.code}: rientro immediato annullato.`);
  } else if (car.pitStops === 0 && car.plannedStops >= 1) {
    car.plannedStops = 0;
    race.events.unshift(`📻 ${car.code}: sosta programmata annullata, resta in pista.`);
  } else if (car.pitStops === 1 && car.plannedStops >= 2) {
    car.plannedStops = 1;
    race.events.unshift(`📻 ${car.code}: 2ª sosta annullata, si va fino in fondo.`);
  }

  syncCarStrategyToPreRace(car);
  saveGame();
  renderApp();
}

function pitUserCarNow(driverId, compound = null) {
  const race = getActiveRaceContext();
  const car = race?.cars?.find(c => c.driverId === driverId);
  if (!car || car.retired || car.inPit) return;
  const chosen = compound || race.userPitCompounds?.[driverId] || (race.isWet ? 'I' : (race.isSprint ? 'S' : 'H'));
  race.userPitCompounds = race.userPitCompounds || {};
  race.userPitCompounds[driverId] = chosen;
  car.forcePitCompound = chosen;
  race.events.unshift(`📻 BOX ${car.code}: ordine di rientro a fine giro per montare ${chosen}!`);
  saveGame();
  renderApp();
}

function cancelUserPitOrder(driverId) {
  const race = getActiveRaceContext();
  const car = race?.cars?.find(c => c.driverId === driverId);
  if (!car || !car.forcePitCompound) return;
  car.forcePitCompound = null;
  race.events.unshift(`📻 BOX ${car.code}: ordine di rientro annullato, resta in pista.`);
  saveGame();
  renderApp();
}

function computeTyreWearPerLap(car, track, race) {
  const drv = gameState.drivers.find(d => d.id === car.driverId);
  const comp = TYRE_COMPOUNDS[car.tyre] || TYRE_COMPOUNDS.M;
  const degTrackMult = track.tyreWearFactor
    ? Number(track.tyreWearFactor)
    : (track.tyreDeg === 3 ? 1.24 : (track.tyreDeg === 2 ? 1.0 : 0.84));
  const ruleDegMult = gameState.rules?.extraDegMultiplier || 1.0;

  const tyreSkill = drv?.tyreMgmt ?? 84;
  const driverSkillMult = Math.max(0.84, Math.min(1.16, 1.0 - ((tyreSkill - 84) * 0.011)));
  const traitMult = drv?.trait === 'tactician' ? 0.94 : (drv?.trait === 'attacker' ? 1.06 : 1.0);

  // Usura gomme 100% simmetrica tra Giocatore e IA (nessun bonus nascosto dalle Prove Libere)
  const fpDegMult = 1.0;

  const pushMult = car.pushMode === 'push' ? 1.26 : (car.pushMode === 'conserve' ? 0.76 : 1.0);
  const scMult = race.safetyCar ? 0.42 : (race.vsc ? 0.55 : 1.0);
  const sprintFuelMult = race.isSprint ? 0.94 : 1.0;
  const wetness = Number(race.trackWetness ?? (race.isWet ? 45 : 0));
  let overheatingMult = 1.0;
  if (comp.wet === 1 && wetness < 15) {
    overheatingMult = 2.05;
  } else if (comp.wet === 2 && wetness < 42) {
    overheatingMult = 1.85;
  }

  return comp.degRate * degTrackMult * ruleDegMult * driverSkillMult * traitMult * fpDegMult * pushMult * scMult * sprintFuelMult * overheatingMult;
}

function computeLiveWetMismatchSec(car, race) {
  const comp = TYRE_COMPOUNDS[car.tyre] || TYRE_COMPOUNDS.M;
  const wetness = Number(race.trackWetness ?? (race.isWet ? 45 : 0));
  if (comp.wet === 0) {
    if (wetness > 25) return 3.1 + (wetness - 25) * 0.20;
    if (wetness > 12) return (wetness - 12) * 0.24;
    return 0;
  }
  if (comp.wet === 1) {
    if (wetness < 15) return (15 - wetness) * 0.28;
    if (wetness > 62) return (wetness - 62) * 0.14;
    return 0;
  }
  if (comp.wet === 2) {
    if (wetness < 48) return (48 - wetness) * 0.20;
    return 0;
  }
  return 0;
}

function computeCarBaseLapDuration(car, track, race) {
  const drv = gameState.drivers.find(d => d.id === car.driverId);
  const tm = getTeam(car.teamId);
  const comp = TYRE_COMPOUNDS[car.tyre] || TYRE_COMPOUNDS.M;
  const pushFactor = car.pushMode === 'push' ? -0.55 : (car.pushMode === 'conserve' ? 0.45 : 0.0);
  const wear = Number(car.tyreWear || 0);
  const wearPenalty = wear <= 25
    ? wear * 0.012
    : (wear <= 65
      ? 0.30 + (wear - 25) * 0.032
      : (wear <= 85
        ? 1.58 + (wear - 65) * 0.085
        : 3.28 + (wear - 85) * 0.22));

  const wetness = Number(race.trackWetness ?? (race.isWet ? 45 : 0));
  const grip = Number(race.trackGrip ?? (wetness >= 20 ? 55 : 85));
  const gripPenalty = ((100 - grip) / 100) * 1.15;

  const sessionMode = race.isSprint ? 'sprint' : 'race';
  const setupConf = getDriverWeekendSetupConf(car.driverId, gameState.weekend);
  const paceScore = computeCarPaceScore(drv, tm, track, setupConf, wetness >= 18, sessionMode);
  const trackBase = typeof computeTrackBaseLapSec === 'function' ? computeTrackBaseLapSec(track) : (track.baseLap || 85.0);
  // Nella Sprint si parte scarichi di benzina: ~0.9s più veloci rispetto al passo pieno della domenica
  const sprintFuelGain = race.isSprint ? -0.90 : 0.0;

  return Number(Math.max(56.0, trackBase - (paceScore - 82) * 0.155 + comp.paceBonus + pushFactor + wearPenalty + gripPenalty + sprintFuelGain + (Math.random() * 0.24 - 0.12)).toFixed(3));
}

function getEffectiveLapDurationFromBase(car, track, race) {
  const trackBase = typeof computeTrackBaseLapSec === 'function' ? computeTrackBaseLapSec(track) : (track.baseLap || 85.0);
  if (!Number.isFinite(car.baseLapDuration) || car.baseLapDuration <= 0) {
    car.baseLapDuration = computeCarBaseLapDuration(car, track, race);
  }
  const scFactor = race.safetyCar ? 1.24 : (race.vsc ? 1.18 : 1.0);
  const wetMismatch = computeLiveWetMismatchSec(car, race);
  return Number((Math.max(56.0, car.baseLapDuration + wetMismatch) * scFactor).toFixed(3));
}

function computeDynamicLapDuration(car, track, race) {
  car.baseLapDuration = computeCarBaseLapDuration(car, track, race);
  return getEffectiveLapDurationFromBase(car, track, race);
}

function issueTeamOrderSwap(yieldDriverId, passDriverId) {
  const race = getActiveRaceContext();
  if (!race || race.finished) return;
  const track = CALENDAR_2026[gameState.round - 1] || CALENDAR_2026[0];
  if ((race.currentLap || 0) < (race.teamOrderCooldownLap || 0)) {
    showToast(`Ordine di scuderia in cooldown fino al giro ${race.teamOrderCooldownLap}.`, 'info');
    return;
  }
  const yieldCar = race.cars.find(c => c.driverId === yieldDriverId);
  const passCar = race.cars.find(c => c.driverId === passDriverId);
  if (!yieldCar || !passCar || yieldCar.retired || passCar.retired || yieldCar.inPit || passCar.inPit) {
    showToast('Ordine non eseguibile mentre una vettura è ai box o ritirata.', 'info');
    return;
  }
  if (yieldCar.distanceLaps <= passCar.distanceLaps) {
    showToast(`${passCar.code} è già davanti a ${yieldCar.code}.`, 'info');
    return;
  }

  const yieldDrv = gameState.drivers.find(d => d.id === yieldDriverId);
  const passDrv = gameState.drivers.find(d => d.id === passDriverId);
  const roleBonus = yieldDrv?.role === 'support' ? 0.24 : (yieldDrv?.role === 'lead' ? -0.22 : 0.0);
  const traitBonus = yieldDrv?.trait === 'team_player' ? 0.22 : (yieldDrv?.trait === 'hothead' ? -0.28 : (yieldDrv?.trait === 'attacker' ? -0.10 : 0.0));
  const moodBonus = (((yieldDrv?.mood ?? 65) - 55) / 100) * 0.20;
  const rivalryPenalty = (getRivalryValue(yieldDriverId, passDriverId) / 100) * 0.22;
  const acceptProb = Math.max(0.18, Math.min(0.95, 0.72 + roleBonus + traitBonus + moodBonus - rivalryPenalty));

  race.teamOrderCooldownLap = (race.currentLap || 0) + 3;

  if (Math.random() < acceptProb) {
    const prevLeadDist = yieldCar.distanceLaps;
    const prevLeadTime = yieldCar.totalTime;
    yieldCar.distanceLaps = Math.max(0, prevLeadDist - 0.0032);
    passCar.distanceLaps = prevLeadDist + 0.0025;
    passCar.totalTime = prevLeadTime;
    yieldCar.totalTime = prevLeadTime + 0.45;

    const active = race.cars.filter(c => !c.retired).sort((a, b) => b.distanceLaps - a.distanceLaps);
    const leader = active[0];
    const trackBase = typeof computeTrackBaseLapSec === 'function' ? computeTrackBaseLapSec(track) : (track.baseLap || 85.0);
    active.forEach((c, idx) => {
      c.pos = idx + 1;
      if (idx === 0 || !leader) c.gapToLeader = 0;
      else c.gapToLeader = Number((Math.max(0, leader.distanceLaps - c.distanceLaps) * trackBase).toFixed(2));
    });

    if (yieldDrv?.role !== 'support' && yieldDrv?.trait !== 'team_player') {
      adjustDriverMood(yieldDriverId, -2, `Ha ceduto la posizione a ${passCar.code} su ordine del muretto`);
    }
    bumpRivalry(yieldDriverId, passDriverId, 4, `Scambio posizioni al GP ${track.name}`);
    race.events.unshift(`📻 ORDINE SCUDERIA: ${yieldCar.code} esegue l'ordine e lascia passare ${passCar.code}!`);
    showToast(`${yieldCar.code} lascia passare ${passCar.code}!`, 'success');
  } else {
    adjustDriverMood(yieldDriverId, -4, `Contrariato dall'ordine di scuderia pro-${passCar.code}`);
    bumpRivalry(yieldDriverId, passDriverId, 10, `${yieldCar.code} rifiuta l'ordine di scuderia per ${passCar.code}`);
    race.events.unshift(`🔥 RADIO ${yieldCar.code}: "Negativo! Sto spingendo anch'io, non cedo la posizione a ${passCar.code}!"`);
    showToast(`${yieldCar.code} ha rifiutato l'ordine di scuderia!`, 'danger');
  }

  saveGame();
  renderApp();
}

function tickLiveRace(dtSec) {
  const race = getActiveRaceContext();
  if (!race || race.paused || race.finished) return;

  const track = CALENDAR_2026[gameState.round - 1] || CALENDAR_2026[0];
  const trackBase = typeof computeTrackBaseLapSec === 'function' ? computeTrackBaseLapSec(track) : (track.baseLap || 85.0);
  const simSec = dtSec * (race.speed || 1) * 6.5;
  const totalLaps = race.totalLaps || track.laps;

  // Sincronizza all'istante il passo effettivo di tutte le vetture (SC/VSC e asfalto bagnato/asciutto)
  race.cars.forEach(c => {
    if (!c.retired) {
      c.currentLapDuration = getEffectiveLapDurationFromBase(c, track, race);
    }
  });

  // Ordine pre-tick per gestire scia, DRS e difficoltà sorpasso (overtakingDifficulty)
  const sortedForTraffic = [...race.cars].filter(c => !c.retired).sort((a, b) => b.distanceLaps - a.distanceLaps);
  const prevAheadMap = {};
  let prevOnTrackCar = null;
  sortedForTraffic.forEach(c => {
    if (!c.inPit) {
      if (prevOnTrackCar && (prevOnTrackCar.distanceLaps - c.distanceLaps) < 0.08) {
        prevAheadMap[c.driverId] = prevOnTrackCar;
      }
      prevOnTrackCar = c;
    }
  });

  sortedForTraffic.forEach(car => {
    if (car.retired) return;

    if (car.inPit) {
      car.pitTimer -= simSec;
      car.totalTime += simSec;
      if (car.pitTimer <= 0) {
        const residualSec = Math.max(0, -car.pitTimer);
        const prevTyre = car.tyre || 'M';
        car.completedStints = car.completedStints || [];
        car.completedStints.push({
          startLap: car.stintStartLap ?? 0,
          endLap: Math.max((car.stintStartLap ?? 0) + 1, car.lap || 1),
          compound: prevTyre
        });
        car.stintStartLap = car.lap || 1;
        car.inPit = false;
        car.pitTimer = 0;
        car.wasPitLap = true;
        car.tyre = car.nextPitCompound || 'H';
        car.tyreWear = 0;
        car.warnedWearCritical = false;
        car.pitStops += 1;
        car.nextPitCompound = null;
        const stopSec = Number(car.pendingPitStopSec || 2.6);
        const stopOutcome = car.pendingPitOutcome || 'normal';
        car.lastPitStopSec = stopSec;
        car.lastPitOutcome = stopOutcome;
        car.pendingPitStopSec = null;
        car.pendingPitOutcome = null;
        if (!race.fastestPitStop || stopSec < race.fastestPitStop.stopSec) {
          race.fastestPitStop = {
            driverId: car.driverId,
            code: car.code,
            name: car.name,
            teamName: car.teamName,
            teamColor: car.teamColor,
            stopSec
          };
        }
        if (car.isUser && !race.isSprint && race.userPitCompounds) {
          if (car.pitStops === 1 && car.plannedStops >= 2) {
            race.userPitCompounds[car.driverId] = car.pit2Tyre || 'M';
          }
        }
        car.currentLapDuration = computeDynamicLapDuration(car, track, race);
        if (residualSec > 0) {
          const exitDeltaLaps = residualSec / Math.max(55.0, car.currentLapDuration || trackBase);
          car.distanceLaps += exitDeltaLaps;
          const loadMultExit = car.pushMode === 'push' ? 1.28 : (car.pushMode === 'conserve' ? 0.78 : 1.0);
          car.engineLoadLaps = (car.engineLoadLaps || 0) + exitDeltaLaps * loadMultExit;
          car.tyreWear = Math.min(100, (car.tyreWear || 0) + computeTyreWearPerLap(car, track, race) * exitDeltaLaps);
        }
        if (stopOutcome === 'fast') {
          race.events.unshift(`⚡ PIT LAMPO ${car.code}: sosta da ${stopSec.toFixed(2)}s, riparte su ${car.tyre}!`);
        } else if (stopOutcome === 'error') {
          race.events.unshift(`⚠️ PROBLEMA BOX ${car.code}: pistola inceppata (${stopSec.toFixed(2)}s), riparte su ${car.tyre}!`);
        } else {
          race.events.unshift(`🔧 BOX ${car.code}: sosta in ${stopSec.toFixed(2)}s, riparte su ${car.tyre}!`);
        }
      }
      return;
    }

    const lapDur = Math.max(55.0, car.currentLapDuration || trackBase);
    const prevDist = car.distanceLaps;
    let driveSec = simSec;
    if ((car.errorPenaltySec || 0) > 0) {
      const consumedPenalty = Math.min(car.errorPenaltySec, simSec * 0.28);
      driveSec = Math.max(0.05, simSec - consumedPenalty);
      car.errorPenaltySec = Math.max(0, Number((car.errorPenaltySec - consumedPenalty).toFixed(3)));
      car.lastLapErrorSec = (car.lastLapErrorSec || 0) + consumedPenalty;
    }
    const deltaLaps = driveSec / lapDur;
    car.distanceLaps += deltaLaps;

    const carAhead = prevAheadMap[car.driverId];
    if (carAhead && !carAhead.retired && !carAhead.inPit) {
      const ovtDiff = Number(track.overtakingDifficulty ?? 0.50);
      const followMargin = 0.0024 + ovtDiff * 0.0014;
      if (race.safetyCar || race.vsc) {
        if (car.distanceLaps > carAhead.distanceLaps - followMargin) {
          car.distanceLaps = Math.max(prevDist, carAhead.distanceLaps - followMargin);
        }
      } else if (!(carAhead.errorPenaltySec > 0) && car.lap >= 1 && car.distanceLaps >= carAhead.distanceLaps - followMargin) {
        const gapSecBefore = Math.max(0, (carAhead.distanceLaps - prevDist) * trackBase);
        const paceAdv = (carAhead.currentLapDuration || trackBase) - lapDur;
        const drsGain = (!race.isWet && gapSecBefore <= 1.1) ? (Number(track.drsZones || 2) * 0.14) : 0;
        const tyreAdv = ((carAhead.tyreWear || 0) - (car.tyreWear || 0)) * 0.012;
        const attDrv = gameState.drivers.find(d => d.id === car.driverId);
        const defDrv = gameState.drivers.find(d => d.id === carAhead.driverId);
        const traitAdv = (attDrv?.trait === 'attacker' ? 0.22 : 0) - (defDrv?.trait === 'tactician' ? 0.14 : 0);
        const requiredDelta = 0.10 + ovtDiff * 1.15;

        if ((paceAdv + drsGain + tyreAdv + traitAdv) < requiredDelta) {
          car.distanceLaps = Math.max(prevDist, carAhead.distanceLaps - followMargin);
        } else if ((car.isUser || carAhead.isUser) && car.distanceLaps > carAhead.distanceLaps && car.lastOvertakeLap !== car.lap) {
          car.lastOvertakeLap = car.lap;
          race.events.unshift(`🏎️ Sorpasso! ${car.code} supera ${carAhead.code} (G${Math.max(1, car.lap)}).`);
        }
      }
    }

    car.totalTime += simSec;

    const loadMult = car.pushMode === 'push' ? 1.28 : (car.pushMode === 'conserve' ? 0.78 : 1.0);
    car.engineLoadLaps = (car.engineLoadLaps || 0) + deltaLaps * loadMult;

    const comp = TYRE_COMPOUNDS[car.tyre] || TYRE_COMPOUNDS.M;
    const wearPerLap = computeTyreWearPerLap(car, track, race);
    car.tyreWear = Math.min(100, (car.tyreWear || 0) + wearPerLap * deltaLaps);
    if (car.isUser && !car.warnedWearCritical && car.tyreWear >= 75) {
      car.warnedWearCritical = true;
      race.events.unshift(`⚠️ ${car.code}: degrado gomme critico (${Math.round(car.tyreWear)}%), calo netto sul passo!`);
      pushRaceTeamRadio(race, car, 'driver', `Le gomme sono finite (${Math.round(car.tyreWear)}%), sto scivolando ovunque!`, 'rose');
    } else if (car.isUser) {
      car.radioFlags = car.radioFlags || {};
      if (!car.radioFlags.graining && car.tyreWear >= 61 && car.tyreWear < 74) {
        car.radioFlags.graining = true;
        pushRaceTeamRadio(race, car, 'driver', `Le anteriori stanno andando in graining (${Math.round(car.tyreWear)}%), controlliamo la finestra pit.`, 'amber');
      }
    }

    const completedLapNow = Math.max(0, Math.floor(car.distanceLaps));
    if (completedLapNow > car.lap) {
      car.lap = completedLapNow;
      const recordedLapSec = Number((lapDur + (car.lastLapErrorSec || 0)).toFixed(3));
      car.lastLapErrorSec = 0;
      car.lastLapSec = recordedLapSec;
      const tmForSec = getTeam(car.teamId);
      const carNumForSec = typeof getDriverAssignedCarNumber === 'function' ? getDriverAssignedCarNumber(car.driverId) : 1;
      const specsForSec = typeof getCarSpecificTeamStats === 'function' ? getCarSpecificTeamStats(car.teamId, carNumForSec) : tmForSec;
      car.lastSectors = typeof computeSectorSplits === 'function'
        ? computeSectorSplits(recordedLapSec, track.sectorsPct, specsForSec, track)
        : [Number((recordedLapSec * 0.33).toFixed(3)), Number((recordedLapSec * 0.34).toFixed(3)), Number((recordedLapSec * 0.33).toFixed(3))];

      const isCleanFlyingLap = car.lap >= 2 && !car.wasPitLap && !race.safetyCar && !race.vsc;
      car.wasPitLap = false;

      if (car.lap >= 2 && isCleanFlyingLap && car.lastLapSec < car.bestLapSec) {
        car.bestLapSec = car.lastLapSec;
        car.bestSectors = car.lastSectors;
      }
      if (isCleanFlyingLap && (!race.fastestLap || car.lastLapSec < race.fastestLap.lapSec)) {
        const hadPrior = !!race.fastestLap;
        const diffPrev = hadPrior ? (race.fastestLap.lapSec - car.lastLapSec) : 0;
        race.fastestLap = {
          driverId: car.driverId,
          code: car.code,
          name: car.name,
          teamColor: car.teamColor,
          lapSec: car.lastLapSec,
          lap: car.lap
        };
        if (!hadPrior || diffPrev >= 0.08 || car.isUser) {
          race.events.unshift(`🟣 GIRO VELOCE ${car.code}: ${formatLapTime(car.lastLapSec)} (G${car.lap})!`);
        }
        if (car.isUser) {
          pushRaceTeamRadio(race, car, 'engineer', `Fucsia in tutti i settori: ${formatLapTime(car.lastLapSec)}, grande passo!`, 'purple');
        }
      }

      if (!race.isSprint && car.isUser && !car.warnedCompoundRule && car.lap >= Math.max(1, totalLaps - 10)) {
        const usedSoFar = [...(car.completedStints || []).map(s => s.compound), car.tyre];
        if (!checkTwoCompoundRuleCompliance(usedSoFar).compliant) {
          car.warnedCompoundRule = true;
          race.events.unshift(`⚠️ RADIO ${car.code}: devi ancora montare una 2ª mescola diversa sull'asciutto (rischio squalifica FIA)!`);
        }
      }

      const tm = getTeam(car.teamId);
      const drvObj = gameState.drivers.find(d => d.id === car.driverId);
      const moraleVal = typeof getDriverMorale === 'function' ? getDriverMorale(drvObj) : (drvObj?.morale ?? drvObj?.mood ?? 65);
      const carNum = typeof getDriverAssignedCarNumber === 'function' ? getDriverAssignedCarNumber(car.driverId) : 1;
      const carSpecs = typeof getCarSpecificTeamStats === 'function' ? getCarSpecificTeamStats(car.teamId, carNum) : tm;
      const wearState = typeof getDriverCarWearState === 'function'
        ? getDriverCarWearState(car.driverId)
        : { maxWear: 0, powerUnitWear: 0, gearboxWear: 0, electronicsWear: 0 };

      // a) GUASTO MECCANICO calibrato su tutta la distanza di gara (diviso per totalLaps = track.laps)
      const carRel = Number(carSpecs?.rel || tm?.rel || 82);
      const puW = wearState.powerUnitWear ?? wearState.puWear ?? 0;
      const gbW = wearState.gearboxWear ?? wearState.chassisWear ?? 0;
      const elW = wearState.electronicsWear ?? 0;
      const maxWear = Math.max(puW, gbW, elW);
      const trackWearF = Number(track.tyreWearFactor || 1.0);
      const pushStress = car.pushMode === 'push' ? 1.12 : (car.pushMode === 'conserve' ? 0.86 : 1.0);
      const thermalStress = Math.max(0.86, Math.min(1.18, (0.94 + (trackWearF - 0.95) * 0.28) * pushStress));

      let baseMechRace = 0.015;
      if (carRel >= 88 && maxWear < 60) {
        // Affidabilita >= 88 e usura < 60%: max 1.5% - 2.0% sull'intera gara
        baseMechRace = 0.008 + Math.max(0, 96 - carRel) * 0.0007 + (maxWear / 60) * 0.004;
      } else if (maxWear > 70) {
        // Usura > 70%: sale al 5% - 8% (fino a ~12% se >90%)
        const wearRatio = Math.min(1.5, (maxWear - 70) / 30);
        baseMechRace = 0.050 + wearRatio * 0.032 + Math.max(0, 88 - carRel) * 0.0014;
      } else if (carRel <= 83) {
        // Affidabilita 78-83: 5% - 7.2% sull'intera gara
        const wearMidAdd = maxWear > 55 ? ((maxWear - 55) / 15) * 0.012 : 0;
        baseMechRace = 0.048 + Math.max(0, 83 - carRel) * 0.0034 + wearMidAdd;
      } else {
        // Fascia intermedia (Rel 84-87 o usura 60-70%)
        const relComponent = 0.020 + Math.max(0, 87 - carRel) * 0.0055;
        const wearComponent = maxWear >= 60 ? ((maxWear - 60) / 10) * 0.022 : 0;
        baseMechRace = relComponent + wearComponent;
      }
      let mechRaceProb = Math.min(0.14, baseMechRace * thermalStress);
      if (carRel >= 88 && maxWear < 60) {
        mechRaceProb = Math.min(0.019, mechRaceProb);
      }
      const mechLapProb = mechRaceProb / Math.max(20, totalLaps);

      // b) ERRORE PILOTA / INCIDENTE (-30% base: ~1.4 incidenti/GP + ~0.56 guasti = ~2.0 ritiri/GP sull'asciutto)
      const drvOvr = drvObj?.ovr ?? 82;
      const drvSkill = (drvOvr * 0.5) + ((drvObj?.cons ?? 82) * 0.5);
      const lowOvrAdd = drvOvr < 82 ? (82 - drvOvr) * 0.0065 : 0;
      const baseCrashRace = Math.max(0.015, (0.028 + Math.max(0, 92 - drvSkill) * 0.0042 + lowOvrAdd) * 0.70);
      const moraleMult = moraleVal < 35
        ? (1.75 + (35 - moraleVal) * 0.030)
        : (moraleVal < 50 ? 1.22 : (moraleVal >= 75 ? 0.86 : 1.0));
      const ovtDiff = Number(track.overtakingDifficulty ?? 0.50);
      const trackTightMult = 0.84 + ovtDiff * 0.52;
      const wetMult = race.isWet ? 2.15 : 1.0;
      const inDuel = sortedForTraffic && sortedForTraffic.some(other => other.driverId !== car.driverId && !other.retired && !other.inPit && Math.abs(other.distanceLaps - car.distanceLaps) < 0.032);
      const duelMult = inDuel ? 1.50 : 1.0;
      const pushCrashMult = car.pushMode === 'push' ? 1.25 : (car.pushMode === 'conserve' ? 0.78 : 1.0);
      const hotheadMult = drvObj?.trait === 'hothead' ? 1.22 : (drvObj?.trait === 'tactician' ? 0.88 : 1.0);
      const incidentRaceProb = Math.min(0.28, baseCrashRace * moraleMult * trackTightMult * wetMult * duelMult * pushCrashMult * hotheadMult);
      const incidentRefLaps = race.isSprint ? Math.max(40, track.laps || 56) : Math.max(20, totalLaps);
      const incidentLapProb = incidentRaceProb / incidentRefLaps;

      const relFailed = car.lap > 2 && Math.random() < mechLapProb;
      const drvCrashRoll = !relFailed && !race.safetyCar && !race.vsc && car.lap > 1 && Math.random() < incidentLapProb;

      if (relFailed) {
        car.retired = true;
        car.retiredCause = 'mechanical';
        let failedCompLabel = 'meccanico';
        if (maxWear >= 65) {
          if (puW >= gbW && puW >= elW) failedCompLabel = `Power Unit (${puW}% usura)`;
          else if (gbW >= puW && gbW >= elW) failedCompLabel = `Cambio (${gbW}% usura)`;
          else failedCompLabel = `Elettronica (${elW}% usura)`;
        } else {
          const rComp = Math.random();
          failedCompLabel = rComp < 0.45 ? 'Power Unit' : (rComp < 0.78 ? 'Cambio' : 'Elettronica');
        }
        car.retiredDetail = failedCompLabel;
        race.events.unshift(`💥 Giro ${car.lap}: GUASTO MECCANICO (${failedCompLabel}) — Ritiro per ${car.name} (${tm.short})!`);
        const neutralProb = race.isSprint ? 0.30 : 0.42;
        if (!race.safetyCar && !race.vsc && car.lap < totalLaps - 3) {
          const neutralRoll = Math.random();
          if (neutralRoll < neutralProb * 0.44) {
            race.safetyCar = true;
            race.scLapsLeft = race.isSprint ? 2 : 3;
            race.events.unshift(`🟡 SAFETY CAR in pista al giro ${car.lap}!`);
          } else if (neutralRoll < neutralProb) {
            race.vsc = true;
            race.vscLapsLeft = race.isSprint ? 1 : 2;
            race.events.unshift(`🟡 VIRTUAL SAFETY CAR (VSC) al giro ${car.lap}: passo controllato e pit più rapidi!`);
          }
        }
        return;
      } else if (drvCrashRoll) {
        if (Math.random() < 0.72) {
          car.retired = true;
          car.retiredCause = 'crash';
          car.retiredDetail = inDuel ? 'Contatto in duello' : 'Errore di guida / Barriere';
          car.accidentFault = true;
          const repairCost = chargeCrashRepairCost(car.teamId, drvObj, race.isSprint ? 'Gara Sprint' : 'Gara GP', 'Incidente e ritiro', 1.6, 2.8);
          race.events.unshift(`💥 Giro ${car.lap}: ERRORE PILOTA / INCIDENTE — Ritiro per ${car.name} (${tm.short})!${car.isUser ? ` Danni -€${repairCost.toFixed(1)}M` : ''}`);
          if (!race.safetyCar && !race.vsc && car.lap < totalLaps - 2) {
            if (Math.random() < 0.62) {
              race.safetyCar = true;
              race.scLapsLeft = race.isSprint ? 2 : 3;
              race.events.unshift(`🟡 SAFETY CAR per incidente al giro ${car.lap}!`);
            } else {
              race.vsc = true;
              race.vscLapsLeft = race.isSprint ? 1 : 2;
              race.events.unshift(`🟡 VIRTUAL SAFETY CAR per detriti al giro ${car.lap}!`);
            }
          }
          return;
        } else {
          car.seriousError = true;
          const errSec = Number((3.2 + Math.random() * 1.8).toFixed(2));
          car.errorPenaltySec = Math.min(8.0, Number(((car.errorPenaltySec || 0) + errSec).toFixed(2)));
          if (!car.crashCharged) {
            car.crashCharged = true;
            const repairCost = chargeCrashRepairCost(car.teamId, drvObj, race.isSprint ? 'Gara Sprint' : 'Gara GP', 'Contatto grave / danni ala-fondo', 1.2, 2.1);
            if (car.isUser) {
              race.events.unshift(`⚠️ Giro ${car.lap}: CONTATTO GRAVE per ${car.code} (~-${errSec.toFixed(1)}s)! Danni stimati -€${repairCost.toFixed(1)}M (Cassa & Cap).`);
            } else {
              race.events.unshift(`⚠️ Giro ${car.lap}: errore / escursione per ${car.code} (${tm.short}, perde ~${errSec.toFixed(1)}s).`);
            }
          } else if (car.isUser || car.pos <= 10) {
            race.events.unshift(`⚠️ Giro ${car.lap}: lungo in pista per ${car.code} (perde ~${errSec.toFixed(1)}s).`);
          }
        }
      }

      let shouldPit = false;
      let targetCompound = race.isSprint ? 'S' : 'H';
      const wetness = Number(race.trackWetness ?? (race.isWet ? 45 : 0));
      const rainInt = Number(race.rainIntensity ?? (race.isWet ? 1 : 0));

      if (car.forcePitCompound) {
        shouldPit = true;
        targetCompound = car.forcePitCompound;
        car.forcePitCompound = null;
      } else if (!car.isUser && comp.wet === 0 && (wetness >= 24 || (rainInt === 2 && wetness >= 16)) && car.lap >= 2 && car.lap < totalLaps - 2) {
        shouldPit = true;
        targetCompound = (wetness >= 60 || rainInt === 2) ? 'W' : 'I';
      } else if (!car.isUser && comp.wet === 1 && rainInt === 2 && wetness >= 68 && car.lap < totalLaps - 3) {
        shouldPit = true;
        targetCompound = 'W';
      } else if (!car.isUser && comp.wet === 2 && rainInt <= 1 && wetness <= 50 && wetness >= 20 && car.lap < totalLaps - 3) {
        shouldPit = true;
        targetCompound = 'I';
      } else if (!car.isUser && comp.wet > 0 && rainInt === 0 && wetness <= 18 && car.lap >= 3 && car.lap < totalLaps - 2) {
        shouldPit = true;
        targetCompound = totalLaps - car.lap <= 16 ? 'S' : 'M';
      } else if (!race.isSprint && car.lap < totalLaps - 2) {
        if (car.pitStops === 0 && car.plannedStops >= 1 && car.lap >= car.pit1Lap) {
          shouldPit = true;
          targetCompound = car.pit1Tyre || 'H';
        } else if (car.pitStops === 1 && car.plannedStops >= 2 && car.lap >= car.pit2Lap) {
          shouldPit = true;
          targetCompound = car.pit2Tyre || 'M';
        }
      }

      if (shouldPit) {
        const crew = tm?.pitCrew || { skill: 80, consistency: 80, fatigue: 15 };
        const fullPitLoss = Number(track.pitLaneLossSec || 21.5);
        const normalTransit = Math.max(12.5, fullPitLoss - 2.6);
        const transitBase = race.vsc
          ? Number((normalTransit * 0.54).toFixed(2))
          : (race.safetyCar ? Number((normalTransit * 0.58).toFixed(2)) : normalTransit);
        const meanStop = typeof getEstimatedPitStopSeconds === 'function' ? getEstimatedPitStopSeconds(crew) : 2.7;
        const errProb = typeof getPitCrewErrorProb === 'function' ? getPitCrewErrorProb(crew) : 0.05;
        const fatPenalty = Math.max(0, (crew.fatigue ?? 15) - 50) * 0.004;
        const fastProb = Math.max(0.06, Math.min(0.32, 0.10 + ((crew.skill ?? 80) - 75) * 0.01 - fatPenalty));
        const roll = Math.random();
        let stationarySec = meanStop;
        let outcome = 'normal';
        if (roll < errProb) {
          outcome = 'error';
          stationarySec = Number((meanStop + 2.2 + Math.random() * 2.8).toFixed(2));
          if (tm?.pitCrew) tm.pitCrew.errorCount = (tm.pitCrew.errorCount || 0) + 1;
        } else if (roll < errProb + fastProb) {
          outcome = 'fast';
          stationarySec = Number(Math.max(1.85, meanStop - 0.32 - Math.random() * 0.25).toFixed(2));
        } else {
          stationarySec = Number(Math.max(2.05, meanStop + (Math.random() * 0.56 - 0.28)).toFixed(2));
        }
        if (tm?.pitCrew) {
          tm.pitCrew.lastStopSec = stationarySec;
          if (!tm.pitCrew.bestStopSec || stationarySec < tm.pitCrew.bestStopSec) {
            tm.pitCrew.bestStopSec = stationarySec;
          }
        }
        const totalPitDur = Number((transitBase + stationarySec).toFixed(2));
        car.inPit = true;
        car.wasPitLap = true;
        car.pitTimer = totalPitDur;
        car.pitDurationBase = totalPitDur;
        car.pendingPitStopSec = stationarySec;
        car.pendingPitOutcome = outcome;
        car.nextPitCompound = targetCompound;
      } else {
        car.currentLapDuration = computeDynamicLapDuration(car, track, race);
      }
    }
  });

  const active = race.cars.filter(c => !c.retired).sort((a, b) => b.distanceLaps - a.distanceLaps);
  const retired = race.cars.filter(c => c.retired);
  const leader = active[0];
  const leaderLap = leader ? leader.lap : race.currentLap;

  if (leaderLap > race.currentLap) {
    race.currentLap = leaderLap;
    if (race.safetyCar) {
      race.scLapsLeft -= 1;
      if (race.scLapsLeft <= 0) {
        race.safetyCar = false;
        race.events.unshift(`🟢 Safety Car rientra ai box al giro ${race.currentLap}: si riparte!`);
      }
    } else if (race.vsc) {
      race.vscLapsLeft -= 1;
      if (race.vscLapsLeft <= 0) {
        race.vsc = false;
        race.events.unshift(`🟢 VSC terminata al giro ${race.currentLap}: bandiera verde!`);
      }
    } else if (!race.isSprint && race.currentLap > 4 && race.currentLap < totalLaps - 4 && Math.random() < 0.012) {
      race.vsc = true;
      race.vscLapsLeft = 1;
      race.events.unshift(`🟡 VIRTUAL SAFETY CAR (detriti in pista) al giro ${race.currentLap}!`);
    }

    const wp = race.weatherPlan;
    const prevWet = !!race.isWet;
    const prevRain = race.rainIntensity ?? 0;

    if (wp) {
      if (wp.type === 'rain_coming' && race.currentLap >= wp.changeLap && race.currentLap < wp.endLap) {
        race.rainIntensity = wp.heavy ? 2 : 1;
        if (prevRain === 0) {
          race.events.unshift(`🌧️ Giro ${race.currentLap}: ${wp.heavy ? 'acquazzone intenso' : 'inizia a piovere'}! L'asfalto si sta bagnando...`);
        }
      } else if ((wp.type === 'rain_coming' || wp.type === 'rain_clearing') && race.currentLap >= wp.endLap) {
        race.rainIntensity = 0;
        if (prevRain > 0) {
          race.events.unshift(`🌤️ Giro ${race.currentLap}: smette di piovere! La pista inizierà ad asciugarsi.`);
        }
      } else if (wp.type === 'steady_wet' || (wp.type === 'rain_clearing' && race.currentLap < wp.endLap)) {
        race.rainIntensity = wp.heavy ? 2 : 1;
      } else {
        race.rainIntensity = 0;
      }
    }

    // Evoluzione progressiva trackWetness (0–100%) e trackGrip (0–100%)
    const curRain = race.rainIntensity ?? 0;
    let curWetness = Number(race.trackWetness ?? (race.isWet ? 45 : 0));
    if (curRain === 2) {
      curWetness = Math.min(100, Number((curWetness + 11.0).toFixed(1)));
    } else if (curRain === 1) {
      curWetness = Math.min(64, Number((curWetness + 6.5).toFixed(1)));
    } else {
      curWetness = Math.max(0, Number((curWetness - 5.5).toFixed(1)));
    }
    race.trackWetness = curWetness;
    race.isWet = curWetness >= 20;

    if (!prevWet && race.isWet) {
      race.events.unshift(`💧 Giro ${race.currentLap}: pista al ${Math.round(curWetness)}% di acqua — finestra ideale per ${curWetness >= 60 ? 'Full Wet (W)' : 'Intermedie (I)'}!`);
    } else if (prevWet && !race.isWet) {
      race.events.unshift(`☀️ Giro ${race.currentLap}: traiettoria asciutta (${Math.round(curWetness)}% acqua) — ora convengono le Slick!`);
    }

    if (curRain === 2) race.weather = 'Pioggia Forte';
    else if (curRain === 1) race.weather = 'Pioggia';
    else if (curWetness >= 20) race.weather = 'In Asciugatura';
    else if (curWetness >= 8) race.weather = 'Umido';
    else race.weather = 'Asciutto';

    // Team Radio contestuali di gara (meteo imminente, neutralizzazioni, opportunità undercut)
    race.radioFlags = race.radioFlags || {};
    const leadUserCar = race.cars.find(c => c.isUser && !c.retired) || null;
    if (leadUserCar) {
      if (wp && wp.type === 'rain_coming' && !race.radioFlags.rainWarn && race.currentLap >= Math.max(2, (wp.changeLap || 99) - 2) && race.currentLap < (wp.changeLap || 99)) {
        race.radioFlags.rainWarn = true;
        pushRaceTeamRadio(race, leadUserCar, 'engineer', `Radar meteo: ${wp.heavy ? 'acquazzone intenso' : 'pioggia leggera'} in arrivo tra 1-2 giri, prepara la sosta!`, 'sky');
      }
      if ((race.safetyCar || race.vsc) && !race.radioFlags[`sc_${race.currentLap}`] && !race.radioFlags.lastScRadioLap) {
        race.radioFlags.lastScRadioLap = race.currentLap;
        const pitWinCheck = computeIdealPitWindowForCar(leadUserCar, race, track);
        if (pitWinCheck.scBonus && !race.isSprint) {
          pushRaceTeamRadio(race, leadUserCar, 'engineer', `${race.safetyCar ? 'Safety Car' : 'VSC'} in pista! Finestra pit vantaggiosa, puoi risparmiare ~9s ai box!`, 'amber');
        }
      } else if (!race.safetyCar && !race.vsc) {
        race.radioFlags.lastScRadioLap = null;
      }
      if (!race.isSprint && race.currentLap >= 6 && race.currentLap < totalLaps - 5) {
        race.cars.filter(uc => uc.isUser && !uc.retired && !uc.inPit).forEach(uc => {
          uc.radioFlags = uc.radioFlags || {};
          const radar = computeLiveUndercutRadar(uc, race, track);
          const underItem = radar.find(r => r.type === 'undercut' || r.type === 'cover');
          if (underItem && !uc.radioFlags[`und_${underItem.code}`]) {
            uc.radioFlags[`und_${underItem.code}`] = true;
            if (underItem.type === 'undercut') {
              pushRaceTeamRadio(race, uc, 'engineer', `Siamo a ${underItem.gapSec}s da ${underItem.code}: possiamo provare l'undercut a fine giro!`, 'emerald');
            } else {
              pushRaceTeamRadio(race, uc, 'engineer', `Attenzione, ${underItem.code} è rientrato ai box (+${underItem.gapSec}s): dobbiamo coprire subito!`, 'rose');
            }
          }
        });
      }
    }
  }

  // Evoluzione continua dell'aderenza in base alle auto che girano in pista (+ pioggia / SC)
  const onTrackCount = active.filter(c => !c.inPit).length;
  const curRainLive = race.rainIntensity ?? 0;
  const curWetLive = Number(race.trackWetness ?? (race.isWet ? 45 : 0));
  const curGripLive = Number(race.trackGrip ?? (race.isWet ? 50 : 75));
  const paceEnergy = race.safetyCar ? 0.15 : (race.vsc ? 0.55 : 1.0);
  if (curRainLive === 0 && curWetLive < 14) {
    const gripStep = (onTrackCount > 0 && !race.safetyCar)
      ? simSec * (onTrackCount * 0.00024) * paceEnergy
      : -simSec * 0.0012;
    race.trackGrip = Math.max(48, Math.min(100, Number((curGripLive + gripStep).toFixed(3))));
  } else {
    const rainWash = curRainLive === 2 ? 0.024 : (curRainLive === 1 ? 0.011 : 0);
    const carClear = (curRainLive === 0 && onTrackCount > 0)
      ? (onTrackCount * 0.00028 * paceEnergy)
      : (onTrackCount * 0.00008 * paceEnergy);
    const wetTarget = Math.max(36, 70 - curWetLive * 0.34);
    const pullToWet = curGripLive > wetTarget && curRainLive > 0 ? -0.012 : 0;
    const netDelta = simSec * (carClear - rainWash + pullToWet);
    race.trackGrip = Math.max(36, Math.min(100, Number((curGripLive + netDelta).toFixed(3))));
  }

  active.forEach((c, idx) => {
    c.pos = idx + 1;
    if (idx === 0 || !leader) {
      c.gapToLeader = 0;
    } else {
      const lapDiff = Math.max(0, leader.distanceLaps - c.distanceLaps);
      c.gapToLeader = Number((lapDiff * trackBase).toFixed(2));
    }
  });
  retired.forEach((c, idx) => {
    c.pos = active.length + idx + 1;
  });

  if (leader && leader.lap >= totalLaps) {
    if (race.isSprint) {
      finalizeSprintRaceResults();
    } else {
      finalizeRaceResults();
    }
  }
}

function applyWeekendComponentWear(race) {
  if (!race || !Array.isArray(race.cars)) return;
  const track = CALENDAR_2026[gameState.round - 1] || CALENDAR_2026[0];
  const refLaps = Math.max(12, race.totalLaps || track.laps || 56);
  const stressFactor = Math.max(0.86, Math.min(1.16, 0.94 + ((Number(track.tyreWearFactor || 1.0) - 0.95) * 0.24)));
  const sprintScale = race.isSprint ? 0.25 : 1.0;

  race.cars.forEach(c => {
    const tm = getTeam(c.teamId);
    if (!tm) return;
    const teamDrivers = (gameState.drivers || []).filter(d => d.teamId === tm.id);
    const carNum = teamDrivers[1]?.id === c.driverId ? 2 : 1;
    const parts = (gameState.garageParts?.[tm.id] || []).filter(p => p.assignedCar === carNum);
    tm.carComponentPools = tm.carComponentPools || createDefaultCarComponentPools();
    const pool = tm.carComponentPools[carNum];

    const completedLoad = c.engineLoadLaps > 0 ? c.engineLoadLaps : Math.max(2, c.lap || 10);
    const raceFrac = Math.max(0.15, Math.min(1.12, completedLoad / refLaps));

    const puGain = Math.max(1, Math.round(2.6 * raceFrac * stressFactor * sprintScale));
    const gbGain = Math.max(1, Math.round(2.4 * raceFrac * stressFactor * sprintScale));
    const elGain = Math.max(1, Math.round(2.7 * raceFrac * stressFactor * sprintScale));

    const puPart = parts.find(p => p.slot === 'pu');
    const chPart = parts.find(p => p.slot === 'chassis');

    pool.powerUnitWear = Math.min(100, Math.round((pool.powerUnitWear ?? puPart?.wear ?? 0) + puGain));
    pool.gearboxWear = Math.min(100, Math.round((pool.gearboxWear ?? chPart?.wear ?? 0) + gbGain));
    pool.electronicsWear = Math.min(100, Math.round((pool.electronicsWear ?? 0) + elGain));

    if (puPart) puPart.wear = pool.powerUnitWear;
    if (chPart) chPart.wear = pool.gearboxWear;

    if (c.isUser) {
      if (pool.powerUnitWear >= 70 || pool.gearboxWear >= 70 || pool.electronicsWear >= 70) {
        gameState.newsFeed.unshift(`GARAGE Auto #${carNum} (${c.code}): usura elevata (PU ${pool.powerUnitWear}%, Cambio ${pool.gearboxWear}%, Elettr. ${pool.electronicsWear}%). Valuta la sostituzione in Garage.`);
      }
    } else if (pool) {
      // Anche i team IA sostituiscono PU/Cambio/Elettronica se >= 78% usura, rispettando le quote FIA
      if (pool.powerUnitWear >= 78) {
        pool.powerUnitWear = 0;
        if (puPart) puPart.wear = 0;
        pool.puUsed = (pool.puUsed || 1) + 1;
        if (pool.puUsed > 4) {
          pool.gridPenalty = (pool.gridPenalty || 0) + 10;
          pushMediaQuote('Regolamento FIA', `${tm.name} (${c.code}): sostituita Power Unit (${pool.puUsed}/4), +10 pos. al prossimo GP.`);
        }
      }
      if (pool.gearboxWear >= 78) {
        pool.gearboxWear = 0;
        if (chPart) chPart.wear = 0;
        pool.chassisUsed = (pool.chassisUsed || 1) + 1;
        if (pool.chassisUsed > 4) {
          pool.gridPenalty = (pool.gridPenalty || 0) + 5;
        }
      }
      if (pool.electronicsWear >= 78) {
        pool.electronicsWear = 0;
        pool.electronicsUsed = (pool.electronicsUsed || 1) + 1;
        if (pool.electronicsUsed > 3) {
          pool.gridPenalty = (pool.gridPenalty || 0) + 5;
        }
      }
    }
  });
}

function buildPostRaceHighlights(race, classification, track) {
  const validRows = (classification || []).filter(r => typeof r.pos === 'number');
  const podium = validRows.slice(0, 3).map(r => ({
    pos: r.pos,
    driverId: r.driverId,
    name: r.name,
    code: r.code,
    teamName: r.teamName,
    teamColor: r.teamColor,
    isUser: r.isUser,
    gridPos: r.gridPos || r.pos,
    delta: (r.gridPos || r.pos) - r.pos
  }));

  const userRows = (classification || []).filter(r => r.isUser).map(r => ({
    pos: r.pos,
    driverId: r.driverId,
    name: r.name,
    code: r.code,
    gridPos: r.gridPos || (typeof r.pos === 'number' ? r.pos : 22),
    delta: typeof r.pos === 'number' ? ((r.gridPos || r.pos) - r.pos) : null,
    pts: r.pts || 0,
    stints: r.stints || []
  }));

  const bestGain = validRows
    .map(r => ({ ...r, delta: (r.gridPos || r.pos) - r.pos }))
    .sort((a, b) => b.delta - a.delta)[0] || null;

  const interestingEvents = (race.events || [])
    .filter(ev => !ev.startsWith('⏱️'))
    .slice(0, 5);

  return {
    trackName: track?.name || '',
    trackFlag: track?.flag || '🏁',
    isSprint: !!race?.isSprint,
    totalLaps: race?.totalLaps || track?.laps || 0,
    podium,
    userRows,
    bestGain: bestGain && bestGain.delta > 0 ? bestGain : null,
    fastestLap: race?.fastestLap || null,
    fastestPitStop: race?.fastestPitStop || null,
    keyMoments: interestingEvents
  };
}

function finalizeSprintRaceResults() {
  const w = gameState.weekend;
  const race = w.sprintRace;
  const track = CALENDAR_2026[gameState.round - 1] || CALENDAR_2026[0];
  const userTeam = getUserTeam();
  const sprintPointsMap = [8, 7, 6, 5, 4, 3, 2, 1];

  race.finished = true;
  race.paused = true;
  applyWeekendComponentWear(race);

  const ordered = [...race.cars].sort((a, b) => {
    if (a.retired && !b.retired) return 1;
    if (!a.retired && b.retired) return -1;
    return a.pos - b.pos;
  });

  const sprintExpMap = typeof computeCarPotentialExpectedPositions === 'function' ? computeCarPotentialExpectedPositions() : {};
  let sprintIncome = 0;
  const classification = ordered.map((c, idx) => {
    const pos = c.retired ? 'RIT' : idx + 1;
    const pts = (!c.retired && typeof pos === 'number' && sprintPointsMap[pos - 1]) ? sprintPointsMap[pos - 1] : 0;
    const drv = gameState.drivers.find(d => d.id === c.driverId);
    const tm = getTeam(c.teamId);

    if (drv) {
      drv.points = (drv.points || 0) + pts;
      const sprintFat = (drv.staminaShield || 0) > 0 ? 4 : 6;
      drv.fatigue = Math.min(100, (drv.fatigue ?? 15) + sprintFat);
    }
    if (tm) {
      tm.points = (tm.points || 0) + pts;
    }

    if (c.isUser && !c.retired && typeof pos === 'number') {
      if (pts > 0) sprintIncome = Number((sprintIncome + pts * 0.14).toFixed(1));
      if (pos <= 3) sprintIncome = Number((sprintIncome + 0.5).toFixed(1));
      const expP = sprintExpMap[c.driverId] || 11;
      const sDelta = Math.max(-3, Math.min(3, Math.round((expP - pos) * 0.45)));
      if (sDelta !== 0) adjustDriverMood(c.driverId, sDelta, `Sprint chiusa in P${pos} (atteso P${expP})`);
    } else if (c.isUser && c.retired) {
      adjustDriverMood(c.driverId, c.accidentFault ? -3 : -1, c.accidentFault ? 'Incidente nella Sprint' : 'Ritiro tecnico nella Sprint');
    } else if (!c.isUser && tm && pts > 0) {
      tm.budget = Number((tm.budget + pts * 0.08).toFixed(1));
    }

    return {
      pos,
      gridPos: c.gridPos || (idx + 1),
      driverId: c.driverId,
      name: c.name,
      code: c.code,
      teamId: c.teamId,
      teamName: c.teamName,
      teamColor: c.teamColor,
      isUser: c.isUser,
      tyre: c.tyre,
      stints: [...(c.completedStints || []).map(s => s.compound), c.tyre],
      pitStops: c.pitStops,
      bestLap: c.bestLapSec,
      pts
    };
  });

  if (sprintIncome > 0) {
    userTeam.budget = Number((userTeam.budget + sprintIncome).toFixed(1));
  }
  gameState.teams.forEach(t => {
    if (t.pitCrew) {
      t.pitCrew.fatigue = Math.min(100, (t.pitCrew.fatigue ?? 10) + 5);
    }
  });
  const highlights = buildPostRaceHighlights(race, classification, track);
  w.sprintResults = { classification, sprintIncome, trackName: track.name, fastestLap: race.fastestLap || null, fastestPitStop: race.fastestPitStop || null, highlights };
  w.phase = 'sprint_summary';
  pushMediaQuote('Stampa Sprint', `Sprint ${track.name}: vince ${classification[0]?.name || ''}!`);
  showToast(`⚡ Sprint completata!${sprintIncome > 0 ? ` Bonus +€${sprintIncome.toFixed(1)}M` : ''}`, 'success');
  saveGame();
  renderApp();
}

function continueAfterSprintSummary() {
  const { sat } = getRoundWeekendDates(gameState.round, gameState.season);
  if ((gameState.currentDate || '2026-02-23') < sat) {
    gameState.weekend.phase = 'quali';
    gameState.weekend.quali = null;
    showToast(`🔒 Qualifiche GP disponibili da ${formatShortDateIT(sat)}!`, 'info');
  } else {
    initLiveQualifyingSession(false);
    showToast('Sabato pomeriggio: Qualifiche ufficiali del GP (Q1)!', 'info');
  }
  saveGame();
  renderApp();
}

function finalizeRaceResults() {
  const w = gameState.weekend;
  const race = w.race;
  const track = CALENDAR_2026[gameState.round - 1] || CALENDAR_2026[0];
  const sponsor = getActiveSponsor();
  const userTeam = getUserTeam();
  const pointsTable = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];

  race.finished = true;
  race.paused = true;
  applyWeekendComponentWear(race);

  // Controllo regola FIA: obbligo di almeno 2 mescole diverse sull'asciutto (decade se usate I o W)
  race.cars.forEach(c => {
    const usedList = [...(c.completedStints || []).map(s => s.compound), c.tyre];
    const check = checkTwoCompoundRuleCompliance(usedList);
    c.dsqCompoundRule = !c.retired && !check.compliant;
    if (c.dsqCompoundRule) {
      race.events.unshift(`🚫 SQUALIFICA FIA: ${c.name} (${c.code}) escluso per aver usato una sola mescola sull'asciutto!`);
      pushMediaQuote('Commissari FIA', `SQUALIFICA a ${track.name}: ${c.name} ha completato il GP sull'asciutto con una sola mescola (${c.tyre}).`);
    }
  });

  const ordered = [...race.cars].sort((a, b) => {
    const rankA = a.retired ? 2 : (a.dsqCompoundRule ? 1 : 0);
    const rankB = b.retired ? 2 : (b.dsqCompoundRule ? 1 : 0);
    if (rankA !== rankB) return rankA - rankB;
    return a.pos - b.pos;
  });

  const userCommLv = typeof getTeamHqLevel === 'function' ? getTeamHqLevel(userTeam, 'hqCommercial') : 5;
  const userHqGpIncome = Number((Math.max(0, userCommLv - 1) * 0.20).toFixed(1));
  let gpIncome = Number((sponsor.perRace + userHqGpIncome).toFixed(1));
  const classification = ordered.map((c, idx) => {
    const pos = c.retired ? 'RIT' : (c.dsqCompoundRule ? 'SQ' : idx + 1);
    const pts = (!c.retired && !c.dsqCompoundRule && typeof pos === 'number' && pointsTable[pos - 1]) ? pointsTable[pos - 1] : 0;
    const drv = gameState.drivers.find(d => d.id === c.driverId);
    const tm = getTeam(c.teamId);

    if (drv) {
      drv.points = (drv.points || 0) + pts;
      if (pos === 1) drv.wins = (drv.wins || 0) + 1;
      if (typeof pos === 'number' && pos <= 3) drv.podiums = (drv.podiums || 0) + 1;
      const baseFat = c.retired ? 8 : 16;
      const medLv = tm && typeof getTeamHqLevel === 'function' ? getTeamHqLevel(tm, 'medical') : 5;
      const medMult = Math.max(0.80, 1 - Math.max(0, medLv - 5) * 0.04);
      const shieldedFat = (drv.staminaShield || 0) > 0 ? baseFat * 0.6 : baseFat;
      const finalFat = Math.max(3, Math.round(shieldedFat * medMult));
      if ((drv.staminaShield || 0) > 0) drv.staminaShield = 0;
      drv.fatigue = Math.min(100, (drv.fatigue ?? 15) + finalFat);
    }
    if (tm) {
      tm.points = (tm.points || 0) + pts;
      if (pos === 1) tm.wins = (tm.wins || 0) + 1;
      if (typeof pos === 'number' && pos <= 3) tm.podiums = (tm.podiums || 0) + 1;
    }

    if (c.isUser && !c.retired && !c.dsqCompoundRule && typeof pos === 'number') {
      if (pts > 0) gpIncome = Number((gpIncome + pts * sponsor.pointsBonus).toFixed(1));
      if (pos <= 3) gpIncome = Number((gpIncome + sponsor.podiumBonus).toFixed(1));
      if (pos === 1) gpIncome = Number((gpIncome + sponsor.winBonus).toFixed(1));
    } else if (!c.isUser && tm) {
      const aiCommLv = typeof getTeamHqLevel === 'function' ? getTeamHqLevel(tm, 'hqCommercial') : 5;
      const aiHqBonus = Math.max(0, aiCommLv - 1) * 0.10;
      const aiBonus = 0.7 + aiHqBonus + pts * 0.14 + (typeof pos === 'number' && pos <= 3 ? 0.8 : 0);
      tm.budget = Number((tm.budget + aiBonus).toFixed(1));
    }

    return {
      pos,
      gridPos: c.gridPos || (idx + 1),
      dsqReason: c.dsqCompoundRule ? '1 mescola dry (Regola FIA)' : null,
      retired: !!c.retired,
      accidentFault: !!c.accidentFault,
      seriousError: !!c.seriousError,
      dsqCompoundRule: !!c.dsqCompoundRule,
      driverId: c.driverId,
      name: c.name,
      code: c.code,
      teamId: c.teamId,
      teamName: c.teamName,
      teamColor: c.teamColor,
      isUser: c.isUser,
      tyre: c.tyre,
      tyreWearEnd: Math.round(c.tyreWear || 0),
      stints: [...(c.completedStints || []).map(s => s.compound), c.tyre],
      pitStops: c.pitStops,
      bestLap: c.bestLapSec,
      pts
    };
  });

  // Aggiornamento Morale (60% potenziale auto / 25% compagno / 15% errori + pressione Top Team) + Crescita/Crollo attributi e potenziale post-GP
  evaluatePostSessionDriverMoraleAndOvr('race', classification.map((row, idx) => ({
    driverId: row.driverId,
    teamId: row.teamId,
    pos: typeof row.pos === 'number' ? row.pos : (idx + 1),
    gridPos: row.gridPos,
    tyreWearEnd: row.tyreWearEnd,
    hasFastestLap: !!(race.fastestLap && race.fastestLap.driverId === row.driverId),
    retired: row.retired,
    accidentFault: row.accidentFault,
    seriousError: row.seriousError,
    dsqCompoundRule: row.dsqCompoundRule
  })), track);

  if (typeof recordTelemetryRaceSession === 'function') {
    recordTelemetryRaceSession(race, classification);
  }
  if (typeof recordCareerRaceResults === 'function') {
    recordCareerRaceResults(race, classification, track);
  }
  if (typeof evaluateBoardConfidencePostGp === 'function') {
    evaluateBoardConfidencePostGp(classification, track);
  }

  userTeam.budget = Number((userTeam.budget + gpIncome).toFixed(1));
  gameState.teams.forEach(t => {
    if (t.pitCrew) {
      const teamStops = race.cars.filter(c => c.teamId === t.id).reduce((s, c) => s + (c.pitStops || 0), 0);
      t.pitCrew.fatigue = Math.min(100, (t.pitCrew.fatigue ?? 10) + 9 + Math.min(10, teamStops * 2));
    }
  });
  const flRow = race.fastestLap ? classification.find(r => r.driverId === race.fastestLap.driverId && r.pos !== 'SQ') : null;
  if (flRow) {
    const flDrv = gameState.drivers.find(d => d.id === flRow.driverId);
    if (flDrv) flDrv.fastestLaps = (flDrv.fastestLaps || 0) + 1;
  }
  gameState.completedRounds = gameState.completedRounds || [];
  gameState.completedRounds.push({
    season: gameState.season,
    round: gameState.round,
    gpName: track.name,
    winner: classification[0]?.name || '',
    fastestLapDriver: race.fastestLap?.name || '',
    gpIncome
  });

  const crashRepairs = [...(w.weekendCrashRepairs || [])];
  const highlights = buildPostRaceHighlights(race, classification, track);
  w.results = {
    classification,
    gpIncome,
    crashRepairs,
    trackName: track.name,
    fastestLap: race.fastestLap || null,
    fastestPitStop: race.fastestPitStop || null,
    highlights
  };
  w.phase = 'summary';
  generatePostSessionPress('race', { classification });
  const totalCrashCost = crashRepairs.reduce((s, r) => s + Number(r.cost || 0), 0);
  showToast(`Bandiera a scacchi! Incasso GP: +€${gpIncome.toFixed(1)}M${totalCrashCost > 0 ? ` · Danni -€${totalCrashCost.toFixed(1)}M` : ''}`, 'success');
  saveGame();
  renderApp();
}

function continueAfterRaceSummary() {
  const { sun } = getRoundWeekendDates(gameState.round, gameState.season);
  gameState.currentDate = addDaysToIsoDate(sun, 1);
  if (typeof processMonthlyFixedCostsIfNeeded === 'function') {
    processMonthlyFixedCostsIfNeeded(false);
  }
  gameState.isRaceWeekendActive = false;

  if (gameState.round < CALENDAR_2026.length) {
    const prevPeriod = typeof getCurrentAtrPeriod === 'function' ? getCurrentAtrPeriod(gameState.round) : 1;
    gameState.round += 1;
    const nextPeriod = typeof getCurrentAtrPeriod === 'function' ? getCurrentAtrPeriod(gameState.round) : 1;
    if (nextPeriod !== prevPeriod && typeof ensureTeamAtrForCurrentPeriod === 'function') {
      const orderedAtr = typeof getTeamsOrderedForAtrRank === 'function' ? getTeamsOrderedForAtrRank(gameState.teams) : gameState.teams;
      gameState.teams.forEach(t => ensureTeamAtrForCurrentPeriod(t, true, orderedAtr));
      const uAtr = getUserTeam()?.atr;
      pushMediaQuote('Regolamento ATR', `Periodo 2 ATR aperto (scala inversa Costruttori): ${getUserTeam()?.name} riceve ${uAtr?.hoursMax || 180}h di Galleria del Vento.`);
    }
    gameState.weekend = initWeekendState(gameState.round, gameState.userTeamId, gameState.drivers);
    generatePaddockPressForRound(gameState.round);
    gameState.activeTab = 'hub';
    showToast(`📅 ${formatCareerDateIT(gameState.currentDate)} — Verso il GP ${gameState.round}: ${CALENDAR_2026[gameState.round - 1].name}!`, 'info');
    saveGame();
    renderApp();
  } else if (typeof openOffSeasonMarketWindow === 'function') {
    openOffSeasonMarketWindow();
  } else {
    applyEndOfSeasonPrizesAndReset();
    saveGame();
    renderApp();
  }
}

function applyEndOfSeasonPrizesAndReset() {
  ensureMarketAndAiDefaults();
  const sortedTeams = [...gameState.teams].sort((a, b) => (b.points || 0) - (a.points || 0) || (b.wins || 0) - (a.wins || 0));
  const sortedDriversLast = [...gameState.drivers].filter(d => d.teamId).sort((a, b) => (b.points || 0) - (a.points || 0) || (b.wins || 0) - (a.wins || 0) || b.ovr - a.ovr);
  const champDriver = sortedDriversLast[0];
  const champDriverTeam = champDriver ? getTeam(champDriver.teamId) : null;
  const champTeam = sortedTeams[0];
  const userPosIdx = sortedTeams.findIndex(t => t.id === gameState.userTeamId);
  const userTmObj = getUserTeam();

  gameState.hallOfFame = gameState.hallOfFame || [];
  if (!gameState.hallOfFame.some(h => h.season === gameState.season)) {
    gameState.hallOfFame.unshift({
      season: gameState.season,
      championDriver: champDriver?.name || '-',
      championDriverTeam: champDriverTeam?.short || '-',
      championDriverPts: champDriver?.points || 0,
      championTeam: champTeam?.name || '-',
      championTeamPts: champTeam?.points || 0,
      userTeamName: userTmObj?.name || '-',
      userPos: userPosIdx >= 0 ? userPosIdx + 1 : 11,
      userPts: userTmObj?.points || 0
    });
  }

  sortedTeams.forEach((t, idx) => {
    const prize = FOM_PRIZE_POOL[idx] || 33.0;
    const wages = getDriversWageBill(t.id);
    t.budget = Number((t.budget + prize - wages).toFixed(1));
    if (t.id !== gameState.userTeamId && t.budget < 22.0) {
      // Ricapitalizzazione minima soci per mantenere competitive le scuderie IA
      t.budget = 22.0;
    }
    if (t.id === gameState.userTeamId) {
      pushMediaQuote('Fine Stagione FOM', `Chiusa la stagione ${gameState.season} in P${idx + 1} Costruttori: premio FOM +€${prize.toFixed(1)}M, monte ingaggi -€${wages.toFixed(1)}M.`);
    }
  });

  if (gameState.season < gameState.maxSeasons) {
    // Decrementa contratti, invecchia piloti e svincolati
    gameState.drivers.forEach(d => {
      d.points = 0;
      d.wins = 0;
      d.podiums = 0;
      d.age = (d.age || 25) + 1;
      d.contract = Math.max(0, (d.contract || 1) - 1);
      d.fatigue = 10;
    });
    (gameState.freeAgents || []).forEach(fa => {
      fa.points = 0;
      fa.wins = 0;
      fa.podiums = 0;
      fa.age = (fa.age || 23) + 1;
      fa.fatigue = 10;
    });

    // Reset Budget Cap e sviluppi in corso di fine anno + mercato IA & adeguamento regolamenti
    gameState.capSpent = 0.0;
    gameState.aiPendingUpgrades = [];
    gameState.lastAiSillySeasonRound = 0;
    gameState.completedRounds = [];
    gameState.teams.forEach(t => {
      t.capSpent = 0.0;
      t.points = 0;
      t.wins = 0;
      t.podiums = 0;
    });
    if (gameState.careerRecords?.teammateH2H) {
      gameState.careerRecords.teammateH2H.season = {};
    }

    if (typeof processOffSeasonAiMarket === 'function') {
      processOffSeasonAiMarket();
    }
    if (typeof applyWinterMoraleReset === 'function') {
      applyWinterMoraleReset();
    }
    if (typeof processOffSeasonRegulations === 'function') {
      processOffSeasonRegulations(sortedTeams);
    }

    gameState.season += 1;
    gameState.round = 1;
    // Primo lunedì utile di fine febbraio del nuovo anno
    const feb22 = new Date(Date.UTC(gameState.season, 1, 22));
    const offsetToMonday = (8 - feb22.getUTCDay()) % 7;
    feb22.setUTCDate(feb22.getUTCDate() + offsetToMonday);
    gameState.currentDate = toIsoDateUTC(feb22);
    gameState.lastMonthlyBillingYm = gameState.currentDate.slice(0, 7);
    gameState.isRaceWeekendActive = false;

    if (typeof triggerAiPreSeasonDevelopment === 'function') {
      triggerAiPreSeasonDevelopment();
    }

    gameState.weekend = initWeekendState(1, gameState.userTeamId, gameState.drivers);
    generatePaddockPressForRound(1);
    gameState.activeTab = 'hub';
    showToast(`Benvenuti nella stagione ${gameState.season} (${formatCareerDateIT(gameState.currentDate)})!`, 'success');
  } else {
    showToast('Ciclo di 7 stagioni completato! Consulta l\'Albo d\'Oro o gestisci i salvataggi.', 'info');
  }
}

// =========================================================
// AGGIORNAMENTO SELETTIVO DOM & LOOP ANIMAZIONE FLUIDO (60 FPS)
// =========================================================
function updateTrackDotsDomOnly(track, dots) {
  if (typeof document === 'undefined') return;
  const trackPath = track.svgPath || track.path;
  const startOff = Number(track.startOffset ?? 0);
  const mainPathEl = document.getElementById('live-track-main-path');
  let totalLen = 0;
  const useLiveSvgPath = mainPathEl && typeof mainPathEl.getTotalLength === 'function';
  if (useLiveSvgPath) {
    try {
      totalLen = mainPathEl.getTotalLength();
    } catch (e) {
      totalLen = 0;
    }
  }
  const pathPoints = (!totalLen && typeof getCachedTrackPoints === 'function')
    ? getCachedTrackPoints(track.round, trackPath)
    : [];

  const pitStartX = 190;
  const pitEndX = 410;
  const pitY = 368;

  dots.forEach(d => {
    const circle = document.getElementById(`track-dot-${d.code}`);
    if (!circle) return;
    let cx = 300;
    let cy = pitY;
    if (d.inPit) {
      const pFrac = Math.max(0, Math.min(1, d.pitProgress ?? 0.5));
      cx = pitStartX + (pitEndX - pitStartX) * pFrac;
      cy = pitY;
    } else if (totalLen > 0) {
      const prog = (((d.trackProgress + startOff) % 1) + 1) % 1;
      const pt = mainPathEl.getPointAtLength(prog * totalLen);
      cx = pt.x;
      cy = pt.y;
    } else if (pathPoints.length > 0) {
      const prog = (((d.trackProgress + startOff) % 1) + 1) % 1;
      const idx = Math.min(pathPoints.length - 1, Math.floor(prog * pathPoints.length));
      cx = pathPoints[idx].x;
      cy = pathPoints[idx].y;
    }
    circle.setAttribute('cx', cx.toFixed(1));
    circle.setAttribute('cy', cy.toFixed(1));
    const lbl = document.getElementById(`track-label-${d.code}`);
    if (lbl) {
      lbl.setAttribute('x', (cx + 11).toFixed(1));
      lbl.setAttribute('y', (cy + 4).toFixed(1));
    }
  });
}

function updateLiveSessionDomOnly() {
  if (!gameState || !gameState.weekend || typeof document === 'undefined') return;
  const w = gameState.weekend;
  const track = CALENDAR_2026[gameState.round - 1] || CALENDAR_2026[0];

  if (w.phase === 'quali' || w.phase === 'sprint_quali') {
    const { q, stages } = getActiveQualiContext();
    if (!q) return;
    const mins = Math.floor(q.timeLeftSec / 60);
    const secs = Math.floor(q.timeLeftSec % 60);
    const hasCutoff = stages && q.stageIndex < stages.length - 1;
    const isUrgentWindow = hasCutoff && !q.stageFinished && q.timeLeftSec <= 120;
    const clockEl = document.getElementById('quali-clock');
    if (clockEl) {
      clockEl.textContent = `⏱️ ${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      clockEl.className = `font-mono-num text-base font-black ${isUrgentWindow ? 'text-red-400 animate-pulse' : 'text-amber-300'}`;
    }

    const grip = Math.round(q.trackGrip ?? (q.isWet ? 45 : 65));
    const gripPenaltySec = (((100 - grip) / 100) * 1.45).toFixed(2);
    const gripTextEl = document.getElementById('quali-grip-val');
    if (gripTextEl) gripTextEl.textContent = `${grip}%`;
    const gripImpEl = document.getElementById('quali-grip-impact');
    if (gripImpEl) gripImpEl.textContent = `+${gripPenaltySec}s`;
    const gripBarEl = document.getElementById('quali-grip-bar');
    if (gripBarEl) gripBarEl.style.width = `${grip}%`;

    const activeDrivers = getSortedQualiActive(q);
    updateTrackDotsDomOnly(track, activeDrivers.map(p => ({
      code: p.code,
      inPit: p.status === 'pit',
      pitProgress: p.pitProgress,
      trackProgress: p.trackProgress
    })));
    activeDrivers.forEach(p => {
      if (!p.isUser) return;
      const cardSecEl = document.getElementById(`quali-sectors-${p.driverId}`);
      if (cardSecEl) {
        cardSecEl.innerHTML = renderQualiSectorStripHtml(q, p);
      }
      const towerSecEl = document.getElementById(`quali-tower-sectors-${p.driverId}`);
      if (towerSecEl) {
        towerSecEl.innerHTML = renderQualiTimingMiniSectorsHtml(q, p);
      }
    });
    if (typeof renderQualiEliminationRiskBannerHtml === 'function') {
      const riskHtml = renderQualiEliminationRiskBannerHtml(q, stages, activeDrivers);
      const desktopRiskEl = document.getElementById('quali-risk-banner');
      if (desktopRiskEl) desktopRiskEl.innerHTML = riskHtml;
      const mobileRiskEl = document.getElementById('quali-risk-banner-mobile');
      if (mobileRiskEl) mobileRiskEl.innerHTML = riskHtml;
    }
    return;
  }

  if (w.phase === 'race' || w.phase === 'sprint_race') {
    const race = getActiveRaceContext();
    if (!race || !Array.isArray(race.cars)) return;

    const ordered = [...race.cars].sort((a, b) => a.pos - b.pos);
    updateTrackDotsDomOnly(track, ordered.filter(c => !c.retired).map(c => ({
      code: c.code,
      inPit: c.inPit,
      pitProgress: c.inPit ? Math.max(0, Math.min(1, 1 - (c.pitTimer / (c.pitDurationBase || Number(track.pitLaneLossSec || 21.5))))) : 0,
      trackProgress: c.distanceLaps
    })));

    const gripEl = document.getElementById('race-grip-val');
    if (gripEl) gripEl.textContent = `${Math.round(race.trackGrip ?? 80)}%`;
    const wetEl = document.getElementById('race-wetness-val');
    if (wetEl) wetEl.textContent = `${Math.round(race.trackWetness ?? 0)}%`;

    race.cars.forEach(c => {
      const gapEl = document.getElementById(`live-gap-${c.driverId}`);
      if (gapEl) {
        gapEl.textContent = c.retired
          ? 'RIT'
          : (c.inPit ? 'IN PIT' : (c.pos === 1 ? 'LEADER' : `+${Number(c.gapToLeader || 0).toFixed(1)}s`));
      }
      if (c.isUser) {
        const wearPct = Math.round(c.tyreWear || 0);
        const lifePct = Math.max(0, 100 - wearPct);
        const wearTextEl = document.getElementById(`car-wear-text-${c.driverId}`);
        if (wearTextEl) {
          wearTextEl.textContent = `Usura ${wearPct}% (Vita ${lifePct}%)${!race.isSprint ? ` · Pit ${c.pitStops}/${c.plannedStops}` : ''}`;
        }
        const wearBarEl = document.getElementById(`car-wear-bar-${c.driverId}`);
        if (wearBarEl) {
          wearBarEl.style.width = `${lifePct}%`;
        }
        const timelinePinEl = document.getElementById(`car-timeline-pos-${c.driverId}`);
        if (timelinePinEl) {
          const total = Math.max(1, race.totalLaps || track.laps || 56);
          const pct = Math.min(100, Math.max(0, (c.distanceLaps / total) * 100));
          timelinePinEl.style.left = `${pct.toFixed(1)}%`;
        }
        const miniCarEl = document.getElementById(`mobile-mini-car-${c.driverId}`);
        if (miniCarEl) {
          const miniGap = c.retired ? 'RIT' : (c.inPit ? 'PIT' : (c.pos === 1 ? 'P1' : `+${Number(c.gapToLeader || 0).toFixed(1)}s`));
          miniCarEl.textContent = `P${c.retired ? 'R' : c.pos} ${c.code} ${miniGap}`;
        }
        if (Array.isArray(c.lastSectors) && c.lastSectors.length === 3) {
          const secEl = document.getElementById(`car-sectors-${c.driverId}`);
          if (secEl) {
            secEl.innerHTML = `<span><strong class="text-sky-300">S1</strong> ${c.lastSectors[0].toFixed(2)}s</span><span><strong class="text-amber-300">S2</strong> ${c.lastSectors[1].toFixed(2)}s</span><span><strong class="text-purple-300">S3</strong> ${c.lastSectors[2].toFixed(2)}s</span>`;
          }
        }
        const pitWinEl = document.getElementById(`car-pitwin-${c.driverId}`);
        if (pitWinEl) {
          const pw = computeIdealPitWindowForCar(c, race, track);
          pitWinEl.textContent = pw.label || '';
        }
        const tacEl = document.getElementById(`car-tactics-${c.driverId}`);
        if (tacEl) {
          const alerts = computeLiveUndercutRadar(c, race, track);
          tacEl.innerHTML = alerts.length
            ? alerts.map(a => {
                const cls = a.tone === 'emerald'
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : (a.tone === 'rose'
                    ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                    : (a.tone === 'amber'
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                      : (a.tone === 'sky' ? 'bg-sky-500/15 border-sky-500/40 text-sky-300' : 'bg-slate-800/80 border-slate-700 text-slate-300')));
                return `<span class="px-2 py-0.5 rounded border text-[10px] font-bold ${cls}">${a.text}</span>`;
              }).join('')
            : `<span class="text-[10px] text-slate-500">Nessun rivale diretto entro ±3.0s</span>`;
        }
      }
    });

    const miniLeaderEl = document.getElementById('mobile-mini-leader');
    if (miniLeaderEl && ordered[0]) {
      miniLeaderEl.textContent = `G${race.currentLap}/${race.totalLaps || track.laps} · P1 ${ordered[0].code}`;
    }
  }
}

function getQualiSnapshotSignature(q) {
  if (!q) return '';
  const order = getSortedQualiActive(q).map(p => `${p.driverId}:${p.status}:${p.tyre}:${p.bestLapSec.toFixed(3)}`).join('|');
  const lastTwoMinsFlag = !q.stageFinished && q.timeLeftSec <= 120 ? 1 : 0;
  return `${q.stageIndex}|${q.stageFinished}|${lastTwoMinsFlag}|${q.events.length}|${order}`;
}

function getRaceSnapshotSignature(race) {
  if (!race || !Array.isArray(race.cars)) return '';
  const order = [...race.cars]
    .sort((a, b) => a.pos - b.pos)
    .map(c => {
      const wearTier = c.isUser ? (c.tyreWear >= 75 ? 2 : (c.tyreWear >= 48 ? 1 : 0)) : 0;
      return `${c.driverId}:${c.inPit ? 1 : 0}:${c.retired ? 1 : 0}:${c.tyre}:${c.pitStops}:${wearTier}`;
    })
    .join('|');
  const wetBucket = Math.round((race.trackWetness || 0) / 5);
  const gripBucket = Math.round((race.trackGrip || 80) / 5);
  const radioCount = race.teamRadio ? race.teamRadio.length : 0;
  return `${race.currentLap}|${race.finished}|${race.safetyCar}|${race.vsc}|${race.rainIntensity}|${wetBucket}|${gripBucket}|${race.isWet}|${race.fastestLap?.driverId || ''}|${race.events.length}|${radioCount}|${order}`;
}

function startSessionAnimationLoop() {
  if (animFrameId) return;
  lastAnimTimestamp = performance.now();
  let lastDomUpdate = 0;

  const step = (now) => {
    const dtSec = Math.min(0.1, (now - lastAnimTimestamp) / 1000);
    lastAnimTimestamp = now;

    if (gameState && gameState.activeTab === 'weekend' && gameState.weekend && !uiModal) {
      const w = gameState.weekend;
      const activeQuali = w.phase === 'sprint_quali' ? w.sprintQuali : (w.phase === 'quali' ? w.quali : null);
      const activeRace = w.phase === 'sprint_race' ? w.sprintRace : (w.phase === 'race' ? w.race : null);

      if (activeQuali && !activeQuali.paused && !activeQuali.stageFinished) {
        const beforeSig = getQualiSnapshotSignature(activeQuali);
        tickLiveQualifying(dtSec);
        const afterSig = getQualiSnapshotSignature(activeQuali);
        if (beforeSig !== afterSig) {
          renderApp();
        } else if (now - lastDomUpdate > 32) {
          lastDomUpdate = now;
          updateLiveSessionDomOnly();
        }
      } else if (activeRace && !activeRace.paused && !activeRace.finished) {
        const beforeSig = getRaceSnapshotSignature(activeRace);
        tickLiveRace(dtSec);
        const afterSig = getRaceSnapshotSignature(activeRace);
        if (beforeSig !== afterSig) {
          renderApp();
        } else if (now - lastDomUpdate > 32) {
          lastDomUpdate = now;
          updateLiveSessionDomOnly();
        }
      }
    }

    animFrameId = requestAnimationFrame(step);
  };

  animFrameId = requestAnimationFrame(step);
}
