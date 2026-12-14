export function createClipVoice(relativeUrl) {
  let context, buffer, loading, source;
  const destinations = new WeakMap();

  async function load() {
    const response = await fetch(relativeUrl);
    if (!response.ok) throw new Error(`Fortellerlyden svarte med HTTP ${response.status}.`);
    buffer = await context.decodeAudioData(await response.arrayBuffer());
  }

  async function prepare() {
    context ??= new AudioContext();
    // Resume while the browser still has the original play/record gesture.
    const resumed = context.state === 'running' ? undefined : context.resume();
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
    if (!buffer || context.state !== 'running') throw new Error('Fortellerlyden må klargjøres først.');
    if (!Number.isFinite(fromSeconds)) throw new Error('Ugyldig starttid for fortellerlyden.');
    stop();
    let destination;
    if (stream) {
      // The recorder owns its track until onstop, including any silent tail.
      destination = destinations.get(stream);
      if (!destination || destination.stream.getAudioTracks()[0].readyState === 'ended') {
        destination = context.createMediaStreamDestination();
        destination.channelCount = buffer.numberOfChannels;
        stream.addTrack(destination.stream.getAudioTracks()[0]);
        destinations.set(stream, destination);
      }
    }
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
