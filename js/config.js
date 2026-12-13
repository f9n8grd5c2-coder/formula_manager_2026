const STORAGE_KEY = 'formula_manager_2026_save_v10';
const ACTIVE_SLOT_KEY = 'formula_manager_2026_active_slot';
const SAVE_SLOTS = ['slot_1', 'slot_2', 'slot_3'];
const BASE_CAREER_YEARS = 7;
const BUDGET_CAP_2026 = 200.0;
const FOM_PRIZE_POOL = [74.3, 67.1, 61.6, 56.1, 51.7, 47.3, 43.5, 40.2, 37.4, 35.2, 33.0];

const COMPONENT_POOL_RULES_2026 = {
  pu: { limit: 4, penalty: 10, label: 'Power Unit' },
  chassis: { limit: 4, penalty: 5, label: 'Cambio / Telaio' },
  electronics: { limit: 3, penalty: 5, label: 'Elettronica / Centralina' }
};

const MONTHLY_OPERATING_COST_RANGE = { min: 5.5, max: 7.5 };

const SPONSOR_OPTIONS = [
  {
    id: 'apex_tech',
    name: 'Apex Global Tech',
    tagline: 'Contratto bilanciato: buona firma iniziale, rata costante e premi a punti',
    upfront: 9.9,
    perRace: 1.2,
    podiumBonus: 1.9,
    winBonus: 3.3,
    pointsBonus: 0.50
  },
  {
    id: 'solaris_bank',
    name: 'Solaris Private Bank',
    tagline: 'Massima liquidita garantita subito e a ogni GP (ideale per coprire il Budget Cap)',
    upfront: 16.5,
    perRace: 1.5,
    podiumBonus: 1.1,
    winBonus: 2.2,
    pointsBonus: 0.28
  },
  {
    id: 'veloce_fuel',
    name: 'Veloce Energy & Fuel',
    tagline: 'Fisso piu basso, ma premi altissimi su punti, podi e vittorie (da Top Team)',
    upfront: 6.6,
    perRace: 0.9,
    podiumBonus: 3.0,
    winBonus: 5.2,
    pointsBonus: 0.77
  }
];

const INITIAL_TEAMS = [
  { id: 'mercedes', name: 'Mercedes-AMG Petronas F1 Team', short: 'MER', color: '#00d2be', budget: 232.0, aero: 92, pu: 93, chassis: 91, rel: 91, objective: 1, prestige: 95, dna: 'topSpeed', hierarchy: 'equal', fanPassion: 88, tpName: 'T. Wolff' },
  { id: 'ferrari', name: 'Scuderia Ferrari HP', short: 'FER', color: '#e10600', budget: 228.0, aero: 90, pu: 90, chassis: 89, rel: 89, objective: 2, prestige: 94, dna: 'balanced', hierarchy: 'equal', fanPassion: 96, tpName: 'F. Vasseur' },
  { id: 'redbull', name: 'Oracle Red Bull Racing', short: 'RBR', color: '#1e41ff', budget: 225.0, aero: 90, pu: 88, chassis: 89, rel: 87, objective: 3, prestige: 94, dna: 'downforce', hierarchy: '1st_2nd', fanPassion: 85, tpName: 'L. Mekies' },
  { id: 'mclaren', name: 'McLaren Mastercard F1 Team', short: 'MCL', color: '#ff8000', budget: 223.0, aero: 89, pu: 90, chassis: 88, rel: 88, objective: 3, prestige: 92, dna: 'balanced', hierarchy: 'equal', fanPassion: 89, tpName: 'A. Stella' },
  { id: 'vcarb', name: 'Visa Cash App RB F1 Team', short: 'VCB', color: '#2b4562', budget: 184.0, aero: 84, pu: 86, chassis: 84, rel: 85, objective: 5, prestige: 76, dna: 'balanced', hierarchy: 'equal', fanPassion: 68, tpName: 'A. Permane' },
  { id: 'alpine', name: 'Alpine F1 Team', short: 'ALP', color: '#ff69b4', budget: 180.0, aero: 82, pu: 88, chassis: 82, rel: 84, objective: 6, prestige: 77, dna: 'topSpeed', hierarchy: '1st_2nd', fanPassion: 73, tpName: 'F. Briatore' },
  { id: 'haas', name: 'TGR Haas F1 Team', short: 'HAA', color: '#b6babd', budget: 168.0, aero: 80, pu: 85, chassis: 80, rel: 83, objective: 7, prestige: 71, dna: 'balanced', hierarchy: 'equal', fanPassion: 66, tpName: 'A. Komatsu' },
  { id: 'audi', name: 'Audi F1 Team Revolut', short: 'AUD', color: '#c0c0c0', budget: 186.0, aero: 81, pu: 79, chassis: 82, rel: 77, objective: 8, prestige: 81, dna: 'balanced', hierarchy: 'equal', fanPassion: 80, tpName: 'M. Binotto' },
  { id: 'williams', name: 'Atlassian Williams F1 Team', short: 'WIL', color: '#005aff', budget: 172.0, aero: 78, pu: 86, chassis: 78, rel: 82, objective: 9, prestige: 76, dna: 'topSpeed', hierarchy: 'equal', fanPassion: 79, tpName: 'J. Vowles' },
  { id: 'aston', name: 'Aston Martin Aramco F1 Team', short: 'AST', color: '#006f62', budget: 190.0, aero: 81, pu: 75, chassis: 80, rel: 73, objective: 10, prestige: 78, dna: 'downforce', hierarchy: '1st_2nd', fanPassion: 72, tpName: 'A. Cowell' },
  { id: 'cadillac', name: 'Cadillac F1 Team', short: 'CAD', color: '#eab308', budget: 164.0, aero: 75, pu: 82, chassis: 75, rel: 78, objective: 11, prestige: 74, dna: 'topSpeed', hierarchy: 'equal', fanPassion: 75, tpName: 'G. Lowdon' }
];

const DRIVER_TRAITS = {
  attacker: { id: 'attacker', label: 'Attaccante', icon: '⚔️', desc: 'Feroce nei duelli e sul giro secco, ma piu esigente sulle gomme.' },
  team_player: { id: 'team_player', label: 'Uomo Squadra', icon: '🤝', desc: 'Accetta piu facilmente i ruoli e collabora agli ordini del muretto.' },
  tactician: { id: 'tactician', label: 'Tattico', icon: '🧠', desc: 'Lettura pulita del degrado e costanza sul passo gara.' },
  hothead: { id: 'hothead', label: 'Testa Calda', icon: '🔥', desc: 'Scintille alte in rivalita e reazioni forti se declassato o superato.' },
  wet_ace: { id: 'wet_ace', label: 'Mago del Bagno', icon: '🌧️', desc: 'Sensibilita superiore su asfalto umido o bagnato.' }
};

