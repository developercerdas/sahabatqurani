import { playSfx, speakPraise, speakCorrection, toggleVerseAudio, stopVerseAudio } from './audio.js';
import { showFriendlyCoach } from './coach.js';
import { attachTileDrag } from './drag.js';

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Split Indonesian verse translation into 4-7 balanced, readable phrase chunks (never tiny 2-word fragments on long verses)
function chunkTranslation(text) {
  const rawWords = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (rawWords.length <= 6) return rawWords;

  const targetChunks = Math.min(7, Math.max(4, Math.ceil(rawWords.length / 5)));
  const chunkSize = Math.ceil(rawWords.length / targetChunks);
  const chunks = [];
  let i = 0;

  while (i < rawWords.length) {
    let end = Math.min(rawWords.length, i + chunkSize);
    // Prefer breaking on natural punctuation (comma/period) within +/-1 word when not at the end
    if (end < rawWords.length) {
      for (let look = Math.max(i + 2, end - 1); look <= Math.min(rawWords.length - 1, end + 1); look++) {
        if (/[,.;:!?]$/.test(rawWords[look - 1])) {
          end = look;
          break;
        }
      }
    }
    chunks.push(rawWords.slice(i, end).join(' '));
    i = end;
  }
  return chunks;
}

export function startArtiGame({
  pageData,
  level,
  boardEl,
  trayEl,
  promptEl,
  progressTextEl,
  progressFillEl,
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

  const verses = pageData.verses || [];
  let verseIdx = 0;
  let mistakes = 0;
  let hintsUsed = 0;
  let combo = 0;

  const updateOverallProgress = () => {
    const total = verses.length;
    progressTextEl.textContent = `Ayat ${Math.min(verseIdx + 1, total)}/${total}`;
    const pct = total ? Math.round((verseIdx / total) * 100) : 100;
    progressFillEl.style.width = `${pct}%`;
    hintBadgeEl.textContent = String(hintsUsed);
  };

  const renderCurrentVerse = () => {
    boardEl.replaceChildren();
    trayEl.replaceChildren();
    promptEl.classList.remove('coach-active');
    updateOverallProgress();

    if (verseIdx >= verses.length) {
      stopVerseAudio();
      playSfx('win');
      const stars =
        mistakes <= 2 && hintsUsed <= 1 ? 3 : mistakes <= 6 && hintsUsed <= 3 ? 2 : 1;
      onComplete({ stars, mistakes, hintsUsed });
      return;
    }

    const verse = verses[verseIdx];
    const chunks = chunkTranslation(verse.translation_id);
    const slotEls = [];
    let cursor = 0;
    let hintHighlighted = false;
    let chunkMistakes = 0;
    let locked = false;

    const card = document.createElement('article');
    card.className = 'arti-verse-card active-verse';

    const top = document.createElement('div');
    top.className = 'arti-verse-top';

    const leftMeta = document.createElement('div');
    leftMeta.className = 'game-meta-actions';

    const verseBadge = document.createElement('span');
    verseBadge.className = 'page-badge';
    verseBadge.textContent = `${verse.surah_name} : ${verse.verse_number}`;

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'btn-audio-play';
    playBtn.textContent = '▶ Putar Ayat';
    playBtn.dataset.playingLabel = '⏹ Stop';
    playBtn.title = `Putar audio ayat ${verse.verse_number}`;
    playBtn.addEventListener('click', () => toggleVerseAudio(verse.audio_url, playBtn));

    leftMeta.appendChild(verseBadge);
    leftMeta.appendChild(playBtn);

    const arab = document.createElement('div');
    arab.className = 'arti-arab';
    arab.setAttribute('lang', 'ar');
    arab.textContent = `${verse.text_uthmani} (${verse.verse_number})`;

    top.appendChild(leftMeta);
    top.appendChild(arab);

    const slotsWrap = document.createElement('div');
    slotsWrap.className = 'arti-slots';

    for (const chunk of chunks) {
      const slot = document.createElement('span');
      slot.className = `arti-slot ${level === 1 ? 'shadow' : 'blank'}`;
      slot.textContent = chunk;
      slotEls.push(slot);
      slotsWrap.appendChild(slot);
    }

    const nextBar = document.createElement('div');
    nextBar.className = 'sambung-next-bar';
    nextBar.style.marginTop = '12px';
    nextBar.hidden = true;

    const nextMsg = document.createElement('strong');
    nextMsg.textContent = `✅ Ayat ${verse.verse_number} selesai!`;

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'btn-primary-pill';
    nextBtn.textContent =
      verseIdx + 1 >= verses.length ? 'Selesai & Lihat Bintang ⭐' : 'Lanjut Ayat Berikutnya →';
    nextBtn.addEventListener('click', () => {
      verseIdx++;
      renderCurrentVerse();
    });

    nextBar.appendChild(nextMsg);
    nextBar.appendChild(nextBtn);

    card.appendChild(top);
    card.appendChild(slotsWrap);
    card.appendChild(nextBar);
    boardEl.appendChild(card);

    const renderTray = () => {
      trayEl.replaceChildren();
      promptEl.classList.remove('coach-active');

      if (cursor >= chunks.length) {
        const praise = speakPraise(verse.audio_url);
        promptEl.textContent = `🎉 ${praise}`;
        nextMsg.textContent = `🎉 ${praise} Ayat ${verse.verse_number} selesai!`;
        nextBar.hidden = false;
        nextBar.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        if (verseIdx + 1 >= verses.length) {
          progressFillEl.style.width = '100%';
        }
        return;
      }

      const targetChunk = chunks[cursor];
      const comboNote = combo >= 3 ? ` · ✨ Lancar ${combo}x!` : '';
      promptEl.textContent = `Susun arti Ayat ${verse.verse_number} (${cursor + 1}/${chunks.length})${comboNote}`;

      slotEls.forEach((el, idx) => el.classList.toggle('current', idx === cursor));

      const remaining = chunks.slice(cursor);
      const shuffled = shuffleArray(remaining);

      for (const chunkText of shuffled) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tile-btn arti-tile';
        btn.textContent = chunkText;

        if (hintHighlighted && chunkText === targetChunk) {
          btn.classList.add('hint-glow');
        }

        const handleSelectChunk = () => {
          if (locked || btn.disabled) return;
          if (chunkText === targetChunk) {
            playSfx('correct');
            const wasFixingWrong = chunkMistakes > 0;
            const slot = slotEls[cursor];
            if (slot) {
              slot.classList.remove('shadow', 'blank', 'current', 'slot-needs-fix');
              slot.classList.add('filled');
            }
            if (wasFixingWrong && cursor + 1 < chunks.length) {
              locked = true;
              slot?.classList.add('fix-confirmed');
              for (const b of trayEl.querySelectorAll('.tile-btn')) b.disabled = true;
              promptEl.classList.remove('coach-active');
              promptEl.textContent = `✅ Bagus! Arti Ayat ${verse.verse_number} sudah dibetulkan...`;
              setTimeout(() => {
                if (boardEl.dataset.sessionEpoch !== String(sessionEpoch)) return;
                locked = false;
                slot?.classList.remove('fix-confirmed');
                cursor++;
                chunkMistakes = 0;
                combo = 1;
                hintHighlighted = false;
                renderTray();
              }, 750);
              return;
            }
            cursor++;
            chunkMistakes = 0;
            combo++;
            hintHighlighted = false;
            renderTray();
            if (cursor < chunks.length && combo % 3 === 0) {
              const midPraise = speakPraise(null);
              promptEl.textContent = `🎉 ${midPraise} (${cursor + 1}/${chunks.length})`;
            }
          } else {
            mistakes++;
            chunkMistakes++;
            combo = 0;
            hintHighlighted = true;
            playSfx('wrong');
            btn.disabled = true;
            btn.classList.remove('wrong-shake');
            void btn.offsetWidth;
            btn.classList.add('wrong-shake', 'eliminated-wrong');
            slotEls[cursor]?.classList.add('slot-needs-fix');

            for (const tileBtn of trayEl.querySelectorAll('.tile-btn')) {
              if (tileBtn.textContent === targetChunk) {
                tileBtn.classList.add('hint-glow');
              }
            }
            showFriendlyCoach({
              containerEl: promptEl,
              buddy: '🌟',
              message: 'Betulkan dulu frasa ini:',
              chipText: targetChunk,
              isArabic: false,
              audioUrl: verse.audio_url,
            });
            speakCorrection('Hampir betul, betulkan dulu yang ini', verse.audio_url);
          }
        };

        attachTileDrag({
          btn,
          dropTargetEl: card,
          text: chunkText,
          isArabic: false,
          onDrop: handleSelectChunk,
        });

        trayEl.appendChild(btn);
      }
    };

    hintBtnEl.onclick = () => {
      if (locked || cursor >= chunks.length) return;
      playSfx('hint');
      hintsUsed++;
      hintBadgeEl.textContent = String(hintsUsed);
      if (chunkMistakes > 0) {
        hintHighlighted = true;
        for (const tileBtn of trayEl.querySelectorAll('.tile-btn')) {
          if (tileBtn.textContent === chunks[cursor]) {
            tileBtn.classList.add('hint-glow');
          }
        }
        return;
      }
      if (!hintHighlighted) {
        hintHighlighted = true;
        renderTray();
      } else {
        const slot = slotEls[cursor];
        if (slot) {
          slot.classList.remove('shadow', 'blank', 'current', 'slot-needs-fix');
          slot.classList.add('filled');
        }
        cursor++;
        chunkMistakes = 0;
        combo = 0;
        hintHighlighted = false;
        renderTray();
      }
    };

    murottalBtnEl.onclick = () => {
      toggleVerseAudio(verse.audio_url, murottalBtnEl);
    };

    renderTray();
  };

  renderCurrentVerse();
}
