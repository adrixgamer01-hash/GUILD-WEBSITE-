import { useEffect, useMemo, useState } from 'react'
import { addDoc, collection, doc, getDoc, getDocs, query, runTransaction, serverTimestamp, setDoc, where } from 'firebase/firestore'
import { auth, db } from './firebase'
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

export default function WalletPage({ user, isAdmin, onNotice, adminOnly = false, paymentOnly = false }) {
  const [balance, setBalance] = useState(0)
  const [history, setHistory] = useState([])
  const [adminDeposits, setAdminDeposits] = useState([])
  const [amount, setAmount] = useState('100')
  const [custom, setCustom] = useState('')
  const [method, setMethod] = useState('')
  const [utr, setUtr] = useState('')
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)
  const [reviewing, setReviewing] = useState('')
  const [paymentQrs, setPaymentQrs] = useState([])
  const [qrUploading, setQrUploading] = useState('')
  const [vpaDrafts, setVpaDrafts] = useState({})
  const [vpaSaving, setVpaSaving] = useState('')

  async function refresh() {
    if (!user || !db) return
    const [walletSnap, ownSnap, qrSnap] = await Promise.all([
      getDoc(doc(db, 'wallets', user.uid)),
      getDocs(query(collection(db, 'wallet_deposits'), where('userId', '==', user.uid))),
      getDocs(collection(db, 'payment_qrs'))
    ])
    setPaymentQrs(qrSnap.docs.map(d => ({ id: d.id, ...d.data() })))
    setBalance(Number(walletSnap.exists() ? walletSnap.data().balance : 0))
    setHistory(ownSnap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a,b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)))
    if (isAdmin) {
      const all = await getDocs(query(collection(db, 'wallet_deposits'), where('status', '==', 'Pending')))
      setAdminDeposits(all.docs.map(d => ({ id: d.id, ...d.data() })))
    }
  }

  useEffect(() => {
    setVpaDrafts(current => {
      const next = { ...current }
      paymentQrs.forEach(item => { if (next[item.id] === undefined) next[item.id] = item.vpa || '' })
      return next
    })
  }, [paymentQrs])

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

  async function uploadPaymentQr(item, file) {
    if (!isAdmin || !user || !file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      onNotice?.('QR image JPG/PNG/WebP honi chahiye aur 5 MB se chhoti.')
      return
    }
    setQrUploading(item.id)
    try {
      const token = await auth.currentUser?.getIdToken()
      if (!token) throw new Error('Please sign in again.')
      const signed = await fetch('/api/cloudinary-signature', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ folder: 'payment-qrs' })
      })
      const signature = await signed.json()
      if (!signed.ok) throw new Error(signature.error || 'Secure upload could not be prepared.')
      const data = new FormData()
      data.append('file', file)
      data.append('api_key', signature.apiKey)
      data.append('timestamp', String(signature.timestamp))
      data.append('folder', signature.folder)
      data.append('public_id', signature.publicId)
      data.append('signature', signature.signature)
      const uploadedResponse = await fetch(`https://api.cloudinary.com/v1_1/${signature.cloudName}/image/upload`, { method: 'POST', body: data })
      const uploaded = await uploadedResponse.json()
      if (!uploadedResponse.ok || !uploaded.secure_url) throw new Error(uploaded.error?.message || 'Cloudinary upload failed.')
      const record = { name: item.label, imageUrl: uploaded.secure_url, publicId: uploaded.public_id, updatedAt: serverTimestamp(), updatedBy: user.uid }
      await setDoc(doc(db, 'payment_qrs', item.id), record, { merge: true })
      await refresh()
      onNotice?.(`${item.label} QR uploaded successfully.`)
    } catch (error) {
      console.warn('Payment QR upload failed:', error)
      onNotice?.(`QR upload failed: ${error.message || 'Please try again.'}`)
    } finally {
      setQrUploading('')
    }
  }

  async function saveVpa(item) {
    if (!isAdmin || !user || !db) return
    const vpa = String(vpaDrafts[item.id] || '').trim()
    if (!/^[A-Za-z0-9._-]{2,256}@[A-Za-z0-9.-]{2,64}$/.test(vpa)) {
      onNotice?.('Valid UPI ID enter karein, jaise name@upi.')
      return
    }
    setVpaSaving(item.id)
    try {
      await setDoc(doc(db, 'payment_qrs', item.id), { name: item.label, vpa, updatedAt: serverTimestamp(), updatedBy: user.uid }, { merge: true })
      await refresh()
      onNotice?.(`${item.label} UPI ID saved. Ab selected amount ka QR banega.`)
    } catch (error) {
      console.warn('UPI ID save failed:', error)
      onNotice?.('UPI ID save nahi hui. Admin access aur Firestore rules check karein.')
    } finally { setVpaSaving('') }
  }

  async function requestDeposit(event) {
    event.preventDefault()
    if (!user || !db || !validAmount || !method || utr.trim().length < 6) {
      onNotice?.('Minimum ₹50, maximum ₹50,000, payment method aur valid UTR/Transaction ID enter karein.')
      return
    }
    setSaving(true)
    try {
      await addDoc(collection(db, 'wallet_deposits'), {
        userId: user.uid, customerEmail: user.email || '', amount: selectedAmount, method, utr: utr.trim(), status: 'Pending',
        mode: 'preview_manual_review', createdAt: serverTimestamp()
      })
      setAmount('100'); setCustom(''); setMethod(''); setUtr('')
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

  async function rejectDeposit(item) {
    if (!isAdmin || !db || item.status !== 'Pending') return
    setReviewing(item.id)
    try {
      await setDoc(doc(db, 'wallet_deposits', item.id), { status: 'Rejected', reviewedAt: serverTimestamp(), reviewedBy: user.uid }, { merge: true })
      await refresh()
      onNotice?.('Payment request rejected. Wallet balance was not credited.')
    } catch (error) {
      console.warn('Wallet rejection failed:', error)
      onNotice?.('Reject fail hua. Admin access aur Firestore rules check karein.')
    } finally { setReviewing('') }
  }

  const orderedHistory = useMemo(() => history, [history])
  if (paymentOnly && isAdmin) return <div className="wallet-page">
    <div className="wallet-history-panel">
      <div className="wallet-panel-heading"><strong>WALLET DEPOSIT APPROVALS</strong><small>{adminDeposits.length} pending</small></div>
      {adminDeposits.map(item => <div className="wallet-deposit-row" key={item.id}>
        <div><strong>{money(item.amount)} · {item.method}</strong><small>Customer: {item.customerEmail || item.userId}</small><small>User ID: {item.userId}</small><small>UTR / Transaction ID: {item.utr || 'Not provided'}</small><small>Request ID: {item.id}</small></div>
        <div className="custom-admin-actions"><button className="primary-btn" disabled={reviewing===item.id} onClick={() => approve(item)}>Approve</button><button className="outline-btn" disabled={reviewing===item.id} onClick={() => rejectDeposit(item)}>Reject</button></div>
      </div>)}
      {!adminDeposits.length && <p className="wallet-empty">No pending wallet deposits.</p>}
    </div>
  </div>

  if (adminOnly && isAdmin) return <div className="wallet-page">
    <div className="eyebrow">PAYMENT SETTINGS</div>
    <h2>MANAGE <span className="gradient-text">QR CODES</span></h2>
    <p className="section-intro">Customer wallet mein dikhne wale payment QR yahan upload ya replace karein. JPG / PNG / WebP · max 5 MB.</p>
    <div className="wallet-history-panel">
      <div className="wallet-panel-heading"><strong>ADMIN · PAYMENT QR CODES</strong><small>5 payment options</small></div>
      <div className="wallet-qr-admin-grid">{methods.filter(item => item.id !== 'UPI').map(item => {
        const qrId = item.id.replaceAll(' ', '-').toLowerCase()
        const saved = paymentQrs.find(q => q.id === qrId)
        return <div className="wallet-qr-admin-card" key={item.id}>
          <strong>{item.label}</strong>
          {saved?.imageUrl && <img src={saved.imageUrl} alt={`${item.label} QR preview`}/>}
          <label className="wallet-custom-label">UPI ID (VPA)<input type="text" value={vpaDrafts[qrId] ?? saved?.vpa ?? ''} onChange={event => setVpaDrafts(current => ({ ...current, [qrId]: event.target.value }))} placeholder="example@upi" autoComplete="off"/></label>
          <button type="button" className="outline-btn" disabled={vpaSaving === qrId} onClick={() => saveVpa({ id: qrId, label: item.label })}>{vpaSaving === qrId ? 'Saving…' : 'Save UPI ID'}</button>
          <label className="outline-btn">{qrUploading === qrId ? 'Uploading…' : saved?.imageUrl ? 'Replace QR image' : 'Upload QR image'}<input type="file" accept="image/png,image/jpeg,image/webp" disabled={qrUploading === qrId} onChange={event => { const file = event.target.files?.[0]; if (file) uploadPaymentQr({ id: qrId, label: item.label }, file); event.target.value = '' }} hidden/></label>
          <small>JPG / PNG / WebP · max 5 MB</small>
        </div>
      })}</div>
    </div>
    <p className="disclaimer">QR images Cloudinary par host hote hain. QR upload karna payment gateway ya automatic payment verification enable nahi karta.</p>
  </div>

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
        {method && (() => {
          const qrId = method.replaceAll(' ', '-').toLowerCase()
          const savedQr = paymentQrs.find(q => q.id === qrId)
          const dynamicUpiUri = savedQr?.vpa && validAmount ? `upi://pay?pa=${encodeURIComponent(savedQr.vpa)}&pn=${encodeURIComponent('GUILD SHOP')}&am=${selectedAmount}&cu=INR&tn=${encodeURIComponent('Wallet deposit')}` : ''
          const dynamicQrUrl = dynamicUpiUri ? `https://api.qrserver.com/v1/create-qr-code/?size=280x280&margin=12&data=${encodeURIComponent(dynamicUpiUri)}` : ''
          return dynamicQrUrl || savedQr?.imageUrl
            ? <div className="wallet-qr-preview"><strong>{dynamicQrUrl ? `PAY EXACTLY ${money(selectedAmount)} · ${method.toUpperCase()}` : `SCAN THIS ${method.toUpperCase()} QR`}</strong><img src={dynamicQrUrl || savedQr.imageUrl} alt={`${method} payment QR`}/><small>{dynamicQrUrl ? 'Amount is pre-filled in the UPI payment request. Confirm recipient and amount in your UPI app before paying.' : 'Admin needs to add a UPI ID to generate an amount-specific QR. This uploaded QR may not pre-fill the amount.'}</small></div>
            : <p className="wallet-empty">Is payment app ka QR abhi admin ne configure nahi kiya hai.</p>
        })()}
        <label className="wallet-custom-label">UPI UTR / TRANSACTION ID<input type="text" required minLength="6" maxLength="40" value={utr} onChange={e => setUtr(e.target.value)} placeholder="Enter transaction reference"/></label>
        <div className="wallet-preview-warning"><Clock3 size={16}/><span>Payment request admin approval tak Pending rahegi. UPI payment karne ke baad hi UTR submit karein. Website payment automatically verify nahi karti.</span></div>
        <button className="primary-btn" type="submit" disabled={saving || !validAmount || !method || utr.trim().length < 6}>{saving ? 'Submitting…' : 'Submit payment for approval'}</button>
      </form>
    </div>
    <div className="wallet-history-panel">
      <div className="wallet-panel-heading"><strong>DEPOSIT HISTORY</strong><small>{orderedHistory.length} requests</small></div>
      {orderedHistory.length ? orderedHistory.map(item => <div className="wallet-deposit-row" key={item.id}><div><strong>{money(item.amount)} · {item.method}</strong><small>UTR: {item.utr || 'Not provided'} · {item.id}</small></div><span className={'wallet-status '+(item.status==='Approved'?'approved':'pending')}>{item.status || 'Pending'}</span></div>) : <p className="wallet-empty">Abhi koi deposit request nahi hai.</p>}
    </div>
    {isAdmin && <div className="wallet-history-panel">
      <div className="wallet-panel-heading"><strong>ADMIN · MANAGE PAYMENT QR CODES</strong><small>5 payment options</small></div>
      <div className="wallet-qr-admin-grid">{methods.filter(item => item.id !== 'UPI').map(item => {
        const qrId = item.id.replaceAll(' ', '-').toLowerCase()
        const saved = paymentQrs.find(q => q.id === qrId)
        return <div className="wallet-qr-admin-card" key={item.id}>
          <strong>{item.label}</strong>
          {saved?.imageUrl && <img src={saved.imageUrl} alt={`${item.label} QR preview`}/>}
          <label className="wallet-custom-label">UPI ID (VPA)<input type="text" value={vpaDrafts[qrId] ?? saved?.vpa ?? ''} onChange={event => setVpaDrafts(current => ({ ...current, [qrId]: event.target.value }))} placeholder="example@upi" autoComplete="off"/></label>
          <button type="button" className="outline-btn" disabled={vpaSaving === qrId} onClick={() => saveVpa({ id: qrId, label: item.label })}>{vpaSaving === qrId ? 'Saving…' : 'Save UPI ID'}</button>
          <label className="outline-btn">{qrUploading === qrId ? 'Uploading…' : saved?.imageUrl ? 'Replace QR image' : 'Upload QR image'}<input type="file" accept="image/png,image/jpeg,image/webp" disabled={qrUploading === qrId} onChange={event => { const file = event.target.files?.[0]; if (file) uploadPaymentQr({ id: qrId, label: item.label }, file); event.target.value = '' }} hidden/></label>
          <small>JPG / PNG / WebP · max 5 MB</small>
        </div>
      })}</div>
    </div>}
    {isAdmin && <div className="wallet-history-panel">
      <div className="wallet-panel-heading"><strong>ADMIN · PENDING DEPOSITS</strong><small>{adminDeposits.length} pending</small></div>
      {adminDeposits.map(item => <div className="wallet-deposit-row" key={item.id}><div><strong>{money(item.amount)} · {item.method}</strong><small>Customer: {item.customerEmail || item.userId}</small><small>User ID: {item.userId}</small><small>UTR / Transaction ID: {item.utr || 'Not provided'}</small><small>Request: {item.id}</small></div><div className="custom-admin-actions"><button className="primary-btn" disabled={reviewing===item.id} onClick={() => approve(item)}>Approve</button><button className="outline-btn" disabled={reviewing===item.id} onClick={() => rejectDeposit(item)}>Reject</button></div></div>)}
      {!adminDeposits.length && <p className="wallet-empty">No pending requests.</p>}
    </div>}
    <p className="disclaimer">QR images are hosted on Cloudinary. Payment confirmation is still manual; no payment gateway, automatic verification, refund or cash withdrawal is enabled.</p>
  </div>
}