const INITIAL_DRIVERS = [
  { id: 'nor', name: 'Lando Norris', code: 'NOR', number: 4, teamId: 'mclaren', role: 'co_lead', ovr: 92, potential: 95, pace: 93, cons: 91, tyreMgmt: 90, age: 26, contract: 2, salary: 22.0, mood: 74, fatigue: 15, trainingBoost: 0, trait: 'tactician', preferredDna: 'balanced', acceptsSupport: false, transferRequest: false },
  { id: 'pia', name: 'Oscar Piastri', code: 'PIA', number: 81, teamId: 'mclaren', role: 'co_lead', ovr: 90, potential: 95, pace: 91, cons: 90, tyreMgmt: 89, age: 25, contract: 2, salary: 16.0, mood: 71, fatigue: 15, trainingBoost: 0, trait: 'tactician', preferredDna: 'balanced', acceptsSupport: false, transferRequest: false },
  { id: 'rus', name: 'George Russell', code: 'RUS', number: 63, teamId: 'mercedes', role: 'lead', ovr: 90, potential: 93, pace: 91, cons: 90, tyreMgmt: 88, age: 28, contract: 2, salary: 18.0, mood: 68, fatigue: 15, trainingBoost: 0, trait: 'tactician', preferredDna: 'topSpeed', acceptsSupport: false, transferRequest: false },
  { id: 'ant', name: 'Andrea Kimi Antonelli', code: 'ANT', number: 12, teamId: 'mercedes', role: 'support', ovr: 84, potential: 94, pace: 86, cons: 82, tyreMgmt: 83, age: 19, contract: 2, salary: 6.0, mood: 70, fatigue: 12, trainingBoost: 0, trait: 'attacker', preferredDna: 'topSpeed', acceptsSupport: true, transferRequest: false },
  { id: 'ver', name: 'Max Verstappen', code: 'VER', number: 1, teamId: 'redbull', role: 'lead', ovr: 95, potential: 97, pace: 96, cons: 94, tyreMgmt: 93, age: 28, contract: 3, salary: 32.0, mood: 74, fatigue: 15, trainingBoost: 0, trait: 'attacker', preferredDna: 'downforce', acceptsSupport: false, transferRequest: false },
  { id: 'had', name: 'Isack Hadjar', code: 'HAD', number: 6, teamId: 'redbull', role: 'support', ovr: 81, potential: 90, pace: 83, cons: 80, tyreMgmt: 80, age: 21, contract: 1, salary: 3.5, mood: 68, fatigue: 14, trainingBoost: 0, trait: 'attacker', preferredDna: 'downforce', acceptsSupport: true, transferRequest: false },
  { id: 'ham', name: 'Lewis Hamilton', code: 'HAM', number: 44, teamId: 'ferrari', role: 'co_lead', ovr: 90, potential: 91, pace: 89, cons: 91, tyreMgmt: 92, age: 41, contract: 1, salary: 28.0, mood: 70, fatigue: 18, trainingBoost: 0, trait: 'tactician', preferredDna: 'balanced', acceptsSupport: false, transferRequest: false },
  { id: 'lec', name: 'Charles Leclerc', code: 'LEC', number: 16, teamId: 'ferrari', role: 'co_lead', ovr: 92, potential: 95, pace: 93, cons: 90, tyreMgmt: 89, age: 28, contract: 2, salary: 26.0, mood: 70, fatigue: 15, trainingBoost: 0, trait: 'attacker', preferredDna: 'balanced', acceptsSupport: false, transferRequest: false },
  { id: 'sai', name: 'Carlos Sainz Jr', code: 'SAI', number: 55, teamId: 'williams', role: 'co_lead', ovr: 88, potential: 90, pace: 88, cons: 89, tyreMgmt: 88, age: 31, contract: 2, salary: 14.0, mood: 67, fatigue: 15, trainingBoost: 0, trait: 'tactician', preferredDna: 'topSpeed', acceptsSupport: false, transferRequest: false },
  { id: 'alb', name: 'Alexander Albon', code: 'ALB', number: 23, teamId: 'williams', role: 'co_lead', ovr: 85, potential: 88, pace: 85, cons: 85, tyreMgmt: 86, age: 30, contract: 2, salary: 8.5, mood: 66, fatigue: 15, trainingBoost: 0, trait: 'team_player', preferredDna: 'topSpeed', acceptsSupport: true, transferRequest: false },
  { id: 'law', name: 'Liam Lawson', code: 'LAW', number: 30, teamId: 'vcarb', role: 'co_lead', ovr: 82, potential: 88, pace: 83, cons: 81, tyreMgmt: 81, age: 24, contract: 1, salary: 4.0, mood: 65, fatigue: 15, trainingBoost: 0, trait: 'hothead', preferredDna: 'balanced', acceptsSupport: false, transferRequest: false },
  { id: 'lindblad', name: 'Arvid Lindblad', code: 'LIN', number: 36, teamId: 'vcarb', role: 'co_lead', ovr: 79, potential: 92, pace: 81, cons: 78, tyreMgmt: 78, age: 18, contract: 2, salary: 1.8, mood: 67, fatigue: 12, trainingBoost: 0, trait: 'attacker', preferredDna: 'balanced', acceptsSupport: true, transferRequest: false },
  { id: 'str', name: 'Lance Stroll', code: 'STR', number: 18, teamId: 'aston', role: 'support', ovr: 79, potential: 81, pace: 78, cons: 79, tyreMgmt: 81, age: 27, contract: 2, salary: 5.5, mood: 58, fatigue: 15, trainingBoost: 0, trait: 'team_player', preferredDna: 'downforce', acceptsSupport: true, transferRequest: false },
  { id: 'alo', name: 'Fernando Alonso', code: 'ALO', number: 14, teamId: 'aston', role: 'lead', ovr: 88, potential: 89, pace: 87, cons: 92, tyreMgmt: 91, age: 44, contract: 1, salary: 18.0, mood: 65, fatigue: 20, trainingBoost: 0, trait: 'wet_ace', preferredDna: 'downforce', acceptsSupport: false, transferRequest: false },
  { id: 'oco', name: 'Esteban Ocon', code: 'OCO', number: 31, teamId: 'haas', role: 'co_lead', ovr: 83, potential: 85, pace: 83, cons: 84, tyreMgmt: 83, age: 29, contract: 2, salary: 6.5, mood: 62, fatigue: 15, trainingBoost: 0, trait: 'hothead', preferredDna: 'balanced', acceptsSupport: false, transferRequest: false },
  { id: 'bea', name: 'Oliver Bearman', code: 'BEA', number: 87, teamId: 'haas', role: 'co_lead', ovr: 81, potential: 90, pace: 82, cons: 80, tyreMgmt: 81, age: 20, contract: 2, salary: 3.0, mood: 66, fatigue: 14, trainingBoost: 0, trait: 'attacker', preferredDna: 'balanced', acceptsSupport: true, transferRequest: false },
  { id: 'hul', name: 'Nico Hülkenberg', code: 'HUL', number: 27, teamId: 'audi', role: 'co_lead', ovr: 84, potential: 85, pace: 84, cons: 85, tyreMgmt: 84, age: 38, contract: 2, salary: 7.5, mood: 66, fatigue: 18, trainingBoost: 0, trait: 'tactician', preferredDna: 'balanced', acceptsSupport: true, transferRequest: false },
  { id: 'bor', name: 'Gabriel Bortoleto', code: 'BOR', number: 5, teamId: 'audi', role: 'co_lead', ovr: 81, potential: 91, pace: 83, cons: 80, tyreMgmt: 80, age: 21, contract: 2, salary: 3.2, mood: 68, fatigue: 14, trainingBoost: 0, trait: 'wet_ace', preferredDna: 'balanced', acceptsSupport: true, transferRequest: false },
  { id: 'gas', name: 'Pierre Gasly', code: 'GAS', number: 10, teamId: 'alpine', role: 'lead', ovr: 85, potential: 88, pace: 86, cons: 85, tyreMgmt: 84, age: 30, contract: 2, salary: 8.5, mood: 64, fatigue: 15, trainingBoost: 0, trait: 'attacker', preferredDna: 'topSpeed', acceptsSupport: false, transferRequest: false },
  { id: 'col', name: 'Franco Colapinto', code: 'COL', number: 43, teamId: 'alpine', role: 'support', ovr: 80, potential: 89, pace: 82, cons: 79, tyreMgmt: 79, age: 22, contract: 1, salary: 2.5, mood: 66, fatigue: 12, trainingBoost: 0, trait: 'attacker', preferredDna: 'topSpeed', acceptsSupport: true, transferRequest: false },
  { id: 'per', name: 'Sergio Perez', code: 'PER', number: 11, teamId: 'cadillac', role: 'co_lead', ovr: 81, potential: 82, pace: 80, cons: 81, tyreMgmt: 85, age: 36, contract: 1, salary: 6.5, mood: 63, fatigue: 18, trainingBoost: 0, trait: 'wet_ace', preferredDna: 'topSpeed', acceptsSupport: true, transferRequest: false },
  { id: 'bot', name: 'Valtteri Bottas', code: 'BOT', number: 77, teamId: 'cadillac', role: 'co_lead', ovr: 82, potential: 83, pace: 81, cons: 84, tyreMgmt: 83, age: 36, contract: 1, salary: 6.0, mood: 64, fatigue: 18, trainingBoost: 0, trait: 'team_player', preferredDna: 'topSpeed', acceptsSupport: true, transferRequest: false }
];

