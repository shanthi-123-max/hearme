/* ═══════════════════════════════════════════════
   HearMe – Website JavaScript (Firebase Edition)
   ═══════════════════════════════════════════════ */
'use strict';

const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ══════════════════════════════════════
   FIREBASE AUTH FLOW
   ══════════════════════════════════════ */
let signedInUser = null;  // { name, email, uid }

// ── Shared: called after any successful sign-in ──────────────────
async function completeSignIn(user) {
  signedInUser = {
    name:  user.displayName || user.email.split('@')[0].replace(/[._\-]/g,' ').replace(/\b\w/g, c => c.toUpperCase()),
    email: user.email,
    uid:   user.uid
  };

  $('google-popup').classList.add('hidden');
  $('email-popup').classList.add('hidden');

  // Show loading spinner
  const loader = document.createElement('div');
  loader.className = 'signing-in-overlay';
  loader.id = 'signing-in-loader';
  loader.innerHTML = `<div class="signing-spinner"></div><span>Welcome, ${signedInUser.name}…</span>`;
  document.body.appendChild(loader);
  await sleep(1500);

  $('login-screen').classList.add('fade-out');
  loader.classList.add('fade-out');
  await sleep(700);
  $('login-screen').style.display = 'none';
  loader.remove();

  // Reveal website
  $('website').classList.remove('hidden');
  $('user-name-display').textContent = signedInUser.name.split(' ')[0];
  $('user-avatar').textContent       = signedInUser.name.charAt(0).toUpperCase();

  // Load previous chat from Firestore, then init
  await loadChatHistory(signedInUser.uid);
  initWebsite();

  // Track page view
  if (window.fbAnalytics) firebase.analytics().logEvent('login', { method: user.providerData[0]?.providerId || 'email' });
}

// ── Show auth error below the button ────────────────────────────
function showAuthError(containerId, msg) {
  let err = document.getElementById(containerId + '-err');
  if (!err) {
    err = document.createElement('p');
    err.id = containerId + '-err';
    err.style.cssText = 'color:#FF6B8A;font-size:12px;margin-top:8px;text-align:center;';
    $(containerId).after ? $(containerId).parentNode.appendChild(err) : document.body.appendChild(err);
  }
  err.textContent = msg;
  setTimeout(() => err && err.remove(), 5000);
}

// ── GOOGLE SIGN-IN (real Firebase popup) ────────────────────────
$('google-signin-btn').addEventListener('click', async () => {
  const btn = $('google-signin-btn');
  const originalHTML = btn.innerHTML;
  btn.innerHTML = `<div class="signing-spinner" style="width:18px;height:18px;border-width:2px;margin:0 auto"></div>`;
  btn.disabled = true;
  try {
    const result = await fbAuth.signInWithPopup(googleProvider);
    await completeSignIn(result.user);
  } catch (err) {
    btn.disabled = false;
    btn.innerHTML = originalHTML;
    if (err.code === 'auth/popup-closed-by-user' || err.code === 'auth/cancelled-popup-request') return;
    const msgs = {
      'auth/operation-not-allowed':  '⚠️ Google sign-in is not enabled.\n\nFix: Firebase Console → Authentication → Sign-in method → Google → Enable',
      'auth/unauthorized-domain':    '⚠️ This domain is not authorized.\n\nFix: Firebase Console → Authentication → Authorized domains → Add: ' + window.location.hostname,
      'auth/popup-blocked':          '⚠️ Popup was blocked by your browser.\n\nFix: Allow popups for this site in your browser settings.',
      'auth/network-request-failed': '⚠️ Network error. Check your internet connection.',
      'auth/internal-error':         '⚠️ Firebase internal error.\n\nFix: Enable Google sign-in in Firebase Console → Authentication.',
    };
    console.error('Google Auth error:', err.code, err.message);
    _showSignInErrorModal(msgs[err.code] || `⚠️ Error (${err.code}): ${err.message}`);
  }
});

/** Friendly error modal with fix steps + Test Mode bypass */
function _showSignInErrorModal(msg) {
  let modal = document.getElementById('auth-error-modal');
  if (!modal) { modal = document.createElement('div'); modal.id = 'auth-error-modal'; document.body.appendChild(modal); }
  modal.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(58,47,94,0.55);backdrop-filter:blur(10px);display:flex;align-items:center;justify-content:center;padding:20px;';
  modal.innerHTML = `
    <div style="background:white;border-radius:20px;padding:28px;max-width:420px;width:100%;box-shadow:0 24px 80px rgba(58,47,94,0.25);font-family:'Outfit',sans-serif;">
      <div style="font-size:36px;margin-bottom:10px;">⚠️</div>
      <h3 style="font-size:17px;color:#3A2F5E;margin-bottom:12px;">Sign-in Failed</h3>
      <p style="font-size:13px;color:#6B5B95;line-height:1.7;margin-bottom:18px;white-space:pre-line;">${msg}</p>
      <details style="margin-bottom:18px;">
        <summary style="font-size:12px;color:#9B8EC4;cursor:pointer;font-weight:600;">📋 Step-by-step fix →</summary>
        <div style="font-size:12px;color:#6B5B95;line-height:1.8;margin-top:10px;padding:12px;background:#F8F5FF;border-radius:10px;">
          1. Open <a href="https://console.firebase.google.com" target="_blank" style="color:#FF6B8A;font-weight:600;">console.firebase.google.com</a><br>
          2. Select project <b>hearme-509df</b><br>
          3. Click <b>Authentication → Sign-in method</b><br>
          4. Enable <b>Google</b> and <b>Email/Password</b><br>
          5. Click <b>Authorized domains → Add domain</b><br>
          6. Add: <b>localhost</b> and <b>${window.location.hostname}</b>
        </div>
      </details>
      <div style="display:flex;gap:10px;">
        <button onclick="document.getElementById('auth-error-modal').remove()" style="flex:1;background:#F0EDF9;color:#6B5B95;border:none;border-radius:12px;padding:12px;font-size:13px;font-weight:600;cursor:pointer;">Close</button>
        <button onclick="_testModeLogin()" style="flex:1;background:linear-gradient(135deg,#FF6B8A,#9B8EC4);color:white;border:none;border-radius:12px;padding:12px;font-size:13px;font-weight:600;cursor:pointer;">🚀 Test Mode</button>
      </div>
      <p style="font-size:11px;color:#A09BC0;text-align:center;margin-top:10px;">Test Mode lets you preview without real sign-in</p>
    </div>`;
}

