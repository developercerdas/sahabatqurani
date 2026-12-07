import { playSfx, speakPraise, speakCorrection, toggleVerseAudio, stopVerseAudio } from './audio.js';
import { showFriendlyCoach } from './coach.js';

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function startSambungGame({
  pageData,
  level,
  boardEl,
  progressTextEl,
  progressFillEl,
  murottalBtnEl,
  onComplete,
}) {
  stopVerseAudio();
  boardEl.replaceChildren();

  const verses = pageData.verses || [];
  const pool = [...verses, ...(pageData.distractors || [])];

  const questions = [];
  for (let i = 0; i < verses.length - 1; i++) {
    questions.push({
      prompt: verses[i],
      answer: verses[i + 1],
    });
  }
  if (questions.length === 0 && verses.length === 1) {
    questions.push({
      prompt: verses[0],
      answer: verses[0],
      singleVerseMode: true,
    });
  }

  let idx = 0;
  let mistakes = 0;
  let hintsUsed = 0;
  let hiddenIndices = new Set();
  let locked = false;

  const updateProgress = () => {
    const total = questions.length;
    progressTextEl.textContent = `${idx}/${total} soal`;
    const pct = total ? Math.round((idx / total) * 100) : 100;
    progressFillEl.style.width = `${pct}%`;
  };

  const advanceNext = () => {
    idx++;
    hiddenIndices = new Set();
    updateProgress();
    if (idx >= questions.length) {
      stopVerseAudio();
      playSfx('win');
      const stars =
        mistakes <= 1 && hintsUsed <= 1 ? 3 : mistakes <= 3 && hintsUsed <= 2 ? 2 : 1;
      onComplete({ stars, mistakes, hintsUsed });
    } else {
      renderQuestion();
    }
  };

  const renderQuestion = () => {
    boardEl.replaceChildren();
    if (idx >= questions.length) return;

    const q = questions[idx];
    locked = false;

    const promptCard = document.createElement('article');
    promptCard.className = 'sambung-prompt-card';

    const meta = document.createElement('div');
    meta.className = 'sambung-meta';
    const badge = document.createElement('span');
    badge.className = 'page-badge';
    badge.textContent = q.singleVerseMode
      ? `${q.prompt.surah_name} · Ayat ${q.prompt.verse_number}`
      : `Lanjutan setelah ${q.prompt.surah_name} : ${q.prompt.verse_number}`;

    const metaTools = document.createElement('div');
    metaTools.className = 'game-meta-actions';

    const hintBtn = document.createElement('button');
    hintBtn.type = 'button';
    hintBtn.className = 'btn-hint';
    hintBtn.textContent = `💡 Bantuan (${hintsUsed})`;

    const audioBtn = document.createElement('button');
    audioBtn.type = 'button';
    audioBtn.className = 'btn-audio-play';
    audioBtn.textContent = '▶ Putar Ayat';
    audioBtn.dataset.playingLabel = '⏹ Stop';
    audioBtn.addEventListener('click', () => toggleVerseAudio(q.prompt.audio_url, audioBtn));

    metaTools.appendChild(hintBtn);
    metaTools.appendChild(audioBtn);
    meta.appendChild(badge);
    meta.appendChild(metaTools);

    const arab = document.createElement('div');
    arab.className = 'sambung-arab';
    arab.setAttribute('dir', 'rtl');
    arab.setAttribute('lang', 'ar');
    arab.textContent = q.singleVerseMode
      ? `Pilih ayat dengan arti: "${q.prompt.translation_id}"`
      : q.prompt.text_uthmani;
    if (q.singleVerseMode) arab.setAttribute('dir', 'ltr');

    promptCard.appendChild(meta);
    promptCard.appendChild(arab);

    if (level === 1 && !q.singleVerseMode) {
      const hintTrans = document.createElement('p');
      hintTrans.className = 'sambung-trans-hint';
      hintTrans.textContent = `Arti ayat ini: "${q.prompt.translation_id}"`;
      promptCard.appendChild(hintTrans);
    }

    // Interactive Drag & Drop Target Zone
    const dropZone = document.createElement('div');
    dropZone.className = 'sambung-drop-zone';
    dropZone.textContent = q.singleVerseMode
      ? '🧲 Seret ayat yang sesuai ke sini (atau ketuk pilihan di bawah)'
      : `🧲 Seret lanjutan Ayat ${q.answer.verse_number} ke sini (atau ketuk pilihan di bawah)`;

    const askLabel = document.createElement('p');
    askLabel.className = 'sambung-ask-label';
    askLabel.textContent = q.singleVerseMode
      ? 'Pilihan ayat (seret pegangan ⋮⋮ atau ketuk):'
      : `Pilihan Ayat ${q.answer.verse_number} (seret pegangan ⋮⋮ atau ketuk):`;

    const nextBar = document.createElement('div');
    nextBar.className = 'sambung-next-bar';
    nextBar.hidden = true;

    const nextMsg = document.createElement('strong');
    nextMsg.textContent = '✅ MasyaAllah, benar!';

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'btn-primary-pill';
    nextBtn.textContent =
      idx + 1 >= questions.length ? 'Selesai & Lihat Bintang ⭐' : 'Lanjut Soal Berikutnya →';
    nextBtn.addEventListener('click', advanceNext);

    nextBar.appendChild(nextMsg);
    nextBar.appendChild(nextBtn);

    // Pick 3 distractors
    const distractors = [];
    const usedKeys = new Set([q.answer.verse_key, q.prompt.verse_key]);
    for (const candidate of shuffleArray(pool)) {
      if (!usedKeys.has(candidate.verse_key) && candidate.text_uthmani) {
        usedKeys.add(candidate.verse_key);
        distractors.push(candidate);
        if (distractors.length === 3) break;
      }
    }

    const options = shuffleArray([q.answer, ...distractors]);
    const revealThreshold = Math.min(3, Math.max(1, options.length - 1));
    let wrongAttempts = 0;
    const optionsGrid = document.createElement('div');
    optionsGrid.className = 'sambung-options';

    const evaluateChoice = (opt, btn) => {
      if (locked || btn.disabled) return;
      if (opt.verse_key === q.answer.verse_key) {
        locked = true;
        playSfx('correct');
        const praise = speakPraise(q.answer.audio_url);
        nextMsg.textContent = `🎉 ${praise} Ayat ${q.answer.verse_number} benar!`;
        btn.classList.remove('correct-guide');
        btn.classList.add('correct');

        dropZone.classList.remove('drop-hover');
        dropZone.classList.add('filled');
        dropZone.replaceChildren();
        const filledArab = document.createElement('span');
        filledArab.className = 'drop-filled-arab';
        filledArab.setAttribute('dir', 'rtl');
        filledArab.setAttribute('lang', 'ar');
        filledArab.textContent = opt.text_uthmani;
        dropZone.appendChild(filledArab);

        nextBar.hidden = false;
        nextBar.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      } else {
        mistakes++;
        wrongAttempts++;
        playSfx('wrong');
        btn.disabled = true;
        btn.classList.remove('wrong-shake');
        void btn.offsetWidth;
        btn.classList.add('wrong-shake', 'eliminated');

        const remainingWrong = [...optionsGrid.querySelectorAll('.sambung-option-btn')].filter(
          (b) => !b.disabled && b.querySelector('.opt-arab')?.textContent !== q.answer.text_uthmani
        ).length;

        if (wrongAttempts >= revealThreshold || remainingWrong === 0) {
          for (const optBtn of optionsGrid.querySelectorAll('.sambung-option-btn')) {
            if (optBtn.querySelector('.opt-arab')?.textContent === q.answer.text_uthmani) {
              optBtn.classList.add('correct-guide');
            }
          }
          showFriendlyCoach({
            containerEl: askLabel,
            buddy: '🦉',
            message: `Sudah salah ${wrongAttempts}x! Ini ayat yang benar (seret/ketuk kotak hijau):`,
            chipText: 'Dengar Ayat Benar',
            isArabic: false,
            audioUrl: q.answer.audio_url,
          });
          speakCorrection('Sudah salah tiga kali, ini ayat yang benar', q.answer.audio_url);
        } else {
          showFriendlyCoach({
            containerEl: askLabel,
            buddy: '🦉',
            message: `Belum tepat (Salah ${wrongAttempts}/3). Ayo coba pilih ayat lainnya!`,
            chipText: 'Putar Ayat Soal',
            isArabic: false,
            audioUrl: q.prompt.audio_url,
          });
          speakCorrection('Belum tepat, ayo coba lagi', null);
        }
      }
    };

    options.forEach((opt, optIdx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sambung-option-btn';
      btn.dataset.optIndex = String(optIdx);

      const leftGroup = document.createElement('span');
      leftGroup.className = 'opt-left-group';

      const grip = document.createElement('span');
      grip.className = 'drag-grip';
      grip.setAttribute('aria-hidden', 'true');
      grip.textContent = '⋮⋮';
      grip.title = 'Seret ke kotak di atas';

      const letter = document.createElement('span');
      letter.className = 'opt-letter';
      letter.textContent = String.fromCharCode(65 + optIdx);

      leftGroup.appendChild(grip);
      leftGroup.appendChild(letter);

      const text = document.createElement('span');
      text.className = 'opt-arab';
      text.setAttribute('dir', 'rtl');
      text.setAttribute('lang', 'ar');
      text.textContent = opt.text_uthmani;

      btn.appendChild(leftGroup);
      btn.appendChild(text);

      if (hiddenIndices.has(optIdx)) {
        btn.disabled = true;
        btn.classList.add('eliminated');
      }

      // Pointer drag-and-drop (works on touchscreens via drag grip AND mouse anywhere on card) + click fallback
      let suppressNextClick = false;

      const startDragSession = (e, requireGrip) => {
        if (locked || btn.disabled) return;
        if (e.button !== undefined && e.button !== 0) return;
        if (requireGrip && !e.target.closest('.drag-grip')) return;

        const startX = e.clientX;
        const startY = e.clientY;
        let dragging = false;
        let ghost = null;

        const isInsideDropZone = (x, y) => {
          const r = dropZone.getBoundingClientRect();
          return x >= r.left - 16 && x <= r.right + 16 && y >= r.top - 16 && y <= r.bottom + 16;
        };

        const onMove = (moveEv) => {
          const dx = moveEv.clientX - startX;
          const dy = moveEv.clientY - startY;
          if (!dragging && Math.hypot(dx, dy) > 10) {
            dragging = true;
            suppressNextClick = true;
            btn.classList.add('dragging-source');
            ghost = document.createElement('div');
            ghost.className = 'drag-ghost-card';
            ghost.setAttribute('dir', 'rtl');
            ghost.setAttribute('lang', 'ar');
            ghost.textContent = opt.text_uthmani;
            document.body.appendChild(ghost);
          }
          if (dragging && ghost) {
            ghost.style.left = `${moveEv.clientX}px`;
            ghost.style.top = `${moveEv.clientY}px`;
            dropZone.classList.toggle('drop-hover', isInsideDropZone(moveEv.clientX, moveEv.clientY));
          }
        };

        const cleanup = (upEv) => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', cleanup);
          window.removeEventListener('pointercancel', cleanup);
          btn.classList.remove('dragging-source');
          dropZone.classList.remove('drop-hover');
          if (ghost) {
            ghost.remove();
            ghost = null;
          }
          if (dragging && upEv && isInsideDropZone(upEv.clientX, upEv.clientY)) {
            evaluateChoice(opt, btn);
          }
          if (dragging) {
            setTimeout(() => {
              suppressNextClick = false;
            }, 60);
          }
        };

        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', cleanup);
        window.addEventListener('pointercancel', cleanup);
      };

      btn.addEventListener('pointerdown', (e) => {
        // On touch devices, drag from the ⋮⋮ grip so page scrolling stays natural; on mouse, drag anywhere
        const requireGrip = e.pointerType === 'touch';
        startDragSession(e, requireGrip);
      });

      btn.addEventListener('click', () => {
        if (suppressNextClick) return;
        evaluateChoice(opt, btn);
      });

      optionsGrid.appendChild(btn);
    });

    hintBtn.addEventListener('click', () => {
      if (locked) return;
      const buttons = [...optionsGrid.querySelectorAll('.sambung-option-btn')];
      const wrongAvailable = buttons.filter(
        (b) =>
          !b.disabled &&
          b.querySelector('.opt-arab')?.textContent !== q.answer.text_uthmani
      );
      if (wrongAvailable.length === 0) return;

      playSfx('hint');
      hintsUsed++;
      hintBtn.textContent = `💡 Bantuan (${hintsUsed})`;

      for (const wrongBtn of wrongAvailable.slice(0, 2)) {
        wrongBtn.disabled = true;
        wrongBtn.classList.add('eliminated');
        hiddenIndices.add(Number(wrongBtn.dataset.optIndex));
      }
    });

    boardEl.appendChild(promptCard);
    boardEl.appendChild(dropZone);
    boardEl.appendChild(askLabel);
    boardEl.appendChild(nextBar);
    boardEl.appendChild(optionsGrid);
  };

  murottalBtnEl.onclick = () => {
    const q = questions[Math.min(idx, questions.length - 1)];
    if (!q) return;
    toggleVerseAudio(q.prompt.audio_url, murottalBtnEl);
  };

  updateProgress();
  renderQuestion();
}