const FREE_AGENTS_POOL = [
  { id: 'tsu', name: 'Yuki Tsunoda', code: 'TSU', number: 22, ovr: 82, potential: 86, pace: 84, cons: 80, tyreMgmt: 80, age: 25, contract: 1, salary: 4.0, mood: 64, fatigue: 12, trainingBoost: 0, trait: 'hothead', preferredDna: 'balanced', acceptsSupport: false, transferRequest: false },
  { id: 'dooh', name: 'Jack Doohan', code: 'DOO', number: 7, ovr: 78, potential: 85, pace: 79, cons: 77, tyreMgmt: 78, age: 23, contract: 1, salary: 2.2, mood: 61, fatigue: 12, trainingBoost: 0, trait: 'team_player', preferredDna: 'topSpeed', acceptsSupport: true, transferRequest: false },
  { id: 'ric', name: 'Daniel Ricciardo', code: 'RIC', number: 3, ovr: 80, potential: 81, pace: 80, cons: 81, tyreMgmt: 82, age: 36, contract: 1, salary: 4.5, mood: 63, fatigue: 12, trainingBoost: 0, trait: 'attacker', preferredDna: 'balanced', acceptsSupport: true, transferRequest: false },
  { id: 'mag', name: 'Kevin Magnussen', code: 'MAG', number: 20, ovr: 79, potential: 80, pace: 80, cons: 78, tyreMgmt: 79, age: 33, contract: 1, salary: 3.8, mood: 60, fatigue: 12, trainingBoost: 0, trait: 'hothead', preferredDna: 'balanced', acceptsSupport: true, transferRequest: false },
  { id: 'pour', name: 'Théo Pourchaire', code: 'POU', number: 98, ovr: 78, potential: 86, pace: 79, cons: 78, tyreMgmt: 78, age: 22, contract: 1, salary: 1.8, mood: 62, fatigue: 12, trainingBoost: 0, trait: 'tactician', preferredDna: 'balanced', acceptsSupport: true, transferRequest: false },
  { id: 'dru', name: 'Felipe Drugovich', code: 'DRU', number: 34, ovr: 77, potential: 83, pace: 78, cons: 78, tyreMgmt: 77, age: 25, contract: 1, salary: 1.6, mood: 60, fatigue: 12, trainingBoost: 0, trait: 'team_player', preferredDna: 'downforce', acceptsSupport: true, transferRequest: false }
];

