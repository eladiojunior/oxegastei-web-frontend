import { useEffect, useRef, useState } from 'react'
import { Fish, Pause, Play } from 'lucide-react'

export const goal = 5

export function Kitten() {
  return (
    <g stroke="#174643" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" fill="#fffdf4">
      <path d="M20 69Q-12 80 -14 49Q-13 42 -7 45Q-3 46 -3 52Q-1 64 16 59" strokeWidth="4" />
      <path d="M21 42Q5 59 12 75L9 80H32L36 73L41 80H64Q69 74 58 70L54 43Z" />
      <path d="M20 75Q31 71 26 63M47 58L49 74" fill="none" />
      <path d="M18 39L-1 51L9 53L4 61L25 51Q46 59 58 48L49 40Z" fill="#f37945" />
      <path d="M12 26L11 4Q11 -1 16 2L30 12Q41 9 52 12L66 2Q70 0 70 5L69 25Q78 52 42 52Q4 53 12 26Z" />
      <path d="M17 11L24 16L17 19ZM64 11L58 16L64 19Z" fill="#ffa28b" stroke="none" />
      <g fill="#174643" stroke="none">
        <ellipse cx="34" cy="29" rx="4" ry="5" /><ellipse cx="59" cy="29" rx="4" ry="5" />
        <path d="M43 33Q47 31 51 33L47 37Z" />
      </g>
      <path d="M41 38Q44 42 47 37Q51 42 54 38M20 32L5 29M20 38L4 40M68 32L78 29M68 38L78 40" fill="none" strokeWidth="2" />
      <path d="M25 36h5M62 36h3" stroke="#ffab92" />
    </g>
  )
}

