import {readFile} from 'node:fs/promises';
import pg from 'pg';
import {buildAnalyticsReport} from './report.mjs';

async function main() {
 const [adventure, file, option, ...rest] = process.argv.slice(2);
 if (!adventure || !file || rest.length || (option && option!=='--labels')) throw Error('usage');
 const config = JSON.parse(await readFile(file,'utf8'));
 const db = new pg.Client({connectionTimeoutMillis:5000,statement_timeout:30000});
 try {
  await db.connect();
  await db.query('begin isolation level repeatable read read only');
  const {rows:passes} = await db.query(`
   select p.id, p.issued_at as "issuedAt", s.first_at as "activatedAt",
    s.last_at as "lastSessionAt", s.sessions,
    case when g.state #>> '{finale,completed}' = 'true' then g.updated_at end as "completedAt"
    ${option ? ', l.label' : ''}
   from hunt_private.passes p
   left join hunt_private.progress g on g.pass_id=p.id
   left join lateral (select min(created_at) first_at,max(created_at) last_at,count(*)::integer sessions
     from hunt_private.sessions where pass_id=p.id) s on true
   ${option ? 'left join hunt_private.analytics_tester_labels l on l.pass_id=p.id' : ''}
   where p.adventure_id=$1 order by p.issued_at,p.id`,[adventure]);
  const {rows:events} = await db.query(`
   select e.pass_id as "passId",e.event_id as id,e.kind,e.content_id as content,e.session_id as session,
     e.attempt_id as attempt,e.occurred_at as at,e.received_at as "receivedAt",e.active_ms as ms,
     e.engine_version as engine,e.game_version as version,e.platform,e.detail
   from hunt_private.analytics_events e join hunt_private.passes p on p.id=e.pass_id
   where p.adventure_id=$1 order by e.pass_id,e.occurred_at,e.received_at,e.event_id`,[adventure]);
  await db.query('commit');
  for (const pass of passes) for (const key of ['issuedAt','activatedAt','lastSessionAt','completedAt']) {
   if (pass[key]) pass[key] = Number(pass[key]);
  }
  for (const event of events) { event.at=Number(event.at);event.receivedAt=Number(event.receivedAt); }
  console.log(JSON.stringify(buildAnalyticsReport({adventure,config,passes,events}),null,2));
 } finally { await db.end(); }
}
main().catch(()=>{
 console.error('Report unavailable. Use: node backend/analytics/staging-report.mjs <adventure> <report-config.json> [--labels] with the private PostgreSQL connection configured.');
 process.exitCode=1;
});
