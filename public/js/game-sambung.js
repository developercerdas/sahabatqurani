import { playSfx, playQuickAudio, speakCorrection, toggleVerseAudio, stopVerseAudio } from './audio.js';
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
    audioBtn.className = 'btn-audio-pill';
    audioBtn.textContent = '🎧 Dengarkan Ayat';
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

    const askLabel = document.createElement('p');
    askLabel.className = 'sambung-ask-label';
    askLabel.textContent = q.singleVerseMode
      ? 'Pilih lafaz ayat yang sesuai:'
      : `Pilih lafaz Ayat ${q.answer.verse_number} berikutnya:`;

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
    const optionsGrid = document.createElement('div');
    optionsGrid.className = 'sambung-options';

    options.forEach((opt, optIdx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sambung-option-btn';
      btn.dataset.optIndex = String(optIdx);

      const letter = document.createElement('span');
      letter.className = 'opt-letter';
      letter.textContent = String.fromCharCode(65 + optIdx);

      const text = document.createElement('span');
      text.className = 'opt-arab';
      text.setAttribute('dir', 'rtl');
      text.setAttribute('lang', 'ar');
      text.textContent = opt.text_uthmani;

      btn.appendChild(letter);
      btn.appendChild(text);

      if (hiddenIndices.has(optIdx)) {
        btn.disabled = true;
        btn.classList.add('eliminated');
      }

      btn.addEventListener('click', () => {
        if (locked) return;
        if (opt.verse_key === q.answer.verse_key) {
          locked = true;
          playSfx('correct');
          playQuickAudio(q.answer.audio_url, 260);
          btn.classList.add('correct');
          nextBar.hidden = false;
          nextBar.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        } else {
          mistakes++;
          playSfx('wrong');
          btn.classList.remove('wrong-shake');
          void btn.offsetWidth;
          btn.classList.add('wrong-shake');

          for (const optBtn of optionsGrid.querySelectorAll('.sambung-option-btn')) {
            if (optBtn.querySelector('.opt-arab')?.textContent === q.answer.text_uthmani) {
              optBtn.classList.add('correct-guide');
            }
          }
          showFriendlyCoach({
            containerEl: askLabel,
            buddy: '🦉',
            message: 'Hampir betul! Pilih ayat hijau di bawah:',
            chipText: 'Dengar Ayat Benar',
            isArabic: false,
            audioUrl: q.answer.audio_url,
          });
          speakCorrection('Hampir betul, yuk pilih ayat yang benar', q.answer.audio_url);
        }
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
