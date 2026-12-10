import { useEffect, useMemo, useState } from 'react'
import { addDoc, collection, doc, getDoc, getDocs, query, runTransaction, serverTimestamp, where } from 'firebase/firestore'
import { db } from './firebase'
import { ArrowDownToLine, CheckCircle2, Clock3, Wallet as WalletIcon } from 'lucide-react'

const presets = [50, 100, 200, 300, 500, 1000]
const methods = [
  { id: 'Google Pay', label: 'Google Pay', logo: 'G' },
  { id: 'PhonePe', label: 'PhonePe', logo: 'पे' },
  { id: 'Paytm', label: 'Paytm', logo: 'Paytm' },
  { id: 'BHIM', label: 'BHIM', logo: 'BHIM' },
  { id: 'FamPay', label: 'FamPay', logo: 'F' },
  { id: 'UPI', label: 'Other UPI app', logo: 'UPI' }
]
const money = value => '₹' + Number(value || 0).toLocaleString('en-IN')

export default function WalletPage({ user, isAdmin, onNotice }) {
  const [balance, setBalance] = useState(0)
  const [history, setHistory] = useState([])
  const [adminDeposits, setAdminDeposits] = useState([])
  const [amount, setAmount] = useState('100')
  const [custom, setCustom] = useState('')
  const [method, setMethod] = useState('')
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)
  const [reviewing, setReviewing] = useState('')

  async function refresh() {
    if (!user || !db) return
    const [walletSnap, ownSnap] = await Promise.all([
      getDoc(doc(db, 'wallets', user.uid)),
      getDocs(query(collection(db, 'wallet_deposits'), where('userId', '==', user.uid)))
    ])
    setBalance(Number(walletSnap.exists() ? walletSnap.data().balance : 0))
    setHistory(ownSnap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a,b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)))
    if (isAdmin) {
      const all = await getDocs(query(collection(db, 'wallet_deposits'), where('status', '==', 'Pending')))
      setAdminDeposits(all.docs.map(d => ({ id: d.id, ...d.data() })))
    }
  }

  useEffect(() => {
    let live = true
    setLoading(true)
    refresh().catch(error => {
      console.warn('Wallet load failed:', error)
      if (live) onNotice?.('Wallet data load nahi hua. Firestore wallet rules publish karein.')
    }).finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [user?.uid, isAdmin])

  const selectedAmount = Number(amount === 'custom' ? custom : amount)
  const validAmount = Number.isInteger(selectedAmount) && selectedAmount >= 50 && selectedAmount <= 50000

  async function requestDeposit(event) {
    event.preventDefault()
    if (!user || !db || !validAmount || !method) {
      onNotice?.('Minimum ₹50, maximum ₹50,000, whole-number amount aur payment method select karein.')
      return
    }
    setSaving(true)
    try {
      await addDoc(collection(db, 'wallet_deposits'), {
        userId: user.uid, amount: selectedAmount, method, status: 'Pending',
        mode: 'preview_manual_review', createdAt: serverTimestamp()
      })
      setAmount('100'); setCustom(''); setMethod('')
      await refresh()
      onNotice?.('Deposit request submit ho gayi. Admin review pending hai; abhi koi payment collect nahi hui.')
    } catch (error) {
      console.warn('Wallet deposit request failed:', error)
      onNotice?.('Request save nahi hui. Firestore wallet rules publish/check karein.')
    } finally { setSaving(false) }
  }

  async function approve(item) {
    if (!isAdmin || !db || item.status !== 'Pending') return
    setReviewing(item.id)
    try {
      await runTransaction(db, async tx => {
        const depositRef = doc(db, 'wallet_deposits', item.id)
        const walletRef = doc(db, 'wallets', item.userId)
        const depositSnap = await tx.get(depositRef)
        if (!depositSnap.exists() || depositSnap.data().status !== 'Pending') throw new Error('Already reviewed')
        const walletSnap = await tx.get(walletRef)
        const current = Number(walletSnap.exists() ? walletSnap.data().balance : 0)
        tx.set(walletRef, { userId: item.userId, balance: current + Number(item.amount), updatedAt: serverTimestamp() }, { merge: true })
        tx.update(depositRef, { status: 'Approved', reviewedAt: serverTimestamp(), reviewedBy: user.uid })
      })
      await refresh()
      onNotice?.('Preview wallet balance credited. Yeh real-money payment confirmation nahi hai.')
    } catch (error) {
      console.warn('Wallet approval failed:', error)
      onNotice?.('Approval fail hua. Published Firestore rules aur admin access check karein.')
    } finally { setReviewing('') }
  }

  const orderedHistory = useMemo(() => history, [history])
  if (!user) return <div className="wallet-empty">Wallet dekhne ke liye sign in karein.</div>

  return <div className="wallet-page">
    <div className="eyebrow">YOUR GUILD SHOP ACCOUNT</div>
    <h2>MY <span className="gradient-text">WALLET</span></h2>
    <p className="section-intro">Wallet balance aur deposit requests ek jagah manage karein.</p>
    <div className="wallet-balance-card">
      <small>AVAILABLE PREVIEW BALANCE</small>
      <strong>{loading ? 'Loading…' : money(balance)}</strong>
      <span><WalletIcon size={16}/> Linked to your signed-in account</span>
    </div>
    <div className="wallet-deposit-panel">
      <div className="wallet-panel-heading"><strong><ArrowDownToLine size={16}/> ADD MONEY REQUEST</strong><small>Minimum ₹50 · Maximum ₹50,000</small></div>
      <form onSubmit={requestDeposit}>
        <div className="wallet-amount-grid">{presets.map(value => <button type="button" key={value} className={'wallet-amount-option '+(amount===String(value)?'selected':'')} onClick={() => setAmount(String(value))}>{money(value)}</button>)}<button type="button" className={'wallet-amount-option '+(amount==='custom'?'selected':'')} onClick={() => setAmount('custom')}>Custom</button></div>
        {amount === 'custom' && <label className="wallet-custom-label">CUSTOM AMOUNT (₹)<input type="number" min="50" max="50000" step="1" value={custom} onChange={e => setCustom(e.target.value)} placeholder="Enter amount"/></label>}
        <div className="wallet-method-heading">CHOOSE PAYMENT APP</div>
        <div className="wallet-method-grid">{methods.map(item => <button type="button" key={item.id} className={'wallet-method-option '+(method===item.id?'selected':'')} onClick={() => setMethod(item.id)}><span className={'wallet-method-icon '+item.id.toLowerCase().replaceAll(' ','')}>{item.logo}</span><span><strong>{item.label}</strong><small>Manual review request</small></span></button>)}</div>
        <div className="wallet-preview-warning"><Clock3 size={16}/><span>Preview only: this form does not open a payment gateway or collect money. Submit a request only after an authorised payment process is announced.</span></div>
        <button className="primary-btn" type="submit" disabled={saving || !validAmount || !method}>{saving ? 'Submitting…' : 'Submit deposit request'}</button>
      </form>
    </div>
    <div className="wallet-history-panel">
      <div className="wallet-panel-heading"><strong>DEPOSIT HISTORY</strong><small>{orderedHistory.length} requests</small></div>
      {orderedHistory.length ? orderedHistory.map(item => <div className="wallet-deposit-row" key={item.id}><div><strong>{money(item.amount)} · {item.method}</strong><small>{item.id}</small></div><span className={'wallet-status '+(item.status==='Approved'?'approved':'pending')}>{item.status || 'Pending'}</span></div>) : <p className="wallet-empty">Abhi koi deposit request nahi hai.</p>}
    </div>
    {isAdmin && <div className="wallet-history-panel">
      <div className="wallet-panel-heading"><strong>ADMIN · PENDING DEPOSITS</strong><small>{adminDeposits.length} pending</small></div>
      {adminDeposits.map(item => <div className="wallet-deposit-row" key={item.id}><div><strong>{money(item.amount)} · {item.method}</strong><small>User: {item.userId}</small></div><button className="outline-btn" disabled={reviewing===item.id} onClick={() => approve(item)}>{reviewing===item.id?'Approving…':'Approve preview credit'}</button></div>)}
      {!adminDeposits.length && <p className="wallet-empty">No pending requests.</p>}
    </div>}
    <p className="disclaimer">Wallet is currently a preview ledger only. No real-money payment, refund or cash withdrawal is enabled.</p>
  </div>
}
