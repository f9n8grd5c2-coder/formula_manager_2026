function canAdvanceFromCurrentWeekendDay() {
  if (!gameState || !gameState.weekend) return { ok: true };
  const cur = gameState.currentDate || '2026-02-23';
  const { fri, sat, sun } = getRoundWeekendDates(gameState.round, gameState.season);
  const w = gameState.weekend;

  if (cur < fri || cur > sun) return { ok: true };

  // VENERDÌ: bisogna completare FP1+FP2 (weekend normale) oppure FP1+Qualifica Sprint (weekend Sprint)
  if (cur === fri) {
    if (w.hasSprint) {
      if (w.phase === 'fp' || w.phase === 'sprint_quali') {
        return { ok: false, msg: 'Completa prima FP1 e Qualifica Sprint del Venerdì!' };
      }
    } else {
      if (w.phase === 'fp' && (w.fp?.session || 1) <= 2) {
        return { ok: false, msg: `Completa prima FP${w.fp.session} del Venerdì prima di passare al Sabato!` };
      }
    }
    return { ok: true };
  }

  // SABATO: bisogna completare FP3 + Qualifiche (o Gara Sprint + Qualifiche GP)
  if (cur === sat) {
    if (w.phase === 'fp' || w.phase === 'sprint_strategy' || w.phase === 'sprint_race' || w.phase === 'sprint_summary' || w.phase === 'quali') {
      return { ok: false, msg: 'Completa tutte le sessioni del Sabato (fino alle Qualifiche GP) prima della Domenica!' };
    }
    return { ok: true };
  }

  // DOMENICA: bisogna completare la Gara
  if (cur === sun) {
    if (w.phase !== 'summary') {
      return { ok: false, msg: 'Devi disputare il Gran Premio della Domenica prima di avanzare!' };
    }
    return { ok: true };
  }

  return { ok: true };
}

function advanceSingleDay(silent = false) {
  if (!gameState) return;
  if (!gameState.currentDate) gameState.currentDate = '2026-02-23';

  const isOffSeason = !!gameState.offSeasonMarket?.active;
  const { fri, sat, sun, isSaturdayRace } = getRoundWeekendDates(gameState.round, gameState.season);
  const track = CALENDAR_2026[gameState.round - 1] || CALENDAR_2026[0];

  // Controllo blocco sessioni del giorno corrente (non applicato durante la Finestra Invernale)
  if (!silent && !isOffSeason) {
    const check = canAdvanceFromCurrentWeekendDay();
    if (!check.ok) {
      gameState.isRaceWeekendActive = true;
      gameState.activeTab = 'weekend';
      showToast(`⛔ ${check.msg}`, 'danger');
      saveGame();
      renderApp();
      return;
    }
  }

  // Avanza di 1 giorno reale sul calendario
  gameState.careerDay = (gameState.careerDay || 1) + 1;
  gameState.currentDate = addDaysToIsoDate(gameState.currentDate, 1);

  // Addebito costi operativi mensili al cambio di mese
  processMonthlyFixedCostsIfNeeded(silent);

  // Controllo completamento sviluppi R&D giocatore
  const remainingUpgrades = [];
  (gameState.pendingUpgrades || []).forEach(upg => {
    upg.daysLeft = (upg.daysLeft ?? 18) - 1;
    if (upg.daysLeft <= 0) {
      const tm = getTeam(gameState.userTeamId);
      const tCar = upg.targetCar || 'both';
      const curStat = getAreaStatForTeamTarget(tm, upg.area, tCar);
      const baseGain = upg.baseGain ?? upg.gain ?? 0.6;
      const { gain: effGain } = computeEffectiveUpgradeGain(curStat, baseGain);
      const corrRisk = upg.corrRisk ?? RND_TIERS[upg.tierKey]?.corrRisk ?? 0.10;
      const corrFlaw = Math.random() < corrRisk;
      const deliveredGain = corrFlaw
        ? Number(Math.max(0.1, effGain * 0.45).toFixed(2))
        : effGain;

      applyGarageUpgradeToTeam(tm, upg.area, deliveredGain, tCar);
      if (typeof recordTelemetryUpgradeCompleted === 'function') {
        recordTelemetryUpgradeCompleted(tm.id, upg.tierKey, upg.area, tCar, deliveredGain, upg.cost, corrFlaw);
      }
      gameState.recentUpgradeCompletedDay = gameState.careerDay || 1;
      gameState.recentUpgradeCompletedRound = gameState.round || 1;

      const targetLabel = tCar === 1 ? 'Auto #1' : (tCar === 2 ? 'Auto #2' : 'Entrambe le Auto');
      if (gameState.activeTab !== 'rnd') {
        gameState.unreadUpgradesCount = (gameState.unreadUpgradesCount || 0) + 1;
      }
      if (corrFlaw) {
        gameState.newsFeed.unshift(`⚠️ CORRELAZIONE IMPERFETTA (${targetLabel}): ${upg.area.toUpperCase()} rende +${deliveredGain} invece di +${effGain}!`);
        pushMediaQuote('Reparto Tecnico', `Anomalia di correlazione per ${tm.name} su ${upg.area.toUpperCase()} (${targetLabel}): guadagno ridotto a +${deliveredGain}.`);
        if (!silent) showToast(`⚠️ Sviluppo ${upg.area.toUpperCase()} completato con problema di correlazione (+${deliveredGain})!`, 'info');
      } else {
        gameState.newsFeed.unshift(`AGGIORNAMENTO PRONTO (${targetLabel}): +${deliveredGain} ${upg.area.toUpperCase()} completato in fabbrica!`);
        if (!silent) showToast(`Aggiornamento ${upg.area.toUpperCase()} (${targetLabel}: +${deliveredGain}) completato!`, 'success');
      }
    } else {
      remainingUpgrades.push(upg);
    }
  });
  gameState.pendingUpgrades = remainingUpgrades;

  // Controllo completamento cantiere Sede HQ giocatore
  const userTm = getTeam(gameState.userTeamId);
  if (userTm?.pendingHqUpgrade) {
    userTm.pendingHqUpgrade.daysLeft = (userTm.pendingHqUpgrade.daysLeft ?? 1) - 1;
    if (userTm.pendingHqUpgrade.daysLeft <= 0) {
      const hqJob = userTm.pendingHqUpgrade;
      userTm.hq = userTm.hq || createDefaultTeamHq(userTm);
      userTm.hq[hqJob.facilityKey] = Math.min(10, Number(hqJob.targetLevel || (getTeamHqLevel(userTm, hqJob.facilityKey) + 1)));
      userTm.pendingHqUpgrade = null;
      if (hqJob.facilityKey === 'windTunnel') {
        const atrObj = ensureTeamAtrForCurrentPeriod(userTm);
        atrObj.hoursMax = (atrObj.hoursMax || 180) + 4;
        atrObj.hoursLeft = (atrObj.hoursLeft || 0) + 4;
      }
      if (gameState.activeTab !== 'rnd') {
        gameState.unreadHqCount = (gameState.unreadHqCount || 0) + 1;
      }
      const hqMsg = `🏢 SEDE HQ POTENZIATA: ${hqJob.icon || ''} ${hqJob.label} raggiunge il Livello ${userTm.hq[hqJob.facilityKey]}/10!`;
      gameState.newsFeed.unshift(hqMsg);
      pushMediaQuote('Infrastrutture HQ', `${userTm.name} inaugura il Livello ${userTm.hq[hqJob.facilityKey]}/10 per ${hqJob.label}!`);
      if (!silent) showToast(`🏢 ${hqJob.label} completato: Livello ${userTm.hq[hqJob.facilityKey]}/10!`, 'success');
    }
  }

  // Sviluppo R&D, cantieri HQ e mercato IA giornaliero
  processAiDailyUpdates();

  // Recupero fatica giornaliero per piloti e squadre pit crew (scalato su Centro Medico HQ)
  (gameState.teams || []).forEach(tm => {
    const medLv = typeof getTeamHqLevel === 'function' ? getTeamHqLevel(tm, 'medical') : 5;
    const crewRec = 1 + Math.round(medLv * 0.5);
    if (tm.pitCrew) {
      tm.pitCrew.fatigue = Math.max(0, Math.min(100, (tm.pitCrew.fatigue ?? 10) - crewRec));
    }
  });

  const curCareerDay = gameState.careerDay || 1;
  const updateDriverDaily = (d) => {
    const drvTm = d.teamId ? getTeam(d.teamId) : null;
    const medLv = drvTm && typeof getTeamHqLevel === 'function' ? getTeamHqLevel(drvTm, 'medical') : 5;
    const drvRec = 1 + Math.round(medLv * 0.6);
    d.fatigue = Math.max(0, Math.min(100, (d.fatigue ?? 15) - drvRec));
    if ((d.trainingBoost || 0) > 0) d.trainingBoost = Math.max(0, d.trainingBoost - 1);
    if (d.weeklyFocus && (curCareerDay - (d.weeklyFocusDay || 0)) >= 7) {
      d.weeklyFocus = null;
      d.psychShield = false;
    }
  };
  (gameState.drivers || []).forEach(updateDriverDaily);
  (gameState.freeAgents || []).forEach(updateDriverDaily);

  // Gestione Finestra Invernale di fine stagione
  if (isOffSeason) {
    gameState.isRaceWeekendActive = false;
    if (gameState.currentDate >= gameState.offSeasonMarket.endDate) {
      startNewSeasonAfterOffSeason(silent);
      return;
    }
    if (!silent) {
      showToast(`❄️ Mercato Invernale — ${formatCareerDateIT(gameState.currentDate)}`, 'info');
      saveGame();
      renderApp();
    }
    return;
  }

  // Sincronizzazione automatica con l'ingresso in pista nei 3 giorni del weekend
  if (gameState.currentDate === fri || gameState.currentDate === sat || gameState.currentDate === sun) {
    gameState.isRaceWeekendActive = true;
    if (!silent) {
      gameState.activeTab = 'weekend';
      const d1Txt = isSaturdayRace ? 'Giovedì (Prove Libere)' : 'Venerdì (Prove Libere)';
      const d2Txt = isSaturdayRace ? 'Venerdì (Qualifiche)' : 'Sabato (Qualifiche)';
      const d3Txt = isSaturdayRace ? 'Sabato (Gara)' : 'Domenica (Gara)';
      const dayLabel = gameState.currentDate === fri ? d1Txt : (gameState.currentDate === sat ? d2Txt : d3Txt);
      showToast(`🏁 ${formatCareerDateIT(gameState.currentDate)} — ${dayLabel} GP ${track.name}!`, 'success');
    }
  } else {
    gameState.isRaceWeekendActive = false;
    if (!silent) {
      showToast(`📅 ${formatCareerDateIT(gameState.currentDate)}`, 'info');
    }
  }

  if (!silent) {
    saveGame();
    renderApp();
  }
}

function processMonthlyFixedCostsIfNeeded(silent = false) {
  if (!gameState || !gameState.currentDate) return;
  const curYm = gameState.currentDate.slice(0, 7);
  if (!gameState.lastMonthlyBillingYm) {
    gameState.lastMonthlyBillingYm = curYm;
    return;
  }
  if (curYm <= gameState.lastMonthlyBillingYm) return;

  gameState.lastMonthlyBillingYm = curYm;
  const monthIdx = Math.max(0, Math.min(11, Number(curYm.slice(5, 7)) - 1));
  const monthName = typeof MONTHS_IT !== 'undefined' ? MONTHS_IT[monthIdx] : curYm;

  (gameState.teams || []).forEach(tm => {
    const fixedCost = typeof getMonthlyFixedOperatingCost === 'function' ? getMonthlyFixedOperatingCost(tm) : 6.5;
    if (tm.id === gameState.userTeamId) {
      tm.budget = Number((tm.budget - fixedCost).toFixed(1));
      gameState.newsFeed.unshift(`FINANZE (-€${fixedCost.toFixed(1)}M • Fuori Cap): Costi operativi mensili fabbrica, galleria del vento e personale (${monthName}).`);
      if (!silent) {
        showToast(`🏢 Costi operativi ${monthName}: -€${fixedCost.toFixed(1)}M (fabbrica & personale)`, 'info');
      }
    } else {
      tm.budget = Math.max(15.0, Number((tm.budget - fixedCost).toFixed(1)));
    }
  });
}

function advanceWeekendToSessionDate(targetIsoDate) {
  if (!gameState || !targetIsoDate) return;
  if (!gameState.currentDate) gameState.currentDate = '2026-02-23';
  if (gameState.offSeasonMarket?.active) {
    showToast('Sei nella Finestra Invernale: completa il mercato o avvia la nuova stagione.', 'info');
    return;
  }
  if (gameState.currentDate >= targetIsoDate) {
    gameState.activeTab = 'weekend';
    saveGame();
    renderApp();
    return;
  }

  let safety = 0;
  while (gameState.currentDate < targetIsoDate && safety < 120) {
    const check = canAdvanceFromCurrentWeekendDay();
    if (!check.ok) {
      showToast(`⛔ ${check.msg}`, 'danger');
      saveGame();
      renderApp();
      return;
    }
    advanceSingleDay(true);
    safety++;
  }

  gameState.isRaceWeekendActive = isCurrentDateInRaceWeekend();
  gameState.activeTab = 'weekend';
  showToast(`📅 Arrivati a ${formatCareerDateIT(gameState.currentDate)}: sessione sbloccata!`, 'success');
  saveGame();
  renderApp();
}

function advanceToNextWeekend() {
  if (!gameState) return;
  if (!gameState.currentDate) gameState.currentDate = '2026-02-23';

  if (gameState.offSeasonMarket?.active) {
    showToast('Sei nella Finestra Invernale! Fai mercato o clicca "Avvia Stagione Next".', 'info');
    return;
  }

  const { fri, sun } = getRoundWeekendDates(gameState.round, gameState.season);
  const track = CALENDAR_2026[gameState.round - 1] || CALENDAR_2026[0];

  if (gameState.currentDate >= fri && gameState.currentDate <= sun) {
    gameState.isRaceWeekendActive = true;
    gameState.activeTab = 'weekend';
    showToast(`Sei già nel weekend del GP ${track.name}!`, 'info');
    saveGame();
    renderApp();
    return;
  }

  let safetyCounter = 0;
  while (gameState.currentDate < fri && safetyCounter < 120) {
    advanceSingleDay(true);
    safetyCounter++;
  }

  gameState.isRaceWeekendActive = true;
  gameState.activeTab = 'weekend';
  showToast(`🏁 Arrivati a ${formatCareerDateIT(gameState.currentDate)} — GP ${track.name}!`, 'success');
  saveGame();
  renderApp();
}

function hasUsedDailyActivity() {
  if (!gameState) return false;
  const cur = gameState.currentDate || '2026-02-23';
  return gameState.lastExtraActivityDate === cur;
}

function getWindTunnelAtrState() {
  const curPeriod = (gameState?.round || 1) <= Math.ceil(CALENDAR_2026.length / 2) ? 1 : 2;
  if (!gameState) return { period: curPeriod, used: 0, limit: 3, hoursLeft: 180, hoursMax: 180 };
  if (!gameState.windTunnelAtr || gameState.windTunnelAtr.period !== curPeriod) {
    gameState.windTunnelAtr = { period: curPeriod, used: 0, limit: 3 };
  }
  const userTm = getUserTeam();
  const teamAtr = userTm && typeof ensureTeamAtrForCurrentPeriod === 'function'
    ? ensureTeamAtrForCurrentPeriod(userTm)
    : { period: curPeriod, hoursLeft: 180, hoursMax: 180 };
  return {
    ...gameState.windTunnelAtr,
    hoursLeft: Math.round(teamAtr.hoursLeft ?? 0),
    hoursMax: Math.round(teamAtr.hoursMax ?? 180),
    rankAtReset: teamAtr.rankAtReset || userTm?.objective || 6
  };
}

function setTrainingTargetDriver(driverId) {
  if (!gameState) return;
  gameState.trainingTargetDriverId = driverId;
  saveGame();
  renderApp();
}

function applyDriverExactOvrDelta(driver, delta) {
  if (!driver || !delta) return 0;
  const age = driver.age || 25;
  if (delta > 0 && age >= 33) return 0;
  const oldInt = Math.round(driver.ovr || 80);
  const maxCap = Math.min(99, Math.max(oldInt, driver.potential || oldInt));
  const currentFloat = typeof driver.ovrFloat === 'number' ? driver.ovrFloat : oldInt;
  const targetFloat = Number(Math.max(68, Math.min(maxCap, currentFloat + delta)).toFixed(2));
  driver.ovrFloat = targetFloat;
  const newInt = Math.max(68, Math.min(maxCap, Math.round(targetFloat)));
  const intDiff = newInt - oldInt;
  driver.attrFloats = driver.attrFloats || {
    pace: Number(driver.pace ?? oldInt),
    cons: Number(driver.cons ?? oldInt),
    tyreMgmt: Number(driver.tyreMgmt ?? oldInt)
  };
  ['pace', 'cons', 'tyreMgmt'].forEach(k => {
    driver.attrFloats[k] = Number(Math.max(66, Math.min(maxCap, (driver.attrFloats[k] ?? driver[k] ?? oldInt) + delta)).toFixed(2));
    driver[k] = Math.max(66, Math.min(maxCap, Math.round(driver.attrFloats[k])));
  });
  if (intDiff !== 0) {
    driver.ovr = newInt;
  }
  return intDiff;
}

function applyDriverAttributeDeltas(driver, deltas = {}) {
  if (!driver) return { intDiff: 0, attrChanges: {} };
  const age = driver.age || 25;
  const oldInt = Math.round(driver.ovr || 80);
  const maxCap = Math.min(99, Math.max(oldInt, driver.potential || oldInt));
  driver.attrFloats = driver.attrFloats || {
    pace: Number(driver.pace ?? oldInt),
    cons: Number(driver.cons ?? oldInt),
    tyreMgmt: Number(driver.tyreMgmt ?? oldInt)
  };

  const clampDelta = (val) => {
    const num = Number(val || 0);
    if (num > 0 && age >= 33) return 0;
    return num;
  };
  const dPace = clampDelta(deltas.paceDelta);
  const dCons = clampDelta(deltas.consDelta);
  const dTyre = clampDelta(deltas.tyreDelta);

  const attrChanges = {};
  const applyOne = (key, dVal) => {
    if (!dVal) return 0;
    const prevInt = Math.round(driver[key] ?? oldInt);
    const prevF = typeof driver.attrFloats[key] === 'number' ? driver.attrFloats[key] : prevInt;
    const nextF = Number(Math.max(66, Math.min(maxCap, prevF + dVal)).toFixed(2));
    driver.attrFloats[key] = nextF;
    const nextInt = Math.max(66, Math.min(maxCap, Math.round(nextF)));
    driver[key] = nextInt;
    if (nextInt !== prevInt) attrChanges[key] = nextInt - prevInt;
    return nextF - prevF;
  };

  const effPace = applyOne('pace', dPace);
  const effCons = applyOne('cons', dCons);
  const effTyre = applyOne('tyreMgmt', dTyre);

  const weightedDelta = effPace * 0.38 + effCons * 0.34 + effTyre * 0.28;
  const currentOvrFloat = typeof driver.ovrFloat === 'number' ? driver.ovrFloat : oldInt;
  const nextOvrFloat = Number(Math.max(68, Math.min(maxCap, currentOvrFloat + weightedDelta)).toFixed(2));
  driver.ovrFloat = nextOvrFloat;
  const newInt = Math.max(68, Math.min(maxCap, Math.round(nextOvrFloat)));
  const intDiff = newInt - oldInt;
  if (intDiff !== 0) {
    driver.ovr = newInt;
  }
  return { intDiff, attrChanges };
}

function getActiveWeeklyFocus(driver) {
  if (!driver || !driver.weeklyFocus) return null;
  const curDay = gameState?.careerDay || 1;
  if ((curDay - (driver.weeklyFocusDay || 0)) >= 7) return null;
  return driver.weeklyFocus;
}

