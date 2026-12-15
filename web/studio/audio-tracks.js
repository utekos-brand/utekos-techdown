// Sound files added by the user. Any number can play at once, each with its own
// volume, start time and loop setting, in step with the clip and its recording.
const unit = id => document.getElementById(id);

export function createAudioTracks({bus, onStatus = () => {}, onChange = () => {}}) {
  const tracks = [];
  const live = new Set();
  let nextId = 1;
  const list = unit('audio-list'), input = unit('audio-files'), zone = unit('audio');

  const seconds = value => value.toFixed(1).replace('.', ',') + ' s';

  function render() {
    list.replaceChildren(...tracks.map(track => {
      const item = document.createElement('li');
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = track.name;
      const length = document.createElement('small');
      length.textContent = seconds(track.buffer.duration);
      name.append(length);
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Fjern';
      remove.setAttribute('aria-label', 'Fjern ' + track.name);
      remove.onclick = () => {
        silence(track);
        tracks.splice(tracks.indexOf(track), 1);
        render();
        onChange();
      };
      const volume = document.createElement('label');
      volume.className = 'dimmer';
      volume.append('Volum');
      const slider = document.createElement('input');
      slider.type = 'range'; slider.min = 0; slider.max = 150; slider.value = Math.round(track.volume * 100);
      const out = document.createElement('output');
      out.value = slider.value + ' %';
      slider.oninput = () => {
        track.volume = slider.valueAsNumber / 100;
        out.value = slider.value + ' %';
        track.gain?.gain.setTargetAtTime(track.volume, bus.getContext().currentTime, .02);
      };
      volume.append(slider, out);
      const offset = document.createElement('label');
      offset.append('Starter etter (s)');
      const number = document.createElement('input');
      number.type = 'number'; number.min = 0; number.max = 600; number.step = .1; number.value = track.offset;
      number.onchange = () => {
        track.offset = Math.max(0, Number.isFinite(number.valueAsNumber) ? number.valueAsNumber : 0);
        number.value = track.offset;
      };
      offset.append(number);
      const loop = document.createElement('label');
      loop.className = 'loop';
      const check = document.createElement('input');
      check.type = 'checkbox'; check.checked = track.loop;
      check.onchange = () => { track.loop = check.checked; };
      loop.append(check, 'Gjenta lyden');
      item.append(name, remove, volume, offset, loop);
      return item;
    }));
  }

  async function add(files) {
    const accepted = [...files].filter(file => file.type.startsWith('audio/') || /\.(wav|mp3|m4a|aac|ogg|flac|aif|aiff|opus)$/i.test(file.name));
    if (!accepted.length) { onStatus('Ingen av filene var lydfiler.'); return; }
    await bus.resume().catch(() => bus.getContext());
    const failed = [];
    for (const file of accepted) {
      try {
        const buffer = await bus.getContext().decodeAudioData(await file.arrayBuffer());
        tracks.push({id: nextId++, name: file.name, buffer, volume: 1, offset: 0, loop: false});
      } catch {
        failed.push(file.name);
      }
    }
    render();
    onChange();
    onStatus(failed.length ? 'Kunne ikke lese: ' + failed.join(', ') + '.' : accepted.length + (accepted.length === 1 ? ' lydfil er lagt til.' : ' lydfiler er lagt til.'));
  }

  input.onchange = async () => { await add(input.files); input.value = ''; };
  zone.addEventListener('dragover', event => { event.preventDefault(); zone.dataset.drop = ''; });
  zone.addEventListener('dragleave', () => delete zone.dataset.drop);
  zone.addEventListener('drop', event => {
    event.preventDefault(); delete zone.dataset.drop;
    add(event.dataTransfer.files);
  });

  function silence(track) {
    if (!live.delete(track)) return;
    try { track.source.stop(); } catch { /* already ended */ }
    track.source.disconnect(); track.gain.disconnect();
    track.source = track.gain = undefined;
  }

  function stop() {
    for (const track of [...live]) silence(track);
  }

  function play(fromSeconds = 0, {monitor = true, stream = null} = {}) {
    if (!Number.isFinite(fromSeconds)) throw new Error('Ugyldig starttid for lyden.');
    const context = bus.getContext();
    stop();
    const destination = stream ? bus.tap(stream) : null;
    const now = context.currentTime + .03;
    for (const track of tracks) {
      const wait = track.offset - fromSeconds;
      let position = 0;
      if (wait < 0) {
        position = -wait;
        if (track.loop) position %= track.buffer.duration;
        else if (position >= track.buffer.duration) continue;
      }
      const source = context.createBufferSource();
      source.buffer = track.buffer;
      source.loop = track.loop;
      const gain = context.createGain();
      gain.gain.value = track.volume;
      source.connect(gain);
      if (monitor) gain.connect(context.destination);
      if (destination) gain.connect(destination);
      track.source = source; track.gain = gain;
      source.start(now + Math.max(0, wait), position);
      live.add(track);
    }
  }

  return {add, play, stop, prepare: () => bus.resume(), get count() { return tracks.length; },
    setDisabled(disabled) { zone.disabled = disabled; }};
}
