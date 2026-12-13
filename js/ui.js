function getTyreColorMeta(compound) {
  const c = String(compound || 'M').toUpperCase();
  const map = {
    S: { code: 'S', name: 'Soft', bg: '#ff3b30', text: '#ffffff' },
    M: { code: 'M', name: 'Medium', bg: '#ffcc00', text: '#090d16' },
    H: { code: 'H', name: 'Hard', bg: '#f2f2f7', text: '#090d16' },
    I: { code: 'I', name: 'Inter', bg: '#34c759', text: '#041f0e' },
    W: { code: 'W', name: 'Wet', bg: '#007aff', text: '#ffffff' }
  };
  return map[c] || map.M;
}

function getTyreBadgeHtml(compound, size = 'sm') {
  const meta = getTyreColorMeta(compound);
  const sizeCls = size === 'xs'
    ? 'w-4 h-4 text-[9px]'
    : (size === 'md' ? 'w-6 h-6 text-[11px]' : 'w-5 h-5 text-[10px]');
  return `<span title="${meta.name} (${meta.code})" class="inline-flex items-center justify-center rounded-full font-mono-num font-black leading-none shrink-0 ${sizeCls}" style="background:${meta.bg}; color:${meta.text}; border:1.5px solid rgba(255,255,255,0.28); box-shadow: inset 0 0 0 1px rgba(0,0,0,0.18);">${meta.code}</span>`;
}

function getTyreButtonStyle(compound, isSelected, isLocked = false) {
  const meta = getTyreColorMeta(compound);
  if (isLocked) {
    return 'background:#0f172a; color:#475569; border-color:#1e293b; opacity:0.42;';
  }
  if (isSelected) {
    return `background:${meta.bg}; color:${meta.text}; border-color:#ffffff; box-shadow:0 0 0 1px ${meta.bg};`;
  }
  return `background:#121722; color:${meta.bg}; border-color:${meta.bg}85;`;
}

