const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const page=fs.readFileSync(require.resolve('../index.html'),'utf8');
const app=vm.createContext({window:{},localStorage:{getItem(){return null},setItem(){}}});
vm.runInContext(page.match(/<script>([\s\S]*?)<\/script>/)[1],app);
const entry=(date,order,reps,rest=100)=>({name:'Chest press vertical en máquina',date,weight:30,unit:'kg',reps,
  notes:'En máquina | RIR 2 | 2:30 min | [Posición: '+order+'] | [Pausas s: '+rest+',-]'});
const current=entry('2026-12-11',6,'10, 9, 8');
const history=[entry('2026-12-09',1,'12, 11, 10'),entry('2026-12-08',6,'12, 11, 10',151),
  entry('2026-12-04',5,'10, 8, 7'),entry('2026-11-29',6,'10, 8, 6')];
const signal=app.progressSignal(current,history);
assert.equal(signal.kind,'up');
assert.equal(signal.ref.date,'2026-12-04');
assert.equal(app.progressSignal({...current,notes:''},history).kind,'');
assert.equal(app.progressSignal({...current,status:'❎'},history).kind,'err');
app.records=[current,...history].map(e=>({date:e.date,split:'Superior',exercises:[e]}));
vm.runInContext(`workouts=records;
nutLogs={'2026-12-10':[{cal:100}], '2026-12-11':[{cal:2300}]};
nutritionPreferences.completeDays={'2026-12-11':true}`,app);
const w=app.weekReport('2026-12-07','2026-12-11');
assert.equal(w.days,1);
assert.equal(w.means.cal,2300);
assert.equal(w.wins.length,1);
assert.equal(w.wins[0].best,true);
const round=[[25,5],[30],[31],[12,14],[18],[16]];
const session=app.coreWorkout('2026-12-11',[round,round,round],'1:30 min','',{seconds:540});
for(const [metric,expected] of Object.entries({total:540,round0:130,'0reps':15,'0s':75,'3s':78,'5reps':48}))
  assert.equal(app.coreSeries(session,metric),expected,metric);
console.log('OK: orden, pausas, RIR, marcas, ingesta parcial y unidades de core.');
