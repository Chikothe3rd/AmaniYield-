import { useSyncExternalStore } from 'react'
import { MY_NUMBER, Phone } from './Phone.tsx'
import { getState, REGIONS, reset, subscribe, update, WATER_POINTS } from './store.ts'

const x = (lng: number) => ((lng - 21.5) / 12.5) * 500
const y = (lat: number) => ((-lat - 8) / 11) * 440
const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })

export function App() {
  const { reports, sms, listings } = useSyncExternalStore(subscribe, getState)
  const counts = Object.keys(REGIONS).map(region => ({ region, count: reports.filter(r => r.region === region).length }))

  return (
    <>
      <header className="top">
        <div className="intro">
          <p className="name">AmaniYield</p>
          <h1>Farm help on any phone, with no internet</h1>
          <p>A farmer dials a short code and gets a menu. They can report a dry borehole, find water for animals, or ask if this is a good week to plant.</p>
          <p>Try it on the phone. Press Dial, type a number, then press Send. The planting advice uses a real seven-day forecast.</p>
          <p className="note">This is a prototype. The short code is not live on any network, and what you do here stays in your browser.</p>
        </div>
        <Phone />
      </header>

      <main>
        <section className="office" aria-labelledby="office">
          <div>
            <h2 id="office">What the district office sees</h2>
            <p>Each report from the phone appears here at once. Sample reports are included so the map is not empty.</p>
            <svg viewBox="0 0 500 440" role="img" aria-label={`Dry borehole reports: ${counts.map(c => `${c.region} ${c.count}`).join(', ')}`}>
              {[22, 24, 26, 28, 30, 32].map(lng => <g key={lng}><line x1={x(lng)} x2={x(lng)} y1="0" y2="420" /><text x={x(lng)} y="436" className="axis">{lng}°E</text></g>)}
              {[-10, -12, -14, -16, -18].map(lat => <g key={lat}><line x1="0" x2="500" y1={y(lat)} y2={y(lat)} /><text x="2" y={y(lat) - 4} className="axis start">{-lat}°S</text></g>)}
              {WATER_POINTS.map(p => <path key={p.name} d={`M${x(p.lng)} ${y(p.lat) - 11}c5 7 7 10 7 13a7 7 0 0 1-14 0c0-3 2-6 7-13Z`} className="water"><title>{p.name}</title></path>)}
              {counts.map(({ region, count }) => {
                const { lat, lng } = REGIONS[region]
                return <g key={region}>
                  <circle cx={x(lng)} cy={y(lat)} r={count ? 11 + count * 2 : 4} className={count ? 'dry' : 'town'} />
                  {count > 0 && <text x={x(lng)} y={y(lat) + 5} className="count">{count}</text>}
                  <text x={x(lng)} y={region === 'Livingstone' ? y(lat) + 28 + count * 2 : y(lat) - 18 - count * 2} className="town-name">{region}</text>
                </g>
              })}
            </svg>
            <p className="key"><span className="dot dry-dot" /> Dry borehole reports <svg className="drop" viewBox="0 0 14 20" aria-hidden="true"><path d="M7 0c5 7 7 10 7 13a7 7 0 0 1-14 0c0-3 2-6 7-13Z" /></svg> Working water point (sample)</p>
          </div>
          <div className="lists">
            <h3>Latest reports</h3>
            <ul>{reports.slice(0, 6).map(r => <li key={r.id}><span>{r.region}</span><span>{day.format(new Date(r.at))}{r.sample ? ', sample' : ', from your phone'}</span></li>)}</ul>
            <h3>SMS sent to {MY_NUMBER}</h3>
            {sms.length ? <ul>{sms.slice(0, 3).map(m => <li key={m.id}>{m.message}</li>)}</ul> : <p>None yet. Choose “Find water for animals” on the phone.</p>}
          </div>
        </section>

        <section aria-labelledby="market">
          <h2 id="market">Seedlings for sale</h2>
          <p>Sample listings. Reserving one takes it off sale, and you can undo it.</p>
          <div className="table-wrap"><table>
            <thead><tr><th>Seedlings</th><th className="near">Near</th><th className="num">Trees</th><th className="num">Price</th><th><span className="hidden">Action</span></th></tr></thead>
            <tbody>{listings.map(l => (
              <tr key={l.id} className={l.reserved ? 'gone' : ''}>
                <td>{l.name}</td><td className="near">{l.region}</td><td className="num">{l.quantity}</td><td className="num">K{l.price}</td>
                <td><button onClick={() => update(s => ({ ...s, listings: s.listings.map(i => (i.id === l.id ? { ...i, reserved: !i.reserved } : i)) }))}>{l.reserved ? 'Undo' : 'Reserve'}</button></td>
              </tr>))}</tbody>
          </table></div>
        </section>
      </main>

      <footer>
        <p>Built by Chikoma Sakala. <a href="https://github.com/Chikothe3rd/AmaniYield-">Read the code</a>. Forecast by <a href="https://open-meteo.com/">Open-Meteo</a>.</p>
        <button onClick={reset}>Clear my changes</button>
      </footer>
    </>
  )
}