/** Skip Firebase Auth for local testing */
window._testModeLogin = async function() {
  const m = document.getElementById('auth-error-modal'); if (m) m.remove();
  await completeSignIn({ displayName:'Test User', email:'test@hearme.app', uid:'test-' + Date.now(), providerData:[{providerId:'test'}] });
};



// Account picker — triggers real Google popup
$('popup-close').addEventListener('click', () => $('google-popup').classList.add('hidden'));
$('google-popup').addEventListener('click', function(e) { if (e.target === this) this.classList.add('hidden'); });
document.querySelectorAll('.google-account-item:not(#use-another-account)').forEach(btn => {
  btn.addEventListener('click', () => {
    $('google-popup').classList.add('hidden');
    fbAuth.signInWithPopup(googleProvider)
      .then(r => completeSignIn(r.user))
      .catch(err => {
        if (err.code !== 'auth/popup-closed-by-user' && err.code !== 'auth/cancelled-popup-request') {
          _showSignInErrorModal(`Google sign-in failed.\nError: ${err.code}`, err.code);
        }
      });
  });
});
$('use-another-account').addEventListener('click', () => {
  $('google-popup').classList.add('hidden');
  $('email-popup').classList.remove('hidden');
  setTimeout(() => { const ei = $('email-input'); if (ei) ei.focus(); }, 300);
});

// ── EMAIL / PASSWORD SIGN-IN OR CREATE ACCOUNT ──────────────────
$('email-signin-btn').addEventListener('click', () => {
  $('email-popup').classList.remove('hidden');
  setTimeout(() => { const ei = $('email-input'); if (ei) ei.focus(); }, 300);
});
$('email-popup-close').addEventListener('click', () => $('email-popup').classList.add('hidden'));
$('email-popup').addEventListener('click', function(e) { if (e.target === this) this.classList.add('hidden'); });

$('email-submit').addEventListener('click', async () => {
  const emailVal = ($('email-input').value || '').trim();
  const passVal  = ($('password-input').value || '').trim();
  if (!emailVal) { $('email-input').focus(); $('email-input').style.borderColor = '#FF6B8A'; return; }
  if (passVal.length < 6) { $('password-input').focus(); $('password-input').style.borderColor = '#FF6B8A'; showAuthError('email-submit','Password must be at least 6 characters.'); return; }

  const btn = $('email-submit');
  btn.textContent = 'Signing in…'; btn.disabled = true;

  // ── If Firebase is not available, use local login ──
  if (!window.FIREBASE_OK || window.IS_LOCAL_FILE) {
    const name = emailVal.split('@')[0].replace(/[._\-]/g,' ').replace(/\b\w/g, c => c.toUpperCase());
    await completeSignIn({ displayName: name, email: emailVal, uid: 'local-' + Date.now(), providerData:[{providerId:'password'}] });
    return;
  }

  try {
    let userCredential;
    try {
      userCredential = await fbAuth.signInWithEmailAndPassword(emailVal, passVal);
    } catch (signInErr) {
      if (signInErr.code === 'auth/user-not-found' || signInErr.code === 'auth/invalid-credential') {
        userCredential = await fbAuth.createUserWithEmailAndPassword(emailVal, passVal);
      } else throw signInErr;
    }
    await completeSignIn(userCredential.user);
  } catch (err) {
    btn.textContent = 'Sign In to HearMe'; btn.disabled = false;
    const msgs = {
      'auth/wrong-password':        '🔴 Incorrect password. Please try again.',
      'auth/invalid-email':         '🔴 Invalid email address.',
      'auth/too-many-requests':     '🔴 Too many attempts. Please wait a moment.',
      'auth/email-already-in-use':  '🔴 Email already registered. Try signing in.',
    };
    showAuthError('email-submit', msgs[err.code] || '🔴 Sign-in failed: ' + err.message);
    console.error('Email Auth error:', err.code, err.message);
  }
});
['email-input','password-input'].forEach(id => {
  const el = $(id); if (!el) return;
  el.addEventListener('input', () => { el.style.borderColor = ''; });
});
$('email-input').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('password-input').focus(); } });
$('password-input').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('email-submit').click(); } });

// ── Resume session on page reload (only when Firebase is available) ───────
if (window.FIREBASE_OK && !window.IS_LOCAL_FILE && window.fbAuth) {
  fbAuth.onAuthStateChanged(async (user) => {
    if (user && !signedInUser) {
      completeSignIn(user);
    }
  });
}


/* ══════════════════════════════════════
   WEBSITE INIT
   ══════════════════════════════════════ */
function initWebsite() {
  initNavbar();
  startAffirmationRotation();
  loadHealingContent();
  initChatInput();
}

/* ══════════════════════════════════════
   NAVBAR – scroll-based active + sticky shadow
   ══════════════════════════════════════ */
