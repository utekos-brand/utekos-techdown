// One AudioContext shared by the narration and the user's sound files, so that a
// recording gets a single mixed audio track instead of several.
export function createAudioBus() {
  let context;
  const taps = new WeakMap();
  const getContext = () => (context ??= new AudioContext());

  async function resume() {
    const ctx = getContext();
    // Resume while the browser still has the original play/record gesture.
    if (ctx.state !== 'running') await ctx.resume();
    return ctx;
  }

  // The recorder owns its audio track until onstop, including any silent tail.
  function tap(stream) {
    let destination = taps.get(stream);
    if (!destination || destination.stream.getAudioTracks()[0].readyState === 'ended') {
      destination = getContext().createMediaStreamDestination();
      destination.channelCount = 2;
      stream.addTrack(destination.stream.getAudioTracks()[0]);
      taps.set(stream, destination);
    }
    return destination;
  }

  return {getContext, resume, tap};
}
