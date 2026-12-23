// ============================================================
// app-config.js
// Global değişkenler, tema yönetimi ve init
// ============================================================

// GLOBAL VERİ YAPILARI
let studentData = [];
let groupData = "";
let scheduleData = [];
let trackingData = [];
let checklistData = [];
let examData = [];
let koclukData = [];
let yksKoclukData = [];
let projeGruplariData = [];
let advancedGroupData = [];

// window referans senkronizasyonu
window.studentData = studentData;
window.groupData = groupData;
window.scheduleData = scheduleData;
window.trackingData = trackingData;
window.checklistData = checklistData;
window.projeGruplariData = projeGruplariData;
window.advancedGroupData = advancedGroupData;

// examData referansını window nesnesi ile iki yönlü tam senkronize et (hafıza ayrışmasını engeller)
try {
    Object.defineProperty(window, 'examData', {
        get: function () {
            return examData;
        },
        set: function (val) {
            examData = Array.isArray(val) ? val : (val || []);
        },
        configurable: true,
        enumerable: true
    });
} catch (e) {
    window.examData = examData;
}


// koclukData referansını window nesnesi ile iki yönlü tam senkronize et (hafıza ayrışmasını engeller)
try {
    Object.defineProperty(window, 'koclukData', {
        get: function () {
            return koclukData;
        },
        set: function (val) {
            koclukData = Array.isArray(val) ? val : (val || []);
        },
        configurable: true,
        enumerable: true
    });
} catch (e) {
    window.koclukData = koclukData;
}

// yksKoclukData referansını window nesnesi ile iki yönlü tam senkronize et (12. Sınıf YKS)
try {
    Object.defineProperty(window, 'yksKoclukData', {
        get: function () {
            return yksKoclukData;
        },
        set: function (val) {
            yksKoclukData = Array.isArray(val) ? val : (val || []);
        },
        configurable: true,
        enumerable: true
    });
} catch (e) {
    window.yksKoclukData = yksKoclukData;
}

// projeGruplariData referansını window nesnesi ile iki yönlü tam senkronize et
try {
    Object.defineProperty(window, 'projeGruplariData', {
        get: function () {
            return projeGruplariData;
        },
        set: function (val) {
            projeGruplariData = Array.isArray(val) ? val : (val || []);
        },
        configurable: true,
        enumerable: true
    });
} catch (e) {
    window.projeGruplariData = projeGruplariData;
}

// advancedGroupData referansını window nesnesi ile iki yönlü tam senkronize et
try {
    Object.defineProperty(window, 'advancedGroupData', {
        get: function () {
            return advancedGroupData;
        },
        set: function (val) {
            advancedGroupData = Array.isArray(val) ? val : (val || []);
        },
        configurable: true,
        enumerable: true
    });
} catch (e) {
    window.advancedGroupData = advancedGroupData;
}

let myChart = null;
let currentSort = { column: null, asc: true };
let activeExamId = null;
let activeTrackingId = null;
let activeChartStudentName = "";
let tempExcelRows = [];
let tempExcelHeaders = [];
const STORAGE_KEY = 'proje_tabanli_ders_data';

// Sınıf adı standardizasyonu (7/A, 7-A, 7 A -> 7A)
window.normSinif = function(s) {
    return String(s || '').replace(/[\/_\-\s]/g, '').trim().toUpperCase();
};

// TEMA YÖNETİMİ
let currentTheme = localStorage.getItem('theme') || 'auto';
function setTheme(theme) { currentTheme = theme; localStorage.setItem('theme', theme); applyTheme(); }
function applyTheme() {
    let themeToApply = currentTheme;
    if (currentTheme === 'auto') {
        themeToApply = (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
    }
    document.documentElement.setAttribute('data-theme', themeToApply);
    document.querySelectorAll('.theme-btn').forEach(btn => {
        btn.classList.remove('active');
        const onclk = btn.getAttribute('onclick') || '';
        if (onclk.includes(currentTheme)) btn.classList.add('active');
    });
}
if (window.matchMedia) {
    try {
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (currentTheme === 'auto') applyTheme(); });
    } catch (e) {}
}

function updateDbStatusIcon() {
    const icon = document.getElementById('db-status');
    if (!icon) return;
    if (navigator.onLine) {
        icon.style.color = 'var(--accent)';
        icon.title = 'Firestore Veritabanı Aktif (Çevrimiçi)';
    } else {
        icon.style.color = 'var(--red)';
        icon.title = 'Firestore Bağlantısı Yok (Çevrimdışı / Yerel Depolama Devrede)';
    }
}

