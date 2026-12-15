import {createAudioBus} from './audio-bus.js';

export function createClipVoice(relativeUrl, {bus = createAudioBus()} = {}) {
  let buffer, loading, source;

  async function load() {
    const response = await fetch(relativeUrl);
    if (!response.ok) throw new Error(`Fortellerlyden svarte med HTTP ${response.status}.`);
    buffer = await bus.getContext().decodeAudioData(await response.arrayBuffer());
  }

  async function prepare() {
    const resumed = bus.resume();
    loading ??= load().catch(error => {
      loading = undefined;
      throw error;
    });
    await Promise.all([resumed, loading]);
  }

  function stop() {
    if (!source) return;
    source.stop();
    source.disconnect();
    source = undefined;
  }

  function play(fromSeconds = 0, {monitor = true, stream = null} = {}) {
    const context = bus.getContext();
    if (!buffer || context.state !== 'running') throw new Error('Fortellerlyden må klargjøres først.');
    if (!Number.isFinite(fromSeconds)) throw new Error('Ugyldig starttid for fortellerlyden.');
    stop();
    const destination = stream ? bus.tap(stream) : null;
    if (fromSeconds >= buffer.duration) return;
    const next = context.createBufferSource();
    next.buffer = buffer;
    if (monitor) next.connect(context.destination);
    if (destination) next.connect(destination);
    next.onended = () => {
      next.disconnect();
      if (source === next) source = undefined;
    };
    next.start(0, Math.max(0, fromSeconds));
    source = next;
  }

  return {prepare, play, stop};
}