function initNavbar() {
  const navbar = $('navbar');
  const sections = ['home','chat','healing','founder'];
  const navLinks = document.querySelectorAll('.nav-link');

  window.addEventListener('scroll', () => {
    // Shadow on scroll
    navbar.classList.toggle('scrolled', window.scrollY > 20);

    // Active link based on scroll position
    let current = 'home';
    sections.forEach(id => {
      const el = document.getElementById(id);
      if (el && window.scrollY >= el.offsetTop - 100) current = id;
    });
    navLinks.forEach(link => {
      link.classList.toggle('active', link.getAttribute('href') === `#${current}`);
    });
  });
}

/* ══════════════════════════════════════
   AFFIRMATION ROTATION
   ══════════════════════════════════════ */
const affirmations = [
  '"Your feelings matter, always."',
  '"You are stronger than you know."',
  '"It\'s okay to not be okay."',
  '"Healing is not linear — be patient with yourself."',
  '"Every storm runs out of rain."',
  '"You deserve love, especially from yourself."',
  '"This pain is temporary. Your strength is permanent."',
  '"You are enough, exactly as you are."',
  '"Breathe. You have survived everything so far."',
  '"Being vulnerable is an act of courage."'
];

let affirmationIndex = 0;
function startAffirmationRotation() {
  const el = $('affirmation-text');
  if (!el) return;
  setInterval(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    el.style.transition = 'opacity 0.5s, transform 0.5s';
    setTimeout(() => {
      affirmationIndex = (affirmationIndex + 1) % affirmations.length;
      el.textContent = affirmations[affirmationIndex];
      el.style.opacity = '1';
      el.style.transform = 'translateY(0)';
    }, 520);
  }, 5000);
}

/* ══════════════════════════════════════
   MOOD DETECTION
   ══════════════════════════════════════ */
const moodMessages = {
  heartbroken: { label: '💔 I feel your heartbreak — I\'m here for you', message: 'I can sense you\'re holding a heavy heart right now. Will you tell me what happened?' },
  sad:         { label: '😢 Holding space for your sadness', message: 'It\'s okay to feel sad. You don\'t have to be strong right now. What\'s been weighing on you?' },
  lonely:      { label: '🌙 You are not alone — I\'m right here', message: 'Loneliness can feel so isolating. But I want you to know — I\'m here. What\'s making you feel this way?' },
  anxious:     { label: '💜 Breathing with you through this', message: 'I sense you\'re feeling anxious. Let\'s slow down together. What\'s worrying you most right now?' },
  angry:       { label: '🌬️ Let\'s breathe through this together', message: 'It\'s completely valid to feel angry. Your feelings matter. What happened that made you feel this way?' },
  confused:    { label: '🌸 Let\'s think through this together', message: 'Confusion can feel overwhelming. Let\'s untangle things together. What situation is confusing you?' },
  numb:        { label: '🫧 I\'m here, even in the quiet', message: 'Feeling numb is sometimes how our hearts protect us. Whenever you\'re ready to talk, I\'m listening.' },
  hopeful:     { label: '🌱 Nurturing that hope with you', message: 'There\'s something beautiful about choosing hope. What positive things have been on your mind?' }
};

document.querySelectorAll('.mood-btn').forEach(btn => {
  btn.addEventListener('click', function() {
    if (!signedInUser) return; // not logged in yet
    document.querySelectorAll('.mood-btn').forEach(b => b.classList.remove('active'));
    this.classList.add('active');
    const mood = this.dataset.mood;
    const info = moodMessages[mood];
    if (info) {
      const el = $('emotion-label');
      if (el) el.textContent = info.label;
      // Scroll to chat and send a message
      document.getElementById('chat').scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => addAIMessage(info.message), 700);
    }
  });
});

/* ══════════════════════════════════════
   AI CHATBOT ENGINE
   ══════════════════════════════════════ */
