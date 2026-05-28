'use client'

import { useState, useRef, useEffect } from 'react'
import { useVoiceChat } from '@/hooks/useVoiceChat'
import type { Message } from '@/lib/voice'

function placeCursorAtEnd(el: HTMLElement) {
  const range = document.createRange()
  const sel = window.getSelection()
  range.selectNodeContents(el)
  range.collapse(false)
  sel?.removeAllRanges()
  sel?.addRange(range)
}

function initEditable(el: HTMLElement, text: string) {
  el.textContent = text
  el.focus()
  placeCursorAtEnd(el)
}

function EditableBubble({ initialText, onCommit, onCancel, onRemove }: {
  initialText: string; onCommit: (text: string) => void; onCancel: () => void; onRemove: () => void
}) {
  const cancelRef = useRef(false)
  const editRef = useRef<HTMLDivElement>(null)
  useEffect(() => { initEditable(editRef.current!, initialText) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="bubble-wrap">
      <div
        ref={editRef}
        className="bubble"
        contentEditable
        suppressContentEditableWarning
        onBlur={e => {
          cancelRef.current ? onCancel() : onCommit(e.currentTarget.textContent || initialText)
          cancelRef.current = false
        }}
        onKeyDown={e => {
          if (e.key === 'Enter' && !e.shiftKey) e.currentTarget.blur()
          if (e.key === 'Escape') { cancelRef.current = true; e.currentTarget.blur() }
        }}
      />
      <button className="bubble-delete" onClick={onRemove}>×</button>
    </div>
  )
}

function ChatBubble({ message, onRemove, onEdit }: {
  message: Message; onRemove: () => void; onEdit: (text: string) => void
}) {
  const [editing, setEditing] = useState(false)

  if (editing) return (
    <EditableBubble
      initialText={message.text}
      onRemove={onRemove}
      onCommit={text => { onEdit(text); setEditing(false) }}
      onCancel={() => setEditing(false)}
    />
  )

  return (
    <div className="bubble-wrap">
      <div className="bubble" onClick={() => setEditing(true)}>
        {message.text}
      </div>
      <button className="bubble-delete" onClick={onRemove}>×</button>
    </div>
  )
}

function ControlButtons({ continuousMode, onCopyHistory, onToggleContinuous }: {
  continuousMode: boolean
  onCopyHistory: () => void; onToggleContinuous: () => void
}) {
  const [copied, setCopied] = useState(false)
  function handleCopy() {
    onCopyHistory()
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <div style={{ display: 'flex', gap: '8px' }}>
      <button className="ctrl-btn" onClick={handleCopy}>{copied ? 'コピーしました' : '履歴をコピー'}</button>
      <button className={`ctrl-btn${continuousMode ? ' active-continuous' : ''}`} onClick={onToggleContinuous}>連続</button>
    </div>
  )
}

function SilenceSetting({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="silence-setting">
      <label htmlFor="silence-slider">待機時間</label>
      <input id="silence-slider" className="silence-slider" type="range" min="500" max="5000" step="500" value={value} onChange={e => onChange(Number(e.target.value))} />
      <span>{(value / 1000).toFixed(1)}秒</span>
    </div>
  )
}

function RecentBubbles({ messages }: { messages: Message[] }) {
  const recent = messages.slice(-3)
  if (recent.length === 0) return null
  return (
    <div className="recent-bubbles">
      {recent.map(m => <div key={m.id} className="recent-bubble">{m.text}</div>)}
    </div>
  )
}

function MicButton({ continuousMode, isListening, onClick }: { continuousMode: boolean; isListening: boolean; onClick: () => void }) {
  const cls = continuousMode ? 'continuous-listening' : isListening ? 'listening' : ''
  return (
    <button className={`mic-btn${cls ? ` ${cls}` : ''}`} onClick={onClick} title="話す">
      <svg className="mic-icon" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.93V20H9v2h6v-2h-2v-2.07A7 7 0 0 0 19 11h-2z" />
      </svg>
    </button>
  )
}

export default function Home() {
  const v = useVoiceChat()
  return (
    <div className="page">
      <header>文字起こし</header>
      <div className="chat" ref={v.chatRef}>
        {v.messages.slice().reverse().map(m => (
          <ChatBubble key={m.id} message={m} onRemove={() => v.removeMessage(m.id)} onEdit={text => v.updateMessage(m.id, text)} />
        ))}
      </div>
      <div className="bottom-panel">
        <RecentBubbles messages={v.messages} />
        <div className="mic-column">
          <div className={`status ${v.statusType}`}>{v.statusText}</div>
          <MicButton continuousMode={v.continuousMode} isListening={v.isListening} onClick={v.toggleMic} />
        </div>
      </div>
      <div className="controls">
        <ControlButtons
          continuousMode={v.continuousMode}
          onCopyHistory={v.copyHistory} onToggleContinuous={v.toggleContinuousMode}
        />
        <SilenceSetting value={v.silenceTimeout} onChange={v.setSilenceTimeout} />
      </div>
    </div>
  )
}
