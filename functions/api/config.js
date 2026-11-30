import { json } from '../../lib/core.js';

// Public Firebase web settings used by the password-reset page. These are not secrets.
export const onRequestGet = ({ env }) => {
  if (!env.FIREBASE_API_KEY || !env.FIREBASE_PROJECT_ID) return json({ firebase: null });
  return json({
    firebase: {
      apiKey: env.FIREBASE_API_KEY,
      authDomain: env.FIREBASE_AUTH_DOMAIN || `${env.FIREBASE_PROJECT_ID}.firebaseapp.com`,
      projectId: env.FIREBASE_PROJECT_ID,
    },
  });
};
