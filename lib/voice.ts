export type Message = { id: number; text: string };

export function getMimeType(): string {
  for (const t of [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
    "audio/ogg",
  ]) {
    if (MediaRecorder.isTypeSupported(t)) return t;
  }
  return "";
}

const WHISPER_HALLUCINATIONS = new Set([
  "ん",
  "ん ん",
  "そう",
  "はい",
  "はい。",
  "ご視聴ありがとうございました",
  "ご視聴ありがとうございました。",
  "ありがとうございました",
  "ありがとうございました。",
]);

export function isHallucination(text: string): boolean {
  return WHISPER_HALLUCINATIONS.has(text.trim());
}

export async function transcribeSingle(
  blob: Blob,
  signal?: AbortSignal,
): Promise<string> {
  const form = new FormData();
  form.append("audio", blob, "audio.webm");
  const res = await fetch("/api/stt", { method: "POST", body: form, signal });
  const data = await res.json();
  return ((data.text ?? "") as string).trim();
}

export function copyToClipboard(text: string) {
  navigator.clipboard.writeText(text);
}

function configuredAnalyser(audioCtx: AudioContext): AnalyserNode {
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 2048;
  return analyser;
}

export function createAnalyser(audioCtx: AudioContext, stream: MediaStream): AnalyserNode {
  const analyser = configuredAnalyser(audioCtx);
  audioCtx.createMediaStreamSource(stream).connect(analyser);
  return analyser;
}

export function rmsOf(analyser: AnalyserNode): number {
  const buf = new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(buf);
  return Math.sqrt(buf.reduce((sum, v) => sum + v * v, 0) / buf.length);
}
