// firebase-config.js dosyasının tam içeriği
const firebaseConfig = {
    apiKey: "AIzaSyBCc-q7R0EKKgOn7Ok8cHdaI5L4FB_Tq2w",
    authDomain: "proje-tabanli-ders-isleme.firebaseapp.com",
    databaseURL: "https://proje-tabanli-ders-isleme-default-rtdb.firebaseio.com",
    projectId: "proje-tabanli-ders-isleme",
    storageBucket: "proje-tabanli-ders-isleme.appspot.com",
    messagingSenderId: "999626004209",
    appId: "1:999626004209:web:02f6b026e5f0dc907dbb50",
    measurementId: "G-G1R6X5DTNN"
};

// Firebase'i Başlat (Daha önce başlatılmadıysa başlatır, hata vermesini önler)
try {
    if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
    }
    if (typeof firebase.analytics === 'function') {
        try {
            window.analytics = firebase.analytics();
        } catch (analyticsErr) {
            window.analytics = null;
        }
    } else {
        window.analytics = null;
    }
    window.db = typeof firebase.database === 'function' ? firebase.database() : null;

    // Canlı Bağlantı Durumu Takibi (.info/connected) - Fail-Fast Desteği
    // null: İlk bağlantı bekleniyor, true: Bağlı, false: Bağlantı koptu
    window.isFirebaseConnected = null;
    if (window.db) {
        window.db.ref(".info/connected").on("value", snap => {
            const connected = snap.val() === true;
            window.isFirebaseConnected = connected;
            if (typeof window.onFirebaseConnectionChange === 'function') {
                window.onFirebaseConnectionChange(connected);
            }
        });
    }
} catch (e) {
    console.error("Firebase başlatma hatası (Çevrimdışı veya bağlantı sorunu):", e);
    window.db = null; // db objesinin null olması, çökmesini engelleyecek
    window.isFirebaseConnected = false;
}