function renderTeamSelectScreen() {
  const activeSlot = typeof getActiveSaveSlot === 'function' ? getActiveSaveSlot().replace('_', ' ').toUpperCase() : 'SLOT 1';
  return `
    <div class="p-4 lg:p-6 space-y-4">
      <div class="bg-f1card border border-f1border rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div class="text-[11px] font-bold uppercase tracking-wider text-f1red">Carriera 7 Stagioni (2026–2032) · Budget Cap €200M · ${activeSlot}</div>
          <h1 class="text-xl lg:text-2xl font-extrabold text-white mt-0.5">Formula Manager 2026</h1>
          <p class="text-xs text-slate-400 mt-1">Scegli lo sponsor iniziale e la tua scuderia. Cassa e Budget Cap FIA seguono le regole reali della F1.</p>
        </div>
        <button type="button" onclick="openModal('saves_manager')" class="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-f1border text-xs font-bold text-white whitespace-nowrap shrink-0">
          💾 Salvataggi & Importa
        </button>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div class="lg:col-span-5 bg-f1card border border-f1border rounded-2xl p-4 space-y-2.5">
          <div class="text-xs font-extrabold uppercase tracking-wider text-amber-300">1. Scegli Sponsor Principale</div>
          <div class="space-y-2">
            ${SPONSOR_OPTIONS.map((sp, i) => `
              <button type="button" onclick="window.__tmpSponsorId='${sp.id}'; document.querySelectorAll('.sp-opt').forEach(el=>el.classList.remove('border-amber-400','bg-amber-950/30')); this.classList.add('border-amber-400','bg-amber-950/30');" class="sp-opt w-full text-left p-3 rounded-xl border ${i === 0 ? 'border-amber-400 bg-amber-950/30' : 'border-f1border bg-f1bg'}">
                <div class="flex justify-between text-xs font-extrabold text-white gap-2">
                  <span>${sp.name}</span>
                  <span class="font-mono-num text-emerald-400 shrink-0">+€${sp.upfront}M · €${sp.perRace}/GP</span>
                </div>
                <div class="text-[11px] text-slate-400 mt-1">${sp.tagline} (Podio +€${sp.podiumBonus}M · Vittoria +€${sp.winBonus}M)</div>
              </button>
            `).join('')}
          </div>
        </div>

        <div class="lg:col-span-7 space-y-2.5 pb-6">
          <div class="text-xs font-extrabold uppercase tracking-wider text-sky-300 px-1">2. Scegli Scuderia (Cassa Iniziale Proporzionata)</div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            ${INITIAL_TEAMS.map(t => {
              const tDrivers = INITIAL_DRIVERS.filter(d => d.teamId === t.id);
              const avgPerf = Math.round((t.aero + t.pu + t.chassis) / 3);
              const wages = tDrivers.reduce((s, d) => s + d.salary, 0).toFixed(1);
              return `
                <button onclick="selectTeamAndStart('${t.id}', window.__tmpSponsorId || '${SPONSOR_OPTIONS[0].id}')" class="w-full text-left bg-f1card hover:bg-slate-800/80 border border-f1border rounded-2xl p-3.5 transition active:scale-[0.99]">
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2.5 min-w-0">
                      <span class="w-3.5 h-8 rounded-full inline-block shrink-0" style="background:${t.color}"></span>
                      <div class="min-w-0">
                        <div class="text-sm font-extrabold text-white truncate">${t.name}</div>
                        <div class="text-[11px] text-slate-400 truncate">${tDrivers.map(d => d.name).join(' · ')}</div>
                        <div class="text-[10px] text-slate-500 font-mono-num">Ingaggi: €${wages}M (fuori Cap)</div>
                      </div>
                    </div>
                    <div class="text-right shrink-0">
                      <div class="text-xs font-mono-num font-extrabold text-white">Auto ${avgPerf}</div>
                      <div class="text-[11px] font-mono-num text-emerald-400">€${t.budget.toFixed(1)}M</div>
                    </div>
                  </div>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      </div>
      ${renderActiveModal()}
    </div>
  `;
}

function renderTopHeader() {
  const team = getUserTeam();
  const track = CALENDAR_2026[gameState.round - 1] || CALENDAR_2026[CALENDAR_2026.length - 1];
  const isOffSeason = !!gameState.offSeasonMarket?.active;
  const dayTag = isOffSeason ? 'MERCATO INVERNALE' : getWeekendDayBadge(gameState.weekend);
  const remCap = getRemainingBudgetCap();
  const capLimit = getBudgetCapLimit();
  const dateStr = formatCareerDateIT(gameState.currentDate || '2026-02-23');
  return `
    <header class="sticky top-0 z-30 bg-f1bg/95 backdrop-blur border-b border-f1border px-4 py-2 flex items-center justify-between gap-2">
      <div class="flex items-center gap-2 min-w-0">
        <span class="w-2.5 h-6 rounded-full shrink-0" style="background:${team.color}"></span>
        <div class="min-w-0">
          <div class="text-xs font-extrabold text-white leading-tight truncate">${team.name} <span class="text-[10px] ${isOffSeason ? 'text-sky-300' : 'text-amber-300'} font-bold ml-1">· ${dayTag}</span></div>
          <div class="text-[10px] text-slate-400 font-mono-num truncate">${dateStr} · ${isOffSeason ? `Fine Stagione ${gameState.season}` : `GP${gameState.round}/${CALENDAR_2026.length} ${track.flag}`}</div>
        </div>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        <div class="text-right font-mono-num">
          <div class="text-xs font-extrabold text-emerald-400">€${team.budget.toFixed(1)}M</div>
          <div class="text-[9px] ${remCap < 15 ? 'text-amber-300 font-bold' : 'text-sky-300'}">Cap €${remCap.toFixed(1)}M/${capLimit.toFixed(0)}M</div>
        </div>
        <button type="button" onclick="openModal('saves_manager')" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-f1border text-[10px] font-bold text-slate-200 whitespace-nowrap">💾 Slot</button>
        <button type="button" onclick="openModal('confirm_reset')" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-red-950/80 border border-f1border text-[10px] font-bold text-slate-300 hover:text-red-200 whitespace-nowrap">Reset</button>
      </div>
    </header>
  `;
}

function renderBottomNav() {
  const badges = typeof getNavBadges === 'function' ? getNavBadges() : {};
  const tabs = [
    { id: 'hub', icon: '🏠', label: 'Paddock' },
    { id: 'weekend', icon: '🏁', label: 'Weekend', badge: badges.weekend },
    { id: 'calendar', icon: '📅', label: 'Calendario' },
    { id: 'rnd', icon: '🔧', label: 'Garage', badge: badges.rnd },
    { id: 'market', icon: '🤝', label: 'Mercato', badge: badges.market },
    { id: 'standings', icon: '🏆', label: 'Classifiche' }
  ];
  return `
    <nav class="sticky bottom-0 z-30 bg-f1card/95 backdrop-blur border-t border-f1border grid grid-cols-6 py-1 px-1">
      ${tabs.map(t => {
        const active = gameState.activeTab === t.id;
        return `
          <button onclick="setActiveTab('${t.id}')" class="relative flex flex-col items-center justify-center py-1 rounded-xl transition ${active ? 'text-f1red font-extrabold' : 'text-slate-400 hover:text-slate-200'}">
            ${t.badge ? `<span class="absolute top-0.5 right-1.5 px-1 rounded bg-amber-500 text-slate-950 text-[8px] font-black leading-tight">${t.badge}</span>` : ''}
            <span class="text-sm leading-none">${t.icon}</span>
            <span class="text-[9px] mt-0.5 whitespace-nowrap">${t.label}</span>
          </button>
        `;
      }).join('')}
    </nav>
  `;
}

function renderCalendarView() {
  const doneList = gameState.completedRounds || [];
  return `
    <div class="p-4 space-y-3 pb-6">
      <div class="bg-f1card border border-f1border rounded-2xl p-4">
        <span class="text-[10px] font-bold uppercase tracking-wider text-f1red">Stagione ${gameState.season} (Ciclo fino al ${gameState.maxSeasons})</span>
        <h2 class="text-lg font-extrabold text-white mt-0.5">Calendario Ufficiale · ${CALENDAR_2026.length} GP</h2>
        <p class="text-xs text-slate-400 mt-1">Sprint: Ven FP1 + Qualifica Sprint; Sab Gara Sprint + Qualifiche GP. Baku e Las Vegas corrono il Sabato (Gio-Sab).</p>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
        ${CALENDAR_2026.map(tr => {
          const isCurrent = !gameState.offSeasonMarket?.active && tr.round === gameState.round;
          const isDone = doneList.some(x => x.round === tr.round && x.season === gameState.season) || (!gameState.offSeasonMarket?.active && tr.round < gameState.round) || !!gameState.offSeasonMarket?.active;
          const statusText = isCurrent ? 'IN CORSO' : (isDone ? 'DISPUTATO' : 'IN PROGRAMMA');
          const statusColor = isCurrent ? 'text-f1red' : (isDone ? 'text-emerald-400' : 'text-slate-400');
          return `
            <div class="bg-f1card border ${isCurrent ? 'border-f1red' : 'border-f1border'} rounded-2xl p-3 space-y-1">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0">
                  <span class="text-xs font-mono-num font-black text-slate-400">R${String(tr.round).padStart(2, '0')}</span>
                  <span class="text-base">${tr.flag}</span>
                  <div class="truncate">
                    <div class="text-xs font-extrabold text-white truncate">${tr.name} <span class="text-[10px] text-slate-400 font-normal">(${tr.dateLabel})</span></div>
                    <div class="text-[10px] text-slate-400 truncate">${tr.circuit} · ${tr.laps} Giri · Pioggia ${Math.round(tr.rainChance * 100)}%</div>
                  </div>
                </div>
                <div class="flex flex-col items-end gap-0.5 shrink-0">
                  <span class="text-[9px] font-extrabold ${statusColor}">${statusText}</span>
                  ${tr.hasSprint ? '<span class="text-[9px] font-extrabold text-amber-300">⚡ SPRINT</span>' : ''}
                  ${tr.isSaturdayRace ? '<span class="text-[9px] font-extrabold text-sky-300">🗓️ SABATO</span>' : ''}
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function renderHubView() {
  const team = getUserTeam();
  const userDrivers = getUserDrivers();
  const track = CALENDAR_2026[gameState.round - 1] || CALENDAR_2026[0];
  const stints = getEstimatedStints(track, gameState.rules);
  const mateRiv = userDrivers.length === 2 ? getRivalryValue(userDrivers[0].id, userDrivers[1].id) : 0;
  const mediaFilter = gameState.hubMediaFilter || 'all';
  const pressure = gameState.paddockPressure ?? 62;
  const winStatus = typeof getTransferWindowStatus === 'function' ? getTransferWindowStatus() : { open: true, label: 'Mercato Aperto' };
  const isOffSeason = !!gameState.offSeasonMarket?.active;
  const wkDates = getRoundWeekendDates(gameState.round, gameState.season);

  const filteredMedia = (gameState.mediaFeed || []).filter(m => {
    if (mediaFilter === 'fans') return m.source.includes('Stampa') || m.source === 'Team Principal' || m.source.includes('Sponsor');
    if (mediaFilter === 'rivalry') return m.source === 'Rivalita' || m.source === 'Pilota' || m.source === 'Paddock' || m.source === 'Attivita Extra';
    return true;
  });

  return `
    <div class="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start pb-6">
      <div class="lg:col-span-6 space-y-3.5">
        ${isOffSeason ? `
          <div class="bg-f1card border border-sky-500/50 rounded-2xl p-4 space-y-3 fm-anim-slide-up">
            <div class="flex items-center justify-between gap-2">
              <div>
                <span class="text-[10px] font-bold uppercase tracking-wider text-sky-300">Off-Season · Finestra Trasferimenti</span>
                <h2 class="text-lg font-extrabold text-white">❄️ Mercato Invernale ${gameState.season} → ${gameState.season + 1}</h2>
                <div class="text-xs text-slate-300 mt-0.5">${winStatus.detail}</div>
              </div>
              <div class="text-right font-mono-num bg-f1bg px-3 py-2 rounded-xl border border-f1border shrink-0">
                <div class="text-[10px] text-slate-400">Giorni rimasti</div>
                <div class="text-base font-black text-sky-300">${winStatus.daysLeft} gg</div>
              </div>
            </div>

            <div class="flex items-center justify-between text-xs bg-f1bg px-3 py-2 rounded-xl border border-f1border">
              <span class="text-slate-400">Data attuale:</span>
              <span class="font-mono-num font-extrabold text-white">${formatCareerDateIT(gameState.currentDate || '2026-12-07')}</span>
            </div>

            <div class="grid grid-cols-2 gap-2">
              <button onclick="advanceSingleDay(false)" class="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-f1border font-extrabold text-xs text-white">
                ⏭ Avanza Giorno
              </button>
              <button onclick="setActiveTab('market')" class="py-2.5 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 font-extrabold text-xs text-white">
                🤝 Vai al Mercato
              </button>
            </div>
            <button onclick="startNewSeasonAfterOffSeason(false)" class="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-extrabold text-xs text-white shadow-lg">
              🚀 Chiudi Mercato & Avvia Stagione ${gameState.season + 1} →
            </button>
          </div>
        ` : `
          <div class="bg-f1card border border-f1border rounded-2xl p-4 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <div>
                <span class="text-[10px] font-bold uppercase tracking-wider text-f1red">GP ${gameState.round}/${CALENDAR_2026.length} · ${track.dateLabel} ${track.hasSprint ? '· ⚡ SPRINT' : ''}${track.isSaturdayRace ? ' · 🗓️ SABATO' : ''}</span>
                <h2 class="text-lg font-extrabold text-white">${track.flag} GP ${track.name}</h2>
                <div class="text-xs text-slate-400">${track.circuit} · ${track.lengthKm ? `${track.lengthKm.toFixed(3)} km · ` : ''}${track.laps} Giri · ${track.corners || 15} Curve · Pioggia ${Math.round(track.rainChance * 100)}%</div>
              </div>
              <div class="text-right font-mono-num text-[11px] bg-f1bg px-2.5 py-1.5 rounded-xl border border-f1border shrink-0">
                <div class="text-slate-400">Pressione <strong class="${pressure >= 75 ? 'text-red-400' : 'text-amber-300'}">${pressure}%</strong></div>
                <div class="text-slate-400">Usura <strong class="text-amber-300">x${Number(track.tyreWearFactor || 1).toFixed(2)}</strong></div>
              </div>
            </div>

            <div class="flex items-center justify-between text-[11px] font-mono-num bg-f1bg p-2.5 rounded-xl border border-f1border/70">
              <span class="text-slate-400">Stint Stimati:</span>
              <span class="text-red-400 font-bold">S: ${stints.S}g</span>
              <span class="text-amber-300 font-bold">M: ${stints.M}g</span>
              <span class="text-slate-200 font-bold">H: ${stints.H}g</span>
            </div>

            <div class="flex items-center justify-between text-xs bg-f1bg px-3 py-2 rounded-xl border border-f1border">
              <span class="text-slate-400">Data · Mercato:</span>
              <span class="font-mono-num font-extrabold text-white">${formatCareerDateIT(gameState.currentDate || '2026-02-23')} · <span class="${winStatus.open ? 'text-emerald-400' : 'text-amber-300'}">${winStatus.open ? 'Finestra Aperta' : 'Solo Pre-Accordi'}</span></span>
            </div>

            <div class="grid grid-cols-2 gap-2">
              <button onclick="advanceSingleDay(false)" class="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-f1border font-extrabold text-xs text-white">
                ⏭ Avanza Giorno
              </button>
              <button onclick="advanceToNextWeekend()" class="py-2.5 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 font-extrabold text-xs text-white">
                🏁 Al Prossimo Weekend
              </button>
            </div>

            ${isCurrentDateInRaceWeekend() ? `
              <button onclick="setActiveTab('weekend')" class="w-full py-3 rounded-xl bg-f1red hover:bg-red-600 font-extrabold text-sm text-white shadow-lg shadow-f1red/25">
                ENTRA IN PISTA (${getWeekendDayBadge(gameState.weekend)}) →
              </button>
            ` : `
              <div class="w-full py-2.5 px-3 rounded-xl bg-slate-900/80 border border-f1border text-center text-[11px] font-bold text-slate-400">
                Prossimo weekend in pista: <span class="text-amber-300 font-mono-num">${formatCareerDateIT(wkDates.fri)}</span>${wkDates.isSaturdayRace ? ' <span class="text-sky-300">(Gara di Sabato)</span>' : ''}
              </div>
            `}
          </div>
        `}

        ${(() => {
          const conf = Math.round(Number(gameState.boardConfidence ?? 68));
          const confMeta = typeof getBoardConfidenceMeta === 'function'
            ? getBoardConfidenceMeta(conf)
            : { label: 'Stabile', color: 'text-sky-300', barColor: 'bg-sky-400', badge: 'bg-sky-500/20 border-sky-400/50 text-sky-200' };
          const objPos = Math.max(1, Math.min(11, Number(team.objective || 6)));
          const curPos = typeof getTeamCurrentConstructorsPos === 'function' ? getTeamCurrentConstructorsPos(team.id) : objPos;
          const posGood = curPos <= objPos;
          const offers = Array.isArray(gameState.offSeasonJobOffers) ? gameState.offSeasonJobOffers : [];
          return `
            <div class="bg-f1card border ${conf <= 25 || gameState.boardSacked ? 'border-red-500/70' : 'border-f1border'} rounded-2xl p-4 space-y-2.5">
              <div class="flex items-center justify-between gap-2">
                <div>
                  <div class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Consiglio di Amministrazione & Sponsor</div>
                  <div class="text-xs font-extrabold text-white">Fiducia CdA · Obiettivo Costruttori <span class="text-amber-300 font-mono-num">P${objPos}</span></div>
                </div>
                <span class="px-2 py-0.5 rounded-lg border text-[10px] font-mono-num font-black ${confMeta.badgeBg || 'bg-sky-500/20 border-sky-400/50 text-sky-200'}">${conf}% · ${confMeta.label}</span>
              </div>
              <div class="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <div class="h-full transition-all ${confMeta.barColor}" style="width:${conf}%"></div>
              </div>
              <div class="flex items-center justify-between text-[11px]">
                <span class="text-slate-400 truncate pr-2">${gameState.boardLastNote || 'Stagione regolare: mantieni i risultati in linea con il budget.'}</span>
                <span class="font-mono-num font-extrabold shrink-0 ${posGood ? 'text-emerald-400' : 'text-amber-300'}">Attuale: P${curPos}</span>
              </div>

              ${isOffSeason && offers.length > 0 ? `
                <div class="pt-2.5 mt-1 border-t border-f1border/70 space-y-2">
                  <div class="text-[11px] font-black uppercase tracking-wider ${gameState.boardSacked ? 'text-red-400' : 'text-emerald-300'}">
                    ${gameState.boardSacked ? '⚠️ Esonero dal CdA — Scegli una nuova scuderia per il ' + (gameState.season + 1) : '💼 Offerte di Cambio Scuderia (' + (gameState.season + 1) + ')'}
                  </div>
                  <div class="space-y-1.5">
                    ${offers.map(o => `
                      <div class="bg-f1bg border ${gameState.boardSacked ? 'border-amber-500/50' : 'border-emerald-500/35'} rounded-xl p-2.5 flex items-center justify-between gap-2">
                        <div class="min-w-0">
                          <div class="text-xs font-extrabold text-white flex items-center gap-1.5">
                            <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${o.color}"></span>
                            <span class="truncate">${o.teamName}</span>
                            <span class="text-[10px] font-mono-num text-sky-300 shrink-0">Auto ${o.carAvg} · Obj P${o.objective}</span>
                          </div>
                          <div class="text-[10px] text-slate-400 truncate">${o.reason} (Cassa €${o.budget}M)</div>
                        </div>
                        <button type="button" onclick="acceptOffSeasonTeamOffer('${o.teamId}')" class="px-2.5 py-1.5 rounded-lg ${gameState.boardSacked ? 'bg-amber-500 hover:bg-amber-400 text-slate-950' : 'bg-emerald-600 hover:bg-emerald-500 text-white'} text-[10px] font-extrabold shrink-0">
                          Firma (${o.short})
                        </button>
                      </div>
                    `).join('')}
                  </div>
                </div>
              ` : ''}
            </div>
          `;
        })()}

        ${(() => {
          const activityDoneToday = typeof hasUsedDailyActivity === 'function' && hasUsedDailyActivity();
          const btnDisabled = activityDoneToday ? 'disabled' : '';
          const btnCls = activityDoneToday
            ? 'p-2.5 rounded-xl bg-f1bg border border-f1border text-left opacity-45 cursor-not-allowed'
            : 'p-2.5 rounded-xl bg-f1bg hover:bg-slate-800 border border-f1border text-left transition';
          const selectedDrv = userDrivers.find(d => d.id === gameState.trainingTargetDriverId) || userDrivers[0];
          const drvXp = selectedDrv?.trainingXp || { pace: 0, cons: 0, tyreMgmt: 0 };
          const xpStep = typeof getDriverTrainingXpGain === 'function' ? getDriverTrainingXpGain(selectedDrv) : 28;
          const atr = typeof getWindTunnelAtrState === 'function' ? getWindTunnelAtrState() : { period: 1, used: 0, limit: 3 };
          const simDone = gameState.simPrepRound === gameState.round;
          const mediaDone = gameState.lastMediaDayRound === gameState.round;
          const filmingUsed = gameState.filmingDaysUsed || 0;
          const sponsorGain = Number((getActiveSponsor().perRace * 0.85).toFixed(1));
          const statsRows = [
            { key: 'pace', icon: '⚡', label: 'Velocità (Passo)', shortLabel: 'Passo', val: selectedDrv?.pace ?? selectedDrv?.ovr ?? 80, xp: drvXp.pace || 0, color: 'bg-sky-400', textCls: 'text-sky-300' },
            { key: 'tyreMgmt', icon: '🛞', label: 'Gestione Gomme', shortLabel: 'Gest. Gomme', val: selectedDrv?.tyreMgmt ?? selectedDrv?.ovr ?? 80, xp: drvXp.tyreMgmt || 0, color: 'bg-amber-400', textCls: 'text-amber-300' },
            { key: 'cons', icon: '🎯', label: 'Costanza Gara', shortLabel: 'Costanza', val: selectedDrv?.cons ?? selectedDrv?.ovr ?? 80, xp: drvXp.cons || 0, color: 'bg-emerald-400', textCls: 'text-emerald-300' }
          ];
          return `
            <div class="bg-f1card border border-f1border rounded-2xl p-4 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <h3 class="text-xs font-bold uppercase tracking-wider text-sky-300">Allenamento Individuale Piloti</h3>
                <span class="text-[10px] font-mono-num font-bold ${activityDoneToday ? 'text-slate-400' : 'text-emerald-400'}">
                  ${activityDoneToday ? 'Usato oggi (0/1)' : 'Slot oggi (1/1)'}
                </span>
              </div>

              ${selectedDrv ? `
                <div class="grid grid-cols-2 gap-1.5 bg-f1bg p-1 rounded-xl border border-f1border">
                  ${userDrivers.map((ud, uIdx) => {
                    const isSel = ud.id === selectedDrv.id;
                    return `
                      <button type="button" onclick="setTrainingTargetDriver('${ud.id}')" class="py-1.5 px-2 rounded-lg text-[11px] font-extrabold transition truncate ${isSel ? 'bg-f1red text-white' : 'text-slate-400 hover:text-white'}">
                        Auto #${uIdx + 1} · ${ud.code} · Fat. ${ud.fatigue ?? 15}%
                      </button>
                    `;
                  }).join('')}
                </div>

                <div class="bg-f1bg p-3 rounded-xl border border-f1border/70 space-y-2">
                  <div class="flex items-center justify-between text-[11px] font-mono-num">
                    <span class="font-extrabold text-white">${selectedDrv.name} · OVR ${selectedDrv.ovr}/${selectedDrv.potential ?? selectedDrv.ovr}</span>
                    <span class="text-slate-400">+${xpStep}% XP/sessione</span>
                  </div>
                  ${statsRows.map(sr => {
                    const cap = typeof getDriverTrainingStatCap === 'function' ? getDriverTrainingStatCap(selectedDrv, sr.key) : (selectedDrv.potential || 99);
                    const isMax = sr.val >= cap;
                    return `
                      <div class="space-y-1">
                        <div class="flex justify-between text-[10px] font-mono-num">
                          <span class="text-slate-300">${sr.icon} ${sr.label}</span>
                          <span class="${sr.textCls} font-bold">${sr.val}/${cap} ${isMax ? '· MAX POT.' : `· XP ${sr.xp}%`}</span>
                        </div>
                        <div class="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div class="h-full transition-all ${sr.color}" style="width:${isMax ? 100 : sr.xp}%"></div>
                        </div>
                      </div>
                    `;
                  }).join('')}
                  ${(selectedDrv.staminaShield || 0) > 0 ? `
                    <div class="text-[10px] font-bold text-emerald-300 pt-0.5">🛡️ Scudo atletico attivo: -40% fatica nel prossimo GP</div>
                  ` : ''}
                </div>

                <div class="grid grid-cols-2 gap-2">
                  ${statsRows.map(sr => {
                    const cap = typeof getDriverTrainingStatCap === 'function' ? getDriverTrainingStatCap(selectedDrv, sr.key) : (selectedDrv.potential || 99);
                    const atCap = sr.val >= cap;
                    const dis = activityDoneToday || atCap ? 'disabled' : '';
                    const cls = (activityDoneToday || atCap)
                      ? 'p-2.5 rounded-xl bg-f1bg border border-f1border text-left opacity-45 cursor-not-allowed'
                      : 'p-2.5 rounded-xl bg-f1bg hover:bg-slate-800 border border-f1border text-left transition';
                    return `
                      <button ${dis} onclick="runDriverTraining('${selectedDrv.id}', '${sr.key}')" class="${cls}">
                        <div class="text-xs font-extrabold text-white">${sr.icon} ${sr.shortLabel}</div>
                        <div class="text-[10px] font-mono-num ${atCap ? 'text-slate-400' : 'text-amber-300'}">${atCap ? 'Potenziale Max' : '-€1.0M (Cap) · +XP'}</div>
                      </button>
                    `;
                  }).join('')}
                  <button ${btnDisabled} onclick="runDriverTraining('${selectedDrv.id}', 'fitness')" class="${btnCls}">
                    <div class="text-xs font-extrabold text-white">🏋️ Prep. Atletica</div>
                    <div class="text-[10px] text-emerald-400 font-mono-num">-€0.4M · -24% Fat. + Scudo</div>
                  </button>
                </div>
              ` : ''}
            </div>

            <div class="bg-f1card border border-f1border rounded-2xl p-4 space-y-2.5">
              <div class="flex items-center justify-between gap-2">
                <h3 class="text-xs font-bold uppercase tracking-wider text-amber-300">Attivita Extra Scuderia</h3>
                <span class="text-[10px] font-mono-num text-slate-400">1 slot/giorno condiviso</span>
              </div>
              <div class="grid grid-cols-2 gap-2">
                <button ${activityDoneToday || simDone ? 'disabled' : ''} onclick="runExtraActivity('simulator')" class="${(activityDoneToday || simDone) ? 'p-2.5 rounded-xl bg-f1bg border border-f1border text-left opacity-45 cursor-not-allowed' : 'p-2.5 rounded-xl bg-f1bg hover:bg-slate-800 border border-f1border text-left transition'}">
                  <div class="text-xs font-extrabold text-white">🎮 Sim. ${track.name}</div>
                  <div class="text-[10px] font-mono-num ${simDone ? 'text-emerald-400' : 'text-amber-300'}">${simDone ? 'Pronto per FP1 ✓' : `-€2.0M (Cap) · FP1 ${typeof getUserSimulatorConfidenceBase === 'function' ? getUserSimulatorConfidenceBase() : 54}%`}</div>
                </button>
                <button ${activityDoneToday || atr.used >= atr.limit || (atr.hoursLeft ?? 0) < (typeof ATR_EXTRA_SESSION_HOURS !== 'undefined' ? ATR_EXTRA_SESSION_HOURS : 24) ? 'disabled' : ''} onclick="runExtraActivity('wind_tunnel')" class="${(activityDoneToday || atr.used >= atr.limit || (atr.hoursLeft ?? 0) < (typeof ATR_EXTRA_SESSION_HOURS !== 'undefined' ? ATR_EXTRA_SESSION_HOURS : 24)) ? 'p-2.5 rounded-xl bg-f1bg border border-f1border text-left opacity-45 cursor-not-allowed' : 'p-2.5 rounded-xl bg-f1bg hover:bg-slate-800 border border-f1border text-left transition'}">
                  <div class="text-xs font-extrabold text-white">💨 Galleria Vento</div>
                  <div class="text-[10px] font-mono-num ${(atr.used >= atr.limit || (atr.hoursLeft ?? 0) < 24) ? 'text-red-400' : 'text-amber-300'}">${atr.hoursLeft ?? 0}h ATR (${atr.used}/${atr.limit}) · -24h · -€3.5M</div>
                </button>
                <button ${activityDoneToday || mediaDone ? 'disabled' : ''} onclick="runExtraActivity('media_sponsor')" class="${(activityDoneToday || mediaDone) ? 'p-2.5 rounded-xl bg-f1bg border border-f1border text-left opacity-45 cursor-not-allowed' : 'p-2.5 rounded-xl bg-f1bg hover:bg-slate-800 border border-f1border text-left transition'}">
                  <div class="text-xs font-extrabold text-white">🎤 Media Day</div>
                  <div class="text-[10px] font-mono-num ${mediaDone ? 'text-slate-400' : 'text-emerald-400'}">${mediaDone ? `Fatto per GP${gameState.round}` : `+€${sponsorGain}M · 1x GP`}</div>
                </button>
                <button ${activityDoneToday || filmingUsed >= 3 ? 'disabled' : ''} onclick="runExtraActivity('filming_day')" class="${(activityDoneToday || filmingUsed >= 3) ? 'p-2.5 rounded-xl bg-f1bg border border-f1border text-left opacity-45 cursor-not-allowed' : 'p-2.5 rounded-xl bg-f1bg hover:bg-slate-800 border border-f1border text-left transition'}">
                  <div class="text-xs font-extrabold text-white">🏎️ Test / Filming</div>
                  <div class="text-[10px] font-mono-num ${filmingUsed >= 3 ? 'text-red-400' : 'text-sky-300'}">${filmingUsed}/3 Stag. · -€3.0M · ++XP</div>
                </button>
                <button ${btnDisabled} onclick="runExtraActivity('team_building')" class="${btnCls}">
                  <div class="text-xs font-extrabold text-white">🤝 Team Building</div>
                  <div class="text-[10px] text-sky-300 font-mono-num">-€2.0M · +7 Morale · -10 Riv.</div>
                </button>
                <button ${btnDisabled} onclick="runPitCrewTraining('drill')" class="${btnCls}">
                  <div class="text-xs font-extrabold text-white">🔧 Allena Pit Crew</div>
                  <div class="text-[10px] text-amber-300 font-mono-num">-€0.8M · Stima ${typeof getEstimatedPitStopSeconds === 'function' ? getEstimatedPitStopSeconds(team.pitCrew).toFixed(2) : '2.70'}s</div>
                </button>
              </div>
            </div>
          `;
        })()}
      </div>

      <div class="lg:col-span-6 space-y-3.5">
        <div class="bg-f1card border border-f1border rounded-2xl p-4 space-y-3">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <h3 class="text-xs font-bold uppercase tracking-wider text-slate-300">Piloti, Fatica & Gerarchia</h3>
            <div class="flex items-center gap-2 text-[10px] font-mono-num">
              ${(() => {
                if (userDrivers.length !== 2) return '';
                const dA = userDrivers[0];
                const dB = userDrivers[1];
                const h2h = gameState.careerRecords?.teammateH2H?.season?.[team.id];
                let qA = 0; let qB = 0; let rA = 0; let rB = 0;
                if (h2h) {
                  qA = h2h.d1Id === dA.id ? (h2h.quali1 || 0) : (h2h.quali2 || 0);
                  qB = h2h.d1Id === dB.id ? (h2h.quali1 || 0) : (h2h.quali2 || 0);
                  rA = h2h.d1Id === dA.id ? (h2h.race1 || 0) : (h2h.race2 || 0);
                  rB = h2h.d1Id === dB.id ? (h2h.race1 || 0) : (h2h.race2 || 0);
                }
                const h2hHtml = h2h
                  ? `<span class="px-2 py-0.5 rounded bg-f1bg border border-f1border text-sky-300">1v1 ${dA.code}-${dB.code}: Q ${qA}–${qB} · G ${rA}–${rB}</span>`
                  : '';
                return `${h2hHtml}<span class="text-amber-300">Rivalita Box: ${mateRiv}/100</span>`;
              })()}
            </div>
          </div>

          ${userDrivers.length === 2 ? `
            <div class="grid grid-cols-2 gap-1.5 bg-f1bg p-1 rounded-xl border border-f1border">
              <button onclick="setTeamHierarchyMode('1st_2nd')" class="py-1.5 rounded-lg text-[11px] font-extrabold transition ${team.hierarchy === '1st_2nd' ? 'bg-f1red text-white' : 'text-slate-400'}">1a / 2a Guida</button>
              <button onclick="setTeamHierarchyMode('equal')" class="py-1.5 rounded-lg text-[11px] font-extrabold transition ${team.hierarchy !== '1st_2nd' ? 'bg-sky-600 text-white' : 'text-slate-400'}">Pari Livello</button>
            </div>
            ${team.hierarchy === '1st_2nd' ? `
              <div class="grid grid-cols-2 gap-1.5">
                ${userDrivers.map(ud => `
                  <button onclick="setLeadDriverSelection('${ud.id}')" class="py-1.5 px-2 rounded-xl text-[11px] font-bold border ${ud.role === 'lead' ? 'bg-amber-500/20 border-amber-400 text-amber-200' : 'bg-f1bg border-f1border text-slate-400'}">
                    1a Guida: ${ud.code}
                  </button>
                `).join('')}
              </div>
            ` : ''}
          ` : ''}

          <div class="space-y-3">
            ${userDrivers.map((d, dIdx) => {
              const moraleVal = typeof getDriverMorale === 'function' ? getDriverMorale(d) : (d.morale ?? d.mood ?? 65);
              const mood = getMoodMeta(moraleVal);
              const trait = DRIVER_TRAITS[d.trait] || DRIVER_TRAITS.tactician;
              const fat = d.fatigue ?? 15;
              const carNum = typeof getDriverAssignedCarNumber === 'function' ? getDriverAssignedCarNumber(d.id) : (dIdx + 1);
              const activeFocus = typeof getActiveWeeklyFocus === 'function' ? getActiveWeeklyFocus(d) : null;
              const focusDaysLeft = typeof getWeeklyFocusDaysLeft === 'function' ? getWeeklyFocusDaysLeft(d) : 0;
              const focusOpt = activeFocus && typeof WEEKLY_FOCUS_OPTIONS !== 'undefined' ? WEEKLY_FOCUS_OPTIONS[activeFocus] : null;
              const formArr = Array.isArray(d.formStreak) ? d.formStreak : [];
              const perfSign = (mood.perfBonus || 0) > 0 ? `+${mood.perfBonus} pt` : ((mood.perfBonus || 0) < 0 ? `${mood.perfBonus} pt` : '0 pt');
              const errNote = (mood.errorRiskAdd || 0) > 0 ? ` · +${Math.round(mood.errorRiskAdd * 100)}% rischio err.` : '';
              return `
                <div class="bg-f1bg p-3 rounded-xl border border-f1border/70 space-y-2">
                  <button type="button" onclick="openDriverModal('${d.id}')" class="w-full text-left hover:opacity-90 transition space-y-1">
                    <div class="flex items-center justify-between gap-2">
                      <div>
                        <span class="px-1.5 py-0.5 rounded bg-slate-800 border border-f1border text-[9px] font-mono-num font-black text-sky-300 mr-1.5">AUTO #${carNum}</span>
                        <span class="font-mono-num font-extrabold text-xs mr-1" style="color:${team.color}">#${d.number}</span>
                        <span class="text-sm font-extrabold text-white">${d.name}</span>
                        <span class="text-[10px] text-slate-400 ml-1">(${d.age}a · ${d.contract}a)</span>
                      </div>
                      <div class="text-right font-mono-num shrink-0">
                        <span class="text-xs font-black text-white">OVR ${d.ovr}</span>
                        <span class="text-[10px] text-sky-300 ml-1">POT ${d.potential ?? d.ovr}</span>
                      </div>
                    </div>
                    <div class="flex flex-wrap items-center justify-between gap-1 text-[10px]">
                      <span class="text-slate-300">${trait.icon} ${trait.label}</span>
                      <span class="font-mono-num ${fat >= 60 ? 'text-red-400' : 'text-sky-300'}">Fatica ${fat}% · Scheda ›</span>
                    </div>
                  </button>

                  <div class="space-y-1 pt-1 border-t border-f1border/50">
                    <div class="flex items-center justify-between text-[10px] font-mono-num">
                      <span class="font-bold ${mood.color}">${mood.emoji} Morale: ${mood.label} (${moraleVal}%)</span>
                      <span class="text-slate-400">${perfSign}${errNote}${d.psychShield ? ' · 🛡️ Shield' : ''}</span>
                    </div>
                    <div class="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div class="h-full transition-all ${mood.barColor || 'bg-sky-400'}" style="width:${moraleVal}%"></div>
                    </div>
                    ${formArr.length > 0 ? `
                      <div class="flex items-center justify-between text-[9px] pt-0.5">
                        <span class="text-slate-500 uppercase font-bold">Forma (ultimi ${formArr.length}):</span>
                        <div class="flex items-center gap-1">
                          ${formArr.map(f => {
                            const fCls = f.grade === 'up' ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-300' : (f.grade === 'down' ? 'bg-red-500/25 border-red-400/50 text-red-300' : 'bg-slate-800 border-slate-600/50 text-slate-300');
                            return `<span title="${f.session} R${f.round}: P${f.pos} (atteso P${f.expPos})" class="px-1.5 py-0.5 rounded border font-mono-num font-bold ${fCls}">${f.session} P${f.pos}</span>`;
                          }).join('')}
                        </div>
                      </div>
                    ` : ''}
                  </div>

                  <div class="pt-1 border-t border-f1border/50 space-y-1.5">
                    <div class="flex items-center justify-between text-[10px]">
                      <span class="font-bold uppercase tracking-wider text-slate-400">Focus Settimanale</span>
                      ${focusOpt
                        ? `<span class="font-mono-num text-emerald-300 font-bold">${focusOpt.icon} ${focusOpt.shortLabel} (${focusDaysLeft}gg)</span>`
                        : `<span class="text-amber-300 font-semibold">Seleziona focus</span>`}
                    </div>
                    <div class="grid grid-cols-3 gap-1">
                      ${typeof WEEKLY_FOCUS_OPTIONS !== 'undefined' ? Object.values(WEEKLY_FOCUS_OPTIONS).map(opt => {
                        const isThis = activeFocus === opt.id;
                        const isLocked = !!activeFocus;
                        return `
                          <button type="button" ${isLocked ? 'disabled' : ''} onclick="setDriverWeeklyFocus('${d.id}', '${opt.id}')" title="${opt.desc}" class="py-1.5 px-1.5 rounded-lg border text-[10px] font-bold transition text-center ${isThis ? 'bg-emerald-950/60 border-emerald-400 text-emerald-200' : (isLocked ? 'bg-slate-900/50 border-f1border/40 text-slate-500 opacity-50 cursor-not-allowed' : 'bg-slate-900 hover:bg-slate-800 border-f1border text-slate-200')}">
                            <div>${opt.icon} ${opt.id === 'physical' ? 'Fisico' : (opt.id === 'simulator' ? 'Simulatore' : 'Psicologo')}</div>
                            <div class="text-[8px] font-mono-num ${opt.cost > 0 ? 'text-amber-300' : 'text-slate-400'}">${opt.cost > 0 ? `-€${opt.cost.toFixed(1)}M` : (opt.id === 'simulator' ? '+10% Fat.' : 'Incluso')}</div>
                          </button>
                        `;
                      }).join('') : ''}
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="bg-f1card border border-f1border rounded-2xl p-4 space-y-2.5">
          <div class="flex items-center justify-between">
            <h3 class="text-xs font-bold uppercase tracking-wider text-slate-300">Paddock & Stampa</h3>
            <div class="flex gap-1">
              ${[
                { id: 'all', lbl: 'Tutti' },
                { id: 'fans', lbl: 'Stampa/Sponsor' },
                { id: 'rivalry', lbl: 'Rivalita/Extra' }
              ].map(f => `
                <button onclick="setHubMediaFilter('${f.id}')" class="px-2 py-0.5 rounded text-[10px] font-bold ${mediaFilter === f.id ? 'bg-f1red text-white' : 'bg-f1bg text-slate-400'}">${f.lbl}</button>
              `).join('')}
            </div>
          </div>
          <div class="space-y-1.5 max-h-56 overflow-y-auto no-scrollbar">
            ${filteredMedia.slice(0, 12).map(m => `
              <div class="text-xs text-slate-200 bg-f1bg p-2.5 rounded-xl border border-f1border/50 leading-snug">
                <span class="text-[10px] font-extrabold uppercase text-amber-300 mr-1.5">${m.source} · Y${m.season || 2026}:</span>
                <span>${m.text}</span>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderRndView() {
  const team = getUserTeam();
  const rndSec = gameState.rndSection || 'garage';
  const carTab = gameState.garageCarTab || 1;
  const parts = (gameState.garageParts?.[team.id] || []).filter(p => p.assignedCar === carTab);
  const pendingList = gameState.pendingUpgrades || [];
  const confirmBox = gameState.pendingUpgradeConfirm;
  const carDriversMap = typeof getTeamCarDriversMap === 'function' ? getTeamCarDriversMap(team.id) : { 1: null, 2: null };
  const d1 = carDriversMap[1];
  const d2 = carDriversMap[2];
  const assignedDrv = carDriversMap[carTab] || null;
  const carSpecs1 = typeof getCarSpecificTeamStats === 'function' ? getCarSpecificTeamStats(team.id, 1) : team;
  const carSpecs2 = typeof getCarSpecificTeamStats === 'function' ? getCarSpecificTeamStats(team.id, 2) : team;
  const activeCarSpecs = carTab === 1 ? carSpecs1 : carSpecs2;
  const crew = team.pitCrew || { skill: 80, consistency: 80, fatigue: 10, trainingXp: 0, bestStopSec: null, errorCount: 0 };
  const estStopSec = typeof getEstimatedPitStopSeconds === 'function' ? getEstimatedPitStopSeconds(crew).toFixed(2) : '2.70';
  const errPct = typeof getPitCrewErrorProb === 'function' ? (getPitCrewErrorProb(crew) * 100).toFixed(1) : '5.0';
  const activityDoneToday = typeof hasUsedDailyActivity === 'function' && hasUsedDailyActivity();

  const capLimit = getBudgetCapLimit();
  const capSpent = getCapSpent();
  const remCap = getRemainingBudgetCap();
  const capPct = Math.min(100, Math.max(0, (capSpent / capLimit) * 100));
  const driverWages = getDriversWageBill(team.id);
  const sponsor = getActiveSponsor();

  const slotNames = { pu: 'Power Unit', chassis: 'Telaio', steer: 'Sterzo / Aero' };

  return `
    <div class="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start pb-6">
      <div class="lg:col-span-5 space-y-3.5">
        <div class="bg-f1card border border-f1border rounded-2xl p-4 space-y-2.5">
          <div class="flex items-center justify-between">
            <div class="text-xs font-extrabold uppercase tracking-wider text-amber-300">Finanze Scuderia & Budget Cap FIA</div>
            <span class="text-[10px] font-mono-num text-slate-400">${sponsor.name}</span>
          </div>
          <div class="grid grid-cols-3 gap-2 font-mono-num">
            <div class="bg-f1bg p-2 rounded-xl border border-f1border/70">
              <div class="text-[9px] text-slate-400 uppercase">Cassa Liquida</div>
              <div class="text-xs font-extrabold text-emerald-400">€${team.budget.toFixed(1)}M</div>
            </div>
            <div class="bg-f1bg p-2 rounded-xl border border-f1border/70">
              <div class="text-[9px] text-slate-400 uppercase">Speso Cap</div>
              <div class="text-xs font-extrabold text-white">€${capSpent.toFixed(1)}M</div>
            </div>
            <div class="bg-f1bg p-2 rounded-xl border border-f1border/70">
              <div class="text-[9px] text-slate-400 uppercase">Margine Cap</div>
              <div class="text-xs font-extrabold ${remCap < 15 ? 'text-amber-300' : 'text-sky-300'}">€${remCap.toFixed(1)}M</div>
            </div>
          </div>
          <div class="space-y-1">
            <div class="flex justify-between text-[10px] font-mono-num text-slate-400">
              <span>Utilizzo Budget Cap FIA (€${capLimit.toFixed(0)}M)</span>
              <span>${capPct.toFixed(1)}%</span>
            </div>
            <div class="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
              <div class="h-full transition-all ${capPct >= 90 ? 'bg-red-500' : (capPct >= 75 ? 'bg-amber-400' : 'bg-sky-400')}" style="width:${capPct}%"></div>
            </div>
          </div>
          <div class="flex items-center justify-between text-[10px] text-slate-400 font-mono-num pt-0.5 gap-2">
            <span>Ingaggi: €${driverWages.toFixed(1)}M · Fissi: €${(typeof getMonthlyFixedOperatingCost === 'function' ? getMonthlyFixedOperatingCost(team) : 6.5).toFixed(1)}M/mese</span>
            <span class="shrink-0">Fuori Cap</span>
          </div>
        </div>

        <div class="bg-f1card border border-f1border rounded-2xl p-4 space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <div class="text-xs font-extrabold uppercase tracking-wider text-sky-300">Squadra Pit Crew & Box</div>
            <span class="text-[10px] font-mono-num font-bold ${activityDoneToday ? 'text-slate-400' : 'text-emerald-400'}">
              ${activityDoneToday ? 'Slot oggi usato' : 'Slot oggi (1/1)'}
            </span>
          </div>
          <div class="grid grid-cols-3 gap-2 font-mono-num text-center">
            <div class="bg-f1bg p-2 rounded-xl border border-f1border/70">
              <div class="text-[9px] text-slate-400 uppercase">Stima Pit</div>
              <div class="text-xs font-black text-emerald-400">${estStopSec}s</div>
            </div>
            <div class="bg-f1bg p-2 rounded-xl border border-f1border/70">
              <div class="text-[9px] text-slate-400 uppercase">Record Stag.</div>
              <div class="text-xs font-black text-purple-300">${crew.bestStopSec ? `${crew.bestStopSec.toFixed(2)}s` : '--'}</div>
            </div>
            <div class="bg-f1bg p-2 rounded-xl border border-f1border/70">
              <div class="text-[9px] text-slate-400 uppercase">Rischio Errore</div>
              <div class="text-xs font-black ${Number(errPct) >= 7 ? 'text-red-400' : 'text-amber-300'}">${errPct}%</div>
            </div>
          </div>
          <div class="space-y-1 text-[10px] font-mono-num">
            <div class="flex justify-between text-slate-300">
              <span>Vel. ${crew.skill}/99 · Prec. ${crew.consistency}/99</span>
              <span class="${(crew.fatigue ?? 10) >= 60 ? 'text-red-400 font-bold' : 'text-sky-300'}">Fatica ${crew.fatigue ?? 10}% · XP ${crew.trainingXp || 0}%</span>
            </div>
            <div class="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div class="h-full bg-sky-400 transition-all" style="width:${crew.trainingXp || 0}%"></div>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <button ${activityDoneToday ? 'disabled' : ''} onclick="runPitCrewTraining('drill')" class="p-2 rounded-xl bg-f1bg border border-f1border text-left transition ${activityDoneToday ? 'opacity-45 cursor-not-allowed' : 'hover:bg-slate-800'}">
              <div class="text-[11px] font-extrabold text-white">🏋️ Allena Pit Crew</div>
              <div class="text-[10px] font-mono-num text-amber-300">-€0.8M · +XP · +8% Fat.</div>
            </button>
            <button ${activityDoneToday || (crew.fatigue ?? 10) <= 0 ? 'disabled' : ''} onclick="runPitCrewTraining('rest')" class="p-2 rounded-xl bg-f1bg border border-f1border text-left transition ${activityDoneToday || (crew.fatigue ?? 10) <= 0 ? 'opacity-45 cursor-not-allowed' : 'hover:bg-slate-800'}">
              <div class="text-[11px] font-extrabold text-white">🧊 Recupero Crew</div>
              <div class="text-[10px] font-mono-num text-emerald-400">-€0.3M · -28% Fatica</div>
            </button>
          </div>
        </div>

        ${(() => {
          const headAero = typeof getTeamStaffMember === 'function' ? getTeamStaffMember(team, 'headAero') : { name: 'Capo Aero', rating: 80, specialty: 'R&D' };
          const raceEng = typeof getTeamStaffMember === 'function' ? getTeamStaffMember(team, 'raceEngineer') : { name: 'Ing. Pista', rating: 80, specialty: 'Setup' };
          const staffList = [
            { role: 'headAero', meta: (typeof STAFF_ROLES !== 'undefined' && STAFF_ROLES.headAero) ? STAFF_ROLES.headAero : { icon: '🛫', label: 'Capo Aerodinamico' }, member: headAero },
            { role: 'raceEngineer', meta: (typeof STAFF_ROLES !== 'undefined' && STAFF_ROLES.raceEngineer) ? STAFF_ROLES.raceEngineer : { icon: '🎧', label: 'Ingegnere di Pista' }, member: raceEng }
          ];
          return `
            <div class="bg-f1card border border-f1border rounded-2xl p-4 space-y-2.5">
              <div class="flex items-center justify-between">
                <span class="text-xs font-bold uppercase tracking-wider text-slate-300">👔 Staff Tecnico Chiave</span>
                <span class="text-[10px] text-slate-400">Impatta R&D & Setup</span>
              </div>
              <div class="space-y-2">
                ${staffList.map(({ role, meta, member }) => {
                  const quote = typeof getStaffUpgradeQuote === 'function' ? getStaffUpgradeQuote(member) : { maxed: false, cost: 4.0, target: member.rating + 2 };
                  const bonusTxt = role === 'headAero'
                    ? `${member.rating >= 80 ? '-' : '+'}${Math.abs(Math.round((member.rating - 80) * 0.25))} gg sviluppo · -${Math.max(0, Math.round((member.rating - 76) * 0.6))}% corr.`
                    : `Base Sim/FP1 ${member.rating >= 80 ? '+' : ''}${Math.round((member.rating - 80) * 0.55)}% confidenza`;
                  return `
                    <div class="bg-f1bg border border-f1border/70 rounded-xl p-2.5 space-y-2">
                      <div class="flex items-center justify-between gap-2">
                        <div class="min-w-0">
                          <div class="text-[10px] font-bold uppercase text-sky-300">${meta.icon} ${meta.label}</div>
                          <div class="text-xs font-extrabold text-white truncate">${member.name}</div>
                          <div class="text-[10px] text-slate-400 truncate">${member.specialty || 'Specialista F1'} · <span class="text-emerald-400">${bonusTxt}</span></div>
                        </div>
                        <div class="text-right font-mono-num shrink-0">
                          <div class="text-[9px] text-slate-400">SKILL</div>
                          <div class="text-base font-black text-amber-300">${member.rating}<span class="text-[10px] text-slate-500">/99</span></div>
                        </div>
                      </div>
                      <div class="grid grid-cols-2 gap-1.5">
                        <button type="button" ${quote.maxed ? 'disabled' : ''} onclick="upgradeTeamStaff('${role}')" class="py-1.5 px-2 rounded-lg text-[10px] font-extrabold border ${quote.maxed ? 'bg-slate-900 border-f1border text-slate-500 cursor-not-allowed' : 'bg-f1card hover:bg-slate-800 border-amber-500/40 text-amber-300'}">
                          ${quote.maxed ? 'MAX (96)' : `Potenzia +2 (-€${quote.cost}M)`}
                        </button>
                        <button type="button" onclick="openStaffMarketModal('${role}')" class="py-1.5 px-2 rounded-lg text-[10px] font-extrabold bg-sky-700/80 hover:bg-sky-600 text-white">
                          Cambia dal Mercato
                        </button>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          `;
        })()}
      </div>

      <div class="lg:col-span-7 space-y-3.5">
        <div class="grid grid-cols-3 gap-1.5 bg-f1card p-1 rounded-2xl border border-f1border">
          <button onclick="setRndSection('garage')" class="py-2 rounded-xl text-[11px] sm:text-xs font-extrabold transition ${rndSec === 'garage' ? 'bg-f1red text-white' : 'text-slate-400'}">🔧 Garage</button>
          <button onclick="setRndSection('rnd')" class="py-2 rounded-xl text-[11px] sm:text-xs font-extrabold transition ${rndSec === 'rnd' ? 'bg-sky-600 text-white' : 'text-slate-400'}">🧪 Sviluppo R&D</button>
          <button onclick="setRndSection('hq')" class="py-2 rounded-xl text-[11px] sm:text-xs font-extrabold transition ${rndSec === 'hq' ? 'bg-emerald-600 text-white' : 'text-slate-400'}">🏢 Sede & HQ</button>
        </div>

        ${rndSec === 'garage' ? (() => {
          const pool = team.carComponentPools?.[carTab] || { puUsed: 1, chassisUsed: 1, electronicsUsed: 1, powerUnitWear: 0, gearboxWear: 0, electronicsWear: 0, gridPenalty: 0 };
          const compConfirm = gameState.pendingComponentConfirm;
          const elWearVal = Math.round(pool.electronicsWear ?? 0);
          const elUsedCnt = pool.electronicsUsed || 1;
          const elWillPen = elUsedCnt >= 3;
          const elWearCls = elWearVal >= 70 ? 'text-red-400 font-black' : (elWearVal >= 45 ? 'text-amber-300 font-bold' : 'text-emerald-400');
          return `
          <div class="bg-f1card border border-f1border rounded-2xl p-4 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div class="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                  Auto #${carTab} (${team.short})${assignedDrv ? ` · #${assignedDrv.number} ${assignedDrv.name}` : ''}
                </div>
                <div class="text-[11px] font-mono-num text-sky-300 font-bold">
                  Spec Auto #${carTab}: Aero ${activeCarSpecs.aero.toFixed(1)} · PU ${activeCarSpecs.pu.toFixed(1)} · Telaio ${activeCarSpecs.chassis.toFixed(1)} · Affid. ${activeCarSpecs.rel.toFixed(1)}%
                </div>
              </div>
              <div class="flex gap-1 bg-f1bg p-1 rounded-xl border border-f1border">
                <button onclick="setGarageCarTab(1)" class="px-2.5 py-1 rounded-lg text-xs font-extrabold ${carTab === 1 ? 'bg-f1red text-white' : 'text-slate-400'}">Auto #1${d1 ? ` · ${d1.code}` : ''}</button>
                <button onclick="setGarageCarTab(2)" class="px-2.5 py-1 rounded-lg text-xs font-extrabold ${carTab === 2 ? 'bg-f1red text-white' : 'text-slate-400'}">Auto #2${d2 ? ` · ${d2.code}` : ''}</button>
              </div>
            </div>

            <div class="bg-f1bg p-2.5 rounded-xl border border-f1border/80 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num">
              <span class="text-slate-400">Quota FIA Auto #${carTab}:</span>
              <span class="${(pool.puUsed || 1) >= 4 ? 'text-red-400 font-black' : 'text-sky-300 font-bold'}">PU ${pool.puUsed || 1}/4</span>
              <span class="${(pool.chassisUsed || 1) >= 4 ? 'text-red-400 font-black' : 'text-sky-300 font-bold'}">Cambio ${pool.chassisUsed || 1}/4</span>
              <span class="${elUsedCnt >= 3 ? 'text-red-400 font-black' : 'text-sky-300 font-bold'}">Elettr. ${elUsedCnt}/3</span>
              ${(pool.gridPenalty || 0) > 0
                ? `<span class="text-red-400 font-black">⚖️ Penalità Griglia: +${pool.gridPenalty} pos.</span>`
                : `<span class="text-emerald-400 font-bold">0 penalità</span>`}
            </div>

            ${compConfirm ? `
              <div class="bg-red-950/55 border-2 border-red-400 rounded-2xl p-3.5 space-y-2.5">
                <div class="text-xs font-black uppercase tracking-wider text-red-300">⚠️ Avviso Penalità Griglia FIA</div>
                <div class="text-xs text-white font-bold leading-snug">
                  Auto #${compConfirm.carNum} ha già usato ${compConfirm.limit}/${compConfirm.limit} unità stagionali. Montare la ${compConfirm.nextUnitNum}ª ${compConfirm.label} comporta <span class="text-red-300">+${compConfirm.penalty} posizioni di penalità</span> sulla griglia del prossimo GP!
                </div>
                <div class="grid grid-cols-2 gap-2">
                  <button onclick="cancelReplaceCarComponent()" class="py-2 rounded-xl bg-slate-800 text-xs font-extrabold text-slate-200">Annulla</button>
                  <button onclick="confirmReplaceCarComponent()" class="py-2 rounded-xl bg-f1red hover:bg-red-600 text-xs font-extrabold text-white">Conferma (+${compConfirm.penalty} Pos.)</button>
                </div>
              </div>
            ` : ''}

            <div class="space-y-2">
              ${parts.map(p => {
                const rawWear = p.slot === 'pu'
                  ? (pool.powerUnitWear ?? p.wear ?? 0)
                  : (p.slot === 'chassis' ? (pool.gearboxWear ?? p.wear ?? 0) : (p.wear ?? 0));
                const wearVal = Math.round(rawWear);
                const wearColor = wearVal >= 70 ? 'text-red-400 font-black' : (wearVal >= 45 ? 'text-amber-300 font-bold' : 'text-emerald-400');
                const isRegulated = p.slot === 'pu' || p.slot === 'chassis';
                const usedCnt = p.slot === 'pu' ? (pool.puUsed || 1) : (pool.chassisUsed || 1);
                const penAmt = p.slot === 'pu' ? 10 : 5;
                const willPenalize = usedCnt >= 4;
                return `
                  <div class="bg-f1bg p-3 rounded-xl border ${wearVal >= 70 ? 'border-red-500/60' : 'border-f1border/70'} space-y-2">
                    <div class="flex items-center justify-between gap-2">
                      <div>
                        <div class="text-xs font-extrabold text-white">${p.name}</div>
                        <div class="text-[10px] text-slate-400 font-mono-num">
                          ${slotNames[p.slot] || p.slot} · Perf ${p.perf} · Affid. ${p.rel}%
                          ${isRegulated ? ` · <span class="${wearColor}">Usura ${wearVal}%</span>` : ''}
                        </div>
                      </div>
                      <div class="flex items-center gap-1.5 shrink-0">
                        <button onclick="boostSinglePart('${p.id}')" class="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-f1border text-[10px] font-extrabold text-amber-300">
                          Affina (€2M)
                        </button>
                        ${isRegulated ? `
                          <button onclick="requestReplaceCarComponent(${carTab}, '${p.slot}')" class="px-2 py-1.5 rounded-lg text-[10px] font-extrabold border ${willPenalize ? 'bg-red-950/70 hover:bg-red-900 border-red-500/60 text-red-200' : 'bg-emerald-900/60 hover:bg-emerald-800 border-emerald-500/50 text-emerald-200'}">
                            ${willPenalize ? `Sostituisci (+${penAmt}P)` : `Nuova (${usedCnt}/4)`}
                          </button>
                        ` : ''}
                      </div>
                    </div>
                    ${isRegulated ? `
                      <div class="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div class="h-full transition-all ${wearVal >= 70 ? 'bg-red-500' : (wearVal >= 45 ? 'bg-amber-400' : 'bg-emerald-400')}" style="width:${wearVal}%"></div>
                      </div>
                    ` : ''}
                  </div>
                `;
              }).join('')}

              <div class="bg-f1bg p-3 rounded-xl border ${elWearVal >= 70 ? 'border-red-500/60' : 'border-f1border/70'} space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <div>
                    <div class="text-xs font-extrabold text-white">${team.short} Centralina & Elettronica (CE/ES)</div>
                    <div class="text-[10px] text-slate-400 font-mono-num">
                      Elettronica FIA · Quota ${elUsedCnt}/3 · <span class="${elWearCls}">Usura ${elWearVal}%</span>
                    </div>
                  </div>
                  <button onclick="requestReplaceCarComponent(${carTab}, 'electronics')" class="px-2 py-1.5 rounded-lg text-[10px] font-extrabold border shrink-0 ${elWillPen ? 'bg-red-950/70 hover:bg-red-900 border-red-500/60 text-red-200' : 'bg-emerald-900/60 hover:bg-emerald-800 border-emerald-500/50 text-emerald-200'}">
                    ${elWillPen ? 'Sostituisci (+5P)' : `Nuova (${elUsedCnt}/3)`}
                  </button>
                </div>
                <div class="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div class="h-full transition-all ${elWearVal >= 70 ? 'bg-red-500' : (elWearVal >= 45 ? 'bg-amber-400' : 'bg-emerald-400')}" style="width:${elWearVal}%"></div>
                </div>
              </div>
            </div>

            <div class="pt-1 border-t border-f1border/60 space-y-1.5">
              <div class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Aggiorna Specifica per Auto #${carTab}${assignedDrv ? ` (${assignedDrv.code})` : ''} · €6.5M (nel Cap)</div>
              <div class="grid grid-cols-3 gap-1.5">
                <button onclick="buildNewGaragePart('pu')" class="py-2 px-2 rounded-xl bg-f1bg hover:bg-slate-800 border border-f1border text-[10px] font-extrabold text-white">+ Power Unit</button>
                <button onclick="buildNewGaragePart('chassis')" class="py-2 px-2 rounded-xl bg-f1bg hover:bg-slate-800 border border-f1border text-[10px] font-extrabold text-white">+ Cambio/Telaio</button>
                <button onclick="buildNewGaragePart('steer')" class="py-2 px-2 rounded-xl bg-f1bg hover:bg-slate-800 border border-f1border text-[10px] font-extrabold text-white">+ Sterzo/Aero</button>
              </div>
            </div>
          </div>
          `;
        })() : (rndSec === 'rnd' ? (() => {
          const majorUsed = team.majorUpgradesUsed || 0;
          const pkgUsed = team.seasonPackagesUsed || 0;
          const pkgLimit = typeof getTeamSeasonalPackageLimit === 'function' ? getTeamSeasonalPackageLimit() : 7;
          const factoryLv = typeof getTeamHqLevel === 'function' ? getTeamHqLevel(team, 'factory') : 5;
          const wtLv = typeof getTeamHqLevel === 'function' ? getTeamHqLevel(team, 'windTunnel') : 5;
          const simLv = typeof getTeamHqLevel === 'function' ? getTeamHqLevel(team, 'simulator') : 5;
          const maxSlots = typeof getTeamMaxRndSlots === 'function' ? getTeamMaxRndSlots(team) : 2;
          const activeMajor = pendingList.some(u => u.tierKey === 'major');
          const slotsFull = pendingList.length >= maxSlots;
          const pkgCapReached = pkgUsed >= pkgLimit;
          const teamAtr = typeof ensureTeamAtrForCurrentPeriod === 'function'
            ? ensureTeamAtrForCurrentPeriod(team)
            : { period: 1, hoursLeft: 180, hoursMax: 180, rankAtReset: team.objective || 6 };
          const atrPct = teamAtr.hoursMax > 0 ? Math.min(100, Math.max(0, (teamAtr.hoursLeft / teamAtr.hoursMax) * 100)) : 0;
          const nsUnlocked = typeof isNextSeasonResearchUnlocked === 'function' ? isNextSeasonResearchUnlocked() : false;
          const nsInvested = Number(gameState.nextSeasonResearchInvested || 0);
          const simResearchMult = Math.max(0.84, 1 + (simLv - 5) * 0.04);
          const nsMitPct = Math.round(Math.min(20, (nsInvested / 5) * 4.0 * simResearchMult));
          const nsBoost = Math.min(2.3, (nsInvested / 5) * 0.35 * simResearchMult);
          return `
          <div class="bg-f1card border border-f1border rounded-2xl p-3 space-y-2.5">
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono-num text-[11px]">
              <div class="bg-f1bg p-2 rounded-xl border border-f1border/70">
                <div class="text-[9px] text-slate-400 uppercase">Slot Fabbrica (Lv.${factoryLv})</div>
                <div class="font-black ${slotsFull ? 'text-amber-300' : 'text-sky-300'}">${pendingList.length}/${maxSlots} attivi</div>
              </div>
              <div class="bg-f1bg p-2 rounded-xl border border-f1border/70">
                <div class="text-[9px] text-slate-400 uppercase">Tetto Annuo Pacchetti</div>
                <div class="font-black ${pkgCapReached ? 'text-red-400' : 'text-white'}">${pkgUsed}/${pkgLimit} usati</div>
              </div>
              <div class="bg-f1bg p-2 rounded-xl border border-f1border/70">
                <div class="text-[9px] text-slate-400 uppercase">Agg. Maggiori</div>
                <div class="font-black ${majorUsed >= 2 || factoryLv < 5 ? 'text-amber-300' : 'text-emerald-400'}">${factoryLv < 5 ? 'Lock Lv.5' : `${majorUsed}/2`}</div>
              </div>
              <div class="bg-f1bg p-2 rounded-xl border border-f1border/70">
                <div class="text-[9px] text-slate-400 uppercase">Galleria ATR (P${teamAtr.period})</div>
                <div class="font-black ${teamAtr.hoursLeft < 20 ? 'text-red-400' : 'text-emerald-400'}">${Math.round(teamAtr.hoursLeft)}h / ${Math.round(teamAtr.hoursMax)}h</div>
              </div>
            </div>
            <div class="space-y-1">
              <div class="flex justify-between text-[10px] font-mono-num text-slate-400">
                <span>Ore Galleria del Vento ATR FIA (Scala inversa P${teamAtr.rankAtReset || team.objective || 6} · Galleria HQ Lv.${wtLv})</span>
                <span>${Math.round(atrPct)}% disp.</span>
              </div>
              <div class="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div class="h-full transition-all ${atrPct <= 20 ? 'bg-red-500' : (atrPct <= 45 ? 'bg-amber-400' : 'bg-emerald-400')}" style="width:${atrPct}%"></div>
              </div>
            </div>
          </div>

          ${confirmBox ? (() => {
            const curTarget = confirmBox.targetCar || 'both';
            const dimPct = Math.round((confirmBox.diminishMult ?? 1) * 100);
            const corrPct = Math.round((confirmBox.corrRisk ?? 0.10) * 100);
            return `
              <div class="bg-amber-950/50 border-2 border-amber-400 rounded-2xl p-4 space-y-3">
                <div class="text-xs font-black uppercase tracking-wider text-amber-300">Conferma Avvio Sviluppo</div>
                <div class="text-sm font-extrabold text-white">${confirmBox.areaLabel} — ${confirmBox.tierLabel}${confirmBox.partHint ? ` (${confirmBox.partHint})` : ''}</div>
                <div class="grid grid-cols-2 gap-2 text-[11px] font-mono-num bg-f1bg p-2.5 rounded-xl border border-f1border/70">
                  <div>Guadagno Stimato: <strong class="text-emerald-400">+${Number(confirmBox.gain).toFixed(2)}</strong> <span class="text-slate-400">(base +${confirmBox.baseGain}${dimPct < 100 ? ` · rend. ${dimPct}%` : ''})</span></div>
                  <div>Rischio Correlazione: <strong class="text-amber-300">${corrPct}%</strong></div>
                </div>
                <div class="space-y-1">
                  <div class="text-[10px] font-bold uppercase tracking-wider text-slate-300">Vettura destinataria aggiornamento:</div>
                  <div class="grid grid-cols-3 gap-1.5">
                    <button type="button" onclick="setPendingUpgradeTargetCar(1)" class="py-1.5 px-2 rounded-lg text-[11px] font-extrabold border transition ${curTarget === 1 ? 'bg-f1red border-red-300 text-white' : 'bg-f1bg border-f1border text-slate-300'}">
                      Auto #1${d1 ? ` (${d1.code})` : ''}
                    </button>
                    <button type="button" onclick="setPendingUpgradeTargetCar(2)" class="py-1.5 px-2 rounded-lg text-[11px] font-extrabold border transition ${curTarget === 2 ? 'bg-f1red border-red-300 text-white' : 'bg-f1bg border-f1border text-slate-300'}">
                      Auto #2${d2 ? ` (${d2.code})` : ''}
                    </button>
                    <button type="button" onclick="setPendingUpgradeTargetCar('both')" class="py-1.5 px-2 rounded-lg text-[11px] font-extrabold border transition ${curTarget === 'both' ? 'bg-sky-600 border-sky-300 text-white' : 'bg-f1bg border-f1border text-slate-300'}">
                      Entrambe
                    </button>
                  </div>
                </div>
                <div class="text-xs text-slate-200 font-mono-num">Costo: €${confirmBox.cost.toFixed(1)}M (Cap) · ${confirmBox.atrHours || 20}h ATR · Tempo: ${confirmBox.days} gg</div>
                <div class="grid grid-cols-2 gap-2">
                  <button onclick="cancelUpgradeConfirm()" class="py-2 rounded-xl bg-slate-800 text-xs font-extrabold text-slate-200">Annulla</button>
                  <button onclick="confirmAndBuyUpgrade()" class="py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-extrabold text-white">Conferma e Paga</button>
                </div>
              </div>
            `;
          })() : ''}

          ${pendingList.length > 0 ? `
            <div class="bg-f1card border border-f1border rounded-2xl p-4 space-y-2">
              <div class="text-xs font-extrabold uppercase tracking-wider text-sky-300">Lavori in Corso in Fabbrica (${pendingList.length}/${maxSlots})</div>
              ${pendingList.map(u => {
                const tCar = u.targetCar || 'both';
                const targetTag = tCar === 1
                  ? `AUTO #1${d1 ? ` · ${d1.code}` : ''}`
                  : (tCar === 2 ? `AUTO #2${d2 ? ` · ${d2.code}` : ''}` : 'ENTRAMBE LE AUTO');
                return `
                  <div class="bg-f1bg p-2.5 rounded-xl border border-f1border/70 flex items-center justify-between gap-2">
                    <div>
                      <div class="text-xs font-extrabold text-white uppercase">${u.area} · ${u.tierLabel || ''} (+${u.gain}) · <span class="text-amber-300">${targetTag}</span></div>
                      <div class="text-[10px] text-slate-400 font-mono-num">Completamento tra ${u.daysLeft} gg · Costo €${Number(u.cost || 1.8).toFixed(1)}M · ${u.atrHours || 20}h ATR · Rischio corr. ${Math.round((u.corrRisk ?? 0.1) * 100)}%</div>
                    </div>
                    <button onclick="cancelPendingUpgradeWithRefund('${u.id}')" class="px-2.5 py-1.5 rounded-lg bg-red-950/70 hover:bg-red-900 border border-red-500/40 text-[10px] font-extrabold text-red-200">
                      Annulla (-20%)
                    </button>
                  </div>
                `;
              }).join('')}
            </div>
          ` : ''}

          <div class="space-y-2.5">
            ${[
              { key: 'aero', title: 'Aerodinamica', val: team.aero, c1: carSpecs1.aero, c2: carSpecs2.aero },
              { key: 'pu', title: 'Power Unit', val: team.pu, c1: carSpecs1.pu, c2: carSpecs2.pu },
              { key: 'chassis', title: 'Telaio', val: team.chassis, c1: carSpecs1.chassis, c2: carSpecs2.chassis }
            ].map(areaObj => `
              <div class="bg-f1card border border-f1border rounded-2xl p-3.5 space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-1">
                  <span class="text-sm font-extrabold text-white">${areaObj.title}</span>
                  <span class="text-[11px] font-mono-num font-bold text-slate-300">
                    #1: <strong class="text-sky-300">${areaObj.c1.toFixed(1)}</strong> · #2: <strong class="text-sky-300">${areaObj.c2.toFixed(1)}</strong> <span class="text-slate-500">(Media ${Number(areaObj.val).toFixed(1)})</span>
                  </span>
                </div>
                <div class="grid grid-cols-3 gap-1.5">
                  ${Object.values(RND_TIERS).map(t => {
                    const eff = typeof computeEffectiveUpgradeGain === 'function'
                      ? computeEffectiveUpgradeGain(areaObj.val, t.gain)
                      : { gain: t.gain, mult: 1.0 };
                    const reqFactory = t.minFactoryLevel || 1;
                    const factoryLock = factoryLv < reqFactory;
                    const reqAtr = t.atrHours || 20;
                    const atrLow = (teamAtr.hoursLeft || 0) < reqAtr;
                    const modDays = typeof getTeamFactoryModifiedDays === 'function' ? getTeamFactoryModifiedDays(team, t.days) : t.days;
                    const modRiskPct = Math.round((typeof getTeamWindTunnelModifiedCorrRisk === 'function' ? getTeamWindTunnelModifiedCorrRisk(team, t.corrRisk || 0.1) : (t.corrRisk || 0.1)) * 100);
                    const majorBlocked = t.id === 'major' && (activeMajor || majorUsed >= 2);
                    const isDisabled = slotsFull || pkgCapReached || factoryLock || atrLow || majorBlocked;
                    return `
                      <button ${isDisabled ? 'disabled' : ''} onclick="requestUpgradeConfirm('${areaObj.key}', '${t.id}', 'both')" class="p-2 rounded-xl bg-f1bg border border-f1border text-left transition ${isDisabled ? 'opacity-45 cursor-not-allowed' : 'hover:bg-slate-800'}">
                        <div class="text-[11px] font-extrabold text-white leading-tight">${t.partHint || t.label}</div>
                        <div class="text-[10px] font-mono-num text-emerald-400 font-bold">+${eff.gain.toFixed(2)} ${eff.mult < 1 ? `<span class="text-slate-400">(${Math.round(eff.mult * 100)}%)</span>` : ''}</div>
                        <div class="text-[9.5px] font-mono-num ${factoryLock || atrLow ? 'text-red-400 font-bold' : 'text-amber-300'}">
                          ${factoryLock ? `Richiede Fab. Lv.${reqFactory}` : `€${t.cost.toFixed(1)}M · ${modDays}gg · ${reqAtr}h · ${modRiskPct}%`}
                        </div>
                      </button>
                    `;
                  }).join('')}
                </div>
              </div>
            `).join('')}
          </div>

          <div class="bg-f1card border border-f1border rounded-2xl p-4 space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <div>
                <div class="text-xs font-extrabold uppercase tracking-wider text-purple-300">🔬 Ricerca & Sviluppo Prossima Stagione</div>
                <div class="text-[11px] text-slate-400">
                  ${nsUnlocked
                    ? `Riduce la perdita regolamentare nel passaggio al ${gameState.season + 1} (Simulatore HQ Lv.${simLv}).`
                    : `Sbloccata da Giugno (${gameState.season}-06-01) per preparare la monoposto ${gameState.season + 1}.`}
                </div>
              </div>
              <span class="text-xs font-mono-num font-black ${nsInvested > 0 ? 'text-emerald-400' : 'text-slate-400'}">
                €${nsInvested.toFixed(1)}M
              </span>
            </div>
            ${nsInvested > 0 ? `
              <div class="text-[10px] font-mono-num text-emerald-300 bg-emerald-950/35 px-2.5 py-1.5 rounded-xl border border-emerald-500/30">
                Protezione attuale ${gameState.season + 1}: -${nsMitPct}% perdita regolamentare · +${nsBoost.toFixed(1)} pt base
              </div>
            ` : ''}
            <div class="grid grid-cols-2 gap-2">
              <button ${!nsUnlocked ? 'disabled' : ''} onclick="investNextSeasonResearch(5)" class="py-2 px-3 rounded-xl border text-xs font-extrabold font-mono-num transition ${nsUnlocked ? 'bg-f1bg hover:bg-slate-800 border-purple-500/50 text-white' : 'bg-f1bg border-f1border text-slate-500 opacity-45 cursor-not-allowed'}">
                Investi €5.0M
              </button>
              <button ${!nsUnlocked ? 'disabled' : ''} onclick="investNextSeasonResearch(10)" class="py-2 px-3 rounded-xl border text-xs font-extrabold font-mono-num transition ${nsUnlocked ? 'bg-purple-950/50 hover:bg-purple-900/60 border-purple-400/60 text-purple-100' : 'bg-f1bg border-f1border text-slate-500 opacity-45 cursor-not-allowed'}">
                Investi €10.0M
              </button>
            </div>
          </div>
        `;
        })() : (() => {
          const inspectId = gameState.hqInspectTeamId || team.id;
          const inspectTeam = getTeam(inspectId) || team;
          const isUserHq = inspectTeam.id === team.id;
          const hqAvg = typeof getTeamHqAvgLevel === 'function' ? getTeamHqAvgLevel(inspectTeam) : 5.0;
          const activeHqBuild = inspectTeam.pendingHqUpgrade || null;
          const facList = typeof HQ_FACILITIES !== 'undefined' ? Object.values(HQ_FACILITIES) : [];
          const commLv = typeof getTeamHqLevel === 'function' ? getTeamHqLevel(inspectTeam, 'hqCommercial') : 5;
          const commBonusGp = Number((Math.max(0, commLv - 1) * 0.20).toFixed(1));
          const fixedMo = typeof getMonthlyFixedOperatingCost === 'function' ? getMonthlyFixedOperatingCost(inspectTeam) : 6.5;
          const inspectAtr = typeof ensureTeamAtrForCurrentPeriod === 'function' ? ensureTeamAtrForCurrentPeriod(inspectTeam) : { period: 1, hoursLeft: 180, hoursMax: 180 };

          const getFacilityEffectSummary = (key, lv) => {
            if (key === 'factory') {
              const slots = lv >= 4 ? 2 : 1;
              const majTxt = lv >= 5 ? 'Maggiori OK' : 'Maggiori Lv.5';
              const spd = lv >= 5 ? `-${(lv - 5) * 3}% gg` : `+${(5 - lv) * 6}% gg`;
              return `${slots} slot R&D · ${majTxt} · Tempo ${spd}`;
            }
            if (key === 'windTunnel') {
              const riskMod = Math.round((6 - lv) * 1.5 * 10) / 10;
              const atrMod = (lv - 5) * 4;
              return `Corr. ${riskMod > 0 ? `+${riskMod}%` : `${riskMod}%`} · ATR ${atrMod >= 0 ? `+${atrMod}h` : `${atrMod}h`}`;
            }
            if (key === 'simulator') {
              const fpConf = Math.max(46, Math.min(64, 46 + (lv - 1) * 2));
              const xpMod = Math.round((lv - 5) * 0.6);
              return `FP1 Sim ${fpConf}% · XP ${xpMod >= 0 ? `+${xpMod}` : xpMod} · R&D Futura ${Math.round((1 + (lv - 5) * 0.04) * 100)}%`;
            }
            if (key === 'medical') {
              const recD = 1 + Math.round(lv * 0.6);
              const gpRed = Math.max(0, (lv - 5) * 4);
              return `Recupero -${recD}%/gg · Fatica GP -${gpRed}%`;
            }
            if (key === 'scouting') {
              const disc = Math.round(Math.max(0, lv - 3) * 2.5);
              const yXp = Math.round((lv - 5) * 0.7);
              return `Sconto firma -${disc}% · XP U24 ${yXp >= 0 ? `+${yXp}` : yXp}`;
            }
            return `+€${(Math.max(0, lv - 1) * 0.20).toFixed(1)}M/GP (fuori Cap) · Appeal mercato`;
          };

          const allTeamsSorted = [...(gameState.teams || [])].sort((a, b) => (getTeamHqAvgLevel(b) - getTeamHqAvgLevel(a)) || ((b.prestige || 75) - (a.prestige || 75)));

          return `
          <div class="bg-f1card border border-f1border rounded-2xl p-4 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2 min-w-0">
                <span class="w-2.5 h-6 rounded-full shrink-0" style="background:${inspectTeam.color}"></span>
                <div class="min-w-0">
                  <div class="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
                    ${isUserHq ? 'Sede Centrale Scuderia (La Tua HQ)' : `Analisi Sede HQ — ${inspectTeam.name}`}
                  </div>
                  <div class="text-[11px] font-mono-num text-slate-300">
                    Media Infrastrutture: <strong class="text-white">${hqAvg.toFixed(1)}/10</strong> · Hospitality +€${commBonusGp.toFixed(1)}M/GP · Fissi €${fixedMo.toFixed(1)}M/m
                  </div>
                </div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                ${!isUserHq ? `<button type="button" onclick="setHqInspectTeam('${team.id}')" class="px-2.5 py-1.5 rounded-lg bg-f1red hover:bg-red-600 text-[10px] font-extrabold text-white">Mia HQ</button>` : ''}
                <select onchange="setHqInspectTeam(this.value)" class="bg-f1bg border border-f1border rounded-lg px-2 py-1.5 text-[11px] font-bold text-white focus:outline-none">
                  ${gameState.teams.map(t => `<option value="${t.id}" ${t.id === inspectTeam.id ? 'selected' : ''}>${t.id === team.id ? '★ ' : ''}${t.short} · ${t.name}</option>`).join('')}
                </select>
              </div>
            </div>

            <div class="text-[10px] text-slate-400 bg-f1bg px-3 py-2 rounded-xl border border-f1border/70 flex flex-wrap items-center justify-between gap-2 font-mono-num">
              <span>CapEx Infrastrutture: <strong class="text-emerald-300">Fuori Budget Cap FIA</strong> (solo Cassa Liquida)</span>
              <span>ATR P${inspectAtr.period}: <strong class="text-sky-300">${Math.round(inspectAtr.hoursLeft)}h / ${Math.round(inspectAtr.hoursMax)}h</strong></span>
            </div>

            ${activeHqBuild ? (() => {
              const totD = Math.max(1, Number(activeHqBuild.totalDays || 30));
              const donePct = Math.min(100, Math.max(5, Math.round(((totD - (activeHqBuild.daysLeft || 0)) / totD) * 100)));
              return `
                <div class="bg-emerald-950/35 border border-emerald-500/45 rounded-xl p-3 space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <div class="min-w-0">
                      <div class="text-xs font-extrabold text-white truncate">🏗️ Cantiere Attivo: ${activeHqBuild.icon || ''} ${activeHqBuild.label} → Lv.${activeHqBuild.targetLevel}/10</div>
                      <div class="text-[10px] font-mono-num text-emerald-300">Completamento tra ${activeHqBuild.daysLeft} gg (${donePct}%) · Investimento €${Number(activeHqBuild.cost || 0).toFixed(1)}M</div>
                    </div>
                    ${isUserHq ? `
                      <button type="button" onclick="cancelPendingHqUpgrade()" class="px-2.5 py-1.5 rounded-lg bg-red-950/70 hover:bg-red-900 border border-red-500/40 text-[10px] font-extrabold text-red-200 shrink-0">
                        Annulla (-20%)
                      </button>
                    ` : ''}
                  </div>
                  <div class="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div class="h-full bg-emerald-400 transition-all" style="width:${donePct}%"></div>
                  </div>
                </div>
              `;
            })() : ''}
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            ${facList.map(fac => {
              const lv = typeof getTeamHqLevel === 'function' ? getTeamHqLevel(inspectTeam, fac.key) : 5;
              const quote = typeof getHqUpgradeQuote === 'function' ? getHqUpgradeQuote(inspectTeam, fac.key) : { maxed: lv >= 10, cost: 15, days: 35, targetLevel: lv + 1 };
              const isBuildingThis = activeHqBuild?.facilityKey === fac.key;
              const canAfford = inspectTeam.budget >= (quote.cost || 0);
              const btnDisabled = !isUserHq || !!activeHqBuild || quote.maxed || !canAfford;
              return `
                <div class="bg-f1card border ${isBuildingThis ? 'border-emerald-400/70' : 'border-f1border'} rounded-2xl p-3.5 space-y-2.5">
                  <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0">
                      <div class="text-xs font-extrabold text-white truncate">${fac.icon} ${fac.label}</div>
                      <div class="text-[10px] text-slate-400 leading-snug mt-0.5">${fac.desc}</div>
                    </div>
                    <span class="px-2 py-0.5 rounded-lg bg-f1bg border border-f1border text-[11px] font-mono-num font-black ${lv >= 8 ? 'text-emerald-400' : (lv >= 5 ? 'text-sky-300' : 'text-amber-300')} shrink-0">
                      Lv.${lv}/10
                    </span>
                  </div>

                  <div class="grid grid-cols-10 gap-1">
                    ${Array.from({ length: 10 }, (_, idx) => {
                      const filled = idx < lv;
                      const nextSeg = isBuildingThis && idx === lv;
                      return `<div class="h-1.5 rounded-sm ${filled ? 'bg-emerald-400' : (nextSeg ? 'bg-amber-400 animate-pulse' : 'bg-slate-800')}"></div>`;
                    }).join('')}
                  </div>

                  <div class="text-[10px] font-mono-num text-sky-300 bg-f1bg px-2.5 py-1.5 rounded-xl border border-f1border/70">
                    ${getFacilityEffectSummary(fac.key, lv)}
                  </div>

                  ${isUserHq ? `
                    <button type="button" ${btnDisabled ? 'disabled' : ''} onclick="requestHqUpgrade('${fac.key}')" class="w-full py-2 px-3 rounded-xl border text-[11px] font-extrabold font-mono-num transition ${btnDisabled ? 'bg-f1bg border-f1border text-slate-500 opacity-55 cursor-not-allowed' : 'bg-emerald-600 hover:bg-emerald-500 border-emerald-400/60 text-white'}">
                      ${quote.maxed
                        ? '✓ Livello Massimo (10/10)'
                        : (isBuildingThis
                          ? `🏗️ In costruzione (${activeHqBuild.daysLeft} gg)`
                          : (activeHqBuild
                            ? `Cantiere occupato (Lv.${lv}→${quote.targetLevel})`
                            : (!canAfford
                              ? `Cassa insuff. (serve €${quote.cost.toFixed(1)}M)`
                              : `Potenzia Lv.${quote.targetLevel} · €${quote.cost.toFixed(1)}M · ${quote.days}gg`)))}
                    </button>
                  ` : ''}
                </div>
              `;
            }).join('')}
          </div>

          <div class="bg-f1card border border-f1border rounded-2xl p-4 space-y-2">
            <div class="flex items-center justify-between">
              <div class="text-xs font-extrabold uppercase tracking-wider text-amber-300">Confronto Sedi HQ Griglia F1</div>
              <span class="text-[10px] text-slate-400">Tocca una scuderia per ispezionarla</span>
            </div>
            <div class="overflow-x-auto no-scrollbar">
              <table class="w-full text-[10px] font-mono-num text-left border-collapse">
                <thead>
                  <tr class="text-slate-400 border-b border-f1border">
                    <th class="py-1.5 pr-2">Scuderia</th>
                    <th class="py-1.5 px-1 text-center">Med</th>
                    <th class="py-1.5 px-1 text-center" title="Fabbrica">🏭</th>
                    <th class="py-1.5 px-1 text-center" title="Galleria Vento">💨</th>
                    <th class="py-1.5 px-1 text-center" title="Simulatore">🎮</th>
                    <th class="py-1.5 px-1 text-center" title="Centro Medico">🏥</th>
                    <th class="py-1.5 px-1 text-center" title="Scouting">🏋️</th>
                    <th class="py-1.5 px-1 text-center" title="Hospitality">🏛️</th>
                    <th class="py-1.5 pl-1 text-right">ATR</th>
                  </tr>
                </thead>
                <tbody>
                  ${allTeamsSorted.map(tm => {
                    const avg = getTeamHqAvgLevel(tm).toFixed(1);
                    const isMe = tm.id === team.id;
                    const isSel = tm.id === inspectTeam.id;
                    const tAtr = ensureTeamAtrForCurrentPeriod(tm);
                    return `
                      <tr onclick="setHqInspectTeam('${tm.id}')" class="border-b border-f1border/40 cursor-pointer transition ${isSel ? 'bg-slate-800/80' : 'hover:bg-slate-900/60'}">
                        <td class="py-1.5 pr-2 font-sans font-extrabold ${isMe ? 'text-amber-300' : 'text-white'} whitespace-nowrap">
                          <span class="inline-block w-1.5 h-2.5 rounded-full mr-1" style="background:${tm.color}"></span>${tm.short}${tm.pendingHqUpgrade ? ' 🏗️' : ''}
                        </td>
                        <td class="py-1.5 px-1 text-center font-black text-emerald-400">${avg}</td>
                        <td class="py-1.5 px-1 text-center text-slate-200">${getTeamHqLevel(tm, 'factory')}</td>
                        <td class="py-1.5 px-1 text-center text-slate-200">${getTeamHqLevel(tm, 'windTunnel')}</td>
                        <td class="py-1.5 px-1 text-center text-slate-200">${getTeamHqLevel(tm, 'simulator')}</td>
                        <td class="py-1.5 px-1 text-center text-slate-200">${getTeamHqLevel(tm, 'medical')}</td>
                        <td class="py-1.5 px-1 text-center text-slate-200">${getTeamHqLevel(tm, 'scouting')}</td>
                        <td class="py-1.5 px-1 text-center text-slate-200">${getTeamHqLevel(tm, 'hqCommercial')}</td>
                        <td class="py-1.5 pl-1 text-right text-sky-300">${Math.round(tAtr.hoursLeft)}h</td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
          `;
        })())}
      </div>
    </div>
  `;
}

function renderMarketView() {
  ensureMarketAndAiDefaults();
  const team = getUserTeam();
  const uDrivers = getUserDrivers();
  const freeAgents = [...(gameState.freeAgents || [])].sort((a, b) => b.ovr - a.ovr);
  const currentWages = getDriversWageBill(team.id);
  const replaceSeat = Math.min(Math.max(0, gameState.marketReplaceSeat ?? 1), Math.max(0, uDrivers.length - 1));
  const activeSec = gameState.marketTabSection || 'grid';
  const marketHistory = gameState.marketHistory || [];
  const preAgreements = gameState.preAgreements || [];
  const preIds = new Set(preAgreements.map(p => p.driverId));
  const winStatus = typeof getTransferWindowStatus === 'function'
    ? getTransferWindowStatus()
    : { open: true, kind: 'preseason', label: 'Finestra Aperta', detail: '' };
  const isOffSeason = !!gameState.offSeasonMarket?.active;

  const aiTeams = [...gameState.teams]
    .filter(t => t.id !== gameState.userTeamId)
    .sort((a, b) => ((b.aero + b.pu + b.chassis) / 3) - ((a.aero + a.pu + a.chassis) / 3));

  return `
    <div class="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start pb-6">
      <div class="lg:col-span-5 space-y-3.5">
        <div class="bg-f1card border ${winStatus.open ? 'border-emerald-500/45' : 'border-amber-500/40'} rounded-2xl p-4 space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[10px] font-bold uppercase tracking-wider text-sky-300">Mercato Piloti F1 & Contratti</span>
            <span class="px-2 py-0.5 rounded-md text-[10px] font-black ${winStatus.open ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'}">
              ${winStatus.open ? '🟢 FINESTRA APERTA' : '🔒 FINESTRA CHIUSA'}
            </span>
          </div>
          <h2 class="text-lg font-extrabold text-white">${winStatus.label}</h2>
          <p class="text-[11px] text-slate-300 leading-snug">${winStatus.detail}</p>
          <div class="text-[11px] font-mono-num text-slate-400">Cassa: €${team.budget.toFixed(1)}M · Monte ingaggi: €${currentWages.toFixed(1)}M/anno</div>

          ${isOffSeason ? `
            <div class="pt-1 grid grid-cols-2 gap-2">
              <button onclick="advanceSingleDay(false)" class="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-f1border text-[11px] font-extrabold text-white">
                ⏭ Avanza Giorno (${winStatus.daysLeft}gg)
              </button>
              <button onclick="startNewSeasonAfterOffSeason(false)" class="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-[11px] font-extrabold text-white">
                🚀 Avvia ${gameState.season + 1} →
              </button>
            </div>
          ` : ''}
        </div>

        ${preAgreements.length > 0 ? `
          <div class="bg-f1card border border-amber-500/40 rounded-2xl p-4 space-y-2 fm-anim-slide-up">
            <div class="flex items-center justify-between">
              <h3 class="text-xs font-extrabold uppercase tracking-wider text-amber-300">✍️ Pre-Accordi Depositati (${preAgreements.length})</h3>
              <span class="text-[10px] text-slate-400">Ufficiali in Finestra Invernale</span>
            </div>
            ${preAgreements.map(pa => `
              <div class="bg-f1bg p-2.5 rounded-xl border border-f1border/70 flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <div class="text-xs font-extrabold text-white flex items-center gap-1.5 truncate">
                    <span class="w-2 h-3.5 rounded-full shrink-0" style="background:${pa.toTeamColor || '#f59e0b'}"></span>
                    <span class="truncate">${pa.driverName} (${pa.driverOvr}) → ${pa.toTeamName}</span>
                  </div>
                  <div class="text-[10px] text-slate-400 font-mono-num truncate">
                    Da ${pa.fromTeamName}${pa.isUser ? ` · Auto #${(pa.targetSeatIdx ?? 1) + 1} · Caparra €${Number(pa.deposit || 0).toFixed(1)}M` : ' · Silly Season IA'}
                  </div>
                </div>
                ${pa.isUser ? `
                  <button onclick="cancelPreAgreement('${pa.id}')" class="px-2 py-1 rounded-lg bg-red-950/70 hover:bg-red-900 border border-red-500/40 text-[10px] font-bold text-red-200 shrink-0">
                    Annulla
                  </button>
                ` : '<span class="text-[9px] font-bold text-amber-300 shrink-0">IA</span>'}
              </div>
            `).join('')}
          </div>
        ` : ''}

        <div class="bg-f1card border border-f1border rounded-2xl p-4 space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-xs font-extrabold uppercase tracking-wider text-amber-300">Piloti Sotto Contratto (${team.name})</h3>
            <span class="text-[10px] text-slate-400">Sedile da sostituire</span>
          </div>
          ${uDrivers.map((d, idx) => {
            const fee = (d.salary * 0.4).toFixed(1);
            const isTargetSeat = replaceSeat === idx;
            const isExp = (d.contract || 1) <= 1;
            return `
              <div class="bg-f1bg p-3 rounded-xl border ${isTargetSeat ? 'border-f1red/70' : 'border-f1border/70'} space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <button type="button" onclick="openDriverModal('${d.id}')" class="text-left min-w-0">
                    <div class="text-xs font-extrabold text-white hover:text-sky-300 transition">
                      Auto #${idx + 1} · ${d.name} <span class="text-sky-300 font-mono-num">OVR ${d.ovr}</span>
                      ${isExp ? '<span class="ml-1 text-amber-300 text-[10px] font-extrabold">· IN SCADENZA</span>' : ''}
                    </div>
                    <div class="text-[10px] text-slate-400 font-mono-num">${d.age}a · Scadenza: ${d.contract}a · €${d.salary.toFixed(1)}M/a · Scheda ›</div>
                  </button>
                  <button onclick="renewDriverContract('${d.id}')" class="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-[10px] font-extrabold text-white shrink-0">
                    Rinnova +2a (€${fee}M)
                  </button>
                </div>
                ${uDrivers.length >= 2 ? `
                  <button onclick="setMarketReplaceSeat(${idx})" class="w-full py-1.5 rounded-lg text-[10px] font-bold border ${isTargetSeat ? 'bg-f1red/20 border-f1red text-red-200' : 'bg-f1card border-f1border text-slate-400'}">
                    ${isTargetSeat ? '✓ Sedile selezionato per sostituzione / pre-accordo' : 'Seleziona sedile per sostituzione / pre-accordo'}
                  </button>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="lg:col-span-7 space-y-3.5">
        <div class="grid grid-cols-3 gap-1.5 bg-f1card p-1 rounded-2xl border border-f1border">
          <button onclick="setMarketTabSection('grid')" class="py-2 rounded-xl text-[11px] font-extrabold transition ${activeSec === 'grid' ? 'bg-f1red text-white' : 'text-slate-400'}">🏎️ Scuderie IA</button>
          <button onclick="setMarketTabSection('free')" class="py-2 rounded-xl text-[11px] font-extrabold transition ${activeSec === 'free' ? 'bg-emerald-600 text-white' : 'text-slate-400'}">🆕 Svincolati (${freeAgents.length})</button>
          <button onclick="setMarketTabSection('moves')" class="py-2 rounded-xl text-[11px] font-extrabold transition ${activeSec === 'moves' ? 'bg-sky-600 text-white' : 'text-slate-400'}">📰 Movimenti (${marketHistory.length})</button>
        </div>

        ${activeSec === 'grid' ? `
          <div class="space-y-2.5">
            <div class="text-[11px] text-slate-400 px-1">
              ${winStatus.open
                ? 'Finestra aperta: i piloti in scadenza (≤1a) o scontenti possono firmare subito!'
                : 'Finestra chiusa: puoi firmare Pre-Accordi con piloti in scadenza o scontenti, ufficiali a fine stagione.'}
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              ${aiTeams.map(tm => {
                const tmDrivers = gameState.drivers.filter(d => d.teamId === tm.id).sort((a, b) => b.ovr - a.ovr);
                const carAvg = ((tm.aero + tm.pu + tm.chassis) / 3).toFixed(1);
                return `
                  <div class="bg-f1card border border-f1border rounded-2xl p-3.5 space-y-2">
                    <div class="flex items-center justify-between">
                      <div class="flex items-center gap-2 min-w-0">
                        <span class="w-2.5 h-5 rounded-full shrink-0" style="background:${tm.color}"></span>
                        <span class="text-xs font-extrabold text-white truncate">${tm.name}</span>
                      </div>
                      <span class="text-[10px] font-mono-num text-sky-300 font-bold shrink-0">Auto ${carAvg} · €${tm.budget.toFixed(0)}M</span>
                    </div>
                    <div class="space-y-1.5">
                      ${tmDrivers.map(d => {
                        const isExpiring = (d.contract || 1) <= 1;
                        const isUnhappy = !!d.transferRequest || (d.mood ?? 65) < 48;
                        const canOffer = isExpiring || isUnhappy;
                        const hasPre = preIds.has(d.id);
                        const buyout = isExpiring ? 0 : Number((d.salary * 0.35).toFixed(1));
                        const totalCost = (d.salary * 0.5 + buyout).toFixed(1);
                        const preDeposit = Math.max(0.5, d.salary * 0.35 + (isExpiring ? 0 : d.salary * 0.30)).toFixed(1);
                        return `
                          <div class="bg-f1bg p-2.5 rounded-xl border border-f1border/70 flex items-center justify-between gap-2">
                            <button type="button" onclick="openDriverModal('${d.id}')" class="text-left min-w-0 flex-1">
                              <div class="text-xs font-extrabold text-white hover:text-sky-300 truncate">
                                ${d.name} <span class="text-sky-300 font-mono-num">OVR ${d.ovr}</span>
                                ${isExpiring ? '<span class="ml-1 text-amber-300 text-[9px]">· SCAD.</span>' : ''}
                                ${isUnhappy ? '<span class="ml-1 text-red-300 text-[9px]">· SCONT.</span>' : ''}
                              </div>
                              <div class="text-[10px] text-slate-400 font-mono-num">${d.age}a · Contr. ${d.contract}a · €${d.salary.toFixed(1)}M/a</div>
                            </button>
                            ${hasPre ? `
                              <span class="px-2 py-1 rounded bg-amber-950/60 border border-amber-500/40 text-amber-300 text-[9px] font-black shrink-0">✍️ Pre-Acc.</span>
                            ` : (canOffer ? (winStatus.open ? `
                              <button onclick="attemptPoachDriver('${d.id}')" class="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-black shrink-0">
                                Offri (€${totalCost}M)
                              </button>
                            ` : `
                              <button onclick="signPreAgreement('${d.id}', false)" class="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-black shrink-0">
                                Pre-Acc. (€${preDeposit}M)
                              </button>
                            `) : `
                              <span class="text-slate-500 text-[10px] font-bold shrink-0">Blindato</span>
                            `)}
                          </div>
                        `;
                      }).join('')}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        ` : ''}

        ${activeSec === 'free' ? `
          <div class="bg-f1card border border-f1border rounded-2xl p-4 space-y-2.5">
            <h3 class="text-xs font-extrabold uppercase tracking-wider text-emerald-400">Piloti Svincolati & Giovani Academy</h3>
            ${freeAgents.length === 0 ? '<div class="text-xs text-slate-400">Nessuno svincolato disponibile al momento.</div>' : freeAgents.map(fa => {
              const bonus = (fa.salary * 0.5).toFixed(1);
              const trait = DRIVER_TRAITS[fa.trait] || DRIVER_TRAITS.tactician;
              const hasPre = preIds.has(fa.id);
              return `
                <div class="bg-f1bg p-3 rounded-xl border border-f1border/70 flex items-center justify-between gap-2">
                  <button type="button" onclick="openDriverModal('${fa.id}')" class="text-left min-w-0 flex-1">
                    <div class="text-xs font-extrabold text-white hover:text-sky-300">${fa.name} <span class="text-sky-300 font-mono-num">OVR ${fa.ovr}</span> <span class="text-[10px] font-mono-num text-emerald-300">POT ${fa.potential ?? fa.ovr}</span></div>
                    <div class="text-[10px] text-slate-400 font-mono-num">${fa.age}a · ${trait.icon} ${trait.label} · €${fa.salary.toFixed(1)}M/a · Firma €${bonus}M</div>
                  </button>
                  <div class="flex items-center gap-1.5 shrink-0">
                    ${winStatus.open ? `
                      <button onclick="signFreeAgent('${fa.id}', true)" class="px-3 py-1.5 rounded-lg bg-f1red hover:bg-red-600 text-[10px] font-extrabold text-white">
                        Ingaggia
                      </button>
                    ` : (hasPre ? `
                      <span class="px-2 py-1 rounded bg-amber-950/60 border border-amber-500/40 text-amber-300 text-[9px] font-black">✍️ Pre-Acc.</span>
                    ` : `
                      <button onclick="signPreAgreement('${fa.id}', true)" class="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-[10px] font-extrabold text-white">
                        Pre-Accordo
                      </button>
                      <button onclick="signFreeAgent('${fa.id}', true)" title="Ingaggio immediato in deroga svincolati" class="px-2.5 py-1.5 rounded-lg bg-f1red hover:bg-red-600 text-[10px] font-extrabold text-white">
                        Deroga
                      </button>
                    `)}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}

        ${activeSec === 'moves' ? `
          <div class="bg-f1card border border-f1border rounded-2xl p-4 space-y-2">
            <h3 class="text-xs font-extrabold uppercase tracking-wider text-sky-300">Movimenti & Rumors Mercato F1</h3>
            ${marketHistory.length === 0 ? `
              <div class="text-xs text-slate-400">Ancora nessun movimento ufficiale. La Silly Season entra nel vivo dalla seconda metà di stagione e nella Finestra Invernale!</div>
            ` : marketHistory.map(m => `
              <div class="bg-f1bg p-2.5 rounded-xl border border-f1border/60 text-xs text-slate-200 leading-snug">
                <span class="text-[10px] font-extrabold uppercase text-amber-300 mr-1.5">${m.type} · ${m.season} R${m.round}:</span>
                <span>${m.text}</span>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

function renderStandingsView() {
  ensureMarketAndAiDefaults();
  const sortedDrivers = [...gameState.drivers].filter(d => d.teamId).sort((a, b) => (b.points || 0) - (a.points || 0) || (b.wins || 0) - (a.wins || 0) || b.ovr - a.ovr);
  const sortedTeams = [...gameState.teams].sort((a, b) => (b.points || 0) - (a.points || 0) || (b.wins || 0) - (a.wins || 0));
  const hof = gameState.hallOfFame || [];
  const defaultExportSeason = gameState.offSeasonMarket?.active && gameState.archivedSeasonReports?.[gameState.offSeasonMarket.seasonEnding || gameState.season]
    ? (gameState.offSeasonMarket.seasonEnding || gameState.season)
    : gameState.season;

  return `
    <div class="p-4 space-y-4 pb-6">
      <div class="bg-f1card border border-f1border rounded-2xl px-4 py-2.5 flex items-center justify-between gap-2">
        <div class="min-w-0">
          <div class="text-xs font-extrabold text-white">Classifiche & Telemetria Stagione ${gameState.season}</div>
          <div class="text-[10px] text-slate-400 truncate">Analisi completa bilancio scuderie, piloti e sviluppi</div>
        </div>
        <button type="button" onclick="exportTelemetryReport(${defaultExportSeason})" class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-sky-500/40 text-sky-300 text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 transition">
          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5 5-5M12 15V3"/></svg>
          <span>Esporta Dati</span>
        </button>
      </div>
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <div class="bg-f1card border border-f1border rounded-2xl p-4 space-y-2">
          <h2 class="text-sm font-black uppercase tracking-wider text-amber-300">Classifica Costruttori ${gameState.season}</h2>
          ${sortedTeams.map((t, idx) => {
            const prize = FOM_PRIZE_POOL[idx] || 33.0;
            const carAvg = ((t.aero + t.pu + t.chassis) / 3).toFixed(1);
            return `
              <div class="flex items-center justify-between bg-f1bg px-3 py-2 rounded-xl border ${t.id === gameState.userTeamId ? 'border-f1red' : 'border-f1border/60'} text-xs">
                <div class="flex items-center gap-2 min-w-0">
                  <span class="font-mono-num font-black text-slate-400 w-5 shrink-0">${idx + 1}.</span>
                  <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${t.color}"></span>
                  <span class="font-extrabold text-white truncate">${t.name}</span>
                  <span class="text-[10px] font-mono-num text-sky-300 shrink-0">Auto ${carAvg}</span>
                </div>
                <div class="text-right font-mono-num shrink-0">
                  <span class="font-black text-white">${t.points || 0} pt</span>
                  <span class="text-[10px] text-emerald-400 ml-2">FOM €${prize.toFixed(0)}M</span>
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <div class="bg-f1card border border-f1border rounded-2xl p-4 space-y-2">
          <div class="flex items-center justify-between">
            <h2 class="text-sm font-black uppercase tracking-wider text-sky-300">Classifica Piloti ${gameState.season}</h2>
            <span class="text-[10px] text-slate-400">Tocca per dettagli</span>
          </div>
          ${sortedDrivers.map((d, idx) => {
            const tm = getTeam(d.teamId);
            return `
              <button type="button" onclick="openDriverModal('${d.id}')" class="w-full flex items-center justify-between bg-f1bg hover:bg-slate-800/80 px-3 py-2 rounded-xl border ${d.teamId === gameState.userTeamId ? 'border-f1red/70' : 'border-f1border/60'} text-xs text-left transition">
                <div class="flex items-center gap-2 min-w-0">
                  <span class="font-mono-num font-black text-slate-400 w-5 shrink-0">${idx + 1}.</span>
                  <span class="font-extrabold text-white truncate">${d.name}</span>
                  <span class="text-[10px] shrink-0" style="color:${tm.color}">${tm.short}</span>
                </div>
                <span class="font-mono-num font-black text-amber-300 shrink-0">${d.points || 0} pt</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>

      <div class="bg-f1card border border-f1border rounded-2xl p-4 space-y-2.5">
        <h2 class="text-sm font-black uppercase tracking-wider text-emerald-300">Albo d'Oro Carriera (2026–${gameState.maxSeasons})</h2>
        ${hof.length === 0 ? `
          <div class="text-xs text-slate-400">Nessuna stagione completata finora. I campioni del mondo appariranno qui al termine del ${CALENDAR_2026.length}° GP.</div>
        ` : `
          <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            ${hof.map(entry => `
              <div class="bg-f1bg p-3 rounded-xl border border-f1border/70 space-y-1 text-xs">
                <div class="flex items-center justify-between">
                  <span class="font-mono-num font-black text-amber-300">Stagione ${entry.season}</span>
                  <span class="font-mono-num text-[11px] text-slate-400">Tu: P${entry.userPos} (${entry.userPts} pt)</span>
                </div>
                <div class="text-white font-bold">🏆 Pilota: ${entry.championDriver} (${entry.championDriverTeam}) · <span class="font-mono-num text-sky-300">${entry.championDriverPts} pt</span></div>
                <div class="text-slate-300">🏎️ Costruttori: ${entry.championTeam} · <span class="font-mono-num text-emerald-300">${entry.championTeamPts} pt</span></div>
              </div>
            `).join('')}
          </div>
        `}
      </div>

      ${(() => {
        const cr = gameState.careerRecords || { drivers: {}, teams: {}, bestComebacks: [], teammateH2H: { season: {}, allTimePairs: {} } };
        const topDrivers = Object.values(cr.drivers || {})
          .filter(d => (d.races || 0) > 0 || (d.wins || 0) > 0 || (d.poles || 0) > 0 || (d.podiums || 0) > 0 || (d.points || 0) > 0)
          .sort((a, b) => (b.wins - a.wins) || (b.poles - a.poles) || (b.podiums - a.podiums) || (b.points - a.points))
          .slice(0, 6);
        const topTeams = Object.values(cr.teams || {})
          .filter(t => (t.races || 0) > 0 || (t.wins || 0) > 0 || (t.poles || 0) > 0 || (t.podiums || 0) > 0 || (t.points || 0) > 0)
          .sort((a, b) => (b.wins - a.wins) || (b.poles - a.poles) || (b.podiums - a.podiums) || (b.points - a.points))
          .slice(0, 6);
        const comebacks = Array.isArray(cr.bestComebacks) ? cr.bestComebacks.slice(0, 5) : [];

        const seasonPairs = [];
        (gameState.teams || []).forEach(tm => {
          const tDrvs = (gameState.drivers || []).filter(d => d.teamId === tm.id);
          if (tDrvs.length >= 2) {
            const dA = tDrvs[0];
            const dB = tDrvs[1];
            const rec = cr.teammateH2H?.season?.[tm.id];
            const qA = rec ? (rec.d1Id === dA.id ? (rec.quali1 || 0) : (rec.quali2 || 0)) : 0;
            const qB = rec ? (rec.d1Id === dB.id ? (rec.quali1 || 0) : (rec.quali2 || 0)) : 0;
            const rA = rec ? (rec.d1Id === dA.id ? (rec.race1 || 0) : (rec.race2 || 0)) : 0;
            const rB = rec ? (rec.d1Id === dB.id ? (rec.race1 || 0) : (rec.race2 || 0)) : 0;
            seasonPairs.push({ team: tm, dA, dB, qA, qB, rA, rB });
          }
        });
        const allTimePairs = Object.values(cr.teammateH2H?.allTimePairs || {})
          .filter(p => ((p.qualiA || 0) + (p.qualiB || 0) + (p.raceA || 0) + (p.raceB || 0)) > 0)
          .sort((a, b) => ((b.qualiA || 0) + (b.qualiB || 0) + (b.raceA || 0) + (b.raceB || 0)) - ((a.qualiA || 0) + (a.qualiB || 0) + (a.raceA || 0) + (a.raceB || 0)))
          .slice(0, 8);

        return `
          <div class="bg-f1card border border-f1border rounded-2xl p-4 space-y-3">
            <div class="flex items-center justify-between">
              <h2 class="text-sm font-black uppercase tracking-wider text-sky-300">📊 Storico Carriera & Record All-Time</h2>
              <span class="text-[10px] text-slate-400">Multi-stagione · Pole, Vittorie, Podi & Rimonte</span>
            </div>
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-3">
              <div class="bg-f1bg rounded-xl border border-f1border/70 p-3 space-y-1.5">
                <div class="text-[11px] font-black uppercase text-amber-300">Record Piloti All-Time</div>
                ${topDrivers.length === 0 ? `<div class="text-[11px] text-slate-500">Completa il primo GP per avviare le statistiche All-Time.</div>` : topDrivers.map((r, i) => `
                  <button type="button" onclick="openDriverModal('${r.id}')" class="w-full flex items-center justify-between text-[11px] py-1 px-2 rounded-lg hover:bg-slate-800/70 transition text-left">
                    <span class="truncate font-bold text-white">${i + 1}. ${r.name}</span>
                    <span class="font-mono-num text-[10px] text-slate-300 shrink-0">${r.wins}V · ${r.poles}P · ${r.podiums}Pod · <strong class="text-amber-300">${r.points}pt</strong></span>
                  </button>
                `).join('')}
              </div>
              <div class="bg-f1bg rounded-xl border border-f1border/70 p-3 space-y-1.5">
                <div class="text-[11px] font-black uppercase text-emerald-300">Record Scuderie All-Time</div>
                ${topTeams.length === 0 ? `<div class="text-[11px] text-slate-500">Statistiche scuderie disponibili dopo il primo GP.</div>` : topTeams.map((t, i) => `
                  <div class="flex items-center justify-between text-[11px] py-1 px-2 rounded-lg">
                    <span class="truncate font-bold text-white inline-flex items-center gap-1.5">
                      <span class="w-2 h-2 rounded-full shrink-0" style="background:${t.color || '#94a3b8'}"></span>
                      ${i + 1}. ${t.short || t.name}
                    </span>
                    <span class="font-mono-num text-[10px] text-slate-300 shrink-0">${t.wins}V · ${t.poles}P · ${t.podiums}Pod · <strong class="text-emerald-300">${t.points}pt</strong></span>
                  </div>
                `).join('')}
              </div>
              <div class="bg-f1bg rounded-xl border border-f1border/70 p-3 space-y-1.5">
                <div class="text-[11px] font-black uppercase text-purple-300">Migliori Rimonte in Gara</div>
                ${comebacks.length === 0 ? `<div class="text-[11px] text-slate-500">Nessuna rimonta registrata finora.</div>` : comebacks.map((cb, i) => `
                  <div class="flex items-center justify-between text-[11px] py-1 px-2 rounded-lg">
                    <div class="min-w-0">
                      <div class="font-bold text-white truncate">${i + 1}. ${cb.code || cb.name} <span class="text-slate-400 font-normal">(${cb.gpName} ${cb.season})</span></div>
                      <div class="text-[10px] font-mono-num text-slate-400">Griglia P${cb.fromGrid} → Arrivo P${cb.toPos}</div>
                    </div>
                    <span class="font-mono-num font-black text-purple-300 shrink-0">+${cb.gain} pos</span>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>

          <div class="bg-f1card border border-f1border rounded-2xl p-4 space-y-3">
            <div class="flex items-center justify-between">
              <h2 class="text-sm font-black uppercase tracking-wider text-amber-300">⚔️ Confronti 1v1 Compagni di Squadra</h2>
              <span class="text-[10px] text-slate-400">Qualifica & Gara · Stagione ${gameState.season} + Storico</span>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
              ${seasonPairs.map(sp => `
                <div class="bg-f1bg px-3 py-2 rounded-xl border ${sp.team.id === gameState.userTeamId ? 'border-f1red/70' : 'border-f1border/60'} text-xs flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <div class="text-[10px] font-bold flex items-center gap-1.5" style="color:${sp.team.color}">
                      <span class="w-2 h-2 rounded-full" style="background:${sp.team.color}"></span>
                      <span class="truncate">${sp.team.short}</span>
                    </div>
                    <div class="font-extrabold text-white truncate">${sp.dA.code} vs ${sp.dB.code}</div>
                  </div>
                  <div class="text-right font-mono-num text-[10px] shrink-0">
                    <div class="text-sky-300 font-bold">Qualifica ${sp.qA}–${sp.qB}</div>
                    <div class="text-emerald-300 font-bold">Gara ${sp.rA}–${sp.rB}</div>
                  </div>
                </div>
              `).join('')}
            </div>
            ${allTimePairs.length > 0 ? `
              <div class="pt-2 border-t border-f1border/60 space-y-1.5">
                <div class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Archivio Rivalità Storiche All-Time (tra tutte le stagioni)</div>
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5">
                  ${allTimePairs.map(ap => `
                    <div class="bg-f1bg/70 px-2.5 py-1.5 rounded-lg border border-f1border/50 text-[10px] font-mono-num flex items-center justify-between gap-1">
                      <span class="font-extrabold text-slate-200 truncate">${ap.codeA || ap.nameA}–${ap.codeB || ap.nameB}</span>
                      <span class="text-slate-400 shrink-0">Q ${ap.qualiA || 0}-${ap.qualiB || 0} · G ${ap.raceA || 0}-${ap.raceB || 0}</span>
                    </div>
                  `).join('')}
                </div>
              </div>
            ` : ''}
          </div>
        `;
      })()}
    </div>
  `;
}

// =========================================================
// SVG PISTA REALISTICO 600x400 CON SETTORI S1/S2/S3 E PUNTINI
// =========================================================
function sampleSvgPathFallbackPoints(pathD, steps = 360) {
  const tokens = (pathD || '').match(/[MLCZmlcz]|-?\d*\.?\d+/g) || [];
  const rawPts = [];
  let i = 0;
  let cmd = 'M';
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;

  while (i < tokens.length) {
    if (/^[MLCZmlcz]$/.test(tokens[i])) {
      cmd = tokens[i++];
      if (cmd === 'Z' || cmd === 'z') {
        rawPts.push({ x: sx, y: sy });
        cx = sx;
        cy = sy;
      }
      continue;
    }
    if (cmd === 'M') {
      cx = parseFloat(tokens[i++]);
      cy = parseFloat(tokens[i++]);
      sx = cx;
      sy = cy;
      rawPts.push({ x: cx, y: cy });
      cmd = 'L';
    } else if (cmd === 'L') {
      cx = parseFloat(tokens[i++]);
      cy = parseFloat(tokens[i++]);
      rawPts.push({ x: cx, y: cy });
    } else if (cmd === 'C') {
      const x1 = parseFloat(tokens[i++]);
      const y1 = parseFloat(tokens[i++]);
      const x2 = parseFloat(tokens[i++]);
      const y2 = parseFloat(tokens[i++]);
      const x3 = parseFloat(tokens[i++]);
      const y3 = parseFloat(tokens[i++]);
      const sub = 16;
      for (let s = 1; s <= sub; s++) {
        const t = s / sub;
        const mt = 1 - t;
        const bx = mt * mt * mt * cx + 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t * x3;
        const by = mt * mt * mt * cy + 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t * y3;
        rawPts.push({ x: bx, y: by });
      }
      cx = x3;
      cy = y3;
    } else {
      i++;
    }
  }
  if (rawPts.length < 2) return [];
  const cum = [0];
  for (let k = 1; k < rawPts.length; k++) {
    const dx = rawPts[k].x - rawPts[k - 1].x;
    const dy = rawPts[k].y - rawPts[k - 1].y;
    cum.push(cum[k - 1] + Math.hypot(dx, dy));
  }
  const totalLen = cum[cum.length - 1] || 1;
  const out = [];
  let ptr = 0;
  for (let s = 0; s < steps; s++) {
    const target = (s / steps) * totalLen;
    while (ptr < cum.length - 2 && cum[ptr + 1] < target) ptr++;
    const segLen = (cum[ptr + 1] - cum[ptr]) || 1;
    const frac = Math.max(0, Math.min(1, (target - cum[ptr]) / segLen));
    out.push({
      x: rawPts[ptr].x + (rawPts[ptr + 1].x - rawPts[ptr].x) * frac,
      y: rawPts[ptr].y + (rawPts[ptr + 1].y - rawPts[ptr].y) * frac
    });
  }
  return out;
}

const __trackSampleCache = {};
function getCachedTrackPoints(roundKey, pathD) {
  const cacheKey = `${roundKey}_${(pathD || '').length}`;
  if (__trackSampleCache[cacheKey]) return __trackSampleCache[cacheKey];
  let samples = [];
  if (typeof document !== 'undefined') {
    try {
      const svgNS = 'http://www.w3.org/2000/svg';
      const tempSvg = document.createElementNS(svgNS, 'svg');
      const tempPath = document.createElementNS(svgNS, 'path');
      tempPath.setAttribute('d', pathD);
      tempSvg.appendChild(tempPath);
      const totalLen = tempPath.getTotalLength();
      if (totalLen > 10) {
        const steps = 360;
        for (let i = 0; i < steps; i++) {
          const pt = tempPath.getPointAtLength((i / steps) * totalLen);
          samples.push({ x: pt.x, y: pt.y });
        }
      }
    } catch (e) {
      samples = [];
    }
  }
  if (!samples.length) {
    samples = sampleSvgPathFallbackPoints(pathD, 360);
  }
  if (samples.length) __trackSampleCache[cacheKey] = samples;
  return samples;
}

function getTrackPointAndNormal(samples, frac) {
  if (!samples || !samples.length) {
    return { x: 300, y: 310, nx: 0, ny: 1 };
  }
  const n = samples.length;
  const f = ((frac % 1) + 1) % 1;
  const idx = Math.min(n - 1, Math.floor(f * n));
  const prev = samples[(idx - 2 + n) % n];
  const next = samples[(idx + 2) % n];
  const tx = next.x - prev.x;
  const ty = next.y - prev.y;
  const len = Math.hypot(tx, ty) || 1;
  return {
    x: samples[idx].x,
    y: samples[idx].y,
    nx: -ty / len,
    ny: tx / len
  };
}

function renderLiveTrackMapSvg(track, dots) {
  const trackPath = track.svgPath || track.path;
  const startOff = Number(track.startOffset ?? 0);
  const sectors = Array.isArray(track.sectorsPct) && track.sectorsPct.length === 3
    ? track.sectorsPct
    : [0.33, 0.34, 0.33];
  const pathPoints = getCachedTrackPoints(track.round, trackPath);

  const sfPt = getTrackPointAndNormal(pathPoints, startOff);
  const s1EndFrac = (startOff + sectors[0]) % 1;
  const s2EndFrac = (startOff + sectors[0] + sectors[1]) % 1;
  const s1Bound = getTrackPointAndNormal(pathPoints, s1EndFrac);
  const s2Bound = getTrackPointAndNormal(pathPoints, s2EndFrac);

  const s1Mid = getTrackPointAndNormal(pathPoints, (startOff + sectors[0] * 0.5) % 1);
  const s2Mid = getTrackPointAndNormal(pathPoints, (startOff + sectors[0] + sectors[1] * 0.5) % 1);
  const s3Mid = getTrackPointAndNormal(pathPoints, (startOff + sectors[0] + sectors[1] + sectors[2] * 0.5) % 1);

  const pitStartX = 190;
  const pitEndX = 410;
  const pitY = 368;

  const renderedDots = dots.map(d => {
    let cx = 300;
    let cy = pitY;
    if (d.inPit) {
      const pFrac = Math.max(0, Math.min(1, d.pitProgress ?? 0.5));
      cx = pitStartX + (pitEndX - pitStartX) * pFrac;
      cy = pitY;
    } else if (pathPoints.length > 0) {
      const prog = (((d.trackProgress + startOff) % 1) + 1) % 1;
      const idx = Math.min(pathPoints.length - 1, Math.floor(prog * pathPoints.length));
      cx = pathPoints[idx].x;
      cy = pathPoints[idx].y;
    }
    const r = d.isUser ? 8.2 : 5.4;
    const stroke = d.isUser ? '#ffffff' : '#0b0e14';
    const sw = d.isUser ? 2.4 : 1.4;
    return `
      <g>
        <circle id="track-dot-${d.code}" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r}" fill="${d.color}" stroke="${stroke}" stroke-width="${sw}" />
        ${d.isUser ? `<text id="track-label-${d.code}" x="${(cx + 11).toFixed(1)}" y="${(cy + 4).toFixed(1)}" fill="#ffffff" font-size="13" font-weight="800" font-family="JetBrains Mono, monospace">${d.code}</text>` : ''}
      </g>
    `;
  }).join('');

  return `
    <svg id="live-track-svg" viewBox="0 0 600 400" preserveAspectRatio="xMidYMid meet" class="w-full h-40 sm:h-48 lg:h-60 bg-f1bg rounded-xl border border-f1border/70 p-1">
      <path d="${trackPath}" fill="none" stroke="#1e293b" stroke-width="24" stroke-linecap="round" stroke-linejoin="round" />
      <path d="${trackPath}" fill="none" stroke="#334155" stroke-width="19" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="10 10" opacity="0.65" />
      <path id="live-track-main-path" d="${trackPath}" fill="none" stroke="#3f4c60" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" />
      <path d="${trackPath}" fill="none" stroke="#94a3b8" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="8 6" opacity="0.6" />

      <line x1="${(sfPt.x - sfPt.nx * 14).toFixed(1)}" y1="${(sfPt.y - sfPt.ny * 14).toFixed(1)}" x2="${(sfPt.x + sfPt.nx * 14).toFixed(1)}" y2="${(sfPt.y + sfPt.ny * 14).toFixed(1)}" stroke="#e10600" stroke-width="4" stroke-linecap="round" />
      <line x1="${(sfPt.x - sfPt.nx * 14).toFixed(1)}" y1="${(sfPt.y - sfPt.ny * 14).toFixed(1)}" x2="${(sfPt.x + sfPt.nx * 14).toFixed(1)}" y2="${(sfPt.y + sfPt.ny * 14).toFixed(1)}" stroke="#ffffff" stroke-width="3.5" stroke-dasharray="4 4" />

      <line x1="${(s1Bound.x - s1Bound.nx * 11).toFixed(1)}" y1="${(s1Bound.y - s1Bound.ny * 11).toFixed(1)}" x2="${(s1Bound.x + s1Bound.nx * 11).toFixed(1)}" y2="${(s1Bound.y + s1Bound.ny * 11).toFixed(1)}" stroke="#38bdf8" stroke-width="2.5" stroke-linecap="round" />
      <line x1="${(s2Bound.x - s2Bound.nx * 11).toFixed(1)}" y1="${(s2Bound.y - s2Bound.ny * 11).toFixed(1)}" x2="${(s2Bound.x + s2Bound.nx * 11).toFixed(1)}" y2="${(s2Bound.y + s2Bound.ny * 11).toFixed(1)}" stroke="#fbbf24" stroke-width="2.5" stroke-linecap="round" />

      <g font-family="JetBrains Mono, monospace" font-size="11" font-weight="800" text-anchor="middle">
        <rect x="${(s1Mid.x + s1Mid.nx * 24 - 13).toFixed(1)}" y="${(s1Mid.y + s1Mid.ny * 24 - 9).toFixed(1)}" width="26" height="16" rx="4" fill="#0f172a" stroke="#38bdf8" stroke-width="1" />
        <text x="${(s1Mid.x + s1Mid.nx * 24).toFixed(1)}" y="${(s1Mid.y + s1Mid.ny * 24 + 3).toFixed(1)}" fill="#38bdf8">S1</text>

        <rect x="${(s2Mid.x + s2Mid.nx * 24 - 13).toFixed(1)}" y="${(s2Mid.y + s2Mid.ny * 24 - 9).toFixed(1)}" width="26" height="16" rx="4" fill="#0f172a" stroke="#fbbf24" stroke-width="1" />
        <text x="${(s2Mid.x + s2Mid.nx * 24).toFixed(1)}" y="${(s2Mid.y + s2Mid.ny * 24 + 3).toFixed(1)}" fill="#fbbf24">S2</text>

        <rect x="${(s3Mid.x + s3Mid.nx * 24 - 13).toFixed(1)}" y="${(s3Mid.y + s3Mid.ny * 24 - 9).toFixed(1)}" width="26" height="16" rx="4" fill="#0f172a" stroke="#c084fc" stroke-width="1" />
        <text x="${(s3Mid.x + s3Mid.nx * 24).toFixed(1)}" y="${(s3Mid.y + s3Mid.ny * 24 + 3).toFixed(1)}" fill="#c084fc">S3</text>
      </g>

      <line x1="${pitStartX}" y1="${pitY}" x2="${pitEndX}" y2="${pitY}" stroke="#475569" stroke-width="8" stroke-linecap="round" />
      <line x1="${pitStartX}" y1="${pitY}" x2="${pitEndX}" y2="${pitY}" stroke="#94a3b8" stroke-width="2" stroke-dasharray="6 6" />
      <text x="300" y="388" text-anchor="middle" fill="#64748b" font-size="11" font-weight="800" font-family="JetBrains Mono, monospace">PIT LANE · ${Number(track.pitLaneLossSec || 21.5).toFixed(1)}s</text>

      ${renderedDots}
    </svg>
  `;
}

// =========================================================
// PROVE LIBERE (FEEDBACK DA ENTRAMBI I PILOTI OGNI RUN)
// =========================================================
function renderFpPhase(w, track, uDrivers) {
  const slot = w.fp.activeSlot || 'd1';
  const setup = w.fp[slot] || w.fp.d1;
  const maxSessions = w.hasSprint ? 1 : 3;
  const sliders = [
    { key: 'wing', label: 'Ala / Carico Aero' },
    { key: 'susp', label: 'Sospensioni' },
    { key: 'brake', label: 'Bilanciamento Freni' },
    { key: 'ride', label: 'Altezza da Terra' },
    { key: 'diff', label: 'Differenziale' }
  ];

  const tel = typeof getFpTelemetryPreview === 'function'
    ? getFpTelemetryPreview(w, slot)
    : { setupDeltaSec: 0, qualiDeltaSec: 0, raceDeltaSec: 0, tyreWearRedPct: 0 };

  const gate = typeof getWeekendSessionDateGate === 'function'
    ? getWeekendSessionDateGate(w)
    : { isLocked: false, requiredDate: '', shortDateLabel: '', requiredDateLabel: '', sessionLabel: 'Prove Libere', sat: '' };
  const cur = gameState.currentDate || '2026-02-23';
  const nextIsQualiLocked = w.fp.session >= maxSessions && (w.hasSprint ? cur < gate.fri : cur < gate.sat);
  const nextQualiDate = w.hasSprint ? gate.fri : gate.sat;
  const nextQualiShort = typeof formatShortDateIT === 'function' ? formatShortDateIT(nextQualiDate) : nextQualiDate;

  return `
    <div class="bg-f1card border border-f1border rounded-2xl p-4 space-y-3">
      ${gate.isLocked ? `
        <div class="bg-amber-950/55 border border-amber-500/60 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <div class="text-xs font-black text-amber-300">🔒 ${gate.sessionLabel} bloccata cronologicamente</div>
            <div class="text-[11px] text-slate-200">Disponibile da <strong>${gate.shortDateLabel}</strong> (${gate.requiredDateLabel}).</div>
          </div>
          <button type="button" onclick="advanceWeekendToSessionDate('${gate.requiredDate}')" class="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black shrink-0">
            ⏭ Avanza al giorno della sessione (${gate.shortDateLabel})
          </button>
        </div>
      ` : ''}

      <div class="flex items-center justify-between">
        <div>
          <div class="text-xs font-extrabold uppercase tracking-wider text-sky-300">Prove Libere FP${w.fp.session}/${maxSessions}</div>
          <div class="text-[11px] font-mono-num text-slate-400">Run rimasti: ${w.fp.runsLeftInSession} (girano entrambi i piloti)</div>
        </div>
        <div class="flex gap-1 bg-f1bg p-1 rounded-xl border border-f1border">
          ${uDrivers.map((ud, i) => {
            const k = i === 0 ? 'd1' : 'd2';
            const conf = w.fp[k]?.confidence ?? 35;
            return `<button onclick="setFpActiveSlot('${k}')" class="px-2.5 py-1 rounded-lg text-xs font-extrabold ${slot === k ? 'bg-f1red text-white' : 'text-slate-400'}">${ud.code} (${conf}%)</button>`;
          }).join('')}
        </div>
      </div>

      <div class="bg-f1bg p-2.5 rounded-xl border border-f1border/80 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num">
        <span class="text-slate-400">Telemetria sbloccata:</span>
        <span class="${tel.setupDeltaSec <= 0 ? 'text-emerald-400' : 'text-amber-300'} font-bold">Setup ${tel.setupDeltaSec >= 0 ? '+' : ''}${tel.setupDeltaSec.toFixed(2)}s</span>
        <span class="text-sky-300 font-bold">Confidenza ${tel.conf ?? 35}%</span>
        <span class="text-slate-300">Programmi: Q ${tel.qualiPct ?? 0}% · R ${tel.racePct ?? 0}% · G ${tel.tyrePct ?? 0}%</span>
      </div>

      <div class="bg-f1bg p-2.5 rounded-xl border border-f1border/80 space-y-2">
        <div class="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
          <span>Programma Prove (${uDrivers[slot === 'd1' ? 0 : 1]?.code || 'Pilota'})</span>
          <span class="text-slate-400">Raccolta Dati & Setup</span>
        </div>
        <div class="grid grid-cols-3 gap-1.5">
          ${[
            { id: 'quali', icon: '⏱️', label: 'Giro Secco', desc: 'Dati Qualifica' },
            { id: 'race', icon: '🏁', label: 'Passo Gara', desc: 'Dati Long Run' },
            { id: 'tyre', icon: '🛞', label: 'Gest. Gomme', desc: 'Finestra Degrado' }
          ].map(pr => {
            const pct = setup?.programs?.[pr.id] ?? 0;
            const isSel = (setup?.plan || 'race') === pr.id;
            return `
              <button onclick="setFpProgram('${slot}', '${pr.id}')" class="p-2 rounded-xl border text-left transition ${isSel ? 'bg-sky-950/60 border-sky-400 text-white' : 'bg-f1card border-f1border text-slate-400'}">
                <div class="text-[11px] font-extrabold">${pr.icon} ${pr.label}</div>
                <div class="text-[9px] text-slate-400">${pr.desc}</div>
                <div class="mt-1.5 w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div class="h-full bg-emerald-400" style="width:${pct}%"></div>
                </div>
                <div class="text-[9px] font-mono-num text-emerald-300 font-bold mt-0.5">${pct}%</div>
              </button>
            `;
          }).join('')}
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
        ${uDrivers.map((ud, i) => {
          const k = i === 0 ? 'd1' : 'd2';
          const st = w.fp[k];
          return `
            <div class="text-[11px] bg-f1bg px-2.5 py-2 rounded-xl border ${slot === k ? 'border-sky-500/60' : 'border-f1border/70'} text-slate-200 flex items-center justify-between gap-2">
              <span>${st?.feedback || ''}</span>
              <span class="font-mono-num font-black text-emerald-400 shrink-0">${st?.confidence ?? 35}%</span>
            </div>
          `;
        }).join('')}
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2.5">
        ${sliders.map(sl => `
          <div class="space-y-1">
            <div class="flex justify-between text-xs font-mono-num">
              <span class="text-slate-300">${sl.label}</span>
              <span class="font-extrabold text-white">${setup?.[sl.key] ?? 5}/10</span>
            </div>
            <input type="range" min="1" max="10" step="1" value="${setup?.[sl.key] ?? 5}" oninput="updateFpSlider('${sl.key}', this.value)" class="w-full" />
          </div>
        `).join('')}
      </div>

      <div class="grid grid-cols-2 gap-2 pt-1">
        <button ${gate.isLocked ? 'disabled' : ''} onclick="runFpStint()" class="py-2.5 px-3 rounded-xl font-extrabold text-xs ${gate.isLocked ? 'bg-slate-800 text-slate-500 opacity-55 cursor-not-allowed' : 'bg-emerald-600 hover:bg-emerald-500 text-white'}">
          ${gate.isLocked ? `🔒 Disponibile da ${gate.shortDateLabel}` : `▶ Run Entrambi (${w.fp.runsLeftInSession})`}
        </button>
        <button ${nextIsQualiLocked ? 'disabled' : ''} onclick="advanceFpSession()" class="py-2.5 px-3 rounded-xl border border-f1border font-extrabold text-xs ${nextIsQualiLocked ? 'bg-slate-900 text-slate-500 opacity-55 cursor-not-allowed' : 'bg-slate-800 hover:bg-slate-700 text-white'}">
          ${w.fp.session < maxSessions
            ? `Avanti a FP${w.fp.session + 1} →`
            : (nextIsQualiLocked
              ? `🔒 Qualifiche da ${nextQualiShort}`
              : (w.hasSprint ? 'Qualifiche Sprint →' : 'Vai alle Qualifiche →'))}
        </button>
      </div>
    </div>
  `;
}

// =========================================================
// QUALIFICHE Q1/Q2/Q3 E QUALIFICHE SPRINT SQ1/SQ2/SQ3 LIVE
// =========================================================
function renderQualiEliminationRiskBannerHtml(q, stages, activeDrivers) {
  if (!q || !Array.isArray(stages) || !Array.isArray(activeDrivers)) return '';
  const stageObj = stages[q.stageIndex] || stages[0];
  const hasCutoff = q.stageIndex < stages.length - 1;
  if (!hasCutoff || q.stageFinished) return '';

  const isLastTwoMins = q.timeLeftSec <= 120;
  const userParticipants = (q.participants || []).filter(p => p.isUser);
  if (!userParticipants.length) return '';

  const cutoffLap = activeDrivers[stageObj.advanceCount - 1]?.bestLapSec;
  const bubbleOutLap = activeDrivers[stageObj.advanceCount]?.bestLapSec;
  const hasValidCutoff = typeof cutoffLap === 'number' && cutoffLap < 900;
  const hasValidBubbleOut = typeof bubbleOutLap === 'number' && bubbleOutLap < 900;

  // Non mostrare il banner d'allarme prima degli ultimi 2 minuti a meno che entrambi o uno sia già fuori/a rischio negli ultimi 2 min:
  // Negli ultimi 2 minuti entra sempre in modalità "A RISCHIO ELIMINAZIONE" con barra per entrambi i piloti.
  if (!isLastTwoMins) return '';

  const mins = Math.floor(q.timeLeftSec / 60);
  const secs = Math.floor(q.timeLeftSec % 60);
  const clockStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const rowsHtml = userParticipants.map(up => {
    if (up.eliminatedIn) {
      return `
        <div class="bg-f1bg/80 border border-slate-700/70 rounded-xl px-2.5 py-2 flex items-center justify-between gap-2 opacity-65">
          <div class="flex items-center gap-2 min-w-0">
            <span class="font-mono-num text-[11px] font-black text-slate-400">OUT</span>
            <span class="text-xs font-extrabold text-slate-300 truncate">${up.name} (${up.code})</span>
          </div>
          <span class="text-[10px] font-bold text-slate-400">Eliminato in ${up.eliminatedIn}</span>
        </div>
      `;
    }

    const posIdx = activeDrivers.findIndex(x => x.driverId === up.driverId);
    const pos = posIdx >= 0 ? posIdx + 1 : activeDrivers.length;
    const isSafe = pos <= stageObj.advanceCount;
    const spotsBuffer = stageObj.advanceCount - pos; // 0 = esattamente sulla soglia P16/P10, <0 = fuori

    // Rivali dietro al pilota attualmente in pista (potenziali miglioramenti)
    const activeThreats = activeDrivers.filter((r, idx) =>
      r.driverId !== up.driverId &&
      idx > posIdx &&
      (r.status === 'hotlap' || r.status === 'outlap')
    ).length;

    let marginSec = null;
    let marginLabel = '';
    if (!isSafe) {
      if (up.bestLapSec >= 900) {
        marginLabel = 'Senza tempo cronometrato';
      } else if (hasValidCutoff) {
        marginSec = up.bestLapSec - cutoffLap;
        marginLabel = `+${marginSec.toFixed(3)}s da P${stageObj.advanceCount}`;
      } else {
        marginLabel = `Fuori Top ${stageObj.advanceCount}`;
      }
    } else {
      if (hasValidBubbleOut && up.bestLapSec < 900) {
        marginSec = bubbleOutLap - up.bestLapSec;
        marginLabel = `Margine -${marginSec.toFixed(3)}s su P${stageObj.advanceCount + 1}`;
      } else if (up.bestLapSec < 900) {
        marginLabel = `In Top ${stageObj.advanceCount} (rivali senza tempo)`;
      } else {
        marginLabel = 'Tempo non ancora registrato';
      }
    }

    let riskPct = 15;
    let statusBadge = 'ZONA SICURA';
    let barColor = 'bg-emerald-500';
    let borderColor = 'border-emerald-500/40';
    let textColor = 'text-emerald-300';

    if (!isSafe) {
      riskPct = up.status === 'pit' && q.timeLeftSec < 95 ? 100 : (up.status === 'hotlap' ? 84 : 94);
      statusBadge = up.status === 'hotlap' ? 'IN GIRO PER SALVARSI' : (up.status === 'pit' ? 'ELIMINATO · AI BOX!' : 'ELIMINATO ORA');
      barColor = 'bg-red-500';
      borderColor = 'border-red-500/70';
      textColor = 'text-red-300';
    } else if (spotsBuffer === 0 || (marginSec !== null && marginSec < 0.18)) {
      riskPct = Math.min(92, 68 + activeThreats * 6 + (spotsBuffer === 0 ? 10 : 0));
      statusBadge = 'RISCHIO CRITICO';
      barColor = 'bg-orange-500';
      borderColor = 'border-orange-500/70';
      textColor = 'text-orange-300';
    } else if (spotsBuffer <= 2 || (marginSec !== null && marginSec < 0.45)) {
      riskPct = Math.min(74, 46 + activeThreats * 5 + (2 - Math.min(2, spotsBuffer)) * 6);
      statusBadge = 'A RISCHIO TAGLIO';
      barColor = 'bg-amber-400';
      borderColor = 'border-amber-400/60';
      textColor = 'text-amber-300';
    } else if (spotsBuffer <= 4 && activeThreats >= 3) {
      riskPct = Math.min(48, 28 + activeThreats * 4);
      statusBadge = 'ATTENZIONE TRAFFICO';
      barColor = 'bg-amber-300';
      borderColor = 'border-amber-400/40';
      textColor = 'text-amber-200';
    } else {
      riskPct = Math.max(8, 22 - Math.min(14, spotsBuffer * 2) + activeThreats * 2);
      statusBadge = 'ZONA SICURA';
      barColor = 'bg-emerald-500';
      borderColor = 'border-emerald-500/40';
      textColor = 'text-emerald-300';
    }

    const trackStateText = up.status === 'hotlap'
      ? '🔥 Hotlap'
      : (up.status === 'outlap'
        ? '🛞 Outlap'
        : (up.status === 'inlap' ? '↩️ Inlap' : '🔧 AI BOX'));

    const pitUrgentHint = up.status === 'pit' && riskPct >= 48
      ? (q.timeLeftSec >= 75 ? ' · Uscire ora per ultimo tentativo!' : ' · Tempo quasi scaduto!')
      : '';

    return `
      <div class="bg-f1bg/90 border ${borderColor} rounded-xl px-2.5 py-2 space-y-1.5">
        <div class="flex items-center justify-between gap-2 text-[11px]">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="font-mono-num font-black ${textColor} shrink-0">P${pos}</span>
            <span class="font-extrabold text-white truncate">${up.code}</span>
            <span class="text-[10px] font-bold text-slate-400 shrink-0">${trackStateText}</span>
          </div>
          <span class="font-mono-num text-[10px] font-black ${textColor} shrink-0">${statusBadge} (${riskPct}%)</span>
        </div>
        <div class="w-full h-2 rounded-full bg-slate-800 overflow-hidden border border-slate-700/70">
          <div class="h-full ${barColor} transition-all duration-200" style="width:${riskPct}%"></div>
        </div>
        <div class="flex items-center justify-between gap-2 text-[10px] font-mono-num">
          <span class="${isSafe ? 'text-slate-300' : 'text-red-300 font-bold'} truncate">${marginLabel}${pitUrgentHint}</span>
          <span class="text-slate-400 shrink-0">${activeThreats > 0 ? `⚡ ${activeThreats} rival${activeThreats === 1 ? 'e' : 'i'} in pista` : 'Pista calma'}</span>
        </div>
      </div>
    `;
  }).join('');

  return `
    <div class="bg-gradient-to-r from-red-950/55 via-amber-950/35 to-f1card border border-red-500/60 rounded-2xl p-3 space-y-2 shadow-lg">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-1.5">
          <span class="text-xs">🚨</span>
          <span class="text-[11px] font-black uppercase tracking-wider text-red-200">Ultimi 2 Minuti · Rischio Eliminazione ${q.stageLabel}</span>
        </div>
        <span class="font-mono-num text-xs font-black text-red-300">⏱️ ${clockStr}</span>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-1.5">
        ${rowsHtml}
      </div>
    </div>
  `;
}

function renderLiveQualiPhase(w, track, isSprint = false) {
  const q = isSprint ? w.sprintQuali : w.quali;
  const stages = isSprint ? SPRINT_QUALI_STAGES : QUALI_STAGES;
  if (!q) return '';
  const mins = Math.floor(q.timeLeftSec / 60);
  const secs = Math.floor(q.timeLeftSec % 60);
  const clockStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const stageObj = stages[q.stageIndex] || stages[0];
  const activeDrivers = getSortedQualiActive(q);
  const userParticipants = q.participants.filter(p => p.isUser);
  const hasCutoff = q.stageIndex < stages.length - 1;
  const cutoffLap = hasCutoff ? activeDrivers[stageObj.advanceCount - 1]?.bestLapSec : null;
  const bubbleOutLap = hasCutoff ? activeDrivers[stageObj.advanceCount]?.bestLapSec : null;
  const isUrgentWindow = hasCutoff && !q.stageFinished && q.timeLeftSec <= 120;

  const grip = Math.round(q.trackGrip ?? (q.isWet ? 45 : 65));
  const gripPenaltySec = (((100 - grip) / 100) * 1.45).toFixed(2);
  const gripStatusLabel = grip >= 88 ? 'Gommata (Grip Max)' : (grip >= 68 ? 'In miglioramento' : 'Pista Verde (+Rischio)');
  const gripColor = grip >= 88 ? 'text-emerald-400' : (grip >= 68 ? 'text-amber-300' : 'text-red-400');

  const dots = activeDrivers.map(p => ({
    code: p.code,
    color: p.teamColor,
    isUser: p.isUser,
    inPit: p.status === 'pit',
    pitProgress: p.pitProgress,
    trackProgress: p.trackProgress
  }));

  const mobileTab = w.liveMobileTab === 'timing' ? 'timing' : 'pitwall';
  const leaderQuali = activeDrivers[0];
  const riskBannerHtml = renderQualiEliminationRiskBannerHtml(q, stages, activeDrivers);

  return `
    <div class="lg:hidden bg-f1card border border-f1border rounded-2xl p-2 space-y-2 mb-3">
      <div class="grid grid-cols-2 gap-1 bg-f1bg p-1 rounded-xl">
        <button type="button" onclick="setLiveMobileTab('pitwall')" class="min-h-[40px] py-1.5 px-2 rounded-lg text-xs font-extrabold whitespace-nowrap transition ${mobileTab === 'pitwall' ? 'bg-f1red text-white' : 'text-slate-400 hover:text-white'}">
          🏎️ Muretto Box
        </button>
        <button type="button" onclick="setLiveMobileTab('timing')" class="min-h-[40px] py-1.5 px-2 rounded-lg text-xs font-extrabold whitespace-nowrap transition ${mobileTab === 'timing' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'}">
          📊 Classifica (${activeDrivers.length})
        </button>
      </div>
      <div class="flex items-center justify-between gap-2 px-1 text-[11px] font-mono-num">
        <span class="text-slate-300 font-bold truncate">${q.stageLabel} · P1 ${leaderQuali ? `${leaderQuali.code} ${formatLapTime(leaderQuali.bestLapSec)}` : '-'}</span>
        <div class="flex items-center gap-2.5 shrink-0">
          ${userParticipants.map(up => {
            const pIdx = activeDrivers.findIndex(x => x.driverId === up.driverId);
            const pPos = pIdx >= 0 ? pIdx + 1 : (up.finalGridPos || '-');
            const pCls = up.eliminatedIn ? 'text-slate-400' : (typeof pPos === 'number' && pPos <= stageObj.advanceCount ? 'text-emerald-300' : 'text-red-300');
            return `<span class="inline-flex items-center gap-1 font-extrabold ${pCls}">P${pPos} ${up.code} ${!up.eliminatedIn ? getTyreBadgeHtml(up.tyre, 'xs') : ''}</span>`;
          }).join('<span class="text-slate-600">·</span>')}
        </div>
      </div>
      ${q.stageFinished && mobileTab === 'timing' ? `
        <button type="button" onclick="advanceToNextQualiStage()" class="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-black text-xs text-white">
          ${q.allFinished
            ? (q.isSprint ? 'PROSEGUI A SABATO (PRE-SPRINT) →' : 'VAI ALLA STRATEGIA PRE-GARA →')
            : `PROSEGUI A ${stages[q.stageIndex + 1]?.label} →`}
        </button>
      ` : ''}
      <div id="quali-risk-banner-mobile">${riskBannerHtml}</div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
      <div class="lg:col-span-7 space-y-3 ${mobileTab === 'pitwall' ? 'block' : 'hidden lg:block'}">
        <div class="bg-f1card border border-f1border rounded-2xl p-3.5 space-y-2.5">
          <div class="flex items-center justify-between">
            <div>
              <span class="text-xs font-black uppercase tracking-wider ${q.isSprint ? 'text-amber-300' : 'text-f1red'}">${q.isSprint ? `⚡ ${q.stageLabel}` : q.stageLabel}</span>
              <span class="text-xs font-extrabold text-white ml-1.5">· ${q.isWet ? '🌧️ Bagnato' : '☀️ Asciutto'}</span>
              ${q.isSprint && !q.isWet && stageObj.mandatoryDryTyre ? `<span class="ml-1.5 inline-flex items-center gap-1 text-[10px] font-mono-num text-amber-300 font-bold">· Gomma Obbl. ${getTyreBadgeHtml(stageObj.mandatoryDryTyre, 'xs')}</span>` : ''}
            </div>
            <div id="quali-clock" class="font-mono-num text-base font-black ${isUrgentWindow ? 'text-red-400 animate-pulse' : 'text-amber-300'}">⏱️ ${clockStr}</div>
          </div>

          <div class="bg-f1bg p-2.5 rounded-xl border border-f1border/80 space-y-1">
            <div class="flex items-center justify-between text-[11px] font-mono-num">
              <span class="text-slate-400">🛣️ Aderenza: <strong id="quali-grip-val" class="${gripColor}">${grip}%</strong> (${gripStatusLabel})</span>
              <span class="text-slate-300">Impatto: <strong id="quali-grip-impact">+${gripPenaltySec}s</strong></span>
            </div>
            <div class="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div id="quali-grip-bar" class="h-full transition-all ${grip >= 88 ? 'bg-emerald-400' : (grip >= 68 ? 'bg-amber-400' : 'bg-red-400')}" style="width:${grip}%"></div>
            </div>
          </div>

          ${renderLiveTrackMapSvg(track, dots)}

          <div class="flex items-center justify-between gap-1">
            <div class="flex gap-1">
              ${[
                { s: 0, l: '⏸' },
                { s: 1, l: 'x1' },
                { s: 2, l: 'x2' },
                { s: 4, l: 'x4' },
                { s: 8, l: 'x8' }
              ].map(btn => {
                const isAct = (btn.s === 0 && q.paused) || (!q.paused && q.speed === btn.s);
                return `<button onclick="setQualiSpeed(${btn.s})" class="px-2.5 py-1.5 rounded-lg text-[11px] font-mono-num font-extrabold ${isAct ? 'bg-f1red text-white' : 'bg-f1bg text-slate-300 border border-f1border'}">${btn.l}</button>`;
              }).join('')}
            </div>
            ${!q.stageFinished ? `
              <button onclick="skipToEndOfCurrentQualiStage()" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-f1border text-[10px] font-extrabold text-slate-200">
                Fine ${q.stageLabel} ⏭
              </button>
            ` : ''}
          </div>

          <button type="button" onclick="toggleLiveEventsLog()" class="w-full text-left text-[11px] bg-f1bg hover:bg-slate-800/70 px-2.5 py-1.5 rounded-xl border border-f1border/70 text-slate-300 transition">
            <div class="flex items-center justify-between gap-2">
              <span class="truncate">${q.events[0] || ''}</span>
              <span class="text-[10px] font-bold text-sky-300 shrink-0">${q.eventsExpanded ? '▲ Chiudi' : `▼ Log (${q.events.length})`}</span>
            </div>
            ${q.eventsExpanded ? `
              <div class="mt-2 pt-2 border-t border-f1border/60 space-y-1 max-h-36 overflow-y-auto no-scrollbar">
                ${q.events.slice(1, 9).map(ev => `<div class="text-[10px] text-slate-400">${ev}</div>`).join('')}
              </div>
            ` : ''}
          </button>
        </div>

        <div id="quali-risk-banner" class="hidden lg:block">${riskBannerHtml}</div>

        ${q.stageFinished ? `
          <button onclick="advanceToNextQualiStage()" class="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-black text-xs text-white shadow-lg">
            ${q.allFinished
              ? (q.isSprint ? 'PROSEGUI A SABATO (PRE-SPRINT) →' : 'VAI ALLA STRATEGIA PRE-GARA →')
              : `PROSEGUI A ${stages[q.stageIndex + 1]?.label} →`}
          </button>
        ` : `
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-2">
            ${userParticipants.map(up => {
              const isElim = !!up.eliminatedIn;
              const livePosIdx = activeDrivers.findIndex(x => x.driverId === up.driverId);
              const livePos = livePosIdx >= 0 ? livePosIdx + 1 : (up.finalGridPos || '-');
              const isSafeZone = typeof livePos === 'number' && livePos <= stageObj.advanceCount;
              const posColor = isElim ? 'text-slate-400' : (isSafeZone ? 'text-emerald-300' : 'text-red-300');
              const mandatoryTyre = q.isSprint && !q.isWet ? stageObj.mandatoryDryTyre : null;

              let cutoffDeltaText = '';
              if (!isElim && hasCutoff && up.bestLapSec < 900) {
                if (!isSafeZone && cutoffLap && cutoffLap < 900) {
                  cutoffDeltaText = `+${(up.bestLapSec - cutoffLap).toFixed(3)}s da P${stageObj.advanceCount}`;
                } else if (isSafeZone && bubbleOutLap && bubbleOutLap < 900) {
                  cutoffDeltaText = `Margine -${(bubbleOutLap - up.bestLapSec).toFixed(3)}s`;
                }
              }

              return `
                <div class="bg-f1card border ${isElim ? 'border-slate-700 opacity-60' : 'border-f1border'} rounded-2xl p-3 space-y-2">
                  <div class="flex items-center justify-between text-xs gap-2">
                    <div class="flex items-center gap-1.5 min-w-0">
                      <span class="font-mono-num text-xs font-black shrink-0 ${posColor}">P${livePos}</span>
                      <span class="font-extrabold text-white truncate">${up.name} (${up.code})</span>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                      ${!isElim ? getTyreBadgeHtml(up.tyre, 'sm') : ''}
                      <span class="font-mono-num text-amber-300 font-bold">
                        ${isElim ? `Eliminato (${up.eliminatedIn})` : `${up.status.toUpperCase()} · ${formatLapTime(up.bestLapSec)}`}
                      </span>
                    </div>
                  </div>
                  ${cutoffDeltaText ? `<div class="text-[10px] font-mono-num font-bold ${isSafeZone ? 'text-emerald-400' : 'text-red-400'}">${cutoffDeltaText}</div>` : ''}
                  <div id="quali-sectors-${up.driverId}">${typeof renderQualiSectorStripHtml === 'function' ? renderQualiSectorStripHtml(q, up) : ''}</div>
                  ${up.lastErrorNote ? `<div class="text-[10px] text-red-400 font-bold">${up.lastErrorNote}</div>` : ''}
                  ${!isElim ? `
                    <div class="grid grid-cols-2 gap-2">
                      <div class="flex gap-1">
                        ${(q.isWet ? ['I', 'W'] : ['S', 'M', 'H']).map(c => {
                          const locked = mandatoryTyre && c !== mandatoryTyre;
                          return `
                            <button onclick="setQualiDriverChoice('${up.driverId}', 'tyre', '${c}')" style="${getTyreButtonStyle(c, up.tyre === c, locked)}" class="flex-1 py-1.5 rounded-lg text-[10px] font-black border transition">${c}</button>
                          `;
                        }).join('')}
                      </div>
                      <div class="flex gap-1">
                        ${[
                          { id: 'safe', l: 'Prud.' },
                          { id: 'balanced', l: 'Bil.' },
                          { id: 'push', l: 'Rischio' }
                        ].map(rk => `
                          <button onclick="setQualiDriverChoice('${up.driverId}', 'risk', '${rk.id}')" class="flex-1 py-1.5 rounded-lg text-[10px] font-extrabold border ${up.risk === rk.id ? 'bg-amber-500/25 border-amber-400 text-amber-200' : 'bg-f1bg border-f1border text-slate-400'}">${rk.l}</button>
                        `).join('')}
                      </div>
                    </div>
                    ${up.status === 'pit' ? `
                      <button onclick="sendQualiDriverOut('${up.driverId}')" class="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-extrabold text-white">
                        🚀 Manda in Pista per Giro Veloce
                      </button>
                    ` : `
                      <button onclick="abortQualiDriverToPit('${up.driverId}')" class="w-full py-1.5 rounded-xl bg-slate-800 text-[11px] font-bold text-slate-300">
                        Richiama ai Box
                      </button>
                    `}
                  ` : ''}
                </div>
              `;
            }).join('')}
          </div>
        `}
      </div>

      <div class="lg:col-span-5 bg-f1card border border-f1border rounded-2xl p-3 space-y-1 ${mobileTab === 'timing' ? 'block' : 'hidden lg:block'}">
        <div class="flex justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400 pb-1">
          <span>Classifica ${q.stageLabel}</span>
          <span>${hasCutoff ? `Taglio Top ${stageObj.advanceCount}${cutoffLap && cutoffLap < 900 ? ` · ${formatLapTime(cutoffLap)}` : ''}` : 'Pole Position Shootout'}</span>
        </div>
        ${activeDrivers.map((p, idx) => {
          const isElimZone = hasCutoff && idx >= stageObj.advanceCount;
          const isBubbleRow = hasCutoff && idx >= stageObj.advanceCount - 2 && idx < stageObj.advanceCount;
          const shownTyre = p.status !== 'pit'
            ? (p.tyre || (q.isWet ? 'I' : 'S'))
            : (p.bestLapTyre || p.tyre || (q.isWet ? 'I' : 'S'));

          const rowBorderCls = p.isUser
            ? 'border border-f1red/80 bg-f1red/10'
            : (isElimZone
              ? 'bg-red-950/20 border-l-2 border-l-red-500/70'
              : (isBubbleRow ? 'bg-amber-950/15 border-l-2 border-l-amber-400/70' : 'bg-f1bg'));

          let cutDeltaHtml = '';
          if (hasCutoff && cutoffLap && cutoffLap < 900 && p.bestLapSec < 900) {
            if (isElimZone) {
              const d = p.bestLapSec - cutoffLap;
              cutDeltaHtml = `<span class="text-[9px] text-red-400 font-bold">+${d.toFixed(2)}s</span>`;
            } else if (isBubbleRow && bubbleOutLap && bubbleOutLap < 900) {
              const m = bubbleOutLap - p.bestLapSec;
              cutDeltaHtml = `<span class="text-[9px] text-emerald-400 font-bold">-${m.toFixed(2)}s</span>`;
            }
          }

          const statusTag = p.status === 'hotlap'
            ? '<span class="px-1 py-0.5 rounded bg-purple-500/20 text-purple-300 text-[9px] font-black">HOT</span>'
            : (p.status === 'outlap'
              ? '<span class="px-1 py-0.5 rounded bg-sky-500/20 text-sky-300 text-[9px] font-bold">OUT</span>'
              : (p.status === 'inlap'
                ? '<span class="text-slate-400 text-[9px]">IN</span>'
                : '<span class="text-slate-500 text-[9px]">BOX</span>'));

          const showCutDividerAfter = hasCutoff && idx === stageObj.advanceCount - 1;
          const bubbleGapText = hasCutoff && cutoffLap && cutoffLap < 900 && bubbleOutLap && bubbleOutLap < 900
            ? `Bolla ${(bubbleOutLap - cutoffLap).toFixed(3)}s`
            : `Top ${stageObj.advanceCount}`;

          return `
            <div class="flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded-lg ${rowBorderCls} ${isElimZone && !p.isUser ? 'opacity-80' : ''}">
              <div class="flex items-center gap-2 min-w-0">
                <span class="font-mono-num font-black w-5 shrink-0 ${isElimZone ? 'text-red-400' : (isBubbleRow ? 'text-amber-300' : 'text-slate-400')}">${idx + 1}</span>
                <span class="w-2 h-2 rounded-full shrink-0" style="background:${p.teamColor}"></span>
                <span class="font-bold text-white truncate">${p.name}</span>
              </div>
              <div class="flex items-center gap-1.5 font-mono-num text-[11px] shrink-0">
                ${p.isUser ? `<span id="quali-tower-sectors-${p.driverId}" class="inline-flex items-center gap-0.5 shrink-0">${typeof renderQualiTimingMiniSectorsHtml === 'function' ? renderQualiTimingMiniSectorsHtml(q, p) : ''}</span>` : ''}
                ${cutDeltaHtml}
                ${statusTag}
                ${getTyreBadgeHtml(shownTyre, 'xs')}
                <span class="${isElimZone ? 'text-red-300' : 'text-sky-300'} font-bold w-16 text-right">${formatLapTime(p.bestLapSec)}</span>
              </div>
            </div>
            ${showCutDividerAfter ? `
              <div class="my-1.5 py-1 px-2.5 rounded-lg bg-gradient-to-r from-red-600/30 via-amber-500/20 to-red-600/30 border border-red-500/60 flex items-center justify-between gap-2 text-[10px] font-mono-num font-black">
                <span class="text-red-200 uppercase tracking-wider">✂️ Taglio ${q.stageLabel} · Zona Eliminazione</span>
                <span class="text-amber-200">${cutoffLap && cutoffLap < 900 ? `${formatLapTime(cutoffLap)} · ${bubbleGapText}` : bubbleGapText}</span>
              </div>
            ` : ''}
          `;
        }).join('')}
        <button type="button" onclick="setLiveMobileTab('pitwall', true)" class="lg:hidden w-full mt-2 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-f1border text-xs font-extrabold text-white">
          ← Torna al Muretto Box
        </button>
      </div>
    </div>
  `;
}

// =========================================================
// STRATEGIA PRE-GARA & LIVE (1, 2 O 3 STINT + DURATE GOMME)
// =========================================================
function renderStrategyConfiguratorBlock(track, uDrivers, isLiveOverlay = false) {
  const strat = ensurePreRaceStrategy(track);
  const stintsInfo = getEstimatedStints(track, gameState.rules);
  const forecastPlan = !isLiveOverlay && typeof ensurePreRaceWeatherPlan === 'function'
    ? ensurePreRaceWeatherPlan(track, false)
    : null;
  const forecast = forecastPlan && typeof getPreRaceWeatherForecastSummary === 'function'
    ? getPreRaceWeatherForecastSummary(forecastPlan, track.laps, false)
    : null;

  return `
    <div class="bg-f1card border border-f1border rounded-2xl p-4 space-y-3">
      <div class="flex items-center justify-between">
        <div class="text-xs font-extrabold uppercase tracking-wider text-amber-300">
          ${isLiveOverlay ? '📋 Strategia Live (Gara in Pausa)' : '📋 Strategia Pre-Gara (1, 2 o 3 Stint)'}
        </div>
        <span class="text-[10px] font-mono-num text-slate-400">${track.laps} Giri</span>
      </div>

      ${forecast ? `
        <div class="p-2.5 rounded-xl border ${forecast.borderTone} space-y-1.5">
          <div class="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider ${forecast.tone}">
            <span>🌦️ Previsione Meteo GP</span>
            <span class="font-mono-num text-slate-300">Pista ${track.laps} Giri</span>
          </div>
          <div class="grid grid-cols-3 gap-1.5 text-[10px] font-bold text-center">
            <div class="bg-f1bg/80 rounded-lg px-1.5 py-1 border border-f1border/60 text-slate-200 truncate">Via: ${forecast.startLabel}</div>
            <div class="bg-f1bg/80 rounded-lg px-1.5 py-1 border border-f1border/60 text-slate-200 truncate">Metà: ${forecast.midLabel}</div>
            <div class="bg-f1bg/80 rounded-lg px-1.5 py-1 border border-f1border/60 text-slate-200 truncate">Fine: ${forecast.endLabel}</div>
          </div>
          <div class="text-[11px] text-slate-200 leading-snug">${forecast.headline}</div>
        </div>
      ` : ''}

      <div class="bg-f1bg p-2.5 rounded-xl border border-f1border/80 space-y-1">
        <div class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Durata Stimata Mescola su ${track.name} (Usura x${Number(track.tyreWearFactor || 1).toFixed(2)} · Box ~${Number(track.pitLaneLossSec || 21.5).toFixed(1)}s · Sorpassi ${typeof getOvertakingDifficultyLabel === 'function' ? getOvertakingDifficultyLabel(track.overtakingDifficulty) : 'Media'})</div>
        <div class="grid grid-cols-3 gap-1.5 text-center font-mono-num text-xs">
          <div class="rounded-lg py-1.5 px-1 border" style="background:rgba(255,59,48,0.12); border-color:rgba(255,59,48,0.5);">
            <div class="flex items-center justify-center gap-1">${getTyreBadgeHtml('S', 'xs')}<span class="font-black" style="color:#ff3b30;">SOFT</span></div>
            <div class="text-[11px] text-white font-bold mt-0.5">${stintsInfo.S} giri</div>
          </div>
          <div class="rounded-lg py-1.5 px-1 border" style="background:rgba(255,204,0,0.12); border-color:rgba(255,204,0,0.5);">
            <div class="flex items-center justify-center gap-1">${getTyreBadgeHtml('M', 'xs')}<span class="font-black" style="color:#ffcc00;">MEDIUM</span></div>
            <div class="text-[11px] text-white font-bold mt-0.5">${stintsInfo.M} giri</div>
          </div>
          <div class="rounded-lg py-1.5 px-1 border" style="background:rgba(242,242,247,0.10); border-color:rgba(242,242,247,0.45);">
            <div class="flex items-center justify-center gap-1">${getTyreBadgeHtml('H', 'xs')}<span class="font-black" style="color:#f2f2f7;">HARD</span></div>
            <div class="text-[11px] text-white font-bold mt-0.5">${stintsInfo.H} giri</div>
          </div>
        </div>
      </div>

      ${uDrivers.map((ud, idx) => {
        const sk = idx === 0 ? 'd1' : 'd2';
        const st = strat[sk];
        const liveCar = isLiveOverlay ? gameState.weekend?.race?.cars?.find(c => c.driverId === ud.id) : null;
        const plannedSeq = [st.startTyre];
        if (st.stints >= 2) plannedSeq.push(st.pit1Tyre);
        if (st.stints >= 3) plannedSeq.push(st.pit2Tyre);
        const raceWeatherPlan = typeof ensurePreRaceWeatherPlan === 'function' ? ensurePreRaceWeatherPlan(track, false) : forecastPlan;
        const isWetStart = typeof isWeatherPlanWetAtStart === 'function'
          ? isWeatherPlanWetAtStart(raceWeatherPlan, !!gameState.weekend?.quali?.isWet)
          : !!gameState.weekend?.quali?.isWet;
        const hasRainInRace = isWetStart || raceWeatherPlan?.type === 'rain_coming' || !!gameState.weekend?.race?.isWet || (gameState.weekend?.race?.rainIntensity || 0) > 0;
        const gridEntry = (gameState.weekend?.quali?.grid || []).find(g => g.driverId === ud.id);
        const carWear = typeof getDriverCarWearState === 'function' ? getDriverCarWearState(ud.id) : { maxWear: 0, puWear: 0, chassisWear: 0 };
        const ruleCheck = typeof checkTwoCompoundRuleCompliance === 'function'
          ? checkTwoCompoundRuleCompliance(plannedSeq)
          : { compliant: true };
        const showDryRuleWarn = !isLiveOverlay && !hasRainInRace && !ruleCheck.compliant;
        return `
          <div class="bg-f1bg p-3 rounded-xl border ${showDryRuleWarn ? 'border-red-500/70' : 'border-f1border/70'} space-y-2.5">
            <div class="flex justify-between items-center text-xs font-extrabold text-white gap-2">
              <div class="truncate">
                <span class="text-[10px] font-mono-num text-sky-300 mr-1">#${idx + 1}</span>
                <span>${ud.name} (${ud.code})</span>
                ${!isLiveOverlay && gridEntry ? `<span class="ml-1.5 text-[10px] font-mono-num text-amber-300">P${gridEntry.gridPos}${gridEntry.gridPenalty ? ` (+${gridEntry.gridPenalty}P)` : ''}</span>` : ''}
              </div>
              <span class="inline-flex items-center gap-1 font-mono-num text-sky-300 shrink-0">
                ${liveCar
                  ? `${getTyreBadgeHtml(liveCar.tyre, 'xs')} <span>(${Math.round(liveCar.tyreWear)}%) · ${st.stints} Stint</span>`
                  : `${plannedSeq.map(c => getTyreBadgeHtml(c, 'xs')).join('<span class="text-slate-500">→</span>')} <span class="ml-1">(${st.stints - 1} Pit)</span>`}
              </span>
            </div>
            ${showDryRuleWarn ? `
              <div class="bg-red-950/50 border border-red-500/70 rounded-xl px-2.5 py-2 text-[11px] font-bold text-red-200 leading-snug">
                ⚠️ Regola FIA: servono almeno 2 mescole diverse sull'asciutto (altrimenti squalifica a fine GP).
              </div>
            ` : ''}
            ${!isLiveOverlay && carWear.maxWear >= 70 ? `
              <div class="text-[10px] font-bold text-amber-300">⚠️ Componenti usurati (PU ${carWear.powerUnitWear ?? carWear.puWear}% · Cambio ${carWear.gearboxWear ?? carWear.chassisWear}% · Elettr. ${carWear.electronicsWear ?? 0}%): rischio calo/guasto in gara.</div>
            ` : ''}
${!isLiveOverlay && st.recommended ? `
              <div class="bg-sky-950/35 border border-sky-500/40 rounded-xl p-2.5 space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[10px] font-extrabold uppercase tracking-wider text-sky-300">💡 Proposta di ${ud.code} (Gest. Gomme ${ud.tyreMgmt ?? 84})</span>
                  <button onclick="applyPilotRecommendedStrategy('${sk}')" class="px-2 py-0.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-[10px] font-extrabold text-white shrink-0">
                    Applica Proposta
                  </button>
                </div>
                <div class="text-[11px] text-slate-200 leading-snug">${st.recommended.note}</div>
              </div>
            ` : ''}
            
            <div class="grid grid-cols-3 gap-1.5">
              ${[1, 2, 3].map(n => `
                <button onclick="setPreRaceChoice('${sk}', 'stints', ${n})" class="py-1.5 rounded-lg text-[11px] font-black border ${st.stints === n ? 'bg-sky-600 border-sky-300 text-white' : 'bg-f1card border-f1border text-slate-400'}">
                  ${n} Stint (${n - 1} Pit)
                </button>
              `).join('')}
            </div>

            ${!isLiveOverlay ? `
              ${(() => {
                const startTyres = hasRainInRace ? ['S', 'M', 'H', 'I', 'W'] : ['S', 'M', 'H'];
                return `
                  <div class="space-y-1">
                    <div class="flex items-center justify-between text-[10px] text-slate-400 font-bold">
                      <span>Stint 1 — Gomma alla partenza:</span>
                      ${hasRainInRace ? `<span class="text-sky-300">I = Intermedie · W = Full Wet</span>` : ''}
                    </div>
                    <div class="grid ${startTyres.length === 5 ? 'grid-cols-5' : 'grid-cols-3'} gap-1.5">
                      ${startTyres.map(c => `
                        <button onclick="setPreRaceChoice('${sk}', 'startTyre', '${c}')" style="${getTyreButtonStyle(c, st.startTyre === c)}" class="py-1 rounded-lg text-xs font-black border transition">${c}</button>
                      `).join('')}
                    </div>
                  </div>
                `;
              })()}
            ` : ''}

            ${st.stints >= 2 ? `
              ${(() => {
                const pitTyres = (hasRainInRace || isLiveOverlay) ? ['S', 'M', 'H', 'I', 'W'] : ['S', 'M', 'H'];
                return `
                  <div class="space-y-1.5 pt-1 border-t border-f1border/60">
                    <div class="flex items-center justify-between gap-2 text-[11px] font-mono-num text-slate-200">
                      <span class="inline-flex items-center gap-1">Pit 1 al Giro <strong>${st.pit1Lap}</strong> → ${getTyreBadgeHtml(st.pit1Tyre, 'xs')}</span>
                      <div class="flex items-center gap-1">
                        <button type="button" onclick="stepPreRacePitLap('${sk}', 'pit1Lap', -1)" class="w-8 h-8 rounded-lg bg-f1card hover:bg-slate-700 border border-f1border font-black text-sm text-white flex items-center justify-center">-</button>
                        <input type="number" min="3" max="${Math.max(6, track.laps - 3)}" value="${st.pit1Lap}" onchange="setPreRaceChoice('${sk}', 'pit1Lap', this.value)" class="w-14 h-8 rounded-lg bg-f1card border border-f1border text-center font-mono-num font-black text-xs text-white focus:outline-none focus:border-sky-400" />
                        <button type="button" onclick="stepPreRacePitLap('${sk}', 'pit1Lap', 1)" class="w-8 h-8 rounded-lg bg-f1card hover:bg-slate-700 border border-f1border font-black text-sm text-white flex items-center justify-center">+</button>
                      </div>
                    </div>
                    <div class="grid ${pitTyres.length === 5 ? 'grid-cols-5' : 'grid-cols-3'} gap-1">
                      ${pitTyres.map(c => `
                        <button onclick="setPreRaceChoice('${sk}', 'pit1Tyre', '${c}')" style="${getTyreButtonStyle(c, st.pit1Tyre === c)}" class="py-1 rounded-lg text-[10px] font-black border transition">${c}</button>
                      `).join('')}
                    </div>
                  </div>
                `;
              })()}
            ` : ''}

            ${st.stints >= 3 ? `
              ${(() => {
                const pitTyres = (hasRainInRace || isLiveOverlay) ? ['S', 'M', 'H', 'I', 'W'] : ['S', 'M', 'H'];
                return `
                  <div class="space-y-1.5 pt-1 border-t border-f1border/60">
                    <div class="flex items-center justify-between gap-2 text-[11px] font-mono-num text-slate-200">
                      <span class="inline-flex items-center gap-1">Pit 2 al Giro <strong>${st.pit2Lap}</strong> → ${getTyreBadgeHtml(st.pit2Tyre, 'xs')}</span>
                      <div class="flex items-center gap-1">
                        <button type="button" onclick="stepPreRacePitLap('${sk}', 'pit2Lap', -1)" class="w-8 h-8 rounded-lg bg-f1card hover:bg-slate-700 border border-f1border font-black text-sm text-white flex items-center justify-center">-</button>
                        <input type="number" min="${Math.min(track.laps - 2, st.pit1Lap + 3)}" max="${Math.max(8, track.laps - 2)}" value="${st.pit2Lap}" onchange="setPreRaceChoice('${sk}', 'pit2Lap', this.value)" class="w-14 h-8 rounded-lg bg-f1card border border-f1border text-center font-mono-num font-black text-xs text-white focus:outline-none focus:border-emerald-400" />
                        <button type="button" onclick="stepPreRacePitLap('${sk}', 'pit2Lap', 1)" class="w-8 h-8 rounded-lg bg-f1card hover:bg-slate-700 border border-f1border font-black text-sm text-white flex items-center justify-center">+</button>
                      </div>
                    </div>
                    <div class="grid ${pitTyres.length === 5 ? 'grid-cols-5' : 'grid-cols-3'} gap-1">
                      ${pitTyres.map(c => `
                        <button onclick="setPreRaceChoice('${sk}', 'pit2Tyre', '${c}')" style="${getTyreButtonStyle(c, st.pit2Tyre === c)}" class="py-1 rounded-lg text-[10px] font-black border transition">${c}</button>
                      `).join('')}
                    </div>
                  </div>
                `;
              })()}
            ` : ''}
          </div>
        `;
      }).join('')}

      ${isLiveOverlay ? `
        <button onclick="toggleLiveRaceStrategyModal(false)" class="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-black text-xs text-white">
          ✅ APPLICA STRATEGIA E RIPRENDI GARA
        </button>
      ` : (() => {
        const raceGate = typeof getWeekendSessionDateGate === 'function'
          ? getWeekendSessionDateGate(gameState.weekend)
          : { isLocked: false };
        if (raceGate.isLocked) {
          return `
            <div class="space-y-2">
              <div class="bg-amber-950/50 border border-amber-500/60 rounded-xl p-2.5 text-[11px] text-amber-200 font-bold text-center">
                🔒 Gran Premio disponibile da ${raceGate.shortDateLabel} (${raceGate.requiredDateLabel})
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button disabled class="w-full py-3 rounded-xl bg-slate-800 border border-f1border text-slate-500 font-black text-xs cursor-not-allowed">
                  🔒 Disponibile da ${raceGate.shortDateLabel}
                </button>
                <button type="button" onclick="advanceWeekendToSessionDate('${raceGate.requiredDate}')" class="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-lg">
                  ⏭ Avanza al giorno della sessione (${raceGate.shortDateLabel})
                </button>
              </div>
            </div>
          `;
        }
        return `
          <button onclick="startLiveRace()" class="w-full py-3 rounded-xl bg-f1red hover:bg-red-600 font-black text-sm text-white shadow-lg shadow-f1red/25">
            🚦 SEMAFORI VERDI — AL VIA DEL GP!
          </button>
        `;
      })()}
    </div>
  `;
}

function renderPreSprintStrategy(w, track, uDrivers) {
  const strat = ensureSprintStrategy(track);
  const sprintLaps = getSprintLaps(track);
  const stintsInfo = getEstimatedStints(track, gameState.rules);
  const grid = w.sprintQuali?.grid || [];
  const forecastPlan = typeof ensurePreRaceWeatherPlan === 'function' ? ensurePreRaceWeatherPlan(track, true) : null;
  const isWet = typeof isWeatherPlanWetAtStart === 'function'
    ? isWeatherPlanWetAtStart(forecastPlan, !!w.sprintQuali?.isWet)
    : !!w.sprintQuali?.isWet;
  const hasSprintRain = isWet || forecastPlan?.type === 'rain_coming';
  const forecast = forecastPlan && typeof getPreRaceWeatherForecastSummary === 'function'
    ? getPreRaceWeatherForecastSummary(forecastPlan, sprintLaps, true)
    : null;

  return `
    <div class="bg-f1card border border-f1border rounded-2xl p-4 space-y-3">
      <div class="flex items-center justify-between">
        <div>
          <span class="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500 text-slate-950">⚡ PRE-SPRINT • ~100 KM</span>
          <div class="text-sm font-extrabold text-white mt-1">Assetto Gara Sprint (${sprintLaps} Giri)</div>
        </div>
        <span class="text-[10px] font-mono-num text-emerald-300 font-bold">0 Pit Obbligatori</span>
      </div>

      ${forecast ? `
        <div class="p-2.5 rounded-xl border ${forecast.borderTone} space-y-1.5">
          <div class="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider ${forecast.tone}">
            <span>🌦️ Previsione Meteo Sprint</span>
            <span class="font-mono-num text-slate-300">${sprintLaps} Giri</span>
          </div>
          <div class="grid grid-cols-3 gap-1.5 text-[10px] font-bold text-center">
            <div class="bg-f1bg/80 rounded-lg px-1.5 py-1 border border-f1border/60 text-slate-200 truncate">${forecast.startLabel}</div>
            <div class="bg-f1bg/80 rounded-lg px-1.5 py-1 border border-f1border/60 text-slate-200 truncate">${forecast.midLabel}</div>
            <div class="bg-f1bg/80 rounded-lg px-1.5 py-1 border border-f1border/60 text-slate-200 truncate">${forecast.endLabel}</div>
          </div>
          <div class="text-[11px] text-slate-200 leading-snug">${forecast.headline}</div>
        </div>
      ` : ''}

      <div class="bg-f1bg p-2.5 rounded-xl border border-f1border/80 space-y-1">
        <div class="text-[10px] text-slate-300 leading-snug">
          Gara breve e carica d'attacco: niente sosta obbligatoria e meno benzina favoriscono le auto rapide sul passo puro e Aero/PU. Punti ai primi 8 (8-1).
        </div>
        <div class="flex items-center justify-between text-[11px] font-mono-num pt-1">
          <span class="text-slate-400">Durata stimata:</span>
          <span class="inline-flex items-center gap-1 font-bold" style="color:#ff3b30;">${getTyreBadgeHtml('S', 'xs')} ${stintsInfo.S}g</span>
          <span class="inline-flex items-center gap-1 font-bold" style="color:#ffcc00;">${getTyreBadgeHtml('M', 'xs')} ${stintsInfo.M}g</span>
          <span class="inline-flex items-center gap-1 font-bold" style="color:#f2f2f7;">${getTyreBadgeHtml('H', 'xs')} ${stintsInfo.H}g</span>
        </div>
      </div>

      ${uDrivers.map((ud, idx) => {
        const sk = idx === 0 ? 'd1' : 'd2';
        const st = strat[sk];
        const gPos = grid.find(g => g.driverId === ud.id)?.gridPos || '-';
        const sprintTyres = hasSprintRain ? ['S', 'M', 'H', 'I', 'W'] : ['S', 'M', 'H'];
        return `
          <div class="bg-f1bg p-3 rounded-xl border border-f1border/70 space-y-2.5">
            <div class="flex justify-between items-center text-xs font-extrabold text-white">
              <span>${ud.name} (${ud.code})</span>
              <span class="inline-flex items-center gap-1.5 font-mono-num text-amber-300">${getTyreBadgeHtml(st.tyre, 'xs')} Griglia P${gPos}</span>
            </div>
            ${st.recommended ? `
              <div class="bg-sky-950/35 border border-sky-500/40 rounded-xl p-2.5 space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[10px] font-extrabold uppercase tracking-wider text-sky-300">💡 Consiglio ${ud.code}</span>
                  <button onclick="applyPilotRecommendedSprintStrategy('${sk}')" class="px-2 py-0.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-[10px] font-extrabold text-white shrink-0">Applica</button>
                </div>
                <div class="text-[11px] text-slate-200 leading-snug">${st.recommended.note}</div>
              </div>
            ` : ''}

            <div class="space-y-1">
              <div class="flex items-center justify-between text-[10px] text-slate-400 font-bold">
                <span>Mescola partenza Sprint:</span>
                ${hasSprintRain ? `<span class="text-sky-300">I = Intermedie · W = Full Wet</span>` : ''}
              </div>
              <div class="grid ${sprintTyres.length === 5 ? 'grid-cols-5' : 'grid-cols-3'} gap-1.5">
                ${sprintTyres.map(c => `
                  <button onclick="setPreSprintChoice('${sk}', 'tyre', '${c}')" style="${getTyreButtonStyle(c, st.tyre === c)}" class="py-1.5 rounded-lg text-xs font-black border transition">${c}</button>
                `).join('')}
              </div>
            </div>

            <div class="space-y-1">
              <div class="text-[10px] text-slate-400 font-bold">Spinta al via:</div>
              <div class="grid grid-cols-3 gap-1.5">
                ${[
                  { id: 'conserve', l: 'Risparmio' },
                  { id: 'balanced', l: 'Neutro' },
                  { id: 'push', l: 'Spingi' }
                ].map(md => `
                  <button onclick="setPreSprintChoice('${sk}', 'push', '${md.id}')" class="py-1 rounded-lg text-[10px] font-extrabold border ${st.push === md.id ? 'border-amber-400 bg-amber-500/20 text-amber-200' : 'border-f1border bg-f1card text-slate-400'}">${md.l}</button>
                `).join('')}
              </div>
            </div>
          </div>
        `;
      }).join('')}

      ${(() => {
        const sprintGate = typeof getWeekendSessionDateGate === 'function'
          ? getWeekendSessionDateGate(w)
          : { isLocked: false };
        if (sprintGate.isLocked) {
          return `
            <div class="space-y-2">
              <div class="bg-amber-950/50 border border-amber-500/60 rounded-xl p-2.5 text-[11px] text-amber-200 font-bold text-center">
                🔒 Gara Sprint disponibile da ${sprintGate.shortDateLabel} (${sprintGate.requiredDateLabel})
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button disabled class="w-full py-3 rounded-xl bg-slate-800 border border-f1border text-slate-500 font-black text-xs cursor-not-allowed">
                  🔒 Disponibile da ${sprintGate.shortDateLabel}
                </button>
                <button type="button" onclick="advanceWeekendToSessionDate('${sprintGate.requiredDate}')" class="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-lg">
                  ⏭ Avanza al giorno della sessione (${sprintGate.shortDateLabel})
                </button>
              </div>
            </div>
          `;
        }
        return `
          <button onclick="startLiveSprintRace()" class="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm shadow-lg">
            ⚡ PARTENZA GARA SPRINT (${sprintLaps} GIRI)!
          </button>
        `;
      })()}
    </div>
  `;
}

function renderPreRaceStrategy(w, track, uDrivers) {
  return renderStrategyConfiguratorBlock(track, uDrivers, false);
}

// =========================================================
// GARA LIVE FLUIDA (SPRINT LIVE & GRAN PREMIO LIVE)
// =========================================================
function renderLiveRacePhase(w, track, uDrivers, isSprint = false) {
  const race = isSprint ? w.sprintRace : w.race;
  if (!race || !Array.isArray(race.cars)) return '';
  const totalLaps = race.totalLaps || (isSprint ? getSprintLaps(track) : track.laps);
  const ordered = [...race.cars].sort((a, b) => a.pos - b.pos);
  const fixedUserCars = (uDrivers || []).map(ud => race.cars.find(c => c.driverId === ud.id)).filter(Boolean);
  const userCars = fixedUserCars.length ? fixedUserCars : race.cars.filter(c => c.isUser);
  const radar = typeof getRaceWeatherRadar === 'function'
    ? getRaceWeatherRadar(race)
    : { label: race.weather, detail: '', tone: 'text-slate-300' };

  if (!isSprint && race.strategyOpen) {
    return renderStrategyConfiguratorBlock(track, uDrivers, true);
  }

  const dots = ordered.filter(c => !c.retired).map(c => ({
    code: c.code,
    color: c.teamColor,
    isUser: c.isUser,
    inPit: c.inPit,
    pitProgress: c.inPit ? Math.max(0, Math.min(1, 1 - (c.pitTimer / (c.pitDurationBase || 21.5)))) : 0,
    trackProgress: c.distanceLaps
  }));

  const mobileTab = w.liveMobileTab === 'timing' ? 'timing' : 'pitwall';
  const raceLeader = ordered[0];
  const raceGrip = Math.round(race.trackGrip ?? (race.isWet ? 52 : 80));
  const raceWetness = Math.round(race.trackWetness ?? (race.isWet ? 45 : 0));
  const fl = race.fastestLap;

  // Controllo possibilità Ordini di Scuderia live
  const activeUserCars = userCars.filter(c => !c.retired && !c.inPit).sort((a, b) => b.distanceLaps - a.distanceLaps);
  let teamOrderHtml = '';
  if (activeUserCars.length === 2) {
    const aheadCar = activeUserCars[0];
    const behindCar = activeUserCars[1];
    const refBaseLap = typeof computeTrackBaseLapSec === 'function' ? computeTrackBaseLapSec(track) : (track.baseLap || 85);
    const gapPairSec = Math.max(0, (aheadCar.distanceLaps - behindCar.distanceLaps) * refBaseLap);
    const cooldownLeft = Math.max(0, (race.teamOrderCooldownLap || 0) - (race.currentLap || 0));
    const inRange = gapPairSec <= 3.5;
    teamOrderHtml = `
      <div class="bg-f1card border border-f1border rounded-2xl px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
        <div class="min-w-0 truncate text-slate-300 font-mono-num">
          📻 <strong class="text-white">${aheadCar.code}</strong> P${aheadCar.pos} · <strong class="text-white">${behindCar.code}</strong> P${behindCar.pos} <span class="text-slate-400">(+${gapPairSec.toFixed(1)}s)</span>
        </div>
        ${cooldownLeft > 0 ? `
          <span class="px-2.5 py-1 rounded-lg bg-slate-800 border border-f1border text-[10px] font-bold text-slate-400 shrink-0">Radio ${cooldownLeft}g</span>
        ` : (inRange ? `
          <button type="button" onclick="issueTeamOrderSwap('${aheadCar.driverId}', '${behindCar.driverId}')" class="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-black shrink-0">
            Scambia (${aheadCar.code} → ${behindCar.code})
          </button>
        ` : `
          <span class="text-[10px] text-slate-500 font-bold shrink-0">Fuori zona (&le;3.5s)</span>
        `)}
      </div>
    `;
  }

  return `
    <div class="lg:hidden bg-f1card border border-f1border rounded-2xl p-2 space-y-2 mb-3">
      <div class="grid grid-cols-2 gap-1 bg-f1bg p-1 rounded-xl">
        <button type="button" onclick="setLiveMobileTab('pitwall')" class="min-h-[40px] py-1.5 px-2 rounded-lg text-xs font-extrabold whitespace-nowrap transition ${mobileTab === 'pitwall' ? 'bg-f1red text-white' : 'text-slate-400 hover:text-white'}">
          🏎️ Muretto Box
        </button>
        <button type="button" onclick="setLiveMobileTab('timing')" class="min-h-[40px] py-1.5 px-2 rounded-lg text-xs font-extrabold whitespace-nowrap transition ${mobileTab === 'timing' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'}">
          📊 Classifica (${ordered.length})
        </button>
      </div>
      <div class="flex items-center justify-between gap-2 px-1 text-[11px] font-mono-num">
        <span id="mobile-mini-leader" class="text-slate-300 font-bold truncate">G${race.currentLap}/${totalLaps} · P1 ${raceLeader?.code || '-'}</span>
        <div class="flex items-center gap-2 shrink-0">
          ${userCars.map(uc => {
            const miniGap = uc.retired ? 'RIT' : (uc.inPit ? 'PIT' : (uc.pos === 1 ? 'P1' : `+${Number(uc.gapToLeader || 0).toFixed(1)}s`));
            const cTone = uc.retired ? 'text-slate-500' : (uc.pos <= 10 ? 'text-emerald-300' : 'text-amber-300');
            return `<span class="inline-flex items-center gap-1 font-extrabold ${cTone}">${getTyreBadgeHtml(uc.tyre, 'xs')}<span id="mobile-mini-car-${uc.driverId}">P${uc.retired ? 'R' : uc.pos} ${uc.code} ${miniGap}</span></span>`;
          }).join('<span class="text-slate-600">·</span>')}
        </div>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
      <div class="lg:col-span-7 space-y-3 ${mobileTab === 'pitwall' ? 'block' : 'hidden lg:block'}">
        <div class="bg-f1card border border-f1border rounded-2xl p-3.5 space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="text-xs font-extrabold text-white">
                ${isSprint ? '<span class="text-amber-300 font-black mr-1">⚡ SPRINT ·</span>' : ''}Giro ${race.currentLap} / ${totalLaps} · ${race.weather}
                ${race.safetyCar ? '<span class="ml-1.5 text-amber-300 font-black">· SAFETY CAR</span>' : (race.vsc ? '<span class="ml-1.5 text-amber-300 font-black">· VSC</span>' : '')}
              </div>
              <div class="text-[11px] font-bold ${radar.tone} truncate">${radar.detail}</div>
            </div>
            ${fl ? `
              <span class="px-2 py-0.5 rounded-lg bg-purple-950/70 border border-purple-500/60 text-[10px] font-mono-num font-black text-purple-200 shrink-0">🟣 ${fl.code} ${formatLapTime(fl.lapSec)}</span>
            ` : (isSprint ? `<span class="text-[10px] font-mono-num text-amber-300 font-bold shrink-0">Top 8 Punti</span>` : `<span class="text-[10px] font-mono-num text-slate-400 font-bold shrink-0">${totalLaps} Giri</span>`)}
          </div>

          <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-f1bg border border-f1border/70 text-[10px] font-mono-num">
            <span class="text-slate-300">🛣️ Grip: <strong id="race-grip-val" class="${raceGrip >= 85 ? 'text-emerald-400' : (raceGrip >= 65 ? 'text-amber-300' : 'text-sky-300')}">${raceGrip}%</strong></span>
            <span class="text-slate-300">💧 Acqua: <strong id="race-wetness-val" class="${raceWetness >= 60 ? 'text-blue-400' : (raceWetness >= 20 ? 'text-emerald-300' : 'text-slate-200')}">${raceWetness}%</strong></span>
            <span class="text-slate-400">${raceWetness >= 62 ? 'Opt: W' : (raceWetness >= 20 ? 'Opt: I' : 'Opt: Slick')}</span>
          </div>

          ${renderLiveTrackMapSvg(track, dots)}

          <div class="flex items-center justify-between gap-1">
            <div class="flex gap-1">
              ${[
                { s: 0, l: '⏸ Pausa' },
                { s: 1, l: 'x1' },
                { s: 2, l: 'x2' },
                { s: 4, l: 'x4' },
                { s: 8, l: 'x8' }
              ].map(btn => {
                const isAct = (btn.s === 0 && race.paused) || (!race.paused && race.speed === btn.s);
                return `<button onclick="setLiveRaceSpeed(${btn.s})" class="px-2.5 py-1.5 rounded-lg text-[11px] font-mono-num font-extrabold ${isAct ? 'bg-f1red text-white' : 'bg-f1bg text-slate-300 border border-f1border'}">${btn.l}</button>`;
              }).join('')}
            </div>
            <span class="text-[10px] font-mono-num text-slate-400">${race.paused ? 'IN PAUSA' : `VELOCITÀ x${race.speed}`}</span>
          </div>

          <button type="button" onclick="toggleLiveEventsLog()" class="w-full text-left text-[11px] bg-f1bg hover:bg-slate-800/70 px-2.5 py-1.5 rounded-xl border border-f1border/70 text-slate-300 transition">
            <div class="flex items-center justify-between gap-2">
              <span class="truncate">${race.events[0] || ''}</span>
              <span class="text-[10px] font-bold text-sky-300 shrink-0">${race.eventsExpanded ? '▲ Chiudi' : `▼ Log (${race.events.length})`}</span>
            </div>
            ${race.eventsExpanded ? `
              <div class="mt-2 pt-2 border-t border-f1border/60 space-y-1 max-h-36 overflow-y-auto no-scrollbar">
                ${race.events.slice(1, 9).map(ev => `<div class="text-[10px] text-slate-400">${ev}</div>`).join('')}
              </div>
            ` : ''}
          </button>

          ${(() => {
            const radios = Array.isArray(race.teamRadio) ? race.teamRadio : [];
            const latestRadio = radios[0] || null;
            const toneCls = latestRadio
              ? (latestRadio.tone === 'rose' ? 'border-rose-500/60 bg-rose-950/20'
                : (latestRadio.tone === 'amber' ? 'border-amber-500/60 bg-amber-950/20'
                : (latestRadio.tone === 'emerald' ? 'border-emerald-500/60 bg-emerald-950/20'
                : (latestRadio.tone === 'purple' ? 'border-purple-500/60 bg-purple-950/20'
                : 'border-sky-500/50 bg-sky-950/20'))))
              : 'border-f1border/70 bg-f1bg';
            return `
              <button type="button" onclick="toggleLiveTeamRadioLog()" class="w-full text-left px-2.5 py-2 rounded-xl border ${toneCls} transition">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-1.5 min-w-0">
                    <span class="text-[10px] font-black uppercase tracking-wider text-sky-300 shrink-0">📻 TEAM RADIO</span>
                    ${latestRadio ? `<span class="text-[10px] font-mono-num font-extrabold text-amber-300 shrink-0">G${latestRadio.lap} · ${latestRadio.senderLabel}</span>` : ''}
                  </div>
                  <span class="text-[10px] font-bold text-slate-400 shrink-0">${radios.length > 0 ? (race.radioExpanded ? '▲' : `Storico (${radios.length})`) : 'Standby'}</span>
                </div>
                <div class="text-[11px] font-semibold ${latestRadio ? 'text-white mt-0.5' : 'text-slate-500 mt-0.5'}">
                  ${latestRadio ? `"${latestRadio.text}"` : 'Canale box attivo: riceverai comunicazioni su graining, pioggia e undercut.'}
                </div>
                ${race.radioExpanded && radios.length > 1 ? `
                  <div class="mt-2 pt-1.5 border-t border-f1border/50 space-y-1 max-h-28 overflow-y-auto no-scrollbar">
                    ${radios.slice(1, 6).map(r => `
                      <div class="text-[10px] text-slate-300"><span class="font-mono-num font-bold text-sky-300">G${r.lap} ${r.senderLabel}:</span> "${r.text}"</div>
                    `).join('')}
                  </div>
                ` : ''}
              </button>
            `;
          })()}
        </div>

        ${teamOrderHtml}

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-2.5">
          ${userCars.map(uc => {
            const wearPct = Math.round(uc.tyreWear || 0);
            const lifePct = Math.max(0, 100 - wearPct);
            const wearBarColor = wearPct >= 75 ? 'bg-red-500' : (wearPct >= 48 ? 'bg-amber-400' : 'bg-emerald-400');
            const wearTextColor = wearPct >= 75 ? 'text-red-400 font-black' : (wearPct >= 48 ? 'text-amber-300' : 'text-emerald-400');
            const compObj = TYRE_COMPOUNDS[uc.tyre] || TYRE_COMPOUNDS.M;
            const weatherMismatch = (compObj.wet === 0 && raceWetness >= 22)
              || (compObj.wet === 1 && (raceWetness < 12 || raceWetness >= 68))
              || (compObj.wet === 2 && raceWetness < 45);
            const nextPit = !isSprint && typeof getCarNextScheduledPit === 'function'
              ? getCarNextScheduledPit(uc, totalLaps)
              : { active: false };
            const nextComp = uc.forcePitCompound || (nextPit.active ? nextPit.compound : null) || race.userPitCompounds?.[uc.driverId] || (race.isWet ? 'I' : (isSprint ? 'S' : 'H'));
            const stintsSegs = !isSprint && typeof buildCarStintTimeline === 'function'
              ? buildCarStintTimeline(uc, race)
              : [];
            const curPct = Math.min(100, Math.max(0, ((uc.distanceLaps || 0) / Math.max(1, totalLaps)) * 100));
            const pitWin = !isSprint && typeof computeIdealPitWindowForCar === 'function'
              ? computeIdealPitWindowForCar(uc, race, track)
              : { active: false, label: '' };
            const radarAlerts = typeof computeLiveUndercutRadar === 'function'
              ? computeLiveUndercutRadar(uc, race, track)
              : [];
            const winStartPct = pitWin.active && !pitWin.toEnd ? Math.max(0, Math.min(97, ((pitWin.startLap || 1) / Math.max(1, totalLaps)) * 100)) : 0;
            const winEndPct = pitWin.active && !pitWin.toEnd ? Math.max(winStartPct + 2.5, Math.min(100, ((pitWin.endLap || 2) / Math.max(1, totalLaps)) * 100)) : 0;
            const usedSoFar = [...(uc.completedStints || []).map(s => s.compound), uc.tyre];
            const compoundRule = !isSprint && typeof checkTwoCompoundRuleCompliance === 'function'
              ? checkTwoCompoundRuleCompliance(usedSoFar)
              : { compliant: true };
            const needsSecondCompoundWarn = !isSprint && !uc.retired && !compoundRule.compliant && race.currentLap >= Math.max(1, totalLaps - 14);
            const carWear = typeof getDriverCarWearState === 'function' ? getDriverCarWearState(uc.driverId) : { carNum: 1, maxWear: 0, puWear: 0, chassisWear: 0 };
            const pitTimeTag = uc.lastPitStopSec
              ? `<span class="text-[10px] font-mono-num font-bold ${uc.lastPitOutcome === 'fast' ? 'text-purple-300' : (uc.lastPitOutcome === 'error' ? 'text-red-400' : 'text-slate-400')}">· Box ${Number(uc.lastPitStopSec).toFixed(2)}s</span>`
              : '';

            return `
              <div class="bg-f1card border ${weatherMismatch || needsSecondCompoundWarn ? 'border-red-500/80' : 'border-f1border'} rounded-2xl p-3 space-y-2">
                <div class="flex items-center justify-between text-xs gap-2">
                  <span class="font-extrabold text-white truncate">P${uc.pos} · <span class="text-sky-300 font-mono-num">A#${carWear.carNum || 1}</span> · ${uc.name} ${pitTimeTag}</span>
                  <div class="flex items-center gap-1.5 shrink-0">
                    ${getTyreBadgeHtml(uc.tyre, 'sm')}
                    <span id="car-wear-text-${uc.driverId}" class="font-mono-num ${wearTextColor}">Usura ${wearPct}% (Vita ${lifePct}%)${!isSprint ? ` · Pit ${uc.pitStops}/${uc.plannedStops}` : ''}</span>
                  </div>
                </div>
                ${Array.isArray(uc.lastSectors) && uc.lastSectors.length === 3 ? `
                  <div id="car-sectors-${uc.driverId}" class="flex items-center justify-between text-[10px] font-mono-num bg-f1bg/80 px-2 py-1 rounded-lg border border-f1border/60 text-slate-300">
                    <span><strong class="text-sky-300">S1</strong> ${uc.lastSectors[0].toFixed(2)}s</span>
                    <span><strong class="text-amber-300">S2</strong> ${uc.lastSectors[1].toFixed(2)}s</span>
                    <span><strong class="text-purple-300">S3</strong> ${uc.lastSectors[2].toFixed(2)}s</span>
                  </div>
                ` : ''}
                ${weatherMismatch ? `
                  <div class="text-[10px] font-bold text-red-400 flex items-center gap-1">⚠️ Gomma ${getTyreBadgeHtml(uc.tyre, 'xs')} inadatta al meteo attuale (${race.weather}): rientra ai box!</div>
                ` : (needsSecondCompoundWarn ? `
                  <div class="text-[10px] font-bold text-red-400">⚠️ Regola FIA: devi ancora montare una seconda mescola diversa!</div>
                ` : (wearPct >= 75 ? `
                  <div class="text-[10px] font-bold text-amber-300">⚠️ Usura critica (${wearPct}%): calo netto sul ritmo!</div>
                ` : (carWear.maxWear >= 70 ? `
                  <div class="text-[10px] font-bold text-amber-300">⚠️ Componenti auto usurati (PU ${carWear.powerUnitWear ?? carWear.puWear}% · Cambio ${carWear.gearboxWear ?? carWear.chassisWear}% · Elettr. ${carWear.electronicsWear ?? 0}%)</div>
                ` : '')))}
                <div class="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div id="car-wear-bar-${uc.driverId}" class="h-full transition-all ${wearBarColor}" style="width:${lifePct}%"></div>
                </div>

                ${!isSprint ? `
                  <div class="bg-f1bg/90 border border-f1border/70 rounded-xl p-2 space-y-1.5">
                    <div class="flex items-center justify-between gap-2 text-[11px] font-mono-num">
                      ${nextPit.active ? (
                        nextPit.forced ? `
                          <span class="font-extrabold text-amber-300 inline-flex items-center gap-1">🔧 Rientra a fine giro → ${getTyreBadgeHtml(nextPit.compound, 'xs')}</span>
                          <button type="button" onclick="cancelUserPitOrder('${uc.driverId}')" class="px-2 py-0.5 rounded bg-red-950/80 border border-red-500/60 text-[10px] font-extrabold text-red-200">Annulla</button>
                        ` : `
                          <span class="text-slate-200 truncate inline-flex items-center gap-1">
                            Prossimo Pit: <strong class="text-amber-300">G${nextPit.lap}</strong> → ${getTyreBadgeHtml(nextPit.compound, 'xs')} <span class="text-slate-400">(tra ${nextPit.lapsLeft}g)</span>
                          </span>
                          <div class="flex items-center gap-1 shrink-0">
                            <button type="button" onclick="shiftUserLivePitLap('${uc.driverId}', -1)" class="px-1.5 py-0.5 rounded bg-f1card hover:bg-slate-700 border border-f1border text-[10px] font-black text-white">-1G</button>
                            <button type="button" onclick="shiftUserLivePitLap('${uc.driverId}', 1)" class="px-1.5 py-0.5 rounded bg-f1card hover:bg-slate-700 border border-f1border text-[10px] font-black text-white">+1G</button>
                            <button type="button" onclick="skipNextLivePit('${uc.driverId}')" title="Annulla sosta prevista" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-red-950 border border-f1border text-[10px] font-bold text-slate-300">Salta</button>
                          </div>
                        `
                      ) : `
                        <span class="text-slate-400">Ultimo stint · 0 pit previsti</span>
                        <button type="button" onclick="addExtraLivePit('${uc.driverId}')" class="px-2 py-0.5 rounded bg-sky-700 hover:bg-sky-600 text-[10px] font-extrabold text-white shrink-0">+ Pit</button>
                      `}
                    </div>

                    <div class="flex items-center justify-between text-[10px] font-mono-num">
                      <span class="text-slate-400">🎯 Finestra Pit Ideale:</span>
                      <span id="car-pitwin-${uc.driverId}" class="font-bold ${pitWin.urgent || pitWin.overdue ? 'text-rose-300' : (pitWin.inWindow || pitWin.scBonus ? 'text-emerald-300' : 'text-sky-300')}">${pitWin.label || '-'}</span>
                    </div>

                    <div class="relative w-full h-4 rounded-lg bg-slate-900 overflow-hidden flex border border-f1border/60">
                      ${stintsSegs.map(seg => {
                        const spanLaps = Math.max(1, seg.endLap - seg.startLap);
                        const wPct = (spanLaps / Math.max(1, totalLaps)) * 100;
                        const cMeta = TYRE_COMPOUNDS[seg.compound] || TYRE_COMPOUNDS.M;
                        const dimCls = seg.status === 'done' ? 'opacity-45' : (seg.status === 'planned' ? 'opacity-80' : 'opacity-100');
                        return `
                          <div class="h-full flex items-center justify-center border-r border-black/40 last:border-r-0 ${dimCls}" style="width:${wPct.toFixed(1)}%; background:${cMeta.color}; color:${cMeta.text};">
                            <span class="text-[9px] font-mono-num font-black truncate px-0.5">${seg.compound}${wPct >= 16 ? `·G${seg.endLap}` : ''}</span>
                          </div>
                        `;
                      }).join('')}
                      ${pitWin.active && !pitWin.toEnd ? `
                        <div class="absolute top-0 bottom-0 border-x-2 border-emerald-300/90 bg-emerald-400/25 pointer-events-none" style="left:${winStartPct.toFixed(1)}%; width:${(winEndPct - winStartPct).toFixed(1)}%;" title="Finestra Pit Ideale (${pitWin.startLap}–${pitWin.endLap})"></div>
                      ` : ''}
                      <div id="car-timeline-pos-${uc.driverId}" class="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_4px_#fff]" style="left:${curPct.toFixed(1)}%"></div>
                    </div>
                  </div>
                ` : ''}

                <div id="car-tactics-${uc.driverId}" class="flex flex-wrap items-center gap-1">
                  ${radarAlerts.length
                    ? radarAlerts.map(a => {
                        const cls = a.tone === 'emerald'
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : (a.tone === 'rose'
                            ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                            : (a.tone === 'amber'
                              ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                              : (a.tone === 'sky' ? 'bg-sky-500/15 border-sky-500/40 text-sky-300' : 'bg-slate-800/80 border-slate-700 text-slate-300')));
                        return `<span class="px-2 py-0.5 rounded border text-[10px] font-bold ${cls}">${a.text}</span>`;
                      }).join('')
                    : `<span class="text-[10px] text-slate-500">Nessun rivale diretto entro ±3.0s</span>`}
                </div>

                <div class="grid grid-cols-3 gap-1.5">
                  <button onclick="setLiveCarPush('${uc.driverId}', 'conserve')" class="py-1.5 rounded-lg text-[10px] font-bold ${uc.pushMode === 'conserve' ? 'bg-sky-600 text-white' : 'bg-f1bg text-slate-400'}">Risparmio</button>
                  <button onclick="setLiveCarPush('${uc.driverId}', 'balanced')" class="py-1.5 rounded-lg text-[10px] font-bold ${uc.pushMode === 'balanced' ? 'bg-slate-600 text-white' : 'bg-f1bg text-slate-400'}">Neutro</button>
                  <button onclick="setLiveCarPush('${uc.driverId}', 'push')" class="py-1.5 rounded-lg text-[10px] font-bold ${uc.pushMode === 'push' ? 'bg-f1red text-white' : 'bg-f1bg text-slate-400'}">Spingi</button>
                </div>
                <div class="flex items-center gap-1.5 pt-0.5">
                  <div class="flex gap-1 flex-1">
                    ${['S', 'M', 'H', 'I', 'W'].map(c => `
                      <button onclick="setUserNextPitCompound('${uc.driverId}', '${c}')" style="${getTyreButtonStyle(c, nextComp === c)}" class="flex-1 py-1.5 rounded-lg text-[10px] font-black border transition">${c}</button>
                    `).join('')}
                  </div>
                  ${uc.forcePitCompound ? `
                    <button onclick="cancelUserPitOrder('${uc.driverId}')" class="px-2.5 py-1.5 rounded-lg text-[10px] font-extrabold bg-red-950/80 border border-red-500/60 text-red-200 shrink-0 inline-flex items-center gap-1">
                      <span>Annulla</span> ${getTyreBadgeHtml(uc.forcePitCompound, 'xs')}
                    </button>
                  ` : `
                    <button onclick="pitUserCarNow('${uc.driverId}')" class="px-2.5 py-1.5 rounded-lg text-[10px] font-extrabold bg-amber-500 hover:bg-amber-400 text-slate-950 shrink-0 inline-flex items-center gap-1">
                      <span>Box Ora</span> ${getTyreBadgeHtml(nextComp, 'xs')}
                    </button>
                  `}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="lg:col-span-5 bg-f1card border border-f1border rounded-2xl p-3 space-y-1.5 ${mobileTab === 'timing' ? 'block' : 'hidden lg:block'}">
        <div class="flex justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400 pb-0.5">
          <span>Live Timing & Distacchi</span>
          <span>Gomma · Gap</span>
        </div>
        ${ordered.map(c => {
          const gapText = c.retired
            ? 'RIT'
            : (c.inPit ? 'IN PIT' : (c.pos === 1 ? 'LEADER' : `+${Number(c.gapToLeader || 0).toFixed(1)}s`));
          const isFl = fl && fl.driverId === c.driverId;
          return `
            <div class="flex items-center justify-between text-xs bg-f1bg px-2.5 py-1.5 rounded-lg ${c.isUser ? 'border border-f1red/70' : (isFl ? 'border border-purple-500/60' : '')}">
              <div class="flex items-center gap-2 min-w-0">
                <span class="font-mono-num font-black w-5 text-slate-400">${c.retired ? 'R' : c.pos}</span>
                <span class="w-2 h-2 rounded-full shrink-0" style="background:${c.teamColor}"></span>
                <span class="font-bold text-white truncate">${c.name}</span>
                ${isFl ? '<span class="px-1 py-0.5 rounded bg-purple-600/80 text-[9px] font-black text-white shrink-0">GV</span>' : ''}
              </div>
              <div class="flex items-center gap-2 font-mono-num text-[11px] text-slate-300 shrink-0">
                ${getTyreBadgeHtml(c.tyre, 'sm')}
                <span id="live-gap-${c.driverId}" class="${isFl ? 'text-purple-300 font-bold' : 'text-sky-300'} w-14 text-right">${gapText}</span>
              </div>
            </div>
          `;
        }).join('')}
        <button type="button" onclick="setLiveMobileTab('pitwall', true)" class="lg:hidden w-full mt-2 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-f1border text-xs font-extrabold text-white">
          ← Torna al Muretto Box
        </button>
      </div>
    </div>
  `;
}

function openHighlightsModal(kind = 'race') {
  if (!gameState?.weekend) return;
  const w = gameState.weekend;
  const res = kind === 'sprint' ? w.sprintResults : w.results;
  if (!res) return;
  if (window.__highlightsAutoTimer) {
    clearInterval(window.__highlightsAutoTimer);
    window.__highlightsAutoTimer = null;
  }
  openModal('race_highlights', { kind, slide: 0, autoPlay: true });
  window.__highlightsAutoTimer = setInterval(() => {
    if (!uiModal || uiModal.type !== 'race_highlights' || !uiModal.autoPlay) {
      clearInterval(window.__highlightsAutoTimer);
      window.__highlightsAutoTimer = null;
      return;
    }
    uiModal.slide = ((uiModal.slide || 0) + 1) % 4;
    renderApp();
  }, 4200);
}

function setHighlightsSlide(idx) {
  if (!uiModal || uiModal.type !== 'race_highlights') return;
  uiModal.slide = ((idx % 4) + 4) % 4;
  renderApp();
}

function toggleHighlightsAutoPlay() {
  if (!uiModal || uiModal.type !== 'race_highlights') return;
  uiModal.autoPlay = !uiModal.autoPlay;
  if (window.__highlightsAutoTimer) {
    clearInterval(window.__highlightsAutoTimer);
    window.__highlightsAutoTimer = null;
  }
  if (uiModal.autoPlay) {
    window.__highlightsAutoTimer = setInterval(() => {
      if (!uiModal || uiModal.type !== 'race_highlights' || !uiModal.autoPlay) {
        clearInterval(window.__highlightsAutoTimer);
        window.__highlightsAutoTimer = null;
        return;
      }
      uiModal.slide = ((uiModal.slide || 0) + 1) % 4;
      renderApp();
    }, 4200);
  }
  renderApp();
}

function renderPodiumHighlightsStrip(res, kind = 'race') {
  const top3 = (res?.classification || []).filter(r => typeof r.pos === 'number').slice(0, 3);
  const medals = ['🥇', '🥈', '🥉'];
  if (!top3.length) return '';
  return `
    <div class="bg-f1bg border border-f1border rounded-xl p-3 space-y-2.5 fm-anim-slide-up">
      <div class="flex items-center justify-between gap-2">
        <span class="text-[10px] font-black uppercase tracking-wider text-amber-300">🏆 Podio & Highlights ${kind === 'sprint' ? 'Sprint' : 'GP'}</span>
        <button type="button" onclick="openHighlightsModal('${kind}')" class="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-[10px] font-black text-white fm-anim-stamp">
          🎬 Replay Highlights
        </button>
      </div>
      <div class="grid grid-cols-3 gap-1.5">
        ${top3.map((r, i) => {
          const delta = (r.gridPos || r.pos) - r.pos;
          const deltaBadge = delta > 0 ? `<span class="text-emerald-400">+${delta}</span>` : (delta < 0 ? `<span class="text-red-400">${delta}</span>` : `<span class="text-slate-400">=</span>`);
          return `
            <div class="bg-f1card border ${r.isUser ? 'border-f1red' : 'border-f1border'} rounded-xl p-2 text-center space-y-0.5">
              <div class="text-xs font-black text-white">${medals[i]} P${r.pos}</div>
              <div class="text-[11px] font-extrabold text-white truncate">${r.code}</div>
              <div class="h-1 w-full rounded-full" style="background:${r.teamColor || '#e10600'}"></div>
              <div class="text-[9px] font-mono-num text-slate-400">Griglia P${r.gridPos || r.pos} · ${deltaBadge}</div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function renderSprintSummaryPhase(w) {
  const res = w.sprintResults;
  if (!res) return '';
  const fl = res.fastestLap;
  const fp = res.fastestPitStop;
  return `
    <div class="bg-f1card border border-f1border rounded-2xl p-4 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <div>
          <div class="text-xs font-extrabold uppercase tracking-wider text-amber-300">⚡ Ordine d'Arrivo Sprint • ${res.trackName}</div>
          <div class="text-xs font-mono-num text-emerald-300">Punti Sprint assegnati (Top 8)${res.sprintIncome > 0 ? ` • Bonus +€${Number(res.sprintIncome).toFixed(1)}M` : ''}</div>
          ${fl ? `<div class="text-[11px] font-mono-num text-purple-300 font-bold mt-0.5">🟣 Giro Veloce: ${fl.name} (${formatLapTime(fl.lapSec)} · G${fl.lap})</div>` : ''}
          ${fp ? `<div class="text-[11px] font-mono-num text-sky-300 font-bold mt-0.5">⚡ Pit Stop più veloce: ${fp.code} (${fp.teamName}) · ${fp.stopSec.toFixed(2)}s</div>` : ''}
        </div>
      </div>
      ${renderPodiumHighlightsStrip(res, 'sprint')}
      <div class="space-y-1.5 max-h-64 overflow-y-auto no-scrollbar">
        ${res.classification.map(r => {
          const stintsList = (r.stints && r.stints.length) ? r.stints : (r.tyre ? [r.tyre] : []);
          const isFl = fl && fl.driverId === r.driverId;
          return `
            <div class="flex items-center justify-between text-xs bg-f1bg px-3 py-1.5 rounded-xl border ${r.isUser ? 'border-f1red' : (isFl ? 'border-purple-500/60' : 'border-f1border/50')} gap-2">
              <div class="flex items-center gap-2 min-w-0">
                <span class="font-mono-num font-black w-6 text-slate-400 shrink-0">${r.pos}</span>
                <span class="font-extrabold text-white truncate">${r.name}</span>
                ${isFl ? `<span class="px-1.5 py-0.5 rounded bg-purple-600/80 text-[9px] font-black text-white shrink-0">🟣 GV</span>` : ''}
                <span class="text-[10px] text-slate-400 truncate hidden sm:inline">${r.teamName}</span>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <div class="flex items-center gap-0.5">${stintsList.map(st => getTyreBadgeHtml(st, 'xs')).join('')}</div>
                <span class="font-mono-num font-bold w-11 text-right ${r.pts > 0 ? 'text-amber-300' : 'text-slate-500'}">+${r.pts} pt</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
      <button onclick="continueAfterSprintSummary()" class="w-full py-3 rounded-xl bg-f1red hover:bg-red-600 font-black text-xs text-white">
        PROSEGUI ALLE QUALIFICHE GP (Q1) →
      </button>
    </div>
  `;
}

function renderRaceSummaryPhase(w) {
  const res = w.results;
  if (!res) return '';
  const fl = res.fastestLap;
  const fp = res.fastestPitStop;
  const repairs = Array.isArray(res.crashRepairs) ? res.crashRepairs : [];
  const totalRepairs = repairs.reduce((s, r) => s + Number(r.cost || 0), 0);
  return `
    <div class="bg-f1card border border-f1border rounded-2xl p-4 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <div>
          <div class="text-xs font-extrabold uppercase tracking-wider text-emerald-400">Ordine d'Arrivo • GP ${res.trackName}</div>
          <div class="text-xs font-mono-num text-amber-300">Incasso netto GP da sponsor/risultati: +€${Number(res.gpIncome || 0).toFixed(1)}M</div>
          ${fl ? `<div class="text-[11px] font-mono-num text-purple-300 font-bold mt-0.5">🟣 Giro Veloce: ${fl.name} (${formatLapTime(fl.lapSec)} · G${fl.lap})</div>` : ''}
          ${fp ? `<div class="text-[11px] font-mono-num text-sky-300 font-bold mt-0.5">⚡ Pit Stop più veloce: ${fp.code} (${fp.teamName}) · ${fp.stopSec.toFixed(2)}s</div>` : ''}
        </div>
      </div>
      ${repairs.length > 0 ? `
        <div class="bg-red-950/55 border border-red-500/50 rounded-xl p-3 space-y-1">
          <div class="flex items-center justify-between text-xs font-extrabold text-red-300">
            <span>💸 Costi Riparazioni Danni Weekend</span>
            <span class="font-mono-num">-€${totalRepairs.toFixed(1)}M (Cassa & Cap)</span>
          </div>
          ${repairs.map(rp => `
            <div class="flex items-center justify-between text-[11px] font-mono-num text-slate-200">
              <span>${rp.code} · ${rp.session} (${rp.reason})</span>
              <span class="text-red-300 font-bold">-€${Number(rp.cost).toFixed(1)}M</span>
            </div>
          `).join('')}
        </div>
      ` : ''}
      ${renderPodiumHighlightsStrip(res, 'race')}
      <div class="space-y-1.5 max-h-64 overflow-y-auto no-scrollbar">
        ${res.classification.map(r => {
          const stintsList = (r.stints && r.stints.length) ? r.stints : (r.tyre ? [r.tyre] : []);
          const isSq = r.pos === 'SQ';
          const isFl = !isSq && fl && fl.driverId === r.driverId;
          return `
            <div class="flex items-center justify-between text-xs bg-f1bg px-3 py-1.5 rounded-xl border ${r.isUser ? 'border-f1red' : (isFl ? 'border-purple-500/60' : 'border-f1border/50')} gap-2">
              <div class="flex items-center gap-2 min-w-0">
                <span class="font-mono-num font-black w-6 shrink-0 ${isSq ? 'text-red-400' : 'text-slate-400'}">${r.pos}</span>
                <span class="font-extrabold text-white truncate">${r.name}</span>
                ${isFl ? `<span class="px-1.5 py-0.5 rounded bg-purple-600/80 text-[9px] font-black text-white shrink-0">🟣 GV</span>` : ''}
                ${isSq ? `<span class="text-[10px] font-bold text-red-400 shrink-0">· Squalifica FIA (1 mescola)</span>` : `<span class="text-[10px] text-slate-400 truncate hidden sm:inline">${r.teamName}</span>`}
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <div class="flex items-center gap-0.5">${stintsList.map(st => getTyreBadgeHtml(st, 'xs')).join('')}</div>
                <span class="font-mono-num font-bold w-11 text-right ${isSq ? 'text-red-400' : 'text-amber-300'}">+${r.pts} pt</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
      <button onclick="continueAfterRaceSummary()" class="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-black text-xs text-white">
        PROSEGUI →
      </button>
    </div>
  `;
}

function renderWeekendView() {
  const w = gameState.weekend;
  const track = CALENDAR_2026[gameState.round - 1] || CALENDAR_2026[0];
  const uDrivers = getUserDrivers();
  const sessionGate = typeof getWeekendSessionDateGate === 'function'
    ? getWeekendSessionDateGate(w)
    : { isLocked: false, requiredDate: '', requiredDateLabel: '', shortDateLabel: '', sessionLabel: '' };

  if (w.phase === 'sprint_quali' && !w.sprintQuali && !sessionGate.isLocked) {
    initLiveQualifyingSession(true);
  }
  if (w.phase === 'quali' && !w.quali && !sessionGate.isLocked) {
    initLiveQualifyingSession(false);
  }

  const isQualiGateLocked = (w.phase === 'sprint_quali' && (!w.sprintQuali || sessionGate.isLocked))
    || (w.phase === 'quali' && (!w.quali || sessionGate.isLocked));

  const renderChronologicalLockCard = (gate) => `
    <div class="bg-f1card border border-amber-500/60 rounded-2xl p-5 space-y-3 text-center">
      <div class="text-xs font-black uppercase tracking-wider text-amber-300">🔒 Sessione Bloccata Cronologicamente</div>
      <div class="text-base font-extrabold text-white">${gate.sessionLabel} — Disponibile da ${gate.shortDateLabel}</div>
      <p class="text-xs text-slate-300">
        La data attuale della carriera è <strong>${formatCareerDateIT(gameState.currentDate || '2026-02-23')}</strong>. Questa sessione si svolge <strong>${gate.requiredDateLabel}</strong>.
      </p>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 max-w-md mx-auto">
        <button disabled class="py-2.5 px-3 rounded-xl bg-slate-800 border border-f1border text-xs font-extrabold text-slate-500 cursor-not-allowed">
          🔒 Disponibile da ${gate.shortDateLabel}
        </button>
        <button type="button" onclick="advanceWeekendToSessionDate('${gate.requiredDate}')" class="py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-xs font-black text-slate-950 shadow-lg">
          ⏭ Avanza al giorno della sessione (${gate.shortDateLabel})
        </button>
      </div>
    </div>
  `;

  return `
    <div class="p-4 space-y-3.5 pb-6">
      <div class="bg-f1card border border-f1border rounded-2xl p-3.5 flex items-center justify-between">
        <div>
          <span class="text-[10px] font-extrabold uppercase tracking-wider text-f1red">${getWeekendDayBadge(w)} • GP ${track.round}/${CALENDAR_2026.length}</span>
          <h2 class="text-base font-extrabold text-white">${track.flag} ${track.name} — ${track.circuit}</h2>
          <div class="text-[10px] font-mono-num text-slate-400">
            ${track.lengthKm ? `${track.lengthKm.toFixed(3)} km · ` : ''}${track.corners || 15} Curve · Carico ${track.downforceReq || track.downforce}/10 · DRS ${track.drsZones || 2} · Box ~${Number(track.pitLaneLossSec || 21.5).toFixed(1)}s · Sorpassi ${typeof getOvertakingDifficultyLabel === 'function' ? getOvertakingDifficultyLabel(track.overtakingDifficulty) : 'Media'}
          </div>
        </div>
        <span class="text-[10px] font-mono-num text-slate-400 shrink-0">${w.phase === 'sprint_race' || w.phase === 'sprint_strategy' ? `${getSprintLaps(track)} Giri (Sprint)` : `${track.laps} Giri`} • Usura x${Number(track.tyreWearFactor || 1).toFixed(2)}</span>
      </div>

      ${w.phase === 'fp' ? renderFpPhase(w, track, uDrivers) : ''}
      ${w.phase === 'sprint_quali' ? (isQualiGateLocked ? renderChronologicalLockCard(sessionGate) : renderLiveQualiPhase(w, track, true)) : ''}
      ${w.phase === 'sprint_strategy' ? renderPreSprintStrategy(w, track, uDrivers) : ''}
      ${w.phase === 'sprint_race' ? renderLiveRacePhase(w, track, uDrivers, true) : ''}
      ${w.phase === 'sprint_summary' ? renderSprintSummaryPhase(w) : ''}
      ${w.phase === 'quali' ? (isQualiGateLocked ? renderChronologicalLockCard(sessionGate) : renderLiveQualiPhase(w, track, false)) : ''}
      ${w.phase === 'strategy' ? renderPreRaceStrategy(w, track, uDrivers) : ''}
      ${w.phase === 'race' ? renderLiveRacePhase(w, track, uDrivers, false) : ''}
      ${w.phase === 'summary' ? renderRaceSummaryPhase(w) : ''}
    </div>
  `;
}

function renderActiveModal() {
  if (!uiModal) return '';

  if (uiModal.type === 'confirm_reset') {
    const slotLabel = typeof getActiveSaveSlot === 'function' ? getActiveSaveSlot().replace('_', ' ').toUpperCase() : 'SLOT 1';
    return `
      <div class="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" onclick="closeModal()">
        <div class="bg-f1card border border-f1border rounded-2xl p-5 max-w-sm w-full space-y-4 shadow-2xl" onclick="event.stopPropagation()">
          <div>
            <div class="text-xs font-bold uppercase tracking-wider text-red-400">Conferma Azzeramento</div>
            <h3 class="text-base font-extrabold text-white mt-1">Azzerare la carriera in ${slotLabel}?</h3>
            <p class="text-xs text-slate-400 mt-1">Tutti i progressi di questo slot verranno cancellati e tornerai alla selezione scuderia.</p>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <button type="button" onclick="closeModal()" class="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-extrabold text-slate-200">Annulla</button>
            <button type="button" onclick="resetCareer()" class="py-2.5 rounded-xl bg-f1red hover:bg-red-600 text-xs font-extrabold text-white">Azzera Slot</button>
          </div>
        </div>
      </div>
    `;
  }

  if (uiModal.type === 'saves_manager') {
    const active = getActiveSaveSlot();
    const slots = listSaveSlotsMeta();
    return `
      <div class="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" onclick="closeModal()">
        <div class="bg-f1card border border-f1border rounded-2xl p-5 max-w-md w-full space-y-3.5 shadow-2xl" onclick="event.stopPropagation()">
          <div class="flex items-center justify-between">
            <h3 class="text-base font-extrabold text-white">Gestione Salvataggi</h3>
            <button type="button" onclick="closeModal()" class="px-2.5 py-1 rounded-lg bg-slate-800 text-xs font-bold text-slate-300">Chiudi</button>
          </div>
          <div class="space-y-2">
            ${slots.map(sl => {
              const isAct = sl.slotId === active;
              return `
                <div class="bg-f1bg p-3 rounded-xl border ${isAct ? 'border-f1red' : 'border-f1border'} flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <div class="text-xs font-extrabold text-white flex items-center gap-1.5">
                      ${!sl.empty ? `<span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${sl.teamColor}"></span>` : ''}
                      <span>${sl.label}${isAct ? ' · Attivo' : ''}</span>
                    </div>
                    <div class="text-[11px] text-slate-400 font-mono-num truncate">
                      ${sl.empty ? 'Slot vuoto' : `${sl.teamName} · ${sl.season} R${sl.round} · €${sl.budget}M`}
                    </div>
                  </div>
                  <div class="flex gap-1.5 shrink-0">
                    <button type="button" onclick="switchSaveSlot('${sl.slotId}')" class="px-2.5 py-1.5 rounded-lg ${isAct ? 'bg-slate-800 text-slate-300' : 'bg-sky-600 hover:bg-sky-500 text-white'} text-[10px] font-extrabold">
                      ${isAct ? 'In uso' : (sl.empty ? 'Nuova' : 'Carica')}
                    </button>
                    ${!sl.empty ? `
                      <button type="button" onclick="deleteSaveSlot('${sl.slotId}')" class="px-2 py-1.5 rounded-lg bg-red-950/70 hover:bg-red-900 text-red-200 text-[10px] font-bold">
                        Elimina
                      </button>
                    ` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
          ${gameState ? `
            <div class="pt-2 border-t border-f1border/70 flex items-center justify-between gap-2">
              <div class="text-[11px] text-slate-400">Report bilanciamento & carriera</div>
              <button type="button" onclick="exportTelemetryReport()" class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-sky-500/40 text-sky-300 text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0">
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5 5-5M12 15V3"/></svg>
                <span>Esporta Dati</span>
              </button>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  if (uiModal.type === 'driver_detail' && gameState) {
    const drv = (gameState.drivers || []).find(d => d.id === uiModal.driverId)
      || (gameState.freeAgents || []).find(f => f.id === uiModal.driverId);
    if (!drv) return '';
    const tm = drv.teamId ? getTeam(drv.teamId) : null;
    const mood = getMoodMeta(drv.mood);
    const trait = DRIVER_TRAITS[drv.trait] || DRIVER_TRAITS.tactician;
    const roleLabel = drv.role === 'lead' ? '1a Guida' : (drv.role === 'support' ? '2a Guida' : 'Pari Livello');
    const carNum = drv.teamId && typeof getDriverAssignedCarNumber === 'function' ? getDriverAssignedCarNumber(drv.id) : null;
    return `
      <div class="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" onclick="closeModal()">
        <div class="bg-f1card border border-f1border rounded-2xl p-5 max-w-md w-full space-y-3.5 shadow-2xl" onclick="event.stopPropagation()">
          <div class="flex items-start justify-between gap-2">
            <div>
              <div class="text-[11px] font-bold uppercase tracking-wider" style="color:${tm ? tm.color : '#34d399'}">
                #${drv.number} · ${tm ? `${tm.name}${carNum ? ` · Auto #${carNum}` : ''} · ${roleLabel}` : 'Pilota Svincolato'}
              </div>
              <h3 class="text-lg font-extrabold text-white">${drv.name} (${drv.code})</h3>
              <div class="text-xs text-slate-400 font-mono-num">${drv.age} anni · Contratto ${drv.contract || 0}a · €${Number(drv.salary || 0).toFixed(1)}M/anno</div>
            </div>
            <button type="button" onclick="closeModal()" class="px-2.5 py-1 rounded-lg bg-slate-800 text-xs font-bold text-slate-300">Chiudi</button>
          </div>

          <div class="grid grid-cols-5 gap-1.5 text-center font-mono-num">
            <div class="bg-f1bg p-2 rounded-xl border border-f1border/70">
              <div class="text-[9px] text-slate-400">OVR</div>
              <div class="text-sm font-black text-white">${drv.ovr}</div>
            </div>
            <div class="bg-f1bg p-2 rounded-xl border border-f1border/70">
              <div class="text-[9px] text-slate-400">POT</div>
              <div class="text-sm font-black text-emerald-400">${drv.potential ?? drv.ovr}</div>
            </div>
            <div class="bg-f1bg p-2 rounded-xl border border-f1border/70">
              <div class="text-[9px] text-slate-400">PASSO</div>
              <div class="text-sm font-black text-sky-300">${drv.pace ?? drv.ovr}</div>
              <div class="text-[8px] text-slate-400">XP ${drv.trainingXp?.pace || 0}%</div>
            </div>
            <div class="bg-f1bg p-2 rounded-xl border border-f1border/70">
              <div class="text-[9px] text-slate-400">COST.</div>
              <div class="text-sm font-black text-white">${drv.cons ?? drv.ovr}</div>
              <div class="text-[8px] text-slate-400">XP ${drv.trainingXp?.cons || 0}%</div>
            </div>
            <div class="bg-f1bg p-2 rounded-xl border border-f1border/70">
              <div class="text-[9px] text-slate-400">GOMME</div>
              <div class="text-sm font-black text-amber-300">${drv.tyreMgmt ?? drv.ovr}</div>
              <div class="text-[8px] text-slate-400">XP ${drv.trainingXp?.tyreMgmt || 0}%</div>
            </div>
          </div>

          ${(() => {
            const mVal = typeof getDriverMorale === 'function' ? getDriverMorale(drv) : (drv.morale ?? drv.mood ?? 65);
            const mMeta = getMoodMeta(mVal);
            const fArr = Array.isArray(drv.formStreak) ? drv.formStreak : [];
            const perfTxt = (mMeta.perfBonus || 0) > 0 ? `+${mMeta.perfBonus} pt pista` : ((mMeta.perfBonus || 0) < 0 ? `${mMeta.perfBonus} pt pista` : 'neutro');
            const errTxt = (mMeta.errorRiskAdd || 0) > 0 ? ` · +${Math.round(mMeta.errorRiskAdd * 100)}% err.` : '';
            const actFocus = typeof getActiveWeeklyFocus === 'function' ? getActiveWeeklyFocus(drv) : null;
            const actFocusOpt = actFocus && typeof WEEKLY_FOCUS_OPTIONS !== 'undefined' ? WEEKLY_FOCUS_OPTIONS[actFocus] : null;
            return `
              <div class="bg-f1bg p-3 rounded-xl border border-f1border/70 space-y-2 text-xs">
                <div class="flex items-center justify-between">
                  <span class="font-bold text-white">${trait.icon} ${trait.label}</span>
                  <span class="${mMeta.color} font-semibold">${mMeta.emoji} ${mMeta.label} (${mVal}%)</span>
                </div>
                <div class="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div class="h-full transition-all ${mMeta.barColor || 'bg-sky-400'}" style="width:${mVal}%"></div>
                </div>
                <div class="flex items-center justify-between text-[10px] font-mono-num text-slate-400">
                  <span>Impatto pista: <strong class="${mMeta.color}">${perfTxt}${errTxt}</strong></span>
                  <span>OVR esatto: <strong class="text-white">${Number(drv.ovrFloat ?? drv.ovr).toFixed(2)}</strong></span>
                </div>
                ${fArr.length > 0 ? `
                  <div class="flex items-center justify-between text-[10px]">
                    <span class="text-slate-400">Ultimi 5 risultati:</span>
                    <div class="flex gap-1">
                      ${fArr.map(f => {
                        const c = f.grade === 'up' ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-300' : (f.grade === 'down' ? 'bg-red-500/25 border-red-400/50 text-red-300' : 'bg-slate-800 border-slate-600/50 text-slate-300');
                        return `<span class="px-1.5 py-0.5 rounded border font-mono-num font-bold ${c}">${f.session} P${f.pos}</span>`;
                      }).join('')}
                    </div>
                  </div>
                ` : ''}
                ${(drv.lowMoraleStreak || 0) >= 2 ? `<div class="text-[10px] font-bold text-red-400">⚠️ Serie morale critico: ${drv.lowMoraleStreak} GP consecutivi sotto 35%</div>` : ''}
                ${actFocusOpt ? `<div class="text-[10px] font-bold text-sky-300">${actFocusOpt.icon} Focus attivo: ${actFocusOpt.label}</div>` : ''}
                <div class="text-[11px] text-slate-400">${trait.desc}</div>
                ${(drv.staminaShield || 0) > 0 ? `<div class="text-[10px] font-bold text-emerald-300">🛡️ Scudo atletico attivo per il prossimo GP</div>` : ''}
                ${drv.psychShield ? `<div class="text-[10px] font-bold text-purple-300">🧠 Media Shield attivo: protezione anti-crollo morale</div>` : ''}
              </div>
            `;
          })()}

          <div class="grid grid-cols-5 gap-1.5 text-center font-mono-num text-xs">
            <div class="bg-f1bg p-2 rounded-xl border border-f1border/70">
              <div class="text-[9px] text-slate-400">PUNTI</div>
              <div class="font-black text-amber-300">${drv.points || 0}</div>
            </div>
            <div class="bg-f1bg p-2 rounded-xl border border-f1border/70">
              <div class="text-[9px] text-slate-400">VITTORIE</div>
              <div class="font-black text-white">${drv.wins || 0}</div>
            </div>
            <div class="bg-f1bg p-2 rounded-xl border border-f1border/70">
              <div class="text-[9px] text-slate-400">PODI</div>
              <div class="font-black text-emerald-400">${drv.podiums || 0}</div>
            </div>
            <div class="bg-f1bg p-2 rounded-xl border border-f1border/70">
              <div class="text-[9px] text-slate-400">G. VEL.</div>
              <div class="font-black text-purple-300">${drv.fastestLaps || 0}</div>
            </div>
            <div class="bg-f1bg p-2 rounded-xl border border-f1border/70">
              <div class="text-[9px] text-slate-400">FATICA</div>
              <div class="font-black text-sky-300">${drv.fatigue ?? 15}%</div>
            </div>
          </div>

          ${(() => {
            const crDrv = gameState.careerRecords?.drivers?.[drv.id];
            if (!crDrv) return '';
            return `
              <div class="bg-f1bg p-2.5 rounded-xl border border-f1border/70 space-y-1 text-[10px] font-mono-num">
                <div class="text-slate-400 font-sans font-bold uppercase tracking-wider text-[9px]">Carriera All-Time</div>
                <div class="grid grid-cols-5 gap-1 text-center">
                  <div><span class="text-slate-400 block">Gare</span><strong class="text-white">${crDrv.races || 0}</strong></div>
                  <div><span class="text-slate-400 block">Pole</span><strong class="text-sky-300">${crDrv.poles || 0}</strong></div>
                  <div><span class="text-slate-400 block">Vittorie</span><strong class="text-amber-300">${crDrv.wins || 0}</strong></div>
                  <div><span class="text-slate-400 block">Podi</span><strong class="text-emerald-400">${crDrv.podiums || 0}</strong></div>
                  <div><span class="text-slate-400 block">Best</span><strong class="text-purple-300">${crDrv.bestFinish < 99 ? `P${crDrv.bestFinish}` : '-'}</strong></div>
                </div>
              </div>
            `;
          })()}
        </div>
      </div>
    `;
  }

  if (uiModal.type === 'staff_market' && gameState) {
    ensureMarketAndAiDefaults();
    const role = uiModal.role === 'raceEngineer' ? 'raceEngineer' : 'headAero';
    const roleMeta = (typeof STAFF_ROLES !== 'undefined' && STAFF_ROLES[role]) ? STAFF_ROLES[role] : { icon: '👔', label: role, desc: '' };
    const uTeam = getUserTeam();
    const curStaff = typeof getTeamStaffMember === 'function' ? getTeamStaffMember(uTeam, role) : { name: '-', rating: 80, specialty: '' };
    const candidates = (gameState.staffMarket || [])
      .filter(c => c.role === role)
      .sort((a, b) => (b.rating || 80) - (a.rating || 80));

    return `
      <div class="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" onclick="closeModal()">
        <div class="bg-f1card border border-f1border rounded-2xl p-5 max-w-lg w-full space-y-3.5 shadow-2xl max-h-[85vh] flex flex-col" onclick="event.stopPropagation()">
          <div class="flex items-start justify-between gap-2 shrink-0">
            <div>
              <span class="text-[10px] font-bold uppercase tracking-wider text-sky-300">Mercato Tecnici F1 · Budget Fuori Cap</span>
              <h3 class="text-base font-extrabold text-white">${roleMeta.icon} ${roleMeta.label}</h3>
              <div class="text-[11px] text-slate-400">${roleMeta.desc}</div>
            </div>
            <button type="button" onclick="closeModal()" class="px-2.5 py-1 rounded-lg bg-slate-800 text-xs font-bold text-slate-300 shrink-0">Chiudi</button>
          </div>

          <div class="grid grid-cols-2 gap-1.5 bg-f1bg p-1 rounded-xl border border-f1border shrink-0">
            <button type="button" onclick="openStaffMarketModal('headAero')" class="py-1.5 rounded-lg text-[11px] font-extrabold ${role === 'headAero' ? 'bg-f1red text-white' : 'text-slate-400'}">🛫 Capo Aerodinamico</button>
            <button type="button" onclick="openStaffMarketModal('raceEngineer')" class="py-1.5 rounded-lg text-[11px] font-extrabold ${role === 'raceEngineer' ? 'bg-sky-600 text-white' : 'text-slate-400'}">🎧 Ingegnere di Pista</button>
          </div>

          <div class="bg-f1bg px-3 py-2 rounded-xl border border-f1border/70 flex items-center justify-between text-xs shrink-0">
            <div>
              <span class="text-slate-400 text-[10px] block">In carica ora in ${uTeam?.short || 'Team'}</span>
              <strong class="text-white">${curStaff.name}</strong> <span class="text-slate-400 text-[10px]">· ${curStaff.specialty || ''}</span>
            </div>
            <span class="font-mono-num font-black text-amber-300">${curStaff.rating}/99</span>
          </div>

          <div class="space-y-2 overflow-y-auto no-scrollbar pr-1">
            ${candidates.length === 0 ? `
              <div class="text-xs text-slate-400 text-center py-4">Nessun altro tecnico disponibile per questo ruolo al momento.</div>
            ` : candidates.map(c => {
              const cost = Number(c.hireCost || 4.5).toFixed(1);
              const diff = (c.rating || 80) - (curStaff.rating || 80);
              return `
                <div class="bg-f1bg border border-f1border/80 rounded-xl p-3 flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <div class="text-xs font-extrabold text-white truncate">${c.name}</div>
                    <div class="text-[10px] text-slate-400 truncate">${c.specialty || 'Specialista F1'} · <span class="font-mono-num ${diff > 0 ? 'text-emerald-400' : (diff < 0 ? 'text-rose-400' : 'text-slate-400')}">${diff > 0 ? `+${diff}` : diff} vs attuale</span></div>
                  </div>
                  <div class="flex items-center gap-2 shrink-0">
                    <span class="font-mono-num font-black text-sm text-amber-300">${c.rating}</span>
                    <button type="button" onclick="hireStaffCandidate('${c.id}')" class="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-extrabold">
                      Ingaggia (-€${cost}M)
                    </button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  }

  if (uiModal.type === 'deal_announcement') {
    const tColor = uiModal.teamColor || '#e10600';
    const isPre = !!uiModal.isPreAgreement;
    const terms = uiModal.terms || [];
    return `
      <div class="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4" onclick="closeModal()">
        <div class="bg-f1card border border-f1border rounded-2xl max-w-md w-full overflow-hidden shadow-2xl fm-anim-slide-up" onclick="event.stopPropagation()">
          <div class="relative h-24 px-5 flex items-center justify-between overflow-hidden" style="background: linear-gradient(135deg, ${tColor}dd 0%, #0b0e14 85%);">
            <div class="fm-anim-sweep absolute inset-0 w-1/2 bg-white/15 pointer-events-none"></div>
            <div class="relative z-10 min-w-0">
              <div class="inline-block px-2 py-0.5 rounded bg-black/50 border border-white/25 text-[9px] font-black uppercase tracking-widest text-white mb-1 fm-anim-stamp">
                ${uiModal.badge || (isPre ? 'PRE-ACCORDO' : 'UFFICIALE')}
              </div>
              <div class="text-xs font-bold text-white/90 truncate">${uiModal.teamName || ''}</div>
            </div>
            <div class="relative z-10 text-right font-mono-num shrink-0 fm-anim-stamp">
              <div class="text-2xl font-black text-white leading-none">${uiModal.driverCode || 'F1'}</div>
              <div class="text-[10px] font-extrabold text-amber-300">OVR ${uiModal.driverOvr || '-'}</div>
            </div>
          </div>

          <div class="p-5 space-y-4">
            <div>
              <h3 class="text-lg font-extrabold text-white leading-tight">${uiModal.headline || uiModal.driverName || ''}</h3>
              <p class="text-xs text-slate-300 mt-1">${uiModal.subline || ''}</p>
            </div>

            ${terms.length > 0 ? `
              <div class="grid grid-cols-3 gap-2 font-mono-num text-center">
                ${terms.map(t => `
                  <div class="bg-f1bg p-2.5 rounded-xl border border-f1border/80">
                    <div class="text-[9px] text-slate-400 uppercase">${t.label}</div>
                    <div class="text-xs font-black text-white mt-0.5 truncate">${t.val}</div>
                  </div>
                `).join('')}
              </div>
            ` : ''}

            <button type="button" onclick="closeModal()" class="w-full py-3 rounded-xl font-black text-xs text-white" style="background:${tColor};">
              CONTINUA →
            </button>
          </div>
        </div>
      </div>
    `;
  }

  if (uiModal.type === 'race_highlights' && gameState?.weekend) {
    const w = gameState.weekend;
    const res = uiModal.kind === 'sprint' ? w.sprintResults : w.results;
    const hl = res?.highlights || {};
    const slide = uiModal.slide || 0;
    const slideTitles = ['🏆 Il Podio', '🏎️ Bilancio Scuderia', '⚡ Premi Telemetria', '🎙️ Momenti Chiave'];
    const medals = ['🥇', '🥈', '🥉'];

    let slideBody = '';
    if (slide === 0) {
      const pod = hl.podium || [];
      slideBody = `
        <div class="space-y-2 fm-anim-slide-up">
          ${pod.map((p, i) => {
            const dStr = p.delta > 0 ? `+${p.delta} pos` : (p.delta < 0 ? `${p.delta} pos` : 'Pos. confermata');
            return `
              <div class="bg-f1bg p-3 rounded-xl border ${p.isUser ? 'border-f1red' : 'border-f1border'} flex items-center justify-between gap-2 fm-anim-stamp">
                <div class="flex items-center gap-2.5 min-w-0">
                  <span class="text-lg shrink-0">${medals[i] || `P${p.pos}`}</span>
                  <span class="w-1.5 h-8 rounded-full shrink-0" style="background:${p.teamColor}"></span>
                  <div class="min-w-0">
                    <div class="text-sm font-extrabold text-white truncate">${p.name}</div>
                    <div class="text-[10px] text-slate-400 truncate">${p.teamName}</div>
                  </div>
                </div>
                <div class="text-right font-mono-num shrink-0">
                  <div class="text-xs font-black text-amber-300">P${p.pos}</div>
                  <div class="text-[10px] ${p.delta > 0 ? 'text-emerald-400' : (p.delta < 0 ? 'text-red-400' : 'text-slate-400')}">${dStr}</div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else if (slide === 1) {
      const uRows = hl.userRows || [];
      slideBody = `
        <div class="space-y-2 fm-anim-slide-up">
          ${uRows.map(ur => {
            const deltaText = ur.delta === null ? 'RIT' : (ur.delta > 0 ? `+${ur.delta} dalla griglia` : (ur.delta < 0 ? `${ur.delta} dalla griglia` : 'Pari alla griglia'));
            return `
              <div class="bg-f1bg p-3 rounded-xl border border-f1red/50 space-y-1.5">
                <div class="flex items-center justify-between">
                  <span class="text-sm font-extrabold text-white">${ur.name} (${ur.code})</span>
                  <span class="font-mono-num text-sm font-black text-amber-300">${typeof ur.pos === 'number' ? `P${ur.pos}` : ur.pos} · +${ur.pts} pt</span>
                </div>
                <div class="flex items-center justify-between text-[11px] font-mono-num">
                  <span class="text-slate-400">Partenza P${ur.gridPos} · <strong class="${ur.delta > 0 ? 'text-emerald-400' : 'text-slate-300'}">${deltaText}</strong></span>
                  <div class="flex items-center gap-1">${(ur.stints || []).map(st => getTyreBadgeHtml(st, 'xs')).join('')}</div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else if (slide === 2) {
      const fl = hl.fastestLap;
      const fp = hl.fastestPitStop;
      const bg = hl.bestGain;
      slideBody = `
        <div class="space-y-2 fm-anim-slide-up">
          <div class="bg-f1bg p-3 rounded-xl border border-purple-500/40 flex items-center justify-between gap-2">
            <div>
              <div class="text-[10px] font-bold uppercase text-purple-300">🟣 Giro Veloce Ufficiale</div>
              <div class="text-xs font-extrabold text-white mt-0.5">${fl ? `${fl.name} (Giro ${fl.lap})` : 'Non registrato'}</div>
            </div>
            <div class="font-mono-num text-sm font-black text-purple-300">${fl ? formatLapTime(fl.lapSec) : '--'}</div>
          </div>
          <div class="bg-f1bg p-3 rounded-xl border border-sky-500/40 flex items-center justify-between gap-2">
            <div>
              <div class="text-[10px] font-bold uppercase text-sky-300">⚡ Pit Stop più Veloce</div>
              <div class="text-xs font-extrabold text-white mt-0.5">${fp ? `${fp.code} · ${fp.teamName}` : 'Nessun pit stop'}</div>
            </div>
            <div class="font-mono-num text-sm font-black text-sky-300">${fp ? `${fp.stopSec.toFixed(2)}s` : '--'}</div>
          </div>
          <div class="bg-f1bg p-3 rounded-xl border border-emerald-500/40 flex items-center justify-between gap-2">
            <div>
              <div class="text-[10px] font-bold uppercase text-emerald-300">🚀 Rimonta del Giorno</div>
              <div class="text-xs font-extrabold text-white mt-0.5">${bg ? `${bg.name} (P${bg.gridPos} → P${bg.pos})` : 'Posizioni stabili in testa'}</div>
            </div>
            <div class="font-mono-num text-sm font-black text-emerald-400">${bg ? `+${bg.delta}` : '-'}</div>
          </div>
        </div>
      `;
    } else {
      const moments = hl.keyMoments || [];
      slideBody = `
        <div class="space-y-1.5 fm-anim-slide-up">
          ${moments.length === 0 ? '<div class="text-xs text-slate-400">Gara lineare senza grandi imprevisti.</div>' : moments.map(m => `
            <div class="bg-f1bg px-3 py-2 rounded-xl border border-f1border/70 text-xs text-slate-200 leading-snug">${m}</div>
          `).join('')}
        </div>
      `;
    }

    return `
      <div class="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4" onclick="closeModal()">
        <div class="bg-f1card border border-f1border rounded-2xl p-5 max-w-md w-full space-y-4 shadow-2xl" onclick="event.stopPropagation()">
          <div class="flex items-center justify-between gap-2">
            <div>
              <div class="text-[10px] font-black uppercase tracking-wider text-f1red">${hl.trackFlag || '🏁'} Highlights ${hl.isSprint ? 'Sprint' : 'GP'} · ${hl.trackName || res?.trackName || ''}</div>
              <h3 class="text-base font-extrabold text-white">${slideTitles[slide]}</h3>
            </div>
            <button type="button" onclick="closeModal()" class="px-2.5 py-1 rounded-lg bg-slate-800 text-xs font-bold text-slate-300">Chiudi</button>
          </div>

          <div class="min-h-[180px]">${slideBody}</div>

          <div class="flex items-center justify-between gap-2 pt-1 border-t border-f1border/60">
            <button type="button" onclick="setHighlightsSlide(${slide - 1})" class="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-extrabold text-white">← Prec</button>
            <div class="flex items-center gap-1.5">
              ${[0, 1, 2, 3].map(idx => `
                <button type="button" onclick="setHighlightsSlide(${idx})" class="h-2 rounded-full transition-all ${idx === slide ? 'w-6 bg-f1red' : 'w-2 bg-slate-600'}"></button>
              `).join('')}
              <button type="button" onclick="toggleHighlightsAutoPlay()" class="ml-2 px-2 py-1 rounded-lg bg-slate-800 text-[10px] font-bold text-sky-300">
                ${uiModal.autoPlay ? '⏸ Auto' : '▶ Auto'}
              </button>
            </div>
            <button type="button" onclick="setHighlightsSlide(${slide + 1})" class="px-3 py-2 rounded-xl bg-f1red hover:bg-red-600 text-xs font-extrabold text-white">Succ →</button>
          </div>
        </div>
      </div>
    `;
  }

  if (uiModal.type === 'telemetry_report' && gameState) {
    const targetSeason = Number(uiModal.season || gameState.season);
    const archivedYears = Object.keys(gameState.archivedSeasonReports || {}).map(Number).filter(n => !isNaN(n)).sort((a, b) => b - a);
    const seasonOptions = Array.from(new Set([gameState.season, ...archivedYears])).sort((a, b) => b - a);
    const reportText = uiModal.reportText || getTelemetryReportTextForSeason(targetSeason);
    const fileName = `telemetry_stagione_${targetSeason}.txt`;

    return `
      <div class="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4" onclick="closeModal()">
        <div class="bg-f1card border border-f1border rounded-2xl p-4 sm:p-5 max-w-2xl w-full space-y-3 shadow-2xl" onclick="event.stopPropagation()">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="text-[10px] font-black uppercase tracking-wider text-sky-300">Telemetry & Balance Report</div>
              <h3 class="text-base font-extrabold text-white truncate">Report Stagione ${targetSeason}</h3>
            </div>
            <button type="button" onclick="closeModal()" class="px-2.5 py-1 rounded-lg bg-slate-800 text-xs font-bold text-slate-300 shrink-0">Chiudi</button>
          </div>

          ${seasonOptions.length > 1 ? `
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="text-[10px] font-bold uppercase text-slate-400 mr-1">Stagione:</span>
              ${seasonOptions.map(yr => `
                <button type="button" onclick="selectTelemetryReportSeason(${yr})" class="px-2.5 py-1 rounded-lg text-[11px] font-mono-num font-bold border ${yr === targetSeason ? 'bg-sky-600/30 border-sky-400 text-sky-200' : 'bg-f1bg border-f1border text-slate-300'}">
                  ${yr}${yr === gameState.season ? ' (Attuale)' : ' (Archivio)'}
                </button>
              `).join('')}
            </div>
          ` : ''}

          <textarea id="fm-telemetry-textarea" readonly rows="15" class="w-full bg-f1bg border border-f1border rounded-xl p-3 text-[10px] sm:text-[11px] font-mono-num text-slate-200 leading-relaxed focus:outline-none select-all">${escapeHtmlSimple(reportText)}</textarea>

          <div class="grid grid-cols-2 gap-2">
            <button type="button" onclick="copyTelemetryReportToClipboard()" class="py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-extrabold text-white inline-flex items-center justify-center gap-1.5">
              <span>📋</span>
              <span>Copia Report</span>
            </button>
            <button type="button" onclick="downloadTelemetryReportTxt(${targetSeason})" class="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-extrabold text-white inline-flex items-center justify-center gap-1.5">
              <span>💾</span>
              <span>Scarica .txt</span>
            </button>
          </div>
          <div class="text-[10px] text-slate-400 text-center font-mono-num">${fileName} · Compatibile PC e iOS Safari (usa "Copia Report" su mobile se il download viene bloccato)</div>
        </div>
      </div>
    `;
  }

  return '';
}

function escapeHtmlSimple(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getTelemetryReportTextForSeason(seasonNum) {
  if (!gameState) return '';
  const yr = Number(seasonNum || gameState.season);
  const hasArchived = gameState.archivedSeasonReports && gameState.archivedSeasonReports[yr];
  if (hasArchived && (yr !== gameState.season || gameState.offSeasonMarket?.active)) {
    return gameState.archivedSeasonReports[yr];
  }
  return typeof buildTelemetryBalanceReportText === 'function' ? buildTelemetryBalanceReportText(gameState) : '';
}

function triggerTelemetryTxtDownload(seasonNum, reportText) {
  try {
    const fileName = `telemetry_stagione_${seasonNum}.txt`;
    const blob = new Blob([reportText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 300);
    return true;
  } catch (e) {
    return false;
  }
}

function exportTelemetryReport(preferredSeason = null, autoDownload = true) {
  if (!gameState) return;
  ensureMarketAndAiDefaults();
  const winterEnding = gameState.offSeasonMarket?.active
    ? (gameState.offSeasonMarket.seasonEnding || gameState.season)
    : null;
  const targetSeason = Number(
    preferredSeason ||
    (winterEnding && gameState.archivedSeasonReports?.[winterEnding] ? winterEnding : gameState.season)
  );
  const reportText = getTelemetryReportTextForSeason(targetSeason);
  if (autoDownload) {
    triggerTelemetryTxtDownload(targetSeason, reportText);
  }
  openModal('telemetry_report', { season: targetSeason, reportText });
}

function selectTelemetryReportSeason(seasonNum) {
  if (!gameState) return;
  const targetSeason = Number(seasonNum || gameState.season);
  const reportText = getTelemetryReportTextForSeason(targetSeason);
  openModal('telemetry_report', { season: targetSeason, reportText });
}

function downloadTelemetryReportTxt(seasonNum = null) {
  if (!gameState) return;
  const targetSeason = Number(seasonNum || uiModal?.season || gameState.season);
  const reportText = getTelemetryReportTextForSeason(targetSeason);
  const ok = triggerTelemetryTxtDownload(targetSeason, reportText);
  showToast(ok ? `Report telemetry_stagione_${targetSeason}.txt esportato!` : 'Usa "Copia Report" per salvare il testo.', ok ? 'success' : 'info');
}

function copyTelemetryReportToClipboard() {
  const ta = document.getElementById('fm-telemetry-textarea');
  const txt = ta ? ta.value : (uiModal?.reportText || '');
  if (!txt) return;

  const fallbackCopy = () => {
    try {
      if (ta) {
        ta.focus();
        ta.select();
        ta.setSelectionRange(0, txt.length);
      }
      const copied = document.execCommand('copy');
      showToast(copied ? 'Report copiato negli appunti!' : 'Seleziona il testo nel riquadro per copiarlo.', copied ? 'success' : 'info');
    } catch (e) {
      showToast('Seleziona il testo nel riquadro per copiarlo manualmente.', 'info');
    }
  };

  if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    navigator.clipboard.writeText(txt).then(() => {
      showToast('Report copiato negli appunti!', 'success');
    }).catch(() => {
      fallbackCopy();
    });
  } else {
    fallbackCopy();
  }
}

function renderApp() {
  const root = document.getElementById('app');
  if (!root) return;

  if (!gameState) {
    root.innerHTML = renderTeamSelectScreen();
    return;
  }

  let bodyHtml = '';
  switch (gameState.activeTab) {
    case 'hub':
      bodyHtml = renderHubView();
      break;
    case 'weekend':
      bodyHtml = renderWeekendView();
      break;
    case 'calendar':
      bodyHtml = renderCalendarView();
      break;
    case 'rnd':
      bodyHtml = renderRndView();
      break;
    case 'market':
      bodyHtml = renderMarketView();
      break;
    case 'standings':
      bodyHtml = renderStandingsView();
      break;
    default:
      bodyHtml = renderHubView();
  }

  root.innerHTML = `
    ${renderTopHeader()}
    <main class="flex-1 overflow-y-auto no-scrollbar">${bodyHtml}</main>
    ${renderBottomNav()}
    ${renderActiveModal()}
  `;
}
