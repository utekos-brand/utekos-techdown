// Stillbildet og fremdriften på forsiden mens 3D-modellen hentes og klargjøres.
export function createFirstView(page) {
  const view = page.querySelector('#first-view'), bar = page.querySelector('#first-progress');
  const label = bar.querySelector('span');
  let shown = -1;
  return {
    progress(share) {
      const percent = Math.round(share * 100);
      if (percent === shown) return;
      shown = percent;
      bar.style.setProperty('--done', percent + '%');
      bar.setAttribute('aria-valuenow', String(percent));
      label.textContent = 'Laster 3D-visningen · ' + percent + ' %';
    },
    preparing() { label.textContent = 'Klargjør 3D-visningen …'; },
    done() {
      view.classList.add('done');
      setTimeout(() => view.remove(), 400);
    },
    failed() { bar.remove(); },
  };
}
