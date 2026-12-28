// @ts-nocheck: a scene module, run by the motion kit (src/lib/motion/films.ts), not imported.
kit.score(function (S, T) {
  // Action tones only (no bed): a soft pitched note for each thing that happens.
  S.tempo(70, { t0: 0 });
  S.program('bell', 'vibes', { rev: 0.6, gain: -5 });
  S.program('wood', 'marimba', { rev: 0.4, gain: -7, pan: 0.15 });
  S.program('pl', 'pluck', { rev: 0.5, gain: -9, pan: -0.15 });
  const P = (track, n, t, vel, dur) => S.note(track, n, { t, dur: dur || 0.8, vel });
  [0, 1, 2].forEach((i) => P('pl', ['A4', 'C5', 'E5'][i], T.hook + 1.2 + i * 0.5, 22, 0.5));
  S.chord('bell', ['E5', 'G5'], { t: T.hook + 3.2, dur: 1.6, vel: 24 });
  // The step cards land on 'find the place', 'change it once', 'nothing else broke'; the verdict after the sentence.
  [0, 1, 2].forEach((i) => P('wood', ['D4', 'F#4', 'A4'][i], T.definition + 4.5 + i * 1.2, 20, 0.3));
  P('bell', 'G5', T.definition + 7.8, 24, 1.0);
  [0, 1, 2, 3].forEach((i) => P('wood', ['C4', 'E4', 'G4', 'A4'][i], T.signals + 0.8 + i * 0.4, 18, 0.3));
  P('bell', 'A5', T.signals + 3.2, 22, 1.0);
  // Green ('eight percent and falling') is drawn first, then red, as the voice says them.
  P('pl', 'G4', T.trend + 1.4, 20, 0.4);
  P('pl', 'A4', T.trend + 3.2, 20, 0.4);
  S.chord('bell', ['B4', 'D5', 'G5'], { t: T.trend + 5.6, dur: 1.8, vel: 24 });
  [0, 1, 2].forEach((i) => P('wood', ['E4', 'G4', 'B4'][i], T.sensei + 0.6 + i * 0.4, 18, 0.3));
  P('bell', 'E5', T.sensei + 4.4, 24, 1.2);
  S.chord('bell', ['D5', 'F#5', 'A5'], { t: T.close + 0.3, dur: 3.2, vel: 30 });
});
