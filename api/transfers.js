import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'

const TRANSFER_STATES = new Set([
  'seller_review',
  'ownership_check',
  'in_game_handoff',
  'buyer_confirmation',
  'completed',
  'blocked',
  'cancelled',
])

function getAdminServices() {
  if (!getApps().length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT
    if (!raw) throw new Error('Firebase Admin credentials are not configured on the server.')
    let serviceAccount
    try { serviceAccount = JSON.parse(raw) } catch { throw new Error('Firebase Admin credentials must be valid JSON.') }
    initializeApp({ credential: cert(serviceAccount) })
  }
  return { auth: getAuth(), db: getFirestore() }
}

function send(res, status, body) {
  res.status(status).setHeader('Cache-Control', 'no-store').json(body)
}

async function authenticate(req, services) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (!token) return null
  try {
    const decoded = await services.auth.verifyIdToken(token)
    return { uid: decoded.uid, isAdmin: decoded.admin === true }
  } catch { return null }
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'GET, POST, PATCH, OPTIONS')
    return res.status(204).end()
  }
  if (!['GET', 'POST', 'PATCH'].includes(req.method)) {
    res.setHeader('Allow', 'GET, POST, PATCH, OPTIONS')
    return send(res, 405, { error: 'Method not allowed.' })
  }

  try {
    const services = getAdminServices()
    const user = await authenticate(req, services)
    if (!user) return send(res, 401, { error: 'Please sign in again.' })
    const { db } = services

    if (req.method === 'GET') {
      const snapshot = user.isAdmin
        ? await db.collection('transfers').orderBy('updatedAt', 'desc').limit(100).get()
        : await db.collection('transfers').where('buyerId', '==', user.uid).limit(50).get()
      const transfers = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))
      return send(res, 200, { transfers })
    }

    if (!user.isAdmin) return send(res, 403, { error: 'Administrator access required.' })

    if (req.method === 'POST') {
      const { orderId } = req.body || {}
      if (typeof orderId !== 'string' || !orderId.trim() || orderId.length > 140) {
        return send(res, 400, { error: 'A valid orderId is required.' })
      }
      const orderRef = db.collection('orders').doc(orderId.trim())
      const transferRef = db.collection('transfers').doc(orderId.trim())
      let created = false
      await db.runTransaction(async tx => {
        const [orderSnap, existing] = await Promise.all([tx.get(orderRef), tx.get(transferRef)])
        if (!orderSnap.exists) throw Object.assign(new Error('Order not found.'), { statusCode: 404 })
        if (existing.exists) return
        const order = orderSnap.data()
        if (!['Transfer approved', 'Transfer in progress'].includes(order.status)) {
          throw Object.assign(new Error('Only an approved order can enter transfer review.'), { statusCode: 409 })
        }
        if (Number(order.amount || 0) > 0 && order.paymentStatus !== 'verified') {
          throw Object.assign(new Error('Payment must be verified by a trusted server before transfer can start.'), { statusCode: 409 })
        }
        if (!order.userId) throw Object.assign(new Error('Order has no buyer account.'), { statusCode: 400 })
        tx.create(transferRef, {
          orderId: orderSnap.id,
          buyerId: order.userId,
          item: String(order.item || 'Guild order').slice(0, 120),
          state: 'seller_review',
          mode: 'human_assisted',
          automationAvailable: false,
          note: 'Manual ownership and eligibility review. Never request game passwords or OTPs.',
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
          createdBy: user.uid,
        })
        tx.create(db.collection('transfer_logs').doc(), {
          transferId: transferRef.id,
          orderId: orderSnap.id,
          buyerId: order.userId,
          actorId: user.uid,
          action: 'transfer_created',
          toState: 'seller_review',
          createdAt: FieldValue.serverTimestamp(),
        })
        tx.update(orderRef, { status: 'Transfer in progress', transferId: transferRef.id, updatedAt: FieldValue.serverTimestamp() })
        created = true
      })
      return send(res, created ? 201 : 200, { transferId: transferRef.id, created, message: created ? 'Manual transfer case created.' : 'Transfer case already exists.' })
    }

    const { transferId, state, note } = req.body || {}
    if (typeof transferId !== 'string' || !transferId.trim() || !TRANSFER_STATES.has(state)) {
      return send(res, 400, { error: 'Valid transferId and state are required.' })
    }
    if (note !== undefined && (typeof note !== 'string' || note.length > 1000)) {
      return send(res, 400, { error: 'Note must be 1000 characters or fewer.' })
    }
    const transferRef = db.collection('transfers').doc(transferId.trim())
    await db.runTransaction(async tx => {
      const snap = await tx.get(transferRef)
      if (!snap.exists) throw Object.assign(new Error('Transfer case not found.'), { statusCode: 404 })
      const current = snap.data()
      if (current.state === 'completed' || current.state === 'cancelled') {
        throw Object.assign(new Error('This transfer case is already closed.'), { statusCode: 409 })
      }
      tx.update(transferRef, {
        state,
        ...(note !== undefined ? { note: note.trim() } : {}),
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: user.uid,
      })
      tx.create(db.collection('transfer_logs').doc(), {
        transferId: transferRef.id,
        orderId: current.orderId,
        buyerId: current.buyerId,
        actorId: user.uid,
        action: 'state_changed',
        fromState: current.state,
        toState: state,
        note: typeof note === 'string' ? note.trim() : '',
        createdAt: FieldValue.serverTimestamp(),
      })
      if (state === 'completed') {
        tx.update(db.collection('orders').doc(current.orderId), {
          status: 'Completed',
          updatedAt: FieldValue.serverTimestamp(),
        })
      }
    })
    return send(res, 200, { transferId: transferRef.id, state, message: 'Transfer status updated.' })
  } catch (error) {
    console.error('Transfer API error:', error)
    return send(res, error.statusCode || 500, { error: error.statusCode ? error.message : 'Transfer service is temporarily unavailable.' })
  }
}
