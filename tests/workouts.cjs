const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const local = new Map();
const frontend = vm.createContext({
  localStorage: {
    get length() { return local.size; },
    key: index => [...local.keys()][index],
    getItem: key => local.get(key) ?? null,
    setItem: (key, value) => local.set(key, value),
    removeItem: key => local.delete(key)
  },
  window: {}
});
vm.runInContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], frontend);
const exercise = {
  name: 'Fly pecho en máquina', weight: 25, unit: 'kg', reps: '10, 9, 8',
  notes: 'Bilateral | RIR 2 | [Serie 0: 15 kg x 12]'
};
assert.equal(frontend.exerciseVolume(exercise), 855);
assert.equal(frontend.exerciseVolume({ ...exercise, notes: '' }), 675);
assert.equal(frontend.readWarmup({ notes: '' }), null);
assert.equal(frontend.readWarmup({ notes: '[Serie 0: 15 kg x 0]' }), null);
assert.equal(frontend.exerciseVolume({ ...exercise, notes: '[Serie 0: 22 lbs x 10]' }), 775);
assert.equal(frontend.readWarmup(exercise).reps, 12);
const plan = frontend.exercisePlan(exercise.name);
assert.deepEqual([plan.series, plan.min, plan.max], [2, 10, 15]);
assert.equal(frontend.exercisePlan('Máquina hack horizontal').rest, '3:00 min');
const advise = (record, step = 0, history = [record], context = {}) =>
  frontend.getAdvice(record, step, 2, plan, { history, ...context });
const record = (date, reps = '15, 15', patch = {}) => ({
  ...exercise, date, reps, notes: 'Bilateral | RIR 2 | 2:00 min | [Posición: 4]', ...patch
});
const top = record('2026-11-24');
const prior = record('2026-11-21');
assert.equal(advise(exercise).cls, 'tag keep');
assert.match(advise(record(top.date, '13, 11')).txt, /serie 2/);
assert.match(advise(record(top.date, '15')).txt, /Completa las series/);
assert.match(advise(top, 1.25).txt, /una vez más/);
const progression = advise(top, 1.25, [top, prior]);
assert.match(progression.txt, /26\.25 kg/);
frontend.Option = function(label, value) { this.label = label; this.value = value; };
const weights = [{ value: '26' }, { value: '26.5' }];
const weightSelect = { options: weights, add: (option, next) => weights.splice(weights.indexOf(next), 0, option) };
frontend.ensureWeightOption(weightSelect, progression.recommendedWeight);
frontend.ensureWeightOption(weightSelect, progression.recommendedWeight);
assert.deepEqual(weights.map(option => option.value), ['26', '26.25', '26.5']);
assert.match(advise(top, 0, [top, prior]).txt, /salto de tu máquina/);
assert.match(advise(top, 5, [top, prior]).txt, /Gana margen/);
assert.equal(advise({ ...top, reps: '17, 17' }, 5, [record(top.date, '17, 17'), record(prior.date, '17, 17')]).recommendedWeight, 30);
assert.match(advise({ ...top, notes: 'Bilateral | 2:00 min | Objetivo (RIR 2)' }, 2.5).txt, /registra el RIR/);
assert.match(advise({ ...top, notes: 'Bilateral | RIR 1' }, 2.5).txt, /entrar en el rango/);
assert.equal(advise({ ...top, reps: '15, 8' }, 2.5).recommendedRest, 150);
assert.equal(advise({ ...top, reps: '15, 8', notes: top.notes.replace('2:00', '4:00') }, 2.5).recommendedRest, undefined);
assert.equal(frontend.exerciseTargetText(plan, 2, 150), '2 × 10–15 reps · RIR 2 · 2:30 min de descanso');
assert.equal(advise({ ...top, status: '❎' }, 2.5, [top, prior]).cls, 'tag err');
assert.match(advise(top, 2.5, [top, prior], { status: '📉' }).txt, /Repite/);
assert.equal(advise({ ...top, reps: '15, NA' }, 2.5).cls, 'tag keep');
assert.equal(advise({ ...top, weight: 0 }, 2.5).recommendedWeight, undefined);
assert.equal(advise(top, 2.5, [top, prior], { position: 8 }).recommendedWeight, undefined);
assert.equal(advise(top, 2.5, [top, prior], { setup: 'Unilateral' }).recommendedWeight, undefined);
assert.equal(advise(top, 2.5, [top, prior], { rest: 180 }).recommendedWeight, undefined);
assert.equal(advise(top, 2.5, [top, { ...prior, notes: prior.notes.replace('4]', '8]') }]).recommendedWeight, undefined);
assert.equal(advise(top, 2.5, [top, { ...prior, notes: prior.notes.replace('RIR 2', 'RIR 0') }]).recommendedWeight, undefined);
const stable = ['2026-11-24', '2026-11-17', '2026-11-10'].map(date => record(date, '13, 12'));
assert.match(advise(stable[0], 2.5, stable).txt, /3 sesiones sin avance/);
const decline = stable.map((entry, i) => ({ ...entry, reps: `${11 + i}, 11` }));
assert.match(advise(decline[0], 2.5, decline).txt, /recuperación/);
assert.equal(frontend.exerciseRir({ notes: 'En máquina | 2:00 min | Objetivo (RIR 2) | Nota del ejercicio: "RIR 0"' }), null);

