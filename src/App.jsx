import { useEffect, useMemo, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { Float, Stars } from '@react-three/drei'
import gsap from 'gsap'
import { ArrowUpRight, BadgeCheck, ChevronRight, Crown, Gamepad2, Gem, Menu, MessageCircle, Search, ShieldCheck, Sparkles, Swords, X, Zap } from 'lucide-react'

const guilds = [
  { id: 1, name: 'NIGHT RAIDERS', tag: 'NTR', level: 7, members: '48/55', glory: '2.8M', price: '₹4,999', type: 'Elite', color: '#9d6bff', desc: 'A high-level competitive guild with a strong ranked squad, active leadership and premium visual identity.', perks: ['Level 7 guild', 'High glory record', 'Active competitive community', 'Transfer assistance'] },
  { id: 2, name: 'ROYAL REBELS', tag: 'RBL', level: 6, members: '42/55', glory: '1.9M', price: '₹3,499', type: 'Popular', color: '#e6b85c', desc: 'A polished guild for players who want a recognisable name and an established community.', perks: ['Level 6 guild', 'Established member base', 'Custom tag identity', 'Transfer assistance'] },
  { id: 3, name: 'VOID ESPORTS', tag: 'VOID', level: 5, members: '36/55', glory: '1.2M', price: '₹2,499', type: 'Rising', color: '#54d8df', desc: 'A rising guild with room to grow, ideal for building your own esports community.', perks: ['Level 5 guild', 'Growth potential', 'Competitive-ready identity', 'Transfer assistance'] },
]

function Orb() {
  return <Float speed={1.5} rotationIntensity={1.2} floatIntensity={1.4}>
    <mesh><icosahedronGeometry args={[1.25, 1]} /><meshStandardMaterial color="#7c4dff" metalness={0.8} roughness={0.18} wireframe /></mesh>
  </Float>
}

function Scene() {
  return <div className="scene"><Canvas camera={{ position: [0, 0, 5] }}><ambientLight intensity={1.5} /><pointLight position={[3, 3, 4]} intensity={35} color="#8c63ff" /><pointLight position={[-3, -2, 2]} intensity={18} color="#28d8e7" /><Stars radius={70} depth={35} count={1400} factor={3} fade speed={0.5} /><Orb /></Canvas></div>
}

export default function App() {
  const [active, setActive] = useState('Home')
  const [selected, setSelected] = useState(null)
  const [search, setSearch] = useState('')
  const [mobileMenu, setMobileMenu] = useState(false)
  const [loginOpen, setLoginOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const [form, setForm] = useState({ name: '', contact: '', message: '' })
  const [login, setLogin] = useState({ email: '', password: '' })

  useEffect(() => {
    gsap.fromTo('.hero-copy > *', { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, stagger: 0.12, ease: 'power3.out' })
  }, [])

  const filtered = useMemo(() => guilds.filter(g => (g.name + g.tag + g.type).toLowerCase().includes(search.toLowerCase())), [search])
  const nav = ['Home', 'Guilds', 'Glory Store', 'About', 'Contact']

  function go(item) { setActive(item); setSelected(null); setMobileMenu(false); document.getElementById('content')?.scrollIntoView({ behavior: 'smooth' }) }
  function sendContact(e) { e.preventDefault(); setNotice('Thanks! Contact form preview submitted. Connect a backend to receive enquiries.'); setForm({ name: '', contact: '', message: '' }) }
  function submitLogin(e) { e.preventDefault(); setNotice('Login UI is ready. Secure sign-in will be enabled after Firebase setup.'); setLoginOpen(false) }

  return <div className="app-shell">
    <div className="ambient ambient-one" /><div className="ambient ambient-two" />
    <header className="topbar">
      <a className="brand" href="#" onClick={() => go('Home')}><span className="brand-mark"><Crown size={19}/></span><span>GUILD<span className="brand-accent">VERSE</span><small>THE ELITE MARKETPLACE</small></span></a>
      <nav className={mobileMenu ? 'nav-links open' : 'nav-links'}>{nav.map(n => <button key={n} className={active === n ? 'nav-item active' : 'nav-item'} onClick={() => go(n)}>{n}</button>)}</nav>
      <div className="top-actions"><button className="login-btn" onClick={() => setLoginOpen(true)}>Sign in <ArrowUpRight size={15}/></button><button className="menu-btn" onClick={() => setMobileMenu(!mobileMenu)}>{mobileMenu ? <X/> : <Menu/>}</button></div>
    </header>

    <main>
      {active === 'Home' && !selected && <section className="hero">
        <Scene />
        <div className="hero-copy"><div className="eyebrow"><span className="pulse-dot"/> THE NEXT LEVEL OF GUILD TRADING</div><h1>OWN YOUR<br/><span className="gradient-text">LEGACY.</span></h1><p className="hero-desc">Discover elite Free Fire guilds. Build your reputation. Get the Glory you deserve.</p><div className="hero-buttons"><button className="primary-btn" onClick={() => go('Guilds')}>Explore guilds <ChevronRight size={18}/></button><button className="ghost-btn" onClick={() => go('Glory Store')}><Zap size={16}/> Buy Glory</button></div><div className="hero-proof"><div className="proof-item"><strong>PREMIUM</strong><span>Curated listings</span></div><i/><div className="proof-item"><strong>SECURE</strong><span>Guided transfers</span></div><i/><div className="proof-item"><strong>24/7</strong><span>Support channel</span></div></div></div>
        <div className="hero-side-label">FREE FIRE • GUILD MARKETPLACE</div>
        <div className="hero-bottom"><span>01 / DISCOVER</span><span>SCROLL TO EXPLORE ↓</span></div>
      </section>}

      <section id="content" className="content-section">
        {selected ? <div className="detail-view">
          <button className="back-link" onClick={() => setSelected(null)}>← Back to guilds</button>
          <div className="detail-grid"><div className="detail-art" style={{'--guild-color': selected.color}}><div className="detail-rings"/><div className="guild-emblem"><Crown size={58}/><strong>{selected.tag}</strong></div><span className="art-caption">GUILDVERSE VERIFIED LISTING</span></div>
          <div className="detail-info"><div className="eyebrow"><BadgeCheck size={14}/> {selected.type.toUpperCase()} LISTING</div><h2>{selected.name}</h2><p>{selected.desc}</p><div className="stats-grid"><div><small>GUILD LEVEL</small><strong>{selected.level}</strong></div><div><small>MEMBERS</small><strong>{selected.members}</strong></div><div><small>TOTAL GLORY</small><strong>{selected.glory}</strong></div></div><h4>Listing highlights</h4><ul className="perks">{selected.perks.map(p => <li key={p}><ShieldCheck size={15}/>{p}</li>)}</ul><div className="detail-buy"><strong>{selected.price}</strong><button className="primary-btn" onClick={() => setNotice('Enquiry noted. Add your WhatsApp/contact details in the Contact section to continue.')}>Enquire now <ArrowUpRight size={17}/></button></div><small className="disclaimer">Demo listing and indicative price. Verify ownership and transfer details before any payment.</small></div></div>
        </div> : active === 'Home' ? <><div className="section-heading"><div><div className="eyebrow">HANDPICKED FOR YOU</div><h2>FEATURED <span className="gradient-text">GUILDS</span></h2></div><button className="text-link" onClick={() => go('Guilds')}>View all guilds <ArrowUpRight size={16}/></button></div><GuildGrid items={guilds.slice(0, 3)} onSelect={setSelected}/><div className="feature-strip"><div className="feature-icon"><ShieldCheck/></div><div><strong>Trade with clarity.</strong><span>Review listing details and speak with the seller before making a decision.</span></div><button onClick={() => go('About')}>How it works <ArrowUpRight size={16}/></button></div></> :
        active === 'Guilds' ? <><div className="eyebrow">THE COLLECTION</div><div className="section-heading"><h2>EXPLORE <span className="gradient-text">GUILDS</span></h2><label className="search-box"><Search size={17}/><input placeholder="Search guilds..." value={search} onChange={e => setSearch(e.target.value)}/></label></div><GuildGrid items={filtered} onSelect={setSelected}/>{filtered.length === 0 && <p className="empty">No guilds match that search.</p>}</> :
        active === 'Glory Store' ? <><div className="eyebrow">POWER UP YOUR PRESENCE</div><h2>GLORY <span className="gradient-text">STORE</span></h2><p className="section-intro">Choose a Glory package and send an enquiry. Final availability and delivery terms must be confirmed with the seller.</p><div className="package-grid">{[{n:'STARTER',v:'10,000',p:'₹99'},{n:'BOOST',v:'50,000',p:'₹399',hot:true},{n:'ELITE',v:'1,00,000',p:'₹699'}].map(x => <div className={x.hot ? 'package-card highlighted' : 'package-card'} key={x.n}>{x.hot && <span className="popular-tag">MOST POPULAR</span>}<Gem size={26}/><small>{x.n} PACKAGE</small><strong>{x.v}</strong><span className="glory-label">GLORY POINTS</span><h3>{x.p}</h3><button className="outline-btn" onClick={() => setNotice(x.n + ' package selected. Confirm availability and payment details with the seller.')}>Select package <ArrowUpRight size={15}/></button></div>)}</div><p className="disclaimer">Illustrative packages and prices only. This site is not affiliated with Garena. Confirm all terms before paying.</p></> :
        active === 'About' ? <><div className="eyebrow">WHO WE ARE</div><h2>BUILT FOR THE <span className="gradient-text">COMMUNITY.</span></h2><p className="section-intro">GuildVerse is a concept marketplace designed to make discovering guild listings and Glory offers simple, clear and premium. Browse the catalogue, inspect listing information and contact the seller before proceeding.</p><div className="about-cards"><div><Swords/><h3>Discover</h3><p>Explore guild listings with clear stats and highlights.</p></div><div><ShieldCheck/><h3>Review</h3><p>Ask questions and verify every detail before a transaction.</p></div><div><MessageCircle/><h3>Connect</h3><p>Reach out to the seller for availability and next steps.</p></div></div></> :
        <><div className="eyebrow">WE'RE HERE TO HELP</div><h2>LET'S <span className="gradient-text">TALK.</span></h2><p className="section-intro">Have a question about a guild or Glory package? Send an enquiry.</p><form className="contact-form" onSubmit={sendContact}><label>Your name<input required value={form.name} onChange={e => setForm({...form,name:e.target.value})} placeholder="Enter your name"/></label><label>Email or WhatsApp<input required value={form.contact} onChange={e => setForm({...form,contact:e.target.value})} placeholder="How can we reach you?"/></label><label>Message<textarea required rows="5" value={form.message} onChange={e => setForm({...form,message:e.target.value})} placeholder="Tell us what you're looking for..."/></label><button className="primary-btn">Send enquiry <ArrowUpRight size={16}/></button></form></>}
      </section>
    </main>

    <footer><a className="brand" href="#" onClick={() => go('Home')}><span className="brand-mark"><Crown size={17}/></span><span>GUILD<span className="brand-accent">VERSE</span><small>THE ELITE MARKETPLACE</small></span></a><span>© 2026 GUILDVERSE. COMMUNITY FIRST.</span><span>NOT AFFILIATED WITH GARENA OR FREE FIRE.</span></footer>

    {loginOpen && <div className="modal-backdrop" onClick={() => setLoginOpen(false)}><form className="login-modal" onSubmit={submitLogin} onClick={e => e.stopPropagation()}><button type="button" className="modal-close" onClick={() => setLoginOpen(false)}><X/></button><div className="brand-mark large"><Crown/></div><div className="eyebrow">WELCOME BACK</div><h2>ENTER THE <span className="gradient-text">VERSE.</span></h2><label>Email<input type="email" required value={login.email} onChange={e => setLogin({...login,email:e.target.value})} placeholder="you@example.com"/></label><label>Password<input type="password" required value={login.password} onChange={e => setLogin({...login,password:e.target.value})} placeholder="Your password"/></label><button className="primary-btn full">Continue <ArrowUpRight size={16}/></button><small className="disclaimer">Demo interface only. Authentication is not connected yet.</small></form></div>}
    {notice && <div className="toast" role="status">{notice}<button onClick={() => setNotice('')}><X size={16}/></button></div>}
  </div>
}

function GuildGrid({ items, onSelect }) {
  return <div className="guild-grid">{items.map(g => <article className="guild-card" key={g.id} onClick={() => onSelect(g)}><div className="card-art" style={{'--guild-color':g.color}}><div className="card-orbit"/><div className="card-crest"><Crown size={27}/><strong>{g.tag}</strong></div><span className="card-level">LVL {g.level}</span><span className="card-type">{g.type}</span></div><div className="card-body"><div className="card-title"><h3>{g.name}</h3><BadgeCheck size={16}/></div><div className="card-stats"><span><small>MEMBERS</small><b>{g.members}</b></span><span><small>GLORY</small><b>{g.glory}</b></span></div><div className="card-footer"><strong>{g.price}</strong><span>View details <ChevronRight size={15}/></span></div></div></article>)}</div>
}