const CALENDAR_2026 = [
  {
    round: 1, startMonth: 3, startDay: 6, endDay: 8, dateLabel: '6-8 Mar',
    name: 'Australia', circuit: 'Melbourne', flag: '🇦🇺',
    lengthKm: 5.278, laps: 58, corners: 14,
    downforceReq: 7, downforce: 7, topSpeed: 7,
    tyreWearFactor: 1.05, tyreDeg: 2,
    overtakingDifficulty: 0.58, pitLaneLossSec: 21.0,
    sectorsPct: [0.30, 0.34, 0.36], drsZones: 3,
    rainChance: 0.20, hasSprint: false, baseLap: 79.8, startOffset: 0.035,
    svgPath: 'M 275,302 L 132,286 L 106,274 L 94,248 L 104,158 L 96,130 L 128,116 L 166,112 L 204,84 L 242,96 L 326,68 C 384,56 440,76 474,108 L 508,136 L 496,174 L 508,224 L 464,238 L 434,232 L 438,284 L 368,292 L 328,312 Z',
    path: 'M 275,302 L 132,286 L 106,274 L 94,248 L 104,158 L 96,130 L 128,116 L 166,112 L 204,84 L 242,96 L 326,68 C 384,56 440,76 474,108 L 508,136 L 496,174 L 508,224 L 464,238 L 434,232 L 438,284 L 368,292 L 328,312 Z'
  },
  {
    round: 2, startMonth: 3, startDay: 13, endDay: 15, dateLabel: '13-15 Mar',
    name: 'Cina', circuit: 'Shanghai', flag: '🇨🇳',
    lengthKm: 5.451, laps: 56, corners: 16,
    downforceReq: 6, downforce: 6, topSpeed: 8,
    tyreWearFactor: 1.25, tyreDeg: 3,
    overtakingDifficulty: 0.30, pitLaneLossSec: 23.0,
    sectorsPct: [0.31, 0.32, 0.37], drsZones: 2,
    rainChance: 0.15, hasSprint: true, baseLap: 94.6, startOffset: 0.04,
    svgPath: 'M 335,310 L 175,310 C 102,310 72,262 96,212 C 114,174 164,176 168,210 C 170,228 152,236 144,228 C 134,240 156,256 178,242 L 196,212 L 194,106 C 202,84 234,88 242,118 L 284,126 L 314,96 L 348,116 L 436,78 C 482,58 530,84 514,132 L 456,282 L 486,304 L 444,312 Z',
    path: 'M 335,310 L 175,310 C 102,310 72,262 96,212 C 114,174 164,176 168,210 C 170,228 152,236 144,228 C 134,240 156,256 178,242 L 196,212 L 194,106 C 202,84 234,88 242,118 L 284,126 L 314,96 L 348,116 L 436,78 C 482,58 530,84 514,132 L 456,282 L 486,304 L 444,312 Z'
  },
  {
    round: 3, startMonth: 3, startDay: 27, endDay: 29, dateLabel: '27-29 Mar',
    name: 'Giappone', circuit: 'Suzuka', flag: '🇯🇵',
    lengthKm: 5.807, laps: 53, corners: 18,
    downforceReq: 9, downforce: 9, topSpeed: 7,
    tyreWearFactor: 1.40, tyreDeg: 3,
    overtakingDifficulty: 0.68, pitLaneLossSec: 22.5,
    sectorsPct: [0.35, 0.38, 0.27], drsZones: 1,
    rainChance: 0.25, hasSprint: false, baseLap: 90.8, startOffset: 0.04,
    svgPath: 'M 384,218 L 494,128 C 522,106 544,134 528,168 L 494,204 L 474,198 L 460,236 L 430,226 L 418,266 L 382,258 C 350,272 326,248 322,202 L 326,96 L 352,100 L 336,142 L 296,204 C 288,246 254,264 246,232 C 240,204 218,184 166,184 L 110,190 C 74,194 64,148 96,124 L 338,94 C 378,90 408,118 398,162 L 372,190 L 396,206 Z',
    path: 'M 384,218 L 494,128 C 522,106 544,134 528,168 L 494,204 L 474,198 L 460,236 L 430,226 L 418,266 L 382,258 C 350,272 326,248 322,202 L 326,96 L 352,100 L 336,142 L 296,204 C 288,246 254,264 246,232 C 240,204 218,184 166,184 L 110,190 C 74,194 64,148 96,124 L 338,94 C 378,90 408,118 398,162 L 372,190 L 396,206 Z'
  },
  {
    round: 4, startMonth: 5, startDay: 1, endDay: 3, dateLabel: '1-3 Mag',
    name: 'Miami', circuit: 'Miami', flag: '🇺🇸',
    lengthKm: 5.412, laps: 57, corners: 19,
    downforceReq: 6, downforce: 6, topSpeed: 8,
    tyreWearFactor: 1.00, tyreDeg: 2,
    overtakingDifficulty: 0.42, pitLaneLossSec: 21.5,
    sectorsPct: [0.32, 0.37, 0.31], drsZones: 3,
    rainChance: 0.22, hasSprint: true, baseLap: 89.2, startOffset: 0.04,
    svgPath: 'M 366,304 L 154,304 C 110,304 86,274 96,242 L 136,200 L 138,154 L 176,112 C 204,88 242,88 286,90 L 496,82 C 524,82 522,126 492,138 L 444,148 L 454,192 L 508,204 L 502,258 L 478,296 L 434,284 L 398,304 Z',
    path: 'M 366,304 L 154,304 C 110,304 86,274 96,242 L 136,200 L 138,154 L 176,112 C 204,88 242,88 286,90 L 496,82 C 524,82 522,126 492,138 L 444,148 L 454,192 L 508,204 L 502,258 L 478,296 L 434,284 L 398,304 Z'
  },
  {
    round: 5, startMonth: 5, startDay: 22, endDay: 24, dateLabel: '22-24 Mag',
    name: 'Canada', circuit: 'Montréal', flag: '🇨🇦',
    lengthKm: 4.361, laps: 70, corners: 14,
    downforceReq: 5, downforce: 5, topSpeed: 9,
    tyreWearFactor: 0.92, tyreDeg: 2,
    overtakingDifficulty: 0.38, pitLaneLossSec: 20.5,
    sectorsPct: [0.29, 0.33, 0.38], drsZones: 3,
    rainChance: 0.28, hasSprint: true, baseLap: 74.0, startOffset: 0.035,
    svgPath: 'M 204,306 L 106,306 C 78,306 74,274 98,256 L 114,234 L 94,212 L 158,180 L 184,194 L 222,162 L 292,126 L 322,142 L 358,112 L 424,92 L 444,108 L 502,82 C 534,70 546,114 514,136 L 284,276 L 262,306 L 234,294 Z',
    path: 'M 204,306 L 106,306 C 78,306 74,274 98,256 L 114,234 L 94,212 L 158,180 L 184,194 L 222,162 L 292,126 L 322,142 L 358,112 L 424,92 L 444,108 L 502,82 C 534,70 546,114 514,136 L 284,276 L 262,306 L 234,294 Z'
  },
  {
    round: 6, startMonth: 6, startDay: 5, endDay: 7, dateLabel: '5-7 Giu',
    name: 'Monaco', circuit: 'Monte Carlo', flag: '🇲🇨',
    lengthKm: 3.337, laps: 78, corners: 19,
    downforceReq: 10, downforce: 10, topSpeed: 4,
    tyreWearFactor: 0.68, tyreDeg: 1,
    overtakingDifficulty: 0.95, pitLaneLossSec: 19.0,
    sectorsPct: [0.27, 0.44, 0.29], drsZones: 1,
    rainChance: 0.18, hasSprint: false, baseLap: 73.2, startOffset: 0.035,
    svgPath: 'M 140,290 L 178,194 L 150,122 C 142,92 164,62 204,64 L 256,74 L 270,112 L 306,108 L 288,144 L 348,136 L 386,154 L 434,138 C 474,140 516,174 512,218 C 508,244 474,244 452,250 L 440,234 L 408,256 L 352,262 L 324,280 L 302,264 L 278,288 L 256,274 L 244,306 L 214,316 L 184,304 Z',
    path: 'M 140,290 L 178,194 L 150,122 C 142,92 164,62 204,64 L 256,74 L 270,112 L 306,108 L 288,144 L 348,136 L 386,154 L 434,138 C 474,140 516,174 512,218 C 508,244 474,244 452,250 L 440,234 L 408,256 L 352,262 L 324,280 L 302,264 L 278,288 L 256,274 L 244,306 L 214,316 L 184,304 Z'
  },
  {
    round: 7, startMonth: 6, startDay: 12, endDay: 14, dateLabel: '12-14 Giu',
    name: 'Spagna', circuit: 'Barcellona', flag: '🇪🇸',
    lengthKm: 4.657, laps: 66, corners: 14,
    downforceReq: 8, downforce: 8, topSpeed: 7,
    tyreWearFactor: 1.38, tyreDeg: 3,
    overtakingDifficulty: 0.62, pitLaneLossSec: 22.0,
    sectorsPct: [0.30, 0.39, 0.31], drsZones: 2,
    rainChance: 0.10, hasSprint: false, baseLap: 75.8, startOffset: 0.04,
    svgPath: 'M 378,308 L 146,308 L 120,282 C 84,254 84,184 124,146 C 160,114 214,126 218,164 L 202,196 L 186,222 L 228,228 L 286,166 L 314,138 C 344,90 404,68 456,80 L 502,126 L 464,160 L 444,192 L 494,224 C 516,258 492,308 434,308 Z',
    path: 'M 378,308 L 146,308 L 120,282 C 84,254 84,184 124,146 C 160,114 214,126 218,164 L 202,196 L 186,222 L 228,228 L 286,166 L 314,138 C 344,90 404,68 456,80 L 502,126 L 464,160 L 444,192 L 494,224 C 516,258 492,308 434,308 Z'
  },
  {
    round: 8, startMonth: 6, startDay: 26, endDay: 28, dateLabel: '26-28 Giu',
    name: 'Austria', circuit: 'Spielberg', flag: '🇦🇹',
    lengthKm: 4.318, laps: 71, corners: 10,
    downforceReq: 6, downforce: 6, topSpeed: 9,
    tyreWearFactor: 1.05, tyreDeg: 2,
    overtakingDifficulty: 0.28, pitLaneLossSec: 19.5,
    sectorsPct: [0.25, 0.43, 0.32], drsZones: 3,
    rainChance: 0.25, hasSprint: false, baseLap: 67.2, startOffset: 0.04,
    svgPath: 'M 308,302 L 116,278 C 86,274 82,248 98,224 L 198,84 C 216,60 248,66 254,96 L 278,158 L 322,174 L 352,136 C 392,98 468,94 508,128 C 534,152 522,202 496,242 L 456,296 C 430,312 368,308 308,302 Z',
    path: 'M 308,302 L 116,278 C 86,274 82,248 98,224 L 198,84 C 216,60 248,66 254,96 L 278,158 L 322,174 L 352,136 C 392,98 468,94 508,128 C 534,152 522,202 496,242 L 456,296 C 430,312 368,308 308,302 Z'
  },
  {
    round: 9, startMonth: 7, startDay: 3, endDay: 5, dateLabel: '3-5 Lug',
    name: 'Gran Bretagna', circuit: 'Silverstone', flag: '🇬🇧',
    lengthKm: 5.891, laps: 52, corners: 18,
    downforceReq: 8, downforce: 8, topSpeed: 8,
    tyreWearFactor: 1.36, tyreDeg: 3,
    overtakingDifficulty: 0.38, pitLaneLossSec: 24.5,
    sectorsPct: [0.32, 0.40, 0.28], drsZones: 2,
    rainChance: 0.35, hasSprint: true, baseLap: 88.2, startOffset: 0.035,
    svgPath: 'M 258,292 L 164,252 L 146,224 L 116,238 L 88,204 L 106,162 L 236,84 C 266,64 306,66 308,104 L 398,82 L 444,104 L 474,84 L 508,118 L 484,142 L 518,166 L 434,288 C 408,314 366,314 342,310 L 314,296 L 288,304 Z',
    path: 'M 258,292 L 164,252 L 146,224 L 116,238 L 88,204 L 106,162 L 236,84 C 266,64 306,66 308,104 L 398,82 L 444,104 L 474,84 L 508,118 L 484,142 L 518,166 L 434,288 C 408,314 366,314 342,310 L 314,296 L 288,304 Z'
  },
  {
    round: 10, startMonth: 7, startDay: 17, endDay: 19, dateLabel: '17-19 Lug',
    name: 'Belgio', circuit: 'Spa-Francorchamps', flag: '🇧🇪',
    lengthKm: 7.004, laps: 44, corners: 19,
    downforceReq: 5, downforce: 5, topSpeed: 9,
    tyreWearFactor: 1.24, tyreDeg: 3,
    overtakingDifficulty: 0.22, pitLaneLossSec: 22.5,
    sectorsPct: [0.30, 0.43, 0.27], drsZones: 2,
    rainChance: 0.42, hasSprint: false, baseLap: 105.4, startOffset: 0.03,
    svgPath: 'M 156,162 L 96,104 C 84,90 104,68 124,84 L 194,132 L 238,94 L 270,66 L 424,74 L 452,62 L 488,80 L 516,112 L 494,148 L 450,144 L 414,162 L 366,188 L 392,226 L 468,236 L 512,262 L 472,302 C 398,314 316,290 242,242 L 204,218 L 196,192 L 168,194 Z',
    path: 'M 156,162 L 96,104 C 84,90 104,68 124,84 L 194,132 L 238,94 L 270,66 L 424,74 L 452,62 L 488,80 L 516,112 L 494,148 L 450,144 L 414,162 L 366,188 L 392,226 L 468,236 L 512,262 L 472,302 C 398,314 316,290 242,242 L 204,218 L 196,192 L 168,194 Z'
  },
  {
    round: 11, startMonth: 7, startDay: 24, endDay: 26, dateLabel: '24-26 Lug',
    name: 'Ungheria', circuit: 'Budapest', flag: '🇭🇺',
    lengthKm: 4.381, laps: 70, corners: 14,
    downforceReq: 9, downforce: 9, topSpeed: 5,
    tyreWearFactor: 1.12, tyreDeg: 2,
    overtakingDifficulty: 0.84, pitLaneLossSec: 21.0,
    sectorsPct: [0.35, 0.36, 0.29], drsZones: 2,
    rainChance: 0.18, hasSprint: false, baseLap: 78.6, startOffset: 0.04,
    svgPath: 'M 358,306 L 136,306 C 92,306 82,266 116,244 L 146,226 L 124,186 L 146,154 L 196,94 C 228,68 274,68 294,108 L 332,126 L 354,104 L 394,126 L 434,96 L 486,98 L 512,138 L 466,168 L 496,216 L 464,248 L 416,240 L 426,282 C 426,306 394,306 358,306 Z',
    path: 'M 358,306 L 136,306 C 92,306 82,266 116,244 L 146,226 L 124,186 L 146,154 L 196,94 C 228,68 274,68 294,108 L 332,126 L 354,104 L 394,126 L 434,96 L 486,98 L 512,138 L 466,168 L 496,216 L 464,248 L 416,240 L 426,282 C 426,306 394,306 358,306 Z'
  },
  {
    round: 12, startMonth: 8, startDay: 21, endDay: 23, dateLabel: '21-23 Ago',
    name: 'Paesi Bassi', circuit: 'Zandvoort', flag: '🇳🇱',
    lengthKm: 4.259, laps: 72, corners: 14,
    downforceReq: 9, downforce: 9, topSpeed: 6,
    tyreWearFactor: 1.22, tyreDeg: 2,
    overtakingDifficulty: 0.78, pitLaneLossSec: 20.5,
    sectorsPct: [0.33, 0.36, 0.31], drsZones: 2,
    rainChance: 0.32, hasSprint: true, baseLap: 72.5, startOffset: 0.04,
    svgPath: 'M 346,308 L 136,308 C 88,308 82,256 128,248 L 196,232 C 216,214 200,180 166,166 C 148,130 182,76 238,70 C 296,64 338,104 374,142 L 420,144 L 448,102 L 498,102 L 518,142 L 484,174 L 508,214 C 514,264 468,308 408,308 Z',
    path: 'M 346,308 L 136,308 C 88,308 82,256 128,248 L 196,232 C 216,214 200,180 166,166 C 148,130 182,76 238,70 C 296,64 338,104 374,142 L 420,144 L 448,102 L 498,102 L 518,142 L 484,174 L 508,214 C 514,264 468,308 408,308 Z'
  },
  {
    round: 13, startMonth: 9, startDay: 4, endDay: 6, dateLabel: '4-6 Set',
    name: 'Italia', circuit: 'Monza', flag: '🇮🇹',
    lengthKm: 5.793, laps: 53, corners: 11,
    downforceReq: 1, downforce: 1, topSpeed: 10,
    tyreWearFactor: 0.82, tyreDeg: 2,
    overtakingDifficulty: 0.25, pitLaneLossSec: 24.5,
    sectorsPct: [0.33, 0.34, 0.33], drsZones: 2,
    rainChance: 0.14, hasSprint: false, baseLap: 81.2, startOffset: 0.045,
    svgPath: 'M 380,308 L 132,308 L 122,286 L 94,286 L 94,220 C 102,150 144,98 214,86 L 234,104 L 264,88 L 352,88 L 378,106 L 414,108 L 456,144 L 474,172 L 496,170 L 514,202 L 514,260 C 514,296 474,308 430,308 Z',
    path: 'M 380,308 L 132,308 L 122,286 L 94,286 L 94,220 C 102,150 144,98 214,86 L 234,104 L 264,88 L 352,88 L 378,106 L 414,108 L 456,144 L 474,172 L 496,170 L 514,202 L 514,260 C 514,296 474,308 430,308 Z'
  },
  {
    round: 14, startMonth: 9, startDay: 11, endDay: 13, dateLabel: '11-13 Set',
    name: 'Spagna', circuit: 'Madrid', flag: '🇪🇸',
    lengthKm: 5.474, laps: 57, corners: 20,
    downforceReq: 7, downforce: 7, topSpeed: 7,
    tyreWearFactor: 1.02, tyreDeg: 2,
    overtakingDifficulty: 0.74, pitLaneLossSec: 21.5,
    sectorsPct: [0.31, 0.38, 0.31], drsZones: 2,
    rainChance: 0.10, hasSprint: false, baseLap: 85.4, startOffset: 0.04,
    svgPath: 'M 320,306 L 146,306 L 104,282 L 98,214 L 124,186 L 114,126 L 154,106 C 218,64 338,62 396,108 L 434,102 L 486,118 L 516,164 L 480,210 L 464,244 L 496,268 L 456,298 Z',
    path: 'M 320,306 L 146,306 L 104,282 L 98,214 L 124,186 L 114,126 L 154,106 C 218,64 338,62 396,108 L 434,102 L 486,118 L 516,164 L 480,210 L 464,244 L 496,268 L 456,298 Z'
  },
  {
    round: 15, startMonth: 9, startDay: 24, endDay: 26, dateLabel: '24-26 Set',
    name: 'Azerbaigian', circuit: 'Baku', flag: '🇦🇿',
    lengthKm: 6.003, laps: 51, corners: 20,
    downforceReq: 4, downforce: 4, topSpeed: 10,
    tyreWearFactor: 0.78, tyreDeg: 1,
    overtakingDifficulty: 0.32, pitLaneLossSec: 20.5,
    sectorsPct: [0.35, 0.40, 0.25], drsZones: 2,
    rainChance: 0.08, hasSprint: false, isSaturdayRace: true, baseLap: 103.2, startOffset: 0.045,
    svgPath: 'M 260,306 L 498,306 L 510,224 L 424,222 L 422,262 L 336,262 L 314,240 L 254,240 L 250,170 L 208,154 L 194,116 L 236,84 L 266,94 L 244,72 L 164,72 L 102,116 L 96,274 L 138,306 Z',
    path: 'M 260,306 L 498,306 L 510,224 L 424,222 L 422,262 L 336,262 L 314,240 L 254,240 L 250,170 L 208,154 L 194,116 L 236,84 L 266,94 L 244,72 L 164,72 L 102,116 L 96,274 L 138,306 Z'
  },
  {
    round: 16, startMonth: 10, startDay: 2, endDay: 4, dateLabel: '2-4 Ott',
    name: 'Malesia, recupero Bahrain', circuit: 'Sepang', flag: '🇲🇾',
    lengthKm: 5.543, laps: 56, corners: 15,
    downforceReq: 7, downforce: 7, topSpeed: 8,
    tyreWearFactor: 1.34, tyreDeg: 3,
    overtakingDifficulty: 0.26, pitLaneLossSec: 23.0,
    sectorsPct: [0.32, 0.33, 0.35], drsZones: 2,
    rainChance: 0.45, hasSprint: false, baseLap: 93.2, startOffset: 0.04,
    svgPath: 'M 390,308 L 138,308 C 102,308 94,274 128,262 L 164,250 L 144,218 C 142,164 188,118 232,118 L 242,168 L 284,180 L 328,112 C 358,74 416,66 444,108 L 434,158 L 484,156 C 522,158 532,208 494,232 L 444,240 L 238,262 L 484,262 C 516,262 518,308 482,308 Z',
    path: 'M 390,308 L 138,308 C 102,308 94,274 128,262 L 164,250 L 144,218 C 142,164 188,118 232,118 L 242,168 L 284,180 L 328,112 C 358,74 416,66 444,108 L 434,158 L 484,156 C 522,158 532,208 494,232 L 444,240 L 238,262 L 484,262 C 516,262 518,308 482,308 Z'
  },
  {
    round: 17, startMonth: 10, startDay: 9, endDay: 11, dateLabel: '9-11 Ott',
    name: 'Singapore', circuit: 'Marina Bay', flag: '🇸🇬',
    lengthKm: 4.940, laps: 62, corners: 19,
    downforceReq: 10, downforce: 10, topSpeed: 5,
    tyreWearFactor: 1.08, tyreDeg: 2,
    overtakingDifficulty: 0.88, pitLaneLossSec: 25.0,
    sectorsPct: [0.29, 0.42, 0.29], drsZones: 3,
    rainChance: 0.30, hasSprint: true, baseLap: 94.0, startOffset: 0.035,
    svgPath: 'M 492,258 L 492,114 L 456,88 L 438,112 L 408,104 L 222,88 L 220,148 L 184,162 L 144,108 L 100,124 L 92,216 L 88,266 L 128,274 L 322,286 L 350,268 L 398,274 L 424,306 L 484,296 Z',
    path: 'M 492,258 L 492,114 L 456,88 L 438,112 L 408,104 L 222,88 L 220,148 L 184,162 L 144,108 L 100,124 L 92,216 L 88,266 L 128,274 L 322,286 L 350,268 L 398,274 L 424,306 L 484,296 Z'
  },
  {
    round: 18, startMonth: 10, startDay: 23, endDay: 25, dateLabel: '23-25 Ott',
    name: 'Stati Uniti', circuit: 'Austin', flag: '🇺🇸',
    lengthKm: 5.513, laps: 56, corners: 20,
    downforceReq: 8, downforce: 8, topSpeed: 8,
    tyreWearFactor: 1.32, tyreDeg: 3,
    overtakingDifficulty: 0.34, pitLaneLossSec: 22.0,
    sectorsPct: [0.28, 0.39, 0.33], drsZones: 2,
    rainChance: 0.16, hasSprint: false, baseLap: 96.2, startOffset: 0.03,
    svgPath: 'M 244,206 L 114,284 C 86,300 94,316 130,308 L 176,294 L 214,274 L 240,294 L 278,264 L 306,284 L 354,244 L 496,268 C 528,272 532,232 504,212 L 298,74 C 272,58 250,82 264,106 L 284,132 L 254,158 L 222,138 C 186,122 178,176 226,192 Z',
    path: 'M 244,206 L 114,284 C 86,300 94,316 130,308 L 176,294 L 214,274 L 240,294 L 278,264 L 306,284 L 354,244 L 496,268 C 528,272 532,232 504,212 L 298,74 C 272,58 250,82 264,106 L 284,132 L 254,158 L 222,138 C 186,122 178,176 226,192 Z'
  },
  {
    round: 19, startMonth: 10, startDay: 30, endDay: 32, dateLabel: '30 Ott-1 Nov',
    name: 'Città del Messico', circuit: 'Hermanos Rodríguez', flag: '🇲🇽',
    lengthKm: 4.304, laps: 71, corners: 17,
    downforceReq: 8, downforce: 8, topSpeed: 8,
    tyreWearFactor: 0.94, tyreDeg: 2,
    overtakingDifficulty: 0.54, pitLaneLossSec: 22.5,
    sectorsPct: [0.36, 0.38, 0.26], drsZones: 3,
    rainChance: 0.12, hasSprint: false, baseLap: 78.8, startOffset: 0.04,
    svgPath: 'M 330,308 L 106,308 L 96,264 L 126,256 L 124,214 L 252,132 L 254,104 L 286,92 L 306,126 L 348,142 L 380,114 L 420,128 L 452,98 L 502,110 L 516,158 L 502,222 L 464,238 L 434,234 L 432,282 C 424,308 380,308 330,308 Z',
    path: 'M 330,308 L 106,308 L 96,264 L 126,256 L 124,214 L 252,132 L 254,104 L 286,92 L 306,126 L 348,142 L 380,114 L 420,128 L 452,98 L 502,110 L 516,158 L 502,222 L 464,238 L 434,234 L 432,282 C 424,308 380,308 330,308 Z'
  },
  {
    round: 20, startMonth: 11, startDay: 6, endDay: 8, dateLabel: '6-8 Nov',
    name: 'San Paolo', circuit: 'Interlagos', flag: '🇧🇷',
    lengthKm: 4.309, laps: 71, corners: 15,
    downforceReq: 7, downforce: 7, topSpeed: 8,
    tyreWearFactor: 1.15, tyreDeg: 2,
    overtakingDifficulty: 0.28, pitLaneLossSec: 21.5,
    sectorsPct: [0.26, 0.50, 0.24], drsZones: 2,
    rainChance: 0.34, hasSprint: false, baseLap: 72.0, startOffset: 0.035,
    svgPath: 'M 374,80 L 166,80 L 126,90 L 116,120 L 88,128 C 76,156 88,184 114,204 L 164,284 L 204,310 L 254,284 C 294,274 326,294 352,262 L 334,212 L 372,186 L 398,210 L 372,236 L 410,284 L 446,272 L 450,224 L 478,208 L 484,254 L 466,304 L 510,294 L 522,224 L 486,128 C 468,92 426,80 374,80 Z',
    path: 'M 374,80 L 166,80 L 126,90 L 116,120 L 88,128 C 76,156 88,184 114,204 L 164,284 L 204,310 L 254,284 C 294,274 326,294 352,262 L 334,212 L 372,186 L 398,210 L 372,236 L 410,284 L 446,272 L 450,224 L 478,208 L 484,254 L 466,304 L 510,294 L 522,224 L 486,128 C 468,92 426,80 374,80 Z'
  },
  {
    round: 21, startMonth: 11, startDay: 19, endDay: 21, dateLabel: '19-21 Nov',
    name: 'Las Vegas', circuit: 'Las Vegas', flag: '🇺🇸',
    lengthKm: 6.201, laps: 50, corners: 17,
    downforceReq: 2, downforce: 2, topSpeed: 10,
    tyreWearFactor: 0.76, tyreDeg: 1,
    overtakingDifficulty: 0.24, pitLaneLossSec: 21.5,
    sectorsPct: [0.28, 0.34, 0.38], drsZones: 2,
    rainChance: 0.05, hasSprint: false, isSaturdayRace: true, baseLap: 94.8, startOffset: 0.04,
    svgPath: 'M 176,302 L 406,302 L 424,288 L 422,190 C 448,194 494,190 512,158 C 524,132 504,102 472,100 L 444,82 L 154,74 C 110,74 96,94 96,126 L 106,274 L 140,286 L 146,302 Z',
    path: 'M 176,302 L 406,302 L 424,288 L 422,190 C 448,194 494,190 512,158 C 524,132 504,102 472,100 L 444,82 L 154,74 C 110,74 96,94 96,126 L 106,274 L 140,286 L 146,302 Z'
  },
  {
    round: 22, startMonth: 11, startDay: 27, endDay: 29, dateLabel: '27-29 Nov',
    name: 'Qatar', circuit: 'Lusail', flag: '🇶🇦',
    lengthKm: 5.419, laps: 57, corners: 16,
    downforceReq: 9, downforce: 9, topSpeed: 8,
    tyreWearFactor: 1.44, tyreDeg: 3,
    overtakingDifficulty: 0.52, pitLaneLossSec: 23.5,
    sectorsPct: [0.36, 0.33, 0.31], drsZones: 1,
    rainChance: 0.02, hasSprint: false, baseLap: 84.0, startOffset: 0.04,
    svgPath: 'M 374,306 L 136,306 C 90,306 78,262 104,242 L 134,228 L 116,188 L 138,140 C 166,94 218,92 256,120 C 276,136 254,174 286,184 L 336,144 L 368,94 L 424,92 L 448,124 L 484,110 C 526,124 532,190 494,234 L 456,256 C 458,292 424,306 374,306 Z',
    path: 'M 374,306 L 136,306 C 90,306 78,262 104,242 L 134,228 L 116,188 L 138,140 C 166,94 218,92 256,120 C 276,136 254,174 286,184 L 336,144 L 368,94 L 424,92 L 448,124 L 484,110 C 526,124 532,190 494,234 L 456,256 C 458,292 424,306 374,306 Z'
  },
  {
    round: 23, startMonth: 12, startDay: 4, endDay: 6, dateLabel: '4-6 Dic',
    name: 'Abu Dhabi', circuit: 'Yas Marina', flag: '🇦🇪',
    lengthKm: 5.281, laps: 58, corners: 16,
    downforceReq: 7, downforce: 7, topSpeed: 8,
    tyreWearFactor: 1.06, tyreDeg: 2,
    overtakingDifficulty: 0.48, pitLaneLossSec: 22.0,
    sectorsPct: [0.22, 0.42, 0.36], drsZones: 2,
    rainChance: 0.02, hasSprint: false, baseLap: 86.2, startOffset: 0.035,
    svgPath: 'M 346,82 L 194,82 L 154,116 L 122,134 L 94,132 L 86,178 L 106,214 C 86,246 106,274 148,262 L 426,256 L 452,282 L 486,282 L 516,254 C 524,188 494,126 436,104 L 398,124 L 386,164 L 344,154 L 334,114 Z',
    path: 'M 346,82 L 194,82 L 154,116 L 122,134 L 94,132 L 86,178 L 106,214 C 86,246 106,274 148,262 L 426,256 L 452,282 L 486,282 L 516,254 C 524,188 494,126 436,104 L 398,124 L 386,164 L 344,154 L 334,114 Z'
  }
];