const latest = { ...exercise, reps: '10, 10, 9', notes: exercise.notes.replace('15 kg x 12', '15 kg x 1') };
assert.equal(frontend.compareExerciseSessions(exercise, latest), 'Misma carga · +2 repeticiones totales');
assert.equal(frontend.compareExerciseSessions(exercise, { ...latest, reps: '10, 10, 9, 8' }), '');
assert.equal(frontend.compareExerciseSessions(exercise, { ...latest, notes: 'Unilateral | RIR 2' }), '');
assert.equal(frontend.compareExerciseSessions(exercise, { ...exercise, weight: 27.5 }), '+2.5 kg con las mismas repeticiones por serie');
const historicalTriceps = frontend.calibratedPlateLoad({ name: 'Tríceps polea', weight: 44, unit: 'kg', reps: '12, 12' });
assert.equal(historicalTriceps.weight, 22);
assert.match(advise(historicalTriceps).txt, /unilateral/);
assert.equal(frontend.calibratedPlateLoad({ ...historicalTriceps, historicalBilateral: false, weight: 36, notes: 'Unilateral · Doble polea' }).weight, 36);
frontend.rows = [
  { date: '2026-11-18', split: 'Superior', exercises: [exercise] },
  { date: '2026-11-23', split: 'Superior', exercises: [latest] },
  { date: '', split: 'Superior', exercises: [{ ...latest, weight: 99 }] }
];
vm.runInContext('workouts = sanitizeWorkoutsList(rows)', frontend);
assert.equal(frontend.recentExerciseRecords(exercise.name, 'Superior', '2026-11-23')[0].reps, exercise.reps);
assert.equal(frontend.recentExerciseRecords(exercise.name, 'Superior', '2026-11-24')[0].reps, latest.reps);
assert.equal(frontend.recentExerciseRecords(exercise.name, 'Inferior', '2026-11-24').length, 0);

const flySessions = [prior, top, record('2026-11-27', '11, 10')].map(entry => ({
  date: entry.date, split: 'Superior', exercises: [entry]
}));
const steps = { [frontend.loadStepKey(exercise.name, exercise.unit)]: 1.25 };
const next = frontend.nextWorkoutAdvice(flySessions, top.date, 'Superior', 2, steps);
assert.equal(next.length, 1);
assert.match(next[0].action, /26\.25 kg/, 'the just-saved session is included, with future sessions excluded');
assert.match(next[0].target, /2 × 10–15 reps · RIR 2 · 2:00 min/);
assert.equal(frontend.nextWorkoutAdvice(flySessions, prior.date, 'Superior', 2, steps)[0].action, 'Confirma el tope una vez más');
assert.equal(frontend.nextWorkoutAdvice(flySessions, top.date, 'Inferior', 2, steps).length, 0);
const nextWithDrop = frontend.nextWorkoutAdvice([{ ...flySessions[1],
  exercises: [{ ...top, reps: '15, 8' }]
}], top.date, 'Superior', 2, steps);
assert.match(nextWithDrop[0].target, /2:30 min/);

const chest = { ...record('2026-11-24', '9, 8, 0'), name: 'Chest press vertical en máquina' };
const volume = frontend.muscleVolume([
  { date: chest.date, split: 'Superior', exercises: [chest, chest, { ...exercise, status: '❎' }] },
  { date: chest.date, split: 'Core', exercises: [exercise] },
  { date: '2026-11-25', split: 'Superior', exercises: [exercise] }
], '2026-11-18', '2026-11-24');
assert.equal(volume.totals.Pectoral.direct, 2);
assert.equal(volume.totals.Tríceps.indirect, 1);
assert.equal(volume.uncertainEffort, 0);
assert.equal(frontend.plannedMuscleVolume().Pectoral, 10);
assert.equal(frontend.plannedMuscleVolume().Dorsales, 8);
assert.equal(frontend.plannedMuscleVolume().Cuádriceps, 10);
assert.equal(frontend.compareExerciseSessions(prior, { ...top, reps: '16, 16', notes: top.notes.replace('4]', '8]') }), '');
assert.equal(frontend.compareExerciseSessions(prior, { ...top, reps: '16, 16', notes: top.notes.replace('2:00', '3:00') }), '');

