import {randomBytes} from 'node:crypto';
import {campaignDigest} from './campaign.mjs';

const cap = Number(process.argv[2]);
if (process.argv.length !== 3 || !Number.isInteger(cap) || cap < 1 || cap > 2147483647) {
 console.error('Usage: node backend/adventure-pass/beta-campaign.mjs <maximum passes>');
 process.exitCode = 1;
} else if (process.env.HUNT_ENV !== 'staging' || Buffer.byteLength(process.env.HUNT_PASS_PEPPER ?? '') < 32) {
 console.error('Staging environment and its server pepper are required.');
 process.exitCode = 1;
} else {
 const code = randomBytes(16).toString('hex').toUpperCase();
 const digest = campaignDigest(code, process.env.HUNT_PASS_PEPPER);
 console.log('Private access code: ' + code);
 console.log(`insert into hunt_private.campaigns (adventure_id,name,code_digest,max_redemptions,billing_mode)
values ('lost-observatory','Lost Observatory beta','${digest}',${cap},'complimentary');`);
}