function getWeeklyFocusDaysLeft(driver) {
  if (!getActiveWeeklyFocus(driver)) return 0;
  const curDay = gameState?.careerDay || 1;
  return Math.max(1, 7 - (curDay - (driver.weeklyFocusDay || 0)));
}

function hasRecentCarUpgrade() {
  if (!gameState) return false;
  const curDay = gameState.careerDay || 1;
  const curRound = gameState.round || 1;
  const lastDay = gameState.recentUpgradeCompletedDay || 0;
  const lastRound = gameState.recentUpgradeCompletedRound || 0;
  if (lastDay > 0 && (curDay - lastDay) <= 21) return true;
  if (lastRound > 0 && (curRound - lastRound) <= 1) return true;
  return false;
}

function setDriverWeeklyFocus(driverId, focusId) {
  const team = getUserTeam();
  const uDrivers = getUserDrivers();
  const drv = uDrivers.find(d => d.id === driverId) || uDrivers[0];
  const opt = typeof WEEKLY_FOCUS_OPTIONS !== 'undefined' ? WEEKLY_FOCUS_OPTIONS[focusId] : null;
  if (!team || !drv || !opt) return;

  if (getActiveWeeklyFocus(drv)) {
    const daysLeft = getWeeklyFocusDaysLeft(drv);
    showToast(`${drv.code} ha già un focus settimanale attivo (${daysLeft} gg rimanenti).`, 'info');
    return;
  }

  if (opt.cost > 0) {
    if (!chargeTeamExpense(opt.cost, false, `${opt.label} (${drv.code})`)) return;
  }

  const moraleNow = getDriverMorale(drv);
  drv.weeklyFocus = focusId;
  drv.weeklyFocusDay = gameState.careerDay || 1;
  drv.psychShield = (focusId === 'psych');

  if (focusId === 'physical') {
    const effMult = moraleNow < 40 ? 0.90 : 1.0;
    const xpAmt = Math.round(7 * effMult);
    awardDriverTrainingXp(drv, 'cons', xpAmt);
    drv.fatigue = Math.min(100, Math.max(0, (drv.fatigue ?? 15) + opt.fatigueDelta));
    drv.trainingBoost = (drv.trainingBoost || 0) + 3;
    const malusNote = moraleNow < 40 ? ' (efficacia -10% per morale basso)' : '';
    pushMediaQuote('Focus Settimanale', `${drv.name} imposta il focus su Allenamento Fisico & Riflessi${malusNote}.`);
    showToast(`🏋️ ${drv.code}: Focus Fisico attivo (+${xpAmt}% XP Costanza${malusNote})!`, 'success');
  } else if (focusId === 'simulator') {
    drv.fatigue = Math.min(100, Math.max(0, (drv.fatigue ?? 15) + opt.fatigueDelta));
    if (hasRecentCarUpgrade()) {
      const cap = Math.max(drv.ovr, drv.potential || drv.ovr);
      const drvAge = drv.age || 25;
      const simOvrGain = drvAge >= 31 ? 0 : (drvAge <= 23 ? 0.05 : 0.015);
      if (simOvrGain > 0 && (drv.ovrFloat ?? drv.ovr) < cap) {
        applyDriverExactOvrDelta(drv, simOvrGain);
      }
      awardDriverTrainingXp(drv, 'pace', drvAge >= 31 ? 4 : 6);
      adjustDriverMood(drv.id, 3, 'Sessione simulatore con nuovi sviluppi in fabbrica');
      const gainMsg = simOvrGain > 0 ? `+${simOvrGain.toFixed(2)} crescita tecnica e ` : '';
      pushMediaQuote('Focus Settimanale', `${drv.name} testa gli ultimi aggiornamenti al simulatore: ${gainMsg}+3% morale.`);
      showToast(`🎮 ${drv.code}: Simulatore (${gainMsg}+3% morale, +10% fatica)!`, 'success');
    } else {
      pushMediaQuote('Focus Settimanale', `${drv.name} svolge una sessione al simulatore senza nuovi componenti recenti (+10% fatica).`);
      showToast(`🎮 ${drv.code}: Simulatore completato (nessun upgrade recente: nessun bonus tecnico/morale).`, 'info');
    }
  } else if (focusId === 'psych') {
    drv.fatigue = Math.min(100, Math.max(0, (drv.fatigue ?? 15) + opt.fatigueDelta));
    if (typeof recordTelemetryPsychCost === 'function') {
      recordTelemetryPsychCost(opt.cost, opt.label, drv.code);
    }
    const prevMorale = getDriverMorale(drv);
    const nextMorale = setDriverMorale(drv, prevMorale + 10);
    gameState.newsFeed.unshift(`MORALE ${drv.code} (+${nextMorale - prevMorale} -> ${nextMorale}%): Supporto Psicologico & Media Shield attivo (7 gg).`);
    pushMediaQuote('Focus Settimanale', `${team.name} attiva Supporto Psicologico e Media Shield per ${drv.name}: +10% morale immediato.`);
    showToast(`🧠 ${drv.code}: +10% Morale (${nextMorale}%) e Media Shield attivo per 7 giorni!`, 'success');
  }

  saveGame();
  renderApp();
}

function getDriverTrainingStatCap(driver, focus) {
  if (!driver) return 99;
  const curVal = driver[focus] ?? driver.ovr ?? 80;
  return Math.min(99, Math.max(driver.potential || driver.ovr || 80, curVal));
}

function getDriverTrainingXpGain(driver) {
  if (!driver) return 8;
  const age = driver.age || 26;
  const base = age <= 23 ? 14 : (age <= 30 ? 7 : 5);
  const moraleVal = getDriverMorale(driver);
  const moodBonus = moraleVal >= 75 ? 2 : (moraleVal < 45 ? -2 : 0);
  const fatiguePen = (driver.fatigue ?? 15) >= 70 ? -3 : 0;
  const tm = driver.teamId ? getTeam(driver.teamId) : null;
  const simLv = tm && typeof getTeamHqLevel === 'function' ? getTeamHqLevel(tm, 'simulator') : 5;
  const scoutLv = tm && typeof getTeamHqLevel === 'function' ? getTeamHqLevel(tm, 'scouting') : 5;
  const simBonus = Math.round((simLv - 5) * 0.6);
  const academyBonus = age <= 24 ? Math.round((scoutLv - 5) * 0.7) : 0;
  return Math.max(3, base + moodBonus + fatiguePen + simBonus + academyBonus);
}

function awardDriverTrainingXp(driver, focus, xpGain) {
  if (!driver || !['pace', 'cons', 'tyreMgmt'].includes(focus)) return { xpGain: 0, leveledUp: 0 };
  driver.trainingXp = driver.trainingXp || { pace: 0, cons: 0, tyreMgmt: 0 };
  const cap = getDriverTrainingStatCap(driver, focus);
  const curStat = driver[focus] ?? driver.ovr ?? 80;
  if (curStat >= cap) {
    driver.trainingXp[focus] = 0;
    return { xpGain: 0, leveledUp: 0, atCap: true };
  }
  let xp = (driver.trainingXp[focus] || 0) + xpGain;
  let leveledUp = 0;
  while (xp >= 100 && (driver[focus] ?? driver.ovr ?? 80) < cap) {
    xp -= 100;
    driver[focus] = Math.min(cap, (driver[focus] ?? driver.ovr ?? 80) + 1);
    driver.attrFloats = driver.attrFloats || {
      pace: Number(driver.pace ?? driver.ovr ?? 80),
      cons: Number(driver.cons ?? driver.ovr ?? 80),
      tyreMgmt: Number(driver.tyreMgmt ?? driver.ovr ?? 80)
    };
    driver.attrFloats[focus] = Number(Math.max(driver.attrFloats[focus] ?? 0, driver[focus]).toFixed(2));
    leveledUp += 1;
  }
  if ((driver[focus] ?? driver.ovr ?? 80) >= cap) xp = 0;
  driver.trainingXp[focus] = xp;

  const age = driver.age || 26;
  if (leveledUp > 0 && age < 31) {
    const avgAttr = Number((((driver.pace ?? driver.ovr) + (driver.cons ?? driver.ovr) + (driver.tyreMgmt ?? driver.ovr)) / 3).toFixed(2));
    const potCap = Math.max(driver.ovr, driver.potential || driver.ovr);
    const curFloat = typeof driver.ovrFloat === 'number' ? driver.ovrFloat : Number(driver.ovr || 80);
    if (avgAttr > curFloat && curFloat < potCap) {
      const stepPerLevel = age <= 23 ? 0.14 : 0.05;
      driver.ovrFloat = Number(Math.min(potCap, Math.min(avgAttr, curFloat + leveledUp * stepPerLevel)).toFixed(2));
      driver.ovr = Math.min(potCap, Math.max(driver.ovr, Math.round(driver.ovrFloat)));
    }
  }
  return { xpGain, leveledUp, atCap: false };
}

function runDriverTraining(driverId, focus) {
  const team = getUserTeam();
  const uDrivers = getUserDrivers();
  const drv = uDrivers.find(d => d.id === driverId) || uDrivers[0];
  if (!team || !drv) return;

  if (hasUsedDailyActivity()) {
    showToast('Hai già svolto 1 attività extra o allenamento oggi: avanza al giorno successivo!', 'info');
    return;
  }

  const focusMeta = {
    pace: { label: 'Simulatore Giro Secco & Passo', statLabel: 'Velocità', cost: 1.0, inCap: true, fat: 8 },
    tyreMgmt: { label: 'Analisi Degrado & Long Run', statLabel: 'Gestione Gomme', cost: 1.0, inCap: true, fat: 8 },
    cons: { label: 'Riflessi & Costanza Gara', statLabel: 'Costanza', cost: 1.0, inCap: true, fat: 6 },
    fitness: { label: 'Preparazione Atletica & Recupero', statLabel: 'Recupero', cost: 0.4, inCap: false, fat: -24 }
  }[focus];
  if (!focusMeta) return;

  if (focus !== 'fitness') {
    const cap = getDriverTrainingStatCap(drv, focus);
    if ((drv[focus] ?? drv.ovr) >= cap) {
      showToast(`${drv.code} ha già raggiunto il massimo potenziale in ${focusMeta.statLabel} (${cap})!`, 'info');
      return;
    }
    if (!chargeTeamExpense(focusMeta.cost, focusMeta.inCap, `${focusMeta.label} (${drv.code})`)) return;
    const gain = getDriverTrainingXpGain(drv);
    const res = awardDriverTrainingXp(drv, focus, gain);
    drv.fatigue = Math.min(100, (drv.fatigue ?? 15) + focusMeta.fat);
    drv.trainingBoost = (drv.trainingBoost || 0) + 2;
    adjustDriverMood(drv.id, 2, `${focusMeta.label} completata`);
    if (res.leveledUp > 0) {
      pushMediaQuote('Allenamento Piloti', `Progressi evidenti per ${drv.name}: +${res.leveledUp} ${focusMeta.statLabel} (${drv[focus]}) dopo il lavoro al simulatore.`);
      showToast(`🔥 ${drv.code}: +${res.leveledUp} ${focusMeta.statLabel} (ora ${drv[focus]})!`, 'success');
    } else {
      const xpNow = drv.trainingXp?.[focus] || 0;
      pushMediaQuote('Allenamento Piloti', `${drv.name} ha lavorato su ${focusMeta.statLabel}: progresso al ${xpNow}%.`);
      showToast(`${drv.code} +${res.xpGain}% XP ${focusMeta.statLabel} (${xpNow}/100%)`, 'success');
    }
  } else {
    if (!chargeTeamExpense(focusMeta.cost, false, `${focusMeta.label} (${drv.code})`)) return;
    drv.fatigue = Math.max(0, (drv.fatigue ?? 15) - 24);
    drv.staminaShield = 1;
    adjustDriverMood(drv.id, 3, 'Programma di recupero fisico e crioterapia');
    pushMediaQuote('Preparazione Atletica', `${drv.name} completa il recupero atletico: fatica al ${drv.fatigue}% e protezione affaticamento attiva per il prossimo GP.`);
    showToast(`${drv.code}: fatica ridotta al ${drv.fatigue}% · Scudo atletico attivo!`, 'success');
  }

  gameState.trainingTargetDriverId = drv.id;
  gameState.lastExtraActivityDate = gameState.currentDate || '2026-02-23';
  saveGame();
  renderApp();
}

function getTeamStaffMember(team, role) {
  if (!team) return { id: `def_${role}`, name: role === 'headAero' ? 'Capo Aero' : 'Ing. Pista', role, rating: 80, specialty: '', upgradesUsed: 0 };
  if (!team.staff || !team.staff[role]) {
    team.staff = typeof createDefaultTeamStaff === 'function' ? createDefaultTeamStaff(team) : {
      headAero: { id: `ha_${team.id}`, name: 'Capo Aero', role: 'headAero', rating: 80, specialty: 'Sviluppo R&D', upgradesUsed: 0 },
      raceEngineer: { id: `re_${team.id}`, name: 'Ing. di Pista', role: 'raceEngineer', rating: 80, specialty: 'Setup & Strategia', upgradesUsed: 0 }
    };
  }
  return team.staff[role];
}

function getStaffUpgradeQuote(member) {
  const cur = Math.round(Number(member?.rating ?? 80));
  const maxRating = 96;
  if (cur >= maxRating) return { maxed: true, current: cur, maxRating, cost: 0, target: cur };
  const cost = Number(Math.max(2.4, 2.8 + Math.max(0, cur - 76) * 0.45).toFixed(1));
  const target = Math.min(maxRating, cur + 2);
  return { maxed: false, current: cur, maxRating, cost, target };
}

function upgradeTeamStaff(role) {
  ensureMarketAndAiDefaults();
  const team = getUserTeam();
  if (!team) return;
  const member = getTeamStaffMember(team, role);
  const quote = getStaffUpgradeQuote(member);
  if (quote.maxed) {
    showToast(`${member.name} ha già raggiunto il livello massimo (${quote.maxRating}/99)!`, 'info');
    return;
  }
  const roleLabel = typeof STAFF_ROLES !== 'undefined' && STAFF_ROLES[role] ? STAFF_ROLES[role].label : role;
  if (!chargeTeamExpense(quote.cost, false, `Aggiornamento ${roleLabel}: ${member.name} (${quote.current}→${quote.target})`)) return;
  member.rating = quote.target;
  member.upgradesUsed = (member.upgradesUsed || 0) + 1;
  pushMediaQuote('Reparto Tecnico', `${team.name} investe nella crescita di ${member.name} (${roleLabel}): rating salito a ${member.rating}/99.`);
  showToast(`👔 ${member.name} potenziato a ${member.rating}/99 (-€${quote.cost.toFixed(1)}M fuori Cap)!`, 'success');
  saveGame();
  renderApp();
}

function openStaffMarketModal(role = 'headAero') {
  ensureMarketAndAiDefaults();
  if (typeof openModal === 'function') {
    openModal('staff_market', { role });
  }
}

function hireStaffCandidate(candidateId) {
  ensureMarketAndAiDefaults();
  const team = getUserTeam();
  if (!team || !Array.isArray(gameState.staffMarket)) return;
  const idx = gameState.staffMarket.findIndex(c => c.id === candidateId);
  if (idx === -1) return;
  const cand = gameState.staffMarket[idx];
  const role = cand.role === 'raceEngineer' ? 'raceEngineer' : 'headAero';
  const cost = Number(cand.hireCost || 5.0);
  const roleLabel = typeof STAFF_ROLES !== 'undefined' && STAFF_ROLES[role] ? STAFF_ROLES[role].label : role;

  if (!chargeTeamExpense(cost, false, `Ingaggio ${roleLabel}: ${cand.name}`)) return;

  const outgoing = getTeamStaffMember(team, role);
  gameState.staffMarket.splice(idx, 1);
  if (outgoing && outgoing.name) {
    gameState.staffMarket.push({
      ...outgoing,
      hireCost: Number(Math.max(2.5, (outgoing.rating - 72) * 0.48).toFixed(1))
    });
  }
  team.staff[role] = {
    id: cand.id,
    name: cand.name,
    role,
    rating: cand.rating,
    specialty: cand.specialty || 'Specialista F1',
    upgradesUsed: cand.upgradesUsed || 0
  };
  pushMediaQuote('Mercato Tecnici', `${team.name} ingaggia ${cand.name} (${cand.rating}/99) come nuovo ${roleLabel}!`);
  showToast(`👔 Ingaggiato ${cand.name} (${cand.rating}/99) come ${roleLabel}!`, 'success');
  if (typeof closeModal === 'function') {
    uiModal = null;
  }
  saveGame();
  renderApp();
}

function getUserSimulatorConfidenceBase() {
  const tm = getUserTeam();
  const simLv = tm && typeof getTeamHqLevel === 'function' ? getTeamHqLevel(tm, 'simulator') : 5;
  const reRating = tm ? (getTeamStaffMember(tm, 'raceEngineer').rating ?? 80) : 80;
  const reBonus = Math.round((reRating - 80) * 0.55);
  return Math.max(44, Math.min(72, 46 + (simLv - 1) * 2 + reBonus));
}

function applyCircuitSimPrepToFp(weekend, track) {
  if (!weekend || weekend.phase !== 'fp' || !weekend.fp || weekend.fp.session !== 1) return false;
  const simConf = getUserSimulatorConfidenceBase();
  let applied = false;
  ['d1', 'd2'].forEach(slotKey => {
    const setup = weekend.fp[slotKey];
    const target = weekend.driverTargets?.[slotKey] || weekend.targets;
    if (!setup || !target || (setup.fpRunsDone || 0) > 0 || setup.simPrepped) return;
    ['wing', 'susp', 'brake', 'ride', 'diff'].forEach(k => {
      if (setup[k] < target[k]) setup[k] += 1;
      else if (setup[k] > target[k]) setup[k] -= 1;
    });
    setup.confidence = Math.max(setup.confidence || 35, simConf);
    setup.simPrepped = true;
    const diffs = [
      { k: 'wing', label: 'ala', d: setup.wing - target.wing },
      { k: 'susp', label: 'sospensioni', d: setup.susp - target.susp },
      { k: 'brake', label: 'freni', d: setup.brake - target.brake },
      { k: 'ride', label: 'altezza', d: setup.ride - target.ride },
      { k: 'diff', label: 'differenziale', d: setup.diff - target.diff }
    ].filter(x => Math.abs(x.d) >= 1).sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
    const topHint = diffs[0]
      ? `Primo riscontro telemetria: affinare ${diffs[0].label} (${diffs[0].d > 0 ? 'ridurre' : 'aumentare'}).`
      : 'Assetto base già centrato sui valori ottimali!';
    setup.feedback = `Simulatore ${track?.name || 'GP'}: base pre-caricata (${simConf}%). ${topHint}`;
    applied = true;
  });
  return applied;
}

