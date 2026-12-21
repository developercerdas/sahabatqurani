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
  onPlaylistStateChange,
  onAudioPlaybackNotice,
  getLastPlayedAudio,
  togglePlaylistPlayPause,
  prevPlaylistVerse,
  nextPlaylistVerse,
  cyclePlaylistRepeatMode,
  cycleAudioPlaybackRate,
  getSurahAudioCacheStatus,
  getAudioCacheSummary,
  syncAudioCacheFromStorage,
  downloadSurahAudio,
  deleteSurahAudio,
  clearAllAudioCache,
} from './audio.js';
import { launchConfetti } from './celebration.js';
import { startAyatGame } from './game-ayat.js';
import { startArtiGame } from './game-arti.js';
import { startSambungGame } from './game-sambung.js';
import { renderBacaMushaf } from './mode-baca.js';
import { startMurojaahQuiz } from './game-murojaah.js';
import {
  loadMurojaahStore,
  toggleSurahMemorized,
  togglePageMemorized,
  markSurahsMemorizedBulk,
  setMurojaahDailyTarget,
  recordMurojaahResult,
  getMurojaahSummary,
  getComputedItemStatus,
  formatDaysUntilReview,
} from './murojaah-store.js';

const BG_SCENES = [
  { id: 'default', icon: '🌾', label: 'Klasik Polos', desc: 'Latar krem lembut standar mushaf', previewImg: '', swatch: '#F5F2EA' },
  { id: 'sungai', icon: '🏞️', label: 'Sungai Jernih', desc: 'Aliran sungai, perahu kecil & pepohonan hijau', previewImg: 'assets/bg-sungai.svg', swatch: '#8BD3FF' },
  { id: 'gunung', icon: '⛰️', label: 'Gunung Hijau', desc: 'Pegunungan sejuk, awan cerah & pohon pinus', previewImg: 'assets/bg-gunung.svg', swatch: '#76C7FF' },
  { id: 'pantai', icon: '🏖️', label: 'Pantai Ceria', desc: 'Ombak biru tenang, pasir hangat & kelapa', previewImg: 'assets/bg-pantai.svg', swatch: '#68C8FF' },
  { id: 'taman', icon: '🌷', label: 'Taman Bunga', desc: 'Padang rumput hijau & bunga warna-warni', previewImg: 'assets/bg-taman.svg', swatch: '#9BE2FF' },
  { id: 'malam', icon: '🌙', label: 'Malam Berbintang', desc: 'Langit malam tenang dengan bulan sabit', previewImg: 'assets/bg-malam.svg', swatch: '#173866' },
  { id: 'astronot', icon: '🧑‍🚀', label: 'Astronot & Angkasa', desc: 'Astronot lucu, planet cincin & roket luar angkasa', previewImg: 'assets/bg-astronot.svg', swatch: '#142959' },
];
const BG_STORAGE_KEY = 'mushaf_cerdas_bg_scene_v1';

const MUSHAF_THEMES = [
  { id: 'classic', label: 'Krem Klasik', swatch: '#FCF9F0', minStars: 0 },
  { id: 'mint', label: 'Mint Sejuk', swatch: '#E7F9EF', minStars: 3 },
  { id: 'sky', label: 'Langit Cerah', swatch: '#E8F3FE', minStars: 6 },
  { id: 'blossom', label: 'Pastel Bunga', swatch: '#FDECF2', minStars: 12 },
];

const SPECIAL_AVATARS = [
  { avatar: '🌙', minStars: 0 },
  { avatar: '🧑‍🚀', minStars: 0 },
  { avatar: '🚀', minStars: 0 },
  { avatar: '⭐', minStars: 0 },
  { avatar: '🕌', minStars: 0 },
  { avatar: '🦁', minStars: 0 },
  { avatar: '🐼', minStars: 0 },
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
  murojaah: "Muroja'ah Acak",
};

const GUIDE_BANNER_BY_MODE = {
  ayat: '🧩 Susun kata Arab berurutan: tiap benar dapat poin, benar berturut-turut dapat bonus kelipatan hingga 5× + bonus streak!',
  sambung: '🚂 Baca atau dengarkan ayat di atas, lalu seret atau ketuk lanjutannya!',
  arti: '💡 Seret potongan arti ke kotak ayat (atau ketuk berurutan)!',
  baca: '🎧 Tekan ▶ Putar Berurutan untuk mendengar murottal, atau ketuk nomor ayat!',
  murojaah: "🔄 Uji hafalan acak gaya tasmi' — baca atau dengarkan ayat lalu pilih lanjutannya!",
};

const state = {
  profiles: [],
  surahs: [],
  activeProfileId: Number(localStorage.getItem('mushaf_cerdas_profile_id')) || 1,
  mode: 'ayat', // 'ayat' | 'sambung' | 'arti' | 'baca' | 'murojaah'
  level: 1, // 1 | 2
  catalogTab: 'juz', // 'juz' | 'surah' | 'murojaah'
  activeJuz: 30,
  activePage: null,
  activeSurahId: null,
  juzSubTab: 'surah', // 'surah' | 'pojok'
  juzPagesData: null,
  prevPage: null,
  nextPage: null,
  murojaahChallenge: 'text_audio',
  murojaahCount: 5,
  murojaahFilter: 'memorized',
  murojaahTrackerJuz: 30,
  activeBlindMode: 0,
  lastMurojaahQuizCfg: null,
};

const NAV_STATE_KEY = 'mushaf_cerdas_last_nav_v1';

