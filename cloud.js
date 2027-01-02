/* Anmeldung und Abgleich über Firebase. Wird erst geladen, wenn man sich anmeldet.
   Je Konto: users/<uid>/data/<core | live | m-JJJJ-MM>, Inhalt als JSON-Text. */
const Cloud = (() => {
  const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/', FLAG = 'workout.auth';
  let mods = null, auth, db, user = null, state = 'out', listener = () => {};
  const available = () => !!FIREBASE && !window.claude?.use;
  const remembered = () => { try { return localStorage.getItem(FLAG) === '1'; } catch { return false; } };
  const remember = v => { try { v ? localStorage.setItem(FLAG, '1') : localStorage.removeItem(FLAG); } catch {} };
  const set = s => { state = s; listener(); };

  const load = () => mods ||= Promise.all(['app', 'auth', 'firestore-lite'].map(m => import(SDK + `firebase-${m}.js`))).then(([a, u, f]) => {
    const app = a.initializeApp(FIREBASE); auth = u.getAuth(app); auth.languageCode = 'de'; db = f.getFirestore(app);
    u.onAuthStateChanged(auth, x => { user = x; if (x) { remember(true); sync(f); } else if (state !== 'out') set('out'); });
    return { u, f };
  }).catch(e => { mods = null; throw e; });

  async function sync(f) {
    const uid = user.uid, dir = () => f.collection(db, 'users', uid, 'data');
    set('sync');
    await Store.attach({
      get: async () => ({ docs: (await f.getDocs(dir())).docs.map(d => ({ id: d.id, data: () => JSON.parse(d.data().json) })) }),
      doc: k => { const ref = f.doc(db, 'users', uid, 'data', k); return { get: async () => { const d = await f.getDoc(ref); return d.exists() ? JSON.parse(d.data().json) : null; }, set: v => f.setDoc(ref, { u: v.u, json: JSON.stringify(v) }) }; }
    }, uid, what => listener(what !== 'status'));
    set('in');
  }
  const TXT = {
    'invalid-credential': tr('E-Mail oder Passwort stimmt nicht.'), 'wrong-password': tr('E-Mail oder Passwort stimmt nicht.'), 'user-not-found': tr('E-Mail oder Passwort stimmt nicht.'),
    'invalid-email': tr('Diese E-Mail-Adresse ist ungültig.'), 'email-already-in-use': tr('Für diese E-Mail gibt es schon ein Konto. Melde dich an oder setze das Passwort zurück.'),
    'weak-password': tr('Das Passwort braucht mindestens 6 Zeichen.'), 'password-does-not-meet-requirements': tr('Das Passwort erfüllt die Vorgaben nicht. Nimm ein längeres mit Buchstaben und Zahlen.'),
    'too-many-requests': tr('Zu viele Versuche. Warte ein paar Minuten.'), 'network-request-failed': tr('Keine Verbindung. Prüfe dein Internet.'),
    'popup-blocked': tr('Dein Browser hat das Google-Fenster blockiert. Erlaube Pop-ups oder nutze E-Mail und Passwort.'), 'operation-not-supported-in-this-environment': tr('Google geht hier nicht. Nutze E-Mail und Passwort.'),
    'popup-closed-by-user': '', 'cancelled-popup-request': '', 'unauthorized-domain': tr('Diese Adresse ist in Firebase noch nicht freigegeben (Authentication, Settings, Authorized domains).'),
    'operation-not-allowed': tr('Dieser Anmeldeweg ist in Firebase noch nicht eingeschaltet.'), 'requires-recent-login': tr('Melde dich zur Sicherheit einmal ab und neu an, dann klappt das Löschen.')
  };
  const message = e => { const c = String(e?.code || '').replace('auth/', ''); return c in TXT ? TXT[c] : navigator.onLine === false ? TXT['network-request-failed'] : `${tr('Das hat nicht geklappt')}${c ? ` (${c})` : ''}.`; };

  return {
    available, load, message, state: () => state, user: () => user, pending: () => available() && remembered() && !user,
    onChange(f) { listener = f; },
    start() { if (available() && remembered()) { const go = () => load().catch(() => set('offline')); go(); window.addEventListener('online', () => { if (!user) go(); }); } },
    google: async () => { const { u } = await load(); return u.signInWithPopup(auth, new u.GoogleAuthProvider()); },
    signIn: async (m, p) => { const { u } = await load(); return u.signInWithEmailAndPassword(auth, m, p); },
    signUp: async (m, p) => { const { u } = await load(); return u.createUserWithEmailAndPassword(auth, m, p); },
    reset: async m => { const { u } = await load(); return u.sendPasswordResetEmail(auth, m); },
    // Abmelden entfernt die Daten von diesem Gerät, aber erst, wenn alles hochgeladen ist
    async signOut(force) { const { u } = await load(); if (!await Store.flush() && !force) return false; remember(false); Store.detach(); await u.signOut(auth); user = null; set('out'); return true; },
    async remove() {
      const { u, f } = await load(), uid = user.uid, all = await f.getDocs(f.collection(db, 'users', uid, 'data')), keep = all.docs.map(d => [d.ref, d.data()]);
      await Store.flush(); const resume = Store.pause();
      for (const [ref] of keep) await f.deleteDoc(ref);
      try { await u.deleteUser(user); } catch (e) { for (const [ref, v] of keep) await f.setDoc(ref, v); resume(); throw e; }
      remember(false); Store.unlink(); user = null; set('out');
    }
  };
})();