function runExtraActivity(kind) {
  const team = getUserTeam();
  const uDrivers = getUserDrivers();
  const track = CALENDAR_2026[(gameState?.round || 1) - 1] || CALENDAR_2026[0];
  if (!team || !uDrivers.length) return;

  if (hasUsedDailyActivity()) {
    showToast('Hai già svolto 1 attività extra o allenamento oggi: avanza al giorno successivo!', 'info');
    return;
  }

  if (kind === 'simulator') {
    if (gameState.simPrepRound === gameState.round) {
      showToast(`Simulatore già completato per il GP ${track.name}!`, 'info');
      return;
    }
    const w = gameState.weekend;
    if (w && w.round === gameState.round && (w.phase !== 'fp' || (w.fp?.d1?.fpRunsDone || 0) > 0 || (w.fp?.session || 1) > 1)) {
      showToast('Le Prove Libere sono già iniziate: il simulatore pre-weekend va eseguito prima dei run in pista.', 'info');
      return;
    }
    const cost = 2.0;
    if (!chargeTeamExpense(cost, true, `Simulatore Circuito ${track.name}`)) return;
    gameState.simPrepRound = gameState.round;
    applyCircuitSimPrepToFp(w, track);
    const simConf = getUserSimulatorConfidenceBase();
    uDrivers.forEach(d => {
      d.fatigue = Math.min(100, (d.fatigue ?? 15) + 9);
      adjustDriverMood(d.id, 3, `Correlazione simulatore per ${track.name}`);
    });
    pushMediaQuote('Attivita Extra', `Simulatore calibrato per ${track.name}: FP1 partirà con assetto affinato e confidenza al ${simConf}% (-€${cost}M nel Cap).`);
    showToast(`Simulatore ${track.name} completato: FP1 partirà al ${simConf}% di confidenza!`, 'success');
  } else if (kind === 'media_sponsor') {
    if (gameState.lastMediaDayRound === gameState.round) {
      showToast(`Media Day già svolto in vista del GP ${track.name} (max 1 per evento)!`, 'info');
      return;
    }
    const sponsor = getActiveSponsor();
    const gain = Number((sponsor.perRace * 0.85).toFixed(1));
    team.budget = Number((team.budget + gain).toFixed(1));
    gameState.lastMediaDayRound = gameState.round;
    gameState.paddockPressure = Math.min(100, (gameState.paddockPressure || 62) + 6);
    uDrivers.forEach(d => {
      d.fatigue = Math.min(100, (d.fatigue ?? 15) + 8);
      adjustDriverMood(d.id, 3, 'Evento sponsor e incontro con i tifosi');
    });
    pushMediaQuote('Sponsor & Media Day', `${sponsor.name} e ${team.name} protagonisti del Media Day pre-${track.name}: +€${gain.toFixed(1)}M in cassa.`);
    showToast(`Media Day completato: +€${gain.toFixed(1)}M in cassa!`, 'success');
  } else if (kind === 'team_building') {
    const cost = 2.0;
    if (!chargeTeamExpense(cost, false, 'Team Building Scuderia')) return;
    if (typeof recordTelemetryPsychCost === 'function') {
      recordTelemetryPsychCost(cost, 'Team Building Scuderia', 'TEAM');
    }
    uDrivers.forEach(d => {
      d.fatigue = Math.max(0, (d.fatigue ?? 15) - 8);
      adjustDriverMood(d.id, 7, 'Ritiro di team building e confronto costruttivo');
    });
    if (uDrivers.length === 2) {
      const curRiv = getRivalryValue(uDrivers[0].id, uDrivers[1].id);
      gameState.rivalries[getRivalryKey(uDrivers[0].id, uDrivers[1].id)] = Math.max(0, curRiv - 10);
    }
    pushMediaQuote('Paddock', `Team building per ${team.name}: -€${cost}M (fuori Cap), morale su e rivalita interna piu calma.`);
    showToast('Team building riuscito (-€2.0M fuori Cap)!', 'success');
  } else if (kind === 'wind_tunnel') {
    const atr = getWindTunnelAtrState();
    const teamAtr = ensureTeamAtrForCurrentPeriod(team);
    const hrsCost = typeof ATR_EXTRA_SESSION_HOURS !== 'undefined' ? ATR_EXTRA_SESSION_HOURS : 24;
    if (atr.used >= atr.limit) {
      showToast(`Sessioni extra in Galleria esaurite per questo semestre (${atr.used}/${atr.limit}).`, 'info');
      return;
    }
    if ((teamAtr.hoursLeft || 0) < hrsCost) {
      showToast(`Ore Galleria del Vento ATR insufficienti (servono ${hrsCost}h, restano ${Math.round(teamAtr.hoursLeft || 0)}h)!`, 'danger');
      return;
    }
    const cost = 3.5;
    if (!chargeTeamExpense(cost, true, `Galleria del Vento ATR (${atr.used + 1}/${atr.limit} · -${hrsCost}h)`)) return;
    atr.used += 1;
    teamAtr.hoursLeft = Math.max(0, Math.round((teamAtr.hoursLeft || 0) - hrsCost));
    const wtLv = getTeamHqLevel(team, 'windTunnel');
    const aeroGain = Number((0.45 + (wtLv >= 7 ? 0.15 : (wtLv <= 3 ? -0.10 : 0))).toFixed(2));
    team.aero = Number(Math.min(99, team.aero + aeroGain).toFixed(1));
    if (gameState.garageParts?.[team.id]) {
      gameState.garageParts[team.id].filter(p => p.slot === 'steer' || p.slot === 'chassis').forEach(p => {
        p.perf += Math.round(aeroGain * 40);
      });
      syncTeamStatsFromGarage(team.id);
    }
    pushMediaQuote('Reparto Tecnico', `${team.name} in galleria del vento (-${hrsCost}h ATR, restano ${teamAtr.hoursLeft}h): -€${cost}M nel Cap, +${aeroGain} Aerodinamica.`);
    showToast(`Galleria del vento ATR (-${hrsCost}h, restano ${teamAtr.hoursLeft}h): +${aeroGain} Aero!`, 'success');
  } else if (kind === 'filming_day') {
    const used = gameState.filmingDaysUsed || 0;
    if (used >= 3) {
      showToast('Hai esaurito i 3 Test Privati / Filming Day stagionali!', 'info');
      return;
    }
    const cost = 3.0;
    if (!chargeTeamExpense(cost, false, `Test Privati / Filming Day (${used + 1}/3)`)) return;
    gameState.filmingDaysUsed = used + 1;
    team.aero = Number(Math.min(99, team.aero + 0.3).toFixed(1));
    if (gameState.garageParts?.[team.id]) {
      gameState.garageParts[team.id].filter(p => p.slot === 'steer').forEach(p => {
        p.perf += 14;
      });
      syncTeamStatsFromGarage(team.id);
    }
    const growthNotes = [];
    uDrivers.forEach(d => {
      d.fatigue = Math.min(100, (d.fatigue ?? 15) + 10);
      adjustDriverMood(d.id, 4, 'Giornata di test privati in pista');
      const drvAge = d.age || 26;
      const paceXp = drvAge <= 23 ? 18 : (drvAge <= 30 ? 10 : 6);
      const tyreXp = drvAge <= 23 ? 12 : (drvAge <= 30 ? 7 : 4);
      const pRes = awardDriverTrainingXp(d, 'pace', paceXp);
      const tRes = awardDriverTrainingXp(d, 'tyreMgmt', tyreXp);
      if (pRes.leveledUp > 0) growthNotes.push(`${d.code} +1 Passo`);
      if (tRes.leveledUp > 0) growthNotes.push(`${d.code} +1 Gomme`);
    });
    const extraMsg = growthNotes.length ? ` (${growthNotes.join(', ')})` : '';
    pushMediaQuote('Test Privati', `${team.name} completa il Filming Day ${gameState.filmingDaysUsed}/3: +0.3 Aero e grande carico XP piloti${extraMsg}.`);
    showToast(`Test / Filming Day ${gameState.filmingDaysUsed}/3 completato!${extraMsg}`, 'success');
  } else {
    return;
  }

  gameState.lastExtraActivityDate = gameState.currentDate || '2026-02-23';
  saveGame();
  renderApp();
}

function getEstimatedPitStopSeconds(pitCrew) {
  const skill = pitCrew?.skill ?? 80;
  const fatigue = pitCrew?.fatigue ?? 10;
  const fatPen = Math.max(0, fatigue - 35) * 0.008;
  return Number(Math.max(1.95, 3.25 - (skill - 70) * 0.032 + fatPen).toFixed(2));
}

function getPitCrewErrorProb(pitCrew) {
  const consistency = pitCrew?.consistency ?? 80;
  const fatigue = pitCrew?.fatigue ?? 10;
  const fatErr = Math.max(0, fatigue - 50) * 0.0018;
  return Math.max(0.015, Math.min(0.16, 0.095 - (consistency - 70) * 0.0028 + fatErr));
}

function runPitCrewTraining(mode = 'drill') {
  ensureMarketAndAiDefaults();
  const team = getUserTeam();
  if (!team) return;
  if (hasUsedDailyActivity()) {
    showToast('Hai già svolto 1 attività extra o allenamento oggi: avanza al giorno successivo!', 'info');
    return;
  }

  team.pitCrew = team.pitCrew || createDefaultPitCrew(team);
  const crew = team.pitCrew;

  if (mode === 'rest') {
    const cost = 0.3;
    if ((crew.fatigue ?? 10) <= 0) {
      showToast('I meccanici pit crew sono già completamente riposati (0% fatica)!', 'info');
      return;
    }
    if (!chargeTeamExpense(cost, false, 'Recupero & fisioterapia meccanici Pit Crew')) return;
    crew.fatigue = Math.max(0, (crew.fatigue ?? 10) - 28);
    pushMediaQuote('Box & Pit Crew', `Sessione di recupero per i meccanici ${team.name}: fatica scesa al ${crew.fatigue}%.`);
    showToast(`Meccanici riposati: fatica Pit Crew al ${crew.fatigue}% (-€${cost.toFixed(1)}M)!`, 'success');
  } else {
    if ((crew.skill ?? 80) >= 99 && (crew.consistency ?? 80) >= 99) {
      showToast('La squadra Pit Crew ha già raggiunto la perfezione massima (99/99)!', 'info');
      return;
    }
    const cost = 0.8;
    if (!chargeTeamExpense(cost, false, 'Allenamento Pit Stop & Cambio Gomme')) return;
    const avgLvl = ((crew.skill ?? 80) + (crew.consistency ?? 80)) / 2;
    const xpGain = Math.max(18, Math.round(38 - Math.max(0, avgLvl - 82) * 1.1));
    crew.trainingXp = (crew.trainingXp || 0) + xpGain;
    crew.fatigue = Math.min(100, (crew.fatigue ?? 10) + 8);
    let leveled = 0;
    let upgradedStat = '';
    while (crew.trainingXp >= 100 && ((crew.skill ?? 80) < 99 || (crew.consistency ?? 80) < 99)) {
      crew.trainingXp -= 100;
      leveled += 1;
      if ((crew.skill ?? 80) <= (crew.consistency ?? 80) && (crew.skill ?? 80) < 99) {
        crew.skill = Math.min(99, (crew.skill ?? 80) + 1);
        upgradedStat = 'Velocità Pit';
      } else if ((crew.consistency ?? 80) < 99) {
        crew.consistency = Math.min(99, (crew.consistency ?? 80) + 1);
        upgradedStat = 'Precisione Pistole';
      }
    }
    if ((crew.skill ?? 80) >= 99 && (crew.consistency ?? 80) >= 99) crew.trainingXp = 0;

    const estSec = getEstimatedPitStopSeconds(crew).toFixed(2);
    if (leveled > 0) {
      pushMediaQuote('Box & Pit Crew', `I meccanici ${team.name} salgono di livello (+${leveled} ${upgradedStat}): sosta media stimata ${estSec}s!`);
      showToast(`⚡ Pit Crew +1 ${upgradedStat}! Tempo stimato ${estSec}s`, 'success');
    } else {
      showToast(`Pit Crew +${xpGain}% XP (${crew.trainingXp}/100%) · Stima ${estSec}s`, 'success');
    }
  }

  gameState.lastExtraActivityDate = gameState.currentDate || '2026-02-23';
  saveGame();
  renderApp();
}

function setTeamHierarchyMode(mode) {
  const team = getUserTeam();
  const uDrivers = getUserDrivers();
  if (!team || uDrivers.length < 2) return;
  team.hierarchy = mode;
  const [d1, d2] = uDrivers;
  if (mode === 'equal') {
    d1.role = 'co_lead';
    d2.role = 'co_lead';
    adjustDriverMood(d1.id, 3, 'Scuderia impostata su pari livello');
    adjustDriverMood(d2.id, 4, 'Parita di trattamento confermata dal team');
    showToast('Gerarchia impostata: Pari Livello.', 'info');
  } else {
    applyRoleAssignments(d1.id, 'lead', d2.id, 'support');
  }
  saveGame();
  renderApp();
}

function setLeadDriverSelection(newLeadId) {
  const team = getUserTeam();
  const uDrivers = getUserDrivers();
  if (!team || uDrivers.length < 2) return;
  team.hierarchy = '1st_2nd';
  const leadDrv = uDrivers.find(d => d.id === newLeadId) || uDrivers[0];
  const suppDrv = uDrivers.find(d => d.id !== leadDrv.id) || uDrivers[1];
  applyRoleAssignments(leadDrv.id, 'lead', suppDrv.id, 'support');
  saveGame();
  renderApp();
}

function applyRoleAssignments(leadId, leadRole, suppId, suppRole) {
  const team = getUserTeam();
  const lead = gameState.drivers.find(d => d.id === leadId);
  const supp = gameState.drivers.find(d => d.id === suppId);
  if (!lead || !supp) return;
  const prevSuppRole = supp.role;
  lead.role = leadRole;
  supp.role = suppRole;
  adjustDriverMood(lead.id, 6, `Nominato 1a Guida in ${team.name}`);
  if (prevSuppRole !== 'support') {
    const penalty = supp.acceptsSupport ? -6 : -18;
    adjustDriverMood(supp.id, penalty, supp.acceptsSupport ? 'Declassato a 2a Guida' : 'Non gradisce il ruolo di 2a Guida');
    bumpRivalry(lead.id, supp.id, supp.acceptsSupport ? 8 : 18, `Gerarchia 1a/2a guida in casa ${team.name}`);
  }
  showToast(`${lead.code} 1a Guida • ${supp.code} 2a Guida`, 'info');
}

function setRndSection(sec) {
  if (!gameState) return;
  gameState.rndSection = sec;
  saveGame();
  renderApp();
}

function setHqInspectTeam(teamId) {
  if (!gameState || !teamId) return;
  gameState.hqInspectTeamId = teamId;
  saveGame();
  renderApp();
}

function getHqUpgradeQuote(team, facilityKey) {
  const meta = typeof HQ_FACILITIES !== 'undefined' ? HQ_FACILITIES[facilityKey] : null;
  if (!team || !meta) return null;
  const curLevel = typeof getTeamHqLevel === 'function' ? getTeamHqLevel(team, facilityKey) : 5;
  const maxLevel = meta.maxLevel || 10;
  if (curLevel >= maxLevel) {
    return { maxed: true, facilityKey, label: meta.label, icon: meta.icon, currentLevel: curLevel, maxLevel };
  }
  const costs = typeof HQ_BASE_COSTS !== 'undefined' ? HQ_BASE_COSTS : [4.8, 6.8, 9.5, 13.0, 17.5, 22.5, 28.0, 34.5, 42.0];
  const daysArr = typeof HQ_BASE_DAYS !== 'undefined' ? HQ_BASE_DAYS : [14, 21, 28, 36, 45, 55, 66, 78, 92];
  const idx = Math.max(0, Math.min(costs.length - 1, curLevel - 1));
  const cost = Number((costs[idx] * (meta.costMult || 1)).toFixed(1));
  const days = Math.max(10, Math.round(daysArr[idx] * (meta.daysMult || 1)));
  return {
    maxed: false,
    facilityKey,
    label: meta.label,
    shortLabel: meta.shortLabel || meta.label,
    icon: meta.icon,
    currentLevel: curLevel,
    targetLevel: curLevel + 1,
    maxLevel,
    cost,
    days
  };
}

function requestHqUpgrade(facilityKey) {
  ensureMarketAndAiDefaults();
  const team = getUserTeam();
  if (!team) return;
  if (team.pendingHqUpgrade) {
    showToast(`Cantiere già occupato: ${team.pendingHqUpgrade.label} (${team.pendingHqUpgrade.daysLeft} gg al termine).`, 'danger');
    return;
  }
  const quote = getHqUpgradeQuote(team, facilityKey);
  if (!quote) return;
  if (quote.maxed) {
    showToast(`${quote.label} ha già raggiunto il livello massimo (Lv.10)!`, 'info');
    return;
  }
  if (!chargeTeamExpense(quote.cost, false, `Espansione Sede HQ: ${quote.label} Lv.${quote.targetLevel}`)) return;

  team.pendingHqUpgrade = {
    facilityKey,
    label: quote.label,
    icon: quote.icon,
    targetLevel: quote.targetLevel,
    cost: quote.cost,
    daysLeft: quote.days,
    totalDays: quote.days
  };
  pushMediaQuote('Infrastrutture HQ', `${team.name} avvia i lavori per ${quote.label} Lv.${quote.targetLevel}/10 (€${quote.cost.toFixed(1)}M CapEx · ${quote.days} giorni).`);
  showToast(`🏗️ Avviato potenziamento ${quote.shortLabel} a Lv.${quote.targetLevel} (${quote.days} gg)!`, 'success');
  saveGame();
  renderApp();
}

function cancelPendingHqUpgrade() {
  ensureMarketAndAiDefaults();
  const team = getUserTeam();
  if (!team || !team.pendingHqUpgrade) return;
  const removed = team.pendingHqUpgrade;
  team.pendingHqUpgrade = null;
  const refund = Number(((removed.cost || 5.0) * 0.8).toFixed(1));
  refundTeamExpense(refund, false, `Annullato cantiere ${removed.label}`);
  showToast(`Cantiere ${removed.label} annullato: rimborsati €${refund.toFixed(1)}M.`, 'info');
  saveGame();
  renderApp();
}

function setGarageCarTab(carNum) {
  if (!gameState) return;
  gameState.garageCarTab = carNum;
  saveGame();
  renderApp();
}

const COMPONENT_POOL_RULES = typeof COMPONENT_POOL_RULES_2026 !== 'undefined'
  ? COMPONENT_POOL_RULES_2026
  : {
    pu: { limit: 4, penalty: 10, label: 'Power Unit' },
    chassis: { limit: 4, penalty: 5, label: 'Cambio / Telaio' },
    electronics: { limit: 3, penalty: 5, label: 'Elettronica / Centralina' }
  };

function requestReplaceCarComponent(carNum, slot) {
  ensureMarketAndAiDefaults();
  const team = getUserTeam();
  const rule = COMPONENT_POOL_RULES[slot];
  if (!team || !rule) return;
  const pool = team.carComponentPools?.[carNum] || { puUsed: 1, chassisUsed: 1, electronicsUsed: 1, gridPenalty: 0 };
  const used = slot === 'pu'
    ? (pool.puUsed || 1)
    : (slot === 'electronics' ? (pool.electronicsUsed || 1) : (pool.chassisUsed || 1));

  if (used >= rule.limit) {
    gameState.pendingComponentConfirm = {
      carNum,
      slot,
      label: rule.label,
      nextUnitNum: used + 1,
      limit: rule.limit,
      penalty: rule.penalty
    };
    renderApp();
    return;
  }

  executeReplaceCarComponent(carNum, slot);
}

function cancelReplaceCarComponent() {
  if (!gameState) return;
  gameState.pendingComponentConfirm = null;
  renderApp();
}

function confirmReplaceCarComponent() {
  if (!gameState || !gameState.pendingComponentConfirm) return;
  const { carNum, slot } = gameState.pendingComponentConfirm;
  gameState.pendingComponentConfirm = null;
  executeReplaceCarComponent(carNum, slot);
}

