import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

function getAdminApp() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT is not configured');
  const serviceAccount = JSON.parse(raw);
  if (!getApps().length) {
    initializeApp({ credential: cert(serviceAccount) });
  }
  return getApps()[0];
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const setupSecret = process.env.ADMIN_SETUP_SECRET;
  const allowedEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (!setupSecret || !allowedEmail) {
    return res.status(503).json({ error: 'Admin setup environment is incomplete' });
  }

  const suppliedSecret = req.headers['x-admin-setup-secret'];
  if (typeof suppliedSecret !== 'string' || suppliedSecret.length !== setupSecret.length) {
    return res.status(403).json({ error: 'Not authorised' });
  }

  // Constant-time comparison avoids leaking the setup secret through timing.
  let mismatch = 0;
  for (let i = 0; i < setupSecret.length; i++) {
    mismatch |= setupSecret.charCodeAt(i) ^ suppliedSecret.charCodeAt(i);
  }
  if (mismatch !== 0) return res.status(403).json({ error: 'Not authorised' });

  try {
    const auth = getAuth(getAdminApp());
    const user = await auth.getUserByEmail(allowedEmail);
    await auth.setCustomUserClaims(user.uid, { ...(user.customClaims || {}), admin: true });
    return res.status(200).json({ success: true, message: 'Admin claim assigned. Sign out and sign in again.' });
  } catch (error) {
    console.error('Admin claim setup failed:', error.message);
    return res.status(500).json({ error: 'Could not assign admin claim. Check the service account and ADMIN_EMAIL.' });
  }
}