// SAYFA YÜKLENDİĞİNDE ÇALIŞACAK MANTIK
document.addEventListener('DOMContentLoaded', async () => {
    applyTheme();
    updateDbStatusIcon();

    // Gemini API anahtarını yükle (Eğer tarayıcı otomatik doldurmasıyla yanlışlıkla kullanıcı giriş şifresi kaydedildiyse temizle)
    const savedGeminiKey = localStorage.getItem('GEMINI_API_KEY');
    if (savedGeminiKey && !savedGeminiKey.startsWith('AIzaSy')) {
        localStorage.removeItem('GEMINI_API_KEY');
        localStorage.removeItem('gemini_api_key');
    } else if (savedGeminiKey && document.getElementById('gemini-api-key')) {
        document.getElementById('gemini-api-key').value = savedGeminiKey;
    }

    // Çevrimdışı/Çevrimiçi durum takibi
    window.addEventListener('online', () => {
        updateDbStatusIcon();
        saveData(); // İnternet geldiğinde yerelde biriken verileri senkronize et
    });
    window.addEventListener('offline', updateDbStatusIcon);
});

// KULLANICI ÇIKIŞ FONKSİYONU
function logoutUser() {
    if (confirm('Hesabınızdan çıkış yapmak istediğinize emin misiniz?')) {
        try {
            if (typeof STORAGE_KEY !== 'undefined') {
                localStorage.removeItem(STORAGE_KEY);
            }
        } catch (e) {}
        firebase.auth().signOut().then(() => {
            window.location.href = 'login.html';
        }).catch(error => {
            console.error("Çıkış yapılırken hata oluştu:", error);
            alert("Çıkış yapılırken bir hata oluştu.");
        });
    }
}

// ============================================================
// BİP & SOSYAL PAYLAŞIM FONKSİYONLARI
// ============================================================
window.copyTextToClipboard = function(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(err => console.warn("Clipboard API hatası:", err));
    }
    // Senkron execCommand yedeği
    try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.left = "-9999px";
        ta.style.top = "-9999px";
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
    } catch (e) {}
};

// ══════════════════════════════════════════════════════════════════
// BİP ENTEGRASYONU: EMOJİ SADELEŞTİRME & ETKİLEŞİMLİ ÖNİZLEME MODALI
// ══════════════════════════════════════════════════════════════════

/**
 * WhatsApp kaynaklı karmaşık, çok baytlı veya nadir Unicode emojileri
 * BiP'in sorunsuz işleyebileceği evrensel standart emojilere sadeleştirir.
 */
window.sanitizeTextForBip = function(text) {
    if (!text) return '';
    let s = String(text);

    // 0. URL'leri koruma altına al (alt çizgi / yıldız / emoji filtreleri bağlantıları asla bozmasın)
    const preservedUrls = [];
    s = s.replace(/https?:\/\/[^\s<>"]+/gi, (url) => {
        const idx = preservedUrls.push(url) - 1;
        return `\uE000BIPURL${idx}\uE001`;
    });

    // 1. Bayraklar (2 bölgesel gösterge sembolü) -> 🔹
    s = s.replace(/[\u{1F1E6}-\u{1F1FF}]{2}/gu, '🔹');

    // 2. Karmaşık / çok katmanlı / BiP uyumsuz emojileri temel BiP emojilerine dönüştür
    s = s.replace(/[\u{1F3C5}\u{1F3C6}\u{1F947}\u{1F948}\u{1F949}\u{1F396}\u{1F38F}\u2B50\u{1F31F}\u2728]/gu, '⭐');
    s = s.replace(/[\u{1F550}-\u{1F567}\u23F0\u23F1\u23F2\u23F3\u{1F4C5}\u{1F4C6}\u{1F5D3}]/gu, '🗓️');
    s = s.replace(/[\u{1F4E3}\u{1F514}\u{1F4EF}\u{1F4E2}]/gu, '📢');
    s = s.replace(/[\u{1F3AF}\u{1F4CD}\u{1F5FA}\u{1F6A9}]/gu, '📍');
    s = s.replace(/[\u{1F4DA}\u{1F4D6}\u{1F3EB}\u{1F393}\u270F\u{1F4DD}\u2712\u{1F58A}\u{1F4CB}\u{1F4C4}\u{1F4D1}\u{1F4CC}]/gu, '📌');
    s = s.replace(/[\u{1F6A8}\u26D4\u{1F6D1}\u2757\u2755\u{1F534}\u{1F7E5}\u274C\u2716\u{1F494}\u26A0]/gu, '⚠️');
    s = s.replace(/[\u2714\u2611\u{1F7E2}\u{1F7E9}\u{1F44D}\u{1F44F}\u{1F389}\u{1F388}\u2705]/gu, '✅');
    s = s.replace(/[\u{1F4A1}\u{1F50D}\u{1F50E}\u{1F9D0}\u2139]/gu, 'ℹ️');
    s = s.replace(/[\u{1F464}\u{1F465}\u{1F468}\u{1F469}\u{1F9EE}\u{1F52C}\u{1F9EA}\u{1F52D}\u{1F30D}\u{1F30E}\u{1F30F}\u262A\u{1F54C}\u{1F4CA}\u{1F4C8}\u{1F4C9}\u{1F4DC}\u{1F333}\u{1F319}\u{1F985}\u{1F48E}\u{1F525}\u{1F4AA}\u{1F64C}\u{1F539}\u{1F538}\u{1F537}\u{1F536}]/gu, '🔹');

    // 3. Sıfır genişlikli bağlayıcıları (ZWJ), varyasyon seçicileri ve cilt tonlarını temizle
    s = s.replace(/[\u200D\uFE0E\uFE0F]/gu, '');
    s = s.replace(/[\u{1F3FB}-\u{1F3FF}]/gu, '');

    // 4. İzin verilen temel BiP emojileri (varyasyon seçicisiz eşleşme için)
    const safeEmojis = ['📌', '📢', '🗓', '✅', '⚠️', 'ℹ', '🔹', '📍', '⭐', '💬', '📎', '✉'];

    // Kalan diğer resimsel Unicode emojilerini güvenli mermi imine (🔹) dönüştür
    s = s.replace(/\p{Extended_Pictographic}/gu, (m) => {
        return safeEmojis.includes(m) ? m : '🔹';
    });

    // Art arda gelen mükerrer 🔹 işaretlerini tekleştir
    s = s.replace(/🔹\s*🔹+/g, '🔹');

    // 5. BiP Web: BiP mesajlarında '*' ile kalın yazma özelliği bulunmadığı için '*' karakterlerini tamamen kaldır
    // ve '[KVKK Uyumlu]:' ifadesini temizle:
    // a. Maskeli isimlerdeki '***' işaretlerini güvenli '•••' noktalarına dönüştür
    s = s.replace(/([A-ZÇĞİÖŞÜa-zçğıöşü0-9])\*{2,}/gu, '$1•••');
    s = s.replace(/\*{2,}/gu, '•••');
    // b. '[KVKK Uyumlu]:' veya '[KVKK Uyumlu]' ibarelerini temizle
    s = s.replace(/\s*\[KVKK\s*Uyumlu\]:?/gi, '');
    // c. Kalın metin biçimlendirmelerini yıldızlardan arındır (Örn: *Konu:* -> Konu:)
    s = s.replace(/\*([^*\n\r]+)\*/gu, '$1');
    // d. İtalik metin biçimlendirmelerini alt çizgilerden arındır (Örn: _Metin_ -> Metin)
    s = s.replace(/_([^_\n\r]+)_/gu, '$1');
    // e. Kalan tüm '*' yıldız karakterlerini kesin olarak temizle
    s = s.replace(/\*/g, '');

    // 6. Korunan URL'leri eksiksiz ve bozulmamış hâliyle geri yükle
    if (preservedUrls.length > 0) {
        s = s.replace(/\uE000BIPURL(\d+)\uE001/g, (_, i) => preservedUrls[Number(i)] || '');
    }

    return s;
};