function executeReplaceCarComponent(carNum, slot) {
  ensureMarketAndAiDefaults();
  const team = getUserTeam();
  const rule = COMPONENT_POOL_RULES[slot];
  if (!team || !rule) return;
  team.carComponentPools = team.carComponentPools || createDefaultCarComponentPools();
  const pool = team.carComponentPools[carNum];
  if (!pool) return;

  const parts = gameState.garageParts?.[team.id] || [];
  const part = parts.find(p => p.assignedCar === carNum && p.slot === slot);
  if (part) part.wear = 0;

  let newUsed = 1;
  if (slot === 'pu') {
    pool.powerUnitWear = 0;
    pool.puUsed = (pool.puUsed || 1) + 1;
    newUsed = pool.puUsed;
  } else if (slot === 'electronics') {
    pool.electronicsWear = 0;
    pool.electronicsUsed = (pool.electronicsUsed || 1) + 1;
    newUsed = pool.electronicsUsed;
  } else {
    pool.gearboxWear = 0;
    pool.chassisUsed = (pool.chassisUsed || 1) + 1;
    newUsed = pool.chassisUsed;
  }

  if (newUsed > rule.limit) {
    pool.gridPenalty = (pool.gridPenalty || 0) + rule.penalty;
    const msg = `PENALITÀ GRIGLIA (+${rule.penalty} pos.): Auto #${carNum} monta la ${newUsed}ª ${rule.label} (quota ${rule.limit}/${rule.limit} superata).`;
    gameState.newsFeed.unshift(msg);
    pushMediaQuote('Regolamento FIA', `${team.name} Auto #${carNum}: +${rule.penalty} posizioni in griglia al prossimo GP per cambio ${rule.label} (${newUsed}/${rule.limit}).`);
    showToast(`Nuova ${rule.label} montata su Auto #${carNum}: +${rule.penalty} pos. penalità al prossimo GP!`, 'danger');
  } else {
    showToast(`Nuova ${rule.label} montata su Auto #${carNum} (${newUsed}/${rule.limit} quota gratuita, 0% usura)!`, 'success');
  }

  saveGame();
  renderApp();
}

function boostSinglePart(partId) {
  const team = getUserTeam();
  const parts = gameState.garageParts?.[team.id] || [];
  const part = parts.find(p => p.id === partId);
  if (!part) return;
  const cost = 2.0;
  if (!chargeTeamExpense(cost, true, `Revisione & affinamento ${part.name}`)) return;
  part.perf += 16;
  part.rel = Math.min(99, part.rel + 2);
  syncTeamStatsFromGarage(team.id);
  if (typeof recordTelemetryDirectGarageUpgrade === 'function') {
    recordTelemetryDirectGarageUpgrade(team.id, part.name, cost, `Auto #${part.assignedCar || 1}`, '+16 Perf / +2% Affid.');
  }
  showToast(`${part.name}: +16 Perf, +2% Affidabilità (-€2.0M nel Cap)`, 'success');
  saveGame();
  renderApp();
}

function buildNewGaragePart(slot) {
  const team = getUserTeam();
  const cost = 6.5;
  if (!chargeTeamExpense(cost, true, `Nuovo componente ${slot.toUpperCase()} in fabbrica`)) return;
  const list = gameState.garageParts[team.id] || [];
  const carTab = gameState.garageCarTab || 1;
  if (typeof recordTelemetryDirectGarageUpgrade === 'function') {
    recordTelemetryDirectGarageUpgrade(team.id, `Componente ${slot.toUpperCase()}`, cost, `Auto #${carTab}`, 'Nuova specifica');
  }
  const basePerf = Math.round(((team.aero + team.pu + team.chassis) / 3) * 40) + 25;
  const slotLabels = { pu: 'Power Unit Spec-Evo', chassis: 'Cambio & Telaio Spec-Evo', steer: 'Sterzo & Aero Spec-Evo' };
  const existing = list.find(p => p.assignedCar === carTab && p.slot === slot);
  if (existing) {
    existing.name = `${slotLabels[slot] || slot.toUpperCase()}`;
    existing.perf = Math.max(existing.perf + 18, basePerf);
    existing.rel = Math.min(98, Math.max(existing.rel, team.rel + 2));
  } else {
    list.push({
      id: `${team.id}_${slot}_${Date.now().toString(36)}`,
      slot,
      name: `${slotLabels[slot] || slot.toUpperCase()} v2`,
      perf: basePerf,
      rel: Math.min(97, Math.max(82, team.rel + 2)),
      wear: 0,
      assignedCar: carTab
    });
  }
  gameState.garageParts[team.id] = list;
  syncTeamStatsFromGarage(team.id);
  showToast(`Nuova specifica ${slot.toUpperCase()} installata su Auto #${carTab} (-€6.5M nel Cap)!`, 'success');
  saveGame();
  renderApp();
}

function computeEffectiveUpgradeGain(currentStatVal, baseGain) {
  const val = Number(currentStatVal ?? 80);
  const raw = Number(baseGain ?? 0.6);
  let mult = 1.0;
  if (val >= 92) mult = 0.35;
  else if (val >= 85) mult = 0.65;
  return {
    gain: Number(Math.max(0.05, raw * mult).toFixed(2)),
    mult
  };
}

function getAreaStatForTeamTarget(team, area, targetCar = 'both') {
  if (!team) return 80;
  const normalized = (targetCar === 1 || targetCar === '1') ? 1 : ((targetCar === 2 || targetCar === '2') ? 2 : 'both');
  if ((normalized === 1 || normalized === 2) && typeof getCarSpecificTeamStats === 'function') {
    const specs = getCarSpecificTeamStats(team.id, normalized);
    return Number(specs?.[area] ?? team[area] ?? 80);
  }
  return Number(team[area] ?? 80);
}

function isNextSeasonResearchUnlocked() {
  if (!gameState) return false;
  if (gameState.offSeasonMarket?.active) return true;
  const curMonth = Number((gameState.currentDate || '2026-02-23').slice(5, 7));
  return curMonth >= 6;
}

function investNextSeasonResearch(amount) {
  const team = getUserTeam();
  if (!team || !gameState) return;
  if (!isNextSeasonResearchUnlocked()) {
    showToast('La Ricerca & Sviluppo Prossima Stagione si sblocca da Giugno!', 'info');
    return;
  }
  const investAmt = Number(amount);
  if (investAmt !== 5 && investAmt !== 10) return;
  if (!chargeTeamExpense(investAmt, true, `R&D Prossima Stagione (+€${investAmt.toFixed(0)}M)`)) return;

  gameState.nextSeasonResearchInvested = Number(((gameState.nextSeasonResearchInvested || 0) + investAmt).toFixed(1));
  if (typeof recordTelemetryNextSeasonInvestment === 'function') {
    recordTelemetryNextSeasonInvestment(investAmt);
  }
  pushMediaQuote('Sviluppo Futuro', `${team.name} investe €${investAmt.toFixed(1)}M nella monoposto ${gameState.season + 1} (totale €${gameState.nextSeasonResearchInvested.toFixed(1)}M).`);
  showToast(`🔬 Investiti €${investAmt.toFixed(1)}M nella monoposto ${gameState.season + 1}!`, 'success');
  saveGame();
  renderApp();
}

function getTeamFactoryModifiedDays(team, rawDays) {
  const factoryLv = typeof getTeamHqLevel === 'function' ? getTeamHqLevel(team, 'factory') : 5;
  const factoryMult = factoryLv >= 5
    ? Math.max(0.85, 1 - (factoryLv - 5) * 0.03)
    : (1 + (5 - factoryLv) * 0.06);
  const haRating = team ? (getTeamStaffMember(team, 'headAero').rating ?? 80) : 80;
  const aeroSpeedMult = Math.max(0.85, Math.min(1.08, 1 - (haRating - 80) * 0.010));
  return Math.max(7, Math.round(Number(rawDays || 18) * factoryMult * aeroSpeedMult));
}

function getTeamWindTunnelModifiedCorrRisk(team, baseRisk) {
  const wtLv = typeof getTeamHqLevel === 'function' ? getTeamHqLevel(team, 'windTunnel') : 5;
  const wtDelta = (6 - wtLv) * 0.015;
  const haRating = team ? (getTeamStaffMember(team, 'headAero').rating ?? 80) : 80;
  const aeroCorrDelta = (80 - haRating) * 0.0045;
  return Number(Math.max(0.02, Math.min(0.35, Number(baseRisk ?? 0.10) + wtDelta + aeroCorrDelta)).toFixed(3));
}

function getRndTargetQuote(tierKey, targetCar = 'both', area = 'aero') {
  const tier = RND_TIERS[tierKey] || RND_TIERS.minor;
  const tm = getUserTeam();
  const normalizedTarget = (targetCar === 1 || targetCar === '1') ? 1 : ((targetCar === 2 || targetCar === '2') ? 2 : 'both');
  const curStat = getAreaStatForTeamTarget(tm, area, normalizedTarget);
  const { gain: effGain, mult } = computeEffectiveUpgradeGain(curStat, tier.gain);
  const baseAtr = Number(tier.atrHours || 20);
  const corrRisk = getTeamWindTunnelModifiedCorrRisk(tm, tier.corrRisk ?? 0.10);
  if (normalizedTarget === 1 || normalizedTarget === 2) {
    return {
      targetCar: normalizedTarget,
      cost: Number((tier.cost * 0.65).toFixed(1)),
      days: getTeamFactoryModifiedDays(tm, Math.max(8, tier.days - 3)),
      atrHours: Math.max(10, Math.round(baseAtr * 0.70)),
      baseGain: tier.gain,
      gain: effGain,
      diminishMult: mult,
      corrRisk
    };
  }
  return {
    targetCar: 'both',
    cost: tier.cost,
    days: getTeamFactoryModifiedDays(tm, tier.days),
    atrHours: baseAtr,
    baseGain: tier.gain,
    gain: effGain,
    diminishMult: mult,
    corrRisk
  };
}

function requestUpgradeConfirm(area, tierKey, targetCar = 'both') {
  ensureMarketAndAiDefaults();
  const tier = RND_TIERS[tierKey];
  const tm = getUserTeam();
  if (!tier || !tm) return;

  const activeProjects = gameState.pendingUpgrades || [];
  const maxSlots = typeof getTeamMaxRndSlots === 'function' ? getTeamMaxRndSlots(tm) : 2;
  if (activeProjects.length >= maxSlots) {
    const slotMsg = maxSlots < 2
      ? `Fabbrica Lv.${getTeamHqLevel(tm, 'factory')}: solo 1 slot R&D attivo! Potenzia la Fabbrica a Lv.4 per sbloccare 2 slot.`
      : 'Fabbrica al completo: massimo 2 progetti di sviluppo attivi contemporaneamente!';
    showToast(slotMsg, 'danger');
    return;
  }

  const minFactory = tier.minFactoryLevel || 1;
  const factoryLv = getTeamHqLevel(tm, 'factory');
  if (factoryLv < minFactory) {
    showToast(`Richiede Fabbrica HQ Lv.${minFactory} (attuale Lv.${factoryLv}) per produrre ${tier.label}!`, 'danger');
    return;
  }

  const pkgLimit = typeof getTeamSeasonalPackageLimit === 'function' ? getTeamSeasonalPackageLimit() : 7;
  if ((tm.seasonPackagesUsed || 0) >= pkgLimit) {
    showToast(`Tetto annuo pacchetti R&D raggiunto (${tm.seasonPackagesUsed}/${pkgLimit} a stagione)!`, 'danger');
    return;
  }

  if (tierKey === 'major') {
    if (activeProjects.some(u => u.tierKey === 'major')) {
      showToast('Puoi avere massimo 1 Aggiornamento Maggiore in lavorazione alla volta!', 'danger');
      return;
    }
    if ((tm.majorUpgradesUsed || 0) >= (tier.maxPerSeason || 2)) {
      showToast(`Limite stagionale raggiunto: massimo ${tier.maxPerSeason || 2} Aggiornamenti Maggiori a stagione!`, 'danger');
      return;
    }
  }

  const labels = { aero: 'Aerodinamica', pu: 'Power Unit', chassis: 'Telaio' };
  const quote = getRndTargetQuote(tierKey, targetCar, area);
  const atr = ensureTeamAtrForCurrentPeriod(tm);
  if ((atr.hoursLeft || 0) < quote.atrHours) {
    showToast(`Ore Galleria del Vento ATR insufficienti! Servono ${quote.atrHours}h, disponibili ${Math.round(atr.hoursLeft || 0)}h (Periodo ${atr.period}).`, 'danger');
    return;
  }

  gameState.pendingUpgradeConfirm = {
    area,
    areaLabel: labels[area] || area.toUpperCase(),
    tierKey,
    tierLabel: tier.label,
    partHint: tier.partHint || '',
    targetCar: quote.targetCar,
    cost: quote.cost,
    days: quote.days,
    atrHours: quote.atrHours,
    baseGain: quote.baseGain,
    gain: quote.gain,
    diminishMult: quote.diminishMult,
    corrRisk: quote.corrRisk
  };
  renderApp();
}

function setPendingUpgradeTargetCar(targetCar) {
  const pending = gameState.pendingUpgradeConfirm;
  if (!pending) return;
  const quote = getRndTargetQuote(pending.tierKey, targetCar, pending.area);
  pending.targetCar = quote.targetCar;
  pending.cost = quote.cost;
  pending.days = quote.days;
  pending.atrHours = quote.atrHours;
  pending.baseGain = quote.baseGain;
  pending.gain = quote.gain;
  pending.diminishMult = quote.diminishMult;
  pending.corrRisk = quote.corrRisk;
  renderApp();
}

function cancelUpgradeConfirm() {
  gameState.pendingUpgradeConfirm = null;
  renderApp();
}

function confirmAndBuyUpgrade() {
  ensureMarketAndAiDefaults();
  const pending = gameState.pendingUpgradeConfirm;
  const tm = getUserTeam();
  if (!pending || !tm) return;

  gameState.pendingUpgrades = gameState.pendingUpgrades || [];
  const maxSlots = typeof getTeamMaxRndSlots === 'function' ? getTeamMaxRndSlots(tm) : 2;
  if (gameState.pendingUpgrades.length >= maxSlots) {
    showToast(`Fabbrica al completo (max ${maxSlots} progetti contemporanei).`, 'danger');
    gameState.pendingUpgradeConfirm = null;
    renderApp();
    return;
  }
  const pkgLimit = typeof getTeamSeasonalPackageLimit === 'function' ? getTeamSeasonalPackageLimit() : 7;
  if ((tm.seasonPackagesUsed || 0) >= pkgLimit) {
    showToast(`Tetto annuo pacchetti R&D raggiunto (${pkgLimit}/${pkgLimit})!`, 'danger');
    gameState.pendingUpgradeConfirm = null;
    renderApp();
    return;
  }
  const atr = ensureTeamAtrForCurrentPeriod(tm);
  const reqAtr = Number(pending.atrHours || 20);
  if ((atr.hoursLeft || 0) < reqAtr) {
    showToast(`Ore Galleria del Vento ATR esaurite (${Math.round(atr.hoursLeft || 0)}h/${reqAtr}h richieste)!`, 'danger');
    gameState.pendingUpgradeConfirm = null;
    renderApp();
    return;
  }

  if (pending.tierKey === 'major') {
    if (gameState.pendingUpgrades.some(u => u.tierKey === 'major')) {
      showToast('Hai già 1 Aggiornamento Maggiore in corso!', 'danger');
      gameState.pendingUpgradeConfirm = null;
      renderApp();
      return;
    }
    if ((tm.majorUpgradesUsed || 0) >= 2) {
      showToast('Limite di 2 Aggiornamenti Maggiori stagionali già raggiunto!', 'danger');
      gameState.pendingUpgradeConfirm = null;
      renderApp();
      return;
    }
  }

  const tCar = pending.targetCar || 'both';
  const targetLabel = tCar === 1 ? 'Auto #1' : (tCar === 2 ? 'Auto #2' : 'Entrambe le Auto');
  if (!chargeTeamExpense(pending.cost, true, `Sviluppo ${pending.areaLabel} (${pending.tierLabel} · ${targetLabel})`)) {
    gameState.pendingUpgradeConfirm = null;
    renderApp();
    return;
  }
  atr.hoursLeft = Math.max(0, Math.round((atr.hoursLeft || 0) - reqAtr));
  tm.seasonPackagesUsed = (tm.seasonPackagesUsed || 0) + 1;
  if (pending.tierKey === 'major') {
    tm.majorUpgradesUsed = (tm.majorUpgradesUsed || 0) + 1;
  }
  if (typeof recordTelemetryUpgradeStarted === 'function') {
    recordTelemetryUpgradeStarted(tm.id, pending.tierKey, pending.cost);
  }
  gameState.pendingUpgrades.push({
    id: `upg_${Date.now()}`,
    area: pending.area,
    tierKey: pending.tierKey,
    tierLabel: pending.tierLabel,
    targetCar: tCar,
    baseGain: pending.baseGain ?? pending.gain,
    gain: pending.gain,
    corrRisk: pending.corrRisk ?? 0.10,
    atrHours: reqAtr,
    daysLeft: pending.days,
    totalDays: pending.days,
    cost: pending.cost
  });
  gameState.pendingUpgradeConfirm = null;
  showToast(`Avviato ${pending.tierLabel} (${pending.areaLabel}) · -€${pending.cost.toFixed(1)}M · -${reqAtr}h ATR!`, 'success');
  saveGame();
  renderApp();
}

function cancelPendingUpgradeWithRefund(upgId) {
  const idx = (gameState.pendingUpgrades || []).findIndex(u => u.id === upgId);
  if (idx === -1) return;
  const [removed] = gameState.pendingUpgrades.splice(idx, 1);
  const tm = getUserTeam();
  if (tm) {
    tm.seasonPackagesUsed = Math.max(0, (tm.seasonPackagesUsed || 1) - 1);
    if (removed.tierKey === 'major') {
      tm.majorUpgradesUsed = Math.max(0, (tm.majorUpgradesUsed || 1) - 1);
    }
    const atr = ensureTeamAtrForCurrentPeriod(tm);
    atr.hoursLeft = Math.min(atr.hoursMax || 260, Math.round((atr.hoursLeft || 0) + (removed.atrHours || 0)));
  }
  const refundAmount = Number(((removed.cost || 1.8) * 0.8).toFixed(1));
  refundTeamExpense(refundAmount, true, `Annullato sviluppo ${removed.area.toUpperCase()}`);
  if (typeof recordTelemetryUpgradeRefund === 'function') {
    recordTelemetryUpgradeRefund(gameState.userTeamId, refundAmount);
  }
  showToast(`Sviluppo annullato: rimborsati €${refundAmount.toFixed(1)}M e ${removed.atrHours || 0}h ATR.`, 'info');
  saveGame();
  renderApp();
}

function triggerDealAnnouncementModal(payload) {
  if (typeof openModal === 'function') {
    openModal('deal_announcement', payload);
  }
}

function renewDriverContract(driverId) {
  const drv = gameState.drivers.find(d => d.id === driverId);
  const team = getUserTeam();
  if (!drv || !team) return;
  const signingFee = Number((drv.salary * 0.4).toFixed(1));
  if (!chargeTeamExpense(signingFee, false, `Rinnovo biennale ${drv.name}`)) return;
  drv.contract = (drv.contract || 1) + 2;
  adjustDriverMood(drv.id, 8, 'Rinnovo contrattuale firmato');
  pushMarketHistory('Rinnovo', `${team.name} prolunga il contratto di ${drv.name} (+2 anni).`);
  showToast(`Contratto di ${drv.name} esteso (+2 anni, firma €${signingFee}M fuori Cap)!`, 'success');
  saveGame();
  triggerDealAnnouncementModal({
    badge: 'RINNOVO UFFICIALE',
    isPreAgreement: false,
    teamName: team.name,
    teamColor: team.color,
    driverName: drv.name,
    driverCode: drv.code,
    driverOvr: drv.ovr,
    headline: `${drv.name} resta in ${team.name}!`,
    subline: `Prolungamento contrattuale fino a +2 anni (${drv.contract} stagioni totali)`,
    terms: [
      { label: 'Ingaggio Annuo', val: `€${drv.salary.toFixed(1)}M` },
      { label: 'Bonus Firma', val: `€${signingFee.toFixed(1)}M` },
      { label: 'Durata Totale', val: `${drv.contract} Anni` }
    ]
  });
}

function setMarketReplaceSeat(seatIdx) {
  if (!gameState) return;
  gameState.marketReplaceSeat = Number(seatIdx) === 0 ? 0 : 1;
  saveGame();
  renderApp();
}

function setMarketTabSection(sec) {
  if (!gameState) return;
  gameState.marketTabSection = sec;
  saveGame();
  renderApp();
}

