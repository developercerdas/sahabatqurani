import { api } from './api.js';
import {
  isSoundEnabled,
  setSoundEnabled,
  setVoiceGender,
  stopVerseAudio,
  unlockAudioSession,
  playSfx,
  QARI_CATEGORIES,
  QARI_LIST,
  getSelectedQari,
  setSelectedQari,
  toggleVerseAudio,
  buildVerseAudioUrl,
  onPlaybackStateChange,
  getLastPlayedAudio,
} from './audio.js';
import { launchConfetti } from './celebration.js';
import { startAyatGame } from './game-ayat.js';
import { startArtiGame } from './game-arti.js';
import { startSambungGame } from './game-sambung.js';
import { renderBacaMushaf } from './mode-baca.js';

const MUSHAF_THEMES = [
  { id: 'classic', label: 'Krem Klasik', swatch: '#FCF9F0', minStars: 0 },
  { id: 'mint', label: 'Mint Sejuk', swatch: '#E7F9EF', minStars: 3 },
  { id: 'sky', label: 'Langit Cerah', swatch: '#E8F3FE', minStars: 6 },
  { id: 'blossom', label: 'Pastel Bunga', swatch: '#FDECF2', minStars: 12 },
];

const SPECIAL_AVATARS = [
  { avatar: '🌙', minStars: 0 },
  { avatar: '⭐', minStars: 0 },
  { avatar: '🕌', minStars: 0 },
  { avatar: '🐪', minStars: 3 },
  { avatar: '🦉', minStars: 6 },
  { avatar: '🏮', minStars: 10 },
  { avatar: '👑', minStars: 20 },
];

const MODE_LABELS = {
  ayat: 'Susun Ayat',
  sambung: 'Sambung Ayat',
  arti: 'Susun Arti',
  baca: 'Baca Mushaf',
};

const GUIDE_BANNER_BY_MODE = {
  ayat: '🧩 Seret potongan kata Arab ke atas mushaf (atau ketuk langsung)!',
  sambung: '🚂 Baca atau dengarkan ayat di atas, lalu seret atau ketuk lanjutannya!',
  arti: '💡 Seret potongan arti ke kotak ayat (atau ketuk berurutan)!',
  baca: '🎧 Tekan ▶ Putar Berurutan untuk mendengar murottal, atau ketuk nomor ayat!',
};

const state = {
  profiles: [],
  surahs: [],
  activeProfileId: Number(localStorage.getItem('mushaf_cerdas_profile_id')) || 1,
  mode: 'ayat', // 'ayat' | 'sambung' | 'arti' | 'baca'
  level: 1, // 1 | 2
  catalogTab: 'juz', // 'juz' | 'surah'
  activeJuz: 30,
  activePage: null,
  activeSurahId: null,
  juzSubTab: 'surah', // 'surah' | 'pojok'
  juzPagesData: null,
  prevPage: null,
  nextPage: null,
};

const els = {
  activeAvatar: document.getElementById('active-avatar'),
  activeName: document.getElementById('active-name'),
  totalStars: document.getElementById('total-stars'),
  giftCount: document.getElementById('gift-count'),
  soundBtn: document.getElementById('btn-sound'),
  soundIcon: document.getElementById('sound-icon'),

  gardenIcon: document.getElementById('garden-icon'),
  gardenTitle: document.getElementById('garden-title'),
  dailyQuestText: document.getElementById('daily-quest-text'),
  streakDays: document.getElementById('streak-days'),
  todayCount: document.getElementById('today-count'),
  dailyGoal: document.getElementById('daily-goal'),
  btnResumeLast: document.getElementById('btn-resume-last'),
  btnResumeAudio: document.getElementById('btn-resume-audio'),
  btnJumpJuz30Hero: document.getElementById('btn-jump-juz30-hero'),
  btnJumpFatihah: document.getElementById('btn-jump-fatihah'),
  btnQariHome: document.getElementById('btn-qari-home'),
  homeQariName: document.getElementById('home-qari-name'),
  juzSection: document.getElementById('juz-section'),
  brandLockup: document.querySelector('.brand-lockup'),

  viewHome: document.getElementById('view-home'),
  viewPages: document.getElementById('view-pages'),
  viewGame: document.getElementById('view-game'),

  modeCards: document.querySelectorAll('.mode-card'),
  levelBtns: document.querySelectorAll('.level-btn'),
  progressLabel: document.getElementById('progress-label'),
  tabJuz: document.getElementById('tab-juz'),
  tabSurah: document.getElementById('tab-surah'),
  juzTabPanel: document.getElementById('juz-tab-panel'),
  surahTabPanel: document.getElementById('surah-tab-panel'),
  surahSearchInput: document.getElementById('surah-search-input'),
  juzGrid: document.getElementById('juz-grid'),
  surahGrid: document.getElementById('surah-grid'),
  btnJumpJuz30: document.getElementById('btn-jump-juz30'),

  btnBackJuz: document.getElementById('btn-back-juz'),
  pagesViewTitle: document.getElementById('pages-view-title'),
  pagesViewSub: document.getElementById('pages-view-sub'),
  tabJuzSurahs: document.getElementById('tab-juz-surahs'),
  tabJuzPojok: document.getElementById('tab-juz-pojok'),
  pagesHelper: document.getElementById('pages-helper'),
  pagesGrid: document.getElementById('pages-grid'),

  btnBackPages: document.getElementById('btn-back-pages'),
  btnPrevPage: document.getElementById('btn-prev-page'),
  btnNextPage: document.getElementById('btn-next-page'),
  gameSurahTitle: document.getElementById('game-surah-title'),
  gameSurahArabic: document.getElementById('game-surah-arabic'),
  gameProgressText: document.getElementById('game-progress-text'),
  gameProgressFill: document.getElementById('game-progress-fill'),
  mushafBoard: document.getElementById('mushaf-board'),
  artiBoard: document.getElementById('arti-board'),
  sambungBoard: document.getElementById('sambung-board'),
  bacaBoard: document.getElementById('baca-board'),
  wordTrayDock: document.getElementById('word-tray-dock'),
  trayPrompt: document.getElementById('tray-prompt'),
  wordTiles: document.getElementById('word-tiles'),
  btnHint: document.getElementById('btn-hint'),
  hintBadge: document.getElementById('hint-badge'),
  btnPlayAudio: document.getElementById('btn-play-page-audio'),
  btnStopAudio: document.getElementById('btn-stop-page-audio'),
  btnQariPicker: document.getElementById('btn-qari-picker'),
  activeQariShort: document.getElementById('active-qari-short'),
  gameGuideBanner: document.getElementById('game-guide-banner'),
  btnGameLevelToggle: document.getElementById('btn-game-level-toggle'),

  profileDialog: document.getElementById('profile-dialog'),
  btnProfilePill: document.getElementById('btn-profile-pill'),
  profilesList: document.getElementById('profiles-list'),
  genderPickerActive: document.getElementById('gender-picker-active'),
  themePicker: document.getElementById('theme-picker'),
  specialAvatars: document.getElementById('special-avatars'),
  createProfileForm: document.getElementById('create-profile-form'),
  newProfileName: document.getElementById('new-profile-name'),
  avatarOpts: document.querySelectorAll('.avatar-opt'),
  newGenderOpts: document.querySelectorAll('#gender-picker-new .gender-opt'),

  rewardsDialog: document.getElementById('rewards-dialog'),
  btnRewards: document.getElementById('btn-rewards'),
  rewardsGrid: document.getElementById('rewards-grid'),

  winDialog: document.getElementById('win-dialog'),
  winStars: document.getElementById('win-stars'),
  winSummary: document.getElementById('win-summary'),
  winCertificate: document.getElementById('win-certificate'),
  winUnlockedCards: document.getElementById('win-unlocked-cards'),
  btnWinNext: document.getElementById('btn-win-next'),
  btnWinReplay: document.getElementById('btn-win-replay'),
  btnWinList: document.getElementById('btn-win-list'),

  btnSupport: document.getElementById('btn-support'),
  btnOpenSupportCard: document.getElementById('btn-open-support-card'),
  supportDialog: document.getElementById('support-dialog'),
  btnShareApp: document.getElementById('btn-share-app'),

  qariDialog: document.getElementById('qari-dialog'),
  qariList: document.getElementById('qari-list'),
  qariSearchInput: document.getElementById('qari-search-input'),
  qariCatPills: document.getElementById('qari-cat-pills'),
  qariVoiceGenderPicker: document.getElementById('qari-voice-gender-picker'),
};