/**
 * BiP mesaj düzenleme ve önizleme modalını açar.
 */
window.openBipShareModal = function(rawText, title, recipientPhone) {
    window._bipOriginalText = rawText || '';
    const cleanText = window.sanitizeTextForBip(rawText);

    let modal = document.getElementById('bip-share-modal');
    if (!modal) {
        if (typeof window.createBipShareModalDom === 'function') {
            window.createBipShareModalDom();
            modal = document.getElementById('bip-share-modal');
        }
    }

    if (modal && modal.parentElement !== document.body) {
        document.body.appendChild(modal);
    }

    const titleEl = document.getElementById('bip-modal-title');
    if (titleEl && title) {
        titleEl.textContent = title;
    } else if (titleEl) {
        titleEl.textContent = 'BiP Mesajı Paylaşım Paneli';
    }

    const textarea = document.getElementById('bip-modal-textarea');
    if (textarea) {
        textarea.value = cleanText;
    }

    window.updateBipStats();

    if (modal) {
        modal.style.display = 'flex';
        setTimeout(() => {
            if (textarea) {
                textarea.focus();
                textarea.setSelectionRange(0, 0);
            }
        }, 50);
    }
};

/**
 * BiP modalını kapatır.
 */
window.closeBipShareModal = function() {
    const modal = document.getElementById('bip-share-modal');
    if (modal) {
        modal.style.display = 'none';
    }
};

/**
 * Textarea altındaki karakter, kelime ve satır sayaçlarını canlı günceller.
 */
window.updateBipStats = function() {
    const textarea = document.getElementById('bip-modal-textarea');
    if (!textarea) return;
    const val = textarea.value || '';

    const charCount = val.length;
    const lineCount = val.length === 0 ? 0 : val.split('\n').length;
    const wordCount = val.trim().length === 0 ? 0 : val.trim().split(/\s+/).length;

    const charEl = document.getElementById('bip-char-count');
    const lineEl = document.getElementById('bip-line-count');
    const wordEl = document.getElementById('bip-word-count');

    if (charEl) charEl.textContent = charCount;
    if (lineEl) lineEl.textContent = lineCount;
    if (wordEl) wordEl.textContent = wordCount;
};

/**
 * Düzenlenen metni panoya kopyalar ve kullanıcıya buton/toast bildirimi verir.
 */