function assignCoherentTeamRoles(team) {
  if (!team || !gameState) return;
  const tDrivers = gameState.drivers.filter(d => d.teamId === team.id);
  if (tDrivers.length < 2) {
    tDrivers.forEach(d => { d.role = 'lead'; });
    return;
  }
  const sorted = [...tDrivers].sort((a, b) => (b.ovr + (b.points || 0) * 0.05) - (a.ovr + (a.points || 0) * 0.05));
  if (team.hierarchy === '1st_2nd') {
    sorted[0].role = 'lead';
    sorted[1].role = 'support';
  } else {
    sorted[0].role = 'co_lead';
    sorted[1].role = 'co_lead';
  }
}

function signPreAgreement(driverId, isFreeAgent = false) {
  ensureMarketAndAiDefaults();
  const userTeam = getUserTeam();
  const uDrivers = getUserDrivers();
  const target = isFreeAgent
    ? (gameState.freeAgents || []).find(a => a.id === driverId)
    : (gameState.drivers || []).find(d => d.id === driverId);
  if (!target || !userTeam) return;
  if (!isFreeAgent && target.teamId === userTeam.id) return;

  if ((gameState.preAgreements || []).some(p => p.driverId === target.id)) {
    showToast(`Esiste già un Pre-Accordo depositato per ${target.name}!`, 'info');
    return;
  }

  const seatIdx = uDrivers.length >= 2
    ? Math.min(uDrivers.length - 1, Math.max(0, gameState.marketReplaceSeat ?? 1))
    : 0;
  if ((gameState.preAgreements || []).some(p => p.toTeamId === userTeam.id && p.targetSeatIdx === seatIdx)) {
    showToast(`Hai già un Pre-Accordo prenotato su Auto #${seatIdx + 1}: annullalo prima di firmarne un altro.`, 'danger');
    return;
  }

  const isExpiring = isFreeAgent || (target.contract || 1) <= 1;
  const isUnhappy = !!target.transferRequest || (target.mood ?? 65) < 48;
  if (!isExpiring && !isUnhappy) {
    showToast(`${target.name} è blindato dal contratto (${target.contract} anni)!`, 'danger');
    return;
  }

  const originTeam = (!isFreeAgent && target.teamId) ? getTeam(target.teamId) : null;
  const userScoutLv = getTeamHqLevel(userTeam, 'scouting');
  const userCommLv = getTeamHqLevel(userTeam, 'hqCommercial');
  const scoutDisc = Math.max(0.82, 1 - Math.max(0, userScoutLv - 3) * 0.025);
  const buyout = isExpiring ? 0 : Number((target.salary * 0.30).toFixed(1));
  const deposit = Number(Math.max(0.5, (target.salary * 0.35 + buyout) * scoutDisc).toFixed(1));

  if (!chargeTeamExpense(deposit, false, `Caparra Pre-Accordo per ${target.name}`)) return;

  if (!isFreeAgent && originTeam) {
    const userCarAvg = (userTeam.aero + userTeam.pu + userTeam.chassis) / 3;
    const originCarAvg = (originTeam.aero + originTeam.pu + originTeam.chassis) / 3;
    const hqAppeal = (userScoutLv - getTeamHqLevel(originTeam, 'scouting')) * 0.015 + (userCommLv - getTeamHqLevel(originTeam, 'hqCommercial')) * 0.012;
    const appealDiff = (userCarAvg - originCarAvg) * 0.05 + (userTeam.prestige - originTeam.prestige) * 0.015 + hqAppeal;
    const acceptProb = Math.max(0.25, Math.min(0.95, 0.65 + appealDiff + (isUnhappy ? 0.22 : 0)));
    if (Math.random() > acceptProb) {
      refundTeamExpense(Number((deposit * 0.8).toFixed(1)), false, `Pre-Accordo respinto da ${target.name}`);
      pushMediaQuote('Mercato', `${target.name} declina il pre-accordo con ${userTeam.name}.`);
      showToast(`${target.name} ha declinato il pre-accordo (rimborsato 80% caparra).`, 'info');
      saveGame();
      renderApp();
      return;
    }
  }

  const replacedDrv = uDrivers[seatIdx];
  gameState.preAgreements.push({
    id: `pre_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    driverId: target.id,
    driverName: target.name,
    driverCode: target.code,
    driverOvr: target.ovr,
    salary: target.salary,
    fromTeamId: originTeam?.id || null,
    fromTeamName: originTeam?.name || 'Svincolato',
    toTeamId: userTeam.id,
    toTeamName: userTeam.name,
    toTeamColor: userTeam.color,
    targetSeatIdx: seatIdx,
    replacedName: replacedDrv?.name || 'Sedile libero',
    deposit,
    createdRound: gameState.round,
    createdSeason: gameState.season,
    isUser: true
  });

  pushMarketHistory('Pre-Accordo', `${userTeam.name} blocca ${target.name} (OVR ${target.ovr}) dalla Finestra Invernale!`);
  pushMediaQuote('Silly Season', `BOMBA DI MERCATO: ${target.name} firma un Pre-Accordo con ${userTeam.name} valido da fine stagione!`);
  showToast(`✍️ Pre-Accordo ufficiale con ${target.name} depositato!`, 'success');
  saveGame();

  triggerDealAnnouncementModal({
    badge: 'PRE-ACCORDO UFFICIALE',
    isPreAgreement: true,
    teamName: userTeam.name,
    teamColor: userTeam.color,
    driverName: target.name,
    driverCode: target.code,
    driverOvr: target.ovr,
    headline: `${target.name} → ${userTeam.short} (Prossima Finestra)`,
    subline: `Accordo vincolante: diventerà ufficiale all'apertura della Finestra Invernale post-Abu Dhabi.`,
    terms: [
      { label: 'Provenienza', val: originTeam ? originTeam.short : 'Svincolato' },
      { label: 'Sedile Target', val: `Auto #${seatIdx + 1}` },
      { label: 'Caparra', val: `€${deposit.toFixed(1)}M` }
    ]
  });
}

function cancelPreAgreement(agreementId) {
  ensureMarketAndAiDefaults();
  const idx = (gameState.preAgreements || []).findIndex(p => p.id === agreementId && p.isUser);
  if (idx === -1) return;
  const [removed] = gameState.preAgreements.splice(idx, 1);
  const refund = Number(((removed.deposit || 1) * 0.8).toFixed(1));
  refundTeamExpense(refund, false, `Annullato pre-accordo ${removed.driverName}`);
  pushMarketHistory('Annullamento', `Annullato il pre-accordo di ${removed.driverName} con ${removed.toTeamName}.`);
  showToast(`Pre-Accordo annullato: rimborsati €${refund.toFixed(1)}M.`, 'info');
  saveGame();
  renderApp();
}

function finalizePreAgreementsForWindow() {
  ensureMarketAndAiDefaults();
  const list = [...(gameState.preAgreements || [])];
  if (!list.length) return [];

  const applied = [];
  list.forEach(pa => {
    const toTeam = getTeam(pa.toTeamId);
    if (!toTeam) return;
    let drv = (gameState.drivers || []).find(d => d.id === pa.driverId);
    let fromTeam = drv?.teamId ? getTeam(drv.teamId) : null;
    if (!drv) {
      drv = (gameState.freeAgents || []).find(fa => fa.id === pa.driverId);
      if (drv) {
        gameState.freeAgents = gameState.freeAgents.filter(fa => fa.id !== drv.id);
      }
    }
    if (!drv || drv.teamId === toTeam.id) return;

    const currentRoster = gameState.drivers.filter(d => d.teamId === toTeam.id);
    let outgoing = null;
    if (currentRoster.length >= 2) {
      const idx = pa.isUser
        ? Math.min(currentRoster.length - 1, Math.max(0, pa.targetSeatIdx ?? 1))
        : currentRoster.findIndex(d => (d.contract || 0) <= 0 || d.transferRequest);
      outgoing = currentRoster[idx >= 0 ? idx : currentRoster.length - 1];
      if (outgoing && outgoing.id !== drv.id) {
        gameState.drivers = gameState.drivers.filter(d => d.id !== outgoing.id);
        outgoing.teamId = null;
        outgoing.role = 'support';
        outgoing.transferRequest = false;
        gameState.freeAgents.push(outgoing);
        pushMarketHistory('Uscita', `${outgoing.name} lascia ${toTeam.name} per fare spazio a ${drv.name}.`);
      }
    }

    gameState.drivers = gameState.drivers.filter(d => d.id !== drv.id);
    drv.teamId = toTeam.id;
    drv.contract = 2;
    drv.transferRequest = false;
    drv.mood = Math.min(92, Math.max(74, (drv.mood || 65) + 12));
    drv.role = toTeam.hierarchy === '1st_2nd' ? 'support' : 'co_lead';
    gameState.drivers.push(drv);
    assignCoherentTeamRoles(toTeam);

    if (fromTeam && fromTeam.id !== toTeam.id) {
      fillSingleEmptyAiSeat(fromTeam, outgoing);
    }

    pushMarketHistory('UFFICIALE', `${toTeam.name} ufficializza ${drv.name} (OVR ${drv.ovr}) da pre-accordo!`);
    pushMediaQuote('Mercato Ufficiale', `UFFICIALE: ${drv.name} approda in ${toTeam.name} all'apertura della finestra invernale!`);
    applied.push({ ...pa, drv, toTeam, fromTeam });
  });

  gameState.preAgreements = [];
  return applied;
}

function signFreeAgent(agentId, bypassWindow = false) {
  ensureMarketAndAiDefaults();
  const idx = (gameState.freeAgents || []).findIndex(a => a.id === agentId);
  if (idx === -1) return;

  if (!isTransferWindowOpen() && !bypassWindow) {
    signPreAgreement(agentId, true);
    return;
  }

  const agent = gameState.freeAgents[idx];
  const team = getUserTeam();
  const uDrivers = getUserDrivers();
  const scoutDisc = Math.max(0.82, 1 - Math.max(0, getTeamHqLevel(team, 'scouting') - 3) * 0.025);
  const signingBonus = Number((agent.salary * 0.5 * scoutDisc).toFixed(1));
  if (!chargeTeamExpense(signingBonus, false, `Ingaggio pilota svincolato ${agent.name}`)) return;

  if (uDrivers.length >= 2) {
    const seatIdx = Math.min(uDrivers.length - 1, Math.max(0, gameState.marketReplaceSeat ?? 1));
    const outgoing = uDrivers[seatIdx];
    gameState.drivers = gameState.drivers.filter(d => d.id !== outgoing.id);
    outgoing.teamId = null;
    outgoing.role = 'support';
    outgoing.transferRequest = false;
    gameState.freeAgents.push(outgoing);
    pushMarketHistory('Uscita', `${outgoing.name} lascia ${team.name} e torna tra gli svincolati.`);
  }

  gameState.freeAgents.splice(idx, 1);
  gameState.drivers = gameState.drivers.filter(d => d.id !== agent.id);
  agent.teamId = team.id;
  agent.contract = Math.max(2, agent.contract || 2);
  agent.transferRequest = false;
  agent.mood = Math.max(70, agent.mood || 68);
  agent.role = team.hierarchy === '1st_2nd' ? 'support' : 'co_lead';
  gameState.drivers.push(agent);
  assignCoherentTeamRoles(team);

  pushMarketHistory('Acquisto', `${team.name} ingaggia ${agent.name} (OVR ${agent.ovr}, €${agent.salary.toFixed(1)}M/a).`);
  pushMediaQuote('Mercato', `${team.name} ingaggia ${agent.name} (OVR ${agent.ovr}, ingaggio €${agent.salary.toFixed(1)}M/anno fuori Cap).`);
  showToast(`${agent.name} ingaggiato!`, 'success');
  saveGame();

  triggerDealAnnouncementModal({
    badge: bypassWindow ? 'INGAGGIO IN DEROGA' : 'UFFICIALE MERCATO',
    isPreAgreement: false,
    teamName: team.name,
    teamColor: team.color,
    driverName: agent.name,
    driverCode: agent.code,
    driverOvr: agent.ovr,
    headline: `Benvenuto ${agent.name} in ${team.name}!`,
    subline: `Contratto di ${agent.contract} anni firmato immediatamente`,
    terms: [
      { label: 'Ingaggio Annuo', val: `€${agent.salary.toFixed(1)}M` },
      { label: 'Bonus Firma', val: `€${signingBonus.toFixed(1)}M` },
      { label: 'Potenziale', val: `${agent.potential ?? agent.ovr} POT` }
    ]
  });
}

function fillSingleEmptyAiSeat(team, preferredReplacement = null) {
  if (!team || !gameState) return;
  const current = gameState.drivers.filter(d => d.teamId === team.id);
  if (current.length >= 2) return;

  const affordableAgents = (gameState.freeAgents || [])
    .filter(fa => fa.salary <= Math.max(4.5, team.budget * 0.25))
    .sort((a, b) => (b.ovr + (b.potential - b.ovr) * 0.35) - (a.ovr + (a.potential - a.ovr) * 0.35));

  let chosen = affordableAgents[0] || (gameState.freeAgents || [])[0] || preferredReplacement;
  if (!chosen) {
    chosen = generateAcademyRookie();
  } else {
    gameState.freeAgents = (gameState.freeAgents || []).filter(fa => fa.id !== chosen.id);
  }

  gameState.drivers = gameState.drivers.filter(d => d.id !== chosen.id);
  chosen.teamId = team.id;
  chosen.contract = Math.max(1, chosen.contract || 2);
  chosen.transferRequest = false;
  chosen.mood = Math.max(66, chosen.mood || 65);
  gameState.drivers.push(chosen);
  assignCoherentTeamRoles(team);

  pushMarketHistory('Mercato IA', `${team.name} chiama ${chosen.name} (OVR ${chosen.ovr}) per completare la line-up.`);
  pushMediaQuote('Mercato', `${team.name} ingaggia ${chosen.name} (OVR ${chosen.ovr}) dagli svincolati.`);
}

function attemptPoachDriver(driverId) {
  ensureMarketAndAiDefaults();
  if (!isTransferWindowOpen()) {
    signPreAgreement(driverId, false);
    return;
  }
  const target = (gameState.drivers || []).find(d => d.id === driverId);
  const userTeam = getUserTeam();
  if (!target || !userTeam || target.teamId === userTeam.id) return;

  const isExpiring = (target.contract || 1) <= 1;
  const isUnhappy = !!target.transferRequest || (target.mood ?? 65) < 48;
  if (!isExpiring && !isUnhappy) {
    showToast(`${target.name} è blindato dal contratto (${target.contract} anni)!`, 'danger');
    return;
  }

  const originTeam = getTeam(target.teamId);
  const userScoutLv = getTeamHqLevel(userTeam, 'scouting');
  const userCommLv = getTeamHqLevel(userTeam, 'hqCommercial');
  const scoutDisc = Math.max(0.82, 1 - Math.max(0, userScoutLv - 3) * 0.025);
  const buyout = isExpiring ? 0 : Number((target.salary * 0.35).toFixed(1));
  const signingBonus = Number(((target.salary * 0.5 + buyout) * scoutDisc).toFixed(1));

  if (!chargeTeamExpense(signingBonus, false, `Offerta ingaggio per ${target.name} (${originTeam.short})`)) return;

  const userCarAvg = (userTeam.aero + userTeam.pu + userTeam.chassis) / 3;
  const originCarAvg = (originTeam.aero + originTeam.pu + originTeam.chassis) / 3;
  const hqAppeal = (userScoutLv - getTeamHqLevel(originTeam, 'scouting')) * 0.015 + (userCommLv - getTeamHqLevel(originTeam, 'hqCommercial')) * 0.012;
  const appealDiff = (userCarAvg - originCarAvg) * 0.05 + (userTeam.prestige - originTeam.prestige) * 0.015 + hqAppeal;
  const acceptProb = Math.max(0.22, Math.min(0.95, 0.62 + appealDiff + (isUnhappy ? 0.22 : 0)));

  if (Math.random() > acceptProb) {
    refundTeamExpense(Number((signingBonus * 0.8).toFixed(1)), false, `Offerta respinta da ${target.name}`);
    pushMediaQuote('Mercato', `${target.name} rifiuta l'offerta di ${userTeam.name} e resta in ${originTeam.name}.`);
    showToast(`${target.name} ha rifiutato la proposta (rimborsato 80% bonus).`, 'info');
    saveGame();
    renderApp();
    return;
  }

  const uDrivers = getUserDrivers();
  let displaced = null;
  if (uDrivers.length >= 2) {
    const seatIdx = Math.min(uDrivers.length - 1, Math.max(0, gameState.marketReplaceSeat ?? 1));
    displaced = uDrivers[seatIdx];
    gameState.drivers = gameState.drivers.filter(d => d.id !== displaced.id);
    displaced.teamId = null;
    displaced.role = 'support';
    displaced.transferRequest = false;
    gameState.freeAgents.push(displaced);
  }

  target.teamId = userTeam.id;
  target.contract = 2;
  target.transferRequest = false;
  target.mood = Math.min(90, Math.max(72, (target.mood || 65) + 10));
  assignCoherentTeamRoles(userTeam);

  pushMarketHistory('Colpo di Mercato', `${userTeam.name} strappa ${target.name} (OVR ${target.ovr}) a ${originTeam.name}!`);
  pushMediaQuote('Mercato', `COLPO ${userTeam.name}: ${target.name} lascia ${originTeam.name} e firma un biennale!`);

  // La scuderia IA sostituisce subito il pilota perso per restare a 2 guide
  fillSingleEmptyAiSeat(originTeam, displaced);

  showToast(`Affare fatto! ${target.name} è un nuovo pilota ${userTeam.short}!`, 'success');
  saveGame();

  triggerDealAnnouncementModal({
    badge: 'COLPO UFFICIALE',
    isPreAgreement: false,
    teamName: userTeam.name,
    teamColor: userTeam.color,
    driverName: target.name,
    driverCode: target.code,
    driverOvr: target.ovr,
    headline: `${target.name} firma con ${userTeam.name}!`,
    subline: `Trasferimento ufficiale da ${originTeam.name} nella finestra aperta`,
    terms: [
      { label: 'Ex Scuderia', val: originTeam.short },
      { label: 'Ingaggio', val: `€${target.salary.toFixed(1)}M/a` },
      { label: 'Contratto', val: '2 Anni' }
    ]
  });
}

// =========================================================
// SVILUPPO IA & MERCATO PILOTI DINAMICO (LUNGO PERIODO)
// =========================================================
function applyGarageUpgradeToTeam(team, area, gain, targetCar = 'both') {
  if (!team) return;
  const normalizedTarget = (targetCar === 1 || targetCar === '1') ? 1 : ((targetCar === 2 || targetCar === '2') ? 2 : 'both');
  if (gameState.garageParts?.[team.id]) {
    const targetSlot = area === 'pu' ? 'pu' : (area === 'chassis' ? 'chassis' : 'steer');
    let slotParts = gameState.garageParts[team.id].filter(p => p.slot === targetSlot);
    if (normalizedTarget === 1 || normalizedTarget === 2) {
      const filtered = slotParts.filter(p => p.assignedCar === normalizedTarget);
      if (filtered.length > 0) slotParts = filtered;
    }
    const perfDelta = Math.round(gain * 40);
    slotParts.forEach(part => {
      part.perf = Math.min(99 * 40, part.perf + perfDelta);
      part.rel = Math.min(99, (part.rel || 80) + 1);
      const baseName = part.name.replace(/\s*\+\d+(\.\d+)?$/, '').trim();
      part.name = `${baseName} +${gain}`;
    });
    syncTeamStatsFromGarage(team.id);
  } else {
    const effGain = normalizedTarget === 'both' ? gain : gain * 0.5;
    team[area] = Number(Math.min(99, team[area] + effGain).toFixed(1));
  }
}

