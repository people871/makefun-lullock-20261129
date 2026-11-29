// Lullock — configuration: tuning numbers and the night palette.
// One slow rotating puzzle: eight wedges of a moon wheel, turned gently
// home one at a time. No score, no timer, no fail state.
export const CONFIG = {
  // Canvas the page opens at (desktop Chrome, 1280x720).
  width: 1280,
  height: 720,

  // The moon wheel.
  wheel: {
    cx: 640,
    cy: 372,
    radius: 228,
    innerRadius: 66,
    wedges: 8,
    // The whole wheel drifts at this gentle pace (degrees per second)
    // while the player is not dragging a piece. It pauses while a
    // piece is held, and rests entirely once the moon is whole.
    driftDegPerSec: 1.4,
    // A wedge turns at most this fast, however hard the player drags:
    // the piece turns at a gentle pace, never a snap.
    maxTurnDegPerSec: 34,
    // Within this many degrees of home, a wedge eases home and settles.
    snapDeg: 5,
    settleSeconds: 0.7,
  },

  // Dimming: the scene darkens as pieces settle. dusk runs 0 (evening)
  // to 1 (deep night) and is smoothed so the change is gradual.
  dusk: {
    smoothPerSec: 0.25,
  },

  // The closing breathing cue: three slow breaths, in and out.
  breath: {
    breaths: 3,
    inSeconds: 4,
    outSeconds: 4,
  },

  // Palette: a calm low-contrast night that stays readable as it dims.
  palette: {
    skyTopEvening: '#33477e',
    skyBottomEvening: '#1a2342',
    skyTopNight: '#0d1330',
    skyBottomNight: '#04060f',
    moonCream: '#f6ead0',
    moonGold: '#e8c878',
    moonShadow: '#d9c9a3',
    wedgeLine: 'rgba(246, 234, 208, 0.28)',
    settledGlow: 'rgba(232, 200, 120, 0.55)',
    starGold: '#f2d98c',
    starDim: '#8fa3d9',
    textSoft: '#cfd6ee',
    textFaint: '#8b96bd',
    hint: '#aab4d6',
    button: '#e8c878',
    veil: '#04060f',
  },

  // Sound: a low hum that quiets as dusk deepens, soft chimes on settle.
  audio: {
    humStartGain: 0.16,
    humEndGain: 0.035,
    chimeGain: 0.12,
    breathGain: 0.05,
  },
};

// The eight wedge motifs, in home order around the wheel. Each wedge
// carries one fragment of the night scene; together they make the moon
// whole. Names are the scene fragments, drawn procedurally in render.js.
export const MOTIFS = [
  'closed-eye', // the moon's sleeping eye
  'star-cluster', // a small constellation gathering at the rim
  'wind-cloud', // a soft cloud with a wind swoosh
  'little-owl', // an owl, ears pointing at the rim
  'pine-silhouette', // two pine trees, tops at the rim
  'little-house', // a tiny house, roof apex at the rim
  'crescent-star', // a crescent and its star
  'shooting-star', // a star streaking toward the rim
];

// Gentle hint lines, one per stage of the session. Never a command
// shouted; the app speaks the way a lullaby does.
export const HINTS = {
  title: 'Turn each picture upright, slowly. There is nowhere to hurry to.',
  early: 'Turn a picture upright. The night will dim as you go.',
  middle: 'Half the moon is home. The hum is getting quieter.',
  late: 'Almost there. One more picture, at your own pace.',
  breathing: 'The moon is whole. Breathe with it.',
  done: 'Sleep well. Begin again whenever you like.',
};
