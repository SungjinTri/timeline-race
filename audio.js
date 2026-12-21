/* ==========================================================================
   แข่งข้ามเวลา — Web Audio API Sound Engine (100% Synthesized, Zero Assets)
   Exposes window.TimeRaceAudio — unlocks strictly after first user gesture
   ========================================================================== */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'timeline.muted';
  var ctx = null;
  var noiseBuffer = null;
  var unlocked = false;
  var muted = false;

  try {
    muted = global.localStorage && global.localStorage.getItem(STORAGE_KEY) === '1';
  } catch (_) {
    muted = false;
  }

  function markUnlocked() {
    unlocked = true;
    if (ctx && ctx.state === 'suspended' && !muted) {
      ctx.resume().catch(function () {});
    }
  }

  if (global.addEventListener) {
    global.addEventListener('pointerdown', markUnlocked, { once: true, capture: true, passive: true });
    global.addEventListener('keydown', markUnlocked, { once: true, capture: true, passive: true });
  }

  function ensureContext() {
    if (muted || !unlocked) return null;
    if (!ctx) {
      var AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        ctx = new AudioCtx();
      } catch (_) {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function getNoiseBuffer(audioCtx) {
    if (noiseBuffer && noiseBuffer.sampleRate === audioCtx.sampleRate) {
      return noiseBuffer;
    }
    var length = Math.floor(audioCtx.sampleRate * 0.25);
    var buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBuffer = buffer;
    return buffer;
  }

  function playTone(opts) {
    var audioCtx = ensureContext();
    if (!audioCtx) return;

    var now = audioCtx.currentTime + (opts.delay || 0);
    var dur = opts.duration || 0.14;
    var osc = audioCtx.createOscillator();
    var gain = audioCtx.createGain();

    osc.type = opts.type || 'triangle';
    osc.frequency.setValueAtTime(opts.freq || 440, now);
    if (opts.freqEnd) {
      osc.frequency.exponentialRampToValueAtTime(opts.freqEnd, now + dur);
    }

    var peak = opts.gain || 0.14;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + (opts.attack || 0.01));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function playNoiseBurst(opts) {
    var audioCtx = ensureContext();
    if (!audioCtx) return;

    var now = audioCtx.currentTime + (opts.delay || 0);
    var dur = opts.duration || 0.12;
    var src = audioCtx.createBufferSource();
    src.buffer = getNoiseBuffer(audioCtx);

    var filter = audioCtx.createBiquadFilter();
    filter.type = opts.filterType || 'bandpass';
    filter.frequency.setValueAtTime(opts.freqStart || 1200, now);
    if (opts.freqEnd) {
      filter.frequency.exponentialRampToValueAtTime(opts.freqEnd, now + dur);
    }
    filter.Q.value = opts.q || 1.4;

    var gain = audioCtx.createGain();
    var peak = opts.gain || 0.14;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  function saveMuted() {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
      }
    } catch (_) {}
  }

  var api = {
    isMuted: function () {
      return muted;
    },

    isUnlocked: function () {
      return unlocked;
    },

    unlock: function () {
      markUnlocked();
      return unlocked;
    },

    setMuted: function (next) {
      muted = Boolean(next);
      saveMuted();
      return muted;
    },

    toggleMute: function () {
      markUnlocked();
      muted = !muted;
      saveMuted();
      if (!muted) {
        api.uiClick();
      }
      return muted;
    },

    /* Soft tactile UI tap */
    uiClick: function () {
      playTone({
        type: 'sine',
        freq: 620,
        freqEnd: 740,
        duration: 0.055,
        attack: 0.005,
        gain: 0.08
      });
    },

    /* Friendly rising marimba chime when a player joins the waiting room */
    playerJoin: function () {
      playTone({
        type: 'triangle',
        freq: 523.25,
        duration: 0.13,
        attack: 0.006,
        gain: 0.13
      });
      playTone({
        type: 'triangle',
        freq: 659.25,
        duration: 0.16,
        delay: 0.07,
        attack: 0.006,
        gain: 0.14
      });
      playTone({
        type: 'sine',
        freq: 1318.5,
        duration: 0.1,
        delay: 0.075,
        attack: 0.005,
        gain: 0.045
      });
    },

    /* Crisp ping when room code or invite link is copied */
    copyOk: function () {
      playTone({
        type: 'sine',
        freq: 783.99,
        duration: 0.08,
        attack: 0.005,
        gain: 0.09
      });
      playTone({
        type: 'sine',
        freq: 1046.5,
        duration: 0.12,
        delay: 0.055,
        attack: 0.005,
        gain: 0.1
      });
    },

    /* Bright triad when room reaches minimum 4 players */
    correct: function () {
      var notes = [523.25, 659.25, 783.99];
      for (var i = 0; i < notes.length; i++) {
        playTone({
          type: 'triangle',
          freq: notes[i],
          duration: 0.2,
          delay: i * 0.065,
          attack: 0.008,
          gain: 0.13
        });
      }
    },

    /* Card flip: crisp paper whoosh + soft snap */
    cardFlip: function () {
      playNoiseBurst({
        filterType: 'bandpass',
        freqStart: 900,
        freqEnd: 2600,
        q: 1.2,
        duration: 0.13,
        gain: 0.16
      });
      playTone({
        type: 'triangle',
        freq: 340,
        freqEnd: 520,
        duration: 0.07,
        delay: 0.055,
        gain: 0.09
      });
    },

    /* Card draw / room transition whoosh */
    cardDraw: function () {
      playNoiseBurst({
        filterType: 'highpass',
        freqStart: 1400,
        freqEnd: 3200,
        q: 0.9,
        duration: 0.1,
        gain: 0.12
      });
      playTone({
        type: 'sine',
        freq: 460,
        freqEnd: 690,
        duration: 0.09,
        delay: 0.03,
        gain: 0.08
      });
    },

    /* Ordering pick / drop / sibling shift */
    cardPick: function () {
      playTone({
        type: 'triangle',
        freq: 420,
        freqEnd: 560,
        duration: 0.075,
        attack: 0.006,
        gain: 0.11
      });
    },

    cardDrop: function () {
      playTone({
        type: 'triangle',
        freq: 320,
        freqEnd: 240,
        duration: 0.08,
        attack: 0.005,
        gain: 0.12
      });
    },

    cardShift: function () {
      playTone({
        type: 'sine',
        freq: 520,
        freqEnd: 610,
        duration: 0.04,
        attack: 0.004,
        gain: 0.055
      });
    },

    /* Ascending pentatonic step on board */
    step: function (stepIndex) {
      var scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
      var idx = Math.max(0, Math.min(scale.length - 1, stepIndex || 0));
      var base = scale[idx];
      playTone({
        type: 'triangle',
        freq: base,
        freqEnd: base * 1.03,
        duration: 0.13,
        attack: 0.006,
        gain: 0.16
      });
      playTone({
        type: 'sine',
        freq: base * 2,
        duration: 0.07,
        attack: 0.005,
        gain: 0.05
      });
    },

    /* Rolling year odometer tick & lock */
    yearTick: function () {
      playTone({
        type: 'square',
        freq: 820,
        freqEnd: 640,
        duration: 0.025,
        attack: 0.002,
        gain: 0.035
      });
    },

    yearLock: function () {
      playTone({
        type: 'sine',
        freq: 880,
        duration: 0.14,
        attack: 0.006,
        gain: 0.11
      });
    },

    /* Wrong answer: gentle friendly low two-tone thud */
    wrong: function () {
      playTone({
        type: 'sine',
        freq: 311.13,
        freqEnd: 277.18,
        duration: 0.16,
        attack: 0.01,
        gain: 0.12
      });
      playTone({
        type: 'triangle',
        freq: 233.08,
        freqEnd: 196.0,
        duration: 0.22,
        delay: 0.1,
        attack: 0.01,
        gain: 0.11
      });
    },

    /* Countdown warning tick: last 10 s, twice a second in the last 5 s */
    timerLow: function (secondsLeft) {
      var urgency = Math.max(0, 6 - (secondsLeft || 1));
      if (secondsLeft > 5) {
        playTone({ type: 'triangle', freq: 560, duration: 0.07, attack: 0.005, gain: 0.08 });
        return;
      }
      var pitch = 680 + urgency * 70;
      playTone({
        type: 'triangle',
        freq: pitch,
        duration: 0.09,
        attack: 0.005,
        gain: 0.13
      });
      if (secondsLeft <= 2) {
        playTone({
          type: 'sine',
          freq: pitch * 1.25,
          duration: 0.07,
          delay: 0.1,
          attack: 0.004,
          gain: 0.09
        });
      }
    },

    /* Time up bell */
    timeUp: function () {
      playTone({
        type: 'triangle',
        freq: 587.33,
        duration: 0.24,
        attack: 0.008,
        gain: 0.16
      });
      playTone({
        type: 'triangle',
        freq: 440.0,
        duration: 0.35,
        delay: 0.16,
        attack: 0.008,
        gain: 0.15
      });
    },

    /* Duel VS clash entrance */
    duelIntro: function () {
      playNoiseBurst({
        filterType: 'bandpass',
        freqStart: 420,
        freqEnd: 2200,
        q: 1.1,
        duration: 0.22,
        gain: 0.16
      });
      playTone({
        type: 'sawtooth',
        freq: 146.83,
        freqEnd: 110.0,
        duration: 0.28,
        attack: 0.01,
        gain: 0.09
      });
      var notes = [293.66, 369.99, 440.0, 587.33];
      for (var i = 0; i < notes.length; i++) {
        playTone({
          type: 'triangle',
          freq: notes[i],
          duration: 0.22,
          delay: 0.08 + i * 0.055,
          attack: 0.008,
          gain: 0.13
        });
      }
    },

    /* Duel tie / turn hint suspense chime */
    duelTie: function () {
      playTone({
        type: 'triangle',
        freq: 440.0,
        duration: 0.18,
        attack: 0.008,
        gain: 0.13
      });
      playTone({
        type: 'triangle',
        freq: 466.16,
        duration: 0.2,
        delay: 0.14,
        attack: 0.008,
        gain: 0.13
      });
      playTone({
        type: 'sine',
        freq: 587.33,
        freqEnd: 659.25,
        duration: 0.24,
        delay: 0.28,
        attack: 0.01,
        gain: 0.11
      });
    },

    /* Duel winner +6 rocket boost fanfare */
    duelBoost: function () {
      playNoiseBurst({
        filterType: 'bandpass',
        freqStart: 700,
        freqEnd: 3400,
        q: 1.3,
        duration: 0.28,
        gain: 0.14
      });
      var scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1318.5];
      for (var i = 0; i < scale.length; i++) {
        playTone({
          type: 'triangle',
          freq: scale[i],
          duration: i === scale.length - 1 ? 0.42 : 0.14,
          delay: i * 0.065,
          attack: 0.006,
          gain: 0.15
        });
        playTone({
          type: 'sine',
          freq: scale[i] * 1.5,
          duration: 0.11,
          delay: i * 0.065 + 0.01,
          attack: 0.005,
          gain: 0.05
        });
      }
    },

    /* Victory fanfare arpeggio */
    victory: function () {
      var melody = [
        { freq: 523.25, delay: 0.0, dur: 0.18 },
        { freq: 659.25, delay: 0.11, dur: 0.18 },
        { freq: 783.99, delay: 0.22, dur: 0.18 },
        { freq: 1046.5, delay: 0.34, dur: 0.55 }
      ];
      for (var i = 0; i < melody.length; i++) {
        playTone({
          type: 'triangle',
          freq: melody[i].freq,
          duration: melody[i].dur,
          delay: melody[i].delay,
          attack: 0.01,
          gain: 0.16
        });
        playTone({
          type: 'sine',
          freq: melody[i].freq * 1.5,
          duration: melody[i].dur * 0.85,
          delay: melody[i].delay + 0.015,
          attack: 0.01,
          gain: 0.06
        });
      }
    }
  };

  global.TimeRaceAudio = api;
})(window);