function triggerAiPreSeasonDevelopment() {
  if (!gameState || !Array.isArray(gameState.teams)) return;
  ensureMarketAndAiDefaults();
  const capLimit = getBudgetCapLimit();
  const aiTeamsSorted = gameState.teams
    .filter(t => t.id !== gameState.userTeamId)
    .sort((a, b) => ((b.aero + b.pu + b.chassis) / 3 + b.prestige * 0.25) - ((a.aero + a.pu + a.chassis) / 3 + a.prestige * 0.25));

  aiTeamsSorted.forEach((tm, idx) => {
    const existing = (gameState.aiPendingUpgrades || []).filter(u => u.teamId === tm.id);
    const maxSlots = typeof getTeamMaxRndSlots === 'function' ? getTeamMaxRndSlots(tm) : 2;
    if (existing.length >= maxSlots) return;

    const targetProjects = Math.min(maxSlots, idx < 5 ? 2 : (idx < 8 ? 1 : 0));
    if (targetProjects <= 0) return;

    const areasSorted = [
      { k: 'aero', v: tm.aero },
      { k: 'pu', v: tm.pu },
      { k: 'chassis', v: tm.chassis }
    ].sort((a, b) => a.v - b.v);

    for (let slotIdx = existing.length; slotIdx < targetProjects; slotIdx++) {
      const capRem = Number((capLimit - (tm.capSpent || 0)).toFixed(1));
      const spendableCash = Number((tm.budget - 20.0).toFixed(1));
      const atr = ensureTeamAtrForCurrentPeriod(tm);
      const pkgLimit = getTeamSeasonalPackageLimit();
      if ((tm.seasonPackagesUsed || 0) >= pkgLimit) break;

      const factoryLv = getTeamHqLevel(tm, 'factory');
      const wantsStandard = idx < 5 && slotIdx === 0 && factoryLv >= (RND_TIERS.standard.minFactoryLevel || 2) && spendableCash >= RND_TIERS.standard.cost && capRem >= RND_TIERS.standard.cost && (atr.hoursLeft || 0) >= RND_TIERS.standard.atrHours;
      const tier = wantsStandard ? RND_TIERS.standard : RND_TIERS.minor;

      if (spendableCash < tier.cost || capRem < tier.cost || (atr.hoursLeft || 0) < (tier.atrHours || 20)) continue;

      const chosenArea = areasSorted[slotIdx % areasSorted.length].k;
      const { gain: previewGain } = computeEffectiveUpgradeGain(tm[chosenArea], tier.gain);
      const baseStaggered = tier.id === 'standard'
        ? (20 + Math.floor(Math.random() * 11))
        : (10 + Math.floor(Math.random() * 8));
      const staggeredDays = getTeamFactoryModifiedDays(tm, baseStaggered);

      tm.budget = Number((tm.budget - tier.cost).toFixed(1));
      tm.capSpent = Number(((tm.capSpent || 0) + tier.cost).toFixed(1));
      atr.hoursLeft = Math.max(0, Math.round((atr.hoursLeft || 0) - (tier.atrHours || 20)));
      tm.aiUpgradeSpendSeason = Number(((tm.aiUpgradeSpendSeason || 0) + tier.cost).toFixed(1));
      tm.aiTotalUpgradesSeason = (tm.aiTotalUpgradesSeason || 0) + 1;
      tm.seasonPackagesUsed = (tm.seasonPackagesUsed || 0) + 1;
      if (typeof recordTelemetryUpgradeStarted === 'function') {
        recordTelemetryUpgradeStarted(tm.id, tier.id, tier.cost);
      }

      gameState.aiPendingUpgrades.push({
        id: `ai_pre_${tm.id}_${slotIdx}_${Math.random().toString(36).slice(2, 6)}`,
        teamId: tm.id,
        area: chosenArea,
        tierKey: tier.id,
        tierLabel: tier.label,
        baseGain: tier.gain,
        gain: previewGain,
        corrRisk: getTeamWindTunnelModifiedCorrRisk(tm, tier.corrRisk ?? 0.12),
        daysLeft: staggeredDays,
        cost: tier.cost
      });
    }
  });
}

function processAiDailyUpdates() {
  if (!gameState || !gameState.teams) return;
  ensureMarketAndAiDefaults();

  // 1. Avanzamento sviluppi R&D e cantieri HQ in corso per le scuderie IA
  const stillPending = [];
  (gameState.aiPendingUpgrades || []).forEach(upg => {
    upg.daysLeft = (upg.daysLeft ?? 18) - 1;
    if (upg.daysLeft <= 0) {
      const tm = getTeam(upg.teamId);
      if (tm && tm.id !== gameState.userTeamId) {
        const curStat = Number(tm[upg.area] ?? 80);
        const { gain: effGain } = computeEffectiveUpgradeGain(curStat, upg.baseGain ?? upg.gain ?? 0.6);
        const corrFlaw = Math.random() < (upg.corrRisk ?? 0.12);
        const deliveredGain = corrFlaw
          ? Number(Math.max(0.1, effGain * 0.45).toFixed(2))
          : effGain;
        applyGarageUpgradeToTeam(tm, upg.area, deliveredGain);
        if (typeof recordTelemetryUpgradeCompleted === 'function') {
          recordTelemetryUpgradeCompleted(tm.id, upg.tierKey, upg.area, 'both', deliveredGain, upg.cost || 0, corrFlaw);
        }
        if (upg.tierKey !== 'minor') {
          const flawMsg = corrFlaw ? ' (resa ridotta da correlazione imperfetta)' : '';
          pushMediaQuote('Reparto Tecnico', `${tm.name} porta in pista un pacchetto ${upg.tierLabel} (${upg.area.toUpperCase()} +${deliveredGain})${flawMsg}.`);
        }
      }
    } else {
      stillPending.push(upg);
    }
  });
  gameState.aiPendingUpgrades = stillPending;

  // Avanzamento cantieri HQ IA
  (gameState.teams || []).forEach(tm => {
    if (tm.id === gameState.userTeamId || !tm.pendingHqUpgrade) return;
    tm.pendingHqUpgrade.daysLeft = (tm.pendingHqUpgrade.daysLeft ?? 1) - 1;
    if (tm.pendingHqUpgrade.daysLeft <= 0) {
      const hqJob = tm.pendingHqUpgrade;
      tm.hq = tm.hq || createDefaultTeamHq(tm);
      tm.hq[hqJob.facilityKey] = Math.min(10, Number(hqJob.targetLevel || (getTeamHqLevel(tm, hqJob.facilityKey) + 1)));
      tm.pendingHqUpgrade = null;
      if (hqJob.facilityKey === 'windTunnel') {
        const atrObj = ensureTeamAtrForCurrentPeriod(tm);
        atrObj.hoursMax = (atrObj.hoursMax || 180) + 4;
        atrObj.hoursLeft = (atrObj.hoursLeft || 0) + 4;
      }
      pushMediaQuote('Infrastrutture HQ', `${tm.name} potenzia ${hqJob.label} al Livello ${tm.hq[hqJob.facilityKey]}/10.`);
    }
  });

  // 2. Ogni 5 giorni le scuderie IA valutano nuovi investimenti R&D (con ATR + Tetto Pacchetti + Fabbrica HQ) e potenziamenti HQ
  if ((gameState.careerDay || 1) % 5 === 0) {
    const capLimit = getBudgetCapLimit();
    const pkgCap = getTeamSeasonalPackageLimit();
    const aiTeams = gameState.teams.filter(t => t.id !== gameState.userTeamId);
    const maxCarAvg = Math.max(...gameState.teams.map(t => (t.aero + t.pu + t.chassis) / 3));
    const curDateParts = String(gameState.currentDate || '2026-03-01').split('-');
    const curMonth = Number(curDateParts[1] || 3);

    aiTeams.forEach(tm => {
      const isTop4Ai = tm.prestige >= 90 || ['mclaren', 'redbull', 'ferrari', 'mercedes'].includes(tm.id);

      // Valutazione potenziamento Sede HQ IA (fuori Budget Cap, cassa eccedente)
      if (!tm.pendingHqUpgrade && Math.random() < (isTop4Ai ? 0.14 : 0.11)) {
        const hqReserve = isTop4Ai ? 32.0 : 25.0;
        const spareCash = Number((tm.budget - hqReserve).toFixed(1));
        const keys = typeof HQ_FACILITIES !== 'undefined' ? Object.keys(HQ_FACILITIES) : ['factory', 'windTunnel', 'simulator', 'medical', 'scouting', 'hqCommercial'];
        const sortedFacs = keys
          .map(k => ({ k, lv: getTeamHqLevel(tm, k), quote: getHqUpgradeQuote(tm, k) }))
          .filter(x => x.quote && !x.quote.maxed && spareCash >= x.quote.cost)
          .sort((a, b) => {
            const prioA = (a.k === 'factory' && a.lv < 5) ? -2 : ((a.k === 'windTunnel' || a.k === 'factory') ? -0.5 : 0);
            const prioB = (b.k === 'factory' && b.lv < 5) ? -2 : ((b.k === 'windTunnel' || b.k === 'factory') ? -0.5 : 0);
            return (a.lv + prioA) - (b.lv + prioB);
          });
        if (sortedFacs.length > 0) {
          const chosenHq = sortedFacs[0].quote;
          tm.budget = Number((tm.budget - chosenHq.cost).toFixed(1));
          tm.pendingHqUpgrade = {
            facilityKey: chosenHq.facilityKey,
            label: chosenHq.label,
            icon: chosenHq.icon,
            targetLevel: chosenHq.targetLevel,
            cost: chosenHq.cost,
            daysLeft: chosenHq.days,
            totalDays: chosenHq.days
          };
        }
      }

      const teamPending = gameState.aiPendingUpgrades.filter(u => u.teamId === tm.id);
      const maxSlots = getTeamMaxRndSlots(tm);
      if (teamPending.length >= maxSlots) return;

      const annualPkgLimit = Math.min(pkgCap, isTop4Ai ? 7 : (tm.prestige >= 76 ? 4 : 3));
      if ((tm.seasonPackagesUsed || 0) >= annualPkgLimit) return;

      // Scaglionamento stagionale per i Top 4: sviluppo distribuito da Marzo fino a Settembre/Ottobre
      if (isTop4Ai) {
        if (curMonth >= 11) return;
        if (curMonth <= 4 && (tm.seasonPackagesUsed || 0) >= 3) return;
        if (curMonth <= 6 && (tm.seasonPackagesUsed || 0) >= 4) return;
        if (curMonth <= 8 && (tm.seasonPackagesUsed || 0) >= 5) return;
        if (curMonth <= 9 && (tm.seasonPackagesUsed || 0) >= 6) return;
      }

      const atr = ensureTeamAtrForCurrentPeriod(tm);
      const capRem = Number((capLimit - (tm.capSpent || 0)).toFixed(1));
      const cashReserve = isTop4Ai ? 14.0 : 18.0;
      const spendableCash = Number((tm.budget - cashReserve).toFixed(1));
      if (spendableCash < RND_TIERS.minor.cost || capRem < RND_TIERS.minor.cost || (atr.hoursLeft || 0) < RND_TIERS.minor.atrHours) return;

      const carAvg = (tm.aero + tm.pu + tm.chassis) / 3;
      const behindLeader = Math.max(0, maxCarAvg - carAvg);
      const baseAmbition = Math.min(0.32, 0.08 + (tm.prestige / 750) + behindLeader * 0.01);
      const ambitionProb = isTop4Ai
        ? Math.min(0.45, baseAmbition * 1.20 + (curMonth >= 6 && curMonth <= 10 ? 0.08 : 0))
        : baseAmbition;
      if (Math.random() > ambitionProb) return;

      const curRndSpend = Number(tm.aiUpgradeSpendSeason || 0);
      const maxAiRndSpend = isTop4Ai ? 38.0 : 28.0;
      const rndSpendRem = Number((maxAiRndSpend - curRndSpend).toFixed(1));
      if (rndSpendRem < RND_TIERS.minor.cost) return;

      const factoryLv = getTeamHqLevel(tm, 'factory');
      const hasActiveMajor = teamPending.some(u => u.tierKey === 'major');
      const canMajor = factoryLv >= (RND_TIERS.major.minFactoryLevel || 5) && !hasActiveMajor && (tm.majorUpgradesUsed || 0) < 2 && spendableCash >= RND_TIERS.major.cost && capRem >= RND_TIERS.major.cost && rndSpendRem >= RND_TIERS.major.cost && (atr.hoursLeft || 0) >= RND_TIERS.major.atrHours;
      const canStandard = factoryLv >= (RND_TIERS.standard.minFactoryLevel || 2) && spendableCash >= RND_TIERS.standard.cost && capRem >= RND_TIERS.standard.cost && rndSpendRem >= RND_TIERS.standard.cost && (atr.hoursLeft || 0) >= RND_TIERS.standard.atrHours;

      let chosenTier = RND_TIERS.minor;
      const majorChance = isTop4Ai ? 0.54 : 0.20;
      const standardChance = isTop4Ai ? 0.70 : 0.58;
      if (canMajor && ((tm.prestige >= 86 && Math.random() < majorChance) || Math.random() < (isTop4Ai ? 0.24 : 0.20))) {
        chosenTier = RND_TIERS.major;
      } else if (canStandard && Math.random() < standardChance) {
        chosenTier = RND_TIERS.standard;
      }

      const areas = [
        { k: 'aero', v: tm.aero },
        { k: 'pu', v: tm.pu },
        { k: 'chassis', v: tm.chassis }
      ].sort((a, b) => a.v - b.v);
      const chosenArea = Math.random() < 0.72 ? areas[0].k : areas[Math.floor(Math.random() * areas.length)].k;
      const { gain: previewGain } = computeEffectiveUpgradeGain(tm[chosenArea], chosenTier.gain);

      tm.budget = Number((tm.budget - chosenTier.cost).toFixed(1));
      tm.capSpent = Number(((tm.capSpent || 0) + chosenTier.cost).toFixed(1));
      atr.hoursLeft = Math.max(0, Math.round((atr.hoursLeft || 0) - (chosenTier.atrHours || 20)));
      tm.aiUpgradeSpendSeason = Number((curRndSpend + chosenTier.cost).toFixed(1));
      tm.aiTotalUpgradesSeason = (tm.aiTotalUpgradesSeason || 0) + 1;
      tm.seasonPackagesUsed = (tm.seasonPackagesUsed || 0) + 1;
      if (chosenTier.id === 'major') {
        tm.majorUpgradesUsed = (tm.majorUpgradesUsed || 0) + 1;
      }
      if (typeof recordTelemetryUpgradeStarted === 'function') {
        recordTelemetryUpgradeStarted(tm.id, chosenTier.id, chosenTier.cost);
      }

      gameState.aiPendingUpgrades.push({
        id: `ai_upg_${tm.id}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        teamId: tm.id,
        area: chosenArea,
        tierKey: chosenTier.id,
        tierLabel: chosenTier.label,
        baseGain: chosenTier.gain,
        gain: previewGain,
        corrRisk: getTeamWindTunnelModifiedCorrRisk(tm, chosenTier.corrRisk ?? 0.12),
        daysLeft: getTeamFactoryModifiedDays(tm, chosenTier.days),
        cost: chosenTier.cost
      });
    });

    evaluateDriversMarketMood();
  }

  // 3. Silly Season in corso dalla 12a gara in poi (rinnovi & pre-accordi IA)
  if (!gameState.offSeasonMarket?.active && (gameState.round || 1) >= 12 && (gameState.lastAiSillySeasonRound || 0) < gameState.round) {
    gameState.lastAiSillySeasonRound = gameState.round;
    runAiSillySeasonTick();
  }
}

function applyElasticMoraleDelta(driver, rawDelta) {
  if (!driver) return Number(rawDelta || 0);
  const cur = typeof getDriverMorale === 'function' ? getDriverMorale(driver) : (driver.morale ?? driver.mood ?? 65);
  let delta = Number(rawDelta || 0);
  if (delta > 0 && cur >= 80) {
    delta = delta >= 2 ? Math.floor(delta * 0.5) : 0;
    if (cur >= 84 && (driver.points || 0) <= 0) {
      delta = 0;
    }
  } else if (delta < 0 && cur <= 25) {
    delta = Math.abs(delta) >= 2 ? -Math.floor(Math.abs(delta) * 0.5) : 0;
  }
  return delta;
}

function applyPostGpMoraleMeanReversion(driver, pos = 22, retired = false) {
  if (!driver) return;
  const cur = typeof getDriverMorale === 'function' ? getDriverMorale(driver) : (driver.morale ?? driver.mood ?? 65);
  let next = cur;
  if (cur >= 80 && (retired || pos > 3)) {
    const pull = (cur >= 88 && pos > 6) || (cur >= 82 && (driver.points || 0) <= 0) ? 2 : 1;
    next = Math.max(76, cur - pull);
  } else if (cur <= 22) {
    const pull = cur <= 10 ? 2 : 1;
    next = Math.min(25, cur + pull);
  }
  if (next !== cur) {
    if (typeof setDriverMorale === 'function') {
      setDriverMorale(driver, next);
    } else {
      driver.morale = next;
      driver.mood = next;
    }
  }
}

function evaluateDriversMarketMood() {
  if (!gameState || !gameState.drivers) return;
  const maxCarAvg = Math.max(...gameState.teams.map(t => (t.aero + t.pu + t.chassis) / 3));

  gameState.drivers.forEach(d => {
    if (!d.teamId || d.teamId === gameState.userTeamId) return;
    const tm = getTeam(d.teamId);
    const carAvg = (tm.aero + tm.pu + tm.chassis) / 3;
    const carGap = maxCarAvg - carAvg;

    let drift = 0;
    if (d.ovr >= 88 && carGap > 7.5) drift -= 2;
    if (d.role === 'support' && !d.acceptsSupport) drift -= 2;
    if ((d.points || 0) > (tm.objective <= 4 ? 40 : 12)) drift += 1;

    if (drift !== 0) {
      const curM = typeof getDriverMorale === 'function' ? getDriverMorale(d) : (d.morale ?? d.mood ?? 65);
      const scaledDrift = applyElasticMoraleDelta(d, drift);
      const bounded = Math.max(15, Math.min(96, curM + scaledDrift));
      if (typeof setDriverMorale === 'function') setDriverMorale(d, bounded);
      else { d.morale = bounded; d.mood = bounded; }
    }
    const afterM = typeof getDriverMorale === 'function' ? getDriverMorale(d) : (d.mood ?? 65);
    d.transferRequest = afterM < 42 || (d.ovr >= 88 && carGap > 9.5);
  });
}

function runAiSillySeasonTick() {
  if (!gameState) return;
  ensureMarketAndAiDefaults();
  const aiTeams = gameState.teams.filter(t => t.id !== gameState.userTeamId);
  if (!aiTeams.length) return;
  const preIds = new Set((gameState.preAgreements || []).map(p => p.driverId));

  // Rinnovi anticipati di piloti chiave in scadenza (esclusi piloti già sotto pre-accordo)
  const candidateDrivers = gameState.drivers.filter(d => d.teamId && d.teamId !== gameState.userTeamId && !preIds.has(d.id) && (d.contract || 1) <= 1 && !d.transferRequest);
  if (candidateDrivers.length > 0 && Math.random() < 0.45) {
    const drv = candidateDrivers[Math.floor(Math.random() * candidateDrivers.length)];
    const tm = getTeam(drv.teamId);
    const carAvg = (tm.aero + tm.pu + tm.chassis) / 3;
    if (drv.ovr - carAvg < 8 || (drv.mood ?? 65) >= 65) {
      drv.contract = 2 + (Math.random() < 0.4 ? 1 : 0);
      drv.mood = Math.min(92, (drv.mood ?? 65) + 6);
      pushMarketHistory('Rinnovo IA', `${tm.name} blinda ${drv.name} con un rinnovo di ${drv.contract} anni.`);
      pushMediaQuote('Mercato', `UFFICIALE: ${tm.name} rinnova il contratto di ${drv.name} (${drv.contract} anni).`);
    } else {
      drv.transferRequest = true;
      pushMarketHistory('Rumors', `${drv.name} non ha ancora rinnovato con ${tm.name}: possibili movimenti nella finestra invernale.`);
    }
  }

  // Pre-accordi IA durante la seconda metà di stagione
  if ((gameState.round || 1) >= 14 && Math.random() < 0.28) {
    const suitors = aiTeams.filter(tm => !(gameState.preAgreements || []).some(p => p.toTeamId === tm.id));
    const freeOrExpiring = gameState.drivers.filter(d => d.teamId && d.teamId !== gameState.userTeamId && !preIds.has(d.id) && ((d.contract || 1) <= 1 || d.transferRequest));
    if (suitors.length > 0 && freeOrExpiring.length > 0) {
      const suitor = suitors[Math.floor(Math.random() * suitors.length)];
      const suitorAvg = (suitor.aero + suitor.pu + suitor.chassis) / 3;
      const bestTarget = freeOrExpiring.find(d => {
        const curTm = getTeam(d.teamId);
        const curAvg = (curTm.aero + curTm.pu + curTm.chassis) / 3;
        return curTm.id !== suitor.id && (suitorAvg > curAvg + 1.5 || suitor.prestige > curTm.prestige + 4);
      });
      if (bestTarget) {
        const curTm = getTeam(bestTarget.teamId);
        gameState.preAgreements.push({
          id: `pre_ai_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          driverId: bestTarget.id,
          driverName: bestTarget.name,
          driverCode: bestTarget.code,
          driverOvr: bestTarget.ovr,
          salary: bestTarget.salary,
          fromTeamId: curTm.id,
          fromTeamName: curTm.name,
          toTeamId: suitor.id,
          toTeamName: suitor.name,
          toTeamColor: suitor.color,
          targetSeatIdx: 1,
          deposit: 0,
          createdRound: gameState.round,
          createdSeason: gameState.season,
          isUser: false
        });
        pushMarketHistory('Pre-Accordo IA', `${suitor.name} trova un pre-accordo con ${bestTarget.name} per il mercato invernale.`);
        pushMediaQuote('Silly Season', `ANTEPRIMA: ${bestTarget.name} avrebbe già firmato un pre-accordo con ${suitor.name} per il prossimo anno!`);
      }
    }
  }

  // Raro cambio in corsa con svincolato libero se un pilota IA è in totale rottura
  if (Math.random() < 0.16 && (gameState.freeAgents || []).length > 0) {
    const troubled = gameState.drivers.find(d => d.teamId && d.teamId !== gameState.userTeamId && !preIds.has(d.id) && (d.transferRequest || d.mood < 35));
    const bestFa = [...gameState.freeAgents].filter(fa => !preIds.has(fa.id)).sort((a, b) => b.ovr - a.ovr)[0];
    if (troubled && bestFa && bestFa.ovr >= troubled.ovr - 1) {
      const tm = getTeam(troubled.teamId);
      gameState.drivers = gameState.drivers.filter(d => d.id !== troubled.id);
      troubled.teamId = null;
      troubled.transferRequest = false;
      gameState.freeAgents.push(troubled);

      gameState.freeAgents = gameState.freeAgents.filter(fa => fa.id !== bestFa.id);
      bestFa.teamId = tm.id;
      bestFa.contract = 2;
      bestFa.mood = 72;
      gameState.drivers.push(bestFa);
      assignCoherentTeamRoles(tm);

      pushMarketHistory('Scambio in Corsa', `${tm.name} sostituisce ${troubled.name} con ${bestFa.name} (OVR ${bestFa.ovr})!`);
      pushMediaQuote('Mercato', `RIBALTONE IN ${tm.short}: fuori ${troubled.name}, arriva subito ${bestFa.name}!`);
    }
  }
}

