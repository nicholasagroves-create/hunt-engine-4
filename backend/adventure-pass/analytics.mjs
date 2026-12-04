import {batchSize, details, engineVersion, kinds, platforms} from '../../engine/core/analytics-protocol.js';
import {digestToken} from './credentials.mjs';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const content = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/;
const keys = new Set(['id', 'session', 'attempt', 'kind', 'content', 'at', 'ms', 'version', 'engine', 'platform', 'detail']);
export function validAnalyticsBatch(value) {
 return Array.isArray(value) && value.length > 0 && value.length <= batchSize && value.every(event =>
  event && typeof event === 'object' && Object.keys(event).every(key => keys.has(key)) &&
  typeof event.id === 'string' && uuid.test(event.id) &&
  typeof event.session === 'string' && uuid.test(event.session) &&
  (event.attempt === undefined || typeof event.attempt === 'string' && uuid.test(event.attempt)) &&
  kinds.has(event.kind) && platforms.has(event.platform) && event.engine === engineVersion &&
  Number.isInteger(event.version) && event.version > 0 && event.version <= 100000 &&
  Number.isSafeInteger(event.at) && event.at >= 0 && event.at <= 4102444800000 &&
  (event.content === undefined || typeof event.content === 'string' && content.test(event.content)) &&
  (event.detail === undefined || details.has(event.detail)) &&
  (['active_time','journal_active_time'].includes(event.kind)
   ? Number.isInteger(event.ms) && event.ms > 0 && event.ms <= 60000
   : event.ms === undefined));
}
export function createAnalyticsService({db, pepper}) {
 return async (token, events) => {
  if (!validAnalyticsBatch(events)) return 400;
  const {rows} = await db.query('select hunt_private.accept_analytics($1,$2::jsonb) as ok',
   [digestToken(token, pepper), JSON.stringify(events)]);
  return rows[0]?.ok ? 200 : 401;
 };
}