window.copyBipModalText = function() {
    const textarea = document.getElementById('bip-modal-textarea');
    if (!textarea) return;
    const textToCopy = textarea.value;

    window.copyTextToClipboard(textToCopy);

    const btn = document.getElementById('btn-bip-copy');
    if (btn) {
        const oldHtml = btn.innerHTML;
        const oldBg = btn.style.background;
        btn.innerHTML = '<i class="fas fa-check me-1"></i> Kopyalandı! ✔️';
        btn.style.background = 'linear-gradient(135deg, #10b981, #059669)';
        btn.style.color = '#ffffff';

        setTimeout(() => {
            btn.innerHTML = oldHtml;
            btn.style.background = oldBg;
            btn.style.color = '';
        }, 2200);
    }

    if (typeof window.showGlobalToast === 'function') {
        window.showGlobalToast('✅ BiP mesajı başarıyla panoya kopyalandı!', 'success');
    }
};

/**
 * BiP Web uygulamasını yeni sekmede açar ve mesajı panoya kopyalar.
 */
window.openBipWebDirectly = function() {
    const textarea = document.getElementById('bip-modal-textarea');
    const textToCopy = textarea ? textarea.value : '';
    if (textToCopy) {
        window.copyTextToClipboard(textToCopy);
    }

    const btn = document.getElementById('btn-bip-open-web');
    if (btn) {
        const oldHtml = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-check me-1"></i> Kopyalandı! BiP Açılıyor...';
        setTimeout(() => {
            btn.innerHTML = oldHtml;
        }, 2200);
    }

    window.open('https://web.bip.com/', '_blank');

    if (typeof window.showGlobalToast === 'function') {
        window.showGlobalToast('📋 Mesaj panoya kopyalandı ve BiP Web açılıyor! Sohbete Ctrl + V ile yapıştırabilirsiniz.', 'success');
    }
};

/**
 * İmlecin bulunduğu konuma hızlı BiP emojisi ekler.
 */
window.insertEmojiAtBipCursor = function(emoji) {
    const textarea = document.getElementById('bip-modal-textarea');
    if (!textarea) return;
    const start = textarea.selectionStart || 0;
    const end = textarea.selectionEnd || 0;
    const text = textarea.value;
    textarea.value = text.substring(0, start) + emoji + text.substring(end);
    textarea.selectionStart = textarea.selectionEnd = start + emoji.length;
    textarea.focus();
    window.updateBipStats();
};

/**
 * Textarea içindeki metni tekrar BiP emojilerine göre süzer.
 */
window.reSanitizeBipTextarea = function() {
    const textarea = document.getElementById('bip-modal-textarea');
    if (!textarea) return;
    textarea.value = window.sanitizeTextForBip(textarea.value);
    window.updateBipStats();
    if (typeof window.showGlobalToast === 'function') {
        window.showGlobalToast('🧹 Emojiler BiP formatına göre sadeleştirildi.', 'info');
    }
};

/**
 * Textarea içeriğini ilk gelen orijinal metne sıfırlar.
 */
window.resetBipTextareaToOriginal = function() {
    const textarea = document.getElementById('bip-modal-textarea');
    if (!textarea) return;
    if (window._bipOriginalText !== undefined) {
        textarea.value = window._bipOriginalText;
        window.updateBipStats();
        if (typeof window.showGlobalToast === 'function') {
            window.showGlobalToast('🔄 Orijinal ham metne geri dönüldü.', 'info');
        }
    }
};

/**
 * Modal DOM'u dinamik olarak oluşturma (güvenlik fallback).
 */
