export const engineVersion = 'beta-analytics-1';
export const batchSize = 40;
export const kinds = new Set([
  'adventure_start', 'adventure_complete', 'puzzle_discover', 'puzzle_open',
  'puzzle_attempt', 'puzzle_correct', 'puzzle_incorrect', 'puzzle_exit',
  'puzzle_complete', 'puzzle_replay', 'transmission_open', 'tutorial_help',
  'hint_open', 'journal_open', 'journal_read', 'cinematic_open',
  'cinematic_complete', 'cinematic_skip', 'session_interrupt', 'session_resume',
  'session_recover', 'active_time', 'technical_error',
]);
export const platforms = new Set(['android', 'ios', 'desktop', 'other']);
export const details = new Set(['background', 'pagehide', 'restart', 'visible', 'runtime', 'resource', 'network', 'replay']);
