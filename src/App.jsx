import { useEffect, useMemo, useRef, useState } from 'react'
import WalletPage from './WalletPage'
import { auth, db, firebaseConfigured } from './firebase'
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore'
import { createUserWithEmailAndPassword, getIdTokenResult, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, updateProfile } from 'firebase/auth'
import { Canvas } from '@react-three/fiber'
import { Float, Stars } from '@react-three/drei'
import gsap from 'gsap'
import {
  ArrowRight, ArrowUpRight, BadgeCheck, Bell, Check, ChevronRight, CircleHelp,
  Clock3, Crown, Gem, Headset, LayoutDashboard, Menu, MessageCircle, Package,
  Search, ShieldCheck, ShoppingBag, Sparkles, Swords, Ticket, Truck, UserRound,
  Wallet, X, Zap, Youtube, House, Users, Receipt, Settings, QrCode, CreditCard,
  ClipboardList, Info, Mail
} from 'lucide-react'

const seedGuilds = [
  { id: 'g-101', name: 'NIGHT RAIDERS', tag: 'NTR', level: 7, members: '48/55', glory: '2.8M', price: 4999, type: 'Elite', color: '#9d6bff', desc: 'A high-level competitive guild with an established identity and room for its next chapter.', perks: ['Level 7 guild', '2.8M listed glory', '48 of 55 member slots shown', 'Guided ownership-transfer assistance'] },
  { id: 'g-102', name: 'ROYAL REBELS', tag: 'RBL', level: 6, members: '42/55', glory: '1.9M', price: 3499, type: 'Popular', color: '#e6b85c', desc: 'A recognisable guild identity for players building an active community.', perks: ['Level 6 guild', '1.9M listed glory', 'Established member base', 'Guided ownership-transfer assistance'] },
  { id: 'g-103', name: 'VOID ESPORTS', tag: 'VOID', level: 5, members: '36/55', glory: '1.2M', price: 2499, type: 'Rising', color: '#54d8df', desc: 'A growing guild with a competitive-ready identity and room to develop.', perks: ['Level 5 guild', '1.2M listed glory', 'Growth potential', 'Guided ownership-transfer assistance'] },
  { id: 'g-104', name: 'EMBER LEGION', tag: 'EMBR', level: 6, members: '51/55', glory: '2.1M', price: 3799, type: 'Featured', color: '#ff806b', desc: 'A bold guild identity with an active-looking roster snapshot.', perks: ['Level 6 guild', '2.1M listed glory', 'Roster snapshot shown', 'Guided ownership-transfer assistance'] },
  { id: 'g-105', name: 'FROST BORN', tag: 'FROST', level: 4, members: '29/55', glory: '850K', price: 1799, type: 'Value', color: '#69b9ff', desc: 'A value listing for players who want to grow a guild from a solid base.', perks: ['Level 4 guild', '850K listed glory', 'Room for new members', 'Guided ownership-transfer assistance'] },
  { id: 'g-106', name: 'ONYX ELITE', tag: 'ONYX', level: 7, members: '45/55', glory: '2.6M', price: 4599, type: 'Elite', color: '#c1a3ff', desc: 'A premium visual identity with a high-level guild listing.', perks: ['Level 7 guild', '2.6M listed glory', 'Premium guild identity', 'Guided ownership-transfer assistance'] },
]
const seedPackages = [{ name: 'STARTER', value: '10,000', price: 99 }, { name: 'BOOST', value: '50,000', price: 399, hot: true }, { name: 'ELITE', value: '1,00,000', price: 699 }]
const freeFireServers = [
  'India', 'Bangladesh', 'Singapore', 'Middle East', 'Europe', 'Brazil',
  'North America', 'Indonesia', 'Thailand', 'Vietnam', 'Pakistan', 'Taiwan',
  'CIS', 'Russia'
]
const money = n => '₹' + Number(n).toLocaleString('en-IN')
const demoOrder = { id: 'GV-2026-001', item: 'NIGHT RAIDERS', amount: 4999, status: 'Transfer review', date: 'Demo order', step: 2 }

function Scene() {
  return <div className="scene"><Canvas camera={{ position: [0, 0, 5] }}><ambientLight intensity={1.5}/><pointLight position={[3,3,4]} intensity={35} color="#8c63ff"/><pointLight position={[-3,-2,2]} intensity={18} color="#28d8e7"/><Stars radius={70} depth={35} count={1400} factor={3} fade speed={0.5}/><Float speed={1.5} rotationIntensity={1.2} floatIntensity={1.4}><mesh><icosahedronGeometry args={[1.25,1]}/><meshStandardMaterial color="#7c4dff" metalness={0.8} roughness={0.18} wireframe/></mesh></Float></Canvas></div>
}

function GuildGrid({ items, onSelect }) {
  if (!items.length) return <div className="empty-state"><Search size={25}/><strong>No guilds found</strong><span>Try another name or clear your search.</span></div>
  return <div className="guild-grid">{items.map(g => <article className="guild-card" key={g.id} onClick={() => onSelect(g)}><div className={g.imageUrl ? "card-art has-uploaded-image" : "card-art"} style={{'--guild-color':g.color}}>{g.imageUrl ? <img className="card-uploaded-image" src={g.imageUrl} alt={g.name + " guild image"} loading="lazy"/> : <><div className="card-orbit"/><div className="card-crest"><Crown size={27}/><strong>{g.tag}</strong></div><span className="card-type">{g.type}</span></>}<span className="card-level">LVL {g.level}</span></div><div className="card-body"><div className="card-title"><h3>{g.name}</h3><BadgeCheck size={16}/></div><div className="card-stats"><span><small>MEMBERS</small><b>{g.members}</b></span><span><small>GLORY</small><b>{g.glory}</b></span></div><div className="card-footer"><strong>{money(g.price)}</strong><span>View details <ChevronRight size={15}/></span></div></div></article>)}</div>
}

function StatusPill({ children, tone = 'purple' }) { return <span className={'status-pill ' + tone}>{children}</span> }

function TransferTimeline({ current = 1 }) {
  const steps = ['Order placed', 'Payment verified', 'Seller transfer review', 'In-game transfer', 'Buyer confirmation', 'Completed']
  return <div className="timeline">{steps.map((s, i) => <div className={'timeline-step ' + (i < current ? 'done' : i === current ? 'current' : '')} key={s}><span className="timeline-dot">{i < current ? <Check size={12}/> : i + 1}</span><div><strong>{s}</strong><small>{i < current ? 'Step recorded' : i === current ? 'Current stage' : 'Waiting'}</small></div></div>)}</div>
}

