const QARI_STORAGE_KEY = 'mushaf_cerdas_qari';
const LAST_AUDIO_PREFIX = 'mushaf_cerdas_last_audio_';

export function getLastPlayedAudio(profileId = 1) {
  try {
    const raw = localStorage.getItem(`${LAST_AUDIO_PREFIX}${profileId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveLastPlayedAudio(profileId = 1, info) {
  if (!info || !info.pageNumber || !info.verseKey) return;
  try {
    const payload = {
      pageNumber: Number(info.pageNumber),
      verseKey: String(info.verseKey),
      surahName: String(info.surahName || ''),
      verseNumber: Number(info.verseNumber || 1),
      surahId: info.surahId ? Number(info.surahId) : null,
      mode: String(info.mode || 'baca'),
      qariName: getSelectedQari().shortName,
      updatedAt: Date.now(),
    };
    localStorage.setItem(`${LAST_AUDIO_PREFIX}${profileId}`, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export const QARI_CATEGORIES = [
  { id: 'semua', label: '🌟 Semua (33 Qori)' },
  { id: 'anak', label: '👶 Talaqqi & Belajar' },
  { id: 'klasik', label: '🎶 Tilawah & Klasik' },
  { id: 'haramain', label: '🕌 Imam Haramain' },
  { id: 'merdu', label: '✨ Merdu & Harian' },
];

export const QARI_LIST = [
  {
    id: 'alafasy',
    category: 'merdu',
    name: 'Syaikh Mishary Rashid Alafasy',
    shortName: 'Alafasy',
    desc: 'Merdu, jernih & populer di seluruh dunia',
    folder: 'Alafasy_128kbps',
  },
  {
    id: 'minshawi_child',
    category: 'anak',
    name: 'Syaikh Al-Minshawi & Anak (Talaqqi)',
    shortName: 'Minshawi Anak',
    desc: 'Suara guru diikuti anak-anak · cocok untuk belajar',
    folder: 'Minshawy_Teacher_128kbps',
  },
  {
    id: 'muallim_husary',
    category: 'anak',
    name: 'Syaikh Al-Husary Muallim',
    shortName: 'Husary Muallim',
    desc: 'Pelan, jelas & tartil khusus hafalan pemula',
    folder: 'Husary_Muallim_128kbps',
  },
  {
    id: 'ayman_sowaid',
    category: 'anak',
    name: 'Syaikh Ayman Suwaid',
    shortName: 'Ayman Suwaid',
    desc: 'Ahli tajwid & makhraj huruf yang sangat teliti',
    folder: 'Ayman_Sowaid_64kbps',
  },
  {
    id: 'abdulbasit_mujawwad',
    category: 'klasik',
    name: 'Syaikh Abdul Basit (Mujawwad)',
    shortName: 'Abdul Basit',
    desc: 'Lantunan tilawah mujawwad syahdu & bertenaga',
    folder: 'Abdul_Basit_Mujawwad_128kbps',
  },
  {
    id: 'abdulbasit_murattal',
    category: 'klasik',
    name: 'Syaikh Abdul Basit (Murattal)',
    shortName: 'Abdul Basit M.',
    desc: 'Murattal khidmat, rapi & mudah diikuti',
    folder: 'Abdul_Basit_Murattal_192kbps',
  },
  {
    id: 'minshawi_mujawwad',
    category: 'klasik',
    name: 'Syaikh Siddiq Al-Minshawi (Mujawwad)',
    shortName: 'Minshawi Muj.',
    desc: 'Irama tilawah syahdu & penuh kekhusyukan',
    folder: 'Minshawy_Mujawwad_192kbps',
  },
  {
    id: 'minshawi',
    category: 'klasik',
    name: 'Syaikh Siddiq Al-Minshawi (Murattal)',
    shortName: 'Al-Minshawi',
    desc: 'Irama murattal klasik & tajwid mantap',
    folder: 'Minshawy_Murattal_128kbps',
  },
  {
    id: 'mustafa_ismail',
    category: 'klasik',
    name: 'Syaikh Mustafa Ismail',
    shortName: 'Mustafa Ismail',
    desc: 'Variasi lagu maqamat tilawah yang kaya & indah',
    folder: 'Mustafa_Ismail_48kbps',
  },
  {
    id: 'mahmoud_banna',
    category: 'klasik',
    name: 'Syaikh Mahmud Ali Al-Banna',
    shortName: 'Ali Al-Banna',
    desc: 'Suara lembut klasik, tenang & menyentuh hati',
    folder: 'Mahmoud_Ali_Al_Banna_32kbps',
  },
  {
    id: 'tablawi',
    category: 'klasik',
    name: 'Syaikh Muhammad Al-Tablawi',
    shortName: 'Al-Tablawi',
    desc: 'Lantang, khas & penuh penjiwaan ayat',
    folder: 'Mohammad_al_Tablaway_128kbps',
  },
  {
    id: 'husary',
    category: 'klasik',
    name: 'Syaikh Mahmud Khalil Al-Husary',
    shortName: 'Al-Husary',
    desc: 'Standar tajwid & panjang-pendek mad yang akurat',
    folder: 'Husary_128kbps',
  },
  {
    id: 'husary_mujawwad',
    category: 'klasik',
    name: 'Syaikh Al-Husary (Mujawwad)',
    shortName: 'Husary Muj.',
    desc: 'Tilawah mujawwad pelan, bertenaga & tajwid terukur',
    folder: 'Husary_128kbps_Mujawwad',
  },
  {
    id: 'sudais',
    category: 'haramain',
    name: 'Syaikh Abdurrahman As-Sudais',
    shortName: 'As-Sudais',
    desc: 'Imam Masjidil Haram · tegas & berwibawa',
    folder: 'Abdurrahmaan_As-Sudais_192kbps',
  },
  {
    id: 'shuraim',
    category: 'haramain',
    name: 'Syaikh Saud Asy-Syuraim',
    shortName: 'Asy-Syuraim',
    desc: 'Imam Masjidil Haram · cepat, jelas & khas',
    folder: 'Saood_ash-Shuraym_128kbps',
  },
  {
    id: 'muaiqly',
    category: 'haramain',
    name: 'Syaikh Maher Al-Muaiqly',
    shortName: 'Al-Muaiqly',
    desc: 'Imam Masjidil Haram · tenang & menyejukkan',
    folder: 'MaherAlMuaiqly128kbps',
  },
  {
    id: 'juhany',
    category: 'haramain',
    name: 'Syaikh Abdullah Al-Juhany',
    shortName: 'Al-Juhany',
    desc: 'Imam Masjidil Haram · mantap & berkarakter',
    folder: 'Abdullaah_3awwaad_Al-Juhaynee_128kbps',
  },
  {
    id: 'dosari',
    category: 'haramain',
    name: 'Syaikh Yasser Al-Dosari',
    shortName: 'Al-Dosari',
    desc: 'Imam Masjidil Haram · emosional & penuh penghayatan',
    folder: 'Yasser_Ad-Dussary_128kbps',
  },
  {
    id: 'hudhaify',
    category: 'haramain',
    name: 'Syaikh Ali Al-Hudhaify',
    shortName: 'Al-Hudhaify',
    desc: 'Imam Masjid Nabawi · tartil pelan & tegas',
    folder: 'Hudhaify_128kbps',
  },
  {
    id: 'budair',
    category: 'haramain',
    name: 'Syaikh Salah Al-Budair',
    shortName: 'Al-Budair',
    desc: 'Imam Masjid Nabawi · lembut & mendalam',
    folder: 'Salah_Al_Budair_128kbps',
  },
  {
    id: 'ayyoub',
    category: 'haramain',
    name: 'Syaikh Muhammad Ayyub',
    shortName: 'M. Ayyub',
    desc: 'Imam Masjid Nabawi · bacaan Hijazi klasik damai',
    folder: 'Muhammad_Ayyoub_128kbps',
  },
  {
    id: 'ali_jaber',
    category: 'haramain',
    name: 'Syaikh Ali Jaber (Masjidil Haram)',
    shortName: 'Ali Jaber',
    desc: 'Imam Masjidil Haram klasik · tenang & beribawa',
    folder: 'Ali_Jaber_64kbps',
  },
  {
    id: 'ibrahim_akhdar',
    category: 'haramain',
    name: 'Syaikh Ibrahim Al-Akhdar',
    shortName: 'Al-Akhdar',
    desc: 'Imam Masjid Nabawi · pelan & jelas makhrajnya',
    folder: 'Ibrahim_Akhdar_32kbps',
  },
  {
    id: 'qatami',
    category: 'haramain',
    name: 'Syaikh Nasser Al-Qatami',
    shortName: 'Al-Qatami',
    desc: 'Syahdu, khusyuk & sering dibaca saat tarawih',
    folder: 'Nasser_Alqatami_128kbps',
  },
  {
    id: 'ghamidi',
    category: 'merdu',
    name: 'Syaikh Saad Al-Ghamidi',
    shortName: 'Al-Ghamidi',
    desc: 'Halus, lembut & favorit keluarga Indonesia',
    folder: 'Ghamadi_40kbps',
  },
  {
    id: 'shatri',
    category: 'merdu',
    name: 'Syaikh Abu Bakr Al-Shatri',
    shortName: 'Al-Shatri',
    desc: 'Lantang, syahdu & penuh penghayatan',
    folder: 'Abu_Bakr_Ash-Shaatree_128kbps',
  },
  {
    id: 'hani_rifai',
    category: 'merdu',
    name: 'Syaikh Hani Ar-Rifai',
    shortName: 'Hani Ar-Rifai',
    desc: 'Suara syahdu penuh kekhusyukan & ketenangan',
    folder: 'Hani_Rifai_192kbps',
  },
  {
    id: 'basfar',
    category: 'merdu',
    name: 'Syaikh Abdullah Basfar',
    shortName: 'Basfar',
    desc: 'Teratur, tenang & cocok untuk murojaah harian',
    folder: 'Abdullah_Basfar_192kbps',
  },
  {
    id: 'ajamy',
    category: 'merdu',
    name: 'Syaikh Ahmad Al-Ajmy',
    shortName: 'Al-Ajmy',
    desc: 'Jelas, lantang & mudah dihafalkan anak',
    folder: 'ahmed_ibn_ali_al_ajamy_128kbps',
  },
  {
    id: 'fares_abbad',
    category: 'merdu',
    name: 'Syaikh Fares Abbad',
    shortName: 'Fares Abbad',
    desc: 'Jernih, mengalir & cepat diikuti saat murojaah',
    folder: 'Fares_Abbad_64kbps',
  },
  {
    id: 'matroud',
    category: 'merdu',
    name: 'Syaikh Abdullah Matroud',
    shortName: 'Al-Matroud',
    desc: 'Halus, merdu & menenangkan untuk didengar',
    folder: 'Abdullah_Matroud_128kbps',
  },
  {
    id: 'abdulkareem',
    category: 'merdu',
    name: 'Syaikh Muhammad Abdul Kareem',
    shortName: 'Abdul Kareem',
    desc: 'Suara tenang, dalam & menyentuh kalbu',
    folder: 'Muhammad_AbdulKareem_128kbps',
  },
  {
    id: 'tunaiji',
    category: 'merdu',
    name: 'Syaikh Khalifa Al-Tunaiji',
    shortName: 'Al-Tunaiji',
    desc: 'Jelas setiap huruf & sangat rapi tajwidnya',
    folder: 'khalefa_al_tunaiji_64kbps',
  },
];

const QARI_MAP = new Map(QARI_LIST.map((q) => [q.id, q]));

let selectedQariId = localStorage.getItem(QARI_STORAGE_KEY) || 'alafasy';
if (!QARI_MAP.has(selectedQariId)) selectedQariId = 'alafasy';

let audioCtx = null;
let soundEnabled = true;
let voiceGender = 'laki'; // 'laki' | 'perempuan'
let sharedAudio = null;
let mediaBoostReady = false;
let mediaBoostFailed = false;
let activeAudioBtn = null;
let activeUtterance = null;
let onStopCallback = null;
let correctionTimer = null;
let speechPollTimer = null;
let playbackEpoch = 0;
let audioUnlocked = false;
let isPlayingNow = false;
const activeOscs = new Set();
const playbackListeners = new Set();

function notifyPlaybackState(playing) {
  isPlayingNow = Boolean(playing);
  for (const listener of playbackListeners) {
    try {
      listener(isPlayingNow);
    } catch {
      // ignore listener errors
    }
  }
}

export function onPlaybackStateChange(listener) {
  if (typeof listener !== 'function') return () => {};
  playbackListeners.add(listener);
  listener(isPlayingNow);
  return () => playbackListeners.delete(listener);
}

export function isVerseAudioPlaying() {
  return isPlayingNow;
}

export function getSelectedQari() {
  return QARI_MAP.get(selectedQariId) || QARI_LIST[0];
}

export function setSelectedQari(qariId) {
  if (!QARI_MAP.has(qariId)) return getSelectedQari();
  selectedQariId = qariId;
  localStorage.setItem(QARI_STORAGE_KEY, qariId);
  return getSelectedQari();
}

export function buildVerseAudioUrl(surahNumber, verseNumber, qariId = selectedQariId) {
  const qari = QARI_MAP.get(qariId) || QARI_LIST[0];
  const file = `${String(surahNumber).padStart(3, '0')}${String(verseNumber).padStart(3, '0')}.mp3`;
  return `https://everyayah.com/data/${qari.folder}/${file}`;
}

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

function setupAudioBoost(el) {
  if (mediaBoostReady || mediaBoostFailed) return;
  try {
    const ctx = getCtx();
    if (!ctx || typeof ctx.createMediaElementSource !== 'function') return;
    const source = ctx.createMediaElementSource(el);
    const gain = ctx.createGain();
    // Clean +2.35x loudness boost so quiet MP3 recitations sound loud & clear on mobile speakers
    gain.gain.value = 2.35;

    if (typeof ctx.createDynamicsCompressor === 'function') {
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-7, ctx.currentTime);
      compressor.knee.setValueAtTime(8, ctx.currentTime);
      compressor.ratio.setValueAtTime(10, ctx.currentTime);
      compressor.attack.setValueAtTime(0.003, ctx.currentTime);
      compressor.release.setValueAtTime(0.15, ctx.currentTime);
      source.connect(gain);
      gain.connect(compressor);
      compressor.connect(ctx.destination);
    } else {
      source.connect(gain);
      gain.connect(ctx.destination);
    }
    mediaBoostReady = true;
  } catch {
    mediaBoostFailed = true;
  }
}

function getSharedAudio() {
  if (!sharedAudio) {
    sharedAudio = new Audio();
    sharedAudio.crossOrigin = 'anonymous';
    sharedAudio.preload = 'auto';
    sharedAudio.volume = 1.0;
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
    setupAudioBoost(el);
    el.volume = 1.0;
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

function buildAudioFallbacks(url, overrideQariId = null) {
  if (!url) return [];
  const qari = QARI_MAP.get(overrideQariId || selectedQariId) || QARI_LIST[0];
  const fileMatch = url.match(/\/(\d{6}\.mp3)$/);

  if (fileMatch) {
    const file = fileMatch[1];
    if (qari.id === 'alafasy') {
      return [
        `https://everyayah.com/data/${qari.folder}/${file}`,
        url,
        `https://audio.qurancdn.com/Alafasy/mp3/${file}`,
      ];
    }
    return [
      `https://everyayah.com/data/${qari.folder}/${file}`,
      `https://verses.quran.com/Alafasy/mp3/${file}`,
    ];
  }
  return [url];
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

function playTone(freq, duration, type = 'sine', delay = 0, gainVal = 0.34) {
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
    playTone(587.33, 0.09, 'triangle', 0, 0.46);
    playTone(880, 0.11, 'triangle', 0.07, 0.48);
  } else if (kind === 'wrong') {
    playTone(210, 0.12, 'triangle', 0, 0.42);
    playTone(165, 0.14, 'triangle', 0.09, 0.40);
  } else if (kind === 'hint') {
    playTone(740, 0.09, 'sine', 0, 0.44);
    playTone(1046.5, 0.14, 'sine', 0.07, 0.46);
  } else if (kind === 'win') {
    playTone(523.25, 0.13, 'triangle', 0, 0.48);
    playTone(659.25, 0.13, 'triangle', 0.1, 0.48);
    playTone(783.99, 0.13, 'triangle', 0.2, 0.48);
    playTone(1046.5, 0.32, 'triangle', 0.3, 0.52);
  }
}

function setButtonPlayingUI(btn, playing) {
  if (!btn) return;
  if (playing) {
    if (!btn.dataset.idleLabel && btn.dataset.swapLabel !== 'false') {
      btn.dataset.idleLabel = btn.textContent;
    }
    btn.classList.add('playing');
    btn.setAttribute('aria-pressed', 'true');
    if (btn.dataset.swapLabel !== 'false') {
      btn.textContent = btn.dataset.playingLabel || '⏹ Stop';
    }
  } else {
    btn.classList.remove('playing');
    btn.setAttribute('aria-pressed', 'false');
    if (btn.dataset.swapLabel !== 'false' && btn.dataset.idleLabel) {
      btn.textContent = btn.dataset.idleLabel;
    }
  }
}

export function stopVerseAudio({ keepSfx = false } = {}) {
  playbackEpoch++;
  if (correctionTimer) {
    clearTimeout(correctionTimer);
    correctionTimer = null;
  }
  if (speechPollTimer) {
    clearTimeout(speechPollTimer);
    clearInterval(speechPollTimer);
    speechPollTimer = null;
  }
  activeUtterance = null;
  if (!keepSfx) stopSfxNodes();

  window.__onNativeTtsDone = null;
  if (window.AndroidSpeechBridge?.stopSpeech) {
    try {
      window.AndroidSpeechBridge.stopSpeech();
    } catch {
      // ignore native bridge error
    }
  }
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
    setButtonPlayingUI(activeAudioBtn, false);
    activeAudioBtn = null;
  }
  notifyPlaybackState(false);
  if (onStopCallback) {
    const cb = onStopCallback;
    onStopCallback = null;
    cb();
  }
}

function startAudioFile(url, epoch, onEndedCb, onFailCb, overrideQariId = null) {
  if (!soundEnabled || !url || epoch !== playbackEpoch) return;
  const ctx = getCtx();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  const candidates = buildAudioFallbacks(url, overrideQariId);
  let attemptIdx = 0;
  const el = getSharedAudio();
  setupAudioBoost(el);
  el.volume = 1.0;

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
export function playQuickAudio(url, delayMs = 0, onDone = null) {
  unlockAudioSession();
  if (!soundEnabled || !url) {
    if (onDone) setTimeout(() => onDone(), 420);
    return;
  }
  stopVerseAudio({ keepSfx: delayMs > 0 });
  const myEpoch = playbackEpoch;
  notifyPlaybackState(true);

  const finish = () => {
    if (myEpoch === playbackEpoch) {
      notifyPlaybackState(false);
      onDone?.();
    }
  };

  const runPlay = () => {
    startAudioFile(url, myEpoch, finish, finish);
  };

  if (delayMs > 0) {
    correctionTimer = setTimeout(() => {
      correctionTimer = null;
      runPlay();
    }, delayMs);
  } else {
    runPlay();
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

export const PRAISE_PHRASES = [
  'Wow, hebat!',
  'MasyaAllah, pintar sekali!',
  'Bagus sekali!',
  'Keren, lanjut ya!',
  'Alhamdulillah, benar!',
  'Luar biasa!',
  'Mantap, teruskan hafalanmu!',
];

let lastPraiseIdx = -1;

export function pickRandomPraise() {
  let idx = Math.floor(Math.random() * PRAISE_PHRASES.length);
  if (idx === lastPraiseIdx && PRAISE_PHRASES.length > 1) {
    idx = (idx + 1) % PRAISE_PHRASES.length;
  }
  lastPraiseIdx = idx;
  return PRAISE_PHRASES[idx];
}

function speakIndonesianThenArabic(indonesianPhrase, arabicAudioUrl, initialDelayMs = 340) {
  unlockAudioSession();
  if (!soundEnabled) return;
  stopVerseAudio({ keepSfx: true });
  const myEpoch = playbackEpoch;
  notifyPlaybackState(Boolean(arabicAudioUrl));

  const onArabicDone = () => {
    if (myEpoch === playbackEpoch) notifyPlaybackState(false);
  };

  const scheduleArabic = (gapMs = 280) => {
    if (myEpoch !== playbackEpoch) return;
    if (!arabicAudioUrl) {
      notifyPlaybackState(false);
      return;
    }
    notifyPlaybackState(true);
    correctionTimer = setTimeout(() => {
      correctionTimer = null;
      startAudioFile(arabicAudioUrl, myEpoch, onArabicDone, onArabicDone);
    }, gapMs);
  };

  correctionTimer = setTimeout(() => {
    correctionTimer = null;
    if (myEpoch !== playbackEpoch) return;

    if (indonesianPhrase && window.AndroidSpeechBridge?.isAvailable?.()) {
      let finished = false;
      const finishNative = () => {
        if (finished || myEpoch !== playbackEpoch) return;
        finished = true;
        window.__onNativeTtsDone = null;
        if (speechPollTimer) {
          clearTimeout(speechPollTimer);
          speechPollTimer = null;
        }
        scheduleArabic(280);
      };
      window.__onNativeTtsDone = finishNative;
      speechPollTimer = setTimeout(finishNative, 4500);
      try {
        window.AndroidSpeechBridge.speak(indonesianPhrase, voiceGender);
        return;
      } catch {
        window.__onNativeTtsDone = null;
        if (speechPollTimer) {
          clearTimeout(speechPollTimer);
          speechPollTimer = null;
        }
      }
    }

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
            scheduleArabic(280);
          };

          const utter = new SpeechSynthesisUtterance(indonesianPhrase);
          activeUtterance = utter;
          utter.voice = indoVoice;
          utter.lang = indoVoice.lang;
          utter.volume = 1.0;
          utter.rate = 1.03;
          utter.pitch = voiceGender === 'perempuan' ? 1.16 : 0.92;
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
            if ((!stillSpeaking && elapsed > 320) || elapsed > 5500) {
              finishSpeech();
            }
          }, 120);
          return;
        }
      } catch {
        // fall through to direct Arabic playback
      }
    }

    if (arabicAudioUrl) {
      startAudioFile(arabicAudioUrl, myEpoch, onArabicDone, onArabicDone);
    } else {
      notifyPlaybackState(false);
    }
  }, initialDelayMs);
}

// Waits cleanly after wrong SFX, speaks Indonesian prompt matching profile gender, then plays Arabic MP3.
export function speakCorrection(indonesianPhrase, arabicAudioUrl) {
  speakIndonesianThenArabic(indonesianPhrase, arabicAudioUrl, 360);
}

// Speaks automatic rotating encouraging praise when the child answers right, then optional Arabic recitation.
export function speakPraise(arabicAudioUrl = null) {
  const phrase = pickRandomPraise();
  speakIndonesianThenArabic(phrase, arabicAudioUrl, 220);
  return phrase;
}

export function toggleVerseAudio(url, buttonEl, overrideQariId = null) {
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
  setButtonPlayingUI(activeAudioBtn, true);
  notifyPlaybackState(true);

  startAudioFile(
    url,
    myEpoch,
    () => stopVerseAudio(),
    () => stopVerseAudio(),
    overrideQariId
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
  setButtonPlayingUI(activeAudioBtn, true);
  notifyPlaybackState(true);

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