function generateAcademyRookie() {
  const usedIds = new Set([
    ...(gameState.drivers || []).map(d => d.id),
    ...(gameState.freeAgents || []).map(f => f.id)
  ]);

  const unusedPreset = (typeof ACADEMY_ROOKIES_POOL !== 'undefined' ? ACADEMY_ROOKIES_POOL : []).find(r => !usedIds.has(r.id));
  if (unusedPreset) {
    return {
      ...JSON.parse(JSON.stringify(unusedPreset)),
      teamId: null,
      mood: 68,
      fatigue: 10,
      trainingBoost: 0,
      points: 0,
      wins: 0,
      podiums: 0,
      transferRequest: false
    };
  }

  const usedNumbers = new Set([
    ...(gameState.drivers || []).map(d => d.number),
    ...(gameState.freeAgents || []).map(f => f.number)
  ]);
  const fNames = typeof ROOKIE_FIRST_NAMES !== 'undefined' ? ROOKIE_FIRST_NAMES : ['Luca', 'Matteo', 'Enzo'];
  const lNames = typeof ROOKIE_LAST_NAMES !== 'undefined' ? ROOKIE_LAST_NAMES : ['Bellini', 'Moretti', 'Sorensen'];
  const first = fNames[Math.floor(Math.random() * fNames.length)];
  const last = lNames[Math.floor(Math.random() * lNames.length)];
  const code = last.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase();

  let num = 24 + Math.floor(Math.random() * 72);
  while (usedNumbers.has(num) && num < 99) num++;

  const traits = Object.keys(DRIVER_TRAITS || { tactician: 1, attacker: 1 });
  const dnas = ['balanced', 'downforce', 'topSpeed'];
  const ovr = 75 + Math.floor(Math.random() * 6);
  const potential = Math.min(95, ovr + 8 + Math.floor(Math.random() * 7));

  return {
    id: `rookie_${code.toLowerCase()}_${Date.now().toString(36)}_${Math.floor(Math.random() * 99)}`,
    name: `${first} ${last}`,
    code,
    number: num,
    teamId: null,
    role: 'support',
    ovr,
    potential,
    pace: ovr + 1,
    cons: ovr - 1,
    tyreMgmt: ovr - 1,
    age: 18 + Math.floor(Math.random() * 4),
    contract: 2,
    salary: Number((1.3 + (ovr - 75) * 0.25).toFixed(1)),
    mood: 68,
    fatigue: 10,
    trainingBoost: 0,
    points: 0,
    wins: 0,
    podiums: 0,
    trait: traits[Math.floor(Math.random() * traits.length)],
    preferredDna: dnas[Math.floor(Math.random() * dnas.length)],
    acceptsSupport: true,
    transferRequest: false
  };
}

function processOffSeasonAiMarket(options = {}) {
  if (!gameState) return;
  ensureMarketAndAiDefaults();
  const skipUserBridge = !!options.skipUserBridge;

  // 1. Ritiri dei veterani e pulizia svincolati troppo anziani
  const retirees = [];
  gameState.drivers = (gameState.drivers || []).filter(d => {
    const retireProb = d.age >= 43 ? 0.78 : (d.age >= 40 ? 0.45 : (d.age >= 38 && d.ovr <= 80 ? 0.30 : 0));
    if (retireProb > 0 && d.teamId !== gameState.userTeamId && Math.random() < retireProb) {
      retirees.push(d);
      return false;
    }
    return true;
  });

  retirees.forEach(r => {
    pushMarketHistory('Ritiro', `${r.name} (${r.age} anni) annuncia il ritiro dalla Formula 1.`);
    pushMediaQuote('Mercato', `GRAZIE ${r.code}: ${r.name} si ritira a ${r.age} anni dopo una lunga carriera.`);
  });

  gameState.freeAgents = (gameState.freeAgents || []).filter(fa => {
    if (fa.age >= 39 || (fa.age >= 35 && fa.ovr < 78)) return false;
    return true;
  });

  // 2. Nuovi talenti dalle Academy per alimentare il ricambio generazionale
  const targetMinPool = 8;
  const newcomersCount = Math.max(2, targetMinPool - gameState.freeAgents.length);
  for (let i = 0; i < newcomersCount; i++) {
    const rookie = generateAcademyRookie();
    gameState.freeAgents.push(rookie);
  }

  // 3. Controllo scadenze squadra utente (rinviato a fine Finestra Invernale se mercato aperto)
  if (!skipUserBridge) {
    const userDrivers = getUserDrivers();
    userDrivers.forEach(ud => {
      if ((ud.contract || 0) <= 0) {
        ud.contract = 1;
        ud.salary = Number((ud.salary * 1.05).toFixed(1));
        adjustDriverMood(ud.id, -5, 'Opzione annuale attivata a scadenza contratto');
        pushMarketHistory('Scadenza Utente', `${ud.name}: contratto scaduto, attivata opzione ponte di 1 anno (€${ud.salary.toFixed(1)}M).`);
      }
    });
  }

  // 4. Mercato IA: rilascio contratti scaduti non confermati & scambi tra scuderie
  const aiTeamsSorted = [...gameState.teams]
    .filter(t => t.id !== gameState.userTeamId)
    .sort((a, b) => {
      const scoreA = a.prestige * 0.45 + ((a.aero + a.pu + a.chassis) / 3) * 0.55;
      const scoreB = b.prestige * 0.45 + ((b.aero + b.pu + b.chassis) / 3) * 0.55;
      return scoreB - scoreA;
    });

  // Piloti IA in scadenza o scontenti vengono valutati prima dai rispettivi team
  aiTeamsSorted.forEach(tm => {
    const roster = gameState.drivers.filter(d => d.teamId === tm.id);
    roster.forEach(d => {
      if ((d.contract || 0) <= 0 || d.transferRequest) {
        const teamAvg = (tm.aero + tm.pu + tm.chassis) / 3;
        const bestFaOvr = Math.max(0, ...(gameState.freeAgents || []).map(f => f.ovr));
        const shouldDrop = d.transferRequest || (d.ovr < teamAvg - 6 && bestFaOvr >= d.ovr + 1) || (d.age >= 37 && bestFaOvr >= d.ovr - 1);
        if (shouldDrop) {
          gameState.drivers = gameState.drivers.filter(x => x.id !== d.id);
          d.teamId = null;
          d.transferRequest = false;
          d.mood = 62;
          gameState.freeAgents.push(d);
          pushMarketHistory('Fine Contratto', `${d.name} lascia ${tm.name} a fine contratto.`);
        } else {
          d.contract = 2;
          d.salary = Number(Math.max(1.5, d.salary * (d.ovr >= 88 ? 1.04 : 0.98)).toFixed(1));
          d.mood = Math.min(85, (d.mood ?? 65) + 6);
          pushMarketHistory('Rinnovo IA', `${tm.name} conferma ${d.name} per altri 2 anni.`);
        }
      }
    });
  });

  // Ogni scuderia IA completa i sedili vacanti o cerca un upgrade pescando da svincolati e piloti scontenti/in scadenza di altri team IA
  aiTeamsSorted.forEach(tm => {
    let safety = 0;
    while (gameState.drivers.filter(d => d.teamId === tm.id).length < 2 && safety < 4) {
      safety++;
      const teamAvg = (tm.aero + tm.pu + tm.chassis) / 3;
      const maxWage = Math.max(5.5, (tm.budget * 0.22));

      // Pool candidati: svincolati + eventuali stelle scontente/in scadenza in team più deboli
      const poachable = gameState.drivers.filter(d =>
        d.teamId &&
        d.teamId !== gameState.userTeamId &&
        d.teamId !== tm.id &&
        ((d.contract || 1) <= 1 || d.transferRequest) &&
        (() => {
          const curTm = getTeam(d.teamId);
          const curAvg = (curTm.aero + curTm.pu + curTm.chassis) / 3;
          return teamAvg > curAvg + 2 || tm.prestige > curTm.prestige + 5;
        })()
      );

      const candidates = [
        ...(gameState.freeAgents || []).map(f => ({ driver: f, fromAiTeam: null })),
        ...poachable.map(p => ({ driver: p, fromAiTeam: getTeam(p.teamId) }))
      ]
        .filter(c => c.driver.salary <= maxWage || c.driver.ovr >= 88)
        .sort((a, b) => {
          const scoreA = a.driver.ovr + Math.max(0, (a.driver.potential || a.driver.ovr) - a.driver.ovr) * 0.45 - (a.driver.age > 34 ? 2.5 : 0);
          const scoreB = b.driver.ovr + Math.max(0, (b.driver.potential || b.driver.ovr) - b.driver.ovr) * 0.45 - (b.driver.age > 34 ? 2.5 : 0);
          return scoreB - scoreA;
        });

      const pick = candidates[0] || { driver: generateAcademyRookie(), fromAiTeam: null };
      const drv = pick.driver;

      if (pick.fromAiTeam) {
        pushMarketHistory('Trasferimento IA', `${tm.name} ingaggia ${drv.name} (OVR ${drv.ovr}) strappandolo a ${pick.fromAiTeam.name}!`);
        pushMediaQuote('Mercato', `COLPO DI MERCATO: ${drv.name} lascia ${pick.fromAiTeam.name} e firma con ${tm.name}!`);
      } else {
        gameState.freeAgents = (gameState.freeAgents || []).filter(fa => fa.id !== drv.id);
        pushMarketHistory('Ingaggio IA', `${tm.name} firma ${drv.name} (OVR ${drv.ovr}, ${drv.age}a).`);
        pushMediaQuote('Mercato', `${tm.name} annuncia ${drv.name} per la nuova stagione!`);
      }

      gameState.drivers = gameState.drivers.filter(x => x.id !== drv.id);
      drv.teamId = tm.id;
      drv.contract = 2 + (drv.age <= 23 ? 1 : 0);
      drv.salary = Number(Math.max(1.5, Math.min(34, (drv.ovr - 74) * 1.45)).toFixed(1));
      drv.transferRequest = false;
      drv.mood = 72;
      gameState.drivers.push(drv);
    }

    // Anche se ha già 2 piloti, un top/mid team ambizioso può sostituire un pilota molto debole con uno svincolato nettamente migliore
    const roster = gameState.drivers.filter(d => d.teamId === tm.id).sort((a, b) => a.ovr - b.ovr);
    const weakest = roster[0];
    const topFa = [...(gameState.freeAgents || [])].sort((a, b) => b.ovr - a.ovr)[0];
    if (weakest && topFa && (weakest.contract || 1) <= 1 && topFa.ovr >= weakest.ovr + 3 && topFa.salary <= tm.budget * 0.25) {
      gameState.drivers = gameState.drivers.filter(x => x.id !== weakest.id);
      weakest.teamId = null;
      weakest.transferRequest = false;
      gameState.freeAgents.push(weakest);

      gameState.freeAgents = gameState.freeAgents.filter(fa => fa.id !== topFa.id);
      topFa.teamId = tm.id;
      topFa.contract = 2;
      topFa.mood = 72;
      gameState.drivers.push(topFa);
      pushMarketHistory('Avvicendamento IA', `${tm.name} sostituisce ${weakest.name} (${weakest.ovr}) con ${topFa.name} (${topFa.ovr}).`);
    }

    assignCoherentTeamRoles(tm);
  });

  // 5. Garanzia finale: ogni scuderia IA ha esattamente 2 piloti attivi
  gameState.teams.filter(t => t.id !== gameState.userTeamId).forEach(tm => {
    while (gameState.drivers.filter(d => d.teamId === tm.id).length < 2) {
      fillSingleEmptyAiSeat(tm);
    }
  });
}

function processOffSeasonRegulations(sortedTeamsLastSeason) {
  if (!gameState) return;
  const isMajorRegChange = ((gameState.season + 1) % 3 === 0); // Cambio regolamentare più deciso ogni 3 anni (es. 2028, 2031)
  const userTm = getUserTeam();
  const simLv = typeof getTeamHqLevel === 'function' ? getTeamHqLevel(userTm, 'simulator') : 5;
  const simResearchMult = Math.max(0.84, 1 + (simLv - 5) * 0.04);
  const userNextSeasonInv = Number(gameState.nextSeasonResearchInvested || 0);
  const resetMitigation = Math.min(0.20, (userNextSeasonInv / 5) * 0.04 * simResearchMult);
  const userResearchBoost = Math.min(2.3, (userNextSeasonInv / 5) * 0.35 * simResearchMult);

  sortedTeamsLastSeason.forEach((sortedTm, rankIdx) => {
    const tm = getTeam(sortedTm.id);
    if (!tm) return;

    // Aggiorna obiettivo scuderia in base al piazzamento reale dell'ultima stagione
    tm.objective = Math.max(1, Math.min(10, rankIdx + 1));

    // Convergenza regolamentare: perdita del 30% sul vantaggio sopra la soglia base 78 (attenuabile con R&D Prossima Stagione)
    const baseReset = isMajorRegChange ? 0.36 : 0.30;
    const resetFactor = tm.id === gameState.userTeamId
      ? Math.max(0.08, baseReset - resetMitigation)
      : baseReset;
    const baseline = 78.0;

    ['aero', 'pu', 'chassis'].forEach(stat => {
      const cur = tm[stat] || 80;
      let nextVal = cur - Math.max(0, cur - baseline) * resetFactor;

      // Sviluppo invernale delle scuderie IA proporzionato al prestigio + HQ media
      if (tm.id !== gameState.userTeamId) {
        const hqAvg = typeof getTeamHqAvgLevel === 'function' ? getTeamHqAvgLevel(tm) : 5.0;
        const winterRoll = 0.4 + (tm.prestige / 100) * 0.95 + (hqAvg - 5) * 0.05 + (Math.random() * 0.85 - 0.35);
        nextVal += winterRoll;
      } else {
        nextVal += 0.6 + userResearchBoost;
      }

      tm[stat] = Number(Math.max(72, Math.min(97, nextVal)).toFixed(1));
    });

    // Azzeramento contatori sviluppo, pacchetti annui e allocazione ATR Periodo 1 (scala inversa classifica)
    tm.majorUpgradesUsed = 0;
    tm.seasonPackagesUsed = 0;
    tm.aiTotalUpgradesSeason = 0;
    tm.aiUpgradeSpendSeason = 0;
    const newAtrAlloc = computeTeamAtrAllocationHours(tm, rankIdx, sortedTeamsLastSeason);
    tm.atr = { period: 1, hoursLeft: newAtrAlloc, hoursMax: newAtrAlloc, rankAtReset: rankIdx + 1 };
    tm.carComponentPools = createDefaultCarComponentPools();
    if (tm.pitCrew) {
      tm.pitCrew.fatigue = 10;
      tm.pitCrew.bestStopSec = null;
      tm.pitCrew.lastStopSec = null;
      tm.pitCrew.errorCount = 0;
    }
    if (gameState.garageParts?.[tm.id]) {
      const slotStatMap = { pu: 'pu', chassis: 'chassis', steer: 'aero' };
      gameState.garageParts[tm.id].forEach(p => {
        const statKey = slotStatMap[p.slot] || 'aero';
        p.perf = Math.round(tm[statKey] * 40);
        p.rel = Math.max(76, Math.min(95, Math.round(tm.rel)));
        p.wear = 0;
      });
      syncTeamStatsFromGarage(tm.id);
    }
  });

  if (userNextSeasonInv > 0) {
    pushMediaQuote('Sviluppo Futuro', `I €${userNextSeasonInv.toFixed(1)}M investiti nella R&D futura proteggono il progetto ${gameState.season + 1} (+${userResearchBoost.toFixed(1)} base, -${Math.round(resetMitigation * 100)}% perdita regolamentare).`);
  }

  gameState.nextSeasonResearchInvested = 0.0;
  gameState.recentUpgradeCompletedDay = 0;
  gameState.recentUpgradeCompletedRound = 0;
  gameState.filmingDaysUsed = 0;
  gameState.windTunnelAtr = { period: 1, used: 0, limit: 3 };
  gameState.simPrepRound = null;
  gameState.lastMediaDayRound = null;

  const regMsg = isMajorRegChange
    ? `Nuovo ciclo tecnico ${gameState.season + 1}: rimescolamento aerodinamico e reset regolamentare!`
    : `Test invernali ${gameState.season + 1}: applicato il riequilibrio tecnico invernale (-30% sopra soglia 78).`;
  pushMediaQuote('Regolamento FIA', regMsg);
}