const TYRE_COMPOUNDS = {
  S: { id: 'S', name: 'Soft', short: 'S', color: '#ff3b30', text: '#ffffff', paceBonus: -1.15, degRate: 4.35, wet: 0 },
  M: { id: 'M', name: 'Medium', short: 'M', color: '#ffcc00', text: '#000000', paceBonus: -0.45, degRate: 2.75, wet: 0 },
  H: { id: 'H', name: 'Hard', short: 'H', color: '#f2f2f7', text: '#000000', paceBonus: 0.10, degRate: 1.85, wet: 0 },
  I: { id: 'I', name: 'Inter', short: 'I', color: '#34c759', text: '#041f0e', paceBonus: 1.75, degRate: 2.25, wet: 1 },
  W: { id: 'W', name: 'Wet', short: 'W', color: '#007aff', text: '#ffffff', paceBonus: 3.30, degRate: 1.75, wet: 2 }
};

const MAX_SEASON_RND_PACKAGES = 7;
const ATR_BASE_HOURS_BY_RANK = [135, 145, 155, 165, 175, 185, 195, 205, 215, 225, 235];
const ATR_EXTRA_SESSION_HOURS = 24;

const RND_TIERS = {
  minor: {
    id: 'minor',
    label: 'Piccolo Affinamento',
    partHint: 'Ala / Freni',
    cost: 1.8,
    days: 18,
    gain: 0.6,
    corrRisk: 0.10,
    atrHours: 20,
    minFactoryLevel: 1,
    maxPerSeason: null,
    desc: 'Ala/Freni (€1.8M · 18 gg · 20h ATR · Rischio corr. 10%)'
  },
  standard: {
    id: 'standard',
    label: 'Pacchetto Medio',
    partHint: 'Fondo / Pance',
    cost: 5.5,
    days: 35,
    gain: 1.8,
    corrRisk: 0.18,
    atrHours: 38,
    minFactoryLevel: 2,
    maxPerSeason: null,
    desc: 'Fondo/Pance (€5.5M · 35 gg · 38h ATR · Rischio corr. 18%)'
  },
  major: {
    id: 'major',
    label: 'Aggiornamento Maggiore',
    partHint: 'Telaio / Sospensioni',
    cost: 11.5,
    days: 55,
    gain: 3.5,
    corrRisk: 0.25,
    atrHours: 62,
    minFactoryLevel: 5,
    maxPerSeason: 2,
    desc: 'Telaio/Sospensioni (€11.5M · 55 gg · 62h ATR · Fabbrica Lv.5+ · Max 2/stag.)'
  }
};

