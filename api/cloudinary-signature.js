import { createHash, randomUUID } from 'node:crypto'
import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'

function getAdminApp() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT
  if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT is not configured')
  const serviceAccount = JSON.parse(raw)
  if (!getApps().length) initializeApp({ credential: cert(serviceAccount) })
  return getApps()[0]
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const authorization = req.headers.authorization || ''
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : ''
    if (!token) return res.status(401).json({ error: 'Sign in required' })
    const decoded = await getAuth(getAdminApp()).verifyIdToken(token)
    if (decoded.admin !== true) return res.status(403).json({ error: 'Admin access required' })

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME
    const apiKey = process.env.CLOUDINARY_API_KEY
    const apiSecret = process.env.CLOUDINARY_API_SECRET
    if (!cloudName || !apiKey || !apiSecret) {
      return res.status(503).json({ error: 'Cloudinary environment variables are incomplete' })
    }

    const folder = req.body?.folder
    if (!['guild-images', 'payment-qrs'].includes(folder)) {
      return res.status(400).json({ error: 'Invalid upload folder' })
    }

    const timestamp = Math.floor(Date.now() / 1000)
    const publicId = `guildshop-${randomUUID()}`
    const params = { folder, public_id: publicId, timestamp }
    const toSign = Object.keys(params).sort().map(key => `${key}=${params[key]}`).join('&')
    const signature = createHash('sha1').update(toSign + apiSecret).digest('hex')

    return res.status(200).json({ cloudName, apiKey, folder, publicId, timestamp, signature })
  } catch (error) {
    console.error('Cloudinary signing failed:', error.message)
    return res.status(401).json({ error: 'Could not authorise secure upload. Sign in again and check admin access.' })
  }
}
