import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { auth, db, firebaseConfigured } from './firebase'
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where, writeBatch, runTransaction } from 'firebase/firestore'
import { createUserWithEmailAndPassword, getIdTokenResult, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, updateProfile } from 'firebase/auth'
import gsap from 'gsap'
import {
  ArrowRight, ArrowUpRight, BadgeCheck, Bell, Check, ChevronRight, CircleHelp,
  Clock3, Crown, Gem, Headset, LayoutDashboard, Menu, MessageCircle, Package,
  Search, ShieldCheck, ShoppingBag, Sparkles, Swords, Ticket, Truck, UserRound,
  Wallet, X, Zap, Youtube
} from 'lucide-react'

const guilds = [
  { id: 'g-101', name: 'NIGHT RAIDERS', tag: 'NTR', level: 7, members: '48/55', glory: '2.8M', price: 4999, type: 'Elite', color: '#9d6bff', desc: 'A high-level competitive guild with an established identity and room for its next chapter.', perks: ['Level 7 guild', '2.8M listed glory', '48 of 55 member slots shown', 'Guided ownership-transfer assistance'] },
  { id: 'g-102', name: 'ROYAL REBELS', tag: 'RBL', level: 6, members: '42/55', glory: '1.9M', price: 3499, type: 'Popular', color: '#e6b85c', desc: 'A recognisable guild identity for players building an active community.', perks: ['Level 6 guild', '1.9M listed glory', 'Established member base', 'Guided ownership-transfer assistance'] },
  { id: 'g-103', name: 'VOID ESPORTS', tag: 'VOID', level: 5, members: '36/55', glory: '1.2M', price: 2499, type: 'Rising', color: '#54d8df', desc: 'A growing guild with a competitive-ready identity and room to develop.', perks: ['Level 5 guild', '1.2M listed glory', 'Growth potential', 'Guided ownership-transfer assistance'] },
  { id: 'g-104', name: 'EMBER LEGION', tag: 'EMBR', level: 6, members: '51/55', glory: '2.1M', price: 3799, type: 'Featured', color: '#ff806b', desc: 'A bold guild identity with an active-looking roster snapshot.', perks: ['Level 6 guild', '2.1M listed glory', 'Roster snapshot shown', 'Guided ownership-transfer assistance'] },
  { id: 'g-105', name: 'FROST BORN', tag: 'FROST', level: 4, members: '29/55', glory: '850K', price: 1799, type: 'Value', color: '#69b9ff', desc: 'A value listing for players who want to grow a guild from a solid base.', perks: ['Level 4 guild', '850K listed glory', 'Room for new members', 'Guided ownership-transfer assistance'] },
  { id: 'g-106', name: 'ONYX ELITE', tag: 'ONYX', level: 7, members: '45/55', glory: '2.6M', price: 4599, type: 'Elite', color: '#c1a3ff', desc: 'A premium visual identity with a high-level guild listing.', perks: ['Level 7 guild', '2.6M listed glory', 'Premium guild identity', 'Guided ownership-transfer assistance'] },
]
const packages = [{ name: 'STARTER', value: '10,000', price: 99 }, { name: 'BOOST', value: '50,000', price: 399, hot: true }, { name: 'ELITE', value: '1,00,000', price: 699 }]
const money = n => '₹' + Number(n).toLocaleString('en-IN')
const demoOrder = { id: 'GV-2026-001', item: 'NIGHT RAIDERS', amount: 4999, status: 'Transfer review', date: 'Demo order', step: 2 }
const ADMIN_EMAIL = 'adrixgamer01@gmail.com'

const Scene = lazy(() => import('./Scene'))

function GuildGrid({ items, onSelect }) {
  if (!items.length) return <div className="empty-state"><Search size={25}/><strong>No guilds found</strong><span>Try another name or clear your search.</span></div>
  return <div className="guild-grid">{items.map(g => <article className="guild-card" key={g.id} onClick={() => onSelect(g)}><div className="card-art" style={{'--guild-color':g.color}}><div className="card-orbit"/><div className="card-crest"><Crown size={27}/><strong>{g.tag}</strong></div><span className="card-level">LVL {g.level}</span><span className="card-type">{g.type}</span></div><div className="card-body"><div className="card-title"><h3>{g.name}</h3><BadgeCheck size={16}/></div><div className="card-stats"><span><small>MEMBERS</small><b>{g.members}</b></span><span><small>GLORY</small><b>{g.glory}</b></span></div><div className="card-footer"><strong>{money(g.price)}</strong><span>{g.stockStatus === 'sold' ? 'SOLD' : g.stockStatus === 'paused' ? 'PAUSED' : g.stockStatus === 'reserved' ? 'RESERVED' : 'View details'} <ChevronRight size={15}/></span></div></div></article>)}</div>
}

function StatusPill({ children, tone = 'purple' }) { return <span className={'status-pill ' + tone}>{children}</span> }

function TransferTimeline({ current = 1 }) {
  const steps = ['Order placed', 'Payment pending', 'Payment verified', 'Admin approval', 'Guild transfer', 'Completed']
  const completed = current >= 5
  const progress = Math.max(0, Math.min(100, (current / 5) * 100))
  return <div className={'timeline ' + (completed ? 'timeline-completed' : '')}><div className="timeline-progress-track"><span className="timeline-progress-fill" style={{ width: progress + '%' }}/></div>{steps.map((step, i) => { const done = i < current || (completed && i === current); return <div className={'timeline-step ' + (done ? 'done' : i === current ? 'current' : '')} key={step}><span className="timeline-dot">{done ? <Check size={12}/> : i + 1}</span><div><strong>{step}</strong><small>{done ? 'Completed' : i === current ? 'Current stage' : 'Waiting'}</small></div></div> })}</div>
}