window.createBipShareModalDom = function() {
    if (document.getElementById('bip-share-modal')) return;
    const m = document.createElement('div');
    m.id = 'bip-share-modal';
    m.onclick = function(e) { if (e.target === m) window.closeBipShareModal(); };
    m.style.cssText = 'display:none; position:fixed; inset:0; width:100%; height:100%; background:rgba(15, 23, 42, 0.82); z-index:100000; backdrop-filter:blur(6px); align-items:center; justify-content:center; padding:16px; box-sizing:border-box; overflow-y:auto;';
    m.innerHTML = `
        <div style="background:var(--card-bg, #ffffff); border-radius:14px; border:1px solid rgba(0, 178, 255, 0.35); max-width:680px; width:100%; box-shadow:0 25px 50px -12px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(0, 178, 255, 0.25); display:flex; flex-direction:column; overflow:hidden; position:relative;">
            
            <!-- Modal Başlık Çubuğu -->
            <div style="display:flex; justify-content:space-between; align-items:center; padding:16px 20px; border-bottom:1px solid var(--border, #e2e8f0); background:linear-gradient(to right, rgba(0, 178, 255, 0.08), transparent);">
                <div style="display:flex; align-items:center; gap:12px;">
                    <div style="background:linear-gradient(135deg, #00B2FF, #0077B6); color:white; width:42px; height:42px; border-radius:10px; display:flex; align-items:center; justify-content:center; font-size:20px; box-shadow:0 4px 12px rgba(0, 178, 255, 0.35); flex-shrink:0;">
                        <i class="fas fa-comment-dots"></i>
                    </div>
                    <div>
                        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                            <h3 id="bip-modal-title" style="margin:0; font-size:15.5px; font-weight:800; color:var(--text-main);">
                                BiP Mesajı Paylaşım Paneli
                            </h3>
                            <span id="bip-api-status-badge" style="background:rgba(0,178,255,0.12); color:#0284c7; font-size:10.5px; font-weight:700; padding:2px 8px; border-radius:10px; border:1px solid rgba(0,178,255,0.3);">
                                <i class="fas fa-check-circle me-1" style="color:#10b981;"></i> BiP Web Uyumlu (Sade Metin)
                            </span>
                        </div>
                        <p style="margin:2px 0 0 0; font-size:11.5px; color:var(--text-muted);">
                            Mesajı düzenleyip panoya kopyalayabilir, BiP Web üzerinden veli veya öğrencinize kolayca iletebilirsiniz.
                        </p>
                    </div>
                </div>
                <div style="display:flex; align-items:center; gap:8px;">
                    <button type="button" onclick="closeBipShareModal()" title="Kapat (ESC)"
                        style="background:none; border:none; color:var(--text-muted); cursor:pointer; font-size:24px; line-height:1; padding:0 6px; border-radius:6px;">
                        &times;
                    </button>
                </div>
            </div>

            <!-- Modal Gövdesi -->
            <div style="padding:16px 20px;">
                
                <!-- Hızlı Emoji ve Filtre Araç Çubuğu -->
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                    <div style="display:flex; align-items:center; gap:4px; flex-wrap:wrap;">
                        <span style="font-size:11px; font-weight:700; color:var(--text-muted); margin-right:4px;">
                            Hızlı Emojiler:
                        </span>
                        <button type="button" onclick="insertEmojiAtBipCursor('📌')" style="border:1px solid var(--border); background:var(--input-bg); border-radius:6px; padding:3px 7px; font-size:13px; cursor:pointer;" title="Raptiye">📌</button>
                        <button type="button" onclick="insertEmojiAtBipCursor('📢')" style="border:1px solid var(--border); background:var(--input-bg); border-radius:6px; padding:3px 7px; font-size:13px; cursor:pointer;" title="Duyuru">📢</button>
                        <button type="button" onclick="insertEmojiAtBipCursor('🗓️')" style="border:1px solid var(--border); background:var(--input-bg); border-radius:6px; padding:3px 7px; font-size:13px; cursor:pointer;" title="Takvim/Tarih">🗓️</button>
                        <button type="button" onclick="insertEmojiAtBipCursor('✅')" style="border:1px solid var(--border); background:var(--input-bg); border-radius:6px; padding:3px 7px; font-size:13px; cursor:pointer;" title="Onay/Başarı">✅</button>
                        <button type="button" onclick="insertEmojiAtBipCursor('⚠️')" style="border:1px solid var(--border); background:var(--input-bg); border-radius:6px; padding:3px 7px; font-size:13px; cursor:pointer;" title="Uyarı/Dikkat">⚠️</button>
                        <button type="button" onclick="insertEmojiAtBipCursor('ℹ️')" style="border:1px solid var(--border); background:var(--input-bg); border-radius:6px; padding:3px 7px; font-size:13px; cursor:pointer;" title="Bilgi">ℹ️</button>
                        <button type="button" onclick="insertEmojiAtBipCursor('🔹')" style="border:1px solid var(--border); background:var(--input-bg); border-radius:6px; padding:3px 7px; font-size:13px; cursor:pointer;" title="Madde İmi">🔹</button>
                        <button type="button" onclick="insertEmojiAtBipCursor('📍')" style="border:1px solid var(--border); background:var(--input-bg); border-radius:6px; padding:3px 7px; font-size:13px; cursor:pointer;" title="Konum/Hedef">📍</button>
                        <button type="button" onclick="insertEmojiAtBipCursor('⭐')" style="border:1px solid var(--border); background:var(--input-bg); border-radius:6px; padding:3px 7px; font-size:13px; cursor:pointer;" title="Yıldız/Derece">⭐</button>
                    </div>

                    <div style="display:flex; align-items:center; gap:6px;">
                        <button type="button" onclick="reSanitizeBipTextarea()" class="btn"
                            style="background:var(--input-bg); color:var(--text-main); border:1px solid var(--border); font-size:11px; padding:4px 8px; border-radius:6px; cursor:pointer; font-weight:600;"
                            title="Tüm emojileri sadeleştirme filtresinden tekrar geçir">
                            <i class="fas fa-magic me-1" style="color:#00B2FF;"></i> Sadeleştir
                        </button>
                        <button type="button" onclick="resetBipTextareaToOriginal()" class="btn"
                            style="background:var(--input-bg); color:var(--text-muted); border:1px solid var(--border); font-size:11px; padding:4px 8px; border-radius:6px; cursor:pointer;"
                            title="İlk gelen ham metne geri dön">
                            <i class="fas fa-undo me-1"></i> Orijinal
                        </button>
                    </div>
                </div>

                <!-- BiP Web Kopyala & Yapıştır Kolaylığı İpucu -->
                <div style="background:rgba(0,178,255,0.08); border:1px solid rgba(0,178,255,0.25); border-radius:8px; padding:8px 12px; margin-bottom:10px; font-size:11.5px; color:#0284c7; display:flex; align-items:center; gap:8px;">
                    <i class="fas fa-info-circle" style="font-size:15px; flex-shrink:0;"></i>
                    <span><strong>BiP Web Kopyala &amp; Yapıştır Kolaylığı:</strong> Metin BiP Web ile %100 uyumlu hale getirilmiş ve tüm yıldızlar (*) temizlenmiştir. <strong>[📋 Kopyala ve BiP Web'i Aç]</strong> butonuna tıklayarak metni panoya alabilir ve açılan BiP Web ekranına <strong>Ctrl + V</strong> ile doğrudan yapıştırabilirsiniz.</span>
                </div>

                <!-- Textarea Editörü -->
                <textarea id="bip-modal-textarea" oninput="updateBipStats()"
                    placeholder="BiP mesajı buraya gelecek..."
                    style="width:100%; min-height:200px; max-height:360px; resize:vertical; padding:12px 14px; font-family:ui-monospace, SFMono-Regular, Consolas, 'Liberation Mono', Menlo, monospace; font-size:12.5px; line-height:1.55; border-radius:10px; border:1px solid var(--border, #cbd5e1); background:var(--input-bg, #f8fafc); color:var(--text-main); box-sizing:border-box; outline:none; transition:border-color 0.2s;"></textarea>

                <!-- Canlı İstatistik ve Uyum Bilgisi -->
                <div style="display:flex; justify-content:space-between; align-items:center; margin-top:8px; font-size:11.5px; color:var(--text-muted); flex-wrap:wrap; gap:6px;">
                    <div>
                        <span id="bip-char-count" style="font-weight:700; color:var(--text-main);">0</span> karakter · 
                        <span id="bip-word-count" style="font-weight:700; color:var(--text-main);">0</span> kelime · 
                        <span id="bip-line-count" style="font-weight:700; color:var(--text-main);">0</span> satır
                    </div>
                    <div style="font-size:11px; color:#0284c7; display:flex; align-items:center; gap:4px; font-weight:600;">
                        <i class="fas fa-check-circle" style="color:#10b981;"></i> BiP Evrensel Metin Standardı
                    </div>
                </div>
            </div>

            <!-- Modal Alt Aksiyon Butonları -->
            <div style="display:flex; justify-content:space-between; align-items:center; padding:14px 20px; border-top:1px solid var(--border, #e2e8f0); background:var(--input-bg, #f8fafc); flex-wrap:wrap; gap:10px;">
                <div style="display:flex; gap:8px; align-items:center;">
                    <button type="button" class="btn btn-clear" onclick="closeBipShareModal()"
                        style="padding:8px 14px; font-size:12px;">
                        <i class="fas fa-times me-1"></i> Kapat
                    </button>
                </div>
                <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                    <button type="button" id="btn-bip-copy" class="btn" onclick="copyBipModalText()"
                        style="background:var(--card-bg, #ffffff); color:var(--text-main); border:1px solid var(--border); font-weight:700; padding:9px 15px; border-radius:8px; font-size:12px; cursor:pointer; display:inline-flex; align-items:center; gap:6px; box-shadow:0 1px 3px rgba(0,0,0,0.05);"
                        title="Metni panoya kopyalar">
                        <i class="fas fa-copy"></i> Panoya Kopyala
                    </button>
                    <button type="button" id="btn-bip-open-web" class="btn" onclick="openBipWebDirectly()"
                        style="background:linear-gradient(135deg, #00B2FF, #0077B6); color:white; font-weight:800; padding:9px 18px; border-radius:8px; font-size:12.5px; border:none; cursor:pointer; display:inline-flex; align-items:center; gap:7px; box-shadow:0 4px 14px rgba(0,178,255,0.35); transition:all 0.2s;"
                        title="Mesajı otomatik panoya kopyalar ve BiP Web'i yeni sekmede açar (Ctrl + V ile doğrudan yapıştırabilirsiniz)">
                        <i class="fas fa-external-link-alt"></i> 📋 Kopyala ve BiP Web'i Aç
                    </button>
                </div>
            </div>

        </div>
    `;
    document.body.appendChild(m);
};

