import { webmToWav } from '@/lib/whisper'

const WHISPER = process.env.WHISPER_URL ?? 'http://localhost:8080'

function buildWhisperForm(wavFile: File): FormData {
  const form = new FormData()
  form.append('file', wavFile, 'audio.wav')
  form.append('response-format', 'json')
  form.append('language', 'ja')
  return form
}

async function whisperInference(wavFile: File): Promise<string> {
  const res = await fetch(`${WHISPER}/inference`, { method: 'POST', body: buildWhisperForm(wavFile) })
  if (!res.ok) return ''
  const data = await res.json() as { text?: string }
  return (data.text ?? '').trim()
}

function bufferToArrayBuffer(buf: Buffer): ArrayBuffer {
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer
}

async function toWavFile(audio: File): Promise<File | null> {
  const wavBuffer = await webmToWav(Buffer.from(await audio.arrayBuffer()))
  if (wavBuffer.length < 8000) return null
  return new File([bufferToArrayBuffer(wavBuffer)], 'audio.wav', { type: 'audio/wav' })
}

async function transcribeAudio(audio: File): Promise<Response> {
  const wavFile = await toWavFile(audio)
  if (!wavFile) return Response.json({ text: '' })
  return Response.json({ text: await whisperInference(wavFile) })
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData()
    const audio = formData.get('audio') as File | null
    if (!audio) return Response.json({ text: '' })
    return await transcribeAudio(audio)
  } catch { return Response.json({ text: '' }) }
}