export default function App() {
  const [active, setActive] = useState('Home')
  const [selected, setSelected] = useState(null)
  const [search, setSearch] = useState('')
  const [mobileMenu, setMobileMenu] = useState(false)
  const [loginOpen, setLoginOpen] = useState(false)
  const [hiddenAdminLogin, setHiddenAdminLogin] = useState(false)
  const [footerTapCount, setFooterTapCount] = useState(0)
  const [lastFooterTap, setLastFooterTap] = useState(0)
  const [loginMode, setLoginMode] = useState('signin')
  const [profileOpen, setProfileOpen] = useState(false)
  const [signedInUser, setSignedInUser] = useState(null)
  const [notice, setNotice] = useState('')
  const [order, setOrder] = useState(null)
  const [orderHistory, setOrderHistory] = useState([])
  const [customGuildName, setCustomGuildName] = useState('')
  const [ordersStorageKey, setOrdersStorageKey] = useState('guildverse-orders-guest')
  const [ordersReady, setOrdersReady] = useState(!firebaseConfigured)
  const [form, setForm] = useState({ name: '', contact: '', message: '' })
  const [login, setLogin] = useState({ email: '', password: '' })
  const [adminOtpRequired, setAdminOtpRequired] = useState(false)
  const [adminOtp, setAdminOtp] = useState('')
  const [adminOtpBusy, setAdminOtpBusy] = useState(false)
  const [adminSessionUid, setAdminSessionUid] = useState(null)
  const [supportTab, setSupportTab] = useState('faq')
  const [supportTickets, setSupportTickets] = useState([])
  const [ticketForm, setTicketForm] = useState({ subject: '', message: '', orderId: '' })
  const [ticketSaving, setTicketSaving] = useState(false)
  const [ticketStorageMode, setTicketStorageMode] = useState('device')
  const [ticketReplyDrafts, setTicketReplyDrafts] = useState({})
  const [ticketReplySaving, setTicketReplySaving] = useState({})
  const [adminData, setAdminData] = useState({ guilds: [], orders: [], tickets: [], stock: [], deposits: [], users: [] })
  const [adminUserSearch, setAdminUserSearch] = useState('')
  const [adminOrderSearch, setAdminOrderSearch] = useState('')
  const [adminOrderFilter, setAdminOrderFilter] = useState('all')
  const [adminTicketSearch, setAdminTicketSearch] = useState('')
  const [adminTicketFilter, setAdminTicketFilter] = useState('all')
  const [adminDepositSearch, setAdminDepositSearch] = useState('')
  const [adminDepositFilter, setAdminDepositFilter] = useState('pending')
  const [walletBalance, setWalletBalance] = useState(0)
  const [walletDeposits, setWalletDeposits] = useState([])
  const [walletAmountChoice, setWalletAmountChoice] = useState('')
  const [walletCustomAmount, setWalletCustomAmount] = useState('')
  const [walletMethodsOpen, setWalletMethodsOpen] = useState(false)
  const [walletMethod, setWalletMethod] = useState('')
  const [walletSaving, setWalletSaving] = useState(false)
  const [adminLoading, setAdminLoading] = useState(false)
  const [adminError, setAdminError] = useState('')
  const [adminReloadToken, setAdminReloadToken] = useState(0)
  const [publicGuilds, setPublicGuilds] = useState(null)
  const [adminGuildSaving, setAdminGuildSaving] = useState(false)
  const [adminGuildEditingId, setAdminGuildEditingId] = useState(null)
  const [adminAnnouncements, setAdminAnnouncements] = useState([])
  const [publicAnnouncements, setPublicAnnouncements] = useState([])
  const [announcementForm, setAnnouncementForm] = useState({ title: '', message: '', status: 'draft' })
  const [announcementSaving, setAnnouncementSaving] = useState(false)
  const [stockForm, setStockForm] = useState({ guildId: '', status: 'available', note: '' })
  const [stockSaving, setStockSaving] = useState(false)
  const [adminGuildForm, setAdminGuildForm] = useState({ name: '', tag: '', level: '1', members: '0/55', glory: '0', price: '', type: 'Featured', color: '#9d6bff', desc: '', perks: '', status: 'draft' })

  useEffect(() => { gsap.fromTo('.hero-copy > *', { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, stagger: 0.12, ease: 'power3.out' }) }, [active])

  useEffect(() => {
    if (!firebaseConfigured) return
    return onAuthStateChanged(auth, async user => {
      setOrdersReady(false)
      const storageKey = user ? `guildverse-orders-${user.uid}` : 'guildverse-orders-guest'
      setOrdersStorageKey(storageKey)
      try {
        const savedOrders = JSON.parse(window.localStorage.getItem(storageKey) || '[]')
        setOrderHistory(Array.isArray(savedOrders) ? savedOrders : [])
        setOrder(Array.isArray(savedOrders) && savedOrders.length ? savedOrders[0] : null)
      } catch {
        setOrderHistory([])
        setOrder(null)
      }
      setOrdersReady(true)
      let adminClaim = false
      if (user && user.email?.toLowerCase() === ADMIN_EMAIL && user.emailVerified) {
        try {
          const tokenResult = await getIdTokenResult(user)
          adminClaim = user.uid === adminSessionUid && tokenResult.claims.admin === true && Number(tokenResult.claims.adminAuthExpiresAt || 0) > Date.now()
        } catch (error) {
          console.warn('Could not read admin authorization claim:', error)
        }
      }
      setSignedInUser(user ? { uid: user.uid, email: user.email || '', displayName: user.displayName || '', isAdmin: adminClaim } : null)
      setProfileOpen(false)
      if (!user || !db) return
      try {
        const profileRef = doc(db, 'users', user.uid)
        const profileSnap = await getDoc(profileRef)
        if (!profileSnap.exists()) {
          await setDoc(profileRef, {
            displayName: user.displayName || user.email?.split('@')[0] || '',
            email: user.email || '',
            createdAt: serverTimestamp(),
            photoURL: user.photoURL || ''
          })
        }
      } catch (error) {
        console.warn('Firestore profile sync is waiting for published security rules:', error)
      }
    })
  }, [adminSessionUid])

  useEffect(() => {
    const key = `guildverse-tickets-${signedInUser?.uid || 'guest'}`
    try {
      const saved = JSON.parse(window.localStorage.getItem(key) || '[]')
      setSupportTickets(Array.isArray(saved) ? saved : [])
    } catch {
      setSupportTickets([])
    }
    if (!signedInUser || !db) {
      setTicketStorageMode('device')
      return
    }
    let cancelled = false
    getDocs(query(collection(db, 'support_tickets'), where('userId', '==', signedInUser.uid)))
      .then(snapshot => {
        if (cancelled) return
        const cloudTickets = snapshot.docs.map(item => ({ id: item.id, ...item.data(), source: 'cloud' }))
          .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0))
        setSupportTickets(previous => {
          const local = previous.filter(item => !cloudTickets.some(cloud => cloud.id === item.id))
          return [...cloudTickets, ...local].sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0))
        })
        setTicketStorageMode('cloud')
      })
      .catch(error => {
        console.warn('Support ticket cloud read unavailable:', error)
        if (!cancelled) setTicketStorageMode('device')
      })
    return () => { cancelled = true }
  }, [signedInUser])

  useEffect(() => {
    const key = `guildverse-tickets-${signedInUser?.uid || 'guest'}`
    try { window.localStorage.setItem(key, JSON.stringify(supportTickets)) }
    catch (error) { console.warn('Could not save local support tickets:', error) }
  }, [supportTickets, signedInUser])

  useEffect(() => {
    if (!signedInUser || !db) { setWalletBalance(0); setWalletDeposits([]); return }
    let cancelled = false
    Promise.all([
      getDoc(doc(db, 'wallets', signedInUser.uid)),
      getDocs(query(collection(db, 'wallet_deposits'), where('userId', '==', signedInUser.uid)))
    ]).then(([walletSnap, depositSnap]) => {
      if (cancelled) return
      setWalletBalance(Number(walletSnap.exists() ? walletSnap.data().balance : 0))
      setWalletDeposits(depositSnap.docs.map(item => ({ id: item.id, ...item.data() })).sort((a,b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)))
    }).catch(error => console.warn('Wallet data is waiting for Firestore rules:', error))
    return () => { cancelled = true }
  }, [signedInUser])

  async function submitWalletDeposit(event) {
    event.preventDefault()
    if (!signedInUser || !db) { setNotice('Wallet deposits require a signed-in account and Firestore connection.'); return }
    const amount = Number(walletAmountChoice || walletCustomAmount)
    if (!Number.isFinite(amount) || !Number.isInteger(amount) || amount < 50) { setNotice('Minimum wallet deposit is ₹50. Enter a whole-number amount.'); return }
    if (!walletMethod) { setNotice('Choose a payment method to continue.'); return }
    setWalletSaving(true)
    try {
      const created = await addDoc(collection(db, 'wallet_deposits'), {
        userId: signedInUser.uid, amount, method: walletMethod, status: 'Pending',
        mode: 'preview_manual_review', createdAt: serverTimestamp()
      })
      const request = { id: created.id, userId: signedInUser.uid, amount, method: walletMethod, status: 'Pending', createdAt: null }
      setWalletDeposits(previous => [request, ...previous])
      setWalletAmountChoice(''); setWalletCustomAmount(''); setWalletMethod(''); setWalletMethodsOpen(false)
      setNotice('Deposit request submitted. No money was collected; admin review is pending.')
    } catch (error) {
      console.warn('Wallet deposit request failed:', error)
      setNotice('Could not submit deposit request. Check that the latest Firestore rules are published.')
    } finally { setWalletSaving(false) }
  }

  async function approveWalletDeposit(item) {
    if (!signedInUser?.isAdmin || !db || item.status !== 'Pending') return
    try {
      await runTransaction(db, async transaction => {
        const depositRef = doc(db, 'wallet_deposits', item.id)
        const walletRef = doc(db, 'wallets', item.userId)
        const depositSnap = await transaction.get(depositRef)
        if (!depositSnap.exists() || depositSnap.data().status !== 'Pending') throw new Error('This request has already been reviewed.')
        const walletSnap = await transaction.get(walletRef)
        const currentBalance = Number(walletSnap.exists() ? walletSnap.data().balance : 0)
        transaction.set(walletRef, { userId: item.userId, balance: currentBalance + Number(item.amount), updatedAt: serverTimestamp() }, { merge: true })
        transaction.update(depositRef, { status: 'Approved', reviewedAt: serverTimestamp(), reviewedBy: signedInUser.uid })
      })
      setAdminData(previous => ({ ...previous, deposits: previous.deposits.map(row => row.id === item.id ? { ...row, status: 'Approved' } : row) }))
      setNotice('Preview wallet credited by ₹' + Number(item.amount).toLocaleString('en-IN') + '. This is not a real-money payment confirmation.')
    } catch (error) {
      console.warn('Wallet approval failed:', error)
      setNotice('Could not approve this request. Refresh admin data and check Firestore rules.')
    }
  }

  async function submitSupportTicket(event) {
    event.preventDefault()
    if (!signedInUser) {
      setNotice('Please sign in before creating a support ticket.')
      setLoginOpen(true)
      return
    }
    const subject = ticketForm.subject.trim()
    const message = ticketForm.message.trim()
    const orderId = ticketForm.orderId.trim()
    if (!subject || subject.length > 120 || message.length < 10 || message.length > 3000) {
      setNotice('Add a subject (up to 120 characters) and a message between 10 and 3000 characters.')
      return
    }
    setTicketSaving(true)
    const localTicket = {
      id: `LOCAL-${Date.now()}`, userId: signedInUser.uid, subject, message,
      ...(orderId ? { orderId } : {}), status: 'open',
      createdAtMs: Date.now(), source: 'device'
    }
    try {
      if (!db) throw new Error('Firestore is not configured')
      const created = await addDoc(collection(db, 'support_tickets'), {
        userId: signedInUser.uid, subject, message,
        ...(orderId ? { orderId } : {}), status: 'open', createdAt: serverTimestamp()
      })
      setSupportTickets(previous => [{ ...localTicket, id: created.id, source: 'cloud' }, ...previous])
      setTicketStorageMode('cloud')
      setNotice('Support ticket submitted successfully.')
    } catch (error) {
      setSupportTickets(previous => [localTicket, ...previous])
      setTicketStorageMode('device')
      setNotice('Ticket saved on this device only. It was not sent to support because Firestore rules or connection are not ready.')
      console.warn('Support ticket was saved locally, not submitted:', error)
    } finally {
      setTicketSaving(false)
      setTicketForm({ subject: '', message: '', orderId: '' })
    }
  }

  // A tiny, premium UI tick generated locally with Web Audio (no external sound file).
  // Pointer-down keeps playback inside the user's gesture, including on mobile Safari.
  useEffect(() => {
    let audioContext
    const playClick = (event) => {
      const target = event.target instanceof Element ? event.target : null
      const control = target?.closest('button, a, .guild-card, summary')
      if (!control || control.matches(':disabled') || control.getAttribute('aria-disabled') === 'true') return
      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext
        if (!AudioContextClass) return
        audioContext ||= new AudioContextClass()
        if (audioContext.state === 'suspended') audioContext.resume()
        const now = audioContext.currentTime
        // Crisp two-layer sci-fi menu tick, closer to a polished game UI.
        const makeTone = (type, from, to, peak, duration, delay = 0) => {
          const oscillator = audioContext.createOscillator()
          const gain = audioContext.createGain()
          oscillator.type = type
          oscillator.frequency.setValueAtTime(from, now + delay)
          oscillator.frequency.exponentialRampToValueAtTime(to, now + delay + duration)
          gain.gain.setValueAtTime(0.0001, now + delay)
          gain.gain.exponentialRampToValueAtTime(peak, now + delay + 0.004)
          gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration)
          oscillator.connect(gain)
          gain.connect(audioContext.destination)
          oscillator.start(now + delay)
          oscillator.stop(now + delay + duration + 0.01)
        }
        makeTone('triangle', 1050, 520, 0.032, 0.075)
        makeTone('sine', 260, 170, 0.014, 0.095, 0.008)
      } catch {
        // Sound is an enhancement; never interrupt navigation if audio is unavailable.
      }
    }
    document.addEventListener('pointerdown', playClick, { passive: true })
    return () => {
      document.removeEventListener('pointerdown', playClick)
      audioContext?.close()
    }
  }, [])
  const catalogueGuilds = publicGuilds ?? guilds
  const filtered = useMemo(() => catalogueGuilds.filter(g => (g.name + g.tag + g.type).toLowerCase().includes(search.toLowerCase())), [search, publicGuilds])
  const filteredAdminOrders = useMemo(() => adminData.orders.filter(item => {
    const q = adminOrderSearch.trim().toLowerCase()
    const matchesSearch = !q || [item.id, item.item, item.userId, item.requestedGuildName, item.status].some(value => String(value || '').toLowerCase().includes(q))
    const status = String(item.status || 'Request received').toLowerCase()
    const matchesFilter = adminOrderFilter === 'all' || (adminOrderFilter === 'pending' && ['request received', 'payment pending'].includes(status)) || (adminOrderFilter === 'verified' && ['payment verified', 'admin approved'].includes(status)) || (adminOrderFilter === 'transfer' && ['transfer in progress', 'awaiting buyer confirmation'].includes(status)) || (adminOrderFilter === 'completed' && status === 'completed') || (adminOrderFilter === 'closed' && ['cancelled', 'rejected'].includes(status))
    return matchesSearch && matchesFilter
  }), [adminData.orders, adminOrderSearch, adminOrderFilter])
  const filteredAdminTickets = useMemo(() => adminData.tickets.filter(item => {
    const q = adminTicketSearch.trim().toLowerCase()
    const matchesSearch = !q || [item.id, item.subject, item.orderId, item.userId, item.message].some(value => String(value || '').toLowerCase().includes(q))
    const status = String(item.status || 'open').toLowerCase()
    const matchesFilter = adminTicketFilter === 'all' || (adminTicketFilter === 'open' && ['open', 'answered'].includes(status)) || (adminTicketFilter === 'closed' && ['closed', 'resolved'].includes(status))
    return matchesSearch && matchesFilter
  }), [adminData.tickets, adminTicketSearch, adminTicketFilter])
  const filteredAdminDeposits = useMemo(() => adminData.deposits.filter(item => {
    const q = adminDepositSearch.trim().toLowerCase()
    const matchesSearch = !q || [item.id, item.userId, item.method, item.status].some(value => String(value || '').toLowerCase().includes(q))
    const status = String(item.status || 'Pending').toLowerCase()
    const matchesFilter = adminDepositFilter === 'all' || (adminDepositFilter === 'pending' && status === 'pending') || (adminDepositFilter === 'approved' && status === 'approved')
    return matchesSearch && matchesFilter
  }), [adminData.deposits, adminDepositSearch, adminDepositFilter])
  const nav = ['Home', 'Guilds', 'Glory Store', 'My Orders', 'Support', ...(signedInUser?.isAdmin ? ['Admin'] : []), 'About', 'Contact']

  function go(item) { setActive(item); setSelected(null); setMobileMenu(false); document.getElementById('content')?.scrollIntoView({ behavior: 'smooth' }) }
  function handleFooterBrandTap(e) {
    e.preventDefault()
    const now = Date.now()
    const nextCount = now - lastFooterTap > 2500 ? 1 : footerTapCount + 1
    setLastFooterTap(now)
    setFooterTapCount(nextCount)
    if (nextCount >= 5) {
      setFooterTapCount(0)
      setHiddenAdminLogin(true)
      setLoginMode('signin')
      setLoginOpen(true)
      setNotice('Private admin sign-in opened. Access is restricted to the authorised admin account.')
    }
  }
  async function startOrder(item, guildName = '') {
    const date = new Date().toLocaleDateString('en-IN')
    const isGuildOrder = Boolean(item.tag || item.level)
    const requestedGuildName = String(guildName || '').trim()
    if (isGuildOrder && !requestedGuildName) { setNotice('Please enter the name you want for your guild.'); return }
    if (requestedGuildName.length > 12) { setNotice('Guild name must be 12 characters or fewer.'); return }
    let newOrder = { id: 'GV-' + Date.now().toString().slice(-7), item: item.name || item.label, ...(requestedGuildName ? { requestedGuildName } : {}), amount: Number(item.price) || 0, status: 'Payment pending', date, step: 1, source: 'device' }
    if (signedInUser && db) {
      try {
        const created = await addDoc(collection(db, 'orders'), { userId: signedInUser.uid, item: newOrder.item, ...(requestedGuildName ? { requestedGuildName } : {}), amount: newOrder.amount, status: 'Payment pending', date, step: 1, buyerConfirmed: false, createdAt: serverTimestamp() })
        newOrder = { ...newOrder, id: created.id, source: 'cloud' }
        setNotice('Order saved. Payment is a preview step only right now—no money was collected and transfer has not started.')
      } catch (error) {
        console.warn('Cloud order request could not be saved:', error)
        setNotice('Cloud order could not be saved. No payment was taken. Please try again later.')
        return
      }
    } else {
      setNotice('Preview order saved on this device only. Sign in to save it to your account. Payment is not enabled and no money was collected.')
    }
    setCustomGuildName('')
    setOrder(newOrder)
    setOrderHistory(previous => [newOrder, ...previous.filter(row => row.id !== newOrder.id)])
    setSelected(null); setActive('My Orders')
    setTimeout(() => document.getElementById('content')?.scrollIntoView({ behavior: 'smooth' }), 50)
  }
  useEffect(() => {
    if (!signedInUser || !db) return
    let cancelled = false
    getDocs(query(collection(db, 'orders'), where('userId', '==', signedInUser.uid)))
      .then(snapshot => {
        if (cancelled) return
        const cloudOrders = snapshot.docs.map(item => ({ id: item.id, ...item.data(), source: 'cloud' })).sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0))
        setOrderHistory(previous => [...cloudOrders, ...previous.filter(row => !cloudOrders.some(cloud => cloud.id === row.id))])
        if (cloudOrders.length) setOrder(current => current || cloudOrders[0])
      })
      .catch(error => console.warn('Cloud order history unavailable:', error))
    return () => { cancelled = true }
  }, [signedInUser])

  useEffect(() => {
    if (active !== 'Admin' || !signedInUser?.isAdmin || !db) return
    let cancelled = false
    setAdminLoading(true); setAdminError('')
    Promise.all(['guilds', 'orders', 'support_tickets', 'guild_stock', 'announcements', 'wallet_deposits', 'users'].map(name => getDocs(collection(db, name))))
      .then(([guildSnap, orderSnap, ticketSnap, stockSnap, announcementSnap, depositSnap, userSnap]) => {
        if (cancelled) return
        const rows = snap => snap.docs.map(item => ({ id: item.id, ...item.data() }))
        setAdminData({ guilds: rows(guildSnap), orders: rows(orderSnap), tickets: rows(ticketSnap), stock: rows(stockSnap), deposits: rows(depositSnap).sort((a,b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)), users: rows(userSnap).sort((a,b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)) })
        setAdminAnnouncements(rows(announcementSnap).sort((a,b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)))
      })
      .catch(error => { if (!cancelled) setAdminError('Admin data could not load. Check that the Firebase admin custom claim and Firestore rules are configured.'); console.warn('Admin dashboard read failed:', error) })
      .finally(() => { if (!cancelled) setAdminLoading(false) })
    return () => { cancelled = true }
  }, [active, signedInUser, adminReloadToken])

  useEffect(() => {
    if (!db) return
    let cancelled = false
    getDocs(query(collection(db, 'guilds'), where('status', '==', 'published')))
      .then(snapshot => {
        if (cancelled) return
        const rows = snapshot.docs.map(item => ({ id: item.id, ...item.data() }))
        setPublicGuilds(rows)
      })
      .catch(error => {
        console.warn('Published guild catalogue unavailable; showing preview listings:', error)
      })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (!db) return
    let cancelled = false
    getDocs(query(collection(db, 'announcements'), where('status', '==', 'published')))
      .then(snapshot => {
        if (!cancelled) setPublicAnnouncements(snapshot.docs.map(item => ({ id: item.id, ...item.data() })))
      })
      .catch(error => console.warn('Public announcements unavailable:', error))
    return () => { cancelled = true }
  }, [])

  async function refreshPublishedGuilds() {
    if (!db) return
    try {
      const snapshot = await getDocs(query(collection(db, 'guilds'), where('status', '==', 'published')))
      setPublicGuilds(snapshot.docs.map(item => ({ id: item.id, ...item.data() })))
    } catch (error) {
      console.warn('Could not refresh published guilds:', error)
    }
  }

  async function refreshMyTickets() {
    if (!signedInUser || !db) {
      setNotice('Sign in to refresh your cloud support tickets.')
      return
    }
    try {
      const snapshot = await getDocs(query(collection(db, 'support_tickets'), where('userId', '==', signedInUser.uid)))
      const rows = snapshot.docs.map(item => ({ id: item.id, ...item.data(), source: 'cloud' })).sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0))
      setSupportTickets(previous => [...rows, ...previous.filter(row => !rows.some(cloud => cloud.id === row.id))])
      setTicketStorageMode('cloud')
      setNotice('Your support tickets are up to date.')
    } catch (error) {
      console.warn('Support ticket refresh failed:', error)
      setNotice('Could not refresh tickets. Check your connection and Firestore rules.')
    }
  }

  async function refreshMyOrders() {
    if (!signedInUser || !db) {
      setNotice('Sign in to refresh cloud order statuses.')
      return
    }
    try {
      const snapshot = await getDocs(query(collection(db, 'orders'), where('userId', '==', signedInUser.uid)))
      const rows = snapshot.docs.map(item => ({ id: item.id, ...item.data(), source: 'cloud' })).sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0))
      setOrderHistory(previous => [...rows, ...previous.filter(row => !rows.some(cloud => cloud.id === row.id))])
      setOrder(current => rows.find(row => row.id === current?.id) || current || rows[0] || null)
      setNotice('Your cloud order statuses are up to date.')
    } catch (error) {
      console.warn('Order refresh failed:', error)
      setNotice('Could not refresh orders. Check your connection and Firestore rules.')
    }
  }

  async function updateAdminOrder(item, status) {
    if (!signedInUser?.isAdmin || !db) return
    const stepByStatus = { 'Request received': 0, 'Payment pending': 1, 'Payment verified': 2, 'Admin approved': 3, 'Transfer in progress': 4, 'Awaiting buyer confirmation': 4, 'Completed': 5, 'Cancelled': 0, 'Rejected': 0 }
    try {
      await updateDoc(doc(db, 'orders', item.id), { status, step: stepByStatus[status] ?? 0, updatedAt: serverTimestamp() })
      const updated = { ...item, status, step: stepByStatus[status] ?? 0 }
      setAdminData(previous => ({ ...previous, orders: previous.orders.map(row => row.id === item.id ? updated : row) }))
      setOrderHistory(previous => previous.map(row => row.id === item.id ? { ...row, status, step: stepByStatus[status] ?? 0 } : row))
      setOrder(current => current?.id === item.id ? { ...current, status, step: stepByStatus[status] ?? 0 } : current)
      setNotice('Order ' + item.id + ' updated to ' + status + '.')
    } catch (error) {
      console.warn('Order status update failed:', error)
      setNotice('Order update failed. Confirm that the latest Firestore rules are published.')
    }
  }

  async function confirmBuyerReceipt(item) {
    if (!signedInUser || !db || item.status !== 'Awaiting buyer confirmation') return
    try {
      await updateDoc(doc(db, 'orders', item.id), { buyerConfirmed: true, buyerConfirmedAt: serverTimestamp() })
      setOrderHistory(previous => previous.map(row => row.id === item.id ? { ...row, buyerConfirmed: true } : row))
      setOrder(current => current?.id === item.id ? { ...current, buyerConfirmed: true } : current)
      setNotice('Receipt confirmation recorded. Admin will complete the order after review.')
    } catch (error) {
      console.warn('Buyer confirmation failed:', error)
      setNotice('Could not record confirmation. Please check your connection and Firestore rules.')
    }
  }

  async function replySupportTicket(item) {
    if (!signedInUser?.isAdmin || !db) return
    const reply = (ticketReplyDrafts[item.id] || '').trim()
    if (!reply || reply.length > 3000) {
      setNotice('Write a reply between 1 and 3000 characters.')
      return
    }
    setTicketReplySaving(previous => ({ ...previous, [item.id]: true }))
    try {
      await updateDoc(doc(db, 'support_tickets', item.id), { adminReply: reply, adminReplyAt: serverTimestamp(), status: 'answered' })
      setAdminData(previous => ({ ...previous, tickets: previous.tickets.map(row => row.id === item.id ? { ...row, adminReply: reply, status: 'answered' } : row) }))
      setTicketReplyDrafts(previous => ({ ...previous, [item.id]: '' }))
      setNotice('Reply saved to the ticket. No email notification is sent.')
    } catch (error) {
      console.warn('Ticket reply failed:', error)
      setNotice('Could not save reply. Check Firestore rules.')
    } finally {
      setTicketReplySaving(previous => ({ ...previous, [item.id]: false }))
    }
  }

  async function setTicketStatus(item, status) {
    if (!signedInUser?.isAdmin || !db) return
    try {
      await updateDoc(doc(db, 'support_tickets', item.id), { status, updatedAt: serverTimestamp() })
      setAdminData(previous => ({ ...previous, tickets: previous.tickets.map(row => row.id === item.id ? { ...row, status } : row) }))
      setNotice('Ticket marked ' + status + '.')
    } catch (error) {
      console.warn('Ticket status update failed:', error)
      setNotice('Could not update ticket. Check Firestore rules.')
    }
  }

  async function saveStockRecord(event) {
    event.preventDefault()
    if (!signedInUser?.isAdmin || !db || !stockForm.guildId) return
    const guild = adminData.guilds.find(row => row.id === stockForm.guildId)
    if (!guild) return
    setStockSaving(true)
    try {
      const existing = adminData.stock.find(row => row.guildId === guild.id)
      const stockRef = existing ? doc(db, 'guild_stock', existing.id) : doc(collection(db, 'guild_stock'))
      const payload = { guildId: guild.id, guildName: guild.name, status: stockForm.status, note: stockForm.note.trim().slice(0, 300), updatedAt: serverTimestamp() }
      const batch = writeBatch(db)
      batch.update(doc(db, 'guilds', guild.id), { stockStatus: stockForm.status, updatedAt: serverTimestamp() })
      if (existing) batch.update(stockRef, payload)
      else batch.set(stockRef, { ...payload, createdAt: serverTimestamp() })
      await batch.commit()
      setAdminData(previous => ({
        ...previous,
        stock: existing
          ? previous.stock.map(row => row.id === existing.id ? { ...row, ...payload } : row)
          : [{ id: stockRef.id, ...payload }, ...previous.stock],
        guilds: previous.guilds.map(row => row.id === guild.id ? { ...row, stockStatus: stockForm.status } : row)
      }))
      await refreshPublishedGuilds()
      setStockForm({ guildId: '', status: 'available', note: '' })
      setNotice('Guild stock status saved.')
    } catch (error) {
      console.warn('Stock update failed:', error)
      setNotice('Could not save stock. No partial stock change was applied; check Firestore admin permissions.')
    } finally { setStockSaving(false) }
  }

  async function createAdminGuild(event) {
    event.preventDefault()
    if (!signedInUser?.isAdmin || !db) {
      setNotice('Admin access and Firestore connection are required.')
      return
    }
    const name = adminGuildForm.name.trim()
    const tag = adminGuildForm.tag.trim().toUpperCase()
    const price = Number(adminGuildForm.price)
    const level = Number(adminGuildForm.level)
    if (!name || !tag || !Number.isFinite(price) || price < 0 || !Number.isInteger(level) || level < 1 || level > 10) {
      setNotice('Enter a guild name, tag, valid price and level (1–10).')
      return
    }
    setAdminGuildSaving(true)
    try {
      const payload = {
        name, tag, level, members: adminGuildForm.members.trim() || '0/55',
        glory: adminGuildForm.glory.trim() || '—', price,
        type: adminGuildForm.type, color: adminGuildForm.color,
        desc: adminGuildForm.desc.trim() || 'Guild listing added by the GUILD SHOP admin.',
        perks: adminGuildForm.perks.split('\n').map(item => item.trim()).filter(Boolean).slice(0, 8),
        status: adminGuildForm.status, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
      }
      let row
      if (adminGuildEditingId) {
        const { createdAt, ...updatePayload } = payload
        await updateDoc(doc(db, 'guilds', adminGuildEditingId), { ...updatePayload, updatedAt: serverTimestamp() })
        row = { id: adminGuildEditingId, ...payload }
        setAdminData(previous => ({ ...previous, guilds: previous.guilds.map(g => g.id === adminGuildEditingId ? row : g) }))
      } else {
        const created = await addDoc(collection(db, 'guilds'), payload)
        row = { id: created.id, ...payload }
        setAdminData(previous => ({ ...previous, guilds: [row, ...previous.guilds] }))
      }
      await refreshPublishedGuilds()
      setAdminGuildForm({ name: '', tag: '', level: '1', members: '0/55', glory: '0', price: '', type: 'Featured', color: '#9d6bff', desc: '', perks: '', status: 'draft' })
      setAdminGuildEditingId(null)
      setNotice(adminGuildEditingId ? 'Guild listing updated.' : payload.status === 'published' ? 'Guild added and published to the public catalogue.' : 'Guild saved as draft. Publish it when it is ready.')
    } catch (error) {
      console.warn('Guild creation failed:', error)
      setNotice('Could not save guild. Check admin claim and Firestore rules.')
    } finally {
      setAdminGuildSaving(false)
    }
  }

  async function changeGuildStatus(item) {
    if (!signedInUser?.isAdmin || !db) return
    const nextStatus = item.status === 'published' ? 'draft' : 'published'
    try {
      await updateDoc(doc(db, 'guilds', item.id), { status: nextStatus, updatedAt: serverTimestamp() })
      setAdminData(previous => ({ ...previous, guilds: previous.guilds.map(g => g.id === item.id ? { ...g, status: nextStatus } : g) }))
      await refreshPublishedGuilds()
      setNotice(nextStatus === 'published' ? 'Guild published.' : 'Guild moved to drafts.')
    } catch (error) {
      console.warn('Guild status update failed:', error)
      setNotice('Could not update listing. Check Firestore admin permissions.')
    }
  }

  async function removeAdminGuild(item) {
    if (!signedInUser?.isAdmin || !db || !window.confirm('Permanently delete this guild listing?')) return
    try {
      await deleteDoc(doc(db, 'guilds', item.id))
      setAdminData(previous => ({ ...previous, guilds: previous.guilds.filter(g => g.id !== item.id) }))
      await refreshPublishedGuilds()
      setNotice('Guild listing deleted.')
    } catch (error) {
      console.warn('Guild deletion failed:', error)
      setNotice('Could not delete listing. Check Firestore admin permissions.')
    }
  }

  function editAdminGuild(item) {
    setAdminGuildEditingId(item.id)
    setAdminGuildForm({
      name: item.name || '', tag: item.tag || '', level: String(item.level || 1),
      members: item.members || '0/55', glory: item.glory || '0', price: String(item.price ?? ''),
      type: item.type || 'Featured', color: item.color || '#9d6bff',
      desc: item.desc || '', perks: Array.isArray(item.perks) ? item.perks.join('\n') : '',
      status: item.status || 'draft'
    })
    document.querySelector('.admin-create-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  async function saveAnnouncement(event) {
    event.preventDefault()
    if (!signedInUser?.isAdmin || !db) return
    const title = announcementForm.title.trim()
    const message = announcementForm.message.trim()
    if (!title || title.length > 90 || !message || message.length > 1200) {
      setNotice('Announcement title must be under 90 characters and message under 1200.')
      return
    }
    setAnnouncementSaving(true)
    try {
      const payload = { title, message, status: announcementForm.status, updatedAt: serverTimestamp() }
      const created = await addDoc(collection(db, 'announcements'), { ...payload, createdAt: serverTimestamp() })
      setAdminAnnouncements(previous => [{ id: created.id, ...payload }, ...previous])
      setAnnouncementForm({ title: '', message: '', status: 'draft' })
      setNotice(payload.status === 'published' ? 'Announcement published on Home.' : 'Announcement saved as draft.')
    } catch (error) {
      console.warn('Announcement save failed:', error)
      setNotice('Announcement could not be saved. Check Firestore rules.')
    } finally {
      setAnnouncementSaving(false)
    }
  }

  async function toggleAnnouncement(item) {
    const status = item.status === 'published' ? 'draft' : 'published'
    try {
      await updateDoc(doc(db, 'announcements', item.id), { status, updatedAt: serverTimestamp() })
      setAdminAnnouncements(previous => previous.map(a => a.id === item.id ? { ...a, status } : a))
      setNotice(status === 'published' ? 'Announcement published.' : 'Announcement moved to drafts.')
    } catch (error) {
      console.warn('Announcement status update failed:', error)
      setNotice('Could not update announcement. Check Firestore rules.')
    }
  }

  async function deleteAnnouncement(item) {
    if (!window.confirm('Delete this announcement permanently?')) return
    try {
      await deleteDoc(doc(db, 'announcements', item.id))
      setAdminAnnouncements(previous => previous.filter(a => a.id !== item.id))
      setNotice('Announcement deleted.')
    } catch (error) {
      console.warn('Announcement delete failed:', error)
      setNotice('Could not delete announcement. Check Firestore rules.')
    }
  }

  async function sendContact(e) {
    e.preventDefault()
    if (!signedInUser || !db) {
      setNotice('Please sign in to send an enquiry securely through Support.')
      setLoginOpen(true)
      return
    }
    const subject = ('General enquiry — ' + form.name.trim()).slice(0, 120)
    const message = form.message.trim() + '\n\nPreferred contact: ' + form.contact.trim()
    if (!form.name.trim() || !form.contact.trim() || message.length < 10 || message.length > 3000) {
      setNotice('Please complete all fields. The message must be under 3000 characters.')
      return
    }
    try {
      await addDoc(collection(db, 'support_tickets'), { userId: signedInUser.uid, subject, message, status: 'open', createdAt: serverTimestamp() })
      setNotice('Enquiry submitted to the GUILD SHOP support queue. Replies appear under Support → My tickets.')
      setForm({ name: '', contact: '', message: '' })
      go('Support')
      setSupportTab('tickets')
    } catch (error) {
      console.warn('Contact enquiry could not be submitted:', error)
      setNotice('Enquiry could not be sent. Check your connection and published Firestore rules.')
    }
  }
  async function submitLogin(e) {
    e.preventDefault()
    if (!firebaseConfigured) { setNotice('Firebase setup pending: add the VITE_FIREBASE_* values in Vercel, then redeploy.'); return }
    try {
      if (hiddenAdminLogin && loginMode !== 'signin') {
        setLoginMode('signin')
        setNotice('Admin access uses your existing account. Please sign in.')
        return
      }
      const credential = loginMode === 'signup'
        ? await createUserWithEmailAndPassword(auth, login.email.trim(), login.password)
        : await signInWithEmailAndPassword(auth, login.email.trim(), login.password)
      if (loginMode === 'signup') await updateProfile(credential.user, { displayName: login.email.trim().split('@')[0] })
      if (hiddenAdminLogin) {
        if (credential.user.email?.toLowerCase() !== ADMIN_EMAIL || !credential.user.emailVerified) {
          await signOut(auth)
          setNotice('Admin account not authorised. Use the verified owner Gmail account.')
          return
        }
        const idToken = await credential.user.getIdToken()
        const response = await fetch('/api/admin-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + idToken },
          body: JSON.stringify({ action: 'send' })
        })
        const result = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(result.error || 'Could not send admin OTP.')
        setAdminOtpRequired(true)
        setAdminOtp('')
        setNotice('6-digit admin OTP sent to your authorised Gmail. Check Inbox and Spam.')
        return
      }
      setSignedInUser({ uid: credential.user.uid, email: credential.user.email || '', displayName: credential.user.displayName || '', isAdmin: false })
      setProfileOpen(false)
      setNotice(loginMode === 'signup' ? 'Account created successfully.' : 'You are signed in.')
      setLoginOpen(false)
      setLogin({ email: '', password: '' })
      setLoginMode('signin')
    } catch (error) {
      if (hiddenAdminLogin && auth.currentUser) { await signOut(auth).catch(() => {}); setSignedInUser(null); setAdminOtpRequired(false) }
      const messages = { 'auth/invalid-credential': 'Email or password is incorrect.', 'auth/email-already-in-use': 'This email already has an account. Sign in instead.', 'auth/weak-password': 'Use a password with at least 6 characters.', 'auth/invalid-email': 'Enter a valid email address.', 'auth/too-many-requests': 'Too many attempts. Try again later.' }
      setNotice(messages[error.code] || error.message || 'Authentication failed. Please try again.')
    }
  }
  async function verifyAdminOtp(e) {
    e.preventDefault()
    if (!/^\d{6}$/.test(adminOtp)) { setNotice('Enter the 6-digit code from your Gmail.'); return }
    const user = auth.currentUser
    if (!user || user.email?.toLowerCase() !== ADMIN_EMAIL) { setNotice('Admin sign-in expired. Please sign in again.'); setAdminOtpRequired(false); return }
    setAdminOtpBusy(true)
    try {
      const idToken = await user.getIdToken()
      const response = await fetch('/api/admin-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + idToken },
        body: JSON.stringify({ action: 'verify', code: adminOtp })
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.error || 'OTP verification failed.')
      await user.getIdToken(true)
      const tokenResult = await getIdTokenResult(user)
      const isAdmin = tokenResult.claims.admin === true
      if (!isAdmin) throw new Error('Admin permission was not applied. Please try again.')
      setAdminSessionUid(user.uid)
      setSignedInUser({ uid: user.uid, email: user.email || '', displayName: user.displayName || '', isAdmin: true })
      setActive('Admin')
      setProfileOpen(false)
      setLoginOpen(false)
      setHiddenAdminLogin(false)
      setAdminOtpRequired(false)
      setAdminOtp('')
      setLogin({ email: '', password: '' })
      setLoginMode('signin')
      setNotice('Admin OTP verified. Dashboard access granted.')
    } catch (error) {
      setNotice(error.message || 'Could not verify admin OTP.')
    } finally {
      setAdminOtpBusy(false)
    }
  }
  async function resetPassword() {
    if (!firebaseConfigured) { setNotice('Firebase setup pending: add the VITE_FIREBASE_* values in Vercel, then redeploy.'); return }
    if (!login.email.trim()) { setNotice('Enter your email first, then tap Forgot password.'); return }
    try { await sendPasswordResetEmail(auth, login.email.trim()); setNotice('Password reset link sent. Check your email inbox.'); setLoginMode('signin') }
    catch (error) { setNotice(error.code === 'auth/user-not-found' ? 'No account found for this email.' : error.message || 'Could not send reset email.') }
  }
  async function signOutPreview() {
    try { if (firebaseConfigured) await signOut(auth); else setSignedInUser(null); setAdminSessionUid(null); setProfileOpen(false); setNotice('You have signed out.') }
    catch (error) { setNotice(error.message || 'Could not sign out.') }
  }

  return <div className="app-shell">
    <div className="ambient ambient-one"/><div className="ambient ambient-two"/>
    <header className="topbar">
      <a className="brand" href="#" onClick={e => {e.preventDefault();go('Home')}}><span className="brand-mark"><Crown size={19}/></span><span>GUILD<span className="brand-accent">SHOP</span><small>THE ELITE MARKETPLACE</small></span></a>
      <nav className={mobileMenu ? 'nav-links open' : 'nav-links'}>{nav.map(n => <button key={n} className={active === n ? 'nav-item active' : 'nav-item'} onClick={() => go(n)}>{n}</button>)}</nav>
      <div className="top-actions">{signedInUser ? <div className="profile-wrap"><button className="profile-trigger" onClick={() => setProfileOpen(!profileOpen)} aria-label="Open profile menu" aria-expanded={profileOpen}><UserRound size={18}/><span>Profile</span><ChevronRight size={14}/></button>{profileOpen && <div className="profile-dropdown"><div className="profile-heading"><span className="profile-avatar"><UserRound size={21}/></span><div><strong>{signedInUser.displayName || 'My Account'}</strong><small>Firebase account</small></div></div><div className="profile-detail"><small>EMAIL ADDRESS</small><strong>{signedInUser.email}</strong></div><div className="profile-detail"><small>ACCOUNT STATUS</small><strong className="profile-status">Signed in securely</strong></div><div className="profile-wallet-summary"><span><Wallet size={15}/> WALLET BALANCE</span><strong>{money(walletBalance)}</strong></div><button className="profile-menu-item" onClick={() => { setProfileOpen(false); go('Wallet') }}><Wallet size={15}/> My wallet <ChevronRight size={14}/></button><button className="profile-menu-item" onClick={() => { setProfileOpen(false); go("My Orders") }}><Package size={15}/> My orders <ChevronRight size={14}/></button><button className="profile-menu-item" onClick={() => { setProfileOpen(false); go("Support") }}><Headset size={15}/> Help & support <ChevronRight size={14}/></button><button className="profile-signout" onClick={signOutPreview}>Sign out</button><small className="profile-footnote">Your sign-in is connected to Firebase. Profile storage activates after Firestore rules are published.</small></div>}</div> : <button className="login-btn" onClick={() => { setLoginMode("signin"); setLoginOpen(true) }}>Sign in <ArrowUpRight size={15}/></button>}<button className="menu-btn" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Toggle menu">{mobileMenu ? <X/> : <Menu/>}</button></div>
    </header>

    <main>
      {active === 'Home' && !selected && <div className="home-community-top">{publicAnnouncements.slice(0,2).map(item=><article className="public-announcement" key={item.id}><span className="eyebrow"><Bell size={12}/> GUILD SHOP UPDATE</span><strong>{item.title}</strong><p>{item.message}</p></article>)}<div className="community-panel"><div className="community-youtube"><div className="youtube-mark avatar-frame"><img src="https://avatarsapi.com/youtube/%40adrixgamer_01?size=400" alt="@adrixgamer_01 channel avatar" onError={e => { e.currentTarget.style.display = "none"; e.currentTarget.parentElement.classList.add("avatar-fallback") }}/><Youtube className="avatar-fallback-icon" size={23}/></div><div className="community-copy"><span className="eyebrow">CREATOR CHANNEL</span><strong>@adrixgamer_01</strong><small>Follow the channel for videos and GUILD SHOP news</small></div><a className="youtube-visit" href="https://www.youtube.com/@adrixgamer_01" target="_blank" rel="noreferrer">Visit channel <ArrowUpRight size={15}/></a></div><div className="updates-banner"><div className="updates-tag"><Sparkles size={14}/> GUILD SHOP UPDATES</div><strong>Stay tuned for the latest updates!</strong><p>New announcements, features and important news will appear here.</p><span className="updates-live">ANNOUNCEMENT BOARD</span></div></div></div>}
      {active === 'Home' && !selected && <section className="hero"><Suspense fallback={<div className="scene scene-loading"/>}><Scene/></Suspense><div className="hero-copy"><div className="eyebrow"><span className="pulse-dot"/> THE NEXT LEVEL OF GUILD TRADING</div><h1>OWN YOUR<br/><span className="gradient-text">LEGACY.</span></h1><p className="hero-desc">Discover elite Free Fire guild listings. Review every detail. Follow a clear, guided transfer journey.</p><div className="hero-buttons"><button className="primary-btn" onClick={() => go('Guilds')}>Explore guilds <ChevronRight size={18}/></button><button className="ghost-btn" onClick={() => go('Glory Store')}><Zap size={16}/> Glory Store</button></div><div className="hero-proof"><div className="proof-item"><strong>CURATED</strong><span>Guild listings</span></div><i/><div className="proof-item"><strong>TRACKABLE</strong><span>Order journey</span></div><i/><div className="proof-item"><strong>HUMAN-VERIFIED</strong><span>Transfer step</span></div></div></div><div className="hero-side-label">FREE FIRE • GUILD MARKETPLACE</div><div className="hero-bottom"><span>01 / DISCOVER</span><span>SCROLL TO EXPLORE ↓</span></div></section>}

      <section id="content" className="content-section">
        {selected ? <div className="detail-view"><button className="back-link" onClick={() => setSelected(null)}>← Back to guilds</button><div className="detail-grid"><div className="detail-art" style={{'--guild-color': selected.color}}><div className="detail-rings"/><div className="guild-emblem"><Crown size={58}/><strong>{selected.tag}</strong></div><span className="art-caption">GUILD SHOP LISTING PREVIEW</span></div><div className="detail-info"><div className="eyebrow"><BadgeCheck size={14}/> {selected.type.toUpperCase()} LISTING</div><h2>{selected.name}</h2><p>{selected.desc}</p><div className="stats-grid"><div><small>GUILD LEVEL</small><strong>{selected.level}</strong></div><div><small>MEMBERS</small><strong>{selected.members}</strong></div><div><small>TOTAL GLORY</small><strong>{selected.glory}</strong></div></div><h4>Listing highlights</h4><ul className="perks">{selected.perks.map(p => <li key={p}><ShieldCheck size={15}/>{p}</li>)}</ul><div className="guild-name-customise"><label htmlFor="custom-guild-name">CUSTOM GUILD NAME</label><input id="custom-guild-name" type="text" maxLength="12" value={customGuildName} onChange={e => setCustomGuildName(e.target.value)} placeholder="Type the name you want for this guild"/><small>This name will be attached to your order for admin review.</small></div><div className="detail-buy"><strong>{money(selected.price)}</strong><button className="primary-btn" disabled={['sold','paused','reserved'].includes(selected.stockStatus)} onClick={() => startOrder(selected, customGuildName)}>{['sold','paused','reserved'].includes(selected.stockStatus) ? 'Currently unavailable' : 'Continue to order'} <ArrowUpRight size={17}/></button></div><small className="disclaimer">Sample listing and price for design preview. Verify ownership, availability and transfer eligibility before payment.</small></div></div></div> :
        active === 'Home' ? <><div className="section-heading"><div><div className="eyebrow">JUST ADDED TO THE COLLECTION</div><h2>LATEST <span className="gradient-text">GUILDS</span></h2></div><span className="status-pill">LATEST 3</span></div><GuildGrid items={[...catalogueGuilds].slice(-3).reverse()} onSelect={setSelected}/><div className="explore-all-panel"><div><div className="eyebrow">FIND YOUR NEXT GUILD</div><h3>EXPLORE ALL <span className="gradient-text">GUILDS</span></h3><p>Browse the full collection, compare listings and discover more guilds.</p></div><button className="primary-btn" onClick={() => go('Guilds')}>Explore guilds <ArrowRight size={17}/></button></div><div className="feature-strip"><div className="feature-icon"><ShieldCheck/></div><div><strong>A clearer transfer journey.</strong><span>Order tracking, seller review and buyer confirmation are designed into the workflow.</span></div><button onClick={() => go('About')}>How it works <ArrowUpRight size={16}/></button></div><div className="mini-stats"><div><strong>01</strong><span>Browse listings</span></div><div><strong>02</strong><span>Request transfer</span></div><div><strong>03</strong><span>Track each step</span></div><div><strong>04</strong><span>Confirm completion</span></div></div></> :
        active === 'Guilds' ? <><div className="eyebrow">THE COLLECTION</div><div className="section-heading"><h2>EXPLORE <span className="gradient-text">GUILDS</span></h2><label className="search-box"><Search size={17}/><input placeholder="Search guilds..." value={search} onChange={e => setSearch(e.target.value)}/></label></div><GuildGrid items={filtered} onSelect={setSelected}/><p className="disclaimer">{publicGuilds === null ? 'Preview catalogue: sample listings are shown until the published Firestore catalogue is available.' : publicGuilds.length ? 'Showing published GUILD SHOP listings. Confirm ownership and transfer eligibility before payment.' : 'No published guilds are available right now. Please check back later.'}</p></> :
        active === 'Glory Store' ? <><div className="eyebrow">POWER UP YOUR PRESENCE</div><h2>GLORY <span className="gradient-text">STORE</span></h2><p className="section-intro">Browse example packages. Actual Glory fulfilment requires an approved supplier and a verified delivery process.</p><div className="package-grid">{packages.map(x => <div className={x.hot ? 'package-card highlighted' : 'package-card'} key={x.name}>{x.hot && <span className="popular-tag">MOST POPULAR</span>}<Gem size={26}/><small>{x.name} PACKAGE</small><strong>{x.value}</strong><span className="glory-label">GLORY POINTS</span><h3>{money(x.price)}</h3><button className="outline-btn" onClick={() => startOrder({name:x.name+' Glory package',price:x.price})}>Request package <ArrowUpRight size={15}/></button></div>)}</div><p className="disclaimer">Illustrative packages and prices only. Not affiliated with Garena or Free Fire.</p></> :
        active === 'My Orders' ? <><div className="eyebrow">YOUR PURCHASE JOURNEY</div><h2>MY <span className="gradient-text">ORDERS</span></h2><p className="section-intro">Your requests, references and transfer milestones — all in one place.</p>{orderHistory.length > 0 && <div className="order-history"><div className="order-history-heading"><div><strong>RECENT REQUESTS</strong><small>{orderHistory.length} saved request{orderHistory.length===1?'':'s'}</small></div><div className="admin-row-actions"><span className="status-pill">{orderHistory.some(row => row.source === 'cloud') ? 'CLOUD + DEVICE' : 'DEVICE PREVIEW'}</span><button className="outline-btn" onClick={refreshMyOrders}>Refresh status</button></div></div><div className="order-history-list">{orderHistory.map(item => <button type="button" className={'order-history-item '+(order?.id===item.id?'active':'')} key={item.id} onClick={() => setOrder(item)}><span className="order-history-icon"><Package size={17}/></span><span className="order-history-copy"><strong>{item.item}</strong><small>{item.id} · {item.date}</small></span><span className="order-history-price">{money(item.amount)}</span><ChevronRight size={16}/></button>)}</div></div>}{order ? <div className="order-panel"><div className="order-top"><div><small>ORDER REFERENCE</small><h3>{order.id}</h3></div><StatusPill tone="amber">{order.status}</StatusPill></div><div className="order-meta"><div><small>ITEM</small><strong>{order.item}</strong></div><div><small>YOUR GUILD NAME</small><strong>{order.requestedGuildName || 'Not applicable'}</strong></div><div><small>ORDER VALUE</small><strong>{money(order.amount)}</strong></div><div><small>CREATED</small><strong>{order.date}</strong></div></div><div className="order-progress-heading"><strong>TRANSFER PROGRESS</strong><small>Current stage: {order.status || 'Request received'}</small></div><TransferTimeline current={order.step}/><div className="order-note"><ShieldCheck size={18}/><span>{order.status === 'Completed' ? 'Your order is marked complete. The completed progress line is green.' : 'Payment checkout is not connected yet. This is the planned payment step only—do not send money. After a future verified payment, admin approval and guild transfer will follow.'}</span></div>{order.status === 'Awaiting buyer confirmation' && !order.buyerConfirmed && <button className="primary-btn" onClick={() => confirmBuyerReceipt(order)}>Confirm receipt <Check size={15}/></button>}{order.buyerConfirmed && <p className="disclaimer">You confirmed receipt. Admin review is still required to close the order.</p>}<button className="outline-btn" onClick={() => go('Support')}>Need help with this order <ArrowRight size={15}/></button></div> : <div className="empty-state"><Package size={28}/><strong>No orders yet</strong><span>Your guild and Glory requests will appear here.</span><button className="primary-btn" onClick={() => go('Guilds')}>Browse guilds <ArrowRight size={15}/></button></div>}<div className="notice-card"><Bell size={18}/><span><strong>Preview mode:</strong> signed-in requests are saved in Firestore and visible to admin; guest requests stay on this device. No payment is collected. Payment verification and in-game transfer are not live and must be handled manually after eligibility checks.</span></div></> :
        active === 'Wallet' ? <><div className="eyebrow">YOUR GUILD SHOP BALANCE</div><h2>MY <span className="gradient-text">WALLET</span></h2><p className="section-intro">Choose a deposit amount and submit a request for admin review. Your preview balance changes only after admin approval.</p><div className="wallet-balance-card"><small>AVAILABLE PREVIEW BALANCE</small><strong>{money(walletBalance)}</strong><span><ShieldCheck size={14}/> Admin-approved credits only</span></div><form className="wallet-deposit-panel" onSubmit={submitWalletDeposit}><div className="wallet-panel-heading"><strong>ADD MONEY TO WALLET</strong><small>Minimum deposit {money(50)}</small></div><div className="wallet-amount-grid">{[50,100,200,300,500,1000].map(amount=><button type="button" key={amount} className={'wallet-amount-option '+(walletAmountChoice===String(amount)?'selected':'')} onClick={()=>{setWalletAmountChoice(String(amount));setWalletCustomAmount('');setWalletMethodsOpen(true);setWalletMethod('')}}>{money(amount)}</button>)}</div><label className="wallet-custom-label">OR ENTER CUSTOM AMOUNT<input type="number" min="50" step="1" value={walletCustomAmount} onChange={e=>{setWalletCustomAmount(e.target.value);setWalletAmountChoice('');setWalletMethodsOpen(Boolean(e.target.value));setWalletMethod('')}} placeholder="Enter amount (minimum ₹50)"/></label>{walletMethodsOpen && Number(walletAmountChoice || walletCustomAmount)>=50 && <div className="wallet-methods-reveal"><div className="wallet-method-heading"><span className="pulse-dot"/> SELECT PAYMENT METHOD</div><div className="wallet-method-grid">{[{id:'Google Pay',name:'Google Pay',detail:'UPI app',logoUrl:'https://www.finassets.fyi/upi/svg/google-pay.svg',tone:'gpay'},{id:'PhonePe',name:'PhonePe',detail:'UPI app',logoUrl:'https://www.finassets.fyi/upi/svg/phonepe.svg',tone:'phonepe'},{id:'Paytm',name:'Paytm',detail:'UPI app',logoUrl:'https://www.finassets.fyi/upi/svg/paytm.svg',tone:'paytm'},{id:'BHIM',name:'BHIM',detail:'UPI app',logoUrl:'https://www.finassets.fyi/upi/svg/bhim.svg',tone:'bhim'},{id:'FamPay',name:'FamPay',detail:'Digital payments app',logoUrl:'https://www.finassets.fyi/upi/svg/fampay.svg',tone:'fampay'},{id:'Net Banking',name:'Net Banking',detail:'Bank transfer (preview)',mark:'⌂',tone:'generic'}].map(method=><button type="button" key={method.id} className={'wallet-method-option '+(walletMethod===method.id?'selected':'')} onClick={()=>setWalletMethod(method.id)}><span className={'wallet-method-icon '+(method.tone||'')}>{method.logoUrl ? <img src={method.logoUrl} alt={method.name+' original logo'} loading="lazy"/> : <span>{method.mark}</span>}</span><span><strong>{method.name}</strong><small>{method.detail}</small></span><ChevronRight size={15}/></button>)}</div><div className="wallet-preview-warning"><ShieldCheck size={16}/><span>Payment gateway is not connected yet. These are preview choices only. Do not send money or share UPI PIN, OTP, card details or passwords.</span></div><button className="primary-btn full" disabled={walletSaving || !walletMethod}>{walletSaving?'Submitting request…':'Send deposit request · '+money(walletAmountChoice || walletCustomAmount)} <ArrowUpRight size={16}/></button></div>}</form><section className="wallet-history-panel"><div className="wallet-panel-heading"><strong>DEPOSIT HISTORY</strong><small>{walletDeposits.length} request{walletDeposits.length===1?'':'s'}</small></div>{walletDeposits.map(item=><article className="wallet-deposit-row" key={item.id}><div><strong>{money(item.amount)}</strong><small>{item.method} · {item.id}</small></div><StatusPill tone={item.status==='Approved'?'green':'amber'}>{item.status || 'Pending'}</StatusPill></article>)}{!walletDeposits.length && <p className="disclaimer">No deposit requests yet. Your requests will appear here after submission.</p>}</section><p className="disclaimer">Preview wallet only. Admin approval credits a test balance; this is not proof of payment or real stored money. Real payment processing will be added later.</p></> :
        active === 'Support' ? <><div className="eyebrow">CUSTOMER CARE</div><h2>WE'VE GOT <span className="gradient-text">YOU.</span></h2><p className="section-intro">Get help with a listing, order status, transfer review or a dispute.</p><div className="support-tabs"><button className={supportTab==='faq'?'selected':''} onClick={()=>setSupportTab('faq')}><CircleHelp size={16}/> FAQs</button><button className={supportTab==='steps'?'selected':''} onClick={()=>setSupportTab('steps')}><Truck size={16}/> Transfer steps</button><button className={supportTab==='tickets'?'selected':''} onClick={()=>setSupportTab('tickets')}><Ticket size={16}/> My tickets</button></div>{supportTab==='faq' ? <div className="faq-list"><details open><summary>Is guild transfer instant?</summary><p>No. The in-game transfer must be completed by an authorised person and may depend on game rules and eligibility.</p></details><details><summary>When is an order marked complete?</summary><p>After the seller records completion and the buyer confirms receipt, subject to dispute and refund policies.</p></details><details><summary>Can I cancel a request?</summary><p>Cancellation and refund eligibility must be reviewed against the published terms and payment status.</p></details><details><summary>Does this site collect my game password?</summary><p>The intended design does not ask customers to share their game password. Never share passwords or one-time codes.</p></details></div> : supportTab==='steps' ? <div className="order-panel"><TransferTimeline current={2}/><p className="disclaimer">The actual transfer is a human-verified in-game action, not an automated game API operation.</p></div> : <div className="ticket-workspace"><form className="ticket-form" onSubmit={submitSupportTicket}><div className="ticket-form-heading"><strong>CREATE A SUPPORT TICKET</strong><small>Tell us what happened. Never include passwords or OTPs.</small></div><label>Issue type<input required maxLength="120" value={ticketForm.subject} onChange={e=>setTicketForm({...ticketForm,subject:e.target.value})} placeholder="e.g. Order status, listing issue"/></label><label>Order reference (optional)<input maxLength="80" value={ticketForm.orderId} onChange={e=>setTicketForm({...ticketForm,orderId:e.target.value})} placeholder="GV-1234567"/></label><label>Describe your issue<textarea required minLength="10" maxLength="3000" rows="4" value={ticketForm.message} onChange={e=>setTicketForm({...ticketForm,message:e.target.value})} placeholder="Explain how we can help (10–3000 characters)"/></label><button className="primary-btn" disabled={ticketSaving}>{ticketSaving?'Submitting…':'Submit ticket'} <ArrowUpRight size={16}/></button></form><div className="ticket-list"><div className="ticket-list-heading"><strong>YOUR TICKETS</strong><div className="admin-row-actions"><small>{supportTickets.length} saved</small><button type="button" className="outline-btn" onClick={refreshMyTickets}>Refresh</button></div></div>{supportTickets.length ? supportTickets.map(ticket=><article className="ticket-card" key={ticket.id}><div className="ticket-card-top"><strong>{ticket.subject}</strong><span className={ticket.source==='cloud'?'ticket-cloud':'ticket-local'}>{ticket.source==='cloud'?'SUBMITTED':'DEVICE ONLY'}</span></div><p>{ticket.message}</p>{ticket.adminReply && <div className="admin-ticket-reply"><strong>GUILD SHOP SUPPORT</strong><p>{ticket.adminReply}</p></div>}<div className="ticket-card-meta"><span>{ticket.id}</span><span>{ticket.status==='open'?'Open':'Updated'}</span></div></article>) : <div className="ticket-empty"><Ticket size={22}/><span>No support tickets yet.</span></div>}</div><p className="ticket-disclaimer">{ticketStorageMode==='cloud'?'Cloud ticket connection available for this account.':'Local preview: tickets stay on this device until Firestore access is enabled.'} Cloud tickets require sign-in and published Firestore rules.</p></div>}<div className="support-contact"><Headset/><div><strong>Still need help?</strong><span>Use the contact form and include your order reference.</span></div><button className="text-link" onClick={() => go('Contact')}>Contact us <ArrowRight size={15}/></button></div></> :
        active === 'Admin' ? <div className="admin-page"><div className="eyebrow"><ShieldCheck size={14}/> RESTRICTED CONTROL ROOM</div><h2>ADMIN <span className="gradient-text">DASHBOARD.</span></h2><p className="section-intro">Manage listings and review marketplace activity. Only accounts with the Firebase admin custom claim can use these controls.</p>{!signedInUser?.isAdmin ? <div className="empty-state"><ShieldCheck size={28}/><strong>Admin access required</strong><span>Your account does not have the admin claim.</span></div> : adminLoading ? <div className="empty-state">Loading secure admin data…</div> : adminError ? <div className="notice-card"><ShieldCheck size={18}/><span>{adminError}</span></div> : <div><div className="admin-toolbar"><span className="status-pill green">ADMIN CLAIM VERIFIED</span><button className="outline-btn" onClick={() => setAdminReloadToken(value => value + 1)}>Refresh data <ArrowRight size={14}/></button></div><div className="admin-metrics"><div><small>GUILD LISTINGS</small><strong>{adminData.guilds.length}</strong></div><div><small>TOTAL ORDERS</small><strong>{adminData.orders.length}</strong></div><div><small>PENDING DEPOSITS</small><strong>{adminData.deposits.filter(row=>row.status==='Pending').length}</strong></div><div><small>OPEN TICKETS</small><strong>{adminData.tickets.filter(row=>!['closed','resolved'].includes(String(row.status||'open').toLowerCase())).length}</strong></div></div><section className="admin-panel admin-workflow-panel"><div className="ticket-list-heading"><strong>REGISTERED USERS</strong><small>{adminData.users.length} Firebase profiles · read-only directory</small></div><label className="admin-user-search">Search by name, email or UID<input type="search" value={adminUserSearch} onChange={e=>setAdminUserSearch(e.target.value)} placeholder="Search user accounts…"/></label>{adminData.users.filter(user=>[user.displayName,user.email,user.id].some(value=>String(value||'').toLowerCase().includes(adminUserSearch.trim().toLowerCase()))).slice(0,100).map(user=><article className="admin-row" key={user.id}><div><strong>{user.displayName || 'GUILD SHOP member'}</strong><small>{user.email || 'No email'} · UID: {user.id}</small></div><StatusPill tone="green">PROFILE</StatusPill></article>)}{!adminData.users.length && <p className="disclaimer">No profile records found. Accounts appear here after their first profile sync.</p>}{adminData.users.length>100 && <p className="disclaimer">Showing up to 100 matching profiles. Refine your search to find a specific account.</p>}<p className="disclaimer">This directory is read-only. Account suspension, deletion and role changes must be handled through trusted Firebase Admin tools—not from a public browser session.</p></section><section className="admin-panel admin-create-panel"><div className="ticket-list-heading"><strong>ADD A GUILD LISTING</strong><small>New listings are drafts by default</small></div><form className="admin-guild-form" onSubmit={createAdminGuild}><label>Guild name<input required maxLength="60" value={adminGuildForm.name} onChange={e=>setAdminGuildForm({...adminGuildForm,name:e.target.value})} placeholder="e.g. NIGHT RAIDERS"/></label><label>Guild tag<input required maxLength="12" value={adminGuildForm.tag} onChange={e=>setAdminGuildForm({...adminGuildForm,tag:e.target.value})} placeholder="e.g. NTR"/></label><label>Guild level<input required type="number" min="1" max="10" value={adminGuildForm.level} onChange={e=>setAdminGuildForm({...adminGuildForm,level:e.target.value})}/></label><label>Members<input maxLength="12" value={adminGuildForm.members} onChange={e=>setAdminGuildForm({...adminGuildForm,members:e.target.value})} placeholder="48/55"/></label><label>Total glory<input maxLength="24" value={adminGuildForm.glory} onChange={e=>setAdminGuildForm({...adminGuildForm,glory:e.target.value})} placeholder="2.8M"/></label><label>Price (₹)<input required type="number" min="0" step="1" value={adminGuildForm.price} onChange={e=>setAdminGuildForm({...adminGuildForm,price:e.target.value})} placeholder="4999"/></label><label>Listing type<select value={adminGuildForm.type} onChange={e=>setAdminGuildForm({...adminGuildForm,type:e.target.value})}><option>Featured</option><option>Elite</option><option>Popular</option><option>Rising</option><option>Value</option></select></label><label>Publish status<select value={adminGuildForm.status} onChange={e=>setAdminGuildForm({...adminGuildForm,status:e.target.value})}><option value="draft">Save as draft</option><option value="published">Publish immediately</option></select></label><label className="admin-wide">Short description<input maxLength="220" value={adminGuildForm.desc} onChange={e=>setAdminGuildForm({...adminGuildForm,desc:e.target.value})} placeholder="Describe the guild listing"/></label><label className="admin-wide">Highlights (one per line)<textarea rows="3" maxLength="1000" value={adminGuildForm.perks} onChange={e=>setAdminGuildForm({...adminGuildForm,perks:e.target.value})} placeholder={'Level 7 guild\n2.8M listed glory\nTransfer assistance'}/></label><button className="primary-btn admin-wide" disabled={adminGuildSaving}>{adminGuildSaving ? 'Saving listing…' : adminGuildEditingId ? 'Update guild listing' : 'Save guild listing'} <ArrowUpRight size={16}/></button>{adminGuildEditingId && <button type="button" className="outline-btn admin-wide" onClick={() => { setAdminGuildEditingId(null); setAdminGuildForm({ name: '', tag: '', level: '1', members: '0/55', glory: '0', price: '', type: 'Featured', color: '#9d6bff', desc: '', perks: '', status: 'draft' }) }}>Cancel edit</button>}</form></section><div className="admin-columns"><section className="admin-panel admin-workflow-panel"><div className="ticket-list-heading"><strong>ORDER MANAGEMENT</strong><small>{adminData.orders.length} cloud requests · manual review only</small></div><div className="admin-filter-row"><label className="admin-user-search">Search orders<input type="search" value={adminOrderSearch} onChange={e=>setAdminOrderSearch(e.target.value)} placeholder="Order ID, guild, buyer UID…"/></label><label className="admin-filter-select">Status<select value={adminOrderFilter} onChange={e=>setAdminOrderFilter(e.target.value)}><option value="all">All orders</option><option value="pending">Awaiting payment</option><option value="verified">Payment verified / approved</option><option value="transfer">Transfer in progress</option><option value="completed">Completed</option><option value="closed">Cancelled / rejected</option></select></label><small className="admin-filter-count">Showing {filteredAdminOrders.length} of {adminData.orders.length}</small></div>{filteredAdminOrders.map(item => <article className="admin-workflow-card" key={item.id}><div className="admin-workflow-top"><div><strong>{item.item || 'Guild request'}</strong><small>{item.id} · {item.userId || 'No user id'} · {item.date || 'Date pending'}{item.requestedGuildName ? ' · Requested guild name: ' + item.requestedGuildName : ''}</small></div><strong>{item.amount != null ? money(item.amount) : '—'}</strong></div><div className="admin-workflow-controls"><label>Order status<select value={item.status || 'Request received'} onChange={e => updateAdminOrder(item,e.target.value)}><option>Request received</option><option>Payment pending</option><option>Payment verified</option><option>Admin approved</option><option>Transfer in progress</option><option>Awaiting buyer confirmation</option><option>Completed</option><option>Cancelled</option><option>Rejected</option></select></label><span className="status-pill">{item.buyerConfirmed ? 'BUYER CONFIRMED' : item.status === 'Awaiting buyer confirmation' ? 'WAITING FOR BUYER' : item.status === 'Completed' ? 'COMPLETED' : 'ADMIN REVIEW'}</span></div><small className="disclaimer">Status updates are tracking only. Payment is not collected or verified by this preview; actual in-game transfer remains manual.</small></article>)}{!filteredAdminOrders.length && <p className="disclaimer">{adminData.orders.length ? 'No orders match these search and filter settings.' : 'No cloud orders yet. Signed-in customer requests will appear here once the updated rules are published.'}</p>}</section><section className="admin-panel admin-workflow-panel"><div className="ticket-list-heading"><strong>WALLET DEPOSIT REQUESTS</strong><small>{adminData.deposits.filter(row=>row.status==='Pending').length} pending review</small></div><div className="admin-filter-row"><label className="admin-user-search">Search deposits<input type="search" value={adminDepositSearch} onChange={e=>setAdminDepositSearch(e.target.value)} placeholder="Request ID, user UID, method…"/></label><label className="admin-filter-select">Status<select value={adminDepositFilter} onChange={e=>setAdminDepositFilter(e.target.value)}><option value="pending">Pending</option><option value="approved">Approved</option><option value="all">All requests</option></select></label><small className="admin-filter-count">Showing {filteredAdminDeposits.length} of {adminData.deposits.length}</small></div>{filteredAdminDeposits.map(item=><article className="admin-workflow-card" key={item.id}><div className="admin-workflow-top"><div><strong>{money(item.amount)} · {item.method || 'Payment method'}</strong><small>{item.id} · User: {item.userId}</small></div><StatusPill tone={item.status==='Approved'?'green':'amber'}>{item.status || 'Pending'}</StatusPill></div>{item.status==='Pending' && <button className="outline-btn" onClick={()=>approveWalletDeposit(item)}>Approve preview credit</button>}<small className="disclaimer">Preview requests only. Approval credits a test balance; it does not verify or collect real payment.</small></article>)}{!filteredAdminDeposits.length && <p className="disclaimer">{adminData.deposits.length ? 'No deposit requests match these filters.' : 'No wallet deposit requests yet.'}</p>}</section><section className="admin-panel admin-workflow-panel"><div className="ticket-list-heading"><strong>SUPPORT TICKET DESK</strong><small>{adminData.tickets.length} tickets · replies saved in-app</small></div><div className="admin-filter-row"><label className="admin-user-search">Search tickets<input type="search" value={adminTicketSearch} onChange={e=>setAdminTicketSearch(e.target.value)} placeholder="Ticket ID, subject, order ID…"/></label><label className="admin-filter-select">Status<select value={adminTicketFilter} onChange={e=>setAdminTicketFilter(e.target.value)}><option value="all">All tickets</option><option value="open">Open / answered</option><option value="closed">Closed / resolved</option></select></label><small className="admin-filter-count">Showing {filteredAdminTickets.length} of {adminData.tickets.length}</small></div>{filteredAdminTickets.map(item => <article className="admin-workflow-card" key={item.id}><div className="admin-workflow-top"><div><strong>{item.subject || 'Support request'}</strong><small>{item.id} · {item.orderId || 'No order ref'} · {item.status || 'open'}</small></div><span className="status-pill">{(item.status || 'open').toUpperCase()}</span></div><p>{item.message}</p>{item.adminReply && <div className="admin-ticket-reply"><strong>ADMIN REPLY</strong><p>{item.adminReply}</p></div>}<label className="admin-ticket-reply-compose">Reply to customer<textarea rows="3" maxLength="3000" value={ticketReplyDrafts[item.id] ?? ''} onChange={e => setTicketReplyDrafts(previous => ({ ...previous, [item.id]: e.target.value }))} placeholder="Write a clear response. Do not request passwords or OTPs."/></label><div className="admin-row-actions"><button className="outline-btn" disabled={ticketReplySaving[item.id] || !(ticketReplyDrafts[item.id] || '').trim()} onClick={() => replySupportTicket(item)}>{ticketReplySaving[item.id] ? 'Saving reply…' : 'Save reply'}</button><button className="outline-btn" onClick={() => setTicketStatus(item,'open')}>Reopen</button><button className="outline-btn" onClick={() => setTicketStatus(item,'closed')}>Close</button></div></article>)}{!filteredAdminTickets.length && <p className="disclaimer">{adminData.tickets.length ? 'No tickets match these search and filter settings.' : 'No support tickets found.'}</p>}<p className="disclaimer">Replies are stored in the ticket. Email/WhatsApp notifications are not connected.</p></section></div><section className="admin-panel admin-create-panel"><div className="ticket-list-heading"><strong>GUILD STOCK CONTROL</strong><small>One inventory status per guild listing</small></div><form className="admin-guild-form announcement-form" onSubmit={saveStockRecord}><label>Guild<select required value={stockForm.guildId} onChange={e=>setStockForm({...stockForm,guildId:e.target.value})}><option value="">Choose a guild</option>{adminData.guilds.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label><label>Availability<select value={stockForm.status} onChange={e=>setStockForm({...stockForm,status:e.target.value})}><option value="available">Available</option><option value="reserved">Reserved</option><option value="sold">Sold</option><option value="paused">Paused</option></select></label><label className="admin-wide">Internal note<input maxLength="300" value={stockForm.note} onChange={e=>setStockForm({...stockForm,note:e.target.value})} placeholder="Optional admin-only note"/></label><button className="primary-btn" disabled={stockSaving || !stockForm.guildId}>{stockSaving?'Saving stock…':'Save stock status'}</button></form>{adminData.stock.map(row=><article className="admin-row" key={row.id}><div><strong>{row.guildName || row.guildId}</strong><small>{row.note || 'No internal note'}</small></div><span className="status-pill">{(row.status || 'unknown').toUpperCase()}</span></article>)}{!adminData.stock.length && <p className="disclaimer">No stock records yet. Create one above.</p>}</section><section className="admin-panel"><div className="ticket-list-heading"><strong>GUILD CATALOGUE</strong><small>{adminData.guilds.length} listings</small></div>{adminData.guilds.map(item => <article className="admin-row admin-guild-row" key={item.id}><div><strong>{item.name || item.id}</strong><small>{item.id} · {item.status || 'draft'} · {item.tag || 'No tag'}</small></div><span>{item.price != null ? money(item.price) : '—'}</span><div className="admin-row-actions"><button className="outline-btn" onClick={() => editAdminGuild(item)}>Edit</button><button className="outline-btn" onClick={() => changeGuildStatus(item)}>{item.status === 'published' ? 'Unpublish' : 'Publish'}</button><button className="outline-btn danger-btn" onClick={() => removeAdminGuild(item)}>Delete</button></div></article>)}{!adminData.guilds.length && <p className="disclaimer">No Firestore guild records yet. Add the first listing above.</p>}</section><section className="admin-panel admin-create-panel"><div className="ticket-list-heading"><strong>HOME ANNOUNCEMENTS</strong><small>Publish updates and notices to the Home page</small></div><form className="admin-guild-form announcement-form" onSubmit={saveAnnouncement}><label className="admin-wide">Announcement title<input required maxLength="90" value={announcementForm.title} onChange={e=>setAnnouncementForm({...announcementForm,title:e.target.value})} placeholder="e.g. New guilds added this week"/></label><label className="admin-wide">Message<textarea required rows="3" maxLength="1200" value={announcementForm.message} onChange={e=>setAnnouncementForm({...announcementForm,message:e.target.value})} placeholder="Write an update for visitors"/></label><label>Visibility<select value={announcementForm.status} onChange={e=>setAnnouncementForm({...announcementForm,status:e.target.value})}><option value="draft">Save as draft</option><option value="published">Publish on Home</option></select></label><button className="primary-btn" disabled={announcementSaving}>{announcementSaving?'Saving…':'Save announcement'} <ArrowUpRight size={16}/></button></form>{adminAnnouncements.map(item=><article className="admin-row admin-guild-row" key={item.id}><div><strong>{item.title}</strong><small>{item.status || 'draft'} · {item.message}</small></div><div className="admin-row-actions"><button className="outline-btn" onClick={()=>toggleAnnouncement(item)}>{item.status==='published'?'Unpublish':'Publish'}</button><button className="outline-btn danger-btn" onClick={()=>deleteAnnouncement(item)}>Delete</button></div></article>)}{!adminAnnouncements.length && <p className="disclaimer">No announcements yet.</p>}</section><p className="disclaimer">Guild records and announcements are stored in Firestore. Public visitors can read only listings with status “published”. Payment and transfer actions remain disabled until a secure backend is configured.</p></div>}</div> :
        active === 'About' ? <><div className="eyebrow">WHO WE ARE</div><h2>BUILT FOR THE <span className="gradient-text">COMMUNITY.</span></h2><p className="section-intro">GUILD SHOP is an independent community project and is not affiliated with Garena or Free Fire.</p><div className="about-cards"><div><Swords/><h3>Discover</h3><p>Explore guild listings with clear stats and highlights.</p></div><div><ShieldCheck/><h3>Review</h3><p>Check ownership, availability and transfer eligibility before any payment.</p></div><div><MessageCircle/><h3>Confirm</h3><p>Keep support and buyer confirmations recorded against a request.</p></div></div></> :
        active === 'Terms' ? <><div className="eyebrow">GUILD SHOP POLICIES</div><h2>TERMS OF <span className="gradient-text">USE.</span></h2><p className="section-intro">Last updated: 9 December 2026. GUILD SHOP is an independent community project, not an official Garena service.</p><div className="legal-copy"><h3>Listings and requests</h3><p>Listings and prices may be previews until independently checked. A request is not a confirmed sale, reservation, payment or transfer. Availability, ownership and eligibility must be reviewed before proceeding.</p><h3>Transfers and game rules</h3><p>Any in-game guild transfer is human-assisted and depends on the game's current features and applicable rules. GUILD SHOP does not promise that a transfer will be possible or successful.</p><h3>Account security</h3><p>Never share your game password, email password, OTP or recovery code with anyone. GUILD SHOP does not need your game login credentials to create a support request.</p><h3>Payments</h3><p>Online payments are currently disabled. Do not send money based on a preview price or an informal message. A payment flow will only be enabled after secure gateway verification and published terms are available.</p></div></> :
        active === 'Privacy' ? <><div className="eyebrow">YOUR DATA</div><h2>PRIVACY <span className="gradient-text">NOTICE.</span></h2><p className="section-intro">This notice describes the information used by the current GUILD SHOP preview.</p><div className="legal-copy"><h3>Information used</h3><p>When you create an account, Firebase Authentication processes your email address and account credentials. Signed-in order requests and support tickets may store your user ID, item details, message, status and timestamps in Firebase Firestore.</p><h3>Device storage</h3><p>Guest preview requests and fallback support tickets may be stored in your browser on the device you use. Clearing browser data can remove those local records.</p><h3>How information is used</h3><p>Information is used to show your requests, manage listings and respond to support tickets. The current preview does not provide payment processing or game-account login collection.</p><h3>Sharing and security</h3><p>We do not intentionally sell personal information. Access to operational records is intended to be restricted to authorised administrators. Do not submit passwords, OTPs or sensitive account recovery information.</p><h3>Questions or deletion requests</h3><p>Use the Support section to ask about your account data. This preview does not yet provide a self-service account deletion control.</p></div></> :
        active === 'Refund Policy' ? <><div className="eyebrow">PAYMENTS AND CANCELLATIONS</div><h2>REFUND <span className="gradient-text">POLICY.</span></h2><p className="section-intro">The current preview does not accept online payments or charge for orders.</p><div className="legal-copy"><h3>Before payment is enabled</h3><p>Do not transfer money for a preview listing or a request created on this website. No payment confirmation, refund or delivery promise is issued by the current demo workflow.</p><h3>Future paid orders</h3><p>If a secure payment gateway is added, the applicable cancellation, refund timelines, eligibility, deductions and dispute process will be published here before paid checkout is enabled.</p><h3>Transfer issues</h3><p>If a future order is paid and a transfer cannot be completed, the case will require review against the published paid-order terms and verified payment records.</p></div></> :
        <><div className="eyebrow">WE'RE HERE TO HELP</div><h2>LET'S <span className="gradient-text">TALK.</span></h2><p className="section-intro">Have a question about a listing or an existing order? Send an enquiry to the support queue.</p><form className="contact-form" onSubmit={sendContact}><label>Your name<input required maxLength="60" value={form.name} onChange={e => setForm({...form,name:e.target.value})} placeholder="Enter your name"/></label><label>Email or WhatsApp<input required maxLength="150" value={form.contact} onChange={e => setForm({...form,contact:e.target.value})} placeholder="How can we reach you?"/></label><label>Message<textarea required rows="5" maxLength="2800" value={form.message} onChange={e => setForm({...form,message:e.target.value})} placeholder="Include your order reference if relevant..."/></label><button className="primary-btn">Send enquiry <ArrowUpRight size={16}/></button><small className="disclaimer">Sign in first. Enquiries are stored as support tickets; email notifications are not connected.</small></form></>}
      </section>
    </main>

    <footer><a className="brand" href="#" aria-label="GUILD SHOP home" onClick={handleFooterBrandTap}><span className="brand-mark"><Crown size={17}/></span><span>GUILD<span className="brand-accent">SHOP</span><small>THE ELITE MARKETPLACE</small></span></a><div className="footer-legal"><button onClick={() => go('Terms')}>Terms</button><button onClick={() => go('Privacy')}>Privacy</button><button onClick={() => go('Refund Policy')}>Refunds</button></div><span>© 2026 GUILD SHOP. COMMUNITY FIRST.</span><span>INDEPENDENT COMMUNITY PROJECT • NOT AFFILIATED WITH GARENA.</span></footer>

    {loginOpen && <div className="modal-backdrop" onClick={() => { setLoginOpen(false); setAdminOtpRequired(false); setAdminOtp(''); if (hiddenAdminLogin && auth.currentUser) signOut(auth).catch(() => {}) }}><form className="login-modal" onSubmit={submitLogin} onClick={e => e.stopPropagation()}><button type="button" className="modal-close" onClick={() => { setLoginOpen(false); setAdminOtpRequired(false); setAdminOtp(''); setAdminSessionUid(null); if (hiddenAdminLogin && auth.currentUser) signOut(auth).catch(() => {}) }}><X/></button><div className="brand-mark large"><Crown/></div><div className="eyebrow">{hiddenAdminLogin ? 'PRIVATE ADMIN ACCESS' : loginMode === 'signup' ? 'CREATE YOUR ACCOUNT' : 'WELCOME BACK'}</div><h2>{hiddenAdminLogin ? <>ADMIN <span className="gradient-text">SIGN IN.</span></> : loginMode === 'signup' ? <>JOIN THE <span className="gradient-text">SHOP.</span></> : <>ENTER THE <span className="gradient-text">SHOP.</span></>}</h2>{!adminOtpRequired ? <><label>Email<input type="email" required value={login.email} onChange={e => setLogin({...login,email:e.target.value})} placeholder="you@example.com"/></label><label>Password<input type="password" minLength="6" required value={login.password} onChange={e => setLogin({...login,password:e.target.value})} placeholder="At least 6 characters"/></label><button className="primary-btn full">{loginMode === 'signup' ? 'Create account' : 'Sign in'} <ArrowUpRight size={16}/></button><button type="button" className="text-link auth-secondary forgot-password-link" onClick={() => { setLoginMode('signin'); resetPassword() }}>Forgot password?</button></> : <><label>6-DIGIT GMAIL OTP<input type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength="6" required value={adminOtp} onChange={e => setAdminOtp(e.target.value.replace(/\D/g, '').slice(0,6))} placeholder="Enter 6-digit code"/></label><button className="primary-btn full" type="button" disabled={adminOtpBusy || adminOtp.length !== 6} onClick={verifyAdminOtp}>{adminOtpBusy ? 'Verifying…' : 'Verify OTP & open dashboard'} <ShieldCheck size={16}/></button><button type="button" className="text-link auth-secondary" disabled={adminOtpBusy} onClick={async () => { const user = auth.currentUser; if (!user) return; try { const token = await user.getIdToken(); const response = await fetch('/api/admin-otp', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ action: 'send' }) }); const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || 'Could not resend OTP.'); setNotice('A new OTP has been sent to your Gmail.') } catch (error) { setNotice(error.message || 'Could not resend OTP.') } }}>Resend OTP</button></>}{!hiddenAdminLogin && <button type="button" className="text-link auth-secondary" onClick={() => setLoginMode(loginMode === 'signup' ? 'signin' : 'signup')}>{loginMode === 'signup' ? 'Already have an account? Sign in' : 'New here? Create an account'}</button>}{!firebaseConfigured && <small className="disclaimer">Firebase configuration is pending. Add the VITE_FIREBASE_* values in Vercel to enable real accounts.</small>}</form></div>}
    {notice && <div className="toast" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss"><X size={16}/></button></div>}
    <div className="prototype-ribbon">DEVELOPMENT PREVIEW • PAYMENTS DISABLED</div>
  </div>
}
