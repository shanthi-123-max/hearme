/* ═══════════════════════════════════════════════
   HearMe – Firebase Configuration
   Graceful fallback when Firebase is unavailable
   ═══════════════════════════════════════════════ */

const firebaseConfig = {
  apiKey:            "AIzaSyCB_PrFEMYkGHt3RilTyY8n7LolD8djW9M",
  authDomain:        "hearme-509df.firebaseapp.com",
  projectId:         "hearme-509df",
  storageBucket:     "hearme-509df.firebasestorage.app",
  messagingSenderId: "865296933817",
  appId:             "1:865296933817:web:957c04cdd258ef44048c68",
  measurementId:     "G-956TD5HQHQ"
};

// Detect if we're on file:// — Firebase Auth doesn't work there
window.IS_LOCAL_FILE = window.location.protocol === 'file:';

try {
  firebase.initializeApp(firebaseConfig);
  window.fbAuth         = firebase.auth();
  window.fbDB           = firebase.firestore();
  window.googleProvider = new firebase.auth.GoogleAuthProvider();
  googleProvider.addScope('email');
  googleProvider.addScope('profile');

  // Enable offline persistence for Firestore
  window.fbDB.enablePersistence({ synchronizeTabs: true }).catch(() => {});

  window.FIREBASE_OK = true;
  console.log('✅ Firebase initialized');
} catch (e) {
  window.FIREBASE_OK   = false;
  window.fbAuth        = null;
  window.fbDB          = null;
  window.googleProvider = null;
  console.warn('⚠️ Firebase init failed — running in local mode:', e.message);
}
