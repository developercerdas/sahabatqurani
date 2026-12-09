import { playSfx, playQuickAudio, speakPraise, speakCorrection, toggleVerseAudio, stopVerseAudio } from './audio.js';
import { showFriendlyCoach } from './coach.js';
import { attachTileDrag } from './drag.js';
import { isCenterAlignedMushafLine, formatAyahEndSymbol } from './mushaf-layout.js';

const BASMALAH_TEXT = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ';

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function resolveWordAudio(url) {
  if (!url) return null;
  return url.startsWith('http') ? url : `https://audio.qurancdn.com/${url}`;
}

export function startAyatGame({
  pageData,
  level,
  boardEl,
  trayEl,
  promptEl,
  progressTextEl,
  progressFillEl,
  scoreChipEl,
  scorePopEl,
  hintBtnEl,
  hintBadgeEl,
  murottalBtnEl,
  onComplete,
}) {
  stopVerseAudio();
  boardEl.replaceChildren();
  trayEl.replaceChildren();
  const sessionEpoch = (Number(boardEl.dataset.sessionEpoch) || 0) + 1;
  boardEl.dataset.sessionEpoch = String(sessionEpoch);

  const sequence = [];
  const slotEls = new Map();
  const surahMap = new Map((pageData.surahs || []).map((s) => [s.id, s]));
  const verseAudioMap = new Map((pageData.verses || []).map((v) => [v.verse_key, v.audio_url]));

  const renderedSurahHeaders = new Set();

  for (const line of pageData.lines || []) {
    // Check if any token in this line starts verse 1 of a surah
    for (const token of line.tokens) {
      if (
        token.char_type === 'word' &&
        token.verse_number === 1 &&
        token.position === 1 &&
        !renderedSurahHeaders.has(token.chapter_id)
      ) {
        renderedSurahHeaders.add(token.chapter_id);
        const surahInfo = surahMap.get(token.chapter_id);
        const banner = document.createElement('div');
        banner.className = 'surah-banner';
        banner.setAttribute('dir', 'rtl');
        banner.setAttribute('lang', 'ar');
        banner.textContent = `سورة ${surahInfo?.name_arabic || ''}`;
        boardEl.appendChild(banner);

        if (surahInfo?.bismillah_pre && surahInfo.id !== 1 && surahInfo.id !== 9) {
          const basmalah = document.createElement('div');
          basmalah.className = 'basmalah-line';
          basmalah.setAttribute('dir', 'rtl');
          basmalah.setAttribute('lang', 'ar');
          basmalah.textContent = BASMALAH_TEXT;
          boardEl.appendChild(basmalah);
        }
      }
    }

    const tokens = line.tokens || [];
    const isSingleSurah = Boolean(pageData.active_surah_id);
    const centerAlign = isCenterAlignedMushafLine(pageData.page_number, line.line_number, {
      isSingleSurah,
      tokenCount: tokens.length,
    });
    const lineEl = document.createElement('div');
    lineEl.className = `mushaf-line mushaf-line--game ${
      centerAlign ? 'mushaf-line--centered' : ''
    }`;
    lineEl.setAttribute('lang', 'ar');

    for (const token of tokens) {
      if (token.char_type === 'word') {
        const idx = sequence.length;
        sequence.push(token);

        const span = document.createElement('span');
        span.className = `word-slot ${level === 1 ? 'shadow' : 'blank'}`;
        span.textContent = token.text_uthmani;
        span.dataset.index = String(idx);
        slotEls.set(idx, span);
        lineEl.appendChild(span);
      } else {
        const marker = document.createElement('span');
        marker.className = 'ayah-marker ayah-marker--qurancom';
        marker.textContent = formatAyahEndSymbol(token.text_uthmani);
        lineEl.appendChild(marker);
      }
    }

    boardEl.appendChild(lineEl);
  }

  const BASE_WORD_POINT = level === 2 ? 15 : 10;
  const MAX_MULTIPLIER = 5;
  const FIX_POINT = 5;

  let cursor = 0;
  let mistakes = 0;
  let wordMistakes = 0;
  let hintsUsed = 0;
  let combo = 0;
  let bestCombo = 0;
  let score = 0;
  let basePoints = 0;
  let bonusPoints = 0;
  let hintHighlighted = false;
  let locked = false;
  let scorePopTimer = null;

  const spawnWordScoreFloat = (slotEl, gainResult) => {
    if (!boardEl || !slotEl || !gainResult || !gainResult.gained) return;
    const boardRect = boardEl.getBoundingClientRect();
    const slotRect = slotEl.getBoundingClientRect();
    if (!boardRect.width || !slotRect.width) return;

    const pop = document.createElement('span');
    pop.className = `mushaf-score-float${
      gainResult.milestoneBonus > 0
        ? ' is-bonus'
        : gainResult.multiplier >= 2
          ? ' is-combo'
          : ''
    }`;
    pop.setAttribute('aria-hidden', 'true');
    if (gainResult.milestoneBonus > 0) {
      pop.textContent = `🎁 +${gainResult.gained} (${gainResult.streak}×)`;
    } else if (gainResult.multiplier >= 2) {
      pop.textContent = `+${gainResult.gained} 🔥${gainResult.multiplier}×`;
    } else {
      pop.textContent = `+${gainResult.gained}`;
    }

    const centerX = slotRect.left - boardRect.left + slotRect.width / 2;
    const clampedX = Math.max(42, Math.min(boardRect.width - 42, centerX));
    const topY = Math.max(14, slotRect.top - boardRect.top + 2);
    pop.style.left = `${clampedX}px`;
    pop.style.top = `${topY}px`;
    boardEl.appendChild(pop);

    setTimeout(() => {
      if (pop.isConnected) pop.remove();
    }, 980);
  };

  const awardCorrectWord = ({ wasFixingWrong }) => {
    if (wasFixingWrong) {
      combo = 0;
      score += FIX_POINT;
      basePoints += FIX_POINT;
      return { gained: FIX_POINT, multiplier: 1, milestoneBonus: 0, streak: 0, wasFix: true };
    }
    combo += 1;
    bestCombo = Math.max(bestCombo, combo);
    const multiplier = Math.min(MAX_MULTIPLIER, combo);
    const multipliedPoints = BASE_WORD_POINT * multiplier;
    const milestoneBonus = combo >= 5 && combo % 5 === 0 ? combo * 5 : 0;
    const gained = multipliedPoints + milestoneBonus;
    score += gained;
    basePoints += BASE_WORD_POINT;
    bonusPoints += gained - BASE_WORD_POINT;
    return { gained, multiplier, milestoneBonus, streak: combo, wasFix: false };
  };

  const updateScoreUI = (gainResult = null) => {
    const multiplier = Math.min(MAX_MULTIPLIER, Math.max(1, combo));
    if (scoreChipEl) {
      scoreChipEl.hidden = false;
      const comboSuffix =
        combo >= 5
          ? ` · 🔥 ${multiplier}× (${combo} beruntun)`
          : combo >= 2
            ? ` · 🔥 ${multiplier}×`
            : '';
      scoreChipEl.textContent = `💎 ${score.toLocaleString('id-ID')}${comboSuffix}`;
      scoreChipEl.classList.toggle('score-chip-boost', combo >= 2);
      if (gainResult && gainResult.gained > 0) {
        scoreChipEl.classList.remove('score-chip-pop');
        void scoreChipEl.offsetWidth;
        scoreChipEl.classList.add('score-chip-pop');
      }
    }
    if (scorePopEl) {
      if (scorePopTimer) {
        clearTimeout(scorePopTimer);
        scorePopTimer = null;
      }
      if (gainResult && gainResult.gained === 0) {
        scorePopEl.hidden = false;
        scorePopEl.className = 'tray-score-pop tray-score-reset';
        scorePopEl.textContent = 'Kombo reset';
        scorePopTimer = setTimeout(() => {
          if (boardEl.dataset.sessionEpoch === String(sessionEpoch)) {
            scorePopEl.hidden = true;
          }
        }, 950);
      } else {
        scorePopEl.hidden = true;
      }
    }
  };

  const updateProgress = () => {
    const total = sequence.length;
    progressTextEl.textContent = `${cursor}/${total} kata`;
    const pct = total ? Math.round((cursor / total) * 100) : 100;
    progressFillEl.style.width = `${pct}%`;
    hintBadgeEl.textContent = String(hintsUsed);
  };

  const renderTray = () => {
    trayEl.replaceChildren();
    promptEl.classList.remove('coach-active');
    if (cursor >= sequence.length) return;

    const currentToken = sequence[cursor];
    const nextMultiplier = Math.min(MAX_MULTIPLIER, combo + 1);
    const comboNote =
      combo >= 2
        ? ` · 🔥 Kelipatan ${Math.min(MAX_MULTIPLIER, combo)}× (${combo} benar beruntun, berikutnya +${BASE_WORD_POINT * nextMultiplier} poin!)`
        : '';
    promptEl.textContent = `Seret atau ketuk kata berikutnya (Ayat ${currentToken.verse_number})${comboNote}`;

    // Mark current slot
    for (const [idx, el] of slotEls.entries()) {
      el.classList.toggle('current', idx === cursor);
      if (idx !== cursor) el.classList.remove('slot-needs-fix');
    }
    const activeSlot = slotEls.get(cursor);
    if (activeSlot) {
      activeSlot.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }

    // Build window of up to 8 unique text tiles starting from cursor
    const seenTexts = new Set();
    const candidateTokens = [];
    for (let i = cursor; i < sequence.length && candidateTokens.length < 8; i++) {
      const t = sequence[i];
      if (!seenTexts.has(t.text_uthmani)) {
        seenTexts.add(t.text_uthmani);
        candidateTokens.push(t);
      }
    }
    // If near the end of page and fewer than 4 choices, pull a couple earlier words as distractors
    for (let i = cursor - 1; i >= 0 && candidateTokens.length < Math.min(6, sequence.length); i--) {
      const t = sequence[i];
      if (!seenTexts.has(t.text_uthmani)) {
        seenTexts.add(t.text_uthmani);
        candidateTokens.push(t);
      }
    }

    const tiles = shuffleArray(candidateTokens);
    for (const tileToken of tiles) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tile-btn arab-tile';
      btn.setAttribute('dir', 'rtl');
      btn.setAttribute('lang', 'ar');
      btn.textContent = tileToken.text_uthmani;

      if (hintHighlighted && tileToken.text_uthmani === currentToken.text_uthmani) {
        btn.classList.add('hint-glow');
      }

      const handleSelectWord = () => {
        if (locked || btn.disabled) return;

        if (tileToken.text_uthmani === currentToken.text_uthmani) {
          const isPageDone = cursor + 1 >= sequence.length;
          const wasFixingWrong = wordMistakes > 0;
          const nextToken = sequence[cursor + 1];
          const isEndOfVerse = !nextToken || nextToken.verse_key !== currentToken.verse_key;
          const verseAudio = verseAudioMap.get(currentToken.verse_key);
          const wordAudio = resolveWordAudio(currentToken.audio_url);
          const targetAudio = isEndOfVerse ? (verseAudio || wordAudio) : (wordAudio || verseAudio);

          const slot = slotEls.get(cursor);
          if (slot) {
            slot.classList.remove('shadow', 'blank', 'current', 'slot-needs-fix');
            slot.classList.add('filled');
          }

          if (isPageDone) {
            const gainResult = awardCorrectWord({ wasFixingWrong });
            cursor++;
            wordMistakes = 0;
            hintHighlighted = false;
            updateProgress();
            updateScoreUI(gainResult);
            spawnWordScoreFloat(slot, gainResult);
            stopVerseAudio();
            playSfx('win');
            speakPraise(null);
            const stars =
              mistakes <= 2 && hintsUsed <= 1 ? 3 : mistakes <= 6 && hintsUsed <= 3 ? 2 : 1;
            onComplete({
              stars,
              mistakes,
              hintsUsed,
              points: score,
              basePoints,
              bonusPoints,
              bestCombo,
            });
            return;
          }

          playSfx('correct');

          // Bila baru membetulkan kata yang salah, tunggu bacaan pembetulan selesai sebelum lanjut ke kata/ayat berikutnya
          if (wasFixingWrong) {
            const gainResult = awardCorrectWord({ wasFixingWrong: true });
            updateScoreUI(gainResult);
            spawnWordScoreFloat(slot, gainResult);
            locked = true;
            slot?.classList.add('fix-confirmed');
            for (const tileBtn of trayEl.querySelectorAll('.tile-btn')) {
              tileBtn.disabled = true;
            }
            promptEl.classList.remove('coach-active');
            promptEl.textContent = `✅ Bagus! Ayat ${currentToken.verse_number} dibetulkan (+${gainResult.gained} poin), dengarkan...`;

            let advanced = false;
            const safetyTimer = setTimeout(
              () => advanceAfterFix(),
              isEndOfVerse ? 4200 : 2200
            );
            function advanceAfterFix() {
              if (advanced || boardEl.dataset.sessionEpoch !== String(sessionEpoch)) return;
              advanced = true;
              clearTimeout(safetyTimer);
              locked = false;
              slot?.classList.remove('fix-confirmed');
              cursor++;
              wordMistakes = 0;
              combo = 0;
              hintHighlighted = false;
              updateProgress();
              updateScoreUI();
              renderTray();
            }

            playQuickAudio(targetAudio, 220, advanceAfterFix);
            return;
          }

          const gainResult = awardCorrectWord({ wasFixingWrong: false });
          let praiseShown = null;
          if (isEndOfVerse || gainResult.streak % 5 === 0) {
            praiseShown = speakPraise(targetAudio);
          } else {
            // Wait 260ms after chime so SFX and Arabic recitation never overlap
            playQuickAudio(targetAudio, 260);
          }

          cursor++;
          wordMistakes = 0;
          hintHighlighted = false;
          updateProgress();
          updateScoreUI(gainResult);
          spawnWordScoreFloat(slot, gainResult);
          renderTray();
          if (gainResult.milestoneBonus > 0) {
            promptEl.textContent = `🎁 BONUS KELIPATAN ${gainResult.streak}×! +${gainResult.gained} poin · Lanjut Ayat ${sequence[cursor].verse_number}`;
          } else if (gainResult.multiplier >= 2) {
            promptEl.textContent = `🔥 Kelipatan ${gainResult.multiplier}× (+${gainResult.gained} poin)${praiseShown ? ` · ${praiseShown}` : ''} · Lanjut Ayat ${sequence[cursor].verse_number}`;
          } else if (praiseShown) {
            promptEl.textContent = `🎉 ${praiseShown} (+${gainResult.gained} poin) · Lanjut Ayat ${sequence[cursor].verse_number}`;
          }
        } else {
          mistakes++;
          wordMistakes++;
          const hadCombo = combo >= 2;
          combo = 0;
          updateScoreUI(hadCombo ? { gained: 0 } : null);
          hintHighlighted = true;
          playSfx('wrong');
          btn.disabled = true;
          btn.classList.remove('wrong-shake');
          void btn.offsetWidth;
          btn.classList.add('wrong-shake', 'eliminated-wrong');

          const activeWordSlot = slotEls.get(cursor);
          activeWordSlot?.classList.add('slot-needs-fix');

          // Highlight the correct word tile and show interactive friendly coach
          for (const tileBtn of trayEl.querySelectorAll('.tile-btn')) {
            if (tileBtn.textContent === currentToken.text_uthmani) {
              tileBtn.classList.add('hint-glow');
            }
          }

          const verseAudio = verseAudioMap.get(currentToken.verse_key);
          const wordAudio = resolveWordAudio(currentToken.audio_url);
          const correctAudio =
            wordMistakes >= 2 ? (verseAudio || wordAudio) : (wordAudio || verseAudio);

          showFriendlyCoach({
            containerEl: promptEl,
            buddy: '🦉',
            message: `Betulkan dulu Ayat ${currentToken.verse_number}! Ketuk atau seret:`,
            chipText: currentToken.text_uthmani,
            isArabic: true,
            audioUrl: correctAudio,
          });
          speakCorrection('Hampir betul, betulkan dulu kata ini', correctAudio);
        }
      };

      attachTileDrag({
        btn,
        dropTargetEl: boardEl,
        text: tileToken.text_uthmani,
        isArabic: true,
        onDrop: handleSelectWord,
      });

      trayEl.appendChild(btn);
    }
  };

  hintBtnEl.onclick = () => {
    if (locked || cursor >= sequence.length) return;
    playSfx('hint');
    hintsUsed++;

    // Jangan lewati kata yang sedang salah — wajib dibetulkan dulu sampai benar!
    if (wordMistakes > 0) {
      hintHighlighted = true;
      updateProgress();
      const currentToken = sequence[cursor];
      const verseAudio = verseAudioMap.get(currentToken.verse_key);
      const wordAudio = resolveWordAudio(currentToken.audio_url);
      const correctAudio = wordAudio || verseAudio;
      for (const tileBtn of trayEl.querySelectorAll('.tile-btn')) {
        if (tileBtn.textContent === currentToken.text_uthmani) {
          tileBtn.classList.add('hint-glow');
        }
      }
      if (correctAudio) playQuickAudio(correctAudio, 180);
      return;
    }

    if (!hintHighlighted) {
      hintHighlighted = true;
      updateProgress();
      renderTray();
    } else {
      // Second press fills the current word automatically
      const slot = slotEls.get(cursor);
      if (slot) {
        slot.classList.remove('shadow', 'blank', 'current', 'slot-needs-fix');
        slot.classList.add('filled');
      }
      cursor++;
      wordMistakes = 0;
      const hadCombo = combo >= 2;
      combo = 0;
      hintHighlighted = false;
      updateProgress();
      updateScoreUI(hadCombo ? { gained: 0 } : null);
      if (cursor >= sequence.length) {
        stopVerseAudio();
        playSfx('win');
        const stars =
          mistakes <= 2 && hintsUsed <= 1 ? 3 : mistakes <= 6 && hintsUsed <= 3 ? 2 : 1;
        onComplete({
          stars,
          mistakes,
          hintsUsed,
          points: score,
          basePoints,
          bonusPoints,
          bestCombo,
        });
      } else {
        renderTray();
      }
    }
  };

  murottalBtnEl.onclick = () => {
    const activeToken = sequence[Math.min(cursor, sequence.length - 1)];
    if (!activeToken) return;
    const audioUrl = verseAudioMap.get(activeToken.verse_key);
    toggleVerseAudio(audioUrl, murottalBtnEl);
  };

  updateProgress();
  updateScoreUI();
  renderTray();
}
