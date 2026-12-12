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
  { id: 'ferrari', name: 'Scuderia Ferrari HP', short: 'FER', color: '#e10600', budget: 226.0, aero: 89, pu: 88, chassis: 88, rel: 86, objective: 2, prestige: 94, dna: 'balanced', hierarchy: 'equal', fanPassion: 96, tpName: 'F. Vasseur' },
  { id: 'redbull', name: 'Oracle Red Bull Racing', short: 'RBR', color: '#1e41ff', budget: 228.0, aero: 91, pu: 90, chassis: 89, rel: 88, objective: 1, prestige: 95, dna: 'downforce', hierarchy: '1st_2nd', fanPassion: 85, tpName: 'L. Mekies' },
  { id: 'mclaren', name: 'McLaren Mastercard F1 Team', short: 'MCL', color: '#ff8000', budget: 224.0, aero: 91, pu: 90, chassis: 90, rel: 88, objective: 1, prestige: 92, dna: 'balanced', hierarchy: 'equal', fanPassion: 89, tpName: 'A. Stella' },
  { id: 'mercedes', name: 'Mercedes-AMG Petronas F1 Team', short: 'MER', color: '#00d2be', budget: 222.0, aero: 88, pu: 90, chassis: 88, rel: 89, objective: 2, prestige: 93, dna: 'topSpeed', hierarchy: '1st_2nd', fanPassion: 86, tpName: 'T. Wolff' },
  { id: 'aston', name: 'Aston Martin Aramco F1 Team', short: 'AST', color: '#006f62', budget: 194.0, aero: 84, pu: 86, chassis: 84, rel: 84, objective: 5, prestige: 80, dna: 'downforce', hierarchy: '1st_2nd', fanPassion: 74, tpName: 'A. Cowell' },
  { id: 'audi', name: 'Audi F1 Team Revolut', short: 'AUD', color: '#c0c0c0', budget: 188.0, aero: 82, pu: 81, chassis: 83, rel: 80, objective: 6, prestige: 84, dna: 'balanced', hierarchy: 'equal', fanPassion: 82, tpName: 'M. Binotto' },
  { id: 'williams', name: 'Atlassian Williams F1 Team', short: 'WIL', color: '#005aff', budget: 176.0, aero: 80, pu: 85, chassis: 80, rel: 82, objective: 6, prestige: 78, dna: 'topSpeed', hierarchy: 'equal', fanPassion: 80, tpName: 'J. Vowles' },
  { id: 'alpine', name: 'Alpine F1 Team', short: 'ALP', color: '#ff69b4', budget: 172.0, aero: 80, pu: 83, chassis: 81, rel: 80, objective: 7, prestige: 75, dna: 'topSpeed', hierarchy: '1st_2nd', fanPassion: 72, tpName: 'F. Briatore' },
  { id: 'cadillac', name: 'Cadillac F1 Team', short: 'CAD', color: '#eab308', budget: 168.0, aero: 77, pu: 79, chassis: 78, rel: 77, objective: 9, prestige: 76, dna: 'topSpeed', hierarchy: 'equal', fanPassion: 77, tpName: 'G. Lowdon' },
  { id: 'vcarb', name: 'Visa Cash App RB F1 Team', short: 'VCB', color: '#2b4562', budget: 158.0, aero: 79, pu: 84, chassis: 79, rel: 82, objective: 8, prestige: 70, dna: 'balanced', hierarchy: 'equal', fanPassion: 66, tpName: 'A. Permane' },
  { id: 'haas', name: 'TGR Haas F1 Team', short: 'HAA', color: '#b6babd', budget: 154.0, aero: 78, pu: 83, chassis: 78, rel: 80, objective: 8, prestige: 67, dna: 'balanced', hierarchy: 'equal', fanPassion: 65, tpName: 'A. Komatsu' }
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
    svgPath: 'M 250,312 L 128,312 C 88,312 72,286 88,256 L 106,220 C 118,198 92,184 80,160 C 66,130 88,82 132,74 L 222,60 C 266,54 282,88 308,96 C 336,104 352,66 392,58 C 436,48 492,72 512,118 C 532,164 514,224 472,248 C 440,266 436,226 408,228 C 380,230 390,280 360,300 C 336,314 294,312 250,312 Z',
    path: 'M 250,312 L 128,312 C 88,312 72,286 88,256 L 106,220 C 118,198 92,184 80,160 C 66,130 88,82 132,74 L 222,60 C 266,54 282,88 308,96 C 336,104 352,66 392,58 C 436,48 492,72 512,118 C 532,164 514,224 472,248 C 440,266 436,226 408,228 C 380,230 390,280 360,300 C 336,314 294,312 250,312 Z'
  },
  {
    round: 2, startMonth: 3, startDay: 13, endDay: 15, dateLabel: '13-15 Mar',
    name: 'Cina', circuit: 'Shanghai', flag: '🇨🇳',
    lengthKm: 5.451, laps: 56, corners: 16,
    downforceReq: 6, downforce: 6, topSpeed: 8,
    tyreWearFactor: 1.25, tyreDeg: 3,
    overtakingDifficulty: 0.30, pitLaneLossSec: 23.0,
    sectorsPct: [0.31, 0.32, 0.37], drsZones: 2,
    rainChance: 0.15, hasSprint: true, baseLap: 94.6, startOffset: 0.035,
    svgPath: 'M 270,314 L 146,314 C 92,314 68,266 92,226 C 114,188 164,196 168,232 C 172,258 140,270 132,248 C 122,218 158,162 204,132 L 260,96 C 288,78 320,104 306,138 C 294,168 334,188 368,160 L 468,78 C 494,58 530,78 516,118 L 474,232 C 458,274 494,296 462,314 Z',
    path: 'M 270,314 L 146,314 C 92,314 68,266 92,226 C 114,188 164,196 168,232 C 172,258 140,270 132,248 C 122,218 158,162 204,132 L 260,96 C 288,78 320,104 306,138 C 294,168 334,188 368,160 L 468,78 C 494,58 530,78 516,118 L 474,232 C 458,274 494,296 462,314 Z'
  },
  {
    round: 3, startMonth: 3, startDay: 27, endDay: 29, dateLabel: '27-29 Mar',
    name: 'Giappone', circuit: 'Suzuka', flag: '🇯🇵',
    lengthKm: 5.807, laps: 53, corners: 18,
    downforceReq: 9, downforce: 9, topSpeed: 7,
    tyreWearFactor: 1.40, tyreDeg: 3,
    overtakingDifficulty: 0.68, pitLaneLossSec: 22.5,
    sectorsPct: [0.35, 0.38, 0.27], drsZones: 1,
    rainChance: 0.25, hasSprint: false, baseLap: 90.8, startOffset: 0.035,
    svgPath: 'M 260,308 L 156,308 C 116,308 106,272 134,250 L 184,224 C 204,212 178,190 212,174 C 244,160 222,126 254,108 C 286,90 318,128 346,154 L 408,108 C 434,88 424,52 464,52 C 504,52 528,84 514,124 C 500,162 448,176 410,198 L 320,250 C 288,268 340,296 306,308 Z',
    path: 'M 260,308 L 156,308 C 116,308 106,272 134,250 L 184,224 C 204,212 178,190 212,174 C 244,160 222,126 254,108 C 286,90 318,128 346,154 L 408,108 C 434,88 424,52 464,52 C 504,52 528,84 514,124 C 500,162 448,176 410,198 L 320,250 C 288,268 340,296 306,308 Z'
  },
  {
    round: 4, startMonth: 5, startDay: 1, endDay: 3, dateLabel: '1-3 Mag',
    name: 'Miami', circuit: 'Miami', flag: '🇺🇸',
    lengthKm: 5.412, laps: 57, corners: 19,
    downforceReq: 6, downforce: 6, topSpeed: 8,
    tyreWearFactor: 1.00, tyreDeg: 2,
    overtakingDifficulty: 0.42, pitLaneLossSec: 21.5,
    sectorsPct: [0.32, 0.37, 0.31], drsZones: 3,
    rainChance: 0.22, hasSprint: true, baseLap: 89.2, startOffset: 0.035,
    svgPath: 'M 270,308 L 122,308 C 86,308 72,272 98,242 L 138,196 C 154,178 110,160 118,128 C 126,94 176,72 224,78 L 444,86 C 492,88 524,116 516,152 L 494,234 C 484,264 438,242 414,256 C 392,270 398,308 358,308 Z',
    path: 'M 270,308 L 122,308 C 86,308 72,272 98,242 L 138,196 C 154,178 110,160 118,128 C 126,94 176,72 224,78 L 444,86 C 492,88 524,116 516,152 L 494,234 C 484,264 438,242 414,256 C 392,270 398,308 358,308 Z'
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
    svgPath: 'M 280,310 L 126,310 L 96,282 C 74,262 84,224 114,208 L 214,154 L 254,112 L 456,88 C 504,82 532,126 502,162 L 424,228 L 446,274 C 458,298 424,314 392,306 L 348,292 L 326,310 Z',
    path: 'M 280,310 L 126,310 L 96,282 C 74,262 84,224 114,208 L 214,154 L 254,112 L 456,88 C 504,82 532,126 502,162 L 424,228 L 446,274 C 458,298 424,314 392,306 L 348,292 L 326,310 Z'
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
    svgPath: 'M 260,308 L 128,308 L 96,262 C 86,232 108,196 138,162 L 116,120 C 102,94 124,64 162,64 C 198,64 218,92 246,104 C 274,116 294,76 332,76 C 372,76 410,104 452,118 C 498,134 522,174 504,218 C 488,258 438,242 414,268 C 394,290 388,314 352,312 L 322,292 L 296,308 Z',
    path: 'M 260,308 L 128,308 L 96,262 C 86,232 108,196 138,162 L 116,120 C 102,94 124,64 162,64 C 198,64 218,92 246,104 C 274,116 294,76 332,76 C 372,76 410,104 452,118 C 498,134 522,174 504,218 C 488,258 438,242 414,268 C 394,290 388,314 352,312 L 322,292 L 296,308 Z'
  },
  {
    round: 7, startMonth: 6, startDay: 12, endDay: 14, dateLabel: '12-14 Giu',
    name: 'Spagna', circuit: 'Barcellona', flag: '🇪🇸',
    lengthKm: 4.657, laps: 66, corners: 14,
    downforceReq: 8, downforce: 8, topSpeed: 7,
    tyreWearFactor: 1.38, tyreDeg: 3,
    overtakingDifficulty: 0.62, pitLaneLossSec: 22.0,
    sectorsPct: [0.30, 0.39, 0.31], drsZones: 2,
    rainChance: 0.10, hasSprint: false, baseLap: 75.8, startOffset: 0.035,
    svgPath: 'M 280,310 L 128,310 L 94,274 C 72,248 80,192 114,158 C 148,124 206,126 230,158 L 252,188 L 310,116 C 336,84 384,68 446,74 C 498,80 526,122 510,174 L 478,258 C 460,298 408,310 356,310 Z',
    path: 'M 280,310 L 128,310 L 94,274 C 72,248 80,192 114,158 C 148,124 206,126 230,158 L 252,188 L 310,116 C 336,84 384,68 446,74 C 498,80 526,122 510,174 L 478,258 C 460,298 408,310 356,310 Z'
  },
  {
    round: 8, startMonth: 6, startDay: 26, endDay: 28, dateLabel: '26-28 Giu',
    name: 'Austria', circuit: 'Spielberg', flag: '🇦🇹',
    lengthKm: 4.318, laps: 71, corners: 10,
    downforceReq: 6, downforce: 6, topSpeed: 9,
    tyreWearFactor: 1.05, tyreDeg: 2,
    overtakingDifficulty: 0.28, pitLaneLossSec: 19.5,
    sectorsPct: [0.25, 0.43, 0.32], drsZones: 3,
    rainChance: 0.25, hasSprint: false, baseLap: 67.2, startOffset: 0.035,
    svgPath: 'M 280,308 L 124,308 L 96,264 L 194,104 C 216,70 258,72 284,104 L 318,144 L 476,108 C 516,100 532,144 504,186 L 456,256 C 432,292 384,308 336,308 Z',
    path: 'M 280,308 L 124,308 L 96,264 L 194,104 C 216,70 258,72 284,104 L 318,144 L 476,108 C 516,100 532,144 504,186 L 456,256 C 432,292 384,308 336,308 Z'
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
    svgPath: 'M 260,312 L 136,312 C 98,312 88,274 114,244 L 154,202 L 116,170 C 90,148 112,102 156,112 L 222,126 L 266,78 C 294,48 338,60 350,98 C 362,136 394,96 426,110 C 460,126 498,108 514,148 C 530,188 492,248 446,274 C 402,298 336,312 260,312 Z',
    path: 'M 260,312 L 136,312 C 98,312 88,274 114,244 L 154,202 L 116,170 C 90,148 112,102 156,112 L 222,126 L 266,78 C 294,48 338,60 350,98 C 362,136 394,96 426,110 C 460,126 498,108 514,148 C 530,188 492,248 446,274 C 402,298 336,312 260,312 Z'
  },
  {
    round: 10, startMonth: 7, startDay: 17, endDay: 19, dateLabel: '17-19 Lug',
    name: 'Belgio', circuit: 'Spa-Francorchamps', flag: '🇧🇪',
    lengthKm: 7.004, laps: 44, corners: 19,
    downforceReq: 5, downforce: 5, topSpeed: 9,
    tyreWearFactor: 1.24, tyreDeg: 3,
    overtakingDifficulty: 0.22, pitLaneLossSec: 22.5,
    sectorsPct: [0.30, 0.43, 0.27], drsZones: 2,
    rainChance: 0.42, hasSprint: false, baseLap: 105.4, startOffset: 0.035,
    svgPath: 'M 240,310 L 110,310 C 82,310 74,274 96,246 L 146,184 C 176,146 218,86 254,66 C 288,48 326,68 320,104 C 314,136 356,144 378,112 C 402,76 458,64 494,94 C 528,124 522,184 484,226 C 446,268 386,294 316,306 L 284,292 L 264,310 Z',
    path: 'M 240,310 L 110,310 C 82,310 74,274 96,246 L 146,184 C 176,146 218,86 254,66 C 288,48 326,68 320,104 C 314,136 356,144 378,112 C 402,76 458,64 494,94 C 528,124 522,184 484,226 C 446,268 386,294 316,306 L 284,292 L 264,310 Z'
  },
  {
    round: 11, startMonth: 7, startDay: 24, endDay: 26, dateLabel: '24-26 Lug',
    name: 'Ungheria', circuit: 'Budapest', flag: '🇭🇺',
    lengthKm: 4.381, laps: 70, corners: 14,
    downforceReq: 9, downforce: 9, topSpeed: 5,
    tyreWearFactor: 1.12, tyreDeg: 2,
    overtakingDifficulty: 0.84, pitLaneLossSec: 21.0,
    sectorsPct: [0.35, 0.36, 0.29], drsZones: 2,
    rainChance: 0.18, hasSprint: false, baseLap: 78.6, startOffset: 0.035,
    svgPath: 'M 270,310 L 122,310 C 86,310 76,274 104,250 L 170,214 C 194,200 184,158 156,134 C 132,114 148,74 190,72 L 296,68 C 338,66 346,112 378,112 C 412,112 430,74 468,84 C 508,94 524,146 502,196 C 482,240 434,242 408,266 C 384,288 346,310 270,310 Z',
    path: 'M 270,310 L 122,310 C 86,310 76,274 104,250 L 170,214 C 194,200 184,158 156,134 C 132,114 148,74 190,72 L 296,68 C 338,66 346,112 378,112 C 412,112 430,74 468,84 C 508,94 524,146 502,196 C 482,240 434,242 408,266 C 384,288 346,310 270,310 Z'
  },
  {
    round: 12, startMonth: 8, startDay: 21, endDay: 23, dateLabel: '21-23 Ago',
    name: 'Paesi Bassi', circuit: 'Zandvoort', flag: '🇳🇱',
    lengthKm: 4.259, laps: 72, corners: 14,
    downforceReq: 9, downforce: 9, topSpeed: 6,
    tyreWearFactor: 1.22, tyreDeg: 2,
    overtakingDifficulty: 0.78, pitLaneLossSec: 20.5,
    sectorsPct: [0.33, 0.36, 0.31], drsZones: 2,
    rainChance: 0.32, hasSprint: true, baseLap: 72.5, startOffset: 0.035,
    svgPath: 'M 270,310 L 124,310 C 84,310 74,266 106,242 C 138,218 178,240 198,208 C 218,176 168,142 192,102 C 218,58 290,58 326,102 C 354,136 376,174 416,160 C 452,148 476,104 504,132 C 530,158 516,226 472,262 C 432,294 358,310 270,310 Z',
    path: 'M 270,310 L 124,310 C 84,310 74,266 106,242 C 138,218 178,240 198,208 C 218,176 168,142 192,102 C 218,58 290,58 326,102 C 354,136 376,174 416,160 C 452,148 476,104 504,132 C 530,158 516,226 472,262 C 432,294 358,310 270,310 Z'
  },
  {
    round: 13, startMonth: 9, startDay: 4, endDay: 6, dateLabel: '4-6 Set',
    name: 'Italia', circuit: 'Monza', flag: '🇮🇹',
    lengthKm: 5.793, laps: 53, corners: 11,
    downforceReq: 1, downforce: 1, topSpeed: 10,
    tyreWearFactor: 0.82, tyreDeg: 2,
    overtakingDifficulty: 0.25, pitLaneLossSec: 24.5,
    sectorsPct: [0.33, 0.34, 0.33], drsZones: 2,
    rainChance: 0.14, hasSprint: false, baseLap: 81.2, startOffset: 0.035,
    svgPath: 'M 280,310 L 116,310 L 106,288 L 88,288 L 96,210 C 102,150 132,96 184,84 L 240,72 L 254,94 L 444,94 C 492,94 522,130 510,180 L 494,244 C 480,294 426,310 364,310 Z',
    path: 'M 280,310 L 116,310 L 106,288 L 88,288 L 96,210 C 102,150 132,96 184,84 L 240,72 L 254,94 L 444,94 C 492,94 522,130 510,180 L 494,244 C 480,294 426,310 364,310 Z'
  },
  {
    round: 14, startMonth: 9, startDay: 11, endDay: 13, dateLabel: '11-13 Set',
    name: 'Spagna', circuit: 'Madrid', flag: '🇪🇸',
    lengthKm: 5.474, laps: 57, corners: 20,
    downforceReq: 7, downforce: 7, topSpeed: 7,
    tyreWearFactor: 1.02, tyreDeg: 2,
    overtakingDifficulty: 0.74, pitLaneLossSec: 21.5,
    sectorsPct: [0.31, 0.38, 0.31], drsZones: 2,
    rainChance: 0.10, hasSprint: false, baseLap: 85.4, startOffset: 0.035,
    svgPath: 'M 270,308 L 136,308 L 98,274 L 94,202 L 154,186 L 132,120 C 124,92 152,66 196,68 L 320,76 C 362,78 386,120 420,104 C 458,86 508,108 516,162 C 524,218 486,286 426,304 L 350,308 Z',
    path: 'M 270,308 L 136,308 L 98,274 L 94,202 L 154,186 L 132,120 C 124,92 152,66 196,68 L 320,76 C 362,78 386,120 420,104 C 458,86 508,108 516,162 C 524,218 486,286 426,304 L 350,308 Z'
  },
  {
    round: 15, startMonth: 9, startDay: 24, endDay: 26, dateLabel: '24-26 Set',
    name: 'Azerbaigian', circuit: 'Baku', flag: '🇦🇿',
    lengthKm: 6.003, laps: 51, corners: 20,
    downforceReq: 4, downforce: 4, topSpeed: 10,
    tyreWearFactor: 0.78, tyreDeg: 1,
    overtakingDifficulty: 0.32, pitLaneLossSec: 20.5,
    sectorsPct: [0.35, 0.40, 0.25], drsZones: 2,
    rainChance: 0.08, hasSprint: false, isSaturdayRace: true, baseLap: 103.2, startOffset: 0.035,
    svgPath: 'M 280,312 L 96,312 L 94,220 L 148,218 L 150,148 L 106,144 L 112,72 L 266,70 L 296,124 L 354,100 L 382,164 L 504,166 L 502,258 L 434,264 L 414,312 Z',
    path: 'M 280,312 L 96,312 L 94,220 L 148,218 L 150,148 L 106,144 L 112,72 L 266,70 L 296,124 L 354,100 L 382,164 L 504,166 L 502,258 L 434,264 L 414,312 Z'
  },
  {
    round: 16, startMonth: 10, startDay: 2, endDay: 4, dateLabel: '2-4 Ott',
    name: 'Malesia, recupero Bahrain', circuit: 'Sepang', flag: '🇲🇾',
    lengthKm: 5.543, laps: 56, corners: 15,
    downforceReq: 7, downforce: 7, topSpeed: 8,
    tyreWearFactor: 1.34, tyreDeg: 3,
    overtakingDifficulty: 0.26, pitLaneLossSec: 23.0,
    sectorsPct: [0.32, 0.33, 0.35], drsZones: 2,
    rainChance: 0.45, hasSprint: false, baseLap: 93.2, startOffset: 0.035,
    svgPath: 'M 270,312 L 118,312 C 86,312 80,276 112,262 L 198,226 C 224,214 218,176 184,158 L 136,132 C 108,116 120,76 164,74 L 288,70 C 330,68 338,114 316,154 C 296,190 342,202 372,164 L 444,82 C 474,52 526,76 512,126 L 468,242 C 454,278 492,298 460,312 Z',
    path: 'M 270,312 L 118,312 C 86,312 80,276 112,262 L 198,226 C 224,214 218,176 184,158 L 136,132 C 108,116 120,76 164,74 L 288,70 C 330,68 338,114 316,154 C 296,190 342,202 372,164 L 444,82 C 474,52 526,76 512,126 L 468,242 C 454,278 492,298 460,312 Z'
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
    svgPath: 'M 260,312 L 108,312 L 90,264 L 136,246 L 122,190 L 92,150 L 146,84 L 244,74 L 254,132 L 320,126 L 348,80 L 478,94 L 512,166 L 472,258 L 414,254 L 386,312 Z',
    path: 'M 260,312 L 108,312 L 90,264 L 136,246 L 122,190 L 92,150 L 146,84 L 244,74 L 254,132 L 320,126 L 348,80 L 478,94 L 512,166 L 472,258 L 414,254 L 386,312 Z'
  },
  {
    round: 18, startMonth: 10, startDay: 23, endDay: 25, dateLabel: '23-25 Ott',
    name: 'Stati Uniti', circuit: 'Austin', flag: '🇺🇸',
    lengthKm: 5.513, laps: 56, corners: 20,
    downforceReq: 8, downforce: 8, topSpeed: 8,
    tyreWearFactor: 1.32, tyreDeg: 3,
    overtakingDifficulty: 0.34, pitLaneLossSec: 22.0,
    sectorsPct: [0.28, 0.39, 0.33], drsZones: 2,
    rainChance: 0.16, hasSprint: false, baseLap: 96.2, startOffset: 0.035,
    svgPath: 'M 260,310 L 118,310 C 82,310 78,274 110,256 L 166,226 C 186,214 166,184 188,164 C 210,144 190,114 222,94 C 254,74 294,104 334,94 L 468,68 C 510,60 532,98 498,136 L 402,226 C 378,248 446,272 410,302 C 386,320 324,310 260,310 Z',
    path: 'M 260,310 L 118,310 C 82,310 78,274 110,256 L 166,226 C 186,214 166,184 188,164 C 210,144 190,114 222,94 C 254,74 294,104 334,94 L 468,68 C 510,60 532,98 498,136 L 402,226 C 378,248 446,272 410,302 C 386,320 324,310 260,310 Z'
  },
  {
    round: 19, startMonth: 10, startDay: 30, endDay: 32, dateLabel: '30 Ott-1 Nov',
    name: 'Città del Messico', circuit: 'Hermanos Rodríguez', flag: '🇲🇽',
    lengthKm: 4.304, laps: 71, corners: 17,
    downforceReq: 8, downforce: 8, topSpeed: 8,
    tyreWearFactor: 0.94, tyreDeg: 2,
    overtakingDifficulty: 0.54, pitLaneLossSec: 22.5,
    sectorsPct: [0.36, 0.38, 0.26], drsZones: 3,
    rainChance: 0.12, hasSprint: false, baseLap: 78.8, startOffset: 0.035,
    svgPath: 'M 280,310 L 106,310 L 96,268 L 154,244 L 156,162 L 266,86 C 296,66 332,94 316,128 C 300,162 344,174 378,150 L 456,104 C 492,84 520,118 504,166 L 478,242 L 424,254 L 424,296 C 424,312 374,310 280,310 Z',
    path: 'M 280,310 L 106,310 L 96,268 L 154,244 L 156,162 L 266,86 C 296,66 332,94 316,128 C 300,162 344,174 378,150 L 456,104 C 492,84 520,118 504,166 L 478,242 L 424,254 L 424,296 C 424,312 374,310 280,310 Z'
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
    svgPath: 'M 280,310 L 116,310 L 96,266 L 146,232 L 104,158 C 86,124 120,76 174,78 L 414,88 C 470,90 510,124 494,164 L 450,236 L 348,196 L 314,244 L 386,274 C 406,284 392,310 352,310 Z',
    path: 'M 280,310 L 116,310 L 96,266 L 146,232 L 104,158 C 86,124 120,76 174,78 L 414,88 C 470,90 510,124 494,164 L 450,236 L 348,196 L 314,244 L 386,274 C 406,284 392,310 352,310 Z'
  },
  {
    round: 21, startMonth: 11, startDay: 19, endDay: 21, dateLabel: '19-21 Nov',
    name: 'Las Vegas', circuit: 'Las Vegas', flag: '🇺🇸',
    lengthKm: 6.201, laps: 50, corners: 17,
    downforceReq: 2, downforce: 2, topSpeed: 10,
    tyreWearFactor: 0.76, tyreDeg: 1,
    overtakingDifficulty: 0.24, pitLaneLossSec: 21.5,
    sectorsPct: [0.28, 0.34, 0.38], drsZones: 2,
    rainChance: 0.05, hasSprint: false, isSaturdayRace: true, baseLap: 94.8, startOffset: 0.035,
    svgPath: 'M 280,310 L 114,310 L 90,264 C 78,236 106,204 140,210 L 178,218 L 174,148 L 108,136 L 112,74 L 468,74 C 508,74 522,112 504,152 L 466,238 L 414,242 L 408,310 Z',
    path: 'M 280,310 L 114,310 L 90,264 C 78,236 106,204 140,210 L 178,218 L 174,148 L 108,136 L 112,74 L 468,74 C 508,74 522,112 504,152 L 466,238 L 414,242 L 408,310 Z'
  },
  {
    round: 22, startMonth: 11, startDay: 27, endDay: 29, dateLabel: '27-29 Nov',
    name: 'Qatar', circuit: 'Lusail', flag: '🇶🇦',
    lengthKm: 5.419, laps: 57, corners: 16,
    downforceReq: 9, downforce: 9, topSpeed: 8,
    tyreWearFactor: 1.44, tyreDeg: 3,
    overtakingDifficulty: 0.52, pitLaneLossSec: 23.5,
    sectorsPct: [0.36, 0.33, 0.31], drsZones: 1,
    rainChance: 0.02, hasSprint: false, baseLap: 84.0, startOffset: 0.035,
    svgPath: 'M 270,310 L 122,310 C 82,310 74,264 108,236 C 142,208 188,216 196,178 C 204,142 154,116 184,84 C 216,50 290,62 332,96 C 374,130 438,88 486,118 C 528,144 524,218 482,258 C 444,294 366,310 270,310 Z',
    path: 'M 270,310 L 122,310 C 82,310 74,264 108,236 C 142,208 188,216 196,178 C 204,142 154,116 184,84 C 216,50 290,62 332,96 C 374,130 438,88 486,118 C 528,144 524,218 482,258 C 444,294 366,310 270,310 Z'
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
    svgPath: 'M 270,310 L 118,310 L 90,264 C 78,236 106,204 142,196 L 194,184 L 154,104 C 142,80 166,64 198,74 L 434,92 C 482,96 516,130 508,176 L 494,252 C 486,288 448,302 414,284 L 382,250 C 360,228 340,266 352,292 C 360,308 324,310 270,310 Z',
    path: 'M 270,310 L 118,310 L 90,264 C 78,236 106,204 142,196 L 194,184 L 154,104 C 142,80 166,64 198,74 L 434,92 C 482,96 516,130 508,176 L 494,252 C 486,288 448,302 414,284 L 382,250 C 360,228 340,266 352,292 C 360,308 324,310 270,310 Z'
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
  redbull:  { factory: 8, windTunnel: 8, simulator: 8, medical: 7, scouting: 7, hqCommercial: 8 },
  mclaren:  { factory: 8, windTunnel: 8, simulator: 8, medical: 7, scouting: 7, hqCommercial: 7 },
  ferrari:  { factory: 8, windTunnel: 7, simulator: 8, medical: 8, scouting: 7, hqCommercial: 9 },
  mercedes: { factory: 8, windTunnel: 8, simulator: 8, medical: 7, scouting: 8, hqCommercial: 8 },
  aston:    { factory: 7, windTunnel: 7, simulator: 6, medical: 6, scouting: 5, hqCommercial: 6 },
  audi:     { factory: 5, windTunnel: 5, simulator: 5, medical: 5, scouting: 4, hqCommercial: 5 },
  williams: { factory: 4, windTunnel: 5, simulator: 4, medical: 5, scouting: 5, hqCommercial: 5 },
  alpine:   { factory: 5, windTunnel: 5, simulator: 4, medical: 5, scouting: 5, hqCommercial: 4 },
  vcarb:    { factory: 4, windTunnel: 4, simulator: 4, medical: 4, scouting: 6, hqCommercial: 3 },
  cadillac: { factory: 3, windTunnel: 3, simulator: 3, medical: 4, scouting: 3, hqCommercial: 4 },
  haas:     { factory: 3, windTunnel: 4, simulator: 3, medical: 4, scouting: 3, hqCommercial: 3 }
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

