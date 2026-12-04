import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createAnalytics} from '../../engine/core/analytics.js';
import {engineVersion} from '../../engine/core/analytics-protocol.js';
import {validAnalyticsBatch} from './analytics.mjs';
import {createAdventurePassApi} from './api.mjs';
import {buildAnalyticsReport} from '../analytics/report.mjs';

const storage = () => {
 const data = new Map();
 return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
};
const clockEvents = () => {
 const events = new EventTarget();
 const timers = [];
 return Object.assign(events,{setInterval:fn=>timers.push(fn),setTimeout:()=>{},tick:()=>timers.forEach(fn=>fn())});
};
const flushTasks = () => new Promise(resolve=>setImmediate(resolve));
test('timing excludes hidden and idle intervals, survives offline and distinguishes exits from interruptions',async()=>{
 const data=storage(), events=clockEvents(), document=Object.assign(new EventTarget(),{hidden:false});
 let now=100000;
 let offline=true;
 const delivered=[];
 const send=async batch=>{if(offline)throw Error('offline');delivered.push(...batch);return {ok:true};};
 const a=createAnalytics({storage:data,key:'pass',events,document,now:()=>now,send,uuid:randomUUID});
 a.start();a.open('one');
 await flushTasks();
 for(let i=0;i<7;i++){now+=15000;events.tick();await flushTasks();}
 document.hidden=true;
 document.dispatchEvent(new Event('visibilitychange'));
 now+=8*86400000;
 document.hidden=false;
 document.dispatchEvent(new Event('visibilitychange'));
 now+=5000;
 a.submission('incorrect');a.finish(true);
 const queued=JSON.parse(data.getItem('pass:events'));
 assert.equal(queued.filter(e=>e.kind==='active_time').reduce((sum,e)=>sum+e.ms,0),65000);
 assert.equal(queued.filter(e=>e.kind==='puzzle_exit').length,1);
 assert.equal(queued.filter(e=>e.kind==='session_interrupt').length,1);
 const renewed=clockEvents();
 offline=false;
 createAnalytics({storage:data,key:'pass',events:renewed,document,now:()=>now,send,uuid:randomUUID});
 renewed.dispatchEvent(new Event('online'));
 await flushTasks();
 assert.equal(JSON.parse(data.getItem('pass:events')).length,0);
 assert.equal(delivered.filter(e=>e.kind==='adventure_start').length,1);
 assert.equal(new Set(delivered.map(e=>e.id)).size, delivered.length);
});

test('analytics accepts only the approved envelope and authenticated ingestion method', async()=>{
 const entry={id:randomUUID(),session:randomUUID(),kind:'puzzle_incorrect',content:'some-puzzle',at:Date.now(),version:1,engine:engineVersion,platform:'desktop'};
 assert.equal(validAnalyticsBatch([entry]),true);
 for(const extra of [{answer:'secret'},{gps:[1,2]},{detail:'secret'},{passId:randomUUID()},{kind:'other'},{version:'1'}]){
  assert.equal(validAnalyticsBatch([{...entry,...extra}]),false);
 }
 let calls=0;
 const api=createAdventurePassApi({passService:{},progressService:{},requesterIdentity:()=>null,
  ingestAnalytics:(token,events)=>{calls++;return token==='a'.repeat(43)&&validAnalyticsBatch(events)?200:401;}});
 const send=(auth,method='POST')=>api(new Request('https://example.test/v1/analytics',{
  method,headers:{'content-type':'application/json',...(auth&&{authorization:'Bearer '+auth})},
  ...(method==='POST'&&{body:JSON.stringify([entry])}),
 }));
 assert.equal((await send()).status,401);
 assert.equal((await send('a'.repeat(43),'GET')).status,405);
 assert.equal(calls,0);
 assert.equal((await send('a'.repeat(43))).status,200);
 assert.equal(calls,1);
});

test('report handles non-linear discovery, replay, inactive versus incomplete and unsupported assistance',()=>{
 const asOf=10*86400000;
 const passes=[
  {id:'one',issuedAt:0,activatedAt:1,sessions:2},
  {id:'two',issuedAt:0,activatedAt:asOf-1,sessions:1},
  {id:'three',issuedAt:0,sessions:0},
 ];
 const events=[
  ['adventure_start',1],['puzzle_discover',2,'b'],['puzzle_discover',3,'a'],
  ['puzzle_open',4,'a','x'],['active_time',6,'a','x',2],['puzzle_attempt',7,'a','x'],
  ['puzzle_complete',8,'a','x'],['puzzle_replay',9,'a','y'],['puzzle_attempt',10,'a','y'],
 ].map(([kind,at,content,attempt,ms],i)=>({id:String(i),passId:'one',kind,at,content,attempt,ms}));
 const report=buildAnalyticsReport({adventure:'fixture',passes,events,asOf,config:{puzzles:[{id:'a'},{id:'b',exhibitId:'museum-exhibit'}],hints:false}});
 assert.deepEqual(report.journeys[0].discoveryOrder,['b','a']);
 assert.equal(report.passes.incomplete,2);
 assert.equal(report.passes.inactive,1);
 assert.equal(report.sessions.recoveries,1);
 assert.equal(report.puzzles[0].attempts,1);
 assert.equal(report.puzzles[0].replays,1);
 assert.equal(report.puzzles[0].meanActiveSolvingMs,2);
 assert.equal(report.puzzles[0].meanElapsedSolvingMs,4);
 assert.equal(report.puzzles[1].exhibit,'museum-exhibit');
 assert.equal(report.engagement.hints,null);
});

test('revision journal visibility, install analytics and Circuit outcomes keep the approved envelope',()=>{
 const data=storage(),events=clockEvents(),document=Object.assign(new EventTarget(),{hidden:false});
 let now=10000;
 const analytics=createAnalytics({storage:data,key:'revision',events,document,now:()=>now,send:async()=>({ok:false}),uuid:randomUUID,version:2});
 const frame={isConnected:true,contentDocument:new EventTarget()};
 const done=analytics.watchJournal(frame,'journal-001');
 now+=5000;
 document.hidden=true;document.dispatchEvent(new Event('visibilitychange'));
 now+=100000;
 document.hidden=false;document.dispatchEvent(new Event('visibilitychange'));
 now+=3000;done();
 analytics.event('install_pressed',undefined,'safari');
 analytics.open('circuit-chamber',true);
 analytics.circuitRound('subround_incomplete','circuit-chamber');
 analytics.finish(true,false,true);
 const queued=JSON.parse(data.getItem('revision:events'));
 assert.equal(queued.filter(e=>e.kind==='journal_active_time').reduce((n,e)=>n+e.ms,0),8000);
 assert.ok(queued.some(e=>e.kind==='circuit_subround'&&e.detail==='subround_incomplete'));
 assert.ok(queued.some(e=>e.kind==='puzzle_abandoned'&&e.detail==='replay'));
 assert.equal(validAnalyticsBatch(queued),true);
});
