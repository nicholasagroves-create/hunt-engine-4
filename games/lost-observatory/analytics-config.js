// Existing packet feedback is mapped to outcome categories. No answer text is recorded.
export const puzzleAnalytics = {
 'records-room': {outcomes:[['#feedback',/message not recognized/i,'incorrect']]},
 'observation-dome': {outcomes:[['#feedback',/not the figure/i,'incorrect']]},
 'private-laboratory': {outcomes:[
  ['#status',/sequence failed/i,'incorrect'],
  ['#status',/cycle verified|memory restored/i,'correct'],
 ]},
 'radio-room': {outcomes:[
  ['#status',/signal mismatch/i,'incorrect'],
  ['#status',/transmission verified/i,'correct'],
 ]},
 'circuit-chamber': {outcomes:[['#status',/system restored/i,'correct']]},
 'dawn-protocol': {outcomes:[['.feedback',/sequence rejected/i,'incorrect']]},
};