// Global BiP paylaşım tetikleyicisi
window.shareViaBip = function(text, title, recipientPhone) {
    window.openBipShareModal(text, title, recipientPhone);
};

// CBL Karne WhatsApp & BiP Paylaşım Yöneticileri
window.shareCblReportWhatsApp = function() {
    const content = document.getElementById('cbl-report-content')?.innerText?.trim() || 'Özel Bağlam Eğilimi Karnesi';
    const text = `🎯 *ÖZEL BAĞLAM EĞİLİMİ KARNESİ*\n\n${content}\n\n_Proje Tabanlı Ders İşleme Sistemi — otomatik oluşturulmuştur._`;
    window.open('https://api.whatsapp.com/send/?text=' + encodeURIComponent(text), '_blank');
};

window.shareCblReportBip = function() {
    const content = document.getElementById('cbl-report-content')?.innerText?.trim() || 'Özel Bağlam Eğilimi Karnesi';
    const text = `🎯 *ÖZEL BAĞLAM EĞİLİMİ KARNESİ (BiP)*\n\n${content}\n\n_Proje Tabanlı Ders İşleme Sistemi — otomatik oluşturulmuştur._`;
    if (typeof window.shareViaBip === 'function') {
        window.shareViaBip(text, 'Özel Bağlam Eğilimi Karnesi');
    } else {
        if (window.copyTextToClipboard) window.copyTextToClipboard(text);
        window.open('https://web.bip.com/', '_blank');
    }
};

