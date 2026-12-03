const day = 86400000;
const rate = (count, total) => total ? count / total : null;
const mean = values => values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null;
const count = (events, kind) => events.filter(event => event.kind === kind).length;
const first = (events, kind) => events.find(event => event.kind === kind)?.at;
const last = values => values.length ? Math.max(...values) : null;
const sumTime = events => events.filter(event => event.kind === 'active_time').reduce((ms, event) => ms + event.ms, 0);

export function buildAnalyticsReport({adventure, passes, events, config, asOf = Date.now()}) {
 const byPass = new Map();
 for (const event of events) {
  const rows = byPass.get(event.passId) ?? [];
  rows.push(event);
  byPass.set(event.passId, rows);
 }
 const journeys = passes.map(pass => {
  const timeline = (byPass.get(pass.id) ?? []).sort((a,b) => a.at-b.at || a.receivedAt-b.receivedAt || a.id.localeCompare(b.id));
  const started = first(timeline,'adventure_start');
  const complete = first(timeline,'adventure_complete') ?? pass.completedAt ?? null;
  const latest = last([pass.activatedAt,pass.lastSessionAt,...timeline.map(event=>event.at)].filter(at=>at!=null));
  const summary = {
   pass:pass.id, issuedAt:pass.issuedAt, activatedAt:pass.activatedAt, startedAt:started ?? null,
   completedAt:complete, lastActivityAt:latest,
   inactive:pass.activatedAt!=null && complete==null && latest!=null && asOf-latest>=7*day,
   activeMs:sumTime(complete==null?timeline:timeline.filter(event=>event.at<=complete)), elapsedMs:started==null?null:Math.max(0,(complete??latest??started)-started),
   discoveryOrder:[...new Set(timeline.filter(event=>event.kind==='puzzle_discover').map(event=>event.content))],
   lastMilestone:timeline.findLast(event=>['puzzle_discover','puzzle_open','puzzle_complete','adventure_complete'].includes(event.kind))?.content ?? null,
   timeline:timeline.map(({kind,at,content,attempt,ms,engine,version,session,platform,detail})=>({kind,at,content,attempt,ms,engine,version,session,platform,detail})),
  };
  if(pass.label!=null)summary.privateTesterLabel=pass.label;
  return summary;
 });
 const activated=journeys.filter(j=>j.activatedAt!=null).length;
 const completed=journeys.filter(j=>j.completedAt!=null).length;
 const started=journeys.filter(j=>j.startedAt!=null).length;
 const puzzles=config.puzzles.map(puzzle=>{
  const players=journeys.map(j=>j.timeline.filter(event=>event.content===puzzle.id&&event.detail!=='replay'));
  const discovered=players.filter(rows=>count(rows,'puzzle_discover')).length;
  const opened=players.filter(rows=>count(rows,'puzzle_open')).length;
  const solved=players.filter(rows=>count(rows,'puzzle_complete')).length;
  const solving=players.flatMap(rows=>{
   const began=first(rows,'puzzle_open');
   const ended=first(rows,'puzzle_complete');
   if(began==null||ended==null)return [];
   const attempts=new Set(rows.filter(e=>e.kind==='puzzle_open'&&e.at<=ended).map(e=>e.attempt));
   return [{elapsed:Math.max(0,ended-began),active:sumTime(rows.filter(e=>e.at<=ended&&attempts.has(e.attempt)))}];
  });
  const nonReplayAttempts=new Set(players.flatMap(rows=>rows.filter(e=>e.kind==='puzzle_open').map(e=>e.attempt)));
  const observations=players.flat().filter(e=>nonReplayAttempts.has(e.attempt));
  return {
   puzzle:puzzle.id, ...(puzzle.exhibitId&&{exhibit:puzzle.exhibitId}), discovered,opened,solved,
   completionRate:rate(solved,opened),
   meanActiveSolvingMs:mean(solving.map(e=>e.active)),
   meanElapsedSolvingMs:mean(solving.map(e=>e.elapsed)),
   attempts:puzzle.attempts===false?null:count(observations,'puzzle_attempt'),
   correct:puzzle.attempts===false?null:count(observations,'puzzle_correct'),
   incorrect:puzzle.incorrect===false||puzzle.attempts===false?null:count(observations,'puzzle_incorrect'),
   exits:count(observations,'puzzle_exit'),
   replays:count(events.filter(e=>e.content===puzzle.id),'puzzle_replay'),
  };
 });
 const byContent = kind => Object.fromEntries(events.filter(e=>e.kind===kind).reduce((out,e)=>{
  if(e.content)out.set(e.content,(out.get(e.content)??0)+1);return out;
 },new Map()));
 const errors = {};
 for (const e of events) if (e.kind==='technical_error') {
  const key=[e.engine,e.platform,e.detail].join('/');
  errors[key]=(errors[key]??0)+1;
 }
 return {adventure,asOf,passes:{issued:passes.length,activated,started,completed,
  activationRate:rate(activated,passes.length),completionRate:rate(completed,activated),
  incomplete:activated-completed,inactive:journeys.filter(j=>j.inactive).length},
  meanActivePlayMs:mean(journeys.filter(j=>j.startedAt!=null).map(j=>j.activeMs)),
  meanElapsedPlayMs:mean(journeys.flatMap(j=>j.elapsedMs==null?[]:[j.elapsedMs])),
  puzzles,
  dropOff:Object.fromEntries(journeys.filter(j=>j.activatedAt!=null&&j.completedAt==null).reduce((groups,j)=>{
   const milestone=j.lastMilestone??(j.startedAt==null?'activated':'started');
   const group=groups.get(milestone)??{incomplete:0,inactive:0};
   group.incomplete++;
   if(j.inactive)group.inactive++;
   groups.set(milestone,group);
   return groups;
  },new Map())),
  engagement:{
   transmissions:config.transmissions?byContent('transmission_open'):null,
   tutorial:config.tutorial?byContent('tutorial_help'):null,
   hints:config.hints?byContent('hint_open'):null,
   journals:byContent('journal_open'),journalReads:byContent('journal_read'),
   cinematics:{opened:byContent('cinematic_open'),completed:byContent('cinematic_complete'),skipped:byContent('cinematic_skip')},
  },
  sessions:{interruptions:count(events,'session_interrupt'),resumptions:count(events,'session_resume'),
   recoveries:passes.reduce((total,pass)=>total+Math.max(0,pass.sessions-1),0)},
  errors,journeys,
 };
}
