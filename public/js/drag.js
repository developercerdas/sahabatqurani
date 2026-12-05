// Shared Pointer Events drag-and-drop helper for word tiles (with tap fallback)
export function attachTileDrag({ btn, dropTargetEl, text, isArabic = false, onDrop }) {
  let suppressNextClick = false;

  const isInsideTarget = (x, y) => {
    if (!dropTargetEl) return false;
    const r = dropTargetEl.getBoundingClientRect();
    return x >= r.left - 18 && x <= r.right + 18 && y >= r.top - 18 && y <= r.bottom + 18;
  };

  btn.classList.add('draggable-tile');

  btn.addEventListener('pointerdown', (e) => {
    if (btn.disabled) return;
    if (e.button !== undefined && e.button !== 0) return;

    const startX = e.clientX;
    const startY = e.clientY;
    let dragging = false;
    let ghost = null;

    const onMove = (moveEv) => {
      const dx = moveEv.clientX - startX;
      const dy = moveEv.clientY - startY;
      if (!dragging && Math.hypot(dx, dy) > 10) {
        dragging = true;
        suppressNextClick = true;
        btn.classList.add('dragging-source');
        ghost = document.createElement('div');
        ghost.className = `drag-ghost-card${isArabic ? '' : ' drag-ghost-latin'}`;
        if (isArabic) {
          ghost.setAttribute('dir', 'rtl');
          ghost.setAttribute('lang', 'ar');
        }
        ghost.textContent = text;
        document.body.appendChild(ghost);
      }
      if (dragging && ghost) {
        ghost.style.left = `${moveEv.clientX}px`;
        ghost.style.top = `${moveEv.clientY}px`;
        dropTargetEl?.classList.toggle(
          'drop-hover-board',
          isInsideTarget(moveEv.clientX, moveEv.clientY)
        );
      }
    };

    const finishDrag = (endEv, cancelled) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      btn.classList.remove('dragging-source');
      dropTargetEl?.classList.remove('drop-hover-board');
      if (ghost) {
        ghost.remove();
        ghost = null;
      }
      if (dragging && !cancelled && endEv && isInsideTarget(endEv.clientX, endEv.clientY)) {
        onDrop();
      }
      if (dragging) {
        setTimeout(() => {
          suppressNextClick = false;
        }, 60);
      }
    };

    const onUp = (upEv) => finishDrag(upEv, false);
    const onCancel = (cancelEv) => finishDrag(cancelEv, true);

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  });

  btn.addEventListener('click', () => {
    if (suppressNextClick) return;
    onDrop();
  });
}