// ESC Tuşu ile BiP Modalını Kapatma Dinleyicisi
if (!window._bipEscBound) {
    window._bipEscBound = true;
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            const m = document.getElementById('bip-share-modal');
            if (m && m.style.display !== 'none' && m.style.display !== '') {
                window.closeBipShareModal();
            }
        }
    });
}

// Global Güvenli HTML Kaçış Yardımcısı
window.escapeHTML = function(str) {
    if (str === null || str === undefined) return '';
    return str.toString()
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
};
window.escapeHtml = window.escapeHTML;

// HTML Nitelikleri (Attributes) için Kaçış
window.escapeAttr = function(str) {
    if (str === null || str === undefined) return '';
    return str.toString()
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
};

// Inline JS Dizgileri (onclick vb.) için Güvenli Kaçış (CWE-79 Breakout Önleyici)
window.escapeJs = function(str) {
    if (str === null || str === undefined) return '';
    return str.toString()
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "\\'")
        .replace(/"/g, '\\"')
        .replace(/</g, '\\x3C')
        .replace(/>/g, '\\x3E')
        .replace(/\n/g, '\\n')
        .replace(/\r/g, '\\r');
};

// CSV / Excel Formula Injection Önleyici (CWE-1236)
window.sanitizeFormula = function(val) {
    if (val === null || val === undefined) return '';
    const str = String(val);
    if (/^[=\+\-@\t\r]/.test(str)) {
        return "'" + str;
    }
    return str;
};

// ============================================================
// MOBİL PERFORMANS & EVRENSEL MODAL YÖNETİMİ (UX / ACCELERATION)
// ============================================================

let _openModalsCount = 0;
let _scrollLockPosY = 0;
let _isScrollLocked = false;

window.lockBodyScroll = function() {
    if (!_isScrollLocked) {
        _scrollLockPosY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
        document.body.classList.add('modal-open');
        document.body.style.top = `-${_scrollLockPosY}px`;
        _isScrollLocked = true;
    }
    _openModalsCount++;
};

window.unlockBodyScroll = function(forceAll = false) {
    if (forceAll) {
        _openModalsCount = 0;
    } else {
        _openModalsCount = Math.max(0, _openModalsCount - 1);
    }
    if (_openModalsCount === 0 && _isScrollLocked) {
        document.body.classList.remove('modal-open');
        const scrollY = Math.abs(parseInt(document.body.style.top || '0', 10)) || _scrollLockPosY;
        document.body.style.top = '';
        window.scrollTo(0, scrollY);
        _isScrollLocked = false;
    }
};

window.syncModalScrollLock = function() {
    // Görünür herhangi bir modal var mı kontrol et
    const visibleModal = document.querySelector(`
        .modal[style*="display: flex"], .modal[style*="display: block"],
        .pg-modal-overlay[style*="display: block"], .pg-modal-overlay[style*="display: flex"],
        [id$="-modal"][style*="display: block"], [id$="-modal"][style*="display: flex"],
        [id*="modal-"][style*="display: block"], [id*="modal-"][style*="display: flex"],
        #evaluation-modal[style*="display: block"], #checklist-eval-modal[style*="display: block"],
        #checklist-criteria-modal[style*="display: block"], #chart-modal[style*="display: block"],
        #xp-modal[style*="display: block"], #rubric-modal[style*="display: block"],
        #observation-modal[style*="display: block"], #group-eval-modal[style*="display: block"],
        #cbl-report-modal[style*="display: block"], #soru-takip-scanner-modal[style*="display: flex"],
        #kume-ocr-modal[style*="display: flex"]
    `);

    if (visibleModal) {
        if (!_isScrollLocked) {
            _scrollLockPosY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
            document.body.classList.add('modal-open');
            document.body.style.top = `-${_scrollLockPosY}px`;
            _isScrollLocked = true;
        }
    } else {
        if (_isScrollLocked) {
            document.body.classList.remove('modal-open');
            const scrollY = Math.abs(parseInt(document.body.style.top || '0', 10)) || _scrollLockPosY;
            document.body.style.top = '';
            window.scrollTo(0, scrollY);
            _isScrollLocked = false;
            _openModalsCount = 0;
        }
    }
};

// Evrensel Modal Açma / Kapatma
window.openModal = function(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    requestAnimationFrame(() => {
        modal.style.display = 'flex';
        window.lockBodyScroll();
    });
};

window.closeModal = function(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'none';
    }
    window.unlockBodyScroll();
    window.syncModalScrollLock();
};