local.set('gym_draft_v1_2026-11-21_Superior', JSON.stringify({ exercises: [{ reps: ['', ''] }] }));
local.set('gym_draft_v1_2026-11-20_Superior', JSON.stringify({ exercises: [{ reps: ['10', ''] }], updatedAt: 55 }));
local.set('gym_draft_v1_2026-11-21_Inferior', JSON.stringify({ exercises: [{ reps: ['0', '10', ''] }] }));
local.set('gym_draft_v1_2026-11-22_Inferior', JSON.stringify({ exercises: [{ reps: ['15'] }], updatedAt: 99 }));
assert.equal(frontend.resumeCandidate('2026-11-21').split, 'Inferior');
assert.equal(frontend.resumeCandidate('2026-11-21').series, 2);
local.delete('gym_draft_v1_2026-11-21_Inferior');
assert.equal(frontend.resumeCandidate('2026-11-21').date, '2026-11-20');
local.delete('gym_draft_v1_2026-11-20_Superior');
assert.equal(frontend.resumeCandidate('2026-11-21'), undefined);
assert.equal(frontend.restSeconds('2:30 min'), 150);
assert.equal(frontend.restSeconds('1:30 min'), 90);
assert.equal(frontend.restSeconds('1:99 min'), 0);
assert.equal(frontend.secondsRemaining(90500, 89200), 2);
assert.equal(frontend.secondsRemaining(90500, 92000), 0);

const timerNodes = new Map();
frontend.document = {
  getElementById(id) {
    if (!timerNodes.has(id)) timerNodes.set(id, {});
    return timerNodes.get(id);
  }
};
frontend.setInterval = () => 1;
frontend.clearInterval = () => {};
const checkbox = frontend.document.getElementById('restTimerEnabled');
const restCard = { dataset: { name: exercise.name }, querySelector: () => ({ value: '1:30 min' }) };
frontend.startRestTimer(restCard, 2);
assert.equal(local.has('gym_rest_timer_v1'), false);
checkbox.checked = true;
frontend.startRestTimer(restCard, 2);
const clock = JSON.parse(local.get('gym_rest_timer_v1'));
assert.equal(clock.series, 2);
assert.equal(frontend.secondsRemaining(clock.deadline), 90);
assert.equal(frontend.document.getElementById('restTimer').hidden, false);
frontend.stopRestTimer();
assert.equal(local.has('gym_rest_timer_v1'), false);
assert.equal(frontend.document.getElementById('restTimer').hidden, true);

const backend = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(root, 'Code.gs.js'), 'utf8'), backend);
let written;
const sheet = {
  getDataRange: () => ({ getValues: () => [[]] }),
  getLastRow: () => 1,
  getRange: () => ({ setValues: values => { written = values; } })
};
backend.saveWorkoutRows(sheet, {
  date: '2026-11-19', split: 'Superior', sessionNotes: 'RIR 2', exercises: [exercise]
});
assert.match(written[0][9], /\[Serie 0: 15 kg x 12\]/);
assert.equal(written[0][7], "'10, 9, 8");
written[0][7] = '10, 9, 8'; // Sheets removes the text-prefix apostrophe when reading.
const sessions = backend.readWorkoutsFromSheet({ getDataRange: () => ({ getValues: () => [[], ...written] }) });
assert.equal(frontend.exerciseVolume(sessions[0].exercises[0]), 855);
assert.equal(sessions[0].exercises[0].reps, exercise.reps);
console.log('OK: planificación por ejercicio, volumen muscular, doble progresión, orden, recuperación, borradores y temporizador.');

for (const [name,weight,expected] of [
  ["Chest press vertical en máquina",30,20],
  ["Femoral sentado en máquina",40,30],
  ["Máquina hack horizontal",84,74],
  ["Bíceps predicador en máquina",30,25],
  ["Levantamiento horizontal hombros unilateral en polea",14,10]
]) assert.equal(frontend.warmupGuide(name,weight,"kg").weight,expected);
assert.equal(frontend.warmupGuide("Fly pecho en máquina",55,"kg",5).weight,45);
assert.equal(frontend.warmupGuide("Fly pecho en máquina",4,"kg").weight,undefined);
assert.match(frontend.warmupGuide("Fly pecho en máquina",100,"lbs",5).text,/80 lbs × 5–6 reps · RIR 4/);
