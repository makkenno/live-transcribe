import { spawn, ChildProcess } from 'child_process'

function collectChunks(ff: ChildProcess, resolve: (v: Buffer) => void) {
  const chunks: Buffer[] = []
  ff.stdout!.on('data', (d: Buffer) => chunks.push(d))
  ff.stdout!.on('end', () => resolve(Buffer.concat(chunks)))
}

function runFfmpeg(buffer: Buffer, resolve: (v: Buffer) => void, reject: (e: Error) => void) {
  const ff = spawn('ffmpeg', ['-i', 'pipe:0', '-ar', '16000', '-ac', '1', '-f', 'wav', 'pipe:1'])
  collectChunks(ff, resolve)
  ff.stderr!.on('data', () => {})
  ff.on('error', (err: Error) => reject(err))
  ff.stdin!.end(buffer)
}

// webm/opus → 16kHz mono WAV (whisper.cpp サーバーが WAV のみ対応)
export function webmToWav(buffer: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => runFfmpeg(buffer, resolve, reject))
}