// Sayfa yüklendiğinde ESC tuşu, backdrop tıklaması ve MutationObserver dinleyicilerini başlat
document.addEventListener('DOMContentLoaded', function() {
    // 1. ESC Tuşu ile Modal Kapatma
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' || e.keyCode === 27) {
            let closedAny = false;
            const openModals = document.querySelectorAll(`
                .modal, .pg-modal-overlay, [id$="-modal"], [id*="modal-"],
                #evaluation-modal, #checklist-eval-modal, #checklist-criteria-modal,
                #chart-modal, #xp-modal, #rubric-modal, #observation-modal, #group-eval-modal,
                #cbl-report-modal, #soru-takip-scanner-modal, #kume-ocr-modal
            `);
            openModals.forEach(m => {
                if (m.style.display && m.style.display !== 'none') {
                    m.style.display = 'none';
                    closedAny = true;
                }
            });
            if (closedAny) {
                window.unlockBodyScroll(true);
            }
        }
    });

    // 2. Backdrop (Koyu Arka Plan) Tıklaması ile Kapatma
    document.addEventListener('click', function(e) {
        const target = e.target;
        if (!target) return;
        const isBackdrop = target.classList.contains('modal') ||
                           target.classList.contains('pg-modal-overlay') ||
                           (target.id && (target.id.endsWith('-modal') || target.id.startsWith('modal-'))) ||
                           target.id === 'evaluation-modal' ||
                           target.id === 'checklist-eval-modal' ||
                           target.id === 'chart-modal' ||
                           target.id === 'xp-modal' ||
                           target.id === 'rubric-modal' ||
                           target.id === 'observation-modal' ||
                           target.id === 'group-eval-modal' ||
                           target.id === 'cbl-report-modal' ||
                           target.id === 'soru-takip-scanner-modal' ||
                           target.id === 'kume-ocr-modal';

        if (isBackdrop && target.style.display !== 'none' && target.style.display !== '') {
            target.style.display = 'none';
            window.syncModalScrollLock();
        }
    });

    // 3. MutationObserver: Sayfa genelinde herhangi bir modal display değiştiğinde scroll lock senkronizasyonu
    try {
        const modalObserver = new MutationObserver(function(mutations) {
            for (let mutation of mutations) {
                if (mutation.type === 'attributes' && mutation.attributeName === 'style') {
                    window.syncModalScrollLock();
                    break;
                }
            }
        });

        const allModals = document.querySelectorAll(`
            .modal, .pg-modal-overlay, [id$="-modal"], [id*="modal-"],
            #evaluation-modal, #checklist-eval-modal, #checklist-criteria-modal,
            #chart-modal, #xp-modal, #rubric-modal, #observation-modal, #group-eval-modal,
            #cbl-report-modal, #soru-takip-scanner-modal, #kume-ocr-modal
        `);
        allModals.forEach(m => {
            modalObserver.observe(m, { attributes: true, attributeFilter: ['style', 'class'] });
        });
    } catch (e) {
        console.warn("[ModalObserver] Desteklenmiyor veya hata:", e);
    }
});

// ============================================================
// YEREL (TARAYICI İÇİ) QR KOD ÜRETİCİ (KVKK & Çevrimdışı Uyumlu)
// ============================================================
window.generateLocalQrDataUrl = function (text, size = 150, colorHex = '0f172a') {
    const px = Math.max(48, Number(size) || 150);
    const cleanHex = String(colorHex || '0f172a').replace(/^#/, '').replace(/[^0-9a-fA-F]/g, '').slice(0, 6);
    const fg = '#' + (cleanHex.length === 6 || cleanHex.length === 3 ? cleanHex : '0f172a');
    const payload = String(text || '');

    if (typeof window.qrcode === 'function' && payload) {
        const levels = ['M', 'L'];
        for (let i = 0; i < levels.length; i++) {
            try {
                const qr = window.qrcode(0, levels[i]);
                qr.addData(payload, 'Byte');
                qr.make();
                const count = qr.getModuleCount();
                const margin = 2;
                const total = count + margin * 2;
                let pathData = '';
                for (let r = 0; r < count; r++) {
                    for (let c = 0; c < count; c++) {
                        if (qr.isDark(r, c)) {
                            pathData += `M${c + margin},${r + margin}h1v1h-1z`;
                        }
                    }
                }
                const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#ffffff"/><path d="${pathData}" fill="${fg}"/></svg>`;
                return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
            } catch (err) {
                if (i === levels.length - 1) {
                    console.error('[LocalQR] QR üretimi başarısız:', err);
                }
            }
        }
    }

    // Kütüphane yüklenemediyse dış servise veri sızdırmadan yerel uyarı SVG'si döndür
    const fallbackSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 120 120"><rect width="120" height="120" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/><text x="60" y="56" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#64748b">QR Hazır Değil</text><text x="60" y="72" text-anchor="middle" font-family="sans-serif" font-size="9" fill="#94a3b8">Sayfayı Yenileyin</text></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(fallbackSvg);
};