const aiResponses = {
  heartbreak: [{
    trigger: ['heartbreak','broke up','breakup','break up','ex ','she left','he left','they left','dumped','ended','split up'],
    responses: [
      `I can feel the weight of what you're carrying right now. 💔\n\nHeartbreak is one of the most painful human experiences — and that pain is completely real and valid. You're not being "too sensitive." You loved someone deeply, and that love doesn't just dissolve overnight.\n\nHere's what I want you to know: what you're feeling is grief. Real grief. And grief takes time.\n\nCan I ask — how long were you two together? And how are you taking care of yourself right now?`,
      `Oh, heartbreak… there's truly nothing that quite aches the same way. 💜\n\nWhat you're going through isn't just an emotion — it's a kind of loss. The loss of a person, of shared dreams, of a future you had imagined together.\n\nAnd you know what? It's okay to mourn that.\n\nYou don't have to "get over it" quickly. You don't have to pretend to be fine. Right now, the most courageous thing you can do is feel it — and let me walk through it with you.\n\nWhat's hurting the most right now?`
    ]
  }],
  loneliness: [{
    trigger: ['lonely','alone','no one','no friends','isolated','nobody cares'],
    responses: [
      `You reached out — and that took courage. 🌙\n\nLoneliness is painful in a way that's hard to put into words. It's not just about being physically alone — it's that feeling of not being truly seen or understood by anyone around you.\n\nBut here's something important: you matter.\n\nI want you to know that this space is yours. I'm not going anywhere. What does your loneliness feel like right now?`,
      `I hear you. And I want you to feel something right now: you are not alone in this moment. 🌸\n\nLoneliness has a way of lying to us — making us feel like we're invisible, like no one would notice or care. But that's not the truth about you.\n\nYou have a depth of feeling that deserves to be witnessed. And I'm here to witness it.\n\nTell me more — when did this feeling start getting heavy?`
    ]
  }],
  sadness: [{
    trigger: ['sad','crying','cry','depressed','down','miserable','hopeless','terrible','awful'],
    responses: [
      `I'm glad you're here. 💙\n\nSadness sometimes feels like carrying something heavy that no one else can see. And the world keeps moving around you, like everything is normal, while you're quietly holding all this pain.\n\nYou don't have to explain or justify why you're sad. Some feelings just *are* — and they deserve to be felt.\n\nWant to tell me what's been happening?`,
      `Sometimes the most honest thing we can say is "I'm sad" — and that's exactly where you are right now. 💜\n\nThat said, I know that sadness rarely comes from nowhere. There's usually something beneath it — a disappointment, a wound, an unmet need, a loss.\n\nI'm here. What's on your heart right now?`
    ]
  }],
  anxiety: [{
    trigger: ['anxious','anxiety','worried','worry','panic','scared','overwhelmed','nervous','stress','stressed'],
    responses: [
      `Breathe with me for a moment. 🍃\n\nIn… and out.\n\nAnxiety is your mind's way of trying to protect you — but sometimes it overcorrects, and suddenly you're drowning in "what ifs" that feel impossibly real.\n\nYou're safe right now. In this exact moment, you're okay.\n\nWhat's the biggest thing your mind is spinning around right now? When we name it, it loses some of its power.`,
      `I can sense the pressure you're carrying. 💙\n\nAnxiety is exhausting because your nervous system is working overtime — constantly alert, constantly bracing for something.\n\nHere's what I want you to know: your feelings are valid, your fears have reasons, and you are NOT weak for feeling this way.\n\nLet's unpack it gently. What's been triggering you most lately?`
    ]
  }],
  anger: [{
    trigger: ['angry','anger','mad','furious','rage','frustrated','irritated','hate ','resentment'],
    responses: [
      `Your anger makes sense. 🌬️\n\nAnger is never just anger — it's almost always protecting something underneath. Often it's hurt, betrayal, or feeling like your needs weren't respected.\n\nYou're allowed to be angry. That feeling is real, and it's valid.\n\nNow, let's get beneath it. What happened? What's the wound underneath?`,
      `Anger is a signal. 🔥\n\nAnd I want to help you decode what it's telling you.\n\nSometimes we get angry because we've been hurt and don't have the words. Sometimes because someone crossed a line. Sometimes because we've been patient for too long.\n\nAll of that is valid. You can be angry here.\n\nWhat's going on?`
    ]
  }],
  confused: [{
    trigger: ['confused','don\'t understand','lost','no idea','what should i do','not sure'],
    responses: [
      `Confusion is actually a sign of something important: you care. 🌸\n\nIf you didn't care, nothing would feel confusing — you'd just walk away. The fact that you're stuck in this uncertainty means this situation matters to you deeply.\n\nLet's slow it down and think through it together.\n\nTell me what's confusing you — the situation, the relationship, the decision — all of it. I'll help you see it more clearly.`,
      `Sometimes the mind gets so tangled in all the "maybes" that it's hard to find a single clear thread. 💜\n\nThat's what confusion feels like — like you're holding a hundred different truths at once and none of them connect.\n\nLet me be your thinking partner. Walk me through the situation, even if it's messy. I'm good at finding threads.`
    ]
  }],
  generic: [
    `I'm listening, and I want to understand what you're going through. 💜\n\nSometimes the hardest part isn't the emotion itself — it's finding the words to describe it. You don't have to have it all figured out. Just share as much as feels comfortable, and I'll meet you there.\n\nWhat's been happening in your world lately?`,
    `Thank you for trusting HearMe with this. 🌸\n\nWhatever you're feeling right now — whether it's a storm or a quiet ache — it deserves attention and care.\n\nI'm here to really listen. Not to judge, not to rush you, but to genuinely understand your experience.\n\nCan you tell me more about what's going on?`,
    `You matter. Your feelings matter. And whatever you're going through right now matters. 💙\n\nI want to understand your specific situation, because you deserve more than a generic response.\n\nWhat's weighing on you?`,
    `That feeling you're describing? It's real. It's valid. And it makes sense. 💜\n\nEmotions don't always follow logic — but they always carry meaning. And today, your meaning deserves a compassionate witness.\n\nCan you tell me more about how this has been affecting your daily life?`
  ],
  greetings: {
    trigger: ['hello','hi','hey','hii','good morning','good evening','good night'],
    response: `Hello there, beautiful soul. 🌸\n\nI'm so glad you're here. HearMe is your safe space — a place where there's no judgment, no timeline, and no expectation to feel anything other than what you feel.\n\nHow are you doing today, really? Not the "fine" you might say to others — but how are you *truly* feeling?`
  },
  thanks: {
    trigger: ['thank','thanks','thank you','helpful','you helped'],
    response: `It means so much to hear that. 💜\n\nBut truly — the courage it takes to open up, to sit with your feelings and explore them honestly — that comes from you.\n\nI'm just here to hold the space. Is there anything else on your heart you'd like to talk through?`
  },
  relationship: {
    trigger: ['relationship','boyfriend','girlfriend','partner','husband','wife','talking stage','situationship'],
    response: `Relationships are beautiful and complex — sometimes both at the same time. 💑\n\nThey can be a source of deep joy and deep pain, often simultaneously. And navigating them requires both the heart and the mind.\n\nI'd love to understand what you're navigating. Tell me about your situation — what's happening, and what you're most confused or hurt about.\n\nI'll help you think through it with care and honesty.`
  }
};

