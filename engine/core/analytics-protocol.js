export const engineVersion = 'beta-analytics-1';
export const batchSize = 40;
export const kinds = new Set([
  'adventure_start', 'adventure_complete', 'puzzle_discover', 'puzzle_open',
  'puzzle_attempt', 'puzzle_correct', 'puzzle_incorrect', 'puzzle_exit',
  'puzzle_complete', 'puzzle_replay', 'transmission_open', 'tutorial_help',
  'hint_open', 'journal_open', 'journal_read', 'cinematic_open',
  'cinematic_complete', 'cinematic_skip', 'session_interrupt', 'session_resume',
  'session_recover', 'active_time', 'technical_error',
  'install_screen_viewed', 'install_pressed', 'install_instructions_viewed',
  'install_confirmed', 'installed_app_launched', 'install_continue_browser',
  'install_later_pressed', 'install_prompt_dismissed', 'install_transition',
  'browser_gameplay', 'journal_active_time', 'audio_interrupt', 'audio_recover',
  'puzzle_abandoned', 'circuit_subround',

]);
export const platforms = new Set(['android', 'ios', 'desktop', 'other']);
export const details = new Set(['background', 'pagehide', 'restart', 'visible', 'runtime', 'resource', 'network', 'replay', 'subround_correct', 'subround_reset', 'subround_incomplete', 'subround_abandoned', 'safari', 'chrome', 'firefox', 'edge', 'embedded', 'other_browser']);