const HQ_BASE_COSTS = [4.8, 6.8, 9.5, 13.0, 17.5, 22.5, 28.0, 34.5, 42.0];
const HQ_BASE_DAYS = [14, 21, 28, 36, 45, 55, 66, 78, 92];

const HQ_FACILITIES = {
  factory: {
    key: 'factory',
    label: 'Fabbrica & Produzione',
    shortLabel: 'Fabbrica',
    icon: '🏭',
    maxLevel: 10,
    costMult: 1.15,
    daysMult: 1.10,
    desc: 'Determina gli slot R&D contemporanei (2 slot da Lv.4), sblocca Aggiornamenti Maggiori (Lv.5) e velocizza la produzione fino a -15%.'
  },
  windTunnel: {
    key: 'windTunnel',
    label: 'Galleria del Vento & CFD',
    shortLabel: 'Galleria Vento',
    icon: '💨',
    maxLevel: 10,
    costMult: 1.20,
    daysMult: 1.15,
    desc: 'Riduce il rischio di anomalia correlazione pista-galleria e garantisce ore di calibrazione CFD/ATR extra a semestre.'
  },
  simulator: {
    key: 'simulator',
    label: 'Simulatore & Telemetria',
    shortLabel: 'Simulatore',
    icon: '🎮',
    maxLevel: 10,
    costMult: 1.00,
    daysMult: 1.00,
    desc: 'Migliora confidenza base in FP1 (46%-62%), accelera l\'XP al simulatore e potenzia la Ricerca Stagione Futura.'
  },
  medical: {
    key: 'medical',
    label: 'Centro Medico & Infermeria',
    shortLabel: 'Centro Medico',
    icon: '🏥',
    maxLevel: 10,
    costMult: 0.85,
    daysMult: 0.85,
    desc: 'Accelera il recupero giornaliero della fatica di piloti e meccanici pit crew e riduce lo stress fisico nei GP.'
  },
  scouting: {
    key: 'scouting',
    label: 'Accademia & Scouting Piloti',
    shortLabel: 'Scouting & Academy',
    icon: '🏋️',
    maxLevel: 10,
    costMult: 0.85,
    daysMult: 0.90,
    desc: 'Potenzia la crescita XP dei piloti giovani, riduce i bonus firma sul mercato (fino a -18%) e aumenta l\'appeal nelle trattative.'
  },
  hqCommercial: {
    key: 'hqCommercial',
    label: 'Sede Centrale & Hospitality',
    shortLabel: 'Sede & Hospitality',
    icon: '🏛️',
    maxLevel: 10,
    costMult: 1.05,
    daysMult: 1.00,
    desc: 'Genera ricavi commerciali extra per ogni GP (fuori Cap) e accresce il prestigio della scuderia sul mercato piloti.'
  }
};