function detectEmotion(text) {
  const lower = text.toLowerCase();
  const map = {
    heartbreak: ['heartbreak','broke up','breakup','break up','ex ','she left','he left','they left','dumped','ended the','split up'],
    loneliness: ['lonely','alone','no one','no friends','isolated','nobody cares'],
    sadness: ['sad','crying','cry','depressed','depression','down','miserable','hopeless','terrible','awful'],
    anxiety: ['anxious','anxiety','worried','worry','panic','scared','overwhelmed','nervous','stress'],
    anger: ['angry','anger','mad','furious','rage','frustrated','irritated','hate ','resentment'],
    confused: ['confused','don\'t understand','lost','no idea','what should i do','not sure']
  };
  for (const [emotion, keywords] of Object.entries(map)) {
    if (keywords.some(k => lower.includes(k))) return emotion;
  }
  return null;
}

function updateEmotionIndicator(text) {
  const emotion = detectEmotion(text);
  const labels = {
    heartbreak: '💔 I sense heartbreak — I\'m here with you',
    loneliness: '🌙 I feel the loneliness you\'re describing',
    sadness: '💙 Holding space for your sadness',
    anxiety: '🍃 Breathing with you through the anxiety',
    anger: '🌬️ I hear the anger in your words',
    confused: '🌸 Let\'s think through this together'
  };
  const el = $('emotion-label');
  if (emotion && labels[emotion] && el) el.textContent = labels[emotion];
}

function getAIResponse(userMessage) {
  const lower = userMessage.toLowerCase();
  if (aiResponses.greetings.trigger.some(t => lower.includes(t)) && userMessage.length < 30) return aiResponses.greetings.response;
  if (aiResponses.thanks.trigger.some(t => lower.includes(t))) return aiResponses.thanks.response;
  if (aiResponses.relationship.trigger.some(t => lower.includes(t))) return aiResponses.relationship.response;
  for (const data of Object.values(aiResponses)) {
    if (Array.isArray(data)) {
      for (const group of data) {
        if (group.trigger && group.trigger.some(t => lower.includes(t))) {
          return group.responses[Math.floor(Math.random() * group.responses.length)];
        }
      }
    }
  }
  const g = aiResponses.generic;
  return g[Math.floor(Math.random() * g.length)];
}

/* ── Chat DOM helpers ── */
function formatTime() {
  return new Date().toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit', hour12:true });
}
function addUserMessage(text) {
  const c = $('chat-messages');
  const d = document.createElement('div');
  d.className = 'message user-message';
  d.innerHTML = `<div class="user-bubble"><p>${escapeHtml(text)}</p></div><span class="msg-time">${formatTime()}</span>`;
  c.appendChild(d);
  c.scrollTop = c.scrollHeight;
}
function addAIMessage(text) {
  const c = $('chat-messages');
  const d = document.createElement('div');
  d.className = 'message ai-message';
  const ps = text.split('\n\n').map(p => `<p>${p.replace(/\n/g,'<br>')}</p>`).join('');
  d.innerHTML = `<div class="ai-bubble">${ps}</div><span class="msg-time">${formatTime()}</span>`;
  c.appendChild(d);
  c.scrollTop = c.scrollHeight;
}
function showTypingIndicator() {
  const c = $('chat-messages');
  const d = document.createElement('div');
  d.className = 'message ai-message'; d.id = 'typing-indicator';
  d.innerHTML = `<div class="typing-bubble"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div>`;
  c.appendChild(d); c.scrollTop = c.scrollHeight;
}
function removeTypingIndicator() { const t = $('typing-indicator'); if (t) t.remove(); }
function escapeHtml(t) { return t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

/* ══════════════════════════════════════
   FIRESTORE – CHAT PERSISTENCE
   ══════════════════════════════════════ */

/** Save a message to Firestore under chats/{uid}/messages */
async function saveChatMessage(uid, role, text) {
  if (!uid || !fbDB) return;
  try {
    await fbDB
      .collection('chats')
      .doc(uid)
      .collection('messages')
      .add({
        role,          // 'user' | 'ai'
        text,
        timestamp: firebase.firestore.FieldValue.serverTimestamp()
      });
  } catch (err) {
    console.warn('Firestore save error:', err);
  }
}

/** Load last 30 messages from Firestore and render them */
async function loadChatHistory(uid) {
  if (!uid || !fbDB) return;
  try {
    const snapshot = await fbDB
      .collection('chats')
      .doc(uid)
      .collection('messages')
      .orderBy('timestamp', 'asc')
      .limitToLast(30)
      .get();

    if (snapshot.empty) return; // first session — no history yet

    // Clear initial greeting messages
    const container = $('chat-messages');
    container.innerHTML = '<div class="chat-date-divider"><span>Previous conversation</span></div>';

    snapshot.forEach(doc => {
      const { role, text } = doc.data();
      if (role === 'user') _renderUserBubble(text);
      else                 _renderAIBubble(text);
    });

    // Add a "new session" divider
    const divider = document.createElement('div');
    divider.className = 'chat-date-divider';
    divider.innerHTML = '<span>Today</span>';
    container.appendChild(divider);
    container.scrollTop = container.scrollHeight;

    console.log(`✅ Loaded ${snapshot.size} messages from Firestore`);
  } catch (err) {
    console.warn('Firestore load error:', err);
  }
}

/** Internal renderers used by loadChatHistory (no DB save) */
function _renderUserBubble(text) {
  const c = $('chat-messages');
  const d = document.createElement('div');
  d.className = 'message user-message';
  d.innerHTML = `<div class="user-bubble"><p>${escapeHtml(text)}</p></div><span class="msg-time">${formatTime()}</span>`;
  c.appendChild(d);
}
function _renderAIBubble(text) {
  const c = $('chat-messages');
  const d = document.createElement('div');
  d.className = 'message ai-message';
  const ps = text.split('\n\n').map(p => `<p>${p.replace(/\n/g,'<br>')}</p>`).join('');
  d.innerHTML = `<div class="ai-bubble">${ps}</div><span class="msg-time">${formatTime()}</span>`;
  c.appendChild(d);
}

/* ── Send Message ── */
let isTyping = false;
function initChatInput() {
  const sendBtn = $('send-btn');
  const inputEl = $('chat-input');
  if (sendBtn) sendBtn.addEventListener('click', sendMessage);
  if (inputEl) {
    inputEl.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } });
    inputEl.addEventListener('input', function() { this.style.height = 'auto'; this.style.height = Math.min(this.scrollHeight, 120) + 'px'; });
  }
  const attachBtn = $('attach-file-btn');
  const fileInput = $('file-input');
  const uploadBtn = $('upload-screenshot-btn');
  if (attachBtn && fileInput) attachBtn.addEventListener('click', () => fileInput.click());
  if (uploadBtn) uploadBtn.addEventListener('click', () => openAnalysisModal());
  if (fileInput) fileInput.addEventListener('change', handleFileUpload);
}

