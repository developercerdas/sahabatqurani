import {
  toggleVersePlaylist,
  togglePlaylistPlayPause,
  stopVerseAudio,
  onPlaybackStateChange,
  onPlaylistStateChange,
  getLastPlayedAudio,
  saveLastPlayedAudio,
  getSurahAudioCacheStatus,
} from './audio.js';
import {
  isCenterAlignedMushafLine,
  formatAyahEndSymbol,
  fitMushafLines,
} from './mushaf-layout.js';

const BASMALAH_TEXT = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ';

export function renderBacaMushaf({
  pageData,
  profileId = 1,
  initialResumeVerseKey = null,
  initialBlindMode = 0, // 0 = terbuka, 1 = pancingan kata pertama, 2 = tutup penuh
  boardEl,
  progressTextEl,
  progressFillEl,
  murottalBtnEl,
  onNavigatePage,
  onHomeClick,
  onBlindModeChange,
  onMarkRead,
  onTestMemory,
  onMurojaahReview,
  onAudioBookmarkSaved,
  onOpenOfflineAudio,
  surahsMetaMap = null,
}) {
  stopVerseAudio();
  boardEl.replaceChildren();

  const isSingleSurah = Boolean(pageData.active_surah_id);
  const juzLabel = pageData.juz_number
    ? pageData.pojok_number
      ? `Juz ${pageData.juz_number} · Pojok ${pageData.pojok_number}/${pageData.pojok_total || 20}`
      : `Juz ${pageData.juz_number}`
    : '';
  const partLabel =
    isSingleSurah && pageData.surah_parts_total > 1
      ? ` · Bag ${pageData.surah_part}/${pageData.surah_parts_total}`
      : '';
  progressTextEl.textContent = juzLabel
    ? `${juzLabel} · Hal ${pageData.page_number}${partLabel}`
    : `Hal ${pageData.page_number} / 604`;
  if (isSingleSurah && pageData.surah_parts_total > 0) {
    progressFillEl.style.width = `${Math.round(
      (pageData.surah_part / pageData.surah_parts_total) * 100
    )}%`;
  } else {
    progressFillEl.style.width = `${Math.round((pageData.page_number / 604) * 100)}%`;
  }

  let showTranslation = false;
  const verses = pageData.verses || [];
  const verseIndexMap = new Map(verses.map((v, i) => [v.verse_key, i]));
  const verseElementsMap = new Map();

  const highlightActiveVerse = (activeKey) => {
    for (const [vKey, elsList] of verseElementsMap.entries()) {
      const isActive = vKey === activeKey;
      for (const el of elsList) el.classList.toggle('verse-reciting', isActive);
      if (isActive && elsList[0]) {
        elsList[0].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
    if (activeKey && verseIndexMap.has(activeKey)) {
      const v = verses[verseIndexMap.get(activeKey)];
      if (v) {
        saveLastPlayedAudio(profileId, {
          pageNumber: pageData.page_number,
          verseKey: v.verse_key,
          surahName: v.surah_name,
          verseNumber: v.verse_number,
          surahId: pageData.active_surah_id || null,
          mode: 'baca',
        });
        resumeAudioBtn.textContent = `⏯ Lanjut ${v.surah_name} : ${v.verse_number}`;
        resumeAudioBtn.dataset.resumeKey = v.verse_key;
        resumeAudioBtn.hidden = false;
        onAudioBookmarkSaved?.();
      }
    }
  };

  const trackVerseEl = (verseKey, el) => {
    if (!verseElementsMap.has(verseKey)) verseElementsMap.set(verseKey, []);
    verseElementsMap.get(verseKey).push(el);
  };

  // Reader Action Bar
  const actionBar = document.createElement('div');
  actionBar.className = 'baca-toolbar';

  const autoPlayBtn = document.createElement('button');
  autoPlayBtn.type = 'button';
  autoPlayBtn.className = 'btn-audio-play';
  autoPlayBtn.textContent = '▶ Putar Berurutan';
  autoPlayBtn.dataset.playingLabel = '⏸ Jeda Audio';

  const stopPlayBtn = document.createElement('button');
  stopPlayBtn.type = 'button';
  stopPlayBtn.className = 'btn-audio-stop';
  stopPlayBtn.textContent = '⏹ Stop Audio';
  stopPlayBtn.disabled = true;
  stopPlayBtn.addEventListener('click', () => stopVerseAudio());

  const surahIdsOnPage = [...new Set(verses.map((v) => v.chapter_id))];
  const offlineDownloadBtn = document.createElement('button');
  offlineDownloadBtn.type = 'button';
  offlineDownloadBtn.id = 'btn-baca-download-audio';
  offlineDownloadBtn.className = 'btn-qari-pill';

  const syncOfflineBtnLabel = () => {
    if (!surahsMetaMap || surahIdsOnPage.length === 0) {
      offlineDownloadBtn.textContent = '⬇️ Unduh Audio';
      return;
    }
    let allCached = true;
    for (const sid of surahIdsOnPage) {
      const meta = surahsMetaMap.get(sid);
      const count = meta?.verses_count || 0;
      const st = getSurahAudioCacheStatus(sid, count);
      if (!st.isComplete) {
        allCached = false;
        break;
      }
    }
    offlineDownloadBtn.textContent = allCached ? '✅ Audio Offline' : '⬇️ Unduh Audio';
  };
  syncOfflineBtnLabel();
  offlineDownloadBtn.addEventListener('click', () => {
    const firstSurah = surahsMetaMap?.get(surahIdsOnPage[0]);
    onOpenOfflineAudio?.(firstSurah?.name_simple || '');
  });

  const savedAudio = getLastPlayedAudio(profileId);
  const hasSavedOnPage =
    savedAudio && savedAudio.pageNumber === pageData.page_number && verseIndexMap.has(savedAudio.verseKey);

  const resumeAudioBtn = document.createElement('button');
  resumeAudioBtn.type = 'button';
  resumeAudioBtn.id = 'btn-baca-resume-audio';
  resumeAudioBtn.className = 'btn-qari-pill';
  resumeAudioBtn.hidden = !hasSavedOnPage;
  if (hasSavedOnPage) {
    resumeAudioBtn.textContent = `⏯ Lanjut ${savedAudio.surahName} : ${savedAudio.verseNumber}`;
    resumeAudioBtn.dataset.resumeKey = savedAudio.verseKey;
  }
  resumeAudioBtn.addEventListener('click', () => {
    const key = resumeAudioBtn.dataset.resumeKey;
    const startIdx = key && verseIndexMap.has(key) ? verseIndexMap.get(key) : 0;
    toggleVersePlaylist(verses, startIdx, autoPlayBtn, highlightActiveVerse);
  });

  boardEl._unsubPlayback?.();
  boardEl._unsubPlayback = onPlaybackStateChange((playing) => {
    if (document.body.contains(stopPlayBtn)) {
      stopPlayBtn.disabled = !playing;
    }
  });

  boardEl._unsubPlaylist?.();
  boardEl._unsubPlaylist = onPlaylistStateChange((snap) => {
    if (!document.body.contains(autoPlayBtn)) return;
    if (snap.status === 'playing') {
      autoPlayBtn.textContent = '⏸ Jeda Audio';
      autoPlayBtn.classList.add('playing');
      stopPlayBtn.disabled = false;
    } else if (snap.status === 'paused') {
      autoPlayBtn.textContent = '▶ Lanjutkan';
      autoPlayBtn.classList.remove('playing');
      stopPlayBtn.disabled = false;
    } else {
      autoPlayBtn.textContent = '▶ Putar Berurutan';
      autoPlayBtn.classList.remove('playing');
      stopPlayBtn.disabled = true;
    }
    syncOfflineBtnLabel();
  });
  boardEl._refreshOfflineBadge = syncOfflineBtnLabel;

  const transToggleBtn = document.createElement('button');
  transToggleBtn.type = 'button';
  transToggleBtn.className = 'btn-back-compact';
  transToggleBtn.textContent = '📖 Tampilkan Terjemahan';

  const markReadBtn = document.createElement('button');
  markReadBtn.type = 'button';
  markReadBtn.className = 'btn-secondary-pill';
  markReadBtn.textContent = '✓ Tandai Selesai Dibaca';

  const testMemoryBtn = document.createElement('button');
  testMemoryBtn.type = 'button';
  testMemoryBtn.className = 'btn-primary-pill';
  testMemoryBtn.textContent = '🎯 Uji Hafalan Halaman Ini';

  let blindMode = [1, 2].includes(Number(initialBlindMode)) ? Number(initialBlindMode) : 0;
  const wordSpans = [];

  const blindToggleBtn = document.createElement('button');
  blindToggleBtn.type = 'button';
  blindToggleBtn.id = 'btn-murojaah-blind';
  blindToggleBtn.className = 'btn-murojaah-blind';

  const syncBlindUI = () => {
    const labels = [
      '🙈 Tutup Ayat (Muroja\'ah)',
      '👁️ Mode: Awal Ayat · Ketuk Ubah',
      '🔒 Mode: Tutup Penuh · Ketuk Buka',
    ];
    blindToggleBtn.textContent = labels[blindMode];
    blindToggleBtn.classList.toggle('active', blindMode > 0);
    paper.classList.toggle('paper-murojaah-blind', blindMode > 0);
    for (const sp of wordSpans) {
      const pos = Number(sp.dataset.tokenPos || 1);
      const shouldHide = blindMode === 2 || (blindMode === 1 && pos > 1);
      sp.classList.toggle('word-murojaah-hidden', shouldHide);
      if (!shouldHide) sp.classList.remove('word-murojaah-peek');
    }
    murojaahEvalBar.hidden = blindMode === 0;
  };

  blindToggleBtn.addEventListener('click', () => {
    blindMode = (blindMode + 1) % 3;
    syncBlindUI();
    onBlindModeChange?.(blindMode);
  });

  actionBar.appendChild(autoPlayBtn);
  actionBar.appendChild(stopPlayBtn);
  actionBar.appendChild(resumeAudioBtn);
  actionBar.appendChild(offlineDownloadBtn);
  actionBar.appendChild(blindToggleBtn);
  actionBar.appendChild(transToggleBtn);
  actionBar.appendChild(markReadBtn);
  actionBar.appendChild(testMemoryBtn);

  // Full Madinah Mushaf Paper (Font & 15-Line Quran.com Layout)
  const paper = document.createElement('div');
  paper.className = 'mushaf-paper mushaf-qurancom';

  const surahMap = new Map((pageData.surahs || []).map((s) => [s.id, s]));
  const renderedHeaders = new Set();

  for (const line of pageData.lines || []) {
    for (const token of line.tokens) {
      if (
        token.char_type === 'word' &&
        token.verse_number === 1 &&
        token.position === 1 &&
        !renderedHeaders.has(token.chapter_id)
      ) {
        renderedHeaders.add(token.chapter_id);
        const surahInfo = surahMap.get(token.chapter_id);
        const banner = document.createElement('div');
        banner.className = 'surah-banner surah-banner--qurancom';
        banner.setAttribute('dir', 'rtl');
        banner.setAttribute('lang', 'ar');
        banner.textContent = `سُورَةُ ${surahInfo?.name_arabic || ''}`;
        paper.appendChild(banner);

        if (surahInfo?.bismillah_pre && surahInfo.id !== 1 && surahInfo.id !== 9) {
          const basmalah = document.createElement('div');
          basmalah.className = 'basmalah-line basmalah-line--qurancom';
          basmalah.setAttribute('dir', 'rtl');
          basmalah.setAttribute('lang', 'ar');
          basmalah.textContent = BASMALAH_TEXT;
          paper.appendChild(basmalah);
        }
      }
    }

    const tokens = line.tokens || [];
    const centerAlign = isCenterAlignedMushafLine(pageData.page_number, line.line_number, {
      isSingleSurah,
      tokenCount: tokens.length,
    });
    const isDense = tokens.length >= 11;

    const lineEl = document.createElement('div');
    lineEl.className = `mushaf-line ${
      centerAlign ? 'mushaf-line--centered' : 'mushaf-line--justified'
    }${isDense ? ' mushaf-line--dense' : ''}`;
    lineEl.setAttribute('lang', 'ar');

    for (const token of tokens) {
      if (token.char_type === 'word') {
        const span = document.createElement('span');
        span.className = 'word-slot filled word-qurancom';
        span.textContent = token.text_uthmani;
        span.dataset.tokenPos = String(token.position || 1);
        span.addEventListener('click', () => {
          if (blindMode > 0 && span.classList.contains('word-murojaah-hidden')) {
            span.classList.toggle('word-murojaah-peek');
          }
        });
        wordSpans.push(span);
        trackVerseEl(token.verse_key, span);
        lineEl.appendChild(span);
      } else {
        const markerBtn = document.createElement('button');
        markerBtn.type = 'button';
        markerBtn.className = 'ayah-marker ayah-marker-btn ayah-marker-btn--qurancom';
        markerBtn.textContent = formatAyahEndSymbol(token.text_uthmani);
        markerBtn.title = `Putar berurutan mulai ayat ${token.verse_number}`;
        trackVerseEl(token.verse_key, markerBtn);
        markerBtn.addEventListener('click', () => {
          const startIdx = verseIndexMap.get(token.verse_key) || 0;
          toggleVersePlaylist(verses, startIdx, autoPlayBtn, highlightActiveVerse);
        });
        lineEl.appendChild(markerBtn);
      }
    }

    paper.appendChild(lineEl);
  }

  // Translation Drawer
  const transBox = document.createElement('div');
  transBox.className = 'baca-translations';
  transBox.hidden = true;

  verses.forEach((v, idx) => {
    const row = document.createElement('div');
    row.className = 'baca-trans-row';
    trackVerseEl(v.verse_key, row);

    const head = document.createElement('div');
    head.className = 'baca-trans-head';
    const label = document.createElement('strong');
    label.textContent = `${v.surah_name} : ${v.verse_number}`;
    const play = document.createElement('button');
    play.type = 'button';
    play.className = 'btn-audio-play';
    play.textContent = '▶ Putar Mulai Sini';
    play.addEventListener('click', () =>
      toggleVersePlaylist(verses, idx, autoPlayBtn, highlightActiveVerse)
    );
    head.appendChild(label);
    head.appendChild(play);

    const text = document.createElement('p');
    text.textContent = v.translation_id;

    row.appendChild(head);
    row.appendChild(text);
    transBox.appendChild(row);
  });

  // Page Navigation Footer
  const navRow = document.createElement('div');
  navRow.className = 'baca-nav-row';

  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.className = 'btn-back';
  prevBtn.textContent = pageData.prev_page
    ? `← Hal ${pageData.prev_page}`
    : isSingleSurah
      ? 'Awal Surat'
      : 'Awal Mushaf';
  prevBtn.disabled = !pageData.prev_page;
  prevBtn.addEventListener('click', () => {
    if (pageData.prev_page) onNavigatePage(pageData.prev_page, blindMode);
  });

  const homeNavBtn = document.createElement('button');
  homeNavBtn.type = 'button';
  homeNavBtn.className = 'btn-home-pill';
  homeNavBtn.textContent = '🏠 Home';
  homeNavBtn.addEventListener('click', () => onHomeClick?.());

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'btn-primary-pill';
  nextBtn.textContent = pageData.next_page
    ? `Hal ${pageData.next_page} →`
    : isSingleSurah
      ? 'Akhir Surat'
      : 'Akhir Mushaf';
  nextBtn.disabled = !pageData.next_page;
  nextBtn.addEventListener('click', () => {
    if (pageData.next_page) onNavigatePage(pageData.next_page, blindMode);
  });

  navRow.appendChild(prevBtn);
  navRow.appendChild(homeNavBtn);
  navRow.appendChild(nextBtn);

  autoPlayBtn.addEventListener('click', () => {
    if (autoPlayBtn.textContent === '▶ Lanjutkan') {
      togglePlaylistPlayPause();
      return;
    }
    toggleVersePlaylist(verses, 0, autoPlayBtn, highlightActiveVerse);
  });

  transToggleBtn.addEventListener('click', () => {
    showTranslation = !showTranslation;
    transBox.hidden = !showTranslation;
    transToggleBtn.textContent = showTranslation
      ? '🙈 Sembunyikan Terjemahan'
      : '📖 Tampilkan Terjemahan';
  });

  markReadBtn.addEventListener('click', async () => {
    markReadBtn.disabled = true;
    await onMarkRead();
    markReadBtn.textContent = '✓ Tercatat Dibaca!';
  });

  testMemoryBtn.addEventListener('click', onTestMemory);

  murottalBtnEl.onclick = () =>
    toggleVersePlaylist(verses, 0, murottalBtnEl, highlightActiveVerse);

  // Muroja'ah Self-Evaluation Bar (muncul saat Mode Tutup Ayat aktif)
  const murojaahEvalBar = document.createElement('div');
  murojaahEvalBar.className = 'murojaah-eval-bar';
  murojaahEvalBar.hidden = blindMode === 0;

  const evalInfo = document.createElement('div');
  evalInfo.className = 'murojaah-eval-info';
  const evalTitle = document.createElement('strong');
  evalTitle.textContent = '🙈 Mode Muroja\'ah Tutup Ayat Aktif';
  const evalSub = document.createElement('span');
  evalSub.textContent = 'Ketuk kata mana saja untuk mengintip sebentar, lalu catat hasil hafalanmu:';
  evalInfo.appendChild(evalTitle);
  evalInfo.appendChild(evalSub);

  const evalActions = document.createElement('div');
  evalActions.className = 'murojaah-eval-actions';

  const btnEvalWeak = document.createElement('button');
  btnEvalWeak.type = 'button';
  btnEvalWeak.className = 'btn-eval-weak';
  btnEvalWeak.textContent = '🔁 Perlu Diulang';

  const btnEvalPass = document.createElement('button');
  btnEvalPass.type = 'button';
  btnEvalPass.className = 'btn-eval-pass';
  btnEvalPass.textContent = '✅ Lancar! Catat Muroja\'ah';

  const surahIdsOnView = [...new Set(verses.map((v) => v.chapter_id))];
  btnEvalWeak.addEventListener('click', () => {
    btnEvalWeak.disabled = true;
    btnEvalPass.disabled = false;
    btnEvalWeak.textContent = '✓ Tercatat Perlu Diulang';
    onMurojaahReview?.({ passed: false, surahIds: surahIdsOnView });
  });

  btnEvalPass.addEventListener('click', () => {
    btnEvalPass.disabled = true;
    btnEvalWeak.disabled = false;
    btnEvalPass.textContent = '🌟 Tercatat Lancar!';
    onMurojaahReview?.({ passed: true, surahIds: surahIdsOnView });
  });

  evalActions.appendChild(btnEvalWeak);
  evalActions.appendChild(btnEvalPass);
  murojaahEvalBar.appendChild(evalInfo);
  murojaahEvalBar.appendChild(evalActions);

  boardEl.appendChild(actionBar);
  boardEl.appendChild(paper);
  boardEl.appendChild(murojaahEvalBar);
  boardEl.appendChild(transBox);
  boardEl.appendChild(navRow);

  syncBlindUI();

  const scheduleFit = () => requestAnimationFrame(() => fitMushafLines(paper));
  window.__mushafRefitLines = scheduleFit;
  scheduleFit();
  document.fonts?.ready?.then(scheduleFit).catch(() => {});
  if (typeof ResizeObserver !== 'undefined') {
    boardEl._mushafResizeObserver?.disconnect();
    boardEl._mushafResizeObserver = new ResizeObserver(scheduleFit);
    boardEl._mushafResizeObserver.observe(paper);
  }

  if (initialResumeVerseKey && verseIndexMap.has(initialResumeVerseKey)) {
    const idx = verseIndexMap.get(initialResumeVerseKey);
    toggleVersePlaylist(verses, idx, autoPlayBtn, highlightActiveVerse);
  }
}
