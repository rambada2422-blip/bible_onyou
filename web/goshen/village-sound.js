/* 고센 마을의 소리 (최종판 P4, 12-16). 강기슭과 같은 음소거 단추·첫 입력·앱 전환 규칙(ExpeditionSound)을 쓴다.
   입구는 흙빛 가락, 골목은 바람, 벽돌 마당은 조용한 흙 고르는 소리. 사람 목소리·비명·채찍 소리는 넣지 않는다 (GPT C 6절). */
(function () {
  'use strict';
  const {createPlayer, addTone, rate} = window.ExpeditionSound;
  const turn = 2 * Math.PI;
  const phrases = {
    entry: {beat: .62, beats: 12, voice: 'clay', notes: [
      [0, 261.63, .6], [1.5, 392, .45], [2.5, 329.63, .55], [4, 220, .8],
      [6, 261.63, .6], [7.5, 349.23, .45], [9, 293.66, .7], [10.5, 196, .6]
    ]},
    lane: {beat: .7, beats: 12, voice: 'clay', notes: [
      [0, 220, .7], [2, 293.66, .5], [4, 261.63, .7], [7, 196, .9], [9, 246.94, .6]
    ]},
    yard: {beat: .5, beats: 16, voice: 'wood', notes: [
      [0, 196, .8], [3, 246.94, .6], [6, 220, .9], [10, 174.61, .7], [13, 196, .8]
    ]}
  };
  function compose(ctx, region) {
    const {beat, beats, voice, notes} = phrases[region];
    const buffer = ctx.createBuffer(1, Math.round(beat * beats * rate), rate);
    const wave = buffer.getChannelData(0), length = beat * beats;
    for (const [offset, hz, len] of notes) addTone(wave, offset * beat, len * beat, hz, voice, region === 'yard' ? .12 : .17);
    let tint = 0, previous = 0;
    for (let i = 0; i < wave.length; i++) {
      const t = i / rate, noise = Math.random() * 2 - 1;
      tint = .96 * tint + .04 * noise;
      const fade = Math.min(1, t / .02, (wave.length - 1 - i) / (rate * .05));
      if (region === 'lane') {
        // 골목 바람: 두 주기로 부풀었다 가라앉는다.
        const gust = .5 + .5 * Math.sin(turn * t / length + .8 * Math.sin(turn * t / (length / 3)));
        wave[i] += (.06 + .22 * gust * gust) * tint;
      } else if (region === 'yard') {
        // 흙을 고르는 조용한 마찰음 (4박마다 한 번, 작게).
        const stroke = t % (beat * 4);
        const scrape = Math.max(0, 1 - Math.abs(stroke - .3) / .2);
        wave[i] += .07 * tint + .09 * scrape * (noise - previous * .7);
      } else wave[i] += .08 * tint;
      previous = noise;
      wave[i] *= fade;
    }
    return buffer;
  }
  window.VillageSound = {create: () => createPlayer({
    regions: phrases, compose, readingText: null, recording: () => '', footstep: () => 'lane'
  })};
})();
