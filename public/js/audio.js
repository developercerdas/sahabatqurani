let audioCtx = null;
let soundEnabled = true;
let voiceGender = 'laki'; // 'laki' | 'perempuan'
let sharedAudio = null;
let activeAudioBtn = null;
let activeUtterance = null;
let onStopCallback = null;
let correctionTimer = null;
let speechPollTimer = null;
let playbackEpoch = 0;
let audioUnlocked = false;
const activeOscs = new Set();

function getCtx() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) audioCtx = new AudioContextClass();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getSharedAudio() {
  if (!sharedAudio) {
    sharedAudio = new Audio();
    sharedAudio.preload = 'auto';
  }
  return sharedAudio;
}

// Unlock HTMLAudioElement & WebAudio on the very first user tap so delayed audio never gets blocked on Android/iOS
export function unlockAudioSession() {
  getCtx();
  if (audioUnlocked) return;
  audioUnlocked = true;
  try {
    const el = getSharedAudio();
    // Tiny silent WAV data URI to satisfy mobile browser gesture unlock synchronously
    el.src =
      'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
    const p = el.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        el.pause();
        el.currentTime = 0;
      }).catch(() => {});
    }
  } catch {
    // ignore unlock failure
  }
}

function buildAudioFallbacks(url) {
  if (!url) return [];
  const list = [url];
  // If verses.quran.com/Alafasy/mp3/SSSVVV.mp3 fails, fallback to audio.qurancdn.com & everyayah.com
  const match = url.match(/\/Alafasy\/mp3\/(\d{6}\.mp3)$/);
  if (match) {
    list.push(`https://audio.qurancdn.com/Alafasy/mp3/${match[1]}`);
    list.push(`https://everyayah.com/data/Alafasy_128kbps/${match[1]}`);
  }
  return list;
}

export function setSoundEnabled(enabled) {
  soundEnabled = Boolean(enabled);
  if (!soundEnabled) stopVerseAudio();
}

export function isSoundEnabled() {
  return soundEnabled;
}

export function setVoiceGender(gender) {
  voiceGender = gender === 'perempuan' ? 'perempuan' : 'laki';
}

export function getVoiceGender() {
  return voiceGender;
}

function stopSfxNodes() {
  for (const osc of activeOscs) {
    try {
      osc.stop();
      osc.disconnect();
    } catch {
      // ignore already stopped nodes
    }
  }
  activeOscs.clear();
}

function playTone(freq, duration, type = 'sine', delay = 0, gainVal = 0.13) {
  if (!soundEnabled) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  activeOscs.add(osc);
  osc.onended = () => activeOscs.delete(osc);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playSfx(kind) {
  unlockAudioSession();
  if (!soundEnabled) return;
  stopSfxNodes();
  if (kind === 'correct') {
    playTone(587.33, 0.09, 'triangle', 0, 0.12);
    playTone(880, 0.11, 'triangle', 0.07, 0.12);
  } else if (kind === 'wrong') {
    playTone(210, 0.12, 'triangle', 0, 0.1);
    playTone(165, 0.14, 'triangle', 0.09, 0.09);
  } else if (kind === 'hint') {
    playTone(740, 0.09, 'sine', 0, 0.11);
    playTone(1046.5, 0.14, 'sine', 0.07, 0.11);
  } else if (kind === 'win') {
    playTone(523.25, 0.13, 'triangle', 0, 0.14);
    playTone(659.25, 0.13, 'triangle', 0.1, 0.14);
    playTone(783.99, 0.13, 'triangle', 0.2, 0.14);
    playTone(1046.5, 0.32, 'triangle', 0.3, 0.16);
  }
}

export function stopVerseAudio({ keepSfx = false } = {}) {
  playbackEpoch++;
  if (correctionTimer) {
    clearTimeout(correctionTimer);
    correctionTimer = null;
  }
  if (speechPollTimer) {
    clearInterval(speechPollTimer);
    speechPollTimer = null;
  }
  activeUtterance = null;
  if (!keepSfx) stopSfxNodes();

  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore speech cancellation errors
    }
  }
  if (sharedAudio) {
    sharedAudio.onended = null;
    sharedAudio.onerror = null;
    try {
      sharedAudio.pause();
      sharedAudio.currentTime = 0;
    } catch {
      // ignore pause error
    }
  }
  if (activeAudioBtn) {
    activeAudioBtn.classList.remove('playing');
    activeAudioBtn = null;
  }
  if (onStopCallback) {
    const cb = onStopCallback;
    onStopCallback = null;
    cb();
  }
}

function startAudioFile(url, epoch, onEndedCb, onFailCb) {
  if (!soundEnabled || !url || epoch !== playbackEpoch) return;
  const candidates = buildAudioFallbacks(url);
  let attemptIdx = 0;
  const el = getSharedAudio();

  const tryNext = () => {
    if (epoch !== playbackEpoch) return;
    if (attemptIdx >= candidates.length) {
      onFailCb?.();
      return;
    }
    const nextUrl = candidates[attemptIdx++];
    el.onended = () => {
      if (epoch !== playbackEpoch) return;
      onEndedCb?.();
    };
    el.onerror = () => {
      if (epoch !== playbackEpoch) return;
      tryNext();
    };
    el.src = nextUrl;
    const playPromise = el.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        if (epoch === playbackEpoch) tryNext();
      });
    }
  };

  tryNext();
}

