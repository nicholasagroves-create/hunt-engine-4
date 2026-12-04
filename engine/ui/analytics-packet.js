// Observe approved same-origin packets without replacing their handlers or reading inputs.
export function observeAnalyticsPacket(frame, analytics, rules) {
 if (!analytics || !frame?.contentDocument) return;
 const document = frame.contentDocument;
 analytics.observe(document);
 if (!rules) return;
 document.addEventListener('click', event => {
  if (event.target.closest(rules.assistance || '[data-hunt-analytics-help]')) {
   analytics.event(rules.tutorial ? 'tutorial_help' : 'hint_open', frame.title);
  }
 }, true);
 if (!rules.outcomes && !rules.solved) return;
 let solved = false;
 const observe = new MutationObserver(records => {
  if (!frame.isConnected) { observe.disconnect(); return; }
  if (!solved && rules.solved && document.querySelector(rules.solved)) {
   solved = true;
   analytics.submission('correct',frame.title);
  }
  for (const [selector, pattern, outcome] of rules.outcomes || []) {
   const target = document.querySelector(selector);
   if (target && records.some(record => target === record.target || target.contains(record.target)) &&
       pattern.test(target.textContent)) analytics.submission(outcome,frame.title);
  }
 });
 observe.observe(document.body, {
  subtree:true,childList:true,characterData:true,
  ...(rules.solved && {attributes:true,attributeFilter:['disabled','class']}),
 });
}

export function packetAnalyticsEvent(analytics, data, contentId) {
 if (!analytics || data.puzzleId && data.puzzleId !== contentId) return;
 switch (data.type) {
  case 'hunt:circuit-round':
   if(contentId==='circuit-chamber'&&['subround_correct','subround_reset','subround_incomplete','subround_abandoned'].includes(data.detail))analytics.circuitRound?.(data.detail,contentId);
   break;
  case 'hunt:puzzle-attempt': analytics.submission(data.outcome,contentId); break;
  case 'hunt:puzzle-exit': analytics.finish(true); break;
  case 'hunt:puzzle-abandoned': analytics.finish(true,false,true); break;
  case 'hunt:hint-opened': analytics.event('hint_open', contentId); break;
  case 'hunt:tutorial-help': analytics.event('tutorial_help', contentId); break;
 }
}