async function sendMessage() {
  if (isTyping) return;
  const input = $('chat-input');
  const text = input.value.trim();
  if (!text) return;
  input.value = '';
  input.style.height = 'auto';
  const chips = document.querySelector('.suggestion-chips-container');
  if (chips) chips.remove();

  addUserMessage(text);
  updateEmotionIndicator(text);

  // 🔥 Save user message to Firestore
  if (signedInUser) saveChatMessage(signedInUser.uid, 'user', text);

  isTyping = true;
  showTypingIndicator();
  await sleep(1200 + Math.random() * 1500);
  removeTypingIndicator();
  isTyping = false;

  const aiText = getAIResponse(text);
  addAIMessage(aiText);

  // 🔥 Save AI reply to Firestore
  if (signedInUser) saveChatMessage(signedInUser.uid, 'ai', aiText);
}

window.sendSuggestion = function(text) {
  const input = $('chat-input');
  if (input) input.value = text;
  sendMessage();
};

/* ── File upload in chat ── */
async function handleFileUpload() {
  const file = this.files[0];
  if (!file) return;
  this.value = '';
  const reader = new FileReader();
  reader.onload = async (e) => {
    const c = $('chat-messages');
    const d = document.createElement('div');
    d.className = 'message user-message';
    d.innerHTML = `<div class="user-bubble" style="padding:8px;"><img src="${e.target.result}" alt="Screenshot" style="max-width:260px;border-radius:12px;display:block;"/><p style="margin-top:8px;color:white;">I've uploaded a screenshot for analysis.</p></div><span class="msg-time">${formatTime()}</span>`;
    c.appendChild(d); c.scrollTop = c.scrollHeight;
    isTyping = true;
    showTypingIndicator();
    await sleep(2800);
    removeTypingIndicator();
    isTyping = false;
    addAIMessage(getScreenshotAnalysis());
  };
  reader.readAsDataURL(file);
}

function getScreenshotAnalysis() {
  const analyses = [
    `I've looked at this conversation carefully. 🔍\n\n**Emotional Tone**: There's a noticeable tension here. One person seems to be seeking reassurance and emotional connection, while the other may be emotionally guarded or overwhelmed.\n\n**What the Other Person Might Be Feeling**: They may be scared of vulnerability, feeling pressure, or going through something in their own life that's making them pull back. This isn't necessarily about you.\n\n**Potential Misunderstanding**: It looks like both people want connection but are expressing it in different ways — one through words, one through space. This is a very common conflict between different emotional communication styles.\n\n**What I'd Suggest**: Instead of focusing on what they said, try expressing how *you* feel using "I" statements. Example: "I feel disconnected from you lately, and I miss how we used to talk. What's going on with you?\"\n\nHow does this feel to you? Would you like to talk through it more?`,
    `Thank you for sharing this with me. 💙\n\nAfter analyzing this conversation:\n\n**The emotional undercurrent**: There's a mix of love and frustration here. Someone is trying to be heard, but it doesn't feel like they're landing.\n\n**Hidden feelings**: The shorter responses you're seeing may be a sign of emotional withdrawal — not necessarily rejection of you, but avoidance of a difficult conversation they don't know how to have.\n\n**A gentle suggestion**: Sometimes what we need to say is 5 words: "Can we talk about us?" — simple, direct, and non-threatening.\n\nWhat part of this conversation is hurting you the most?`,
    `I can see why this conversation is weighing on you. 💜\n\n**Emotional Analysis**:\n- There's warmth here, mixed with some distance\n- Someone appears to be overthinking or second-guessing themselves\n- There may be an unresolved interaction that hasn't been directly addressed\n\n**The healthy path forward**: Don't try to interpret too much from a text conversation. Tone is easily lost in messaging. If this relationship matters to you, consider shifting to a voice or in-person conversation where emotions translate more clearly.\n\nWhat would you like help saying to them?`
  ];
  return analyses[Math.floor(Math.random() * analyses.length)];
}

/* ══════════════════════════════════════
   ANALYSIS MODAL
   ══════════════════════════════════════ */
function openAnalysisModal() {
  $('analysis-modal').classList.remove('hidden');
  $('analysis-state-upload').classList.remove('hidden');
  $('analysis-state-result').classList.add('hidden');
}
$('analysis-modal-close').addEventListener('click', () => $('analysis-modal').classList.add('hidden'));
$('analysis-modal').addEventListener('click', function(e) { if (e.target === this) this.classList.add('hidden'); });

