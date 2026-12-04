import { playQuickAudio } from './audio.js';

/**
 * Renders a cheerful, interactive helper bubble when a child taps a wrong option,
 * with a tappable chip to replay the correct pronunciation.
 */
export function showFriendlyCoach({
  containerEl,
  buddy = '🦉',
  message = 'Hampir betul! Yuk ketuk:',
  chipText,
  isArabic = false,
  audioUrl,
}) {
  containerEl.replaceChildren();
  containerEl.classList.add('coach-active');

  const bubble = document.createElement('div');
  bubble.className = 'coach-bubble';

  const buddySpan = document.createElement('span');
  buddySpan.className = 'coach-buddy';
  buddySpan.setAttribute('aria-hidden', 'true');
  buddySpan.textContent = buddy;

  const textSpan = document.createElement('span');
  textSpan.className = 'coach-text';
  textSpan.textContent = message;

  bubble.appendChild(buddySpan);
  bubble.appendChild(textSpan);

  if (chipText) {
    const chipBtn = document.createElement('button');
    chipBtn.type = 'button';
    chipBtn.className = `coach-audio-chip${isArabic ? ' arab-chip' : ''}`;
    chipBtn.title = 'Ketuk untuk dengar suara bacaan yang benar';

    const speaker = document.createElement('span');
    speaker.setAttribute('aria-hidden', 'true');
    speaker.textContent = '🔊';

    const wordSpan = document.createElement('span');
    if (isArabic) {
      wordSpan.setAttribute('dir', 'rtl');
      wordSpan.setAttribute('lang', 'ar');
    }
    wordSpan.textContent = chipText;

    chipBtn.appendChild(speaker);
    chipBtn.appendChild(wordSpan);

    chipBtn.addEventListener('click', () => {
      if (audioUrl) playQuickAudio(audioUrl);
      chipBtn.classList.remove('coach-pulse');
      void chipBtn.offsetWidth;
      chipBtn.classList.add('coach-pulse');
    });

    bubble.appendChild(chipBtn);
  }

  containerEl.appendChild(bubble);
}