// Plays one-shot Arabic word/verse audio after an optional clean pause (delayMs) so SFX never overlaps
export function playQuickAudio(url, delayMs = 0) {
  unlockAudioSession();
  if (!soundEnabled || !url) return;
  stopVerseAudio({ keepSfx: delayMs > 0 });
  const myEpoch = playbackEpoch;
  if (delayMs > 0) {
    correctionTimer = setTimeout(() => {
      correctionTimer = null;
      startAudioFile(url, myEpoch);
    }, delayMs);
  } else {
    startAudioFile(url, myEpoch);
  }
}

function pickIndonesianVoice(voices, gender) {
  const indoVoices = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('id'));
  if (indoVoices.length === 0) return null;

  const pattern =
    gender === 'perempuan'
      ? /gadis|damayanti|putri|sari|female|woman|perempuan|wanita/i
      : /ardi|andika|budi|male|man|laki|pria/i;
  return indoVoices.find((v) => pattern.test(v.name)) || indoVoices[0];
}

// Waits cleanly after wrong SFX, speaks Indonesian prompt matching profile gender ONLY if native id-* voice exists,
// waits until speechSynthesis completely finishes, pauses 350ms, then plays Arabic MP3.
export function speakCorrection(indonesianPhrase, arabicAudioUrl) {
  unlockAudioSession();
  if (!soundEnabled) return;
  stopVerseAudio({ keepSfx: true });
  const myEpoch = playbackEpoch;

  const scheduleArabic = (gapMs = 350) => {
    if (myEpoch !== playbackEpoch) return;
    correctionTimer = setTimeout(() => {
      correctionTimer = null;
      startAudioFile(arabicAudioUrl, myEpoch);
    }, gapMs);
  };

  correctionTimer = setTimeout(() => {
    correctionTimer = null;
    if (myEpoch !== playbackEpoch) return;

    if ('speechSynthesis' in window && indonesianPhrase) {
      try {
        const voices = window.speechSynthesis.getVoices() || [];
        const indoVoice = pickIndonesianVoice(voices, voiceGender);
        if (indoVoice) {
          let finished = false;
          const finishSpeech = () => {
            if (finished || myEpoch !== playbackEpoch) return;
            finished = true;
            if (speechPollTimer) {
              clearInterval(speechPollTimer);
              speechPollTimer = null;
            }
            if (correctionTimer) {
              clearTimeout(correctionTimer);
              correctionTimer = null;
            }
            activeUtterance = null;
            scheduleArabic(350);
          };

          const utter = new SpeechSynthesisUtterance(indonesianPhrase);
          activeUtterance = utter;
          utter.voice = indoVoice;
          utter.lang = indoVoice.lang;
          utter.rate = 0.98;
          utter.pitch = voiceGender === 'perempuan' ? 1.18 : 0.88;
          utter.onend = finishSpeech;
          utter.onerror = finishSpeech;
          window.speechSynthesis.speak(utter);

          const startedAt = Date.now();
          speechPollTimer = setInterval(() => {
            if (myEpoch !== playbackEpoch) {
              clearInterval(speechPollTimer);
              speechPollTimer = null;
              return;
            }
            const elapsed = Date.now() - startedAt;
            const stillSpeaking = window.speechSynthesis.speaking || window.speechSynthesis.pending;
            if ((!stillSpeaking && elapsed > 350) || elapsed > 6000) {
              finishSpeech();
            }
          }, 120);
          return;
        }
      } catch {
        // fall through to direct Arabic playback
      }
    }

    startAudioFile(arabicAudioUrl, myEpoch);
  }, 380);
}

export function toggleVerseAudio(url, buttonEl) {
  unlockAudioSession();
  if (!url) return;
  const el = getSharedAudio();
  if (activeAudioBtn === buttonEl && !el.paused) {
    stopVerseAudio();
    return;
  }

  stopVerseAudio();
  const myEpoch = playbackEpoch;
  activeAudioBtn = buttonEl || null;
  if (activeAudioBtn) activeAudioBtn.classList.add('playing');

  startAudioFile(
    url,
    myEpoch,
    () => stopVerseAudio(),
    () => stopVerseAudio()
  );
}

// Auto-next playlist playback with active verse highlight callback
export function toggleVersePlaylist(verses, startIndex = 0, buttonEl, onVerseChange) {
  unlockAudioSession();
  if (!Array.isArray(verses) || verses.length === 0) return;

  const el = getSharedAudio();
  if (activeAudioBtn === buttonEl && !el.paused) {
    stopVerseAudio();
    return;
  }

  stopVerseAudio();
  const myEpoch = playbackEpoch;
  let current = Math.max(0, Math.min(startIndex, verses.length - 1));
  let cancelled = false;

  onStopCallback = () => {
    cancelled = true;
    onVerseChange?.(null);
  };

  activeAudioBtn = buttonEl || null;
  if (activeAudioBtn) activeAudioBtn.classList.add('playing');

  const playNext = () => {
    if (cancelled || myEpoch !== playbackEpoch || current >= verses.length) {
      stopVerseAudio();
      return;
    }
    const verse = verses[current];
    onVerseChange?.(verse.verse_key);

    startAudioFile(
      verse.audio_url,
      myEpoch,
      () => {
        if (cancelled || myEpoch !== playbackEpoch) return;
        current++;
        playNext();
      },
      () => stopVerseAudio()
    );
  };

  playNext();
}