function showToast(message) {
  const existing = document.querySelector('.toast-banner');
  if (existing) existing.remove();
  const toast = document.createElement('div');
  toast.className = 'toast-banner';
  toast.setAttribute('role', 'status');
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

// Modern Web Guidance light-dismiss fallback for browsers without closedBy
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = outside(e, dialog);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e, dialog)) dialog.close();
    });
  }
}

function syncModeAndLevelUI() {
  for (const c of els.modeCards) c.classList.toggle('active', c.dataset.mode === state.mode);
  for (const b of els.levelBtns) b.classList.toggle('active', Number(b.dataset.level) === state.level);
}

function updateUrlHash(hash, { push = false } = {}) {
  const target = hash.startsWith('#') ? hash : `#${hash}`;
  if (window.location.hash !== target) {
    if (push) {
      window.history.pushState(null, '', target);
    } else {
      window.history.replaceState(null, '', target);
    }
  }
}

function showView(viewName, { pushHistory = false, stopAudio = true } = {}) {
  if (stopAudio) stopVerseAudio();
  els.viewHome.hidden = viewName !== 'home';
  els.viewPages.hidden = viewName !== 'pages';
  els.viewGame.hidden = viewName !== 'game';
  if (viewName === 'home') {
    updateUrlHash('#home', { push: pushHistory });
    syncResumeAudioUI();
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function getActiveProfile() {
  return (
    state.profiles.find((p) => p.id === state.activeProfileId) ||
    state.profiles[0] || {
      id: 1,
      name: 'Sahabat Qurani',
      avatar: '🌙',
      total_stars: 0,
      streak_days: 0,
      today_count: 0,
      daily_goal: 1,
      last_page: 1,
      last_mode: 'ayat',
    }
  );
}

function getGardenStage(stars) {
  if (stars >= 50) return { icon: '🌴', label: 'Taman Firdaus Indah' };
  if (stars >= 25) return { icon: '🌳', label: 'Pohon Hafalan Rindang' };
  if (stars >= 10) return { icon: '🌷', label: 'Taman Bunga Mekar' };
  if (stars >= 3) return { icon: '🌿', label: 'Tunas Hijau Tumbuh' };
  return { icon: '🌱', label: 'Benih Kebaikan' };
}

function syncHeaderUI() {
  const profile = getActiveProfile();
  state.activeProfileId = profile.id;
  localStorage.setItem('mushaf_cerdas_profile_id', String(profile.id));
  document.body.dataset.mushafTheme = profile.mushaf_theme || 'classic';
  setVoiceGender(profile.gender || 'laki');
  els.activeAvatar.textContent = profile.avatar;
  els.activeName.textContent = profile.name;
  const stars = profile.total_stars || 0;
  els.totalStars.textContent = String(stars);

  const stage = getGardenStage(stars);
  els.gardenIcon.textContent = stage.icon;
  els.gardenTitle.textContent = `Tamanmu: ${stage.label}`;
  const todayCount = profile.today_count || 0;
  const goal = profile.daily_goal || 1;
  els.dailyQuestText.textContent =
    todayCount >= goal
      ? '✨ Alhamdulillah! Taman kebaikan hari ini sudah disiram segar.'
      : `💧 Misi hari ini: selesaikan ${goal} halaman untuk menyiram tamanmu!`;

  els.streakDays.textContent = String(profile.streak_days || 0);
  els.todayCount.textContent = String(todayCount);
  els.dailyGoal.textContent = String(goal);
  const lastPage = profile.last_page || 1;
  const lastModeLabel = MODE_LABELS[profile.last_mode] || 'Susun Ayat';
  els.btnResumeLast.textContent = `▶ Mulai Hal ${lastPage} (${lastModeLabel})`;
  syncQariUI();
  syncResumeAudioUI();
}

function syncResumeAudioUI() {
  if (!els.btnResumeAudio) return;
  const saved = getLastPlayedAudio(state.activeProfileId);
  if (saved && saved.pageNumber && saved.verseKey) {
    els.btnResumeAudio.hidden = false;
    els.btnResumeAudio.textContent = `⏯ Lanjut Terakhir Putar: ${saved.surahName} Ayat ${saved.verseNumber} (Hal ${saved.pageNumber}) →`;
  } else {
    els.btnResumeAudio.hidden = true;
  }
}

function syncQariUI() {
  const qari = getSelectedQari();
  if (els.homeQariName) els.homeQariName.textContent = qari.shortName;
  if (els.activeQariShort) els.activeQariShort.textContent = qari.shortName;
}

async function loadProfiles() {
  const data = await api('/api/profiles');
  state.profiles = data.profiles || [];
  syncHeaderUI();
  await loadGiftCount();
}

async function loadGiftCount() {
  const data = await api(`/api/rewards/${state.activeProfileId}`);
  const unlocked = (data.cards || []).filter((c) => c.unlocked).length;
  els.giftCount.textContent = String(unlocked);
}

async function loadSurahs() {
  if (state.surahs.length > 0) return;
  const data = await api('/api/surahs');
  state.surahs = data.surahs || [];
  renderSurahGrid('');
}

const SURAH_ALIASES = {
  1: 'alfatehah',
  2: 'albaqoroh',
  18: 'alkahfi kahfi',
  36: 'yasin yaasiin',
  55: 'arrahman rahman',
  56: 'alwaqiah waqiah',
  67: 'almulk mulk',
  78: 'annaba naba amma',
  87: 'alala',
  93: 'adduha dhuha',
  94: 'alinsyirah',
  97: 'alqadr qodar',
  112: 'alikhlas ikhlas',
  113: 'alfalaq falak',
  114: 'annas nas',
};

const SPECIAL_SURAH_ICONS = {
  1: '📖',
  2: '🐄',
  3: '🏛️',
  12: '🌟',
  14: '🌳',
  16: '🐝',
  18: '⛰️',
  19: '🌸',
  21: '🕊️',
  24: '💡',
  27: '🐜',
  29: '🕸️',
  31: '🦉',
  36: '💚',
  55: '🌺',
  56: '🌠',
  57: '🛡️',
  67: '👑',
  68: '✒️',
  71: '⛵',
  73: '🌙',
  78: '📣',
  81: '☀️',
  85: '✨',
  87: '🌿',
  89: '🌅',
  91: '🌞',
  92: '🌌',
  93: '🌤️',
  95: '🍏',
  97: '🏮',
  99: '🌋',
  100: '🐎',
  102: '🏡',
  103: '⏳',
  105: '🐘',
  106: '🐪',
  108: '💧',
  110: '🏆',
  112: '💎',
  113: '🌤️',
  114: '🕊️',
};

const FALLBACK_SURAH_ICONS = [
  '🍎', '🍇', '🍊', '🍉', '🍓', '🍌', '🍒', '🍍', '🍐', '🥝',
  '🍑', '🍈', '🌴', '🍏', '🌸', '🌙', '⭐', '🕌', '🏮', '💎',
];
const CARD_TONE_CLASSES = [
  'card-tone-emerald',
  'card-tone-gold',
  'card-tone-sky',
  'card-tone-rose',
  'card-tone-mint',
  'card-tone-lavender',
];

function getSurahVisual(surahId) {
  const id = Number(surahId) || 1;
  const icon =
    SPECIAL_SURAH_ICONS[id] || FALLBACK_SURAH_ICONS[(id - 1) % FALLBACK_SURAH_ICONS.length];
  const toneClass = CARD_TONE_CLASSES[(id - 1) % CARD_TONE_CLASSES.length];
  return { icon, toneClass };
}

function getJuzVisual(juzNumber) {
  const n = Number(juzNumber) || 1;
  if (n === 30) return { icon: '🌟', toneClass: 'card-tone-gold' };
  if (n === 1) return { icon: '📖', toneClass: 'card-tone-emerald' };
  const icons = ['🍎', '🍇', '🍊', '🍉', '🍓', '🌴', '🍍', '🍒', '🍑', '🌙', '🕌', '💎'];
  return {
    icon: icons[(n - 1) % icons.length],
    toneClass: CARD_TONE_CLASSES[(n - 1) % CARD_TONE_CLASSES.length],
  };
}

function normalizeSurahQuery(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[-'’`\s]/g, '');
}

function renderSurahGrid(query) {
  const raw = query.trim().toLowerCase();
  const norm = normalizeSurahQuery(query);
  const filtered = state.surahs.filter((s) => {
    if (!norm) return true;
    const aliasNorm = normalizeSurahQuery(SURAH_ALIASES[s.id] || '');
    return (
      normalizeSurahQuery(s.name_simple).includes(norm) ||
      normalizeSurahQuery(s.name_indonesian).includes(norm) ||
      aliasNorm.includes(norm) ||
      s.name_simple.toLowerCase().includes(raw) ||
      s.name_indonesian.toLowerCase().includes(raw) ||
      String(s.id) === norm
    );
  });

  els.surahGrid.replaceChildren();
  for (const s of filtered) {
    const visual = getSurahVisual(s.id);
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `surah-card ${visual.toneClass}`;

    const left = document.createElement('div');
    left.className = 'surah-card-left';

    const iconTile = document.createElement('span');
    iconTile.className = 'surah-icon-tile';
    iconTile.setAttribute('aria-hidden', 'true');
    iconTile.textContent = visual.icon;

    const meta = document.createElement('div');
    meta.className = 'surah-meta';
    const title = document.createElement('strong');
    title.textContent = `${s.id}. ${s.name_simple}`;
    const sub = document.createElement('span');
    const pojokLabel = s.pojok_start
      ? `Juz ${s.juz_start || '?'} Pojok ${s.pojok_start}${s.pojok_end && s.pojok_end !== s.pojok_start ? `-${s.pojok_end}` : ''}`
      : `Hal ${s.page_start}`;
    sub.textContent = `${s.name_indonesian} · ${s.verses_count} ayat · ${pojokLabel}`;
    meta.appendChild(title);
    meta.appendChild(sub);

    left.appendChild(iconTile);
    left.appendChild(meta);

    const rightBox = document.createElement('div');
    rightBox.className = 'surah-card-right';

    const arab = document.createElement('span');
    arab.className = 'surah-arab-title';
    arab.setAttribute('dir', 'rtl');
    arab.setAttribute('lang', 'ar');
    arab.textContent = s.name_arabic;

    const playTag = document.createElement('span');
    playTag.className = 'mini-play-chip';
    playTag.textContent = '▶ Main';

    rightBox.appendChild(arab);
    rightBox.appendChild(playTag);

    card.appendChild(left);
    card.appendChild(rightBox);

    card.addEventListener('click', () => {
      playSfx('hint');
      openPageGame(s.page_start, { surahId: s.id });
    });
    els.surahGrid.appendChild(card);
  }
}

async function loadJuzGrid() {
  const modeName = MODE_LABELS[state.mode] || 'Susun Ayat';
  const levelLabel = state.level === 2 ? 'Hebat' : 'Mudah';
  els.progressLabel.textContent =
    state.mode === 'baca'
      ? `Capaian: ${modeName}`
      : `Capaian: ${modeName} · ${levelLabel}`;

  const effectiveLevel = state.mode === 'baca' ? 1 : state.level;
  const data = await api(
    `/api/juz?profileId=${state.activeProfileId}&mode=${state.mode}&level=${effectiveLevel}`
  );

  els.juzGrid.replaceChildren();
  for (const j of data.juz || []) {
    const visual = getJuzVisual(j.juz_number);
    const card = document.createElement('button');
    card.type = 'button';
    const isHighlightJuz30 = j.juz_number === 30;
    const isHighlightJuz1 = j.juz_number === 1;
    card.className = `juz-card ${visual.toneClass}${isHighlightJuz30 ? ' juz-featured' : ''}`;
    card.disabled = !j.available;

    const top = document.createElement('div');
    top.className = 'juz-card-top';

    const iconTile = document.createElement('span');
    iconTile.className = 'juz-icon-tile';
    iconTile.setAttribute('aria-hidden', 'true');
    iconTile.textContent = visual.icon;

    const metaStack = document.createElement('div');
    metaStack.className = 'juz-meta-stack';

    const num = document.createElement('span');
    num.className = 'juz-num';
    num.textContent = isHighlightJuz30
      ? 'Juz 30'
      : isHighlightJuz1
        ? 'Juz 1'
        : `Juz ${j.juz_number}`;

    const stars = document.createElement('span');
    stars.className = 'juz-stars';
    stars.textContent = `⭐ ${j.stars}`;

    metaStack.appendChild(num);
    metaStack.appendChild(stars);

    top.appendChild(iconTile);
    top.appendChild(metaStack);

    const sub = document.createElement('div');
    sub.className = 'juz-sub';
    sub.textContent = isHighlightJuz30 ? `Surah Pendek · ${j.subtitle}` : j.subtitle;

    const progRow = document.createElement('div');
    progRow.className = 'juz-prog-row';

    const bar = document.createElement('div');
    bar.className = 'mini-bar';
    const fill = document.createElement('span');
    const pct = j.total_pages ? Math.round((j.completed_pages / j.total_pages) * 100) : 0;
    fill.style.width = `${pct}%`;
    bar.appendChild(fill);

    const count = document.createElement('span');
    count.textContent = `${j.completed_pages}/${j.total_pages} pojok`;

    progRow.appendChild(bar);
    progRow.appendChild(count);

    card.appendChild(top);
    card.appendChild(sub);
    card.appendChild(progRow);

    card.addEventListener('click', () => openJuzPages(j.juz_number));
    els.juzGrid.appendChild(card);
  }
}

function renderJuzSubView() {
  const data = state.juzPagesData;
  if (!data) return;
  const juzNumber = state.activeJuz;
  const isPojok = state.juzSubTab === 'pojok';

  if (els.tabJuzSurahs) {
    els.tabJuzSurahs.classList.toggle('active', !isPojok);
    els.tabJuzSurahs.setAttribute('aria-selected', String(!isPojok));
  }
  if (els.tabJuzPojok) {
    els.tabJuzPojok.classList.toggle('active', isPojok);
    els.tabJuzPojok.setAttribute('aria-selected', String(isPojok));
  }
  if (els.pagesHelper) {
    els.pagesHelper.textContent = isPojok
      ? `📐 Tampilan Per Pojok (Mushaf 15 Baris · Juz ${juzNumber} ada ${data.pojok_total || data.pages?.length || 0} pojok). 1 kartu = 1 halaman mushaf!`
      : `👆 Setiap surat dipisah sendiri (tidak digabung). Ketuk salah satu surat untuk belajar & menghafal!`;
  }

  els.pagesGrid.replaceChildren();

  if (!isPojok && Array.isArray(data.surahs) && data.surahs.length > 0) {
    for (const s of data.surahs) {
      const visual = getSurahVisual(s.id);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `page-card ${visual.toneClass}`;

      const head = document.createElement('div');
      head.className = 'page-card-head';

      const headLeft = document.createElement('div');
      headLeft.className = 'page-card-identity';

      const iconTile = document.createElement('span');
      iconTile.className = 'page-icon-tile';
      iconTile.setAttribute('aria-hidden', 'true');
      iconTile.textContent = visual.icon;

      const badge = document.createElement('span');
      badge.className = 'page-badge';
      badge.textContent = `Surat ${s.id}`;

      headLeft.appendChild(iconTile);
      headLeft.appendChild(badge);

      const playChip = document.createElement('span');
      playChip.className = 'mini-play-chip';
      playChip.textContent = '▶ Main';

      head.appendChild(headLeft);
      head.appendChild(playChip);

      const surah = document.createElement('div');
      surah.className = 'page-surah';
      surah.textContent = `${s.name_simple}${s.name_indonesian ? ` (${s.name_indonesian})` : ''}`;

      const range = document.createElement('div');
      range.className = 'page-range surah-card-meta';

      const pojokBadge = document.createElement('span');
      pojokBadge.className = 'pojok-badge';
      const pojokRange =
        s.pojok_end && s.pojok_end !== s.pojok_start
          ? `${s.pojok_start}–${s.pojok_end}`
          : `${s.pojok_start || '?'}`;
      pojokBadge.textContent = `📐 Juz ${s.juz_number || juzNumber} · Pojok ${pojokRange}`;

      const infoSpan = document.createElement('span');
      infoSpan.textContent = `${s.verses_count} ayat · Hal ${s.page_start}${s.page_end > s.page_start ? `–${s.page_end}` : ''}`;

      range.appendChild(pojokBadge);
      range.appendChild(infoSpan);

      card.appendChild(head);
      card.appendChild(surah);
      card.appendChild(range);

      card.addEventListener('click', () => openPageGame(s.page_start, { surahId: s.id }));
      els.pagesGrid.appendChild(card);
    }
    return;
  }

  const pojokTotal = data.pojok_total || (data.pages || []).length;
  for (const p of data.pages || []) {
    const surahIdForVisual = p.primary_surah_id || p.primary_surah?.id || p.page_number;
    const visual = getSurahVisual(surahIdForVisual);
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `page-card ${visual.toneClass}${p.completed ? ' done' : ''}`;

    const head = document.createElement('div');
    head.className = 'page-card-head';

    const headLeft = document.createElement('div');
    headLeft.className = 'page-card-identity';

    const iconTile = document.createElement('span');
    iconTile.className = 'page-icon-tile';
    iconTile.setAttribute('aria-hidden', 'true');
    iconTile.textContent = visual.icon;

    const badge = document.createElement('span');
    badge.className = 'page-badge';
    badge.textContent = `Pojok ${p.pojok_number || p.level_index}/${pojokTotal}`;

    headLeft.appendChild(iconTile);
    headLeft.appendChild(badge);

    const stars = document.createElement('span');
    stars.className = p.stars > 0 ? 'page-stars' : 'mini-play-chip';
    stars.textContent = p.stars > 0 ? '⭐'.repeat(p.stars) + '☆'.repeat(3 - p.stars) : '▶ Main';

    head.appendChild(headLeft);
    head.appendChild(stars);

    const surah = document.createElement('div');
    surah.className = 'page-surah';
    surah.textContent = p.surah_names || p.primary_surah?.name_simple || `Halaman ${p.page_number}`;

    const range = document.createElement('div');
    range.className = 'page-range';
    range.textContent = `Hal ${p.page_number} · Ayat ${p.verse_range}`;

    card.appendChild(head);
    card.appendChild(surah);
    card.appendChild(range);

    card.addEventListener('click', () => openPageGame(p.page_number, { surahId: null }));
    els.pagesGrid.appendChild(card);
  }
}

async function openJuzPages(juzNumber, { pushHistory = true, subTab = null } = {}) {
  stopVerseAudio();
  state.activeJuz = juzNumber;
  if (subTab === 'surah' || subTab === 'pojok') {
    state.juzSubTab = subTab;
  }
  const modeName = MODE_LABELS[state.mode] || 'Susun Ayat';
  const levelLabel = state.level === 2 ? 'Hebat' : 'Mudah';
  els.pagesViewTitle.textContent = juzNumber === 30 ? 'Juz 30 · Surah Pendek' : `Juz ${juzNumber}`;

  const effectiveLevel = state.mode === 'baca' ? 1 : state.level;
  const data = await api(
    `/api/juz/${juzNumber}/pages?profileId=${state.activeProfileId}&mode=${state.mode}&level=${effectiveLevel}`
  );
  state.juzPagesData = data;
  const pojokTotal = data.pojok_total || (data.pages || []).length;
  els.pagesViewSub.textContent =
    state.mode === 'baca'
      ? `${modeName} · ${pojokTotal} Pojok`
      : `${modeName} · ${levelLabel} · ${pojokTotal} Pojok`;

  renderJuzSubView();

  updateUrlHash(`#juz/${juzNumber}/${state.mode}/${state.level}`, { push: pushHistory });
  showView('pages');
}

function setActiveBoard(mode) {
  els.viewGame.classList.toggle('mode-arti', mode === 'arti');
  els.mushafBoard.hidden = mode !== 'ayat';
  els.artiBoard.hidden = mode !== 'arti';
  els.sambungBoard.hidden = mode !== 'sambung';
  els.bacaBoard.hidden = mode !== 'baca';

  els.wordTrayDock.hidden = mode === 'baca' || mode === 'sambung';
  els.wordTiles.hidden = mode === 'sambung';
  if (mode === 'sambung' || mode === 'baca') {
    els.wordTiles.replaceChildren();
  }
  els.btnGameLevelToggle.hidden = mode === 'baca';
  if (els.gameGuideBanner) {
    els.gameGuideBanner.textContent = GUIDE_BANNER_BY_MODE[mode] || GUIDE_BANNER_BY_MODE.ayat;
  }
}

async function openPageGame(
  pageNumber,
  { pushHistory = true, resumeVerseKey = null, surahId = null } = {}
) {
  stopVerseAudio();
  try {
    const parsedSurahId = Number(surahId);
    const normalizedSurahId =
      Number.isInteger(parsedSurahId) && parsedSurahId >= 1 && parsedSurahId <= 114
        ? parsedSurahId
        : null;
    state.activeSurahId = normalizedSurahId;
    state.activePage = pageNumber;
    const querySuffix = normalizedSurahId ? `?surahId=${normalizedSurahId}` : '';
    const pageData = await api(`/api/pages/${pageNumber}${querySuffix}`);
    state.activeJuz = pageData.juz_number || state.activeJuz;
    state.nextPage = pageData.next_page;
    state.prevPage = pageData.prev_page;

    els.btnPrevPage.disabled = !pageData.prev_page;
    els.btnPrevPage.textContent = pageData.prev_page
      ? `‹ Hal ${pageData.prev_page}`
      : normalizedSurahId
        ? '‹ Awal Surat'
        : '‹ Awal';
    els.btnNextPage.disabled = !pageData.next_page;
    els.btnNextPage.textContent = pageData.next_page
      ? `Lanjut ${pageData.next_page} →`
      : normalizedSurahId
        ? 'Akhir Surat'
        : 'Selesai';

    // Record bookmark silently
    api('/api/activity/bookmark', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        profileId: state.activeProfileId,
        pageNumber,
        mode: state.mode,
        markRead: false,
      }),
    }).catch(() => {});

    const surahName = pageData.primary_surah?.name_simple || `Halaman ${pageNumber}`;
    const pojokInfo = pageData.pojok_number
      ? `Juz ${pageData.juz_number} Pojok ${pageData.pojok_number}/${pageData.pojok_total || 20}`
      : `Juz ${pageData.juz_number || 1}`;
    const partInfo =
      normalizedSurahId && pageData.surah_parts_total > 1
        ? ` · Bag ${pageData.surah_part}/${pageData.surah_parts_total}`
        : '';
    els.gameSurahTitle.textContent = `${surahName} · ${pojokInfo} (Hal ${pageNumber}${partInfo})`;
    els.gameSurahArabic.textContent = pageData.primary_surah?.name_arabic || '';
    els.btnGameLevelToggle.textContent =
      state.level === 2 ? '🦁 Hebat' : '🐣 Mudah';

    const onComplete = async ({ stars, mistakes, hintsUsed }) => {
      const saved = await api('/api/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profileId: state.activeProfileId,
          mode: state.mode,
          level: state.level,
          pageNumber,
          stars,
          mistakes,
          hintsUsed,
        }),
      });

      await loadProfiles();
      const activeProfile = getActiveProfile();
      els.winStars.textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
      els.winSummary.textContent = `Halaman ${pageNumber} selesai (${mistakes} salah, ${hintsUsed} bantuan). Total bintangmu: ${saved.total_stars} ⭐`;

      // Show mini appreciation certificate
      els.winCertificate.hidden = false;
      els.winCertificate.replaceChildren();
      const certTitle = document.createElement('strong');
      certTitle.textContent = `🏆 Sertifikat Apresiasi · ${activeProfile.name}`;
      const certBody = document.createElement('span');
      certBody.textContent = `Telah menuntaskan ${surahName} (${pojokInfo}, Hal ${pageNumber}) pada ${MODE_LABELS[state.mode] || 'Latihan'}!`;
      els.winCertificate.appendChild(certTitle);
      els.winCertificate.appendChild(certBody);

      if (saved.newly_unlocked_cards?.length) {
        els.winUnlockedCards.hidden = false;
        els.winUnlockedCards.textContent = `🎁 Kartu Hadiah Baru Terbuka: ${saved.newly_unlocked_cards
          .map((c) => `${c.icon} ${c.title}`)
          .join(', ')}`;
      } else {
        els.winUnlockedCards.hidden = true;
      }

      els.btnWinNext.hidden = !state.nextPage;
      els.winDialog.showModal();
      launchConfetti(els.winDialog);
    };

    setActiveBoard(state.mode);

    if (state.mode === 'ayat') {
      startAyatGame({
        pageData,
        level: state.level,
        boardEl: els.mushafBoard,
        trayEl: els.wordTiles,
        promptEl: els.trayPrompt,
        progressTextEl: els.gameProgressText,
        progressFillEl: els.gameProgressFill,
        hintBtnEl: els.btnHint,
        hintBadgeEl: els.hintBadge,
        murottalBtnEl: els.btnPlayAudio,
        onComplete,
      });
    } else if (state.mode === 'arti') {
      startArtiGame({
        pageData,
        level: state.level,
        boardEl: els.artiBoard,
        trayEl: els.wordTiles,
        promptEl: els.trayPrompt,
        progressTextEl: els.gameProgressText,
        progressFillEl: els.gameProgressFill,
        hintBtnEl: els.btnHint,
        hintBadgeEl: els.hintBadge,
        murottalBtnEl: els.btnPlayAudio,
        onComplete,
      });
    } else if (state.mode === 'sambung') {
      els.trayPrompt.textContent = 'Butuh bantuan? Hapus 2 opsi yang salah';
      startSambungGame({
        pageData,
        level: state.level,
        boardEl: els.sambungBoard,
        progressTextEl: els.gameProgressText,
        progressFillEl: els.gameProgressFill,
        hintBtnEl: els.btnHint,
        hintBadgeEl: els.hintBadge,
        murottalBtnEl: els.btnPlayAudio,
        onComplete,
      });
    } else {
      renderBacaMushaf({
        pageData,
        profileId: state.activeProfileId,
        initialResumeVerseKey: resumeVerseKey,
        boardEl: els.bacaBoard,
        progressTextEl: els.gameProgressText,
        progressFillEl: els.gameProgressFill,
        murottalBtnEl: els.btnPlayAudio,
        onNavigatePage: (targetPage) =>
          openPageGame(targetPage, { surahId: state.activeSurahId }),
        onAudioBookmarkSaved: syncResumeAudioUI,
        onMarkRead: async () => {
          await api('/api/activity/bookmark', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              profileId: state.activeProfileId,
              pageNumber,
              mode: 'baca',
              markRead: true,
            }),
          });
          await loadProfiles();
          showToast(`Halaman ${pageNumber} ditandai selesai dibaca!`);
        },
        onTestMemory: () => {
          state.mode = 'ayat';
          for (const c of els.modeCards) c.classList.toggle('active', c.dataset.mode === 'ayat');
          openPageGame(pageNumber, { surahId: state.activeSurahId });
        },
      });
    }

    const hashRoute = normalizedSurahId
      ? `#surah/${normalizedSurahId}/${state.mode}/${state.level}/${pageNumber}`
      : `#game/${state.mode}/${state.level}/${pageNumber}`;
    updateUrlHash(hashRoute, { push: pushHistory });
    showView('game', { stopAudio: false });
  } catch (err) {
    showToast(err.message || 'Gagal memuat halaman');
  }
}

