import { useState } from 'react'
import { answer } from '../../core/menu.ts'
import { browserServices } from './store.ts'

export const MY_NUMBER = '+260 97 000 0001'
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#']
const CODE = '*384*26#'

export function Phone() {
  const [screen, setScreen] = useState<string | null>(null)
  const [history, setHistory] = useState<string[]>([])
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const inSession = screen?.startsWith('CON ') ?? false

  async function step(keys: string[]) {
    setBusy(true); setTyped('')
    setScreen(await answer(MY_NUMBER, keys.join('*'), browserServices))
    setHistory(keys); setBusy(false)
  }
  function press(key: string) {
    if (busy) return
    if (inSession) setTyped(t => t + key)
    else { setScreen(null); setTyped(t => (screen ? key : t + key)) }
  }
  const call = () => { if (!busy) inSession ? typed && step([...history, typed]) : step([]) }
  const hangUp = () => { setScreen(null); setTyped(''); setHistory([]) }

  return (
    <div className="phone" role="group" aria-label="Practice phone">
      <div className="screen" aria-live="polite">
        {busy ? <p>Please wait...</p> : screen
          ? <><p>{screen.slice(4)}</p>{inSession ? <p className="typed">Reply: {typed}<span className="cursor" /></p> : <p className="closed">Session ended</p>}</>
          : <><p>{typed || CODE}</p><p className="closed">Press the green key to dial</p></>}
      </div>
      <div className="call-keys">
        <button className="call" onClick={call} disabled={busy}>{inSession ? 'Send' : 'Dial'}</button>
        <button className="hang" onClick={hangUp} disabled={busy}>End</button>
      </div>
      <div className="keys">{KEYS.map(key => <button key={key} onClick={() => press(key)}>{key}</button>)}</div>
    </div>
  )
}