const INITIAL_TEAM_HQ = {
  mercedes: { factory: 9, windTunnel: 9, simulator: 9, medical: 8, scouting: 8, hqCommercial: 9 },
  ferrari:  { factory: 8, windTunnel: 8, simulator: 8, medical: 8, scouting: 7, hqCommercial: 9 },
  redbull:  { factory: 8, windTunnel: 8, simulator: 8, medical: 7, scouting: 8, hqCommercial: 8 },
  mclaren:  { factory: 8, windTunnel: 8, simulator: 8, medical: 7, scouting: 7, hqCommercial: 8 },
  vcarb:    { factory: 6, windTunnel: 6, simulator: 6, medical: 5, scouting: 7, hqCommercial: 5 },
  alpine:   { factory: 6, windTunnel: 5, simulator: 5, medical: 5, scouting: 5, hqCommercial: 5 },
  aston:    { factory: 7, windTunnel: 7, simulator: 6, medical: 6, scouting: 5, hqCommercial: 7 },
  audi:     { factory: 5, windTunnel: 5, simulator: 5, medical: 5, scouting: 4, hqCommercial: 5 },
  haas:     { factory: 4, windTunnel: 5, simulator: 4, medical: 5, scouting: 4, hqCommercial: 4 },
  williams: { factory: 4, windTunnel: 5, simulator: 4, medical: 5, scouting: 5, hqCommercial: 5 },
  cadillac: { factory: 3, windTunnel: 3, simulator: 3, medical: 4, scouting: 3, hqCommercial: 4 }
};

const NEXT_SEASON_RND_OPTIONS = [
  { id: 'ns_5', amount: 5.0, label: 'Ricerca Base Prossimo Anno', resetMitigation: 0.04, statBoost: 0.4 },
  { id: 'ns_10', amount: 10.0, label: 'Programma Avanzato Prossimo Anno', resetMitigation: 0.08, statBoost: 0.85 }
];

const WEEKLY_FOCUS_OPTIONS = {
  physical: {
    id: 'physical',
    label: 'Allenamento Fisico & Riflessi',
    shortLabel: 'Fisico & Riflessi',
    icon: '🏋️',
    cost: 0,
    fatigueDelta: 4,
    desc: 'Migliora costanza e frena il calo dei veterani (-10% efficacia se morale < 40).'
  },
  simulator: {
    id: 'simulator',
    label: 'Sessione Simulatore',
    shortLabel: 'Simulatore',
    icon: '🎮',
    cost: 0,
    fatigueDelta: 10,
    desc: 'Affina assetto e +3% morale se l\'auto ha ricevuto sviluppi recenti (piccolo boost OVR solo under 31, +10% fatica).'
  },
  psych: {
    id: 'psych',
    label: 'Supporto Psicologico & Media Shield',
    shortLabel: 'Supporto Psicologico',
    icon: '🧠',
    cost: 0.4,
    fatigueDelta: -4,
    desc: 'Costo €0.4M: recupero +10% morale immediato e scudo anti-crollo post-gara.'
  }
};

const ACADEMY_ROOKIES_POOL = [
  { id: 'fornaroli', name: 'Leonardo Fornaroli', code: 'FOR', number: 28, ovr: 79, potential: 91, pace: 81, cons: 79, tyreMgmt: 78, age: 21, contract: 2, salary: 1.8, trait: 'tactician', preferredDna: 'balanced', acceptsSupport: true },
  { id: 'marti', name: 'Pepe Martí', code: 'MAR', number: 38, ovr: 77, potential: 88, pace: 79, cons: 77, tyreMgmt: 76, age: 21, contract: 2, salary: 1.5, trait: 'attacker', preferredDna: 'balanced', acceptsSupport: true },
  { id: 'mini', name: 'Gabriele Minì', code: 'MIN', number: 48, ovr: 78, potential: 89, pace: 80, cons: 78, tyreMgmt: 78, age: 21, contract: 2, salary: 1.5, trait: 'wet_ace', preferredDna: 'balanced', acceptsSupport: true },
  { id: 'browning', name: 'Luke Browning', code: 'BRO', number: 45, ovr: 77, potential: 87, pace: 78, cons: 78, tyreMgmt: 77, age: 23, contract: 2, salary: 1.5, trait: 'team_player', preferredDna: 'topSpeed', acceptsSupport: true },
  { id: 'camara', name: 'Rafael Câmara', code: 'CAM', number: 39, ovr: 78, potential: 90, pace: 80, cons: 77, tyreMgmt: 77, age: 20, contract: 2, salary: 1.5, trait: 'attacker', preferredDna: 'downforce', acceptsSupport: true },
  { id: 'dunne', name: 'Alex Dunne', code: 'DUN', number: 89, ovr: 76, potential: 88, pace: 79, cons: 74, tyreMgmt: 75, age: 20, contract: 2, salary: 1.4, trait: 'hothead', preferredDna: 'topSpeed', acceptsSupport: true }
];