function renderProfilesDialog() {
  els.profilesList.replaceChildren();
  for (const p of state.profiles) {
    const row = document.createElement('div');
    row.className = `profile-row${p.id === state.activeProfileId ? ' active' : ''}`;

    const selectBtn = document.createElement('button');
    selectBtn.type = 'button';
    selectBtn.className = 'profile-select-btn';

    const avatar = document.createElement('span');
    avatar.className = 'avatar-badge';
    avatar.textContent = p.avatar;

    const info = document.createElement('div');
    const name = document.createElement('strong');
    const genderBadge = p.gender === 'perempuan' ? '👧' : '👦';
    name.textContent = `${p.name} ${genderBadge}`;
    const stats = document.createElement('span');
    stats.textContent = `⭐ ${p.total_stars || 0} · 🔥 ${p.streak_days || 0} hari · ${p.completed_levels || 0} halaman`;
    info.appendChild(name);
    info.appendChild(stats);

    selectBtn.appendChild(avatar);
    selectBtn.appendChild(info);
    selectBtn.addEventListener('click', async () => {
      state.activeProfileId = p.id;
      syncHeaderUI();
      await loadGiftCount();
      await loadJuzGrid();
      els.profileDialog.close();
      if (!els.viewPages.hidden) await openJuzPages(state.activeJuz);
    });

    row.appendChild(selectBtn);

    if (state.profiles.length > 1) {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'profile-del-btn';
      delBtn.textContent = 'Hapus';
      delBtn.addEventListener('click', async () => {
        await api(`/api/profiles/${p.id}`, { method: 'DELETE' });
        await loadProfiles();
        renderProfilesDialog();
        await loadJuzGrid();
      });
      row.appendChild(delBtn);
    }

    els.profilesList.appendChild(row);
  }

  // Render Gender Voice, Mushaf Paper Themes & Special Unlockable Avatars for active profile
  const activeProfile = getActiveProfile();
  const stars = activeProfile.total_stars || 0;

  renderVoiceGenderButtons(els.genderPickerActive, () => renderProfilesDialog());

  els.themePicker.replaceChildren();
  for (const t of MUSHAF_THEMES) {
    const unlocked = stars >= t.minStars;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `theme-chip${(activeProfile.mushaf_theme || 'classic') === t.id ? ' active' : ''}`;
    btn.disabled = !unlocked;

    const swatch = document.createElement('span');
    swatch.className = 'theme-swatch';
    swatch.style.background = t.swatch;

    const label = document.createElement('span');
    label.textContent = unlocked ? t.label : `🔒 ${t.label} (${t.minStars}⭐)`;

    btn.appendChild(swatch);
    btn.appendChild(label);
    btn.addEventListener('click', async () => {
      await api(`/api/profiles/${activeProfile.id}/preferences`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mushafTheme: t.id }),
      });
      await loadProfiles();
      renderProfilesDialog();
      showToast(`Tema kertas "${t.label}" diterapkan!`);
    });
    els.themePicker.appendChild(btn);
  }

  els.specialAvatars.replaceChildren();
  for (const item of SPECIAL_AVATARS) {
    const unlocked = stars >= item.minStars;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `avatar-opt${activeProfile.avatar === item.avatar ? ' selected' : ''}`;
    btn.disabled = !unlocked;
    btn.textContent = unlocked ? item.avatar : '🔒';
    btn.title = unlocked ? `Pakai avatar ${item.avatar}` : `Terbuka di ${item.minStars} bintang`;
    btn.addEventListener('click', async () => {
      await api(`/api/profiles/${activeProfile.id}/preferences`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatar: item.avatar }),
      });
      await loadProfiles();
      renderProfilesDialog();
    });
    els.specialAvatars.appendChild(btn);
  }
}

