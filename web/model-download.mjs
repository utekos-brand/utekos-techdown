// Henter en gzip-pakket modell, pakker den ut mens den kommer og melder fra hvor langt den er kommet (0–1).
export async function downloadModel(url, {bytes = 0, onProgress = () => {}, inflate} = {}) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Modellfilen kunne ikke lastes (' + response.status + ')');
  const total = bytes || Number(response.headers.get('content-length')) || 0;
  if (typeof DecompressionStream !== 'function' || !response.body?.pipeThrough) {
    if (!inflate) throw new Error('Nettleseren er for gammel for 3D-modellen');
    return inflate(new Uint8Array(await response.arrayBuffer())).buffer;
  }
  let received = 0;
  const counter = new TransformStream({transform(chunk, controller) {
    received += chunk.byteLength;
    if (total) onProgress(Math.min(1, received / total));
    controller.enqueue(chunk);
  }});
  return new Response(response.body.pipeThrough(counter).pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