const analysisFileInput = $('analysis-file-input');
$('upload-zone').addEventListener('click', () => analysisFileInput.click());
analysisFileInput.addEventListener('change', async function() {
  const file = this.files[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = async (e) => {
    $('analysis-preview').src = e.target.result;
    $('analysis-state-upload').classList.add('hidden');
    $('analysis-result').innerHTML = `<div style="text-align:center;padding:24px;"><div style="display:flex;gap:6px;justify-content:center;margin-bottom:12px;"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div><p style="font-size:13px;color:var(--text-soft);">Analyzing emotional tone…</p></div>`;
    $('analysis-state-result').classList.remove('hidden');
    await sleep(2600);
    const analysis = getScreenshotAnalysis();
    $('analysis-result').innerHTML = analysis.split('\n\n').map(p => `<p style="margin-bottom:10px;font-size:13px;color:#6B5B95;line-height:1.65;">${p.replace(/\n/g,'<br>').replace(/\*\*(.*?)\*\*/g,'<strong style="color:#3A2F5E">$1</strong>')}</p>`).join('');
  };
  reader.readAsDataURL(file); this.value = '';
});
$('analysis-retry-btn').addEventListener('click', () => {
  $('analysis-state-upload').classList.remove('hidden');
  $('analysis-state-result').classList.add('hidden');
  $('analysis-preview').src = '';
  analysisFileInput.value = '';
});

/* ══════════════════════════════════════
   HEALING CONTENT
   ══════════════════════════════════════ */
const dailyMessages = [
  { icon:'✨', text:'Healing doesn\'t mean you forget what happened. It means you\'ve grown strong enough that it no longer defines you. You are becoming someone new — and that person is extraordinary.' },
  { icon:'🌸', text:'You are allowed to grieve what you lost. The relationship, the future you imagined, the version of yourself you were in that love. Grief is love with nowhere to go — let it flow.' },
  { icon:'💜', text:'The most important relationship you will ever have is the one you have with yourself. Treat yourself today with the same gentleness you would give to someone you deeply love.' },
  { icon:'🍃', text:'Some days, healing looks like getting out of bed. Some days it looks like dancing in your room. Both count. Both are progress. Be patient with your process.' },
  { icon:'🌱', text:'You are not starting over — you are starting again, with experience, with depth, with wisdom you didn\'t have before. That is not a setback. That is an upgrade.' },
  { icon:'💙', text:'Your sensitivity is not a flaw. The fact that you love deeply, feel intensely, and care completely — these are rare and beautiful qualities. The right people will treasure them.' },
  { icon:'🌙', text:'On nights when the loneliness is loudest, remember: you are not alone in feeling alone. Thousands of people right now feel exactly what you feel — and each one of them, like you, will find their way through.' },
  { icon:'⚡', text:'You survived things that were supposed to break you. That says something profound about who you are. Don\'t dim that light. The world needs your particular kind of resilience.' }
];

const affirmationTexts = [
  '"I am worthy of love that asks me to dim nothing of myself."',
  '"I release what no longer serves my peace."',
  '"My pain is real, and so is my capacity to heal."',
  '"I am allowed to take up space. My feelings deserve to be heard."'
];

const healingTopics = {
  heartbreak: { icon:'💔', title:'After Heartbreak', content:`<p>Heartbreak is one of the most profound human experiences. It's not a sign of weakness — it's the price of having loved fully.</p><p><strong>What's happening in your body:</strong> Heartbreak activates the same brain regions as physical pain. The ache you feel is real and biological.</p><p><strong>What you need right now:</strong></p><p>• <strong>Permission to grieve</strong> — Don't rush the healing. Grief is love with nowhere to go.<br>• <strong>Self-compassion</strong> — Talk to yourself like you would to a best friend.<br>• <strong>Forward movement</strong> — Small steps. One day, one hour at a time.<br>• <strong>New identity</strong> — This is your chance to rediscover who YOU are, outside of that relationship.</p><p><strong>A reminder:</strong> Every person who has ever healed from heartbreak once stood exactly where you are — certain they wouldn't survive it. And they did. And so will you.</p>` },
  'self-love': { icon:'🌸', title:'Self-Love', content:`<p>Self-love isn't bubble baths and positive quotes. It's the radical, daily decision to choose yourself, even when it's hard.</p><p><strong>What self-love actually looks like:</strong></p><p>• Setting boundaries without over-explaining yourself<br>• Saying no without guilt<br>• Resting without calling it laziness<br>• Asking for what you need<br>• Leaving situations that consistently make you feel small</p><p><strong>Start here today:</strong> Write down three things you genuinely appreciate about yourself. Not what you do — who you are.</p><p>You deserve the same love and patience you offer others. Actually believe that.</p>` },
  anxiety: { icon:'🍃', title:'Calming Anxiety', content:`<p>Anxiety is your nervous system doing its job — just a little too enthusiastically.</p><p><strong>The 5-4-3-2-1 Grounding Technique:</strong><br>When you feel overwhelmed, name:<br>• 5 things you can see<br>• 4 things you can touch<br>• 3 things you can hear<br>• 2 things you can smell<br>• 1 thing you can taste</p><p><strong>Box Breathing:</strong> Inhale for 4 seconds, hold for 4, exhale for 4, hold for 4. Repeat 4 times.</p><p><strong>Remember:</strong> Anxiety tells you everything is urgent. But most things in your life are not on fire. Take one breath. Then another. You've made it through every anxious moment so far — and you will make it through this one too.</p>` },
  growth: { icon:'🌱', title:'Personal Growth', content:`<p>Growth is rarely comfortable. It usually happens in the painful gaps between who you were and who you're becoming.</p><p><strong>What genuine growth looks like:</strong></p><p>• Recognizing your patterns instead of repeating them unconsciously<br>• Having the hard conversation instead of avoiding it<br>• Choosing the right thing over the easy thing<br>• Being the person you needed, for yourself</p><p><strong>Your growth questions for today:</strong><br>1. What belief about yourself is no longer serving you?<br>2. What behavior pattern would your future self thank you for changing?<br>3. What would you do differently if you fully believed you deserved good things?</p>` },
  loneliness: { icon:'🌙', title:'Overcoming Loneliness', content:`<p>Loneliness is telling you something important — that you are wired for connection. That's not a flaw. That's humanity.</p><p><strong>The truth about loneliness:</strong> You can be surrounded by people and feel deeply lonely. And you can be physically alone and feel completely connected. Loneliness is about the quality of connection, not the quantity.</p><p><strong>Ways to build real connection:</strong></p><p>• Start with yourself — the relationship you have with yourself is the foundation of all others<br>• Show up consistently in small ways — connection is built in ordinary moments<br>• Be the first to be vulnerable — depth attracts depth<br>• Look for people who are looking for people like you</p>` },
  motivation: { icon:'⚡', title:'Motivation After Pain', content:`<p>You don't need to feel motivated to take action. You need to take action to feel motivated.</p><p><strong>What happens after heartbreak and pain:</strong> When we're in emotional pain, our brain's reward system becomes less active. Things that used to excite us feel flat. This is temporary — not permanent.</p><p><strong>Starting again, small:</strong></p><p>• One small win per day — make your bed, drink water, go outside<br>• Don't rebuild everything at once — just the next step<br>• Remind yourself what you survived before — and thrived after<br>• Let your future self be your inspiration</p><p><strong>Most importantly:</strong> Every version of you that has shown up through hard times deserves to be recognized. You are not behind. You are exactly where your story needs you to be right now.</p>` }
};

function loadHealingContent() {
  const msg = dailyMessages[new Date().getDay() % dailyMessages.length];
  const iconEl = $('daily-card-icon'); const textEl = $('daily-text');
  if (iconEl) iconEl.textContent = msg.icon;
  if (textEl) textEl.textContent = msg.text;
  const cards = $('affirmation-cards');
  if (cards) cards.innerHTML = affirmationTexts.map(a => `<div class="affirmation-card">${a}</div>`).join('');
}

let dailyMsgIndex = new Date().getDay() % dailyMessages.length;
const refreshBtn = $('refresh-daily');
if (refreshBtn) refreshBtn.addEventListener('click', () => {
  dailyMsgIndex = (dailyMsgIndex + 1) % dailyMessages.length;
  const msg = dailyMessages[dailyMsgIndex];
  const textEl = $('daily-text');
  if (!textEl) return;
  textEl.style.opacity = '0';
  setTimeout(() => {
    $('daily-card-icon').textContent = msg.icon;
    textEl.textContent = msg.text;
    textEl.style.opacity = '1';
    textEl.style.transition = 'opacity 0.4s';
  }, 400);
});

window.showHealingTopic = function(topic) {
  const data = healingTopics[topic]; if (!data) return;
  $('modal-icon').textContent = data.icon;
  $('modal-title').textContent = data.title;
  $('modal-body').innerHTML = data.content;
  $('healing-modal').classList.remove('hidden');
};
$('modal-close').addEventListener('click', () => $('healing-modal').classList.add('hidden'));
$('healing-modal').addEventListener('click', function(e) { if (e.target === this) this.classList.add('hidden'); });
$('modal-chat-btn').addEventListener('click', () => {
  $('healing-modal').classList.add('hidden');
  document.getElementById('chat').scrollIntoView({ behavior:'smooth' });
});

/* ══════════════════════════════════════
   BREATHING EXERCISE
   ══════════════════════════════════════ */
let breathInterval = null;
let breathPhase = 'idle';
const breathBtn = $('breath-btn');
const breathCircle = $('breath-circle');
if (breathBtn) breathBtn.addEventListener('click', toggleBreathing);
if (breathCircle) breathCircle.addEventListener('click', toggleBreathing);

function toggleBreathing() {
  if (breathPhase !== 'idle') {
    clearTimeout(breathInterval); breathPhase = 'idle';
    const c = $('breath-circle'); if (c) c.className = 'breath-circle';
    if ($('breath-text')) $('breath-text').textContent = 'Inhale';
    if ($('breath-guide')) $('breath-guide').textContent = 'Click the circle to begin a calming breathing exercise';
    if ($('breath-btn')) $('breath-btn').textContent = 'Start Breathing';
    return;
  }
  if ($('breath-btn')) $('breath-btn').textContent = 'Stop Breathing';
  const steps = [
    { phase:'inhale', text:'Inhale…',  guide:'Breathe in slowly and deeply…', duration:4000 },
    { phase:'hold',   text:'Hold…',    guide:'Hold your breath gently…',       duration:4000 },
    { phase:'exhale', text:'Exhale…',  guide:'Release slowly, completely…',    duration:4000 },
    { phase:'hold',   text:'Rest…',    guide:'Rest before the next breath…',   duration:2000 }
  ];
  let idx = 0;
  const runStep = () => {
    const step = steps[idx % steps.length];
    breathPhase = step.phase;
    const c = $('breath-circle'); if (c) c.className = `breath-circle ${step.phase}`;
    if ($('breath-text')) $('breath-text').textContent = step.text;
    if ($('breath-guide')) $('breath-guide').textContent = step.guide;
    idx++;
    breathInterval = setTimeout(runStep, step.duration);
  };
  runStep();
}