async function openRewardsDialog() {
  const data = await api(`/api/rewards/${state.activeProfileId}`);
  els.rewardsGrid.replaceChildren();

  for (const card of data.cards || []) {
    const item = document.createElement('article');
    item.className = `reward-card${card.unlocked ? ' unlocked' : ''}`;

    const icon = document.createElement('div');
    icon.className = 'reward-icon';
    icon.textContent = card.unlocked ? card.icon : '🔒';

    const title = document.createElement('h3');
    title.textContent = card.title;

    const sub = document.createElement('p');
    sub.textContent = card.subtitle;

    item.appendChild(icon);
    item.appendChild(title);
    item.appendChild(sub);

    if (card.unlocked) {
      if (card.fact) {
        const fact = document.createElement('p');
        fact.className = 'reward-fact';
        fact.textContent = card.fact;
        item.appendChild(fact);
      }
      const wisdom = document.createElement('p');
      wisdom.className = 'reward-wisdom';
      wisdom.textContent = `“${card.wisdom}”`;
      item.appendChild(wisdom);
    }

    els.rewardsGrid.appendChild(item);
  }

  els.rewardsDialog.showModal();
}

let activeQariCategory = 'semua';

function renderVoiceGenderButtons(containerEl, onUpdated) {
  if (!containerEl) return;
  const activeProfile = getActiveProfile();
  const activeGender = activeProfile.gender === 'perempuan' ? 'perempuan' : 'laki';
  containerEl.replaceChildren();
  for (const g of [
    { id: 'laki', label: '👦 Laki-laki' },
    { id: 'perempuan', label: '👧 Perempuan' },
  ]) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `gender-opt${activeGender === g.id ? ' selected' : ''}`;
    btn.textContent = g.label;
    btn.addEventListener('click', async () => {
      await api(`/api/profiles/${activeProfile.id}/preferences`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gender: g.id }),
      });
      await loadProfiles();
      onUpdated?.();
      showToast(`Suara panduan disetel ke ${g.label}`);
    });
    containerEl.appendChild(btn);
  }
}

