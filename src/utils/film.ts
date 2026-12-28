/* Decodes an mp4 once into JPEG frames so it can be scrubbed smoothly in both directions. */
export type Film = { frames: (Blob | undefined)[]; count: number; fps: number; duration: number };

const MAX_FRAMES = 600;
const tick = () => new Promise((r) => setTimeout(r, 4));

export async function decodeFilm(url: string, signal: AbortSignal, onReady: (film: Film) => void) {
  if (typeof VideoDecoder === "undefined" || typeof OffscreenCanvas === "undefined") throw new Error("unsupported");
  const mod: any = await import("mp4box");
  const MP4Box = mod.default ?? mod;
  const data: any = await (await fetch(url, { signal })).arrayBuffer();
  data.fileStart = 0;

  const file = MP4Box.createFile();
  let track: any;
  const samples: any[] = [];
  file.onReady = (info: any) => {
    track = info.videoTracks[0];
    if (!track) return;
    file.onSamples = (_i: number, _u: unknown, s: any[]) => samples.push(...s);
    file.setExtractionOptions(track.id, null, { nbSamples: 1e6 });
    file.start();
  };
  file.appendBuffer(data);
  file.flush();
  if (!track || !samples.length || samples.length > MAX_FRAMES) throw new Error("cannot demux");

  const entry = file.getTrackById(track.id).mdia.minf.stbl.stsd.entries[0];
  const box = entry.avcC || entry.hvcC || entry.vpcC || entry.av1C;
  let description: Uint8Array | undefined;
  if (box) {
    const ds = new MP4Box.DataStream(undefined, 0, MP4Box.DataStream.BIG_ENDIAN);
    box.write(ds);
    description = new Uint8Array(ds.buffer, 8);
  }

  const stamp = (s: any) => Math.round((s.cts * 1e6) / s.timescale);
  const order = new Map(samples.map(stamp).sort((a, b) => a - b).map((t, i) => [t, i]));
  const duration = samples.reduce((n, s) => n + s.duration / s.timescale, 0);
  const film: Film = { frames: new Array(samples.length), count: samples.length, fps: samples.length / duration, duration };

  let pending = 0;
  let failed: unknown = null;
  const jobs: Promise<void>[] = [];
  const decoder = new VideoDecoder({
    output: (frame) => {
      const i = order.get(frame.timestamp);
      if (i === undefined || signal.aborted) return frame.close();
      const w = Math.min(1280, frame.displayWidth);
      const canvas = new OffscreenCanvas(w, Math.round((w * frame.displayHeight) / frame.displayWidth));
      canvas.getContext("2d")!.drawImage(frame, 0, 0, canvas.width, canvas.height);
      frame.close();
      pending++;
      jobs.push(
        canvas.convertToBlob({ type: "image/jpeg", quality: 0.86 }).then((blob) => {
          film.frames[i] = blob;
          pending--;
        })
      );
    },
    error: (e) => (failed = e),
  });
  try {
    decoder.configure({ codec: track.codec, codedWidth: track.video.width, codedHeight: track.video.height, description });
    onReady(film);
    for (const s of samples) {
      while ((decoder.decodeQueueSize > 8 || pending > 8) && !failed && !signal.aborted) await tick();
      if (failed) throw failed;
      if (signal.aborted) return;
      decoder.decode(new EncodedVideoChunk({ type: s.is_sync ? "key" : "delta", timestamp: stamp(s), duration: (s.duration * 1e6) / s.timescale, data: s.data }));
    }
    await decoder.flush();
    await Promise.all(jobs);
  } finally {
    if (decoder.state !== "closed") decoder.close();
  }
}
