/* ==========================================================================
   KAPDA MAFIA — LUXURY AMBIENT SOUNDSCAPE & PROCEDURAL AUDIO ENGINE
   Web Audio API Procedural Runway Atmosphere
   ========================================================================== */

(function initLuxuryAudio() {
  let audioCtx = null;
  let isPlaying = false;
  let masterGain = null;
  let droneOsc1 = null;
  let droneOsc2 = null;
  let lfoOsc = null;

  function initContext() {
    if (audioCtx) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioContext();

    masterGain = audioCtx.createGain();
    masterGain.gain.setValueAtTime(0, audioCtx.currentTime);
    masterGain.connect(audioCtx.destination);

    // Deep Sub-Bass Ambient Runway Drone (55Hz root - A1 note)
    droneOsc1 = audioCtx.createOscillator();
    droneOsc1.type = 'sine';
    droneOsc1.frequency.setValueAtTime(55, audioCtx.currentTime);

    // Warm second harmonic with subtle detune
    droneOsc2 = audioCtx.createOscillator();
    droneOsc2.type = 'triangle';
    droneOsc2.frequency.setValueAtTime(110.5, audioCtx.currentTime);

    // Low-pass filter for smooth warmth
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(160, audioCtx.currentTime);

    // LFO for slow breathing modulation
    lfoOsc = audioCtx.createOscillator();
    lfoOsc.frequency.setValueAtTime(0.12, audioCtx.currentTime);
    const lfoGain = audioCtx.createGain();
    lfoGain.gain.setValueAtTime(35, audioCtx.currentTime);
    lfoOsc.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    const droneGain = audioCtx.createGain();
    droneGain.gain.setValueAtTime(0.14, audioCtx.currentTime);

    droneOsc1.connect(filter);
    droneOsc2.connect(filter);
    filter.connect(droneGain);
    droneGain.connect(masterGain);

    droneOsc1.start();
    droneOsc2.start();
    lfoOsc.start();
  }

  // Organic micro-haptic click feedback
  function playClickSound(freq = 800) {
    if (!audioCtx || audioCtx.state !== 'running') return;
    try {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(120, audioCtx.currentTime + 0.04);

      gain.gain.setValueAtTime(0.04, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.04);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.05);
    } catch (e) {
      // Audio fallback silent
    }
  }

  function toggleAudio() {
    initContext();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }

    const btn = document.getElementById('audio-toggle-btn');
    const label = document.getElementById('audio-label');

    if (!isPlaying) {
      masterGain.gain.cancelScheduledValues(audioCtx.currentTime);
      masterGain.gain.setTargetAtTime(0.16, audioCtx.currentTime, 0.8);
      isPlaying = true;
      if (btn) btn.classList.add('playing');
      if (label) label.textContent = 'RUNWAY AMBIENCE: ON';
    } else {
      masterGain.gain.cancelScheduledValues(audioCtx.currentTime);
      masterGain.gain.setTargetAtTime(0.0, audioCtx.currentTime, 0.4);
      isPlaying = false;
      if (btn) btn.classList.remove('playing');
      if (label) label.textContent = 'RUNWAY AMBIENCE: OFF';
    }
  }

  window.KAPDA_AUDIO = {
    toggle: toggleAudio,
    click: playClickSound
  };

  // Bind audio button
  document.addEventListener('DOMContentLoaded', () => {
    const btn = document.getElementById('audio-toggle-btn');
    if (btn) {
      btn.addEventListener('click', toggleAudio);
    }

    // Attach subtle acoustic tactile click to primary interactive elements
    document.querySelectorAll('.btn-primary-km, .btn-secondary-km, .btn-card-quickadd, .swatch-btn, .mode-pill-btn, .size-pill').forEach(el => {
      el.addEventListener('mouseenter', () => playClickSound(1200));
      el.addEventListener('click', () => playClickSound(650));
    });
  });
})();