function renderQariDialog() {
  if (!els.qariList) return;
  const active = getSelectedQari();
  renderVoiceGenderButtons(els.qariVoiceGenderPicker, () => renderQariDialog());

  if (els.qariCatPills && els.qariCatPills.childElementCount === 0) {
    for (const cat of QARI_CATEGORIES) {
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = `qari-cat-pill${activeQariCategory === cat.id ? ' active' : ''}`;
      pill.dataset.cat = cat.id;
      pill.textContent = cat.label;
      pill.addEventListener('click', () => {
        activeQariCategory = cat.id;
        for (const p of els.qariCatPills.querySelectorAll('.qari-cat-pill')) {
          p.classList.toggle('active', p.dataset.cat === cat.id);
        }
        renderQariDialog();
      });
      els.qariCatPills.appendChild(pill);
    }
  }

  const query = (els.qariSearchInput?.value || '').trim().toLowerCase();
  const filtered = QARI_LIST.filter((q) => {
    const catOk = activeQariCategory === 'semua' || q.category === activeQariCategory;
    if (!catOk) return false;
    if (!query) return true;
    return (
      q.name.toLowerCase().includes(query) ||
      q.shortName.toLowerCase().includes(query) ||
      q.desc.toLowerCase().includes(query)
    );
  });

  els.qariList.replaceChildren();
  if (filtered.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'dialog-desc';
    empty.textContent = 'Qori tidak ditemukan. Coba kata kunci lain atau pilih "Semua".';
    els.qariList.appendChild(empty);
    return;
  }

  for (const q of filtered) {
    const isActive = q.id === active.id;
    const card = document.createElement('div');
    card.className = `qari-item${isActive ? ' active' : ''}`;

    const info = document.createElement('div');
    info.className = 'qari-info';
    const title = document.createElement('strong');
    title.textContent = q.name;
    const desc = document.createElement('span');
    desc.textContent = q.desc;
    info.appendChild(title);
    info.appendChild(desc);

    const actions = document.createElement('div');
    actions.className = 'qari-actions';

    const testBtn = document.createElement('button');
    testBtn.type = 'button';
    testBtn.className = 'btn-audio-play btn-qari-test';
    testBtn.textContent = '▶ Tes Suara';
    testBtn.dataset.playingLabel = '⏹ Stop';
    testBtn.addEventListener('click', () => {
      toggleVerseAudio(buildVerseAudioUrl(1, 1, q.id), testBtn, q.id);
    });

    const pickBtn = document.createElement('button');
    pickBtn.type = 'button';
    pickBtn.className = isActive ? 'btn-secondary-pill' : 'btn-primary-pill';
    pickBtn.textContent = isActive ? '✓ Sedang Dipakai' : 'Pilih Qori';
    pickBtn.addEventListener('click', () => {
      stopVerseAudio();
      const chosen = setSelectedQari(q.id);
      syncQariUI();
      els.qariDialog.close();
      showToast(`🎙️ Qori dipilih: ${chosen.name}`);
    });

    actions.appendChild(testBtn);
    actions.appendChild(pickBtn);

    card.appendChild(info);
    card.appendChild(actions);
    els.qariList.appendChild(card);
  }
}

