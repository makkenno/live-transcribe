import { useState, useRef, useEffect } from 'react'
import { getMimeType, transcribeSingle, isHallucination, copyToClipboard, createAnalyser, rmsOf } from '@/lib/voice'
import type { Message } from '@/lib/voice'

type SilenceState = { silentMs: number; hasSpeech: boolean }

export function useVoiceChat() {
  const [messages, setMessages] = useState<Message[]>([])
  const [statusType, setStatusType] = useState('')
  const [statusText, setStatusText] = useState('マイクボタンを押して話しかけてください')
  const [isListening, setIsListeningState] = useState(false)
  const [continuousMode, setContinuousModeState] = useState(false)
  const [silenceTimeout, setSilenceTimeoutState] = useState(2000)
  const chatRef = useRef<HTMLDivElement>(null)
  const msgIdRef = useRef(0)
  const scrollOnAddRef = useRef(false)
  const s = useRef({
    continuousMode: false, isListening: false, silenceTimeout: 2000,
    mediaStream: null as MediaStream | null,
    mediaRecorder: null as MediaRecorder | null, audioChunks: [] as Blob[],
    audioCtx: null as AudioContext | null,
    silenceInterval: null as ReturnType<typeof setInterval> | null,
    mimeType: '',
  })

  function setStatus(type: string, text: string) { setStatusType(type); setStatusText(text) }
  function setContinuousMode(v: boolean) { s.current.continuousMode = v; setContinuousModeState(v) }
  function setIsListening(v: boolean) { s.current.isListening = v; setIsListeningState(v) }
  function setSilenceTimeout(v: number) { s.current.silenceTimeout = v; setSilenceTimeoutState(v) }

  function removeMessage(id: number) { setMessages(prev => prev.filter(m => m.id !== id)) }
  function updateMessage(id: number, text: string) { setMessages(prev => prev.map(m => m.id === id ? { ...m, text } : m)) }

  function isViewingLatest() {
    const el = chatRef.current
    if (!el) return true
    return el.scrollTop < 2
  }

  useEffect(() => {
    if (!scrollOnAddRef.current) return
    scrollOnAddRef.current = false
    chatRef.current?.scrollTo({ top: 0 })
  }, [messages])

  function addMessage(text: string) {
    scrollOnAddRef.current = isViewingLatest()
    setMessages(prev => [...prev, { id: ++msgIdRef.current, text }])
  }

  async function ensureStream() {
    if (s.current.mediaStream) return
    s.current.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true })
    s.current.mimeType = getMimeType()
  }

  async function transcribeAll(): Promise<string> {
    const blob = new Blob(s.current.audioChunks, { type: s.current.mimeType })
    try {
      const text = await transcribeSingle(blob)
      return isHallucination(text) ? '' : text
    } catch {
      return ''
    }
  }

  function stopListening() {
    if (s.current.mediaRecorder && s.current.isListening) s.current.mediaRecorder.stop()
  }

  function onNoSpeech() {
    if (s.current.continuousMode) { setTimeout(() => { if (s.current.continuousMode) startListening() }, 600); return }
    setStatus('', 'マイクボタンを押して話しかけてください')
  }

  function onSilenceTick(analyser: AnalyserNode, state: SilenceState) {
    if (!s.current.isListening) { clearInterval(s.current.silenceInterval ?? undefined); return }
    if (rmsOf(analyser) > 0.01) { state.hasSpeech = true; state.silentMs = 0; return }
    if (!state.hasSpeech) return
    state.silentMs += 100
    if (state.silentMs >= s.current.silenceTimeout) { clearInterval(s.current.silenceInterval ?? undefined); stopListening() }
  }

  function startSilenceInterval(analyser: AnalyserNode) {
    const state: SilenceState = { silentMs: 0, hasSpeech: false }
    clearInterval(s.current.silenceInterval ?? undefined)
    s.current.silenceInterval = setInterval(() => onSilenceTick(analyser, state), 100)
  }

  function ensureAudioCtx() {
    if (!s.current.audioCtx) s.current.audioCtx = new AudioContext()
    if (s.current.audioCtx.state === 'suspended') s.current.audioCtx.resume()
  }

  function setupSilenceDetection() {
    ensureAudioCtx()
    const analyser = createAnalyser(s.current.audioCtx!, s.current.mediaStream!)
    startSilenceInterval(analyser)
  }

  function onDataAvailable(e: BlobEvent) {
    if (e.data.size < 500) return
    s.current.audioChunks.push(e.data)
  }

  async function dispatchAfterStop() {
    if (s.current.audioChunks.length === 0) { onNoSpeech(); return }
    const textPromise = transcribeAll()
    if (s.current.continuousMode) startListening()
    const text = await textPromise
    if (text) addMessage(text)
    if (!s.current.continuousMode) setStatus('', 'マイクボタンを押して話しかけてください')
  }

  async function onRecordStop() {
    setIsListening(false)
    clearInterval(s.current.silenceInterval ?? undefined)
    await dispatchAfterStop()
  }

  function setupRecorder(mr: MediaRecorder) {
    mr.ondataavailable = onDataAvailable
    mr.onstop = onRecordStop
  }

  function createRecorder(): MediaRecorder {
    s.current.audioChunks = []
    const mr = new MediaRecorder(s.current.mediaStream!, { mimeType: s.current.mimeType })
    s.current.mediaRecorder = mr
    setupRecorder(mr)
    return mr
  }

  function startListeningStatus() {
    if (s.current.continuousMode) { setStatus('active', '連続モード — 聞いています...'); setupSilenceDetection(); return }
    setStatus('active', '聞いています...')
  }

  async function startListening() {
    if (s.current.isListening) return
    try { await ensureStream() } catch (err: any) { setStatus('', `マイクエラー: ${err.message}`); return }
    createRecorder().start()
    setIsListening(true)
    startListeningStatus()
  }

  function cancelActiveProcessing() {
    clearInterval(s.current.silenceInterval ?? undefined)
    if (s.current.isListening) stopListening()
  }

  function stopContinuousMode() {
    setContinuousMode(false)
    cancelActiveProcessing()
    setStatus('', 'マイクボタンを押して話しかけてください')
  }

  function toggleContinuousMode() {
    if (s.current.continuousMode) { stopContinuousMode(); return }
    setContinuousMode(true)
    startListening()
  }

  function toggleMic() {
    if (s.current.continuousMode) return
    if (s.current.isListening) { stopListening(); return }
    startListening()
  }

  function copyHistory() {
    copyToClipboard(messages.map(m => m.text).join(' '))
  }

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.code !== 'Space' || e.repeat || s.current.continuousMode) return
      e.preventDefault()
      if (s.current.isListening) { stopListening(); return }
      startListening()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return {
    messages, statusType, statusText, isListening, continuousMode, silenceTimeout,
    chatRef, setSilenceTimeout, toggleContinuousMode, toggleMic, copyHistory, removeMessage, updateMessage,
  }
}