function applyWinterMoraleReset() {
  if (!gameState) return;
  const resetOne = (d) => {
    const oldMorale = typeof getDriverMorale === 'function' ? getDriverMorale(d) : (d.morale ?? d.mood ?? 65);
    const nextMorale = Math.round(65 + (oldMorale - 65) * 0.25);
    if (typeof setDriverMorale === 'function') {
      setDriverMorale(d, nextMorale);
    } else {
      d.morale = nextMorale;
      d.mood = nextMorale;
    }
    d.lowMoraleStreak = 0;
  };
  (gameState.drivers || []).forEach(resetOne);
  (gameState.freeAgents || []).forEach(resetOne);
}

function getTeamCurrentConstructorsPos(teamId = null) {
  if (!gameState || !Array.isArray(gameState.teams)) return 6;
  const targetId = teamId || gameState.userTeamId;
  const sorted = [...gameState.teams].sort((a, b) => (b.points || 0) - (a.points || 0) || (b.wins || 0) - (a.wins || 0) || (a.objective || 6) - (b.objective || 6));
  const idx = sorted.findIndex(t => t.id === targetId);
  return idx >= 0 ? idx + 1 : 11;
}

function evaluateBoardConfidencePostGp(classification, track) {
  if (!gameState) return;
  ensureMarketAndAiDefaults();
  const userTeam = getUserTeam();
  if (!userTeam) return;

  const curPos = getTeamCurrentConstructorsPos(userTeam.id);
  const objPos = Math.max(1, Math.min(11, Number(userTeam.objective || 6)));
  const rankDiff = objPos - curPos; // positivo = sopra obiettivo

  const userRows = (classification || []).filter(r => r.isUser);
  const bestPos = userRows.reduce((best, r) => (typeof r.pos === 'number' && r.pos < best ? r.pos : best), 99);
  const gpPts = userRows.reduce((s, r) => s + Number(r.pts || 0), 0);
  const crashFaults = userRows.filter(r => r.accidentFault).length;

  let delta = 0;
  if (rankDiff >= 3) delta += 4;
  else if (rankDiff >= 1) delta += 2;
  else if (rankDiff === 0) delta += 1;
  else if (rankDiff === -1) delta -= 1;
  else if (rankDiff <= -2) delta -= 3;

  if (bestPos === 1) delta += 3;
  else if (bestPos <= 3 && objPos >= 4) delta += 2;
  else if (gpPts === 0 && objPos <= 4) delta -= 2;

  if (crashFaults >= 2) delta -= 3;
  else if (crashFaults === 1) delta -= 1;

  if ((userTeam.budget || 0) < 0) delta -= 4;

  delta = Math.max(-7, Math.min(7, delta));
  const prev = Number(gameState.boardConfidence ?? 68);
  const next = Math.max(0, Math.min(100, Math.round(prev + delta)));
  gameState.boardConfidence = next;

  const note = rankDiff >= 1
    ? `CdA soddisfatto: P${curPos} Costruttori (obiettivo P${objPos}) dopo ${track?.name || 'GP'}.`
    : (rankDiff === 0
      ? `CdA in linea: P${curPos} Costruttori come da obiettivo P${objPos}.`
      : `CdA preoccupato: P${curPos} Costruttori rispetto all'obiettivo P${objPos}.`);
  gameState.boardLastNote = note;
  gameState.boardHistory.unshift({
    season: gameState.season,
    round: gameState.round,
    delta,
    confidence: next,
    note
  });
  if (gameState.boardHistory.length > 25) gameState.boardHistory.length = 25;

  if (prev >= 30 && next < 30) {
    pushMediaQuote('Consiglio di Amministrazione', `ALLERTA CDA IN ${userTeam.short}: fiducia scesa al ${next}% — servono risultati per evitare l'esonero a fine stagione.`);
  } else if (prev < 85 && next >= 85) {
    pushMediaQuote('Consiglio di Amministrazione', `IL CDA APPLAUDE ${userTeam.short} (${next}%): dirigenza entusiasta della gestione di Team Principal!`);
  }
}

function buildOffSeasonBoardOffers(userTmObj, userPos, finalConfidence) {
  if (!gameState || !userTmObj) return { sacked: false, offers: [] };
  const objPos = Math.max(1, Math.min(11, Number(userTmObj.objective || 6)));
  const beatBy = objPos - userPos;
  const others = (gameState.teams || []).filter(t => t.id !== userTmObj.id).map(t => ({
    team: t,
    carAvg: Number((((t.aero || 80) + (t.pu || 80) + (t.chassis || 80)) / 3).toFixed(1))
  }));

  // Caso Esonero: fiducia <= 22 e sotto obiettivo di almeno 2 posizioni
  if (finalConfidence <= 22 && userPos > objPos + 1) {
    const rescueCandidates = [...others]
      .sort((a, b) => a.carAvg - b.carAvg)
      .slice(0, 3);
    return {
      sacked: true,
      offers: rescueCandidates.map(({ team, carAvg }) => ({
        teamId: team.id,
        teamName: team.name,
        short: team.short,
        color: team.color,
        carAvg,
        budget: Number((team.budget || 150).toFixed(1)),
        objective: team.objective || 9,
        prestige: team.prestige || 74,
        isForcedRescue: true,
        reason: `Offerta di rilancio dopo la separazione da ${userTmObj.short} (Obiettivo P${team.objective || 9}).`
      }))
    };
  }

  // Caso Promozione / Offerte da Top o Midfield superiori
  if (finalConfidence >= 74 || beatBy >= 2) {
    const userCarAvg = ((userTmObj.aero || 80) + (userTmObj.pu || 80) + (userTmObj.chassis || 80)) / 3;
    const attractive = [...others]
      .filter(x => x.carAvg >= userCarAvg - 1.5 || (x.team.prestige || 75) > (userTmObj.prestige || 75))
      .sort((a, b) => (b.team.prestige - a.team.prestige) || (b.carAvg - a.carAvg))
      .slice(0, 2);
    return {
      sacked: false,
      offers: attractive.map(({ team, carAvg }) => ({
        teamId: team.id,
        teamName: team.name,
        short: team.short,
        color: team.color,
        carAvg,
        budget: Number((team.budget || 180).toFixed(1)),
        objective: team.objective || 4,
        prestige: team.prestige || 82,
        isForcedRescue: false,
        reason: beatBy >= 2
          ? `Colpiti dall'impresa con ${userTmObj.short} (P${userPos} vs obj P${objPos}): ti offrono la guida del team!`
          : `Il paddock premia la tua gestione (${finalConfidence}% fiducia CdA): proposta ufficiale di cambio scuderia.`
      }))
    };
  }

  return { sacked: false, offers: [] };
}

function acceptOffSeasonTeamOffer(teamId) {
  ensureMarketAndAiDefaults();
  const target = (gameState.teams || []).find(t => t.id === teamId);
  if (!target || target.id === gameState.userTeamId) return;
  const prevTeam = getUserTeam();

  gameState.userTeamId = target.id;
  gameState.hqInspectTeamId = target.id;
  gameState.capSpent = Number((target.capSpent || 0).toFixed(1));
  const newDrivers = (gameState.drivers || []).filter(d => d.teamId === target.id);
  gameState.trainingTargetDriverId = newDrivers[0]?.id || null;
  gameState.boardConfidence = 66;
  gameState.boardSacked = false;
  gameState.offSeasonJobOffers = [];
  gameState.boardLastNote = `Nuovo incarico alla guida di ${target.name} (Obiettivo P${target.objective || 6}).`;

  pushMarketHistory('Team Principal', `Clamoroso cambio al muretto: lasci ${prevTeam?.name || 'il team'} e firmi con ${target.name}!`);
  pushMediaQuote('Consiglio di Amministrazione', `UFFICIALE: ${target.name} annuncia il nuovo Team Principal in vista della stagione ${gameState.season + 1}!`);
  showToast(`🏎️ Benvenuto in ${target.name}! Tutto lo storico carriera è stato mantenuto.`, 'success');
  saveGame();
  renderApp();
}

function openOffSeasonMarketWindow() {
  ensureMarketAndAiDefaults();
  const sortedTeams = [...gameState.teams].sort((a, b) => (b.points || 0) - (a.points || 0) || (b.wins || 0) - (a.wins || 0));
  const sortedDriversLast = [...gameState.drivers].filter(d => d.teamId).sort((a, b) => (b.points || 0) - (a.points || 0) || (b.wins || 0) - (a.wins || 0) || b.ovr - a.ovr);
  const champDriver = sortedDriversLast[0];
  const champDriverTeam = champDriver ? getTeam(champDriver.teamId) : null;
  const champTeam = sortedTeams[0];
  const userPosIdx = sortedTeams.findIndex(t => t.id === gameState.userTeamId);
  const userTmObj = getUserTeam();
  const userPos = userPosIdx >= 0 ? userPosIdx + 1 : 11;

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
      userPos,
      userPts: userTmObj?.points || 0
    });
  }

  sortedTeams.forEach((t, idx) => {
    const prize = FOM_PRIZE_POOL[idx] || 33.0;
    const wages = getDriversWageBill(t.id);
    t.budget = Number((t.budget + prize - wages).toFixed(1));
    if (t.id !== gameState.userTeamId && t.budget < 22.0) {
      t.budget = 22.0;
    }
    if (t.id === gameState.userTeamId) {
      pushMediaQuote('Fine Stagione FOM', `Chiusa la stagione ${gameState.season} in P${idx + 1} Costruttori: premio FOM +€${prize.toFixed(1)}M, monte ingaggi -€${wages.toFixed(1)}M.`);
    }
  });

  // Valutazione finale Sponsor & Consiglio di Amministrazione (CdA)
  if (userTmObj) {
    const objPos = Math.max(1, Math.min(11, Number(userTmObj.objective || 6)));
    const beatBy = objPos - userPos;
    if (beatBy >= 0) {
      const boardBonus = Number(Math.min(12.0, 3.5 + beatBy * 1.6).toFixed(1));
      userTmObj.budget = Number((userTmObj.budget + boardBonus).toFixed(1));
      gameState.boardConfidence = Math.min(100, Math.round((gameState.boardConfidence ?? 68) + 8 + Math.min(8, beatBy * 2)));
      if (beatBy >= 2) {
        userTmObj.prestige = Math.min(98, (userTmObj.prestige || 76) + 3);
      }
      gameState.boardLastNote = `Obiettivo P${objPos} raggiunto (P${userPos}): Premio Sponsor & CdA +€${boardBonus.toFixed(1)}M!`;
      pushMediaQuote('Consiglio di Amministrazione', `PREMIO OBIETTIVO ${userTmObj.short}: chiusa la stagione in P${userPos} (target P${objPos}) — +€${boardBonus.toFixed(1)}M extra in cassa!`);
    } else {
      gameState.boardConfidence = Math.max(0, Math.round((gameState.boardConfidence ?? 68) + beatBy * 5));
      gameState.boardLastNote = `Obiettivo mancato: P${userPos} rispetto al target P${objPos}.`;
      pushMediaQuote('Consiglio di Amministrazione', `DELUSIONE CDA ${userTmObj.short}: chiusa in P${userPos} contro obiettivo P${objPos} (fiducia al ${gameState.boardConfidence}%).`);
    }
    const boardOutcome = buildOffSeasonBoardOffers(userTmObj, userPos, gameState.boardConfidence);
    gameState.boardSacked = !!boardOutcome.sacked;
    gameState.offSeasonJobOffers = boardOutcome.offers || [];
    if (gameState.boardSacked) {
      pushMediaQuote('Consiglio di Amministrazione', `ESONERO IN ${userTmObj.short}: il CdA interrompe il rapporto dopo una stagione sotto le attese. Scegli una nuova scuderia per proseguire!`);
    } else if (gameState.offSeasonJobOffers.length > 0) {
      pushMediaQuote('Mercato Team Principal', `Altre scuderie (${gameState.offSeasonJobOffers.map(o => o.short).join(', ')}) bussano alla tua porta per la prossima stagione!`);
    }
  }

  gameState.archivedSeasonReports = gameState.archivedSeasonReports || {};
  if (typeof buildTelemetryBalanceReportText === 'function') {
    gameState.archivedSeasonReports[gameState.season] = buildTelemetryBalanceReportText(gameState);
  }

  if (gameState.season >= gameState.maxSeasons) {
    saveGame();
    showToast('Ciclo di 7 stagioni completato! Consulta l\'Albo d\'Oro o esporta il Report Finale.', 'info');
    return;
  }

  // Azzeramento statistiche stagionali, invecchiamento e scalatura contratti prima della Finestra Invernale
  gameState.drivers.forEach(d => {
    d.points = 0;
    d.wins = 0;
    d.podiums = 0;
    d.fastestLaps = 0;
    d.age = (d.age || 25) + 1;
    d.contract = Math.max(0, (d.contract || 1) - 1);
    d.fatigue = 10;
  });
  (gameState.freeAgents || []).forEach(fa => {
    fa.points = 0;
    fa.wins = 0;
    fa.podiums = 0;
    fa.fastestLaps = 0;
    fa.age = (fa.age || 23) + 1;
    fa.fatigue = 10;
  });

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

  // 1. Ufficializzazione di tutti i Pre-Accordi firmati in stagione
  const officialDeals = finalizePreAgreementsForWindow();
  // 2. Mercato IA di apertura finestra (senza forzare il rinnovo ponte utente: l'utente ha 3 settimane per decidere!)
  processOffSeasonAiMarket({ skipUserBridge: true });
  // 3. Reset invernale parziale del morale verso il valore neutro del 65%
  applyWinterMoraleReset();

  const startDate = gameState.currentDate || `${gameState.season}-12-07`;
  const endDate = addDaysToIsoDate(startDate, 21);
  gameState.offSeasonMarket = {
    active: true,
    startDate,
    endDate,
    seasonEnding: gameState.season,
    sortedTeamIds: sortedTeams.map(t => t.id)
  };
  gameState.isRaceWeekendActive = false;
  gameState.activeTab = gameState.boardSacked || (gameState.offSeasonJobOffers?.length > 0) ? 'hub' : 'market';

  pushMediaQuote('Mercato Invernale', `Aperta la Finestra Trasferimenti Invernale (21 giorni fino al ${formatCareerDateIT(endDate)}): reset morale verso il 65% e trattative aperte!`);
  showToast(gameState.boardSacked ? '⚠️ Esonerato dal CdA: scegli una nuova scuderia nell\'Hub!' : `❄️ Finestra Mercato Invernale aperta (21 giorni)!`, gameState.boardSacked ? 'danger' : 'success');
  saveGame();

  const userDeal = officialDeals.find(d => d.toTeam?.id === gameState.userTeamId) || officialDeals[0];
  if (userDeal && !gameState.boardSacked) {
    triggerDealAnnouncementModal({
      badge: 'PRE-ACCORDO UFFICIALE',
      isPreAgreement: false,
      teamName: userDeal.toTeam.name,
      teamColor: userDeal.toTeam.color,
      driverName: userDeal.drv.name,
      driverCode: userDeal.drv.code,
      driverOvr: userDeal.drv.ovr,
      headline: `Ufficiale: ${userDeal.drv.name} in ${userDeal.toTeam.name}!`,
      subline: officialDeals.length > 1
        ? `Ufficializzati ${officialDeals.length} pre-accordi all'apertura del Mercato Invernale.`
        : `Il pre-accordo firmato in stagione è ora ufficiale per la stagione ${gameState.season + 1}.`,
      terms: [
        { label: 'Finestra', val: 'Invernale (21gg)' },
        { label: 'Contratto', val: '2 Anni' },
        { label: 'Stagione', val: `${gameState.season + 1}` }
      ]
    });
  } else {
    renderApp();
  }
}

function startNewSeasonAfterOffSeason(silent = false) {
  ensureMarketAndAiDefaults();
  if (!silent && gameState.boardSacked && (gameState.offSeasonJobOffers || []).length > 0) {
    gameState.activeTab = 'hub';
    showToast('⚠️ Devi prima accettare una delle nuove scuderie proposte nell\'Hub!', 'danger');
    renderApp();
    return;
  }
  const os = gameState.offSeasonMarket;
  const sortedTeams = (os?.sortedTeamIds || []).map(id => getTeam(id)).filter(Boolean);
  const fallbackSorted = sortedTeams.length === gameState.teams.length
    ? sortedTeams
    : [...gameState.teams];

  // Se l'utente ha ancora piloti a contratto 0 alla chiusura finestra, attiva opzione ponte di 1 anno
  getUserDrivers().forEach(ud => {
    if ((ud.contract || 0) <= 0) {
      ud.contract = 1;
      ud.salary = Number((ud.salary * 1.05).toFixed(1));
      adjustDriverMood(ud.id, -4, 'Opzione annuale attivata alla chiusura mercato');
      pushMarketHistory('Scadenza Utente', `${ud.name}: attivata opzione ponte di 1 anno alla chiusura del mercato invernale.`);
    }
  });

  const nextSeasonNum = gameState.season + 1;
  const feb22 = new Date(Date.UTC(nextSeasonNum, 1, 22));
  const offsetToMonday = (8 - feb22.getUTCDay()) % 7;
  feb22.setUTCDate(feb22.getUTCDate() + offsetToMonday);
  const prevIso = gameState.currentDate || `${gameState.season}-12-28`;
  const prevDt = new Date(`${prevIso}T00:00:00Z`);
  const winterJumpDays = Math.max(0, Math.round((feb22.getTime() - prevDt.getTime()) / 86400000));
  if (winterJumpDays > 0) {
    (gameState.teams || []).forEach(tm => {
      if (!tm?.pendingHqUpgrade) return;
      tm.pendingHqUpgrade.daysLeft = (tm.pendingHqUpgrade.daysLeft ?? 1) - winterJumpDays;
      if (tm.pendingHqUpgrade.daysLeft <= 0) {
        const job = tm.pendingHqUpgrade;
        tm.hq = tm.hq || createDefaultTeamHq(tm);
        tm.hq[job.facilityKey] = Math.min(10, Number(job.targetLevel || (getTeamHqLevel(tm, job.facilityKey) + 1)));
        tm.pendingHqUpgrade = null;
        if (tm.id === gameState.userTeamId) {
          gameState.unreadHqCount = (gameState.unreadHqCount || 0) + 1;
          gameState.newsFeed.unshift(`🏢 SEDE HQ POTENZIATA (Pausa Invernale): ${job.icon || ''} ${job.label} raggiunge il Livello ${tm.hq[job.facilityKey]}/10!`);
          pushMediaQuote('Infrastrutture HQ', `${tm.name} inaugura durante l'inverno il Livello ${tm.hq[job.facilityKey]}/10 per ${job.label}.`);
        }
      }
    });
  }

  processOffSeasonRegulations(fallbackSorted);
  gameState.offSeasonMarket = null;
  gameState.offSeasonJobOffers = [];
  gameState.boardSacked = false;
  if (gameState.careerRecords?.teammateH2H) {
    gameState.careerRecords.teammateH2H.season = {};
  }
  gameState.season = nextSeasonNum;
  gameState.round = 1;
  gameState.currentDate = toIsoDateUTC(feb22);
  gameState.lastMonthlyBillingYm = gameState.currentDate.slice(0, 7);
  gameState.isRaceWeekendActive = false;

  if (typeof resetSeasonSnapshotAndTelemetry === 'function') {
    resetSeasonSnapshotAndTelemetry();
  }

  triggerAiPreSeasonDevelopment();

  if (typeof initWeekendState === 'function') {
    gameState.weekend = initWeekendState(1, gameState.userTeamId, gameState.drivers);
  }
  generatePaddockPressForRound(1);
  gameState.activeTab = 'hub';

  if (!silent) {
    showToast(`Benvenuti nella stagione ${gameState.season} (${formatCareerDateIT(gameState.currentDate)})!`, 'success');
    saveGame();
    renderApp();
  }
}