els.qariSearchInput?.addEventListener('input', renderQariDialog);

function openQariDialog() {
  stopVerseAudio();
  if (els.qariSearchInput) els.qariSearchInput.value = '';
  renderQariDialog();
  els.qariDialog.showModal();
}

// Sinkronkan tampilan tombol PLAY & STOP di layar belajar
onPlaybackStateChange((playing) => {
  if (els.btnStopAudio) {
    els.btnStopAudio.disabled = !playing;
    els.btnStopAudio.classList.toggle('is-playing', playing);
  }
  if (els.btnPlayAudio) {
    els.btnPlayAudio.classList.toggle('playing', playing);
    els.btnPlayAudio.textContent = playing ? '🔊 Sedang Putar' : '▶ Putar';
  }
});

// Event Listeners
for (const card of els.modeCards) {
  card.addEventListener('click', async () => {
    playSfx('hint');
    const nextMode = card.dataset.mode;
    state.mode = MODE_LABELS[nextMode] ? nextMode : 'ayat';
    for (const c of els.modeCards) c.classList.toggle('active', c === card);
    await loadJuzGrid();
    showToast(`Mode ${MODE_LABELS[state.mode]} dipilih! Pilih Al-Fatihah atau Juz 30 di bawah 👇`);
    els.juzSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

for (const btn of els.levelBtns) {
  btn.addEventListener('click', async () => {
    state.level = Number(btn.dataset.level) === 2 ? 2 : 1;
    for (const b of els.levelBtns) b.classList.toggle('active', b === btn);
    await loadJuzGrid();
  });
}

els.tabJuz.addEventListener('click', () => {
  state.catalogTab = 'juz';
  els.tabJuz.classList.add('active');
  els.tabJuz.setAttribute('aria-selected', 'true');
  els.tabSurah.classList.remove('active');
  els.tabSurah.setAttribute('aria-selected', 'false');
  els.juzTabPanel.hidden = false;
  els.surahTabPanel.hidden = true;
});

els.tabSurah.addEventListener('click', async () => {
  state.catalogTab = 'surah';
  els.tabSurah.classList.add('active');
  els.tabSurah.setAttribute('aria-selected', 'true');
  els.tabJuz.classList.remove('active');
  els.tabJuz.setAttribute('aria-selected', 'false');
  els.juzTabPanel.hidden = true;
  els.surahTabPanel.hidden = false;
  await loadSurahs();
});

els.surahSearchInput.addEventListener('input', (e) => {
  renderSurahGrid(e.target.value);
});

els.btnResumeLast.addEventListener('click', () => {
  stopVerseAudio();
  const profile = getActiveProfile();
  const mode = MODE_LABELS[profile.last_mode] ? profile.last_mode : 'ayat';
  state.mode = mode;
  for (const c of els.modeCards) c.classList.toggle('active', c.dataset.mode === mode);
  openPageGame(profile.last_page || 1);
});

els.btnResumeAudio?.addEventListener('click', () => {
  unlockAudioSession();
  const saved = getLastPlayedAudio(state.activeProfileId);
  if (!saved || !saved.pageNumber) return;
  state.mode = 'baca';
  syncModeAndLevelUI();
  openPageGame(saved.pageNumber, {
    resumeVerseKey: saved.verseKey,
    surahId: saved.surahId || null,
  });
});

els.btnJumpJuz30Hero?.addEventListener('click', () => openJuzPages(30));
els.btnJumpFatihah?.addEventListener('click', () => openPageGame(1, { surahId: 1 }));
els.btnJumpJuz30.addEventListener('click', () => openJuzPages(30));
els.tabJuzSurahs?.addEventListener('click', () => {
  state.juzSubTab = 'surah';
  renderJuzSubView();
});
els.tabJuzPojok?.addEventListener('click', () => {
  state.juzSubTab = 'pojok';
  renderJuzSubView();
});
els.btnQariHome?.addEventListener('click', openQariDialog);
els.btnQariPicker?.addEventListener('click', openQariDialog);
els.btnStopAudio?.addEventListener('click', () => stopVerseAudio());
els.qariDialog?.addEventListener('close', () => stopVerseAudio());

els.brandLockup?.addEventListener('click', (e) => {
  e.preventDefault();
  stopVerseAudio();
  showView('home', { pushHistory: true });
});

els.btnBackJuz.addEventListener('click', async () => {
  stopVerseAudio();
  showView('home', { pushHistory: true });
  await loadProfiles();
  await loadJuzGrid();
});

els.btnBackPages.addEventListener('click', () => {
  stopVerseAudio();
  openJuzPages(state.activeJuz);
});

els.btnPrevPage.addEventListener('click', () => {
  stopVerseAudio();
  if (state.prevPage) openPageGame(state.prevPage, { surahId: state.activeSurahId });
});

els.btnNextPage.addEventListener('click', () => {
  stopVerseAudio();
  if (state.nextPage) openPageGame(state.nextPage, { surahId: state.activeSurahId });
});

els.soundBtn.addEventListener('click', () => {
  const next = !isSoundEnabled();
  setSoundEnabled(next);
  els.soundBtn.setAttribute('aria-pressed', String(next));
  els.soundIcon.textContent = next ? '🔊' : '🔇';
});

els.btnProfilePill.addEventListener('click', () => {
  renderProfilesDialog();
  els.profileDialog.showModal();
});

let selectedAvatar = '🌙';
for (const opt of els.avatarOpts) {
  opt.addEventListener('click', () => {
    selectedAvatar = opt.dataset.avatar || '🌙';
    for (const o of els.avatarOpts) o.classList.toggle('selected', o === opt);
  });
}

let selectedGender = 'laki';
for (const opt of els.newGenderOpts) {
  opt.addEventListener('click', () => {
    selectedGender = opt.dataset.gender === 'perempuan' ? 'perempuan' : 'laki';
    for (const o of els.newGenderOpts) o.classList.toggle('selected', o === opt);
  });
}

els.createProfileForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = els.newProfileName.value.trim();
  if (!name) return;
  const submitBtn = els.createProfileForm.querySelector('button[type="submit"]');
  if (submitBtn) submitBtn.disabled = true;
  try {
    const created = await api('/api/profiles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, avatar: selectedAvatar, gender: selectedGender }),
    });
    els.newProfileName.value = '';
    state.activeProfileId = created.profile.id;
    await loadProfiles();
    renderProfilesDialog();
    await loadJuzGrid();
  } catch (err) {
    showToast(err.message || 'Gagal membuat profil');
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
});

els.btnRewards.addEventListener('click', openRewardsDialog);

const openSupportModal = () => els.supportDialog.showModal();
els.btnSupport.addEventListener('click', openSupportModal);
els.btnOpenSupportCard.addEventListener('click', openSupportModal);

els.btnShareApp?.addEventListener('click', async () => {
  const shareData = {
    title: 'Mushaf Cerdas · 30 Juz',
    text: "Yuk belajar membaca, sambung ayat, dan menghafal Al-Qur'an 30 Juz dengan cara menyenangkan untuk anak & keluarga!",
    url: 'https://play.google.com/store/apps/details?id=com.developercerdas.mushafcerdas',
  };
  if (navigator.share) {
    try {
      await navigator.share(shareData);
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(`${shareData.text} ${shareData.url}`);
    showToast('Tautan aplikasi disalin! Silakan bagikan ke keluarga atau grup TPQ.');
  } catch {
    showToast('Bagikan Mushaf Cerdas dari Play Store: com.developercerdas.mushafcerdas');
  }
});

els.btnGameLevelToggle.addEventListener('click', async () => {
  state.level = state.level === 1 ? 2 : 1;
  for (const b of els.levelBtns) b.classList.toggle('active', Number(b.dataset.level) === state.level);
  if (state.activePage) {
    await openPageGame(state.activePage, { surahId: state.activeSurahId });
  }
});

els.btnWinNext.addEventListener('click', () => {
  stopVerseAudio();
  els.winDialog.close();
  if (state.nextPage) openPageGame(state.nextPage, { surahId: state.activeSurahId });
});

els.btnWinReplay.addEventListener('click', () => {
  stopVerseAudio();
  els.winDialog.close();
  if (state.activePage) openPageGame(state.activePage, { surahId: state.activeSurahId });
});

els.btnWinList.addEventListener('click', () => {
  stopVerseAudio();
  els.winDialog.close();
  openJuzPages(state.activeJuz);
});

async function restoreFromHash({ pushHistory = false } = {}) {
  stopVerseAudio();
  const raw = window.location.hash.replace(/^#/, '');
  const parts = raw.split('/').filter(Boolean);

  if (parts[0] === 'surah' && parts.length >= 5) {
    const surahId = Number(parts[1]);
    const mode = MODE_LABELS[parts[2]] ? parts[2] : 'ayat';
    const level = Number(parts[3]) === 2 ? 2 : 1;
    const page = Number(parts[4]);
    if (
      Number.isInteger(surahId) &&
      surahId >= 1 &&
      surahId <= 114 &&
      Number.isInteger(page) &&
      page >= 1 &&
      page <= 604
    ) {
      state.mode = mode;
      state.level = level;
      syncModeAndLevelUI();
      await openPageGame(page, { pushHistory, surahId });
      return true;
    }
  }

  if (parts[0] === 'game' && parts.length >= 4) {
    const mode = MODE_LABELS[parts[1]] ? parts[1] : 'ayat';
    const level = Number(parts[2]) === 2 ? 2 : 1;
    const page = Number(parts[3]);
    if (Number.isInteger(page) && page >= 1 && page <= 604) {
      state.mode = mode;
      state.level = level;
      syncModeAndLevelUI();
      await openPageGame(page, { pushHistory });
      return true;
    }
  }

  if (parts[0] === 'juz' && parts.length >= 2) {
    const juz = Number(parts[1]);
    const mode = MODE_LABELS[parts[2]] ? parts[2] : state.mode;
    const level = Number(parts[3]) === 2 ? 2 : 1;
    if (Number.isInteger(juz) && juz >= 1 && juz <= 30) {
      state.mode = mode;
      state.level = level;
      syncModeAndLevelUI();
      await openJuzPages(juz, { pushHistory });
      return true;
    }
  }

  return false;
}

const syncFromHashNavigation = () => {
  stopVerseAudio();
  restoreFromHash({ pushHistory: false }).then((handled) => {
    if (!handled) {
      showView('home');
      loadJuzGrid();
    }
  });
};

window.addEventListener('hashchange', syncFromHashNavigation);
window.addEventListener('popstate', syncFromHashNavigation);
window.addEventListener('pagehide', () => stopVerseAudio());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopVerseAudio();
});

// Hook global untuk Android / WebView tombol kembali fisik
window.__mushafStopAudio = () => stopVerseAudio();
window.handleNativeBackPress = () => {
  stopVerseAudio();
  const openDialogs = [
    els.qariDialog,
    els.profileDialog,
    els.rewardsDialog,
    els.supportDialog,
    els.winDialog,
  ];
  for (const d of openDialogs) {
    if (d && d.open) {
      d.close();
      return 'handled';
    }
  }
  if (els.viewGame && !els.viewGame.hidden) {
    openJuzPages(state.activeJuz || 30, { pushHistory: false });
    return 'handled';
  }
  if (els.viewPages && !els.viewPages.hidden) {
    showView('home', { pushHistory: false });
    return 'handled';
  }
  return 'exit';
};

// Unlock mobile/WebView audio on first user interaction
document.addEventListener('pointerdown', unlockAudioSession, { once: true });

// Boot
async function init() {
  await loadProfiles();
  await loadJuzGrid();
  await restoreFromHash();
}

init().catch((err) => {
  console.error(err);
});
