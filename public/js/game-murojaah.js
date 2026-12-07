import {
  playSfx,
  speakPraise,
  speakCorrection,
  toggleVerseAudio,
  stopVerseAudio,
} from './audio.js';
import { showFriendlyCoach } from './coach.js';

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Kuis Muroja'ah Acak gaya Tasmi' / MHQ.
 * Menguji sambungan ayat acak dari cakupan Juz, Surat, rentang Pojok, atau Hafalan Saya,
 * termasuk mode "Suara Qori Saja (Tanpa Teks)".
 */
export function startMurojaahQuiz({
  verses = [],
  distractorPool = null,
  scopeLabel = 'Juz 30',
  questionCount = 5,
  challengeMode = 'text_audio', // 'text_audio' | 'audio_only'
  boardEl,
  progressTextEl,
  progressFillEl,
  hintBtnEl,
  hintBadgeEl,
  murottalBtnEl,
  onComplete,
}) {
  stopVerseAudio();
  boardEl.replaceChildren();

  const pairs = [];
  for (let i = 0; i < verses.length - 1; i++) {
    if (verses[i].chapter_id === verses[i + 1].chapter_id) {
      pairs.push({ prompt: verses[i], answer: verses[i + 1] });
    }
  }
  if (pairs.length === 0 && verses.length > 0) {
    pairs.push({ prompt: verses[0], answer: verses[0], singleVerseFallback: true });
  }

  const chosen = shuffleArray(pairs).slice(0, Math.max(1, Math.min(questionCount, pairs.length)));
  const touchedSurahIds = new Set();

  let idx = 0;
  let mistakes = 0;
  let hintsUsed = 0;
  let hiddenOptions = new Set();
  let revealedPrompt = false;
  let locked = false;

  const updateProgress = () => {
    const total = chosen.length;
    progressTextEl.textContent = `${idx}/${total} soal`;
    progressFillEl.style.width = `${total ? Math.round((idx / total) * 100) : 100}%`;
    if (hintBadgeEl) hintBadgeEl.textContent = String(hintsUsed);
  };

  const finishQuiz = () => {
    stopVerseAudio();
    playSfx('win');
    const ratio = mistakes / Math.max(1, chosen.length);
    const stars = ratio <= 0.25 && hintsUsed <= 1 ? 3 : ratio <= 0.6 ? 2 : 1;
    onComplete({
      stars,
      mistakes,
      hintsUsed,
      passed: ratio <= 0.4,
      surahIds: [...touchedSurahIds],
      totalQuestions: chosen.length,
    });
  };

  const renderQuestion = () => {
    boardEl.replaceChildren();
    if (idx >= chosen.length) {
      finishQuiz();
      return;
    }

    const q = chosen[idx];
    touchedSurahIds.add(q.prompt.chapter_id);
    touchedSurahIds.add(q.answer.chapter_id);
    locked = false;
    revealedPrompt = challengeMode !== 'audio_only';

    const headerBanner = document.createElement('div');
    headerBanner.className = 'murojaah-quiz-meta';
    const scopePill = document.createElement('span');
    scopePill.className = 'pojok-badge';
    scopePill.textContent = `🔄 Muroja'ah · ${scopeLabel}`;
    const qCounter = document.createElement('span');
    qCounter.className = 'quiz-step-pill';
    qCounter.textContent = `Soal ${idx + 1} dari ${chosen.length}`;
    headerBanner.appendChild(scopePill);
    headerBanner.appendChild(qCounter);
    boardEl.appendChild(headerBanner);

    const promptCard = document.createElement('article');
    promptCard.className = 'sambung-prompt-card murojaah-prompt-card';

    const pHead = document.createElement('div');
    pHead.className = 'sambung-head';
    const pBadge = document.createElement('span');
    pBadge.className = 'verse-badge';
    pBadge.textContent = `Pancingan · ${q.prompt.surah_name} : ${q.prompt.verse_number}`;

    const audioBtn = document.createElement('button');
    audioBtn.type = 'button';
    audioBtn.className = 'btn-audio-play';
    audioBtn.textContent = '▶ Putar Pancingan';
    audioBtn.dataset.playingLabel = '🔊 Mendengarkan';
    audioBtn.addEventListener('click', () => toggleVerseAudio(q.prompt.audio_url, audioBtn));

    pHead.appendChild(pBadge);
    pHead.appendChild(audioBtn);

    const pArab = document.createElement('p');
    pArab.className = `sambung-arab${revealedPrompt ? '' : ' murojaah-blind-prompt'}`;
    pArab.setAttribute('dir', revealedPrompt ? 'rtl' : 'ltr');
    pArab.setAttribute('lang', revealedPrompt ? 'ar' : 'id');
    pArab.textContent = revealedPrompt
      ? q.prompt.text_uthmani
      : '🎧 Dengarkan bacaan Qori lalu sambung ayat berikutnya...';

    const pSub = document.createElement('p');
    pSub.className = 'sambung-trans-hint';
    pSub.textContent = revealedPrompt
      ? `Artinya: "${q.prompt.translation_id}"`
      : 'Mode Suara Qori Saja (tekan Putar atau Bantuan untuk mengintip)';

    promptCard.appendChild(pHead);
    promptCard.appendChild(pArab);
    promptCard.appendChild(pSub);

    const qPrompt = document.createElement('p');
    qPrompt.className = 'sambung-ask-label';
    qPrompt.textContent = q.singleVerseFallback
      ? 'Manakah ayat yang barusan dibacakan Qori?'
      : 'Pilih kelanjutan ayat berikutnya yang tepat:';

    const poolSource = Array.isArray(distractorPool) && distractorPool.length >= 4 ? distractorPool : verses;
    const distractors = shuffleArray(
      poolSource.filter(
        (v) => v.verse_key !== q.answer.verse_key && v.verse_key !== q.prompt.verse_key
      )
    ).slice(0, 3);
    const options = shuffleArray([q.answer, ...distractors]);
    const revealThreshold = Math.min(3, Math.max(1, options.length - 1));
    let wrongAttempts = 0;

    const optionWrap = document.createElement('div');
    optionWrap.className = 'sambung-options';

    const revealAnswerBar = document.createElement('div');
    revealAnswerBar.className = 'sambung-next-bar murojaah-confirm-bar';
    revealAnswerBar.hidden = true;

    const btnList = [];

    options.forEach((opt, optIdx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sambung-option-btn';

      const leftGroup = document.createElement('span');
      leftGroup.className = 'opt-left-group';

      const letter = document.createElement('span');
      letter.className = 'opt-letter';
      letter.textContent = String.fromCharCode(65 + optIdx);

      const optMeta = document.createElement('small');
      optMeta.className = 'opt-surah-ref';
      optMeta.textContent = `${opt.surah_name} : ${opt.verse_number}`;

      leftGroup.appendChild(letter);
      leftGroup.appendChild(optMeta);

      const optText = document.createElement('span');
      optText.className = 'opt-arab';
      optText.setAttribute('dir', 'rtl');
      optText.setAttribute('lang', 'ar');
      optText.textContent = opt.text_uthmani;

      btn.appendChild(leftGroup);
      btn.appendChild(optText);

      if (hiddenOptions.has(optIdx)) {
        btn.disabled = true;
        btn.classList.add('eliminated-wrong');
      }

      btn.addEventListener('click', () => {
        if (locked) return;
        const isCorrect = opt.verse_key === q.answer.verse_key;

        if (isCorrect) {
          locked = true;
          btn.classList.remove('correct-guide');
          btn.classList.add('correct');

          if (!revealedPrompt) {
            pArab.classList.remove('murojaah-blind-prompt');
            pArab.setAttribute('dir', 'rtl');
            pArab.setAttribute('lang', 'ar');
            pArab.textContent = q.prompt.text_uthmani;
            pSub.textContent = `Artinya: "${q.prompt.translation_id}"`;
          }

          playSfx('correct');
          const praise = speakPraise(q.answer.audio_url);

          for (const b of btnList) {
            if (b !== btn) b.disabled = true;
          }

          revealAnswerBar.replaceChildren();
          const okNote = document.createElement('strong');
          okNote.textContent = `🎉 ${praise} (${q.answer.surah_name} : ${q.answer.verse_number})`;
          const nextQBtn = document.createElement('button');
          nextQBtn.type = 'button';
          nextQBtn.className = 'btn-primary-pill';
          nextQBtn.textContent =
            idx + 1 >= chosen.length ? "🏆 Lihat Hasil Muroja'ah →" : 'Soal Berikutnya →';
          nextQBtn.addEventListener('click', () => {
            idx++;
            hiddenOptions = new Set();
            updateProgress();
            renderQuestion();
          });

          revealAnswerBar.appendChild(okNote);
          revealAnswerBar.appendChild(nextQBtn);
          revealAnswerBar.hidden = false;
          revealAnswerBar.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        } else {
          mistakes++;
          wrongAttempts++;
          playSfx('wrong');
          btn.classList.remove('wrong-shake');
          void btn.offsetWidth;
          btn.classList.add('wrong-shake', 'eliminated');
          btn.disabled = true;

          if (wrongAttempts >= revealThreshold) {
            speakCorrection(
              'Sudah salah tiga kali, dengarkan ayat yang benar ya',
              q.answer.audio_url
            );

            const rightBtn = btnList[options.findIndex((o) => o.verse_key === q.answer.verse_key)];
            if (rightBtn) rightBtn.classList.add('correct-guide');

            showFriendlyCoach({
              containerEl: qPrompt,
              buddy: '🦉',
              message: `Sudah salah ${wrongAttempts}x! Jawaban benar adalah ${q.answer.surah_name} : ${q.answer.verse_number}:`,
              chipText: 'Dengar Ayat Benar',
              isArabic: false,
              audioUrl: q.answer.audio_url,
            });
          } else {
            speakCorrection('Belum tepat, coba pilih sekali lagi ya', null);
            showFriendlyCoach({
              containerEl: qPrompt,
              buddy: '🦉',
              message: `Belum tepat (Salah ${wrongAttempts}/3). Coba pilih sambungan yang lain!`,
              chipText: 'Putar Ayat Pancingan',
              isArabic: false,
              audioUrl: q.prompt.audio_url,
            });
          }
        }
      });

      btnList.push(btn);
      optionWrap.appendChild(btn);
    });

    boardEl.appendChild(promptCard);
    boardEl.appendChild(qPrompt);
    boardEl.appendChild(optionWrap);
    boardEl.appendChild(revealAnswerBar);

    if (challengeMode === 'audio_only') {
      toggleVerseAudio(q.prompt.audio_url, audioBtn);
    }
    if (murottalBtnEl) {
      murottalBtnEl.onclick = () => toggleVerseAudio(q.prompt.audio_url, murottalBtnEl);
    }

    if (hintBtnEl) {
      hintBtnEl.onclick = () => {
        if (locked) return;
        hintsUsed++;
        if (!revealedPrompt) {
          revealedPrompt = true;
          pArab.classList.remove('murojaah-blind-prompt');
          pArab.setAttribute('dir', 'rtl');
          pArab.setAttribute('lang', 'ar');
          pArab.textContent = q.prompt.text_uthmani;
          pSub.textContent = `Artinya: "${q.prompt.translation_id}"`;
          updateProgress();
          return;
        }
        let removed = 0;
        options.forEach((opt, i) => {
          if (opt.verse_key !== q.answer.verse_key && !hiddenOptions.has(i) && removed < 2) {
            hiddenOptions.add(i);
            btnList[i].disabled = true;
            btnList[i].classList.add('eliminated-wrong');
            removed++;
          }
        });
        updateProgress();
      };
    }
  };

  updateProgress();
  renderQuestion();
}