export default function SnackGame({ onWin }: { onWin: () => void }) {
  const cat = useRef<SVGGElement>(null)
  const fish = useRef<SVGGElement>(null)
  const [score, setScore] = useState(0)
  const [paused, setPaused] = useState(false)
  const [started, setStarted] = useState(false)
  const [calm, setCalm] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [missed, setMissed] = useState(false)
  const game = useRef({ jump: -1, x: 218, y: 109, caught: false })
  const complete = score === goal

  function jump() {
    if (paused || complete) return
    if (calm) {
      setScore(value => Math.min(goal, value + 1))
      return
    }
    setStarted(true)
    if (game.current.jump < 0) game.current.jump = 0
  }

  useEffect(() => {
    if (!complete) return
    const timer = window.setTimeout(onWin, 700)
    return () => window.clearTimeout(timer)
  }, [complete, onWin])

  useEffect(() => {
    if (!started || paused || complete || calm) return
    const state = game.current
    let frame: number
    let previous = performance.now()
    function tick(time: number) {
      const dt = Math.min(0.05, Math.max(0, (time - previous) / 1000))
      previous = time
      // A parabola with a 0.9 s flight and a 111-unit peak.
      if (state.jump >= 0) {
        state.jump += dt / 0.9
        if (state.jump >= 1) state.jump = -1
      }
      const t = Math.max(0, state.jump)
      const lift = 444 * t * (1 - t)
      cat.current?.setAttribute('transform', `translate(66 ${164 - lift}) rotate(${t ? (t - 0.5) * 26 : 0} 40 40)`)
      state.x -= dt * 245
      if (!state.caught && Math.abs(state.x - 111) < 46 && Math.abs(state.y - (194 - lift)) < 41) {
        state.caught = true
        setMissed(false)
        setScore(value => value + 1)
      }
      if (state.x < -25) {
        setMissed(!state.caught)
        state.caught = false
        state.x = 520
        state.y = 88 + Math.random() * 39
      }
      fish.current?.setAttribute('transform', `translate(${state.x} ${state.y})`)
      fish.current?.setAttribute('visibility', state.caught ? 'hidden' : 'visible')
      frame = requestAnimationFrame(tick)
    }
    function hide() { if (document.hidden) setPaused(true) }
    document.addEventListener('visibilitychange', hide)
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [started, paused, complete, calm])

  return (
    <>
      <div className="snack-score">
        <strong role="status">{score} de {goal} petiscos</strong>
        <span aria-hidden="true">{Array.from({ length: goal }, (_, i) =>
          <Fish key={i} size={21} fill={i < score ? '#ffb441' : 'none'} color={i < score ? '#93450f' : '#a0b3ad'} />)}</span>
      </div>
      <button type="button" className="snack-stage" aria-label={paused ? 'Continuar jogo' : 'Pular para pegar o petisco'}
        onClick={() => paused ? setPaused(false) : jump()}>
        <svg viewBox="0 0 500 280" aria-hidden="true">
          <rect width="500" height="280" fill="#b9ebe1" />
          <circle cx="403" cy="69" r="43" fill="#ffdd83" />
          <path fill="#fffdf4" d="M28 56q-1-15 19-15a22 22 0 0 1 43 3q23-3 24 12ZM273 87q0-9 13-9a18 18 0 0 1 35-3q22-1 21 12Z" />
          <path d="M0 170Q90 102 210 171T500 142V280H0" fill="#83cbb7" />
          <path d="M0 203Q130 130 270 195Q390 138 500 184V280H0" fill="#55ab95" />
          <g fill="#fff2ce">
            <path d="M238 240V191H306V240M363 240V175H425V240" />
            <path d="M303 240V207H365V240" fill="#ffc580" />
          </g>
          <path d="M229 193L272 164L315 193ZM354 177L394 149L434 177ZM296 209L335 184L371 209Z" fill="#cd6343" />
          <path d="M251 240V207H265V240M277 207H294V220H277ZM380 192H395V207H380ZM404 240V191H416V240" fill="#23625e" />
          <path d="M0 230Q87 206 175 228T350 225Q440 204 500 231V280H0" fill="#2c8573" />
          <path d="M465 242V144M464 185Q440 185 440 164M465 207Q486 207 486 182M15 240V181M16 214Q36 214 36 196" stroke="#1b655b" strokeWidth="13" fill="none" strokeLinecap="round" />
          <path d="M0 242H500V280H0" fill="#dc8656" />
          <path d="M0 246H500" stroke="#ffd399" strokeWidth="10" />
          <path d="M20 264h46m29 8h24m76-9h25m171 3h68" stroke="#b85a3a" strokeWidth="6" strokeLinecap="round" />
          <ellipse cx="99" cy="245" rx="51" ry="6" fill="#984c38" opacity=".4" />
          <g ref={cat} transform="translate(66 164)"><Kitten /></g>
          <g ref={fish} transform={calm ? `translate(${180 + score * 42} 118)` : 'translate(218 109)'} visibility={complete ? 'hidden' : undefined}>
            <path d="M-24 0Q-10 -24 10 -6L23 -15V15L10 6Q-10 24 -24 0Z" stroke="#92491e" fill="#ffb832" strokeLinejoin="round" strokeWidth="3" />
            <circle cx="-12" cy="-2" r="2.8" fill="#603519" />
            <path d="M-21 -25V-15M-26 -20H-16M1 -32V-24M-3 -28H5" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
          </g>
        </svg>
        <span>{complete ? 'Conseguiu!' : paused ? 'Continuar' : !started && !calm ? 'Toque para começar' : 'Pular'}</span>
      </button>
      <p>{calm ? 'Toque no cenário ou pressione Espaço para pegar cada petisco.' :
        missed ? 'Quase! Pule quando o peixe estiver chegando perto do gatinho.' :
          'Toque no cenário ou pressione Espaço para pular quando o peixe se aproximar.'}</p>
      <div className="snack-controls">
        <label><input type="checkbox" checked={calm} onChange={event => {
          setCalm(event.target.checked)
          setPaused(false)
          setMissed(false)
          if (fish.current) fish.current.removeAttribute('visibility')
          cat.current?.setAttribute('transform', 'translate(66 164)')
        }} /> Sem movimento</label>
        {!calm && started && !complete && <button type="button" onClick={() => setPaused(!paused)}>
          {paused ? <Play size={16} /> : <Pause size={16} />}{paused ? 'Continuar' : 'Pausar'}
        </button>}
      </div>
    </>
  )
}