const ROOKIE_FIRST_NAMES = ['Matteo', 'Luca', 'Enzo', 'Noah', 'Elias', 'Liam', 'Hugo', 'Sacha', 'Kenji', 'Thiago', 'Marco', 'Callum'];
const ROOKIE_LAST_NAMES = ['Bellini', 'Moretti', 'Vandenberg', 'Sorensen', 'Kowalski', 'Takahashi', 'Mendes', 'Richter', 'Ferreira', 'De Vriesi', 'Lindqvist', 'Navarro'];

const STAFF_ROLES = {
  headAero: {
    id: 'headAero',
    label: 'Capo Aerodinamico',
    shortLabel: 'Capo Aero',
    icon: '📐',
    desc: 'Velocizza lo sviluppo dei pacchetti R&D in fabbrica e riduce il rischio di anomalie di correlazione.'
  },
  raceEngineer: {
    id: 'raceEngineer',
    label: 'Ingegnere di Pista',
    shortLabel: 'Ing. di Pista',
    icon: '🎧',
    desc: 'Migliora la confidenza iniziale del setup (FP1 e Simulatore) e coordina finestre pit & team radio in gara.'
  }
};

const INITIAL_TEAM_STAFF = {
  mercedes: {
    headAero: { id: 'ha_mer', name: 'J. Owen', role: 'headAero', rating: 90, specialty: 'Efficienza carico & CFD', upgradesUsed: 0 },
    raceEngineer: { id: 're_mer', name: 'P. Bonnington', role: 'raceEngineer', rating: 91, specialty: 'Strategia & Passo Gara', upgradesUsed: 0 }
  },
  ferrari: {
    headAero: { id: 'ha_fer', name: 'D. Tondi', role: 'headAero', rating: 88, specialty: 'Fondo & Flussi Venturi', upgradesUsed: 0 },
    raceEngineer: { id: 're_fer', name: 'B. Bozzi', role: 'raceEngineer', rating: 88, specialty: 'Qualifica & Setup Finestra', upgradesUsed: 0 }
  },
  redbull: {
    headAero: { id: 'ha_rbr', name: 'E. Balbo', role: 'headAero', rating: 89, specialty: 'Carico ad alta velocità', upgradesUsed: 0 },
    raceEngineer: { id: 're_rbr', name: 'G. Lambiase', role: 'raceEngineer', rating: 92, specialty: 'Undercut & Gestione Gara', upgradesUsed: 0 }
  },
  mclaren: {
    headAero: { id: 'ha_mcl', name: 'P. Prodromou', role: 'headAero', rating: 90, specialty: 'Sviluppo continuo R&D', upgradesUsed: 0 },
    raceEngineer: { id: 're_mcl', name: 'W. Joseph', role: 'raceEngineer', rating: 89, specialty: 'Bilanciamento & Gomme', upgradesUsed: 0 }
  },
  vcarb: {
    headAero: { id: 'ha_vcb', name: 'T. Goss', role: 'headAero', rating: 82, specialty: 'Pacchetti compatti', upgradesUsed: 0 },
    raceEngineer: { id: 're_vcb', name: 'P. Hamelin', role: 'raceEngineer', rating: 83, specialty: 'Setup piste cittadine', upgradesUsed: 0 }
  },
  alpine: {
    headAero: { id: 'ha_alp', name: 'D. Sanchez', role: 'headAero', rating: 83, specialty: 'Resistenza aerodinamica', upgradesUsed: 0 },
    raceEngineer: { id: 're_alp', name: 'J. Peckett', role: 'raceEngineer', rating: 82, specialty: 'Gestione energia & stint', upgradesUsed: 0 }
  },
  haas: {
    headAero: { id: 'ha_haa', name: 'A. De Zordo', role: 'headAero', rating: 80, specialty: 'Ottimizzazione budget Cap', upgradesUsed: 0 },
    raceEngineer: { id: 're_haa', name: 'G. Gannon', role: 'raceEngineer', rating: 81, specialty: 'Degrado pneumatici', upgradesUsed: 0 }
  },
  audi: {
    headAero: { id: 'ha_aud', name: 'J. Monchaux', role: 'headAero', rating: 81, specialty: 'Correlazione galleria', upgradesUsed: 0 },
    raceEngineer: { id: 're_aud', name: 'S. Mächler', role: 'raceEngineer', rating: 80, specialty: 'Telemetria & Affidabilità', upgradesUsed: 0 }
  },
  williams: {
    headAero: { id: 'ha_wil', name: 'P. Fry', role: 'headAero', rating: 80, specialty: 'Basso drag & DRS', upgradesUsed: 0 },
    raceEngineer: { id: 're_wil', name: 'G. D\'Alleva', role: 'raceEngineer', rating: 81, specialty: 'Telemetria passo gara', upgradesUsed: 0 }
  },
  aston: {
    headAero: { id: 'ha_ast', name: 'E. Cardile', role: 'headAero', rating: 84, specialty: 'Concetti alto carico', upgradesUsed: 0 },
    raceEngineer: { id: 're_ast', name: 'C. Cronin', role: 'raceEngineer', rating: 82, specialty: 'Assetto bagnato & stints', upgradesUsed: 0 }
  },
  cadillac: {
    headAero: { id: 'ha_cad', name: 'N. Chester', role: 'headAero', rating: 78, specialty: 'Telaio robusto', upgradesUsed: 0 },
    raceEngineer: { id: 're_cad', name: 'M. Slade', role: 'raceEngineer', rating: 79, specialty: 'Gara conservativa', upgradesUsed: 0 }
  }
};

const STAFF_CANDIDATES_POOL = [
  { id: 'cand_ha_1', name: 'D. Fallows', role: 'headAero', rating: 87, specialty: 'Sviluppo fondo & diffusore', hireCost: 6.5, upgradesUsed: 0 },
  { id: 'cand_ha_2', name: 'L. Resta', role: 'headAero', rating: 86, specialty: 'Correlazione CFD-Pista', hireCost: 5.8, upgradesUsed: 0 },
  { id: 'cand_ha_3', name: 'M. Elliott', role: 'headAero', rating: 89, specialty: 'Efficienza alta velocità', hireCost: 8.0, upgradesUsed: 0 },
  { id: 'cand_ha_4', name: 'S. Sassi', role: 'headAero', rating: 83, specialty: 'Produzione rapida ali', hireCost: 4.0, upgradesUsed: 0 },
  { id: 'cand_ha_5', name: 'G. Bell', role: 'headAero', rating: 91, specialty: 'Architettura telaio top team', hireCost: 10.5, upgradesUsed: 0 },
  { id: 'cand_re_1', name: 'R. Smedley', role: 'raceEngineer', rating: 87, specialty: 'Letture gomme & undercut', hireCost: 6.2, upgradesUsed: 0 },
  { id: 'cand_re_2', name: 'X. Marcos', role: 'raceEngineer', rating: 85, specialty: 'Giro secco & Q3', hireCost: 5.0, upgradesUsed: 0 },
  { id: 'cand_re_3', name: 'J. Stallard', role: 'raceEngineer', rating: 88, specialty: 'Strategia meteo variabile', hireCost: 7.0, upgradesUsed: 0 },
  { id: 'cand_re_4', name: 'M. Longo', role: 'raceEngineer', rating: 82, specialty: 'Setup base bilanciato', hireCost: 3.6, upgradesUsed: 0 },
  { id: 'cand_re_5', name: 'R. Bird', role: 'raceEngineer', rating: 90, specialty: 'Simulatore & Finestra Pit', hireCost: 9.2, upgradesUsed: 0 }
];