export default function App() {
  const [active, setActive] = useState('Home')
  const [selected, setSelected] = useState(null)
  const [search, setSearch] = useState('')
  const [mobileMenu, setMobileMenu] = useState(false)
  const [loginOpen, setLoginOpen] = useState(false)
  const [loginMode, setLoginMode] = useState('signin')
  const [profileOpen, setProfileOpen] = useState(false)
  const [signedInUser, setSignedInUser] = useState(null)
  const [notice, setNotice] = useState('')
  const [order, setOrder] = useState(null)
  const [orderHistory, setOrderHistory] = useState([])
  const [ordersStorageKey, setOrdersStorageKey] = useState('guildverse-orders-guest')
  const [ordersReady, setOrdersReady] = useState(!firebaseConfigured)
  const [form, setForm] = useState({ name: '', contact: '', message: '' })
  const [login, setLogin] = useState({ email: '', password: '' })
  const [supportTab, setSupportTab] = useState('faq')
  const [supportTickets, setSupportTickets] = useState([])
  const [ticketForm, setTicketForm] = useState({ subject: '', message: '', orderId: '' })
  const [ticketSaving, setTicketSaving] = useState(false)
  const [ticketStorageMode, setTicketStorageMode] = useState('device')
  const [isAdmin, setIsAdmin] = useState(false)
  const [guilds, setGuilds] = useState(seedGuilds)
  const [guildForm, setGuildForm] = useState({ name: '', tag: '', level: '1', members: '0/55', glory: '0', price: '', type: 'Popular', color: '#9d6bff', desc: '', imageUrl: '' })
  const [guildImageFile, setGuildImageFile] = useState(null)
  const [guildImagePreview, setGuildImagePreview] = useState('')
  const [guildImageUploading, setGuildImageUploading] = useState(false)
  const [editingGuildId, setEditingGuildId] = useState(null)
  const [storePackages, setStorePackages] = useState(seedPackages)
  const [packageForm, setPackageForm] = useState({ name: '', value: '', price: '', hot: false })
  const [editingPackageId, setEditingPackageId] = useState(null)
  const [adminUsers, setAdminUsers] = useState([])
  const [adminTickets, setAdminTickets] = useState([])
  const [adminOrders, setAdminOrders] = useState([])
  const [adminPaymentSubmissions, setAdminPaymentSubmissions] = useState([])
  const [myPaymentSubmissions, setMyPaymentSubmissions] = useState([])
  const [paymentForm, setPaymentForm] = useState({ method: 'UPI', utr: '' })
  const [paymentSaving, setPaymentSaving] = useState(false)
  const [paymentReviewing, setPaymentReviewing] = useState('')
  const [adminDataLoading, setAdminDataLoading] = useState(false)
  const [customGuildForm, setCustomGuildForm] = useState({ guildName: '', level: '1', server: 'India', contact: '' })
  const [customOrders, setCustomOrders] = useState([])
  const [customOrderSaving, setCustomOrderSaving] = useState(false)
  const loginSoundRef = useRef({ context: null, bufferPromise: null })
  const navigationHistoryRef = useRef([])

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
      setSignedInUser(user ? { uid: user.uid, email: user.email || '', displayName: user.displayName || '' } : null)
      try {
        const token = user ? await getIdTokenResult(user, true) : null
        setIsAdmin(token?.claims?.admin === true)
      } catch {
        setIsAdmin(false)
      }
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
  }, [])

  useEffect(() => {
    if (!db || isAdmin) return
    let cancelled = false
    Promise.all([
      getDocs(query(collection(db, 'guilds'), where('status', '==', 'published'))),
      getDocs(query(collection(db, 'store_packages'), where('status', '==', 'published')))
    ]).then(([guildSnap, packageSnap]) => {
      if (cancelled) return
      if (!guildSnap.empty) setGuilds(guildSnap.docs.map(item => ({ id: item.id, ...item.data(), source: 'cloud' })))
      if (!packageSnap.empty) setStorePackages(packageSnap.docs.map(item => ({ id: item.id, ...item.data(), source: 'cloud' })))
    }).catch(error => console.warn('Public catalogue sync unavailable:', error))
    return () => { cancelled = true }
  }, [isAdmin])

  useEffect(() => {
    if (!isAdmin || !db) return
    let cancelled = false
    setAdminDataLoading(true)
    const sources = [
      ['guilds', () => getDocs(collection(db, 'guilds'))],
      ['store_packages', () => getDocs(collection(db, 'store_packages'))],
      ['users', () => getDocs(collection(db, 'users'))],
      ['support_tickets', () => getDocs(collection(db, 'support_tickets'))],
      ['orders', () => getDocs(collection(db, 'orders'))],
      ['payment_submissions', () => getDocs(query(collection(db, 'payment_submissions'), where('status', '==', 'Pending')))]
    ]
    Promise.allSettled(sources.map(([, load]) => load())).then(results => {
      if (cancelled) return
      const data = Object.fromEntries(results.map((result, index) => [sources[index][0], result]))
      const guildResult = data.guilds
      const packageResult = data.store_packages
      const userResult = data.users
      const ticketResult = data.support_tickets
      const orderResult = data.orders
      const paymentResult = data.payment_submissions
      if (guildResult.status === 'fulfilled') {
        const rows = guildResult.value.docs.map(item => ({ id: item.id, ...item.data(), source: 'cloud' }))
        setGuilds(rows.length ? rows : seedGuilds)
      }
      if (packageResult.status === 'fulfilled') {
        const rows = packageResult.value.docs.map(item => ({ id: item.id, ...item.data(), source: 'cloud' }))
        setStorePackages(rows.length ? rows : seedPackages)
      }
      if (userResult.status === 'fulfilled') setAdminUsers(userResult.value.docs.map(item => ({ id: item.id, ...item.data() })))
      if (ticketResult.status === 'fulfilled') {
        setAdminTickets(ticketResult.value.docs.map(item => ({ id: item.id, ...item.data() })).sort((a,b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)))
      }
      if (orderResult.status === 'fulfilled') setAdminOrders(orderResult.value.docs.map(item => ({ id: item.id, ...item.data() })))
      if (paymentResult.status === 'fulfilled') setAdminPaymentSubmissions(paymentResult.value.docs.map(item => ({ id: item.id, ...item.data() })).sort((a,b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)))
      const failed = results.flatMap((result, index) => result.status === 'rejected'
        ? [`${sources[index][0]}: ${result.reason?.code || result.reason?.message || 'read failed'}`]
        : [])
      if (failed.length) {
        console.warn('Some admin collections could not load:', failed)
        setNotice('Admin access incomplete — ' + failed.join(' | ') + '. Firebase Console mein current firestore.rules Publish karein.')
      } else {
        setNotice('')
      }
    }).catch(error => {
      console.warn('Admin data could not load:', error)
      if (!cancelled) setNotice('Admin data load nahi hua: ' + (error?.code || error?.message || 'unknown error'))
    }).finally(() => { if (!cancelled) setAdminDataLoading(false) })
    return () => { cancelled = true }
  }, [isAdmin, active])

  useEffect(() => {
    if (!signedInUser || !db) {
      setCustomOrders([])
      return
    }
    let cancelled = false
    const ordersQuery = isAdmin
      ? query(collection(db, 'custom_guild_orders'))
      : query(collection(db, 'custom_guild_orders'), where('userId', '==', signedInUser.uid))
    getDocs(ordersQuery).then(snapshot => {
      if (cancelled) return
      const rows = snapshot.docs.map(item => ({ id: item.id, ...item.data() }))
      rows.sort((a, b) => {
        const aTime = a.createdAt?.toMillis?.() || a.createdAtMs || 0
        const bTime = b.createdAt?.toMillis?.() || b.createdAtMs || 0
        return bTime - aTime
      })
      setCustomOrders(rows)
    }).catch(error => {
      console.warn('Custom guild orders could not load:', error)
      if (!cancelled) setNotice('Custom orders could not load. Check your Firestore rules and admin access.')
    })
    return () => { cancelled = true }
  }, [signedInUser, isAdmin, active])

  useEffect(() => {
    if (!signedInUser || !db) { setMyPaymentSubmissions([]); return }
    let cancelled = false
    getDocs(query(collection(db, 'payment_submissions'), where('userId', '==', signedInUser.uid))).then(snapshot => {
      if (!cancelled) setMyPaymentSubmissions(snapshot.docs.map(item => ({ id: item.id, ...item.data() })).sort((a,b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)))
    }).catch(error => console.warn('Payment submissions could not load:', error))
    return () => { cancelled = true }
  }, [signedInUser, active])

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

  async function submitCustomGuildOrder(event) {
    event.preventDefault()
    if (!signedInUser) {
      setNotice('Please sign in before placing a custom guild order.')
      setLoginOpen(true)
      return
    }
    const guildName = customGuildForm.guildName.trim()
    const contact = customGuildForm.contact.trim()
    if (guildName.length < 3 || guildName.length > 24) {
      setNotice('Guild name must be between 3 and 24 characters.')
      return
    }
    if (!/^\+?[0-9\s-]{7,18}$/.test(contact)) {
      setNotice('Enter a valid contact number, including country code if needed.')
      return
    }
    if (!db) {
      setNotice('Firebase is not configured. Please try again after setup.')
      return
    }
    setCustomOrderSaving(true)
    try {
      const payload = {
        userId: signedInUser.uid,
        customerEmail: signedInUser.email,
        guildName,
        level: Number(customGuildForm.level),
        server: customGuildForm.server,
        contact,
        status: 'pending',
        createdAt: serverTimestamp()
      }
      const created = await addDoc(collection(db, 'custom_guild_orders'), payload)
      setCustomOrders(previous => [{ id: created.id, ...payload, createdAtMs: Date.now() }, ...previous])
      setCustomGuildForm({ guildName: '', level: '1', server: 'India', contact: '' })
      setNotice('Custom guild order submitted! Admin confirmation ke baad 3 din ke andar delivery target rahega.')
    } catch (error) {
      console.warn('Custom guild order could not be saved:', error)
      setNotice('Order save nahi hua. Please sign in again and check Firestore rules.')
    } finally {
      setCustomOrderSaving(false)
    }
  }

  async function saveGuild(event) {
    event.preventDefault()
    if (!isAdmin || !db) return
    const name = guildForm.name.trim()
    const tag = guildForm.tag.trim().toUpperCase()
    const price = Number(guildForm.price)
    const level = Number(guildForm.level)
    if (name.length < 3 || !tag || !Number.isFinite(price) || price < 0 || level < 1 || level > 7) {
      setNotice('Guild name, tag, valid price aur level 1–7 enter karein.')
      return
    }
    let imageUrl = guildForm.imageUrl.trim()
    if (guildImageFile) {
      if (!guildImageFile.type.startsWith('image/') || guildImageFile.size > 5 * 1024 * 1024) {
        setNotice('Guild image JPG/PNG/WebP honi chahiye aur 5 MB se chhoti.'); return
      }
      setGuildImageUploading(true)
      try {
        const token = await auth.currentUser?.getIdToken()
        if (!token) throw new Error('Please sign in again before uploading.')
        const signatureResponse = await fetch('/api/cloudinary-signature', {
          method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ folder: 'guild-images' })
        })
        const signatureData = await signatureResponse.json()
        if (!signatureResponse.ok) throw new Error(signatureData.error || 'Could not prepare secure image upload.')
        const uploadData = new FormData()
        uploadData.append('file', guildImageFile)
        uploadData.append('api_key', signatureData.apiKey)
        uploadData.append('timestamp', String(signatureData.timestamp))
        uploadData.append('folder', signatureData.folder)
        uploadData.append('public_id', signatureData.publicId)
        uploadData.append('signature', signatureData.signature)
        const uploadResponse = await fetch(`https://api.cloudinary.com/v1_1/${signatureData.cloudName}/image/upload`, { method: 'POST', body: uploadData })
        const uploaded = await uploadResponse.json()
        if (!uploadResponse.ok || !uploaded.secure_url) throw new Error(uploaded.error?.message || 'Cloudinary upload failed.')
        imageUrl = uploaded.secure_url
      } catch (uploadError) {
        console.warn('Guild image upload failed:', uploadError)
        setGuildImageUploading(false)
        setNotice(`Image upload failed: ${uploadError?.message || 'Please try again.'}`)
        return
      }
      setGuildImageUploading(false)
    }
    const payload = {
      name, tag, level, members: guildForm.members.trim(), glory: guildForm.glory.trim(), imageUrl,
      price, type: guildForm.type, color: guildForm.color, desc: guildForm.desc.trim(),
      perks: [`Level ${level} guild`, guildForm.glory.trim() ? `${guildForm.glory.trim()} listed glory` : 'Guild listing', 'Admin-managed listing'],
      status: 'published', updatedAt: serverTimestamp()
    }
    try {
      if (editingGuildId) {
        await updateDoc(doc(db, 'guilds', editingGuildId), payload)
        setNotice('Guild listing updated and saved.')
      } else {
        const created = await addDoc(collection(db, 'guilds'), { ...payload, createdAt: serverTimestamp() })
        payload.id = created.id
        setNotice('New guild listing added.')
      }
      const snapshot = await getDocs(collection(db, 'guilds'))
      setGuilds(snapshot.docs.map(item => ({ id: item.id, ...item.data(), source: 'cloud' })))
      setGuildForm({ name: '', tag: '', level: '1', members: '0/55', glory: '0', price: '', type: 'Popular', color: '#9d6bff', desc: '', imageUrl: '' })
      setGuildImageFile(null)
      setGuildImagePreview('')
      setEditingGuildId(null)
    } catch (error) {
      console.warn('Guild save failed:', error)
      setNotice('Guild save nahi hua. Admin Firestore rules check karein.')
    }
  }

  function editGuild(item) {
    setEditingGuildId(item.id)
    setGuildForm({ name: item.name || '', tag: item.tag || '', level: String(item.level || 1), members: item.members || '0/55', glory: item.glory || '0', price: String(item.price ?? ''), type: item.type || 'Popular', color: item.color || '#9d6bff', desc: item.desc || '', imageUrl: item.imageUrl || '' })
    setGuildImageFile(null)
    setGuildImagePreview(item.imageUrl || '')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function removeGuild(item) {
    if (!isAdmin || !db || !item.id || item.source !== 'cloud') {
      setNotice('Pehle sample listings ko Firestore mein import karein; phir edit/delete possible hoga.')
      return
    }
    if (!window.confirm(`Delete ${item.name} listing?`)) return
    try {
      await deleteDoc(doc(db, 'guilds', item.id))
      setGuilds(previous => previous.filter(g => g.id !== item.id))
      setNotice('Guild listing deleted.')
    } catch (error) {
      console.warn('Guild delete failed:', error)
      setNotice('Guild delete nahi hua. Firestore admin rules check karein.')
    }
  }

  async function importSampleGuilds() {
    if (!isAdmin || !db) return
    try {
      const existing = await getDocs(collection(db, 'guilds'))
      if (!existing.empty) {
        setNotice('Firestore catalogue already has listings. Import skipped to avoid duplicates.')
        return
      }
      for (const item of seedGuilds) {
        const { id, ...data } = item
        await addDoc(collection(db, 'guilds'), { ...data, status: 'published', createdAt: serverTimestamp() })
      }
      const snapshot = await getDocs(collection(db, 'guilds'))
      setGuilds(snapshot.docs.map(item => ({ id: item.id, ...item.data(), source: 'cloud' })))
      setNotice('Sample guild catalogue imported. Ab sab listings edit/delete kar sakte hain.')
    } catch (error) {
      console.warn('Guild import failed:', error)
      setNotice('Import failed. Firestore rules check karein.')
    }
  }

  async function saveStorePackage(event) {
    event.preventDefault()
    if (!isAdmin || !db) return
    const payload = { name: packageForm.name.trim().toUpperCase(), value: packageForm.value.trim(), price: Number(packageForm.price), hot: !!packageForm.hot, status: 'published', updatedAt: serverTimestamp() }
    if (!payload.name || !payload.value || !Number.isFinite(payload.price) || payload.price < 0) {
      setNotice('Package name, glory value aur valid price enter karein.')
      return
    }
    try {
      if (editingPackageId) await updateDoc(doc(db, 'store_packages', editingPackageId), payload)
      else await addDoc(collection(db, 'store_packages'), { ...payload, createdAt: serverTimestamp() })
      const snapshot = await getDocs(collection(db, 'store_packages'))
      setStorePackages(snapshot.docs.map(item => ({ id: item.id, ...item.data(), source: 'cloud' })))
      setPackageForm({ name: '', value: '', price: '', hot: false })
      setEditingPackageId(null)
      setNotice('Store package saved.')
    } catch (error) {
      console.warn('Package save failed:', error)
      setNotice('Package save nahi hua. Firestore rules check karein.')
    }
  }

  async function importSamplePackages() {
    if (!isAdmin || !db) return
    try {
      const existing = await getDocs(collection(db, 'store_packages'))
      if (!existing.empty) {
        setNotice('Firestore packages already exist. Import skipped to avoid duplicates.')
        return
      }
      for (const item of seedPackages) {
        const { name, value, price, hot } = item
        await addDoc(collection(db, 'store_packages'), { name, value, price, hot: !!hot, status: 'published', createdAt: serverTimestamp() })
      }
      const snapshot = await getDocs(collection(db, 'store_packages'))
      setStorePackages(snapshot.docs.map(item => ({ id: item.id, ...item.data(), source: 'cloud' })))
      setNotice('Sample Glory packages imported. Ab edit/delete possible hai.')
    } catch (error) {
      console.warn('Package import failed:', error)
      setNotice('Package import failed. Firestore rules check karein.')
    }
  }

  async function removeStorePackage(item) {
    if (!isAdmin || !db || item.source !== 'cloud') {
      setNotice('Sample packages ko pehle Firestore mein add karein.')
      return
    }
    if (!window.confirm(`Delete ${item.name} package?`)) return
    try {
      await deleteDoc(doc(db, 'store_packages', item.id))
      setStorePackages(previous => previous.filter(p => p.id !== item.id))
      setNotice('Package deleted.')
    } catch (error) {
      console.warn('Package delete failed:', error)
      setNotice('Package delete nahi hua. Firestore rules check karein.')
    }
  }

  async function updateAdminTicket(ticketId, status) {
    if (!isAdmin || !db) return
    try {
      await updateDoc(doc(db, 'support_tickets', ticketId), { status, updatedAt: serverTimestamp() })
      setAdminTickets(previous => previous.map(ticket => ticket.id === ticketId ? { ...ticket, status } : ticket))
      setNotice('Support ticket updated.')
    } catch (error) {
      console.warn('Ticket update failed:', error)
      setNotice('Ticket update nahi hua. Firestore rules check karein.')
    }
  }

  async function deleteAdminTicket(ticketId) {
    if (!isAdmin || !db || !window.confirm('Delete this support ticket?')) return
    try {
      await deleteDoc(doc(db, 'support_tickets', ticketId))
      setAdminTickets(previous => previous.filter(ticket => ticket.id !== ticketId))
      setNotice('Support ticket deleted.')
    } catch (error) {
      console.warn('Ticket delete failed:', error)
      setNotice('Ticket delete nahi hua.')
    }
  }

  async function updateCustomOrderStatus(orderId, status) {
    if (!isAdmin || !db) return
    try {
      const changes = { status, updatedAt: serverTimestamp() }
      if (status === 'confirmed') {
        changes.confirmedAt = serverTimestamp()
        changes.deliveryDueAt = new Date(Date.now() + 72 * 60 * 60 * 1000)
      }
      await updateDoc(doc(db, 'custom_guild_orders', orderId), changes)
      setCustomOrders(previous => previous.map(item => item.id === orderId
        ? { ...item, ...changes, confirmedAtMs: status === 'confirmed' ? Date.now() : item.confirmedAtMs }
        : item))
      setNotice(status === 'confirmed'
        ? 'Order confirmed. 72-hour delivery target started.'
        : 'Custom order status updated.')
    } catch (error) {
      console.warn('Custom order status update failed:', error)
      setNotice('Could not update order. Check admin claim and Firestore rules.')
    }
  }

  const filtered = useMemo(() => guilds.filter(g => (g.name + g.tag + g.type).toLowerCase().includes(search.toLowerCase())), [search, guilds])
  const nav = ['Home', 'Guilds', 'Custom Guild Order', 'Glory Store', 'My Orders', ...(isAdmin ? ['Admin Dashboard'] : []), 'Support', 'About', 'Contact']
  const navIcons = {
    'Home': House, 'Guilds': Swords, 'Custom Guild Order': ClipboardList,
    'Glory Store': ShoppingBag, 'My Orders': Package,
    'Admin Dashboard': LayoutDashboard, 'Manage Guilds': ShieldCheck,
    'Store Packages': Gem, 'Manage QR Codes': QrCode,
    'Payment Approvals': CreditCard, 'Custom Orders': Receipt,
    'Manage Support': Headset, 'Users': Users, 'Orders': ClipboardList,
    'Support': CircleHelp, 'About': Info, 'Contact': Mail
  }

  function go(item) {
    if (item !== active || selected) {
      navigationHistoryRef.current.push({ active, selected })
      if (navigationHistoryRef.current.length > 50) navigationHistoryRef.current.shift()
    }
    setActive(item)
    setSelected(null)
    setMobileMenu(false)
    document.getElementById('content')?.scrollIntoView({ behavior: 'smooth' })
  }
  function openGuild(item) {
    navigationHistoryRef.current.push({ active, selected })
    if (navigationHistoryRef.current.length > 50) navigationHistoryRef.current.shift()
    setSelected(item)
    document.getElementById('content')?.scrollIntoView({ behavior: 'smooth' })
  }
  function goBack() {
    const previous = navigationHistoryRef.current.pop()
    setActive(previous?.active || 'Home')
    setSelected(previous?.selected || null)
    setMobileMenu(false)
    document.getElementById('content')?.scrollIntoView({ behavior: 'smooth' })
  }
  function startOrder(item) {
    const newOrder = { id: 'GV-' + Date.now().toString().slice(-7), item: item.name || item.label, amount: item.price, status: 'Request received', date: new Date().toLocaleDateString('en-IN'), step: 0 }
    setOrder(newOrder)
    setOrderHistory(previous => [newOrder, ...previous])
    go('My Orders'); setNotice('Demo request added to this session. No payment was taken and no transfer has started.')
    setTimeout(() => document.getElementById('content')?.scrollIntoView({ behavior: 'smooth' }), 50)
  }
  async function submitOrderPayment(event) {
    event.preventDefault()
    if (!signedInUser || !db || !order) {
      setNotice('Payment submit karne ke liye sign in karein aur order select karein.')
      return
    }
    const utr = paymentForm.utr.trim()
    if (utr.length < 6) { setNotice('Valid UTR / Transaction ID enter karein.'); return }
    setPaymentSaving(true)
    try {
      const created = await addDoc(collection(db, 'payment_submissions'), {
        userId: signedInUser.uid,
        customerEmail: signedInUser.email || '',
        customerName: signedInUser.displayName || '',
        orderId: order.id,
        item: order.item,
        amount: Number(order.amount),
        method: paymentForm.method,
        utr,
        status: 'Pending',
        createdAt: serverTimestamp()
      })
      setMyPaymentSubmissions(previous => [{ id: created.id, orderId: order.id, item: order.item, amount: Number(order.amount), method: paymentForm.method, utr, status: 'Pending' }, ...previous])
      setPaymentForm({ method: 'UPI', utr: '' })
      setNotice('Payment details submit ho gayi hain. Admin review tak Pending rahegi.')
    } catch (error) {
      console.warn('Order payment submission failed:', error)
      setNotice('Payment details save nahi hui. Firestore payment_submissions rules publish/check karein.')
    } finally { setPaymentSaving(false) }
  }

  async function reviewPaymentSubmission(item, status) {
    if (!isAdmin || !db || item.status !== 'Pending') return
    setPaymentReviewing(item.id)
    try {
      await updateDoc(doc(db, 'payment_submissions', item.id), {
        status,
        reviewedAt: serverTimestamp(),
        reviewedBy: signedInUser.uid
      })
      setAdminPaymentSubmissions(previous => previous.filter(row => row.id !== item.id))
      setNotice(status === 'Approved' ? 'Payment marked Approved after manual verification.' : 'Payment marked Rejected. No order was confirmed.')
    } catch (error) {
      console.warn('Payment review failed:', error)
      setNotice('Payment review failed. Check admin claim and Firestore rules.')
    } finally { setPaymentReviewing('') }
  }

  function sendContact(e) { e.preventDefault(); setNotice('Enquiry preview submitted. Connect a secure backend to receive real messages.'); setForm({ name: '', contact: '', message: '' }) }
  function prepareLoginSound() {
    const current = loginSoundRef.current
    if (current.bufferPromise) {
      if (current.context?.state === 'suspended') current.context.resume().catch(() => {})
      return current.bufferPromise
    }
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext
      if (!AudioContextClass) return Promise.reject(new Error('Web Audio is unavailable'))
      const context = new AudioContextClass()
      current.context = context
      // This call happens directly inside the user's tap, before Firebase awaits.
      const resumePromise = context.resume()
      current.bufferPromise = (async () => {
        // Embed the sound data so Safari never receives the SPA HTML fallback instead of the audio file.
        const encoded = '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'
        const binary = atob(encoded)
        const bytes = new Uint8Array(binary.length)
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
        const buffer = await context.decodeAudioData(bytes.buffer)
        await resumePromise
        return buffer
      })()
      current.bufferPromise.catch(error => {
        console.warn('Login sound preparation failed:', error)
        try { context.close() } catch {}
        loginSoundRef.current = { context: null, bufferPromise: null }
      })
      return current.bufferPromise
    } catch (error) {
      console.warn('Login sound could not be initialized:', error)
      return Promise.reject(error)
    }
  }

  async function testLoginSound() {
    try {
      const buffer = await prepareLoginSound()
      const context = loginSoundRef.current.context
      if (!context || !buffer) throw new Error('Sound buffer did not load.')
      if (context.state !== 'running') await context.resume()
      const source = context.createBufferSource()
      source.buffer = buffer
      source.connect(context.destination)
      source.onended = () => {
        context.close().catch(() => {})
        if (loginSoundRef.current.context === context) loginSoundRef.current = { context: null, bufferPromise: null }
      }
      source.start(0)
      setNotice('Test sound started. If you heard it, tell me.')
    } catch (error) {
      console.warn('Login sound test failed:', error)
      setNotice('Sound test failed: ' + (error?.message || 'audio could not play'))
    }
  }
  async function submitLogin(e) {
    e.preventDefault()
    if (!firebaseConfigured) { setNotice('Firebase setup pending: add the VITE_FIREBASE_* values in Vercel, then redeploy.'); return }

    // Start/unlock audio synchronously in the submit tap. Do not await the
    // network or Firebase before creating/resuming AudioContext on iOS Safari.
    const soundPromise = prepareLoginSound()

    try {
      const credential = loginMode === 'signup'
        ? await createUserWithEmailAndPassword(auth, login.email.trim(), login.password)
        : await signInWithEmailAndPassword(auth, login.email.trim(), login.password)
      if (loginMode === 'signup') await updateProfile(credential.user, { displayName: login.email.trim().split('@')[0] })
      setSignedInUser({ uid: credential.user.uid, email: credential.user.email || '', displayName: credential.user.displayName || '' })
      setProfileOpen(false)
      setNotice(loginMode === 'signup' ? 'Account created successfully.' : 'You are signed in.')
      setLoginOpen(false)
      setLogin({ email: '', password: '' })
      setLoginMode('signin')

      // Play after successful sign-in OR signup, using the context unlocked
      // synchronously by the submit gesture above.
      try {
        const buffer = await soundPromise
        const context = loginSoundRef.current.context
        if (!context || !buffer) throw new Error('Login sound is not ready.')
        if (context.state !== 'running') await context.resume()
        const source = context.createBufferSource()
        source.buffer = buffer
        source.connect(context.destination)
        source.onended = () => {
          context.close().catch(() => {})
          if (loginSoundRef.current.context === context) loginSoundRef.current = { context: null, bufferPromise: null }
        }
        source.start(0)
      } catch (audioError) {
        console.warn('Login sound playback failed:', audioError)
      }
    } catch (error) {
      const context = loginSoundRef.current.context
      if (context) {
        context.close().catch(() => {})
        loginSoundRef.current = { context: null, bufferPromise: null }
      }
      const messages = { 'auth/invalid-credential': 'Email or password is incorrect.', 'auth/email-already-in-use': 'This email already has an account. Sign in instead.', 'auth/weak-password': 'Use a password with at least 6 characters.', 'auth/invalid-email': 'Enter a valid email address.', 'auth/too-many-requests': 'Too many attempts. Try again later.' }
      setNotice(messages[error.code] || error.message || 'Authentication failed. Please try again.')
    }
  }
  async function resetPassword() {
    if (!firebaseConfigured) { setNotice('Firebase setup pending: add the VITE_FIREBASE_* values in Vercel, then redeploy.'); return }
    if (!login.email.trim()) { setNotice('Enter your email first, then tap Forgot password.'); return }
    try { await sendPasswordResetEmail(auth, login.email.trim()); setNotice('Password reset link sent. Check your email inbox.'); setLoginMode('signin') }
    catch (error) { setNotice(error.code === 'auth/user-not-found' ? 'No account found for this email.' : error.message || 'Could not send reset email.') }
  }
  async function signOutPreview() {
    try { if (firebaseConfigured) await signOut(auth); else setSignedInUser(null); setProfileOpen(false); setNotice('You have signed out.') }
    catch (error) { setNotice(error.message || 'Could not sign out.') }
  }

  return <div className="app-shell">
    <div className="ambient ambient-one"/><div className="ambient ambient-two"/>
    <header className="topbar">
      <button className="menu-btn" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Toggle menu" aria-expanded={mobileMenu}>{mobileMenu ? <X/> : <Menu/>}</button>
      <div className="top-actions">{signedInUser ? <div className="profile-wrap"><button className="profile-trigger" onClick={() => setProfileOpen(!profileOpen)} aria-label="Open profile menu" aria-expanded={profileOpen}><UserRound size={18}/><span>Profile</span><ChevronRight size={14}/></button>{profileOpen && <div className="profile-dropdown"><div className="profile-heading"><span className="profile-avatar"><UserRound size={21}/></span><div><strong>{signedInUser.displayName || 'My Account'}</strong><small>Firebase account</small></div></div><div className="profile-detail"><small>EMAIL ADDRESS</small><strong>{signedInUser.email}</strong></div><div className="profile-detail"><small>ACCOUNT STATUS</small><strong className="profile-status">Signed in securely</strong></div><button className="profile-menu-item" onClick={() => { setProfileOpen(false); go("My Wallet") }}><Wallet size={15}/> My Wallet <ChevronRight size={14}/></button><button className="profile-menu-item" onClick={() => { setProfileOpen(false); go("My Orders") }}><Package size={15}/> My orders <ChevronRight size={14}/></button><button className="profile-menu-item" onClick={() => { setProfileOpen(false); go("Support") }}><Headset size={15}/> Help & support <ChevronRight size={14}/></button><button className="profile-signout" onClick={signOutPreview}>Sign out</button><small className="profile-footnote">Your sign-in is connected to Firebase. Profile storage activates after Firestore rules are published.</small></div>}</div> : <button className="login-btn" onClick={() => { setLoginMode("signin"); setLoginOpen(true) }}>Sign in <ArrowUpRight size={15}/></button>}</div>
      <a className="brand" href="#" onClick={e => {e.preventDefault();go('Home')}}><span className="brand-mark"><Crown size={19}/></span><span>GUILD<span className="brand-accent">SHOP</span><small>FREE FIRE GUILD MARKETPLACE</small></span></a>
      <nav className={mobileMenu ? 'nav-links open' : 'nav-links'}>{nav.map(n => { const NavIcon = navIcons[n] || CircleHelp; return <button key={n} className={active === n ? 'nav-item active' : 'nav-item'} onClick={() => go(n)}><NavIcon className="nav-item-icon" size={16} aria-hidden="true"/><span>{n}</span></button> })}</nav>
    </header>

    <main>
      {active === 'Home' && !selected && <div className="home-community-top"><div className="community-panel"><div className="community-youtube"><div className="youtube-mark avatar-frame"><img src="https://avatarsapi.com/youtube/%40adrixgamer_01?size=400" alt="@adrixgamer_01 channel avatar" onError={e => { e.currentTarget.style.display = "none"; e.currentTarget.parentElement.classList.add("avatar-fallback") }}/><Youtube className="avatar-fallback-icon" size={23}/></div><div className="community-copy"><span className="eyebrow">CREATOR CHANNEL</span><strong>@adrixgamer_01</strong><small>Follow the channel for videos and GuildShop news</small></div><a className="youtube-visit" href="https://www.youtube.com/@adrixgamer_01" target="_blank" rel="noreferrer">Visit channel <ArrowUpRight size={15}/></a></div><div className="updates-banner"><div className="updates-tag"><Sparkles size={14}/> GUILDSHOP UPDATES</div><strong>Stay tuned for the latest updates!</strong><p>New announcements, features and important news will appear here.</p><span className="updates-live">ANNOUNCEMENT BOARD</span></div></div></div>}
      {active === 'Home' && !selected && <section className="hero"><Scene/><div className="hero-copy"><div className="eyebrow"><span className="pulse-dot"/> THE NEXT LEVEL OF GUILD TRADING</div><h1>START YOUR<br/><span className="gradient-text">GUILD JOURNEY HERE.</span></h1><p className="hero-desc">Discover elite Free Fire guild listings. Review every detail. Follow a clear, guided transfer journey.</p><div className="hero-buttons"><button className="primary-btn" onClick={() => go('Guilds')}>Explore guilds <ChevronRight size={18}/></button><button className="ghost-btn" onClick={() => go('Glory Store')}><Zap size={16}/> Glory Store</button></div><div className="hero-proof"><div className="proof-item"><strong>CURATED</strong><span>Guild listings</span></div><i/><div className="proof-item"><strong>TRACKABLE</strong><span>Order journey</span></div><i/><div className="proof-item"><strong>HUMAN-VERIFIED</strong><span>Transfer step</span></div></div></div><div className="hero-side-label">FREE FIRE • GUILD MARKETPLACE</div><div className="hero-bottom"><span>01 / DISCOVER</span><span>SCROLL TO EXPLORE ↓</span></div></section>}

      <section id="content" className="content-section">
        {active !== 'Home' && <button type="button" className="outline-btn site-preview-back" onClick={goBack}>← Back</button>}
        {selected ? <div className="detail-view"><button className="back-link" onClick={goBack}>← Back</button><div className="detail-grid"><div className={selected.imageUrl ? "detail-art has-uploaded-image" : "detail-art"} style={{'--guild-color': selected.color}}>{selected.imageUrl ? <img className="detail-uploaded-image" src={selected.imageUrl} alt={selected.name + " guild image"}/> : <><div className="detail-rings"/><div className="guild-emblem"><Crown size={58}/><strong>{selected.tag}</strong></div><span className="art-caption">GUILDSHOP LISTING PREVIEW</span></>}</div><div className="detail-info"><div className="eyebrow"><BadgeCheck size={14}/> {selected.type.toUpperCase()} LISTING</div><h2>{selected.name}</h2><p>{selected.desc}</p><div className="stats-grid"><div><small>GUILD LEVEL</small><strong>{selected.level}</strong></div><div><small>MEMBERS</small><strong>{selected.members}</strong></div><div><small>TOTAL GLORY</small><strong>{selected.glory}</strong></div></div><h4>Listing highlights</h4><ul className="perks">{selected.perks.map(p => <li key={p}><ShieldCheck size={15}/>{p}</li>)}</ul><div className="detail-buy"><strong>{money(selected.price)}</strong><button className="primary-btn" onClick={() => startOrder(selected)}>Request transfer <ArrowUpRight size={17}/></button></div><small className="disclaimer">Sample listing and price for design preview. Verify ownership, availability and transfer eligibility before payment.</small></div></div></div> :
        active === 'Home' ? <><div className="section-heading"><div><div className="eyebrow">JUST ADDED TO THE COLLECTION</div><h2>LATEST <span className="gradient-text">GUILDS</span></h2></div><span className="status-pill">LATEST 3</span></div><GuildGrid items={[...guilds].slice(-3).reverse()} onSelect={openGuild}/><div className="explore-all-panel"><div><div className="eyebrow">FIND YOUR NEXT GUILD</div><h3>EXPLORE ALL <span className="gradient-text">GUILDS</span></h3><p>Browse the full collection, compare listings and discover more guilds.</p></div><button className="primary-btn" onClick={() => go('Guilds')}>Explore guilds <ArrowRight size={17}/></button></div><div className="feature-strip"><div className="feature-icon"><ShieldCheck/></div><div><strong>A clearer transfer journey.</strong><span>Order tracking, seller review and buyer confirmation are designed into the workflow.</span></div><button onClick={() => go('About')}>How it works <ArrowUpRight size={16}/></button></div><div className="mini-stats"><div><strong>01</strong><span>Browse listings</span></div><div><strong>02</strong><span>Request transfer</span></div><div><strong>03</strong><span>Track each step</span></div><div><strong>04</strong><span>Confirm completion</span></div></div></> :
        active === 'Guilds' ? <><div className="eyebrow">THE COLLECTION</div><div className="section-heading"><h2>EXPLORE <span className="gradient-text">GUILDS</span></h2><label className="search-box"><Search size={17}/><input placeholder="Search guilds..." value={search} onChange={e => setSearch(e.target.value)}/></label></div><GuildGrid items={filtered} onSelect={setSelected}/><p className="disclaimer">All listings shown are illustrative demo data, not verified offers.</p></> :
        active === 'Glory Store' ? <><div className="eyebrow">POWER UP YOUR PRESENCE</div><h2>GLORY <span className="gradient-text">STORE</span></h2><p className="section-intro">Browse example packages. Actual Glory fulfilment requires an approved supplier and a verified delivery process.</p><div className="package-grid">{storePackages.map(x => <div className={x.hot ? 'package-card highlighted' : 'package-card'} key={x.name}>{x.hot && <span className="popular-tag">MOST POPULAR</span>}<Gem size={26}/><small>{x.name} PACKAGE</small><strong>{x.value}</strong><span className="glory-label">GLORY POINTS</span><h3>{money(x.price)}</h3><button className="outline-btn" onClick={() => startOrder({name:x.name+' Glory package',price:x.price})}>Request package <ArrowUpRight size={15}/></button></div>)}</div><p className="disclaimer">Illustrative packages and prices only. Not affiliated with Garena or Free Fire.</p></> :
        active === 'Payment Approvals' && isAdmin ? <><div className="eyebrow">MANUAL PAYMENT REVIEW</div><WalletPage user={signedInUser} isAdmin={isAdmin} onNotice={setNotice} paymentOnly/><h2>PAYMENT <span className="gradient-text">APPROVALS</span></h2><p className="section-intro">Wallet deposits aur Guild/Store order payments yahan review karein. Har payment verification manually karein.</p><div className="custom-orders-list">{adminPaymentSubmissions.map(item => <article className="custom-order-card" key={item.id}><div className="custom-order-card-top"><div><strong>{item.item || 'Guild / Store order'} · {money(item.amount)}</strong><small>Order: {item.orderId || '—'} · Payment: {item.id}</small><small>Customer: {item.customerName || '—'} · {item.customerEmail || item.userId}</small><small>Method: {item.method || '—'} · UTR: {item.utr || '—'}</small></div><StatusPill>Pending</StatusPill></div><div className="custom-admin-actions"><button className="primary-btn" disabled={paymentReviewing===item.id} onClick={() => reviewPaymentSubmission(item,'Approved')}>Approve</button><button className="outline-btn" disabled={paymentReviewing===item.id} onClick={() => reviewPaymentSubmission(item,'Rejected')}>Reject</button></div></article>)}{!adminPaymentSubmissions.length && <div className="ticket-empty">No pending order payments. Wallet deposits are reviewed in My Wallet admin section.</div>}</div></> :
        active === 'Manage QR Codes' && isAdmin ? <WalletPage user={signedInUser} isAdmin={isAdmin} onNotice={setNotice} adminOnly/> :
        active === 'My Wallet' ? <WalletPage user={signedInUser} isAdmin={isAdmin} onNotice={setNotice}/> :
        active === 'My Orders' ? <><div className="eyebrow">YOUR PURCHASE JOURNEY</div><h2>MY <span className="gradient-text">ORDERS</span></h2><p className="section-intro">Your requests, references and transfer milestones — all in one place.</p>{orderHistory.length > 0 && <div className="order-history"><div className="order-history-heading"><div><strong>RECENT REQUESTS</strong><small>{orderHistory.length} request{orderHistory.length===1?'':'s'} in this session</small></div><span className="status-pill">DEMO HISTORY</span></div><div className="order-history-list">{orderHistory.map(item => <button type="button" className={'order-history-item '+(order?.id===item.id?'active':'')} key={item.id} onClick={() => setOrder(item)}><span className="order-history-icon"><Package size={17}/></span><span className="order-history-copy"><strong>{item.item}</strong><small>{item.id} · {item.date}</small></span><span className="order-history-price">{money(item.amount)}</span><ChevronRight size={16}/></button>)}</div></div>}{order ? <div className="order-panel"><div className="order-top"><div><small>ORDER REFERENCE</small><h3>{order.id}</h3></div><StatusPill tone="amber">{order.status}</StatusPill></div><div className="order-meta"><div><small>ITEM</small><strong>{order.item}</strong></div><div><small>ORDER VALUE</small><strong>{money(order.amount)}</strong></div><div><small>CREATED</small><strong>{order.date}</strong></div></div><div className="order-progress-heading"><strong>SUBMIT PAYMENT DETAILS</strong><small>Payment stays Pending until admin reviews it</small></div><form className="ticket-form" onSubmit={submitOrderPayment}><label>Payment method<select value={paymentForm.method} onChange={e=>setPaymentForm({...paymentForm,method:e.target.value})}><option>UPI</option><option>Google Pay</option><option>PhonePe</option><option>Paytm</option><option>BHIM</option><option>Other</option></select></label><label>UTR / Transaction ID<input required minLength="6" maxLength="40" value={paymentForm.utr} onChange={e=>setPaymentForm({...paymentForm,utr:e.target.value})} placeholder="Enter transaction reference"/></label><button className="primary-btn" disabled={paymentSaving}>{paymentSaving?'Submitting…':'Submit for admin approval'}</button><small className="disclaimer">Only submit after you have actually paid. Admin will verify the UTR manually.</small></form><div className="order-progress-heading"><strong>PAYMENT SUBMISSION HISTORY</strong></div>{myPaymentSubmissions.filter(item=>item.orderId===order.id).map(item=><div className="wallet-deposit-row" key={item.id}><div><strong>{money(item.amount)} · {item.method}</strong><small>UTR: {item.utr} · {item.id}</small></div><StatusPill tone={item.status==='Approved'?'green':'amber'}>{item.status}</StatusPill></div>)}<div className="order-progress-heading"><strong>TRANSFER PROGRESS</strong><small>Current stage: request received</small></div><TransferTimeline current={order.step}/><div className="order-note"><ShieldCheck size={18}/><span>This is a request preview only. An authorised seller/admin must verify availability, payment and transfer eligibility before any transfer begins.</span></div><button className="outline-btn" onClick={() => go('Support')}>Need help with this order <ArrowRight size={15}/></button></div> : <div className="empty-state"><Package size={28}/><strong>No orders yet</strong><span>Your guild and Glory requests will appear here.</span><button className="primary-btn" onClick={() => go('Guilds')}>Browse guilds <ArrowRight size={15}/></button></div>}<div className="notice-card"><Bell size={18}/><span><strong>Demo mode:</strong> requests are saved in this browser on this device, under the current signed-in account. They are not synced to the cloud or visible on other devices. Cloud order history, verified status updates and cross-device sync require published Firestore rules and a secure server-side order service.</span></div></> :
        active === 'Custom Guild Order' ? <><div className="eyebrow">MADE TO YOUR SPECIFICATION</div><h2>CUSTOM <span className="gradient-text">GUILD ORDER</span></h2><p className="section-intro">Apne pasand ke naam, level aur server par nayi guild order karein. Admin confirmation ke baad 3 din (72 hours) ke andar delivery target rahega.</p><div className="custom-order-layout"><form className="custom-order-form" onSubmit={submitCustomGuildOrder}><div className="ticket-form-heading"><strong>CREATE YOUR GUILD</strong><small>Order place karne ke liye pehle sign in karein.</small></div><label>Guild name<input required minLength="3" maxLength="24" value={customGuildForm.guildName} onChange={e => setCustomGuildForm({...customGuildForm,guildName:e.target.value})} placeholder="Enter your guild name"/></label><label>Guild level<select value={customGuildForm.level} onChange={e => setCustomGuildForm({...customGuildForm,level:e.target.value})}>{[1,2,3,4,5,6,7].map(level=><option key={level} value={level}>Level {level}</option>)}</select></label><label>Free Fire server<select value={customGuildForm.server} onChange={e => setCustomGuildForm({...customGuildForm,server:e.target.value})}>{freeFireServers.map(server=><option key={server} value={server}>{server}</option>)}</select></label><label>WhatsApp / contact number<input required type="tel" maxLength="18" value={customGuildForm.contact} onChange={e => setCustomGuildForm({...customGuildForm,contact:e.target.value})} placeholder="+91 9876543210"/></label><button className="primary-btn" disabled={customOrderSaving}>{customOrderSaving?'Submitting…':'Place custom order'} <ArrowUpRight size={16}/></button><small className="disclaimer">Payment details and final availability will be confirmed by the admin. Never share your game password or OTP.</small></form><aside className="custom-order-info"><div className="custom-info-icon"><Crown size={26}/></div><span className="eyebrow">YOUR GUILD. YOUR IDENTITY.</span><h3>Built in your chosen name.</h3><p>Choose any guild level from 1 to 7 and select your Free Fire server. Our team will review your request and confirm the order.</p><div className="custom-delivery"><Clock3 size={18}/><div><strong>3-DAY DELIVERY TARGET</strong><small>72 hours after order confirmation</small></div></div></aside></div><div className="custom-orders-list"><div className="order-history-heading"><div><strong>MY CUSTOM GUILD ORDERS</strong><small>{customOrders.length} order{customOrders.length===1?'':'s'}</small></div></div>{customOrders.length ? customOrders.map(item=><article className="custom-order-card" key={item.id}><div className="custom-order-card-top"><div><strong>{item.guildName}</strong><small>Level {item.level} · {item.server} · {item.id}</small></div><StatusPill tone={item.status==='delivered'?'green':item.status==='cancelled'?'amber':'purple'}>{item.status==='pending'?'Pending confirmation':item.status==='confirmed'?'Confirmed':item.status==='in_progress'?'In production':item.status==='delivered'?'Delivered':'Cancelled'}</StatusPill></div>{item.status==='confirmed' || item.status==='in_progress' ? <small className="custom-delivery-note">Delivery target: within 72 hours of confirmation.</small> : null}</article>) : <div className="ticket-empty"><Package size={22}/><span>Your custom guild requests will appear here.</span></div>}</div></> :
        active === 'Admin Dashboard' && isAdmin ? <><div className="eyebrow">CONTROL CENTER</div><h2>ADMIN <span className="gradient-text">DASHBOARD</span></h2><p className="section-intro">All marketplace controls ek jagah se manage karein.</p><div className="admin-dashboard-grid"><article className="admin-stat-card"><span><LayoutDashboard size={18}/> GUILDS</span><strong>{guilds.length}</strong><small>Catalogue listings</small></article><article className="admin-stat-card"><span><ShoppingBag size={18}/> ORDERS</span><strong>{adminOrders.length}</strong><small>Cloud orders (view only)</small></article><article className="admin-stat-card"><span><Crown size={18}/> CUSTOM ORDERS</span><strong>{customOrders.length}</strong><small>Guild requests</small></article><article className="admin-stat-card"><span><Ticket size={18}/> SUPPORT</span><strong>{adminTickets.length}</strong><small>All customer tickets</small></article></div><div className="admin-dashboard-panel admin-menu-animate"><div className="admin-panel-heading"><div><strong>MANAGEMENT CENTER</strong><small>Choose what you want to manage</small></div></div><div className="admin-quick-actions"><button className="primary-btn" onClick={()=>go('Manage Guilds')}><Crown size={16}/> Add / Edit / Delete Guilds</button><button className="outline-btn" onClick={()=>go('Store Packages')}><Gem size={16}/> Manage Glory packages</button><button className="outline-btn" onClick={()=>go('Manage QR Codes')}><Wallet size={16}/> Manage QR Codes</button><button className="outline-btn" onClick={()=>go('Payment Approvals')}><CreditCard size={16}/> Payment approvals</button><button className="outline-btn" onClick={()=>go('Custom Orders')}><Package size={16}/> Manage custom orders</button><button className="outline-btn" onClick={()=>go('Manage Support')}><Headset size={16}/> Manage support tickets</button><button className="outline-btn" onClick={()=>go('Users')}><UserRound size={16}/> View users</button><button className="outline-btn" onClick={()=>go('Orders')}><ShoppingBag size={16}/> View orders</button></div></div>{adminDataLoading ? <p className="admin-note">Loading secure Firestore data…</p> : <p className="admin-note">Guilds, packages, users, tickets aur orders ka data Firebase se load hota hai. Orders/payment records read-only hain; secure payment status changes server-side hi hone chahiye.</p>}</> :
        active === 'Manage Guilds' && isAdmin ? <><div className="eyebrow">CATALOGUE CONTROL</div><h2>MANAGE <span className="gradient-text">GUILDS</span></h2><p className="section-intro">New listing add karein, existing listing edit karein ya delete karein. Changes Firestore mein save honge.</p><div className="admin-dashboard-panel"><form className="admin-edit-form" onSubmit={saveGuild}><div className="admin-panel-heading"><div><strong>{editingGuildId ? 'EDIT GUILD LISTING' : 'ADD NEW GUILD'}</strong><small>Guild level 1–7 · public listing</small></div></div><div className="admin-form-grid"><label>Guild name<input required minLength="3" maxLength="40" value={guildForm.name} onChange={e=>setGuildForm({...guildForm,name:e.target.value})}/></label><label>Tag<input required maxLength="8" value={guildForm.tag} onChange={e=>setGuildForm({...guildForm,tag:e.target.value})}/></label><label>Level<select value={guildForm.level} onChange={e=>setGuildForm({...guildForm,level:e.target.value})}>{[1,2,3,4,5,6,7].map(level=><option key={level}>{level}</option>)}</select></label><label>Members<input value={guildForm.members} onChange={e=>setGuildForm({...guildForm,members:e.target.value})} placeholder="48/55"/></label><label>Glory<input value={guildForm.glory} onChange={e=>setGuildForm({...guildForm,glory:e.target.value})} placeholder="2.8M"/></label><label>Price (₹)<input required type="number" min="0" value={guildForm.price} onChange={e=>setGuildForm({...guildForm,price:e.target.value})}/></label><label>Category<input value={guildForm.type} onChange={e=>setGuildForm({...guildForm,type:e.target.value})}/></label><label>Accent colour<input type="color" value={guildForm.color} onChange={e=>setGuildForm({...guildForm,color:e.target.value})}/></label><label className="admin-form-wide">Guild picture (JPG, PNG or WebP · max 5 MB)<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const file=e.target.files?.[0]||null;setGuildImageFile(file);setGuildImagePreview(file?URL.createObjectURL(file):guildForm.imageUrl)}}/><small>Recommended size: 512 × 512 px · Maximum file size: 5 MB. Upload JPG, PNG or WebP. Existing picture can be replaced.</small>{guildImagePreview && <img className="guild-image-preview" src={guildImagePreview} alt="Guild preview"/>}</label><label className="admin-form-wide">Description<textarea rows="3" value={guildForm.desc} onChange={e=>setGuildForm({...guildForm,desc:e.target.value})}/></label></div><div className="admin-quick-actions"><button className="primary-btn" type="submit" disabled={guildImageUploading}>{guildImageUploading?'Uploading image…':editingGuildId ? 'Save changes' : 'Add guild'}</button>{editingGuildId && <button className="outline-btn" type="button" onClick={()=>{setEditingGuildId(null);setGuildImageFile(null);setGuildImagePreview('');setGuildForm({name:'',tag:'',level:'1',members:'0/55',glory:'0',price:'',type:'Popular',color:'#9d6bff',desc:'',imageUrl:''})}}>Cancel edit</button>}<button className="outline-btn" type="button" onClick={importSampleGuilds}>Import demo catalogue to Firestore</button></div></form></div><div className="admin-dashboard-panel"><div className="admin-panel-heading"><div><strong>ALL GUILD LISTINGS</strong><small>{guilds.length} listings · cloud records can be edited</small></div></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Guild</th><th>Level</th><th>Price</th><th>Actions</th></tr></thead><tbody>{guilds.map(g=><tr key={g.id}><td>{g.name}<small className="admin-source-label">{g.source==='cloud'?'FIRESTORE':'SAMPLE — IMPORT FIRST'}</small></td><td>{g.level}</td><td>{money(g.price)}</td><td><div className="admin-row-actions"><button className="outline-btn" disabled={g.source!=='cloud'} onClick={()=>editGuild(g)}>Edit</button><button className="text-link" disabled={g.source!=='cloud'} onClick={()=>removeGuild(g)}>Delete</button></div></td></tr>)}</tbody></table></div></div></> :
        active === 'Store Packages' && isAdmin ? <><div className="eyebrow">STORE CONTROL</div><h2>STORE <span className="gradient-text">PACKAGES</span></h2><p className="section-intro">Glory package name, points aur price manage karein.</p><div className="admin-dashboard-panel"><form className="admin-edit-form" onSubmit={saveStorePackage}><div className="admin-panel-heading"><div><strong>{editingPackageId?'EDIT PACKAGE':'ADD PACKAGE'}</strong></div></div><div className="admin-form-grid"><label>Package name<input required value={packageForm.name} onChange={e=>setPackageForm({...packageForm,name:e.target.value})}/></label><label>Glory points<input required value={packageForm.value} onChange={e=>setPackageForm({...packageForm,value:e.target.value})}/></label><label>Price (₹)<input required type="number" min="0" value={packageForm.price} onChange={e=>setPackageForm({...packageForm,price:e.target.value})}/></label><label className="admin-check-label"><input type="checkbox" checked={packageForm.hot} onChange={e=>setPackageForm({...packageForm,hot:e.target.checked})}/> Mark as popular</label></div><div className="admin-quick-actions"><button className="primary-btn" type="submit">{editingPackageId?'Save package':'Add package'}</button><button className="outline-btn" type="button" onClick={()=>{setEditingPackageId(null);setPackageForm({name:'',value:'',price:'',hot:false})}}>Clear</button><button className="outline-btn" type="button" onClick={importSamplePackages}>Import demo packages to Firestore</button></div></form></div><div className="admin-dashboard-panel"><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Package</th><th>Glory</th><th>Price</th><th>Actions</th></tr></thead><tbody>{storePackages.map(p=><tr key={p.id||p.name}><td>{p.name}</td><td>{p.value}</td><td>{money(p.price)}</td><td><div className="admin-row-actions"><button className="outline-btn" disabled={p.source!=='cloud'} onClick={()=>{setEditingPackageId(p.id);setPackageForm({name:p.name,value:p.value,price:String(p.price),hot:!!p.hot})}}>Edit</button><button className="text-link" disabled={p.source!=='cloud'} onClick={()=>removeStorePackage(p)}>Delete</button></div></td></tr>)}</tbody></table></div><p className="admin-note">Sample packages import button se Firestore mein copy karein; uske baad edit/delete controls enable ho jayenge.</p></div></> :
        active === 'Manage Support' && isAdmin ? <><div className="eyebrow">CUSTOMER CARE ADMIN</div><h2>SUPPORT <span className="gradient-text">TICKETS</span></h2><p className="section-intro">All customer tickets review karein, status update karein aur resolved tickets remove karein.</p><div className="custom-orders-list">{adminTickets.map(ticket=><article className="custom-order-card" key={ticket.id}><div className="custom-order-card-top"><div><strong>{ticket.subject}</strong><small>{ticket.id} · {ticket.userId}</small><small>{ticket.orderId || 'No order reference'}</small></div><StatusPill>{ticket.status||'open'}</StatusPill></div><p>{ticket.message}</p><div className="custom-admin-actions"><button className="outline-btn" onClick={()=>updateAdminTicket(ticket.id,'open')}>Open</button><button className="outline-btn" onClick={()=>updateAdminTicket(ticket.id,'in_progress')}>In progress</button><button className="primary-btn" onClick={()=>updateAdminTicket(ticket.id,'resolved')}>Resolve</button><button className="text-link" onClick={()=>deleteAdminTicket(ticket.id)}>Delete</button></div></article>)}{!adminTickets.length && <div className="ticket-empty">No support tickets found.</div>}</div></> :
        active === 'Users' && isAdmin ? <><div className="eyebrow">ACCOUNT DIRECTORY</div><h2>REGISTERED <span className="gradient-text">USERS</span></h2><p className="section-intro">User accounts ka overview. Role/security changes Firebase Authentication Admin SDK se hi kiye jaane chahiye.</p><div className="admin-dashboard-panel"><div className="admin-panel-heading"><div><strong>{adminUsers.length} USER PROFILES</strong><small>Profile data from Firestore</small></div></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Name</th><th>Email</th><th>UID</th></tr></thead><tbody>{adminUsers.map(user=><tr key={user.id}><td>{user.displayName||'—'}</td><td>{user.email||'—'}</td><td>{user.id}</td></tr>)}</tbody></table></div></div></> :
        active === 'Orders' && isAdmin ? <><div className="eyebrow">ORDER CONTROL</div><h2>ALL <span className="gradient-text">ORDERS</span></h2><p className="section-intro">Secure server-side order records. Is project mein abhi order/payment records read-only hain.</p><div className="admin-dashboard-panel"><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Order ID</th><th>Customer</th><th>Amount</th><th>Status</th></tr></thead><tbody>{adminOrders.map(item=><tr key={item.id}><td>{item.id}</td><td>{item.userId||item.customerEmail||'—'}</td><td>{item.amount!=null?money(item.amount):'—'}</td><td>{item.status||'—'}</td></tr>)}</tbody></table></div><p className="admin-note">Order/payment status ko direct browser se edit nahi kiya ja sakta; verified backend endpoint required hai. This protects payment records from tampering.</p></div></> :
        active === 'Custom Orders' && isAdmin ? <><div className="eyebrow">ADMIN WORKSPACE</div><h2>CUSTOM <span className="gradient-text">ORDERS</span></h2><p className="section-intro">Review customer requests, confirm delivery window and update order progress.</p><div className="custom-orders-list admin-custom-orders">{customOrders.length ? customOrders.map(item=><article className="custom-order-card" key={item.id}><div className="custom-order-card-top"><div><strong>{item.guildName}</strong><small>Level {item.level} · {item.server} · {item.id}</small><small>{item.customerEmail || item.userId} · {item.contact}</small></div><StatusPill>{item.status}</StatusPill></div><div className="custom-admin-actions">{item.status==='pending' && <button className="primary-btn" onClick={()=>updateCustomOrderStatus(item.id,'confirmed')}>Confirm order · start 72h</button>}{item.status==='confirmed' && <button className="outline-btn" onClick={()=>updateCustomOrderStatus(item.id,'in_progress')}>Mark in production</button>}{item.status!=='delivered' && item.status!=='cancelled' && <button className="outline-btn" onClick={()=>updateCustomOrderStatus(item.id,'delivered')}>Mark delivered</button>}{item.status!=='delivered' && item.status!=='cancelled' && <button className="text-link" onClick={()=>updateCustomOrderStatus(item.id,'cancelled')}>Cancel order</button>}</div></article>) : <div className="ticket-empty"><Package size={22}/><span>No custom guild orders yet.</span></div>}</div></> :
        active === 'Support' ? <><div className="eyebrow">CUSTOMER CARE</div><h2>WE'VE GOT <span className="gradient-text">YOU.</span></h2><p className="section-intro">Get help with a listing, order status, transfer review or a dispute.</p><div className="support-tabs"><button className={supportTab==='faq'?'selected':''} onClick={()=>setSupportTab('faq')}><CircleHelp size={16}/> FAQs</button><button className={supportTab==='steps'?'selected':''} onClick={()=>setSupportTab('steps')}><Truck size={16}/> Transfer steps</button><button className={supportTab==='tickets'?'selected':''} onClick={()=>setSupportTab('tickets')}><Ticket size={16}/> My tickets</button></div>{supportTab==='faq' ? <div className="faq-list"><details open><summary>Is guild transfer instant?</summary><p>No. The in-game transfer must be completed by an authorised person and may depend on game rules and eligibility.</p></details><details><summary>When is an order marked complete?</summary><p>After the seller records completion and the buyer confirms receipt, subject to dispute and refund policies.</p></details><details><summary>Can I cancel a request?</summary><p>Cancellation and refund eligibility must be reviewed against the published terms and payment status.</p></details><details><summary>Does this site collect my game password?</summary><p>The intended design does not ask customers to share their game password. Never share passwords or one-time codes.</p></details></div> : supportTab==='steps' ? <div className="order-panel"><TransferTimeline current={2}/><p className="disclaimer">The actual transfer is a human-verified in-game action, not an automated game API operation.</p></div> : <div className="ticket-workspace"><form className="ticket-form" onSubmit={submitSupportTicket}><div className="ticket-form-heading"><strong>CREATE A SUPPORT TICKET</strong><small>Tell us what happened. Never include passwords or OTPs.</small></div><label>Issue type<input required maxLength="120" value={ticketForm.subject} onChange={e=>setTicketForm({...ticketForm,subject:e.target.value})} placeholder="e.g. Order status, listing issue"/></label><label>Order reference (optional)<input maxLength="80" value={ticketForm.orderId} onChange={e=>setTicketForm({...ticketForm,orderId:e.target.value})} placeholder="GV-1234567"/></label><label>Describe your issue<textarea required minLength="10" maxLength="3000" rows="4" value={ticketForm.message} onChange={e=>setTicketForm({...ticketForm,message:e.target.value})} placeholder="Explain how we can help (10–3000 characters)"/></label><button className="primary-btn" disabled={ticketSaving}>{ticketSaving?'Submitting…':'Submit ticket'} <ArrowUpRight size={16}/></button></form><div className="ticket-list"><div className="ticket-list-heading"><strong>YOUR TICKETS</strong><small>{supportTickets.length} saved</small></div>{supportTickets.length ? supportTickets.map(ticket=><article className="ticket-card" key={ticket.id}><div className="ticket-card-top"><strong>{ticket.subject}</strong><span className={ticket.source==='cloud'?'ticket-cloud':'ticket-local'}>{ticket.source==='cloud'?'SUBMITTED':'DEVICE ONLY'}</span></div><p>{ticket.message}</p><div className="ticket-card-meta"><span>{ticket.id}</span><span>{ticket.status==='open'?'Open':'Updated'}</span></div></article>) : <div className="ticket-empty"><Ticket size={22}/><span>No support tickets yet.</span></div>}</div><p className="ticket-disclaimer">{ticketStorageMode==='cloud'?'Cloud ticket connection available for this account.':'Local preview: tickets stay on this device until Firestore access is enabled.'} Cloud tickets require sign-in and published Firestore rules.</p></div>}<div className="support-contact"><Headset/><div><strong>Still need help?</strong><span>Use the contact form and include your order reference.</span></div><button className="text-link" onClick={() => go('Contact')}>Contact us <ArrowRight size={15}/></button></div></> :
        active === 'About' ? <><div className="eyebrow">WHO WE ARE</div><h2>BUILT FOR THE <span className="gradient-text">COMMUNITY.</span></h2><p className="section-intro">GuildShop is a marketplace concept for discovering guild listings and following a transparent, human-verified transfer process. It is an independent community project and is not affiliated with Garena.</p><div className="about-cards"><div><Swords/><h3>Discover</h3><p>Explore guild listings with clear stats and highlights.</p></div><div><ShieldCheck/><h3>Review</h3><p>Check ownership, availability and eligibility before payment.</p></div><div><MessageCircle/><h3>Confirm</h3><p>Keep seller and buyer confirmations recorded against an order.</p></div></div></> :
        <><div className="eyebrow">WE'RE HERE TO HELP</div><h2>LET'S <span className="gradient-text">TALK.</span></h2><p className="section-intro">Have a question about a listing or an existing order? Send an enquiry.</p><form className="contact-form" onSubmit={sendContact}><label>Your name<input required value={form.name} onChange={e => setForm({...form,name:e.target.value})} placeholder="Enter your name"/></label><label>Email or WhatsApp<input required value={form.contact} onChange={e => setForm({...form,contact:e.target.value})} placeholder="How can we reach you?"/></label><label>Message<textarea required rows="5" value={form.message} onChange={e => setForm({...form,message:e.target.value})} placeholder="Include your order reference if relevant..."/></label><button className="primary-btn">Send enquiry <ArrowUpRight size={16}/></button><small className="disclaimer">Form preview only. Connect a backend before collecting customer enquiries.</small></form></>}
      </section>
    </main>

    <footer><a className="brand" href="#" onClick={e => {e.preventDefault();go('Home')}}><span className="brand-mark"><Crown size={17}/></span><span>GUILD<span className="brand-accent">SHOP</span><small>FREE FIRE GUILD MARKETPLACE</small></span></a><span>© 2026 GUILDSHOP. COMMUNITY FIRST.</span><span>INDEPENDENT COMMUNITY PROJECT • NOT AFFILIATED WITH GARENA.</span></footer>

    {loginOpen && <div className="modal-backdrop" onClick={() => setLoginOpen(false)}><form className="login-modal" onSubmit={submitLogin} onClick={e => e.stopPropagation()}><button type="button" className="modal-close" onClick={() => setLoginOpen(false)}><X/></button><div className="brand-mark large"><Crown/></div><div className="eyebrow">{loginMode === 'signup' ? 'CREATE YOUR ACCOUNT' : 'WELCOME BACK'}</div><h2>{loginMode === 'signup' ? <>JOIN <span className="gradient-text">GUILDSHOP.</span></> : <>WELCOME TO <span className="gradient-text">GUILDSHOP.</span></>}</h2><label>Email<input type="email" required value={login.email} onChange={e => setLogin({...login,email:e.target.value})} placeholder="you@example.com"/></label><label>Password<input type="password" minLength="6" required value={login.password} onChange={e => setLogin({...login,password:e.target.value})} placeholder="At least 6 characters"/></label><button type="button" className="outline-btn full" onClick={testLoginSound}>TEST SOUND</button><button className="primary-btn full">{loginMode === 'signup' ? 'Create account' : 'Sign in'} <ArrowUpRight size={16}/></button><button type="button" className="text-link auth-secondary forgot-password-link" onClick={() => { setLoginMode('signin'); resetPassword() }}>Forgot password?</button><button type="button" className="text-link auth-secondary" onClick={() => setLoginMode(loginMode === 'signup' ? 'signin' : 'signup')}>{loginMode === 'signup' ? 'Already have an account? Sign in' : 'New here? Create an account'}</button>{!firebaseConfigured && <small className="disclaimer">Firebase configuration is pending. Add the VITE_FIREBASE_* values in Vercel to enable real accounts.</small>}</form></div>}
    {notice && <div className="toast" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss"><X size={16}/></button></div>}
  </div>
}