const els = {
  activeAvatar: document.getElementById('active-avatar'),
  activeName: document.getElementById('active-name'),
  totalStars: document.getElementById('total-stars'),
  totalPoints: document.getElementById('total-points'),
  heroPoints: document.getElementById('hero-points'),
  giftCount: document.getElementById('gift-count'),
  soundBtn: document.getElementById('btn-sound'),
  soundIcon: document.getElementById('sound-icon'),
  btnRotateScreen: document.getElementById('btn-rotate-screen'),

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
  btnBgHome: document.getElementById('btn-bg-home'),
  homeBgName: document.getElementById('home-bg-name'),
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
  tabMurojaah: document.getElementById('tab-murojaah'),
  murojaahDueBadge: document.getElementById('murojaah-due-badge'),
  juzTabPanel: document.getElementById('juz-tab-panel'),
  surahTabPanel: document.getElementById('surah-tab-panel'),
  murojaahTabPanel: document.getElementById('murojaah-tab-panel'),
  mStatMemorized: document.getElementById('m-stat-memorized'),
  mStatDue: document.getElementById('m-stat-due'),
  mStatToday: document.getElementById('m-stat-today'),
  mDailyTargetSelect: document.getElementById('m-daily-target-select'),
  btnMurojaahNextDue: document.getElementById('btn-murojaah-next-due'),
  mQuizScope: document.getElementById('m-quiz-scope'),
  mQuizPojokRange: document.getElementById('m-quiz-pojok-range'),
  mChallengeModeGroup: document.getElementById('m-challenge-mode-group'),
  mQuestionCountGroup: document.getElementById('m-question-count-group'),
  btnStartMurojaahQuiz: document.getElementById('btn-start-murojaah-quiz'),
  btnMarkJuz30Hafal: document.getElementById('btn-mark-juz30-hafal'),
  mTrackerFilterGroup: document.getElementById('m-tracker-filter-group'),
  mTrackerJuzSelect: document.getElementById('m-tracker-juz-select'),
  mTrackerSearch: document.getElementById('m-tracker-search'),
  murojaahSurahList: document.getElementById('murojaah-surah-list'),
  surahSearchInput: document.getElementById('surah-search-input'),
  juzGrid: document.getElementById('juz-grid'),
  surahGrid: document.getElementById('surah-grid'),
  btnJumpJuz30: document.getElementById('btn-jump-juz30'),

  btnBackJuz: document.getElementById('btn-back-juz'),
  btnPagesHome: document.getElementById('btn-pages-home'),
  pagesViewTitle: document.getElementById('pages-view-title'),
  pagesViewSub: document.getElementById('pages-view-sub'),
  tabJuzSurahs: document.getElementById('tab-juz-surahs'),
  tabJuzPojok: document.getElementById('tab-juz-pojok'),
  pagesHelper: document.getElementById('pages-helper'),
  pagesGrid: document.getElementById('pages-grid'),

  btnBackPages: document.getElementById('btn-back-pages'),
  btnGameHome: document.getElementById('btn-game-home'),
  btnPrevPage: document.getElementById('btn-prev-page'),
  btnNextPage: document.getElementById('btn-next-page'),
  gameSurahTitle: document.getElementById('game-surah-title'),
  gameSurahArabic: document.getElementById('game-surah-arabic'),
  gameProgressText: document.getElementById('game-progress-text'),
  gameScoreChip: document.getElementById('game-score-chip'),
  gameProgressFill: document.getElementById('game-progress-fill'),
  trayScorePop: document.getElementById('tray-score-pop'),
  mushafBoard: document.getElementById('mushaf-board'),
  artiBoard: document.getElementById('arti-board'),
  sambungBoard: document.getElementById('sambung-board'),
  bacaBoard: document.getElementById('baca-board'),
  murojaahBoard: document.getElementById('murojaah-board'),
  wordTrayDock: document.getElementById('word-tray-dock'),
  trayPrompt: document.getElementById('tray-prompt'),
  wordTiles: document.getElementById('word-tiles'),
  btnHint: document.getElementById('btn-hint'),
  hintBadge: document.getElementById('hint-badge'),
  btnPlayAudio: document.getElementById('btn-play-page-audio'),
  btnStopAudio: document.getElementById('btn-stop-page-audio'),
  btnQariPicker: document.getElementById('btn-qari-picker'),
  btnBgPicker: document.getElementById('btn-bg-picker'),
  activeQariShort: document.getElementById('active-qari-short'),
  gameGuideBanner: document.getElementById('game-guide-banner'),
  btnGameLevelToggle: document.getElementById('btn-game-level-toggle'),

  profileDialog: document.getElementById('profile-dialog'),
  btnProfilePill: document.getElementById('btn-profile-pill'),
  profilesList: document.getElementById('profiles-list'),
  genderPickerActive: document.getElementById('gender-picker-active'),
  themePicker: document.getElementById('theme-picker'),
  bgScenePicker: document.getElementById('bg-scene-picker'),
  bgDialog: document.getElementById('bg-dialog'),
  bgDialogGrid: document.getElementById('bg-dialog-grid'),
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
  btnWinHome: document.getElementById('btn-win-home'),

  btnSupport: document.getElementById('btn-support'),
  btnOpenSupportCard: document.getElementById('btn-open-support-card'),
  supportDialog: document.getElementById('support-dialog'),
  btnShareApp: document.getElementById('btn-share-app'),

  qariDialog: document.getElementById('qari-dialog'),
  tabQariList: document.getElementById('tab-qari-list'),
  tabQariOffline: document.getElementById('tab-qari-offline'),
  qariListPanel: document.getElementById('qari-list-panel'),
  qariOfflinePanel: document.getElementById('qari-offline-panel'),
  qariList: document.getElementById('qari-list'),
  qariSearchInput: document.getElementById('qari-search-input'),
  qariCatPills: document.getElementById('qari-cat-pills'),
  qariVoiceGenderPicker: document.getElementById('qari-voice-gender-picker'),

  offlineActiveQariLabel: document.getElementById('offline-active-qari-label'),
  offlineAudioStats: document.getElementById('offline-audio-stats'),
  btnDownloadJuz30: document.getElementById('btn-download-juz30'),
  btnClearAudioCache: document.getElementById('btn-clear-audio-cache'),
  offlineDownloadProgress: document.getElementById('offline-download-progress'),
  offlineDlLabel: document.getElementById('offline-dl-label'),
  offlineDlFill: document.getElementById('offline-dl-fill'),
  btnCancelAudioDownload: document.getElementById('btn-cancel-audio-download'),
  offlineSurahSearch: document.getElementById('offline-surah-search'),
  offlineSurahList: document.getElementById('offline-surah-list'),

  murottalPlayerBar: document.getElementById('murottal-player-bar'),
  mpTrackTitle: document.getElementById('mp-track-title'),
  mpTrackSub: document.getElementById('mp-track-sub'),
  mpTrackCount: document.getElementById('mp-track-count'),
  mpPrev: document.getElementById('mp-prev'),
  mpPlayPause: document.getElementById('mp-play-pause'),
  mpNext: document.getElementById('mp-next'),
  mpStop: document.getElementById('mp-stop'),
  mpRepeat: document.getElementById('mp-repeat'),
  mpSpeed: document.getElementById('mp-speed'),
  mpDownload: document.getElementById('mp-download'),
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

function getSavedNavState() {
  try {
    const raw = localStorage.getItem(NAV_STATE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function persistNavState(overrideHash = null) {
  try {
    const payload = {
      hash: overrideHash || window.location.hash || `#home/${state.catalogTab || 'juz'}`,
      mode: state.mode,
      level: state.level,
      catalogTab: state.catalogTab,
      juzSubTab: state.juzSubTab,
      murojaahFilter: state.murojaahFilter,
      murojaahTrackerJuz: state.murojaahTrackerJuz,
      murojaahChallenge: state.murojaahChallenge,
      murojaahCount: state.murojaahCount,
      murojaahScope: els.mQuizScope?.value || 'juz:30',
      murojaahPojokRange: els.mQuizPojokRange?.value || 'all',
      updatedAt: Date.now(),
    };
    localStorage.setItem(NAV_STATE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

function closeTopOpenDialog() {
  const openDialogs = [...document.querySelectorAll('dialog[open]')];
  if (openDialogs.length === 0) return false;
  stopVerseAudio();
  const topDialog = openDialogs[openDialogs.length - 1];
  topDialog.close();
  return true;
}

function openModalSafe(dialogEl) {
  if (!dialogEl) return;
  if (!dialogEl.open) {
    if (!window.Capacitor?.isNativePlatform?.()) {
      try {
        window.history.pushState(
          { ...(window.history.state || {}), __modalId: dialogEl.id },
          '',
          window.location.href
        );
      } catch {
        // ignore history restrictions
      }
    }
    dialogEl.showModal();
  }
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
  persistNavState(target);
}

function showView(viewName, { pushHistory = false, stopAudio = true } = {}) {
  if (stopAudio) stopVerseAudio();
  els.viewHome.hidden = viewName !== 'home';
  els.viewPages.hidden = viewName !== 'pages';
  els.viewGame.hidden = viewName !== 'game';
  if (viewName === 'home') {
    updateUrlHash(`#home/${state.catalogTab || 'juz'}`, { push: pushHistory });
    syncResumeAudioUI();
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function goHome({ tab = null, pushHistory = true } = {}) {
  stopVerseAudio();
  closeTopOpenDialog();
  if (state.mode === 'murojaah') {
    state.mode = 'ayat';
    syncModeAndLevelUI();
  }
  const targetTab = tab || 'juz';
  showView('home', { pushHistory });
  switchHomeCatalogTab(targetTab, { pushHistory: false });
  loadProfiles().catch(() => {});
  loadJuzGrid().catch(() => {});
}

function getActiveProfile() {
  return (
    state.profiles.find((p) => p.id === state.activeProfileId) ||
    state.profiles[0] || {
      id: 1,
      name: 'Sahabat Qurani',
      avatar: '🌙',
      total_stars: 0,
      total_points: 0,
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
  const activeBgId = getActiveBgSceneId(profile);
  document.body.dataset.bgScene = activeBgId;
  if (els.homeBgName) {
    const activeScene = BG_SCENES.find((s) => s.id === activeBgId) || BG_SCENES[0];
    els.homeBgName.textContent = activeScene.label;
  }
  setVoiceGender(profile.gender || 'laki');
  els.activeAvatar.textContent = profile.avatar;
  els.activeName.textContent = profile.name;
  const stars = profile.total_stars || 0;
  els.totalStars.textContent = String(stars);
  const points = profile.total_points || 0;
  if (els.totalPoints) els.totalPoints.textContent = points.toLocaleString('id-ID');
  if (els.heroPoints) els.heroPoints.textContent = points.toLocaleString('id-ID');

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
  renderMurojaahDashboard();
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

function getActiveBgSceneId(profile = getActiveProfile()) {
  const fromProfile = profile?.bg_scene;
  if (fromProfile && BG_SCENES.some((s) => s.id === fromProfile)) return fromProfile;
  try {
    const cached = localStorage.getItem(BG_STORAGE_KEY);
    if (cached && BG_SCENES.some((s) => s.id === cached)) return cached;
  } catch {
    // ignore storage errors
  }
  return 'default';
}

async function applyBackgroundScene(sceneId) {
  const scene = BG_SCENES.find((s) => s.id === sceneId) || BG_SCENES[0];
  document.body.dataset.bgScene = scene.id;
  try {
    localStorage.setItem(BG_STORAGE_KEY, scene.id);
  } catch {
    // ignore storage errors
  }
  if (els.homeBgName) els.homeBgName.textContent = scene.label;

  const activeProfile = getActiveProfile();
  try {
    await api(`/api/profiles/${activeProfile.id}/preferences`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bgScene: scene.id }),
    });
    await loadProfiles();
  } catch {
    // keep visual background applied even offline
  }
  renderBgScenePickers();
  showToast(`${scene.icon} Tema "${scene.label}" diterapkan!`);
}

function renderBgScenePickers() {
  const currentBg = getActiveBgSceneId();

  if (els.bgScenePicker) {
    els.bgScenePicker.replaceChildren();
    for (const sc of BG_SCENES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `theme-chip${currentBg === sc.id ? ' active' : ''}`;
      btn.dataset.bgId = sc.id;

      const swatch = document.createElement('span');
      swatch.className = 'theme-swatch bg-mini-swatch';
      swatch.textContent = sc.icon;
      swatch.style.background = sc.previewImg
        ? `url('${sc.previewImg}') center / cover no-repeat`
        : sc.swatch;

      const label = document.createElement('span');
      label.textContent = sc.label;

      btn.appendChild(swatch);
      btn.appendChild(label);
      btn.addEventListener('click', () => applyBackgroundScene(sc.id));
      els.bgScenePicker.appendChild(btn);
    }
  }

  if (els.bgDialogGrid) {
    els.bgDialogGrid.replaceChildren();
    for (const sc of BG_SCENES) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `bg-scene-card${currentBg === sc.id ? ' active' : ''}`;
      card.dataset.bgId = sc.id;

      const preview = document.createElement('div');
      preview.className = 'bg-scene-preview';
      preview.style.background = sc.previewImg
        ? `url('${sc.previewImg}') center bottom / cover no-repeat`
        : sc.swatch;

      const badge = document.createElement('span');
      badge.className = 'bg-scene-badge';
      badge.textContent = sc.icon;
      preview.appendChild(badge);

      const meta = document.createElement('div');
      meta.className = 'bg-scene-meta';
      const title = document.createElement('strong');
      title.textContent = currentBg === sc.id ? `✓ ${sc.label}` : sc.label;
      const desc = document.createElement('span');
      desc.textContent = sc.desc;
      meta.appendChild(title);
      meta.appendChild(desc);

      card.appendChild(preview);
      card.appendChild(meta);
      card.addEventListener('click', async () => {
        await applyBackgroundScene(sc.id);
        if (els.bgDialog?.open) els.bgDialog.close();
      });
      els.bgDialogGrid.appendChild(card);
    }
  }
}

function openBgDialog() {
  renderBgScenePickers();
  openModalSafe(els.bgDialog);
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

    const audioStatus = getSurahAudioCacheStatus(s.id, s.verses_count);
    const playTag = document.createElement('span');
    playTag.className = 'mini-play-chip';
    playTag.textContent = audioStatus.isComplete ? '✅ Offline · ▶' : '▶ Main';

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

  updateUrlHash(
    `#juz/${juzNumber}/${state.mode}/${state.level}/${state.juzSubTab || 'surah'}`,
    { push: pushHistory }
  );
  showView('pages');
}

function setActiveBoard(mode) {
  els.viewGame.classList.toggle('mode-arti', mode === 'arti');
  els.mushafBoard.hidden = mode !== 'ayat';
  els.artiBoard.hidden = mode !== 'arti';
  els.sambungBoard.hidden = mode !== 'sambung';
  els.bacaBoard.hidden = mode !== 'baca';
  if (els.murojaahBoard) els.murojaahBoard.hidden = mode !== 'murojaah';

  els.wordTrayDock.hidden = mode === 'baca' || mode === 'sambung';
  els.wordTiles.hidden = mode === 'sambung' || mode === 'murojaah';
  if (mode === 'sambung' || mode === 'baca' || mode === 'murojaah') {
    els.wordTiles.replaceChildren();
  }
  els.btnGameLevelToggle.hidden = mode === 'baca' || mode === 'murojaah';
  if (els.gameScoreChip) {
    els.gameScoreChip.hidden = mode !== 'ayat';
    if (mode !== 'ayat') {
      els.gameScoreChip.textContent = '💎 0';
      els.gameScoreChip.classList.remove('score-chip-boost');
    }
  }
  if (els.trayScorePop) {
    els.trayScorePop.hidden = true;
  }
  if (els.gameGuideBanner) {
    els.gameGuideBanner.textContent = GUIDE_BANNER_BY_MODE[mode] || GUIDE_BANNER_BY_MODE.ayat;
  }
}

function initMurojaahScopeOptions() {
  if (els.mQuizScope && els.mQuizScope.dataset.ready !== '1') {
    for (let j = 1; j <= 29; j++) {
      const opt = document.createElement('option');
      opt.value = `juz:${j}`;
      opt.textContent = `Juz ${j}`;
      els.mQuizScope.appendChild(opt);
    }
    els.mQuizScope.dataset.ready = '1';
  }
  if (els.mTrackerJuzSelect && els.mTrackerJuzSelect.dataset.ready !== '1') {
    for (let j = 30; j >= 1; j--) {
      const opt = document.createElement('option');
      opt.value = String(j);
      opt.textContent = j === 30 ? '🌟 Juz 30' : `Juz ${j}`;
      els.mTrackerJuzSelect.appendChild(opt);
    }
    els.mTrackerJuzSelect.value = String(state.murojaahTrackerJuz || 30);
    els.mTrackerJuzSelect.dataset.ready = '1';
  }
}

async function populateQuizPojokOptions(scopeValue) {
  if (!els.mQuizPojokRange) return;
  if (scopeValue === 'hafalan') {
    els.mQuizPojokRange.disabled = true;
    return;
  }
  els.mQuizPojokRange.disabled = false;
  const juzNum = Number(String(scopeValue).replace('juz:', '')) || 30;
  try {
    const data = await api(`/api/juz/${juzNum}/pages?profileId=${state.activeProfileId}&mode=baca&level=1`);
    const pages = data.pages || [];
    const total = data.pojok_total || pages.length;
    const prev = els.mQuizPojokRange.value;
    els.mQuizPojokRange.replaceChildren();

    const addOpt = (val, label) => {
      const o = document.createElement('option');
      o.value = val;
      o.textContent = label;
      els.mQuizPojokRange.appendChild(o);
    };
    addOpt('all', `Semua Pojok (1–${total})`);
    if (total > 5) addOpt('1-5', 'Pojok 1 – 5');
    if (total > 10) addOpt('6-10', 'Pojok 6 – 10');
    if (total > 15) addOpt('11-15', 'Pojok 11 – 15');
    if (total > 15) addOpt(`16-${total}`, `Pojok 16 – ${total}`);

    for (const p of pages) {
      const pn = p.pojok_number || p.level_index;
      addOpt(`single:${pn}`, `📐 Khusus Pojok ${pn} (Hal ${p.page_number} · ${p.surah_names || ''})`);
    }
    if ([...els.mQuizPojokRange.options].some((o) => o.value === prev)) {
      els.mQuizPojokRange.value = prev;
    }
  } catch {
    // keep existing options on transient error
  }
}

function renderMurojaahDashboard() {
  if (!els.murojaahSurahList) return;
  initMurojaahScopeOptions();
  populateQuizPojokOptions(els.mQuizScope?.value || 'juz:30');
  const summary = getMurojaahSummary(state.activeProfileId, state.surahs);

  if (els.murojaahDueBadge) {
    els.murojaahDueBadge.hidden = summary.dueTotal === 0;
    els.murojaahDueBadge.textContent = String(summary.dueTotal);
  }
  if (els.mStatMemorized) {
    const totalMem = summary.memorizedCount + (summary.memorizedPagesCount || 0);
    els.mStatMemorized.textContent =
      summary.memorizedPagesCount > 0
        ? `${summary.memorizedCount} Surat · ${summary.memorizedPagesCount} Pojok`
        : `${totalMem} Surat`;
  }
  if (els.mStatDue) {
    els.mStatDue.textContent =
      summary.dueTotal > 0 ? `${summary.dueTotal} Perlu Ulang` : 'Semua Aman ✓';
  }
  if (els.mStatToday) {
    els.mStatToday.textContent = `${summary.todayCount}/${summary.targetDaily}`;
  }
  if (els.mDailyTargetSelect) {
    els.mDailyTargetSelect.value = String(summary.targetDaily);
  }
  if (els.btnMurojaahNextDue) {
    const nextDue = summary.dueList[0];
    if (nextDue?.surah) {
      els.btnMurojaahNextDue.hidden = false;
      els.btnMurojaahNextDue.textContent = `🙈 Uji Jatuh Tempo: ${nextDue.surah.name_simple} →`;
      els.btnMurojaahNextDue.onclick = () => {
        state.mode = 'baca';
        syncModeAndLevelUI();
        openPageGame(nextDue.surah.page_start, {
          surahId: nextDue.surah.id,
          initialBlindMode: 1,
        });
      };
    } else {
      els.btnMurojaahNextDue.hidden = true;
    }
  }

  renderMurojaahSurahList(summary);
}

async function renderMurojaahPojokList(summary) {
  if (!els.murojaahSurahList) return;
  const juzNum = Number(state.murojaahTrackerJuz) || 30;
  const query = (els.mTrackerSearch?.value || '').trim().toLowerCase();
  const data = await api(
    `/api/juz/${juzNum}/pages?profileId=${state.activeProfileId}&mode=baca&level=1`
  );
  let pages = data.pages || [];
  const total = data.pojok_total || pages.length;
  if (query) {
    pages = pages.filter((p) => {
      const pn = String(p.pojok_number || p.level_index);
      const hal = String(p.page_number);
      const names = (p.surah_names || '').toLowerCase();
      return (
        `pojok ${pn}`.includes(query) ||
        `hal ${hal}`.includes(query) ||
        pn === query ||
        hal === query ||
        names.includes(query)
      );
    });
  }

  els.murojaahSurahList.replaceChildren();
  if (pages.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'pages-helper';
    empty.textContent = 'Pojok tidak ditemukan untuk pencarian ini.';
    els.murojaahSurahList.appendChild(empty);
    return;
  }

  const pageItemsMap = summary.pageItemsMap || {};
  const now = Date.now();
  const fragment = document.createDocumentFragment();

  for (const p of pages) {
    const pn = p.pojok_number || p.level_index;
    const entry = pageItemsMap[String(p.page_number)];
    const status = getComputedItemStatus(entry, now);
    const statusText = formatDaysUntilReview(entry, now);

    const card = document.createElement('div');
    card.className = `murojaah-surah-item${status ? ` status-${status}` : ''}`;

    const top = document.createElement('div');
    top.className = 'm-surah-top';

    const title = document.createElement('strong');
    title.className = 'm-surah-title';
    title.textContent = `📐 Juz ${juzNum} · Pojok ${pn}/${total} (Hal ${p.page_number})`;
    top.appendChild(title);

    if (status) {
      const chip = document.createElement('span');
      chip.className = `m-status-chip ${status}`;
      chip.textContent =
        status === 'strong'
          ? `🟢 ${statusText}`
          : status === 'weak'
            ? '🔴 Perlu Diulang'
            : '🟡 Waktunya Ulang';
      top.appendChild(chip);
    }

    const sub = document.createElement('div');
    sub.className = 'm-surah-sub';
    sub.textContent = `${p.surah_names || ''} · Ayat ${p.verse_range}`;

    const actions = document.createElement('div');
    actions.className = 'm-surah-actions';

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = `btn-m-toggle${entry?.memorized ? ' checked' : ''}`;
    toggleBtn.textContent = entry?.memorized ? '✓ Sudah Hafal' : '+ Tandai Hafal';
    toggleBtn.addEventListener('click', () => {
      const added = togglePageMemorized(state.activeProfileId, p.page_number);
      showToast(
        added
          ? `Juz ${juzNum} Pojok ${pn} (Hal ${p.page_number}) ditambahkan ke Hafalan Saya!`
          : `Juz ${juzNum} Pojok ${pn} dihapus dari daftar hafalan.`
      );
      renderMurojaahDashboard();
    });

    const quizBtn = document.createElement('button');
    quizBtn.type = 'button';
    quizBtn.className = 'btn-m-toggle';
    quizBtn.textContent = '🎲 Kuis Pojok';
    quizBtn.addEventListener('click', () => {
      unlockAudioSession();
      openMurojaahQuizSession({
        scope: `juz:${juzNum}`,
        pojokRange: `single:${pn}`,
        challengeMode: state.murojaahChallenge,
        questionCount: state.murojaahCount,
      });
    });

    const blindBtn = document.createElement('button');
    blindBtn.type = 'button';
    blindBtn.className = 'btn-m-blind';
    blindBtn.textContent = '🙈 Uji Tutup Ayat';
    blindBtn.addEventListener('click', () => {
      state.mode = 'baca';
      syncModeAndLevelUI();
      openPageGame(p.page_number, { surahId: null, initialBlindMode: 1 });
    });

    actions.appendChild(toggleBtn);
    actions.appendChild(quizBtn);
    actions.appendChild(blindBtn);

    card.appendChild(top);
    card.appendChild(sub);
    card.appendChild(actions);
    fragment.appendChild(card);
  }

  els.murojaahSurahList.appendChild(fragment);
}

function renderMurojaahSurahList(precomputedSummary = null) {
  if (!els.murojaahSurahList) return;
  const summary = precomputedSummary || getMurojaahSummary(state.activeProfileId, state.surahs);
  const query = (els.mTrackerSearch?.value || '').trim().toLowerCase();
  const filter = state.murojaahFilter;
  if (els.mTrackerJuzSelect) {
    els.mTrackerJuzSelect.hidden = filter !== 'pojok';
  }
  if (filter === 'pojok') {
    renderMurojaahPojokList(summary).catch(() => {});
    return;
  }
  const itemsMap = summary.itemsMap || {};
  const now = Date.now();

  let list = state.surahs;
  if (query) {
    list = state.surahs.filter((s) => {
      const alias = SURAH_ALIASES[s.id] || '';
      return (
        s.name_simple.toLowerCase().includes(query) ||
        s.name_indonesian.toLowerCase().includes(query) ||
        alias.includes(query) ||
        String(s.id) === query
      );
    });
  } else if (filter === 'memorized') {
    list = state.surahs.filter((s) => Boolean(itemsMap[String(s.id)]?.memorized));
  } else if (filter === 'due') {
    list = state.surahs.filter((s) => {
      const st = getComputedItemStatus(itemsMap[String(s.id)], now);
      return st === 'due' || st === 'weak';
    });
  }

  els.murojaahSurahList.replaceChildren();

  if (list.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'pages-helper';
    empty.textContent =
      filter === 'memorized'
        ? 'Belum ada surat yang ditandai di Hafalan Saya. Klik "✓ Tandai Semua Juz 30 Hafal" atau pilih tab "📖 Semua 114 Surah" untuk memilih surat!'
        : filter === 'due'
          ? 'Alhamdulillah! Tidak ada hafalan yang jatuh tempo hari ini.'
          : 'Surat tidak ditemukan untuk pencarian ini.';
    els.murojaahSurahList.appendChild(empty);
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const s of list) {
    const entry = itemsMap[String(s.id)];
    const status = getComputedItemStatus(entry, now);
    const statusText = formatDaysUntilReview(entry, now);

    const card = document.createElement('div');
    card.className = `murojaah-surah-item${status ? ` status-${status}` : ''}`;

    const top = document.createElement('div');
    top.className = 'm-surah-top';

    const title = document.createElement('strong');
    title.className = 'm-surah-title';
    title.textContent = `${s.id}. ${s.name_simple}`;

    top.appendChild(title);
    if (status) {
      const chip = document.createElement('span');
      chip.className = `m-status-chip ${status}`;
      chip.textContent =
        status === 'strong'
          ? `🟢 ${statusText}`
          : status === 'weak'
            ? '🔴 Perlu Diulang'
            : '🟡 Waktunya Ulang';
      top.appendChild(chip);
    }

    const sub = document.createElement('div');
    sub.className = 'm-surah-sub';
    const pojokInfo = s.pojok_start
      ? `Juz ${s.juz_start || '?'} Pojok ${s.pojok_start}${s.pojok_end && s.pojok_end !== s.pojok_start ? `–${s.pojok_end}` : ''}`
      : `Hal ${s.page_start}`;
    sub.textContent = `${s.name_indonesian} · ${s.verses_count} ayat · ${pojokInfo}`;

    const actions = document.createElement('div');
    actions.className = 'm-surah-actions';

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = `btn-m-toggle${entry?.memorized ? ' checked' : ''}`;
    toggleBtn.textContent = entry?.memorized ? '✓ Sudah Hafal' : '+ Tandai Hafal';
    toggleBtn.addEventListener('click', () => {
      const added = toggleSurahMemorized(state.activeProfileId, s.id);
      showToast(
        added
          ? `${s.name_simple} ditambahkan ke Hafalan Saya!`
          : `${s.name_simple} dihapus dari daftar hafalan.`
      );
      renderMurojaahDashboard();
    });

    const blindBtn = document.createElement('button');
    blindBtn.type = 'button';
    blindBtn.className = 'btn-m-blind';
    blindBtn.textContent = '🙈 Uji Tutup Ayat';
    blindBtn.addEventListener('click', () => {
      state.mode = 'baca';
      syncModeAndLevelUI();
      openPageGame(s.page_start, { surahId: s.id, initialBlindMode: 1 });
    });

    actions.appendChild(toggleBtn);
    actions.appendChild(blindBtn);

    card.appendChild(top);
    card.appendChild(sub);
    card.appendChild(actions);
    fragment.appendChild(card);
  }
  els.murojaahSurahList.appendChild(fragment);
}

async function openMurojaahQuizSession(
  {
    scope = 'juz:30',
    pojokRange = 'all',
    challengeMode = 'text_audio',
    questionCount = 5,
  } = {},
  { pushHistory = true } = {}
) {
  stopVerseAudio();
  try {
    await loadSurahs();
    let verses = [];
    let distractorPool = null;
    let scopeLabel = 'Juz 30';

    if (scope === 'hafalan') {
      const summary = getMurojaahSummary(state.activeProfileId, state.surahs);
      const targets = summary.dueList.length > 0 ? summary.dueList : summary.memorizedList;
      if (targets.length === 0) {
        showToast('Tandai dulu minimal 1 surat di Hafalan Saya, atau pilih Cakupan Juz!');
        return;
      }
      const targetIds = new Set(targets.map((t) => t.surahId));
      const juzSet = new Set(targets.map((t) => t.surah?.juz_start || 30));
      const bundles = await Promise.all([...juzSet].map((j) => api(`/api/juz/${j}/verses`)));
      const allVerses = bundles.flatMap((b) => b.verses || []);
      distractorPool = allVerses;
      verses = allVerses.filter((v) => targetIds.has(v.chapter_id));
      scopeLabel = `Hafalan Saya (${targets.length} Surat)`;
    } else {
      const juzNum = Number(String(scope).replace('juz:', '')) || 30;
      const data = await api(`/api/juz/${juzNum}/verses`);
      const allJuzVerses = data.verses || [];
      distractorPool = allJuzVerses;
      verses = allJuzVerses;
      scopeLabel = `Juz ${juzNum}`;
      if (pojokRange && pojokRange.startsWith('single:')) {
        const targetPojok = Number(pojokRange.replace('single:', ''));
        const singleVerses = allJuzVerses.filter((v) => v.pojok_number === targetPojok);
        if (singleVerses.length >= 2) {
          verses = singleVerses;
          scopeLabel = `Juz ${juzNum} · Pojok ${targetPojok}`;
        }
      } else if (pojokRange && pojokRange !== 'all') {
        const [minP, maxP] = pojokRange.split('-').map(Number);
        const ranged = allJuzVerses.filter((v) => v.pojok_number >= minP && v.pojok_number <= maxP);
        if (ranged.length >= 2) {
          verses = ranged;
          scopeLabel = `Juz ${juzNum} · Pojok ${pojokRange}`;
        }
      }
    }

    if (verses.length < 2) {
      showToast('Ayat untuk cakupan ini terlalu sedikit. Pilih cakupan Juz lain.');
      return;
    }

    state.mode = 'murojaah';
    state.activeSurahId = null;
    state.lastMurojaahQuizCfg = { scope, pojokRange, challengeMode, questionCount };
    setActiveBoard('murojaah');

    els.btnPrevPage.disabled = true;
    els.btnPrevPage.textContent = '🎲 Kuis';
    els.btnNextPage.disabled = true;
    els.btnNextPage.textContent = 'Muroja\'ah';
    els.gameSurahTitle.textContent = `🔄 Muroja'ah · ${scopeLabel}`;
    els.gameSurahArabic.textContent =
      challengeMode === 'audio_only' ? 'اِسْتَمِعْ وَأَجِبْ' : 'مُرَاجَعَةُ الْقُرْآنِ';
    els.trayPrompt.textContent =
      challengeMode === 'audio_only'
        ? 'Butuh bantuan? Intip ayat atau hapus 2 opsi'
        : 'Butuh bantuan? Hapus 2 opsi yang salah';

    startMurojaahQuiz({
      verses,
      distractorPool,
      scopeLabel,
      questionCount,
      challengeMode,
      boardEl: els.murojaahBoard,
      progressTextEl: els.gameProgressText,
      progressFillEl: els.gameProgressFill,
      hintBtnEl: els.btnHint,
      hintBadgeEl: els.hintBadge,
      murottalBtnEl: els.btnPlayAudio,
      onComplete: async ({ stars, mistakes, hintsUsed, passed, surahIds, totalQuestions }) => {
        recordMurojaahResult(state.activeProfileId, {
          surahIds,
          passed,
          autoEnroll: scope === 'hafalan',
          lastMeta: { scopeLabel },
        });
        renderMurojaahDashboard();

        const activeProfile = getActiveProfile();
        els.winStars.textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
        els.winSummary.textContent = `Muroja'ah ${scopeLabel} selesai (${totalQuestions} soal, ${mistakes} salah, ${hintsUsed} bantuan). Jadwal hafalanmu sudah diperbarui!`;

        els.winCertificate.hidden = false;
        els.winCertificate.replaceChildren();
        const certTitle = document.createElement('strong');
        certTitle.textContent = `🔄 Hasil Muroja'ah · ${activeProfile.name}`;
        const certBody = document.createElement('span');
        certBody.textContent = passed
          ? `MasyaAllah lancar di ${scopeLabel}! Jadwal ulang berikutnya telah dimajukan.`
          : `Tetap semangat! Beberapa ayat di ${scopeLabel} ditandai 🔁 Perlu Diulang agar makin kuat.`;
        els.winCertificate.appendChild(certTitle);
        els.winCertificate.appendChild(certBody);
        els.winUnlockedCards.hidden = true;
        els.btnWinNext.hidden = true;
        openModalSafe(els.winDialog);
        launchConfetti(els.winDialog);
      },
    });

    const quizHash = `#murojaah-quiz/${encodeURIComponent(scope)}/${encodeURIComponent(
      pojokRange || 'all'
    )}/${challengeMode}/${questionCount}`;
    updateUrlHash(quizHash, { push: pushHistory });
    showView('game', { stopAudio: false });
  } catch (err) {
    showToast(err.message || "Gagal memulai kuis Muroja'ah");
  }
}

async function openPageGame(
  pageNumber,
  { pushHistory = true, resumeVerseKey = null, surahId = null, initialBlindMode = 0 } = {}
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

    const onComplete = async ({
      stars,
      mistakes,
      hintsUsed,
      points = 0,
      basePoints = 0,
      bonusPoints = 0,
      bestCombo = 0,
    }) => {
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
          points,
        }),
      });

      await loadProfiles();
      const activeProfile = getActiveProfile();
      els.winStars.textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
      if (state.mode === 'ayat') {
        const totalPtsText = (saved.total_points ?? activeProfile.total_points ?? points).toLocaleString('id-ID');
        els.winSummary.textContent = `Halaman ${pageNumber} selesai (${mistakes} salah, ${hintsUsed} bantuan). Perolehan: +${points.toLocaleString('id-ID')} poin (Dasar ${basePoints.toLocaleString('id-ID')} + Bonus Kelipatan ${bonusPoints.toLocaleString('id-ID')}, beruntun terbaik ${bestCombo}×). Total poinmu: ${totalPtsText} 💎 · Total bintang: ${saved.total_stars} ⭐`;
      } else {
        els.winSummary.textContent = `Halaman ${pageNumber} selesai (${mistakes} salah, ${hintsUsed} bantuan). Total bintangmu: ${saved.total_stars} ⭐`;
      }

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
      openModalSafe(els.winDialog);
      launchConfetti(els.winDialog);
    };

    setActiveBoard(state.mode);

    state.activeBlindMode = [1, 2].includes(Number(initialBlindMode)) ? Number(initialBlindMode) : 0;

    const buildGameHash = () => {
      const blindSuffix =
        state.mode === 'baca' && state.activeBlindMode > 0 ? `/blind:${state.activeBlindMode}` : '';
      return normalizedSurahId
        ? `#surah/${normalizedSurahId}/${state.mode}/${state.level}/${pageNumber}${blindSuffix}`
        : `#game/${state.mode}/${state.level}/${pageNumber}${blindSuffix}`;
    };

    if (state.mode === 'ayat') {
      startAyatGame({
        pageData,
        level: state.level,
        boardEl: els.mushafBoard,
        trayEl: els.wordTiles,
        promptEl: els.trayPrompt,
        progressTextEl: els.gameProgressText,
        progressFillEl: els.gameProgressFill,
        scoreChipEl: els.gameScoreChip,
        scorePopEl: els.trayScorePop,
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
        initialBlindMode,
        boardEl: els.bacaBoard,
        progressTextEl: els.gameProgressText,
        progressFillEl: els.gameProgressFill,
        murottalBtnEl: els.btnPlayAudio,
        onNavigatePage: (targetPage, currentBlindMode = 0) =>
          openPageGame(targetPage, {
            surahId: state.activeSurahId,
            initialBlindMode: currentBlindMode,
          }),
        onHomeClick: () => goHome(),
        onBlindModeChange: (nextBlind) => {
          state.activeBlindMode = nextBlind;
          updateUrlHash(buildGameHash(), { push: false });
        },
        onAudioBookmarkSaved: syncResumeAudioUI,
        surahsMetaMap: new Map(state.surahs.map((s) => [s.id, s])),
        onOpenOfflineAudio: (surahQuery = '') =>
          openQariDialog({ tab: 'offline', offlineQuery: surahQuery }),
        onMurojaahReview: ({ passed, surahIds }) => {
          const isPojokView = !normalizedSurahId;
          recordMurojaahResult(state.activeProfileId, {
            surahIds: isPojokView
              ? []
              : surahIds?.length
                ? surahIds
                : [normalizedSurahId],
            pageNumbers: isPojokView ? [pageNumber] : [],
            passed,
            autoEnroll: true,
            lastMeta: {
              surahName,
              pageNumber,
            },
          });
          renderMurojaahDashboard();
          const label = isPojokView ? `${pojokInfo} (Hal ${pageNumber})` : surahName;
          showToast(
            passed
              ? `🌟 MasyaAllah lancar! ${label} tercatat 🟢 Mutqin.`
              : `🔁 ${label} ditandai Perlu Diulang di daftar Muroja'ah.`
          );
          if (passed) playSfx('win');
        },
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

    updateUrlHash(buildGameHash(), { push: pushHistory });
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
    stats.textContent = `⭐ ${p.total_stars || 0} · 💎 ${(p.total_points || 0).toLocaleString('id-ID')} poin · 🔥 ${p.streak_days || 0} hari · ${p.completed_levels || 0} halaman`;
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
  renderBgScenePickers();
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

  openModalSafe(els.rewardsDialog);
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

let activeQariTab = 'list';
let activeDownloadAbort = null;
let qariVoiceTestActive = false;

function formatMb(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function setQariDialogTab(tab = 'list') {
  activeQariTab = tab === 'offline' ? 'offline' : 'list';
  const isOffline = activeQariTab === 'offline';
  els.tabQariList?.classList.toggle('active', !isOffline);
  els.tabQariOffline?.classList.toggle('active', isOffline);
  els.tabQariList?.setAttribute('aria-selected', String(!isOffline));
  els.tabQariOffline?.setAttribute('aria-selected', String(isOffline));
  if (els.qariListPanel) els.qariListPanel.hidden = isOffline;
  if (els.qariOfflinePanel) els.qariOfflinePanel.hidden = !isOffline;
  if (isOffline) {
    renderOfflineAudioPanel();
  }
}

async function startSurahBatchDownload(surahsToDownload, batchTitle = '') {
  if (activeDownloadAbort) {
    showToast('Masih ada unduhan audio yang sedang berjalan.');
    return;
  }
  const qari = getSelectedQari();
  activeDownloadAbort = new AbortController();
  const signal = activeDownloadAbort.signal;
  if (els.offlineDownloadProgress) els.offlineDownloadProgress.hidden = false;
  if (els.btnDownloadJuz30) els.btnDownloadJuz30.disabled = true;

  const totalAllVerses = surahsToDownload.reduce((sum, s) => sum + (Number(s.verses_count) || 0), 0);
  let finishedBeforeCurrent = 0;

  try {
    for (const s of surahsToDownload) {
      if (signal.aborted) break;
      const vCount = Number(s.verses_count) || 0;
      await downloadSurahAudio({
        surahId: s.id,
        verseCount: vCount,
        qariId: qari.id,
        signal,
        onProgress: ({ completed }) => {
          const overallDone = finishedBeforeCurrent + completed;
          const pct = totalAllVerses > 0 ? Math.min(100, Math.round((overallDone / totalAllVerses) * 100)) : 0;
          if (els.offlineDlLabel) {
            const prefix = batchTitle ? `${batchTitle} · ` : '';
            els.offlineDlLabel.textContent = `⬇️ ${prefix}${s.name_simple} (${overallDone}/${totalAllVerses} ayat · ${pct}%)`;
          }
          if (els.offlineDlFill) els.offlineDlFill.style.width = `${pct}%`;
        },
      });
      finishedBeforeCurrent += vCount;
    }
    showToast(`✅ Audio ${batchTitle || surahsToDownload[0]?.name_simple || ''} siap diputar offline!`);
  } catch (err) {
    if (err?.name === 'AbortError') {
      showToast('Unduhan dihentikan. Ayat yang sudah terunduh tetap tersimpan.');
    } else {
      showToast(err?.message || 'Gagal mengunduh audio. Periksa koneksi internet Anda.');
    }
  } finally {
    activeDownloadAbort = null;
    if (els.offlineDownloadProgress) els.offlineDownloadProgress.hidden = true;
    if (els.offlineDlFill) els.offlineDlFill.style.width = '0%';
    if (els.btnDownloadJuz30) els.btnDownloadJuz30.disabled = false;
    renderOfflineAudioPanel();
    renderSurahGrid(els.surahSearchInput?.value || '');
    els.bacaBoard?._refreshOfflineBadge?.();
  }
}

function renderOfflineAudioPanel() {
  if (!els.offlineSurahList) return;
  const qari = getSelectedQari();
  const summary = getAudioCacheSummary(qari.id);
  if (els.offlineActiveQariLabel) {
    els.offlineActiveQariLabel.textContent = `🎙️ Qori Aktif: ${qari.name}`;
  }
  if (els.offlineAudioStats) {
    els.offlineAudioStats.textContent = `Tersimpan offline: ${summary.surahCount} surah · ${summary.totalVerses} ayat (${formatMb(summary.totalBytes)})`;
  }

  const rawQuery = (els.offlineSurahSearch?.value || '').trim();
  const norm = normalizeSurahQuery(rawQuery);
  const filtered = state.surahs.filter((s) => {
    if (!norm) return true;
    const aliasNorm = normalizeSurahQuery(SURAH_ALIASES[s.id] || '');
    return (
      normalizeSurahQuery(s.name_simple).includes(norm) ||
      normalizeSurahQuery(s.name_indonesian).includes(norm) ||
      aliasNorm.includes(norm) ||
      String(s.id) === norm
    );
  });

  els.offlineSurahList.replaceChildren();
  for (const s of filtered) {
    const st = getSurahAudioCacheStatus(s.id, s.verses_count, qari.id);
    const row = document.createElement('div');
    row.className = `qari-item${st.isComplete ? ' active' : ''}`;

    const info = document.createElement('div');
    info.className = 'qari-info';
    const title = document.createElement('strong');
    title.textContent = `${s.id}. ${s.name_simple} (${s.name_arabic})`;
    const desc = document.createElement('span');
    desc.textContent = st.isComplete
      ? `✅ Tersimpan offline · ${s.verses_count} ayat (${formatMb(st.bytes)})`
      : st.isPartial
        ? `⏳ Sebagian tersimpan (${st.cachedCount}/${s.verses_count} ayat)`
        : `Belum diunduh · ${s.verses_count} ayat`;
    info.appendChild(title);
    info.appendChild(desc);

    const actions = document.createElement('div');
    actions.className = 'qari-actions';

    if (!st.isComplete) {
      const dlBtn = document.createElement('button');
      dlBtn.type = 'button';
      dlBtn.className = 'btn-primary-pill';
      dlBtn.textContent = st.isPartial ? '🔄 Lanjutkan' : '⬇️ Unduh';
      dlBtn.disabled = Boolean(activeDownloadAbort);
      dlBtn.addEventListener('click', () => startSurahBatchDownload([s]));
      actions.appendChild(dlBtn);
    }
    if (st.cachedCount > 0) {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-ghost-pill';
      delBtn.textContent = '🗑️ Hapus';
      delBtn.disabled = Boolean(activeDownloadAbort);
      delBtn.addEventListener('click', async () => {
        await deleteSurahAudio(s.id, s.verses_count, qari.id);
        renderOfflineAudioPanel();
        renderSurahGrid(els.surahSearchInput?.value || '');
        els.bacaBoard?._refreshOfflineBadge?.();
        showToast(`Cache audio ${s.name_simple} dihapus.`);
      });
      actions.appendChild(delBtn);
    }

    row.appendChild(info);
    row.appendChild(actions);
    els.offlineSurahList.appendChild(row);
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
      qariVoiceTestActive = true;
      toggleVerseAudio(buildVerseAudioUrl(1, 1, q.id), testBtn, q.id);
    });

    const pickBtn = document.createElement('button');
    pickBtn.type = 'button';
    pickBtn.className = isActive ? 'btn-secondary-pill' : 'btn-primary-pill';
    pickBtn.textContent = isActive ? '✓ Sedang Dipakai' : 'Pilih Qori';
    pickBtn.addEventListener('click', () => {
      stopVerseAudio();
      qariVoiceTestActive = false;
      const chosen = setSelectedQari(q.id);
      syncQariUI();
      renderSurahGrid(els.surahSearchInput?.value || '');
      els.bacaBoard?._refreshOfflineBadge?.();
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
els.offlineSurahSearch?.addEventListener('input', renderOfflineAudioPanel);
els.tabQariList?.addEventListener('click', () => setQariDialogTab('list'));
els.tabQariOffline?.addEventListener('click', () => setQariDialogTab('offline'));
els.btnCancelAudioDownload?.addEventListener('click', () => activeDownloadAbort?.abort());
els.btnDownloadJuz30?.addEventListener('click', () => {
  const juz30Surahs = state.surahs.filter((s) => s.id >= 78 && s.id <= 114);
  startSurahBatchDownload(juz30Surahs, 'Juz 30');
});
els.btnClearAudioCache?.addEventListener('click', async () => {
  if (activeDownloadAbort) {
    showToast('Batalkan unduhan berjalan sebelum menghapus semua cache.');
    return;
  }
  await clearAllAudioCache();
  renderOfflineAudioPanel();
  renderSurahGrid(els.surahSearchInput?.value || '');
  els.bacaBoard?._refreshOfflineBadge?.();
  showToast('Seluruh cache audio offline berhasil dihapus.');
});

function openQariDialog(opts = {}) {
  const initialTab = opts?.tab === 'offline' ? 'offline' : 'list';
  qariVoiceTestActive = false;
  if (initialTab === 'list') {
    stopVerseAudio();
  }
  if (els.qariSearchInput) els.qariSearchInput.value = '';
  if (els.offlineSurahSearch) {
    els.offlineSurahSearch.value = typeof opts?.offlineQuery === 'string' ? opts.offlineQuery : '';
  }
  renderQariDialog();
  setQariDialogTab(initialTab);
  openModalSafe(els.qariDialog);
  syncAudioCacheFromStorage().then(() => {
    if (els.qariDialog?.open && activeQariTab === 'offline') {
      renderOfflineAudioPanel();
    }
  });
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
    persistNavState();
    await loadJuzGrid();
    showToast(`Mode ${MODE_LABELS[state.mode]} dipilih! Pilih Al-Fatihah atau Juz 30 di bawah 👇`);
    els.juzSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

for (const btn of els.levelBtns) {
  btn.addEventListener('click', async () => {
    state.level = Number(btn.dataset.level) === 2 ? 2 : 1;
    for (const b of els.levelBtns) b.classList.toggle('active', b === btn);
    persistNavState();
    await loadJuzGrid();
  });
}

async function switchHomeCatalogTab(tabName, { pushHistory = true } = {}) {
  state.catalogTab = tabName;
  if (els.tabJuz) {
    els.tabJuz.classList.toggle('active', tabName === 'juz');
    els.tabJuz.setAttribute('aria-selected', String(tabName === 'juz'));
  }
  if (els.tabSurah) {
    els.tabSurah.classList.toggle('active', tabName === 'surah');
    els.tabSurah.setAttribute('aria-selected', String(tabName === 'surah'));
  }
  if (els.tabMurojaah) {
    els.tabMurojaah.classList.toggle('active', tabName === 'murojaah');
    els.tabMurojaah.setAttribute('aria-selected', String(tabName === 'murojaah'));
  }
  if (els.juzTabPanel) els.juzTabPanel.hidden = tabName !== 'juz';
  if (els.surahTabPanel) els.surahTabPanel.hidden = tabName !== 'surah';
  if (els.murojaahTabPanel) els.murojaahTabPanel.hidden = tabName !== 'murojaah';

  if (tabName === 'surah' || tabName === 'murojaah') {
    await loadSurahs();
  }
  if (tabName === 'murojaah') {
    renderMurojaahDashboard();
  }
  if (!els.viewHome.hidden) {
    updateUrlHash(`#home/${tabName}`, { push: pushHistory });
  } else {
    persistNavState();
  }
}

els.tabJuz.addEventListener('click', () => switchHomeCatalogTab('juz'));
els.tabSurah.addEventListener('click', () => switchHomeCatalogTab('surah'));
els.tabMurojaah?.addEventListener('click', () => switchHomeCatalogTab('murojaah'));

els.mDailyTargetSelect?.addEventListener('change', (e) => {
  const nextTarget = setMurojaahDailyTarget(state.activeProfileId, Number(e.target.value));
  renderMurojaahDashboard();
  showToast(`Target muroja'ah disetel ke ${nextTarget} sesi/hari`);
});

els.mQuizScope?.addEventListener('change', async () => {
  await populateQuizPojokOptions(els.mQuizScope.value);
  persistNavState();
});

els.mQuizPojokRange?.addEventListener('change', () => {
  persistNavState();
});

els.mTrackerJuzSelect?.addEventListener('change', (e) => {
  state.murojaahTrackerJuz = Number(e.target.value) || 30;
  persistNavState();
  renderMurojaahSurahList();
});

els.mChallengeModeGroup?.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-challenge]');
  if (!btn) return;
  state.murojaahChallenge = btn.dataset.challenge === 'audio_only' ? 'audio_only' : 'text_audio';
  for (const b of els.mChallengeModeGroup.querySelectorAll('.m-pill')) {
    b.classList.toggle('active', b === btn);
  }
  persistNavState();
});

els.mQuestionCountGroup?.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-count]');
  if (!btn) return;
  state.murojaahCount = Number(btn.dataset.count) || 5;
  for (const b of els.mQuestionCountGroup.querySelectorAll('.m-pill')) {
    b.classList.toggle('active', b === btn);
  }
  persistNavState();
});

els.btnStartMurojaahQuiz?.addEventListener('click', () => {
  unlockAudioSession();
  openMurojaahQuizSession({
    scope: els.mQuizScope?.value || 'juz:30',
    pojokRange: els.mQuizPojokRange?.value || 'all',
    challengeMode: state.murojaahChallenge,
    questionCount: state.murojaahCount,
  });
});

els.btnMarkJuz30Hafal?.addEventListener('click', async () => {
  await loadSurahs();
  const juz30Ids = state.surahs.filter((s) => s.id >= 78).map((s) => s.id);
  markSurahsMemorizedBulk(state.activeProfileId, juz30Ids, true);
  renderMurojaahDashboard();
  showToast('37 Surah Juz 30 ditandai ke Hafalan Saya!');
});

els.mTrackerFilterGroup?.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-filter]');
  if (!btn) return;
  state.murojaahFilter = btn.dataset.filter || 'memorized';
  for (const b of els.mTrackerFilterGroup.querySelectorAll('.m-pill')) {
    b.classList.toggle('active', b === btn);
  }
  persistNavState();
  renderMurojaahSurahList();
});

els.mTrackerSearch?.addEventListener('input', () => {
  renderMurojaahSurahList();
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
  if (!els.viewPages.hidden) {
    updateUrlHash(`#juz/${state.activeJuz}/${state.mode}/${state.level}/surah`, { push: false });
  }
});
els.tabJuzPojok?.addEventListener('click', () => {
  state.juzSubTab = 'pojok';
  renderJuzSubView();
  if (!els.viewPages.hidden) {
    updateUrlHash(`#juz/${state.activeJuz}/${state.mode}/${state.level}/pojok`, { push: false });
  }
});
const REPEAT_LABELS = {
  off: '🔁 1×',
  'verse-3': '🔁 3×/Ayat',
  'verse-5': '🔁 5×/Ayat',
  'verse-inf': '🔂 Ulang Ayat',
  page: '🔁 Ulang Hal',
};

onPlaylistStateChange((snap) => {
  if (!els.murottalPlayerBar) return;
  const shouldShow = snap.status !== 'idle' && !els.viewGame.hidden;
  els.murottalPlayerBar.hidden = !shouldShow;
  if (!shouldShow) return;

  if (els.mpTrackTitle) {
    els.mpTrackTitle.textContent = `📖 ${snap.surahName} : Ayat ${snap.verseNumber}`;
  }
  if (els.mpTrackSub) {
    const srcTag = snap.fromCache ? '✅ Offline' : '🌐 Streaming';
    const repTag =
      snap.repeatIteration > 1 ? ` · Ulang ke-${snap.repeatIteration}` : '';
    els.mpTrackSub.textContent = `🎙️ ${snap.qariName} · ${srcTag}${repTag}`;
  }
  if (els.mpTrackCount) {
    els.mpTrackCount.textContent = `${snap.index + 1} / ${snap.total}`;
  }
  if (els.mpPlayPause) {
    els.mpPlayPause.textContent = snap.status === 'playing' ? '⏸ Jeda' : '▶ Lanjut';
  }
  if (els.mpRepeat) {
    els.mpRepeat.textContent = REPEAT_LABELS[snap.repeatMode] || '🔁 1×';
    els.mpRepeat.classList.toggle('active', snap.repeatMode !== 'off');
  }
  if (els.mpSpeed) {
    els.mpSpeed.textContent = `⚡ ${snap.playbackRate}×`;
    els.mpSpeed.classList.toggle('active', snap.playbackRate !== 1);
  }
  if (els.mpPrev) {
    els.mpPrev.disabled = snap.index <= 0;
  }
});

onAudioPlaybackNotice((msg) => showToast(msg));

els.mpPlayPause?.addEventListener('click', () => togglePlaylistPlayPause());
els.mpPrev?.addEventListener('click', () => prevPlaylistVerse());
els.mpNext?.addEventListener('click', () => nextPlaylistVerse());
els.mpStop?.addEventListener('click', () => stopVerseAudio());
els.mpRepeat?.addEventListener('click', () => cyclePlaylistRepeatMode());
els.mpSpeed?.addEventListener('click', () => cycleAudioPlaybackRate());
els.mpDownload?.addEventListener('click', () => openQariDialog({ tab: 'offline' }));

els.btnQariHome?.addEventListener('click', () => openQariDialog({ tab: 'list' }));
els.btnQariPicker?.addEventListener('click', () => openQariDialog({ tab: 'list' }));
els.btnBgHome?.addEventListener('click', openBgDialog);
els.btnBgPicker?.addEventListener('click', openBgDialog);
els.btnStopAudio?.addEventListener('click', () => stopVerseAudio());
els.qariDialog?.addEventListener('close', () => {
  if (qariVoiceTestActive) {
    stopVerseAudio();
    qariVoiceTestActive = false;
  }
  els.bacaBoard?._refreshOfflineBadge?.();
});

els.brandLockup?.addEventListener('click', (e) => {
  e.preventDefault();
  goHome({ tab: 'juz' });
});

els.btnPagesHome?.addEventListener('click', () => goHome({ tab: 'juz' }));
els.btnGameHome?.addEventListener('click', () => goHome({ tab: 'juz' }));
els.btnWinHome?.addEventListener('click', () => goHome({ tab: 'juz' }));

els.btnBackJuz.addEventListener('click', async () => {
  stopVerseAudio();
  showView('home', { pushHistory: true });
  await loadProfiles();
  await loadJuzGrid();
});

els.btnBackPages.addEventListener('click', () => {
  stopVerseAudio();
  if (state.mode === 'murojaah') {
    state.mode = 'ayat';
    syncModeAndLevelUI();
    showView('home', { pushHistory: true });
    switchHomeCatalogTab('murojaah');
    return;
  }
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

function syncRotateUI() {
  const isNativeLand = Boolean(window.AndroidOrientationBridge?.isLandscape?.());
  const isViewportLand = window.innerWidth > window.innerHeight;
  const isWide = document.body.classList.contains('force-wide-landscape');
  const active = isNativeLand || isWide || isViewportLand;
  if (els.btnRotateScreen) {
    els.btnRotateScreen.setAttribute('aria-pressed', String(active));
    els.btnRotateScreen.classList.toggle('is-active', active);
  }
}

els.btnRotateScreen?.addEventListener('click', async () => {
  const currentlyLandscape =
    Boolean(window.AndroidOrientationBridge?.isLandscape?.()) ||
    document.body.classList.contains('force-wide-landscape');
  const nextLandscape = !currentlyLandscape;

  // Perbarui state & UI secara sinkron agar respons tombol selalu instan di web maupun Android
  document.body.classList.toggle('force-wide-landscape', nextLandscape);
  syncRotateUI();

  if (window.AndroidOrientationBridge?.setLandscape) {
    window.AndroidOrientationBridge.setLandscape(nextLandscape);
    showToast(
      nextLandscape ? '📺 Mode Landscape diaktifkan!' : '📱 Orientasi layar kembali otomatis'
    );
    setTimeout(() => window.__mushafRefitLines?.(), 260);
    return;
  }

  let nativeWebRotated = false;
  try {
    if (nextLandscape) {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen().catch(() => {});
      }
      if (screen.orientation?.lock) {
        await screen.orientation.lock('landscape');
        nativeWebRotated = true;
      }
    } else {
      if (screen.orientation?.unlock) screen.orientation.unlock();
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen().catch(() => {});
      }
      nativeWebRotated = true;
    }
  } catch {
    nativeWebRotated = false;
  }

  setTimeout(() => window.__mushafRefitLines?.(), 200);
  if (nativeWebRotated) {
    showToast(
      nextLandscape ? '📺 Mode Landscape diaktifkan!' : '📱 Kembali ke orientasi otomatis'
    );
  } else {
    showToast(
      nextLandscape
        ? '📺 Tampilan lebar aktif! Di HP, putar layar ke samping — mode landscape didukung penuh.'
        : '📱 Tampilan kembali standar'
    );
  }
});

window.addEventListener('orientationchange', () => {
  syncRotateUI();
  setTimeout(() => window.__mushafRefitLines?.(), 220);
});
window.addEventListener('resize', () => {
  syncRotateUI();
  window.__mushafRefitLines?.();
});
syncRotateUI();

els.btnProfilePill.addEventListener('click', () => {
  renderProfilesDialog();
  openModalSafe(els.profileDialog);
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

const openSupportModal = () => {
  openModalSafe(els.supportDialog);
};
els.btnSupport.addEventListener('click', openSupportModal);
els.btnOpenSupportCard.addEventListener('click', openSupportModal);

els.btnShareApp?.addEventListener('click', async () => {
  const shareData = {
    title: 'Mushaf Cerdas · 30 Juz',
    text: "Yuk belajar membaca, sambung ayat, dan menghafal Al-Qur'an 30 Juz dengan cara menyenangkan untuk anak & keluarga!",
    url: 'https://developercerdas.github.io/sahabatqurani/landing.html',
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
  if (state.mode === 'murojaah' && state.lastMurojaahQuizCfg) {
    openMurojaahQuizSession(state.lastMurojaahQuizCfg);
    return;
  }
  if (state.activePage) openPageGame(state.activePage, { surahId: state.activeSurahId });
});

els.btnWinList.addEventListener('click', () => {
  stopVerseAudio();
  els.winDialog.close();
  if (state.mode === 'murojaah') {
    state.mode = 'ayat';
    syncModeAndLevelUI();
    showView('home', { pushHistory: true });
    switchHomeCatalogTab('murojaah');
    return;
  }
  openJuzPages(state.activeJuz);
});

async function restoreFromHash({ pushHistory = false, fallbackHash = null } = {}) {
  stopVerseAudio();
  const rawHash = window.location.hash.replace(/^#/, '');
  const raw = rawHash || String(fallbackHash || '').replace(/^#/, '');
  const parts = raw.split('/').filter(Boolean);

  if (parts[0] === 'home') {
    const tab = ['juz', 'surah', 'murojaah'].includes(parts[1]) ? parts[1] : 'juz';
    showView('home', { pushHistory: false });
    await switchHomeCatalogTab(tab, { pushHistory: false });
    return true;
  }

  if (parts[0] === 'murojaah-quiz') {
    const scope = parts[1] ? decodeURIComponent(parts[1]) : 'juz:30';
    const pojokRange = parts[2] ? decodeURIComponent(parts[2]) : 'all';
    const challengeMode = parts[3] === 'audio_only' ? 'audio_only' : 'text_audio';
    const questionCount = [5, 8, 10].includes(Number(parts[4])) ? Number(parts[4]) : 5;
    state.murojaahChallenge = challengeMode;
    state.murojaahCount = questionCount;
    await openMurojaahQuizSession(
      { scope, pojokRange, challengeMode, questionCount },
      { pushHistory }
    );
    return true;
  }

  if (parts[0] === 'surah' && parts.length >= 5) {
    const surahId = Number(parts[1]);
    const mode = MODE_LABELS[parts[2]] ? parts[2] : 'ayat';
    const level = Number(parts[3]) === 2 ? 2 : 1;
    const page = Number(parts[4]);
    const blindPart = parts.find((x) => x.startsWith('blind:'));
    const blindMode = blindPart ? Number(blindPart.split(':')[1]) : 0;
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
      await openPageGame(page, { pushHistory, surahId, initialBlindMode: blindMode });
      return true;
    }
  }

  if (parts[0] === 'game' && parts.length >= 4) {
    const mode = MODE_LABELS[parts[1]] ? parts[1] : 'ayat';
    const level = Number(parts[2]) === 2 ? 2 : 1;
    const page = Number(parts[3]);
    const blindPart = parts.find((x) => x.startsWith('blind:'));
    const blindMode = blindPart ? Number(blindPart.split(':')[1]) : 0;
    if (Number.isInteger(page) && page >= 1 && page <= 604) {
      state.mode = mode;
      state.level = level;
      syncModeAndLevelUI();
      await openPageGame(page, { pushHistory, initialBlindMode: blindMode });
      return true;
    }
  }

  if (parts[0] === 'juz' && parts.length >= 2) {
    const juz = Number(parts[1]);
    const mode = MODE_LABELS[parts[2]] ? parts[2] : state.mode;
    const level = Number(parts[3]) === 2 ? 2 : 1;
    const subTab = parts[4] === 'pojok' || parts[4] === 'surah' ? parts[4] : state.juzSubTab;
    if (Number.isInteger(juz) && juz >= 1 && juz <= 30) {
      state.mode = mode;
      state.level = level;
      syncModeAndLevelUI();
      await openJuzPages(juz, { pushHistory, subTab });
      return true;
    }
  }

  return false;
}

const syncFromHashNavigation = () => {
  stopVerseAudio();
  // Di browser HP/Chrome, tombol Kembali saat modal terbuka harus menutup modal terlebih dahulu
  if (closeTopOpenDialog()) {
    return;
  }
  restoreFromHash({ pushHistory: false }).then((handled) => {
    if (!handled) {
      showView('home');
      loadJuzGrid();
    }
  });
};

window.addEventListener('hashchange', syncFromHashNavigation);
window.addEventListener('popstate', syncFromHashNavigation);
document.addEventListener('keydown', (e) => {
  if ((e.key === 'Escape' || e.key === 'GoBack' || e.key === 'BrowserBack') && closeTopOpenDialog()) {
    e.preventDefault();
  }
});
window.addEventListener('pagehide', () => stopVerseAudio());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopVerseAudio();
});

// Hook global untuk Android / WebView tombol kembali fisik
window.__mushafStopAudio = () => stopVerseAudio();
window.handleNativeBackPress = () => {
  stopVerseAudio();
  if (closeTopOpenDialog()) {
    return 'handled';
  }
  if (els.viewGame && !els.viewGame.hidden) {
    if (state.mode === 'murojaah') {
      state.mode = 'ayat';
      syncModeAndLevelUI();
      showView('home', { pushHistory: false });
      switchHomeCatalogTab('murojaah', { pushHistory: false });
      return 'handled';
    }
    openJuzPages(state.activeJuz || 30, { pushHistory: false });
    return 'handled';
  }
  if (els.viewPages && !els.viewPages.hidden) {
    showView('home', { pushHistory: false });
    return 'handled';
  }
  if (els.viewHome && !els.viewHome.hidden && state.catalogTab !== 'juz') {
    switchHomeCatalogTab('juz', { pushHistory: false });
    return 'handled';
  }
  return 'exit';
};

// Unlock mobile/WebView audio on first user interaction
document.addEventListener('pointerdown', unlockAudioSession, { once: true });

// Boot
async function init() {
  const savedNav = getSavedNavState();
  if (savedNav) {
    if (MODE_LABELS[savedNav.mode] && savedNav.mode !== 'murojaah') {
      state.mode = savedNav.mode;
    }
    if (Number(savedNav.level) === 2) state.level = 2;
    if (['juz', 'surah', 'murojaah'].includes(savedNav.catalogTab)) {
      state.catalogTab = savedNav.catalogTab;
    }
    if (savedNav.juzSubTab === 'pojok' || savedNav.juzSubTab === 'surah') {
      state.juzSubTab = savedNav.juzSubTab;
    }
    if (['memorized', 'due', 'all', 'pojok'].includes(savedNav.murojaahFilter)) {
      state.murojaahFilter = savedNav.murojaahFilter;
    }
    if (savedNav.murojaahTrackerJuz) {
      state.murojaahTrackerJuz = Number(savedNav.murojaahTrackerJuz) || 30;
    }
    if (savedNav.murojaahChallenge === 'audio_only') {
      state.murojaahChallenge = 'audio_only';
    }
    if ([5, 8, 10].includes(Number(savedNav.murojaahCount))) {
      state.murojaahCount = Number(savedNav.murojaahCount);
    }
    syncModeAndLevelUI();
  }

  await loadProfiles();
  await loadSurahs();

  // Sinkronkan filter UI Muroja'ah yang tersimpan
  if (savedNav) {
    for (const b of els.mChallengeModeGroup?.querySelectorAll('.m-pill') || []) {
      b.classList.toggle('active', b.dataset.challenge === state.murojaahChallenge);
    }
    for (const b of els.mQuestionCountGroup?.querySelectorAll('.m-pill') || []) {
      b.classList.toggle('active', Number(b.dataset.count) === state.murojaahCount);
    }
    for (const b of els.mTrackerFilterGroup?.querySelectorAll('.m-pill') || []) {
      b.classList.toggle('active', b.dataset.filter === state.murojaahFilter);
    }
  }

  renderMurojaahDashboard();
  if (savedNav?.murojaahScope && els.mQuizScope) {
    if ([...els.mQuizScope.options].some((o) => o.value === savedNav.murojaahScope)) {
      els.mQuizScope.value = savedNav.murojaahScope;
    }
  }
  await populateQuizPojokOptions(els.mQuizScope?.value || 'juz:30');
  if (savedNav?.murojaahPojokRange && els.mQuizPojokRange) {
    if ([...els.mQuizPojokRange.options].some((o) => o.value === savedNav.murojaahPojokRange)) {
      els.mQuizPojokRange.value = savedNav.murojaahPojokRange;
    }
  }

  await loadJuzGrid();
  const restored = await restoreFromHash({ fallbackHash: savedNav?.hash });
  if (!restored && state.catalogTab !== 'juz') {
    await switchHomeCatalogTab(state.catalogTab, { pushHistory: false });
  }
}

init().catch((err) => {
  console.error(err);
});
