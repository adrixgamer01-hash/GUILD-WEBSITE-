import { createHmac, randomInt, timingSafeEqual } from 'node:crypto'
import nodemailer from 'nodemailer'
import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'

const ADMIN_EMAIL = 'adrixgamer01@gmail.com'
const OTP_TTL_MS = 5 * 60 * 1000
const RESEND_WAIT_MS = 60 * 1000
const MAX_ATTEMPTS = 5

function services() {
  if (!getApps().length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT
    if (!raw) throw new Error('Firebase Admin credentials are not configured.')
    initializeApp({ credential: cert(JSON.parse(raw)) })
  }
  return { auth: getAuth(), db: getFirestore() }
}
function reply(res, status, body) {
  res.setHeader('Cache-Control', 'no-store')
  return res.status(status).json(body)
}
async function identityFrom(req, auth) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (!token) return null
  try {
    const user = await auth.verifyIdToken(token)
    return user.email?.toLowerCase() === ADMIN_EMAIL && user.email_verified === true ? user : null
  } catch { return null }
}
function digest(uid, code, key) {
  return createHmac('sha256', key).update(uid + ':' + code).digest('hex')
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return reply(res, 405, { error: 'Method not allowed.' })
  }
  try {
    const { auth, db } = services()
    const identity = await identityFrom(req, auth)
    if (!identity) return reply(res, 403, { error: 'Only the verified owner Gmail account can use admin OTP.' })

    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT
    const account = JSON.parse(raw)
    const hmacKey = String(account.private_key || '')
    if (!hmacKey) return reply(res, 500, { error: 'Firebase Admin private key is missing.' })

    const ref = db.collection('admin_login_otps').doc(identity.uid)
    const body = req.body || {}

    if (body.action === 'send') {
      const sender = String(process.env.GMAIL_SMTP_USER || '').trim().toLowerCase()
      const appPassword = String(process.env.GMAIL_SMTP_APP_PASSWORD || '').replace(/\s/g, '')
      if (sender !== ADMIN_EMAIL || !appPassword) {
        return reply(res, 503, { error: 'Gmail sender setup is missing. Add GMAIL_SMTP_USER and GMAIL_SMTP_APP_PASSWORD to Vercel Preview.' })
      }
      const previous = await ref.get()
      const lastSent = previous.exists ? previous.data().lastSentAt?.toMillis?.() || 0 : 0
      if (Date.now() - lastSent < RESEND_WAIT_MS) return reply(res, 429, { error: 'Wait 60 seconds before requesting another OTP.' })

      const code = String(randomInt(0, 1000000)).padStart(6, '0')
      await ref.set({
        codeHash: digest(identity.uid, code, hmacKey),
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
        attempts: 0,
        lastSentAt: FieldValue.serverTimestamp(),
        createdAt: FieldValue.serverTimestamp(),
      })
      try {
        const transporter = nodemailer.createTransport({
          service: 'gmail',
          auth: { user: sender, pass: appPassword },
        })
        await transporter.sendMail({
          from: '"GUILD SHOP Admin" <' + ADMIN_EMAIL + '>',
          to: ADMIN_EMAIL,
          subject: 'Your GUILD SHOP admin login code',
          text: 'Your GUILD SHOP admin OTP is ' + code + '. It expires in 5 minutes. Never share this code.',
          html: '<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;background:#11111c;color:#fff;border-radius:16px"><h2>GUILD SHOP Admin</h2><p>Your one-time login code:</p><div style="font-size:32px;letter-spacing:8px;font-weight:bold;padding:18px;background:#24243a;border-radius:12px;text-align:center">' + code + '</div><p>This code expires in 5 minutes and can be used once.</p><p style="color:#aaa;font-size:12px">Never share this code with anyone.</p></div>',
        })
      } catch (error) {
        await ref.delete().catch(() => {})
        console.error('Admin OTP email delivery failed:', error)
        return reply(res, 502, { error: 'Gmail could not send the OTP. Check the Gmail App Password and Preview variables.' })
      }
      return reply(res, 200, { ok: true })
    }

    if (body.action === 'verify') {
      const code = String(body.code || '')
      if (!/^\d{6}$/.test(code)) return reply(res, 400, { error: 'Enter a valid 6-digit OTP.' })
      const snap = await ref.get()
      if (!snap.exists) return reply(res, 400, { error: 'No active OTP. Request a new code.' })
      const data = snap.data()
      const expiry = data.expiresAt?.toMillis?.() || new Date(data.expiresAt).getTime()
      if (!expiry || Date.now() > expiry) {
        await ref.delete()
        return reply(res, 400, { error: 'OTP expired. Request a new code.' })
      }
      const attempts = Number(data.attempts || 0)
      if (attempts >= MAX_ATTEMPTS) {
        await ref.delete()
        return reply(res, 429, { error: 'Too many incorrect codes. Request a new OTP.' })
      }
      const expected = Buffer.from(String(data.codeHash || ''), 'hex')
      const actual = Buffer.from(digest(identity.uid, code, hmacKey), 'hex')
      if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
        await ref.update({ attempts: attempts + 1 })
        return reply(res, 400, { error: 'Incorrect OTP. Check the code and try again.' })
      }
      const record = await auth.getUser(identity.uid)
      await auth.setCustomUserClaims(identity.uid, { ...(record.customClaims || {}), admin: true, adminAuthExpiresAt: Date.now() + 10 * 60 * 1000 })
      await ref.delete()
      return reply(res, 200, { ok: true })
    }
    return reply(res, 400, { error: 'Unknown action.' })
  } catch (error) {
    console.error('Admin OTP API error:', error)
    return reply(res, 500, { error: 'Admin OTP service is temporarily unavailable.' })
  }
}
