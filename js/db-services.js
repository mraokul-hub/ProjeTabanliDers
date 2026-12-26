// ============================================================
// db-services.js
// Firebase NoSQL Düzleştirilmiş Mimarisi - Atomik Güncellemeler
// ============================================================

// Firebase Realtime DB anahtar kısıtlamaları için güvenli encode/decode
// Yasaklı karakterler: . # $ / [ ] ve ayrıştırma belirteci %
function encodeFirebaseKey(key) {
    if (typeof key !== 'string') return String(key || '');
    return key
        .replace(/%/g, '%25')
        .replace(/[\.\#\$\/\[\]]/g, match => '%' + match.charCodeAt(0).toString(16).toUpperCase());
}

function decodeFirebaseKey(key) {
    if (typeof key !== 'string') return String(key || '');
    return key
        .replace(/%(2E|23|24|2F|5B|5D)/gi, match => String.fromCharCode(parseInt(match.substring(1), 16)))
        .replace(/%25/g, '%');
}
window.encodeFirebaseKey = encodeFirebaseKey;
window.decodeFirebaseKey = decodeFirebaseKey;

// Global referanslar (Diff motoru için son kaydedilen durumlar)
// Global referanslar (Diff motoru için son kaydedilen durumlar)
let _lastSavedRefs = {
    students: {},
    projects: {},
    regular_groups: {},
    exams: {},
    schedule: null,
    tracking: {},
    checklists: {},
    kocluk: {},
    yksKocluk: {},
    advanced_groups: {},
    student_tracking: {}
};

window.studentTrackingData = window.studentTrackingData || {};

function normalizeStudentTrackingArray(val) {
    if (Array.isArray(val)) return val.filter(Boolean);
    if (val && typeof val === 'object') return Object.values(val).filter(Boolean);
    return [];
}

function buildStudentTrackingWireFormat(rec, safeKey) {
    if (!rec || typeof rec !== 'object') return null;
    return {
        studentNo: String(rec.studentNo || safeKey || '').trim(),
        adSoyad: String(rec.adSoyad || '').trim(),
        sinif: String(rec.sinif || '').trim(),
        sdbAssessments: normalizeStudentTrackingArray(rec.sdbAssessments),
        parentMeetings: normalizeStudentTrackingArray(rec.parentMeetings),
        interventions: normalizeStudentTrackingArray(rec.interventions),
        teacherPrivateNote: String(rec.teacherPrivateNote || ''),
        updatedAt: rec.updatedAt || new Date().toISOString()
    };
}

function getStudentTrackingSourceMap() {
    if (window.studentTrackingData && typeof window.studentTrackingData === 'object' && !Array.isArray(window.studentTrackingData)) {
        return window.studentTrackingData;
    }
    window.studentTrackingData = {};
    return window.studentTrackingData;
}
window.getStudentTrackingSourceMap = getStudentTrackingSourceMap;
window.buildStudentTrackingWireFormat = buildStudentTrackingWireFormat;

window.invalidateChecklistSavedRef = function (chkId) {
    if (_lastSavedRefs && _lastSavedRefs.checklists) {
        if (chkId) {
            const safeKey = encodeFirebaseKey(String(chkId)).replace(/[\/\.\#\$\/\[\]]/g, '_');
            delete _lastSavedRefs.checklists[safeKey];
            delete _lastSavedRefs.checklists[chkId];
        } else {
            _lastSavedRefs.checklists = {};
        }
    }
};

// Wire-Format Normalizer Helpers (Diff motoru tutarlılığı & Firebase NoSQL şeması için standartlaştırıcı)
function buildTrackingWireFormat(item, safeTrackId) {
    if (!item) return null;
    const baseXp = Number(item.xp) || 0;
    const itemPenaltyFallback = (baseXp <= 0)
        ? 0
        : ((item.penaltyXp !== undefined && item.penaltyXp !== null && item.penaltyXp !== '')
            ? Math.max(0, Number(item.penaltyXp) || 0)
            : Math.max(0, Math.floor(baseXp / 2)));
    const sanitizedSubmissions = {};
    if (item.submissions && typeof item.submissions === 'object') {
        for (let sName in item.submissions) {
            const safeName = encodeFirebaseKey(sName);
            const sub = item.submissions[sName] || {};
            const subPenaltyVal = (sub.penalty !== undefined && sub.penalty !== null)
                ? Math.max(0, Number(sub.penalty) || 0)
                : itemPenaltyFallback;
            const legacyPenaltyActive = !!(sub.getirmedi || sub.unmarkedPenalized);
            const resolvedAppliedPenalty = (sub.appliedPenalty !== undefined && sub.appliedPenalty !== null)
                ? Math.max(0, Number(sub.appliedPenalty) || 0)
                : (legacyPenaltyActive ? subPenaltyVal : 0);
            sanitizedSubmissions[safeName] = {
                done: !!sub.done,
                absent: !!sub.absent,
                getirmedi: !!sub.getirmedi,
                materyaliYok: !!sub.materyaliYok,
                unmarkedPenalized: !!sub.unmarkedPenalized,
                appliedPenalty: resolvedAppliedPenalty,
                date: sub.date || '',
                xp: (sub.xp !== undefined && sub.xp !== null) ? Number(sub.xp) : baseXp,
                penalty: subPenaltyVal
            };
        }
    }
    return {
        id: item.id || safeTrackId,
        type: item.type || 'Ödev',
        title: item.title || '',
        sinif: item.sinif || '',
        date: item.date || '',
        xp: baseXp,
        penaltyXp: itemPenaltyFallback,
        targetStudents: Array.isArray(item.targetStudents) ? item.targetStudents : null,
        submissions: sanitizedSubmissions,
        isNotified: !!item.isNotified,
        isEvaluated: !!item.isEvaluated,
        unmarkedPenaltiesApplied: !!item.unmarkedPenaltiesApplied
    };
}

function buildChecklistWireFormat(item, safeChkId) {
    if (!item) return null;
    const sanitizedEvaluations = {};
    if (item.evaluations && typeof item.evaluations === 'object') {
        for (let sName in item.evaluations) {
            const safeName = encodeFirebaseKey(sName);
            sanitizedEvaluations[safeName] = item.evaluations[sName] || {};
        }
    }
    return {
        id: item.id || safeChkId,
        templateType: item.templateType || 'meb_katilim',
        title: item.title || '',
        sinif: item.sinif || '',
        date: item.date || '',
        evalType: item.evalType || 'score',
        badge: item.badge || 'ÇİZELGE',
        badgeColor: item.badgeColor || '#3b82f6',
        criteria: Array.isArray(item.criteria) ? item.criteria : (item.criteria && typeof item.criteria === 'object' ? Object.values(item.criteria) : []),
        customSymbols: Array.isArray(item.customSymbols) ? item.customSymbols : (item.customSymbols && typeof item.customSymbols === 'object' ? Object.values(item.customSymbols) : null),
        targetStudents: Array.isArray(item.targetStudents) ? item.targetStudents : null,
        evaluations: sanitizedEvaluations,
        isArchived: !!item.isArchived,
        createdAt: item.createdAt || ''
    };
}

// Zaman Aşımı (Timeout Wrapper) - Fail-Fast Mimarisi (İsteklerin askıda kalmasını engeller)
function withTimeout(promise, ms = 7000, errorMsg = 'Zaman Aşımı: Sunucu 7 saniye içinde yanıt vermedi.') {
    let timeoutId;
    const timeoutPromise = new Promise((_, reject) => {
        timeoutId = setTimeout(() => {
            reject(new Error(errorMsg));
        }, ms);
    });
    return Promise.race([promise, timeoutPromise]).finally(() => {
        clearTimeout(timeoutId);
    });
}
window.withTimeout = withTimeout;

// Çevrimiçi ve Firebase Canlı Bağlantı Kontrolü
function isOnlineAndConnected() {
    const isNavOnline = (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') ? navigator.onLine : true;
    if (!isNavOnline) return false;
    // Eğer ilk el sıkışma henüz tamamlanmadıysa (null), bağlantı deneniyor demektir
    if (window.isFirebaseConnected === null || typeof window.isFirebaseConnected === 'undefined') {
        return true;
    }
    return window.isFirebaseConnected === true;
}
window.isOnlineAndConnected = isOnlineAndConnected;

// Firebase ilk bağlantısının kurulmasını bekleyen yardımcı (Sayfa açılışındaki yarış durumunu çözer)
function waitForFirebaseConnection(maxWaitMs = 2500) {
    if (window.isFirebaseConnected === true) return Promise.resolve(true);
    if (typeof navigator !== 'undefined' && !navigator.onLine) return Promise.resolve(false);
    return new Promise(resolve => {
        let resolved = false;
        const checkInterval = setInterval(() => {
            if (window.isFirebaseConnected === true) {
                clearInterval(checkInterval);
                clearTimeout(timeoutId);
                if (!resolved) {
                    resolved = true;
                    resolve(true);
                }
            } else if (typeof navigator !== 'undefined' && !navigator.onLine) {
                clearInterval(checkInterval);
                clearTimeout(timeoutId);
                if (!resolved) {
                    resolved = true;
                    resolve(false);
                }
            }
        }, 50);

        const timeoutId = setTimeout(() => {
            clearInterval(checkInterval);
            if (!resolved) {
                resolved = true;
                resolve(window.isFirebaseConnected === true);
            }
        }, maxWaitMs);
    });
}
window.waitForFirebaseConnection = waitForFirebaseConnection;

// Firebase Realtime DB Canlı Bağlantı Durumu Değişim Kancası
window.onFirebaseConnectionChange = function (connected) {
    if (connected) {
        console.log("[Firebase RTDB] Canlı sunucu bağlantısı kuruldu.");
        setDbSyncStatus('synced', 'Bulut Bağlantısı Aktif');
    } else {
        console.warn("[Firebase RTDB] Canlı sunucu bağlantısı kesildi! (Fail-Fast devrede)");
        setDbSyncStatus('offline', 'Sunucu Bağlantısı Yok');
    }
};

let _isSaving = false;
let _hasPendingSave = false;
let saveTimeout = null;

function showGlobalToast(message, type = 'success') {
    let container = document.getElementById('global-toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'global-toast-container';
        container.style = 'position:fixed; top:20px; right:20px; z-index:999999; display:flex; flex-direction:column; gap:10px; pointer-events:none;';
        document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    const bg = type === 'success' ? '#10b981' : (type === 'warning' ? '#f59e0b' : (type === 'error' ? '#ef4444' : '#3b82f6'));
    toast.style = `pointer-events:auto; background:${bg}; color:#ffffff; padding:10px 18px; border-radius:10px; font-size:13px; font-weight:600; box-shadow:0 10px 25px -5px rgba(0,0,0,0.3); display:flex; align-items:center; gap:8px; opacity:0; transform:translateX(30px); transition:all 0.3s cubic-bezier(0.4,0,0.2,1);`;
    // Güvenlik (CWE-79 DOM XSS Önleme): Zararlı script veya event handler enjeksiyonlarını arındır
    const safeContent = (typeof message === 'string')
        ? message.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '').replace(/\son\w+=["'][^"']*["']/gi, '').replace(/\son\w+=\S+/gi, '')
        : String(message || '');
    toast.innerHTML = safeContent;
    container.appendChild(toast);
    setTimeout(() => { toast.style.opacity = '1'; toast.style.transform = 'translateX(0)'; }, 10);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(30px)';
        setTimeout(() => toast.remove(), 350);
    }, 3500);
}
window.showGlobalToast = showGlobalToast;

function setDbSyncStatus(status, message) {
    const el = document.getElementById('db-status');
    const badge = document.getElementById('db-status-badge');
    const timeEl = document.getElementById('db-status-time');
    const nowStr = new Date().toLocaleTimeString('tr-TR');

    let iconHtml = '<i class="fas fa-database"></i>';
    let color = 'var(--accent, #10b981)';
    let bgColor = 'rgba(16, 185, 129, 0.12)';
    let borderColor = 'rgba(16, 185, 129, 0.35)';
    let statusDesc = message || 'Bulut Senkronize';

    if (status === 'saving') {
        iconHtml = '<i class="fas fa-sync fa-spin"></i>';
        color = 'var(--secondary, #3b82f6)';
        bgColor = 'rgba(59, 130, 246, 0.12)';
        borderColor = 'rgba(59, 130, 246, 0.35)';
        statusDesc = message || 'Buluta Aktarılıyor...';
    } else if (status === 'synced') {
        iconHtml = '<i class="fas fa-check-circle"></i>';
        color = 'var(--accent, #10b981)';
        bgColor = 'rgba(16, 185, 129, 0.12)';
        borderColor = 'rgba(16, 185, 129, 0.35)';
        statusDesc = message || 'Bulut Senkronize';
    } else if (status === 'offline') {
        iconHtml = '<i class="fas fa-wifi-slash"></i>';
        color = 'var(--warning, #f59e0b)';
        bgColor = 'rgba(245, 158, 11, 0.12)';
        borderColor = 'rgba(245, 158, 11, 0.35)';
        statusDesc = message || 'Çevrimdışı (Bağlantı Yok)';
    } else if (status === 'error') {
        iconHtml = '<i class="fas fa-exclamation-triangle"></i>';
        color = 'var(--red, #ef4444)';
        bgColor = 'rgba(239, 68, 68, 0.12)';
        borderColor = 'rgba(239, 68, 68, 0.35)';
        statusDesc = message || 'Bağlantı / Zaman Aşımı Hatası';
    }

    if (el) {
        el.innerHTML = iconHtml;
    }
    if (timeEl) {
        timeEl.textContent = `(${nowStr})`;
    }
    if (badge) {
        badge.style.color = color;
        badge.style.background = bgColor;
        badge.style.borderColor = borderColor;
        badge.title = `Veritabanı Durumu: ${statusDesc} [${nowStr}] (Yenilemek için tıklayın)`;
    }
}

function manualForceSync() {
    if (!isOnlineAndConnected()) {
        showGlobalToast('<i class="fas fa-wifi-slash"></i> İnternet bağlantısı yok! Senkronizasyon başlatılamaz.', 'error');
        setDbSyncStatus('offline', 'Çevrimdışı (Bağlantı Yok)');
        return;
    }
    showGlobalToast('<i class="fas fa-sync fa-spin"></i> Veritabanı canlı senkronizasyonu başlatıldı...', 'info');
    saveData(true);
}
window.manualForceSync = manualForceSync;

// Koçluk veri kaynağını güvenli ve dinamik olarak çöz (bellek referansı ayrışmasını engeller)
function getKoclukSourceList() {
    if (Array.isArray(window.koclukData) && window.koclukData.length > 0) return window.koclukData;
    if (typeof koclukData !== 'undefined' && Array.isArray(koclukData) && koclukData.length > 0) return koclukData;
    return (Array.isArray(window.koclukData) ? window.koclukData : (typeof koclukData !== 'undefined' && Array.isArray(koclukData) ? koclukData : []));
}
window.getKoclukSourceList = getKoclukSourceList;

// YKS Koçluk veri kaynağını güvenli ve dinamik olarak çöz (12. Sınıf TYT-AYT)
function getYksKoclukSourceList() {
    if (Array.isArray(window.yksKoclukData) && window.yksKoclukData.length > 0) return window.yksKoclukData;
    if (typeof yksKoclukData !== 'undefined' && Array.isArray(yksKoclukData) && yksKoclukData.length > 0) return yksKoclukData;
    return (Array.isArray(window.yksKoclukData) ? window.yksKoclukData : (typeof yksKoclukData !== 'undefined' && Array.isArray(yksKoclukData) ? yksKoclukData : []));
}
window.getYksKoclukSourceList = getYksKoclukSourceList;

// LocalStorage Yedeği (Çevrimdışı / Hızlı Yükleme İçin - Kullanıcı Bazlı İzolasyon)
function saveLocalData() {
    const currentUser = (typeof firebase !== 'undefined' && firebase.auth) ? firebase.auth().currentUser : null;
    const isUserAdmin = (currentUser && currentUser.email && currentUser.email.toLowerCase().trim() === 'mremzi@gmail.com') || window.isAdminUser;
    const uid = window.activeWorkspaceUid || (!isUserAdmin ? currentUser?.uid : null);
    if (!uid) {
        return; // Yönetici kişisel veri tutmaz
    }
    const dataToSaveLocal = {
        students: (typeof studentData !== 'undefined' && Array.isArray(studentData)) ? studentData : (window.studentData || []),
        projects: (window.projeGruplariData || window.projectGroupsData || (typeof projeGruplariData !== 'undefined' ? projeGruplariData : [])),
        groups: typeof groupData === 'object' ? groupData : {},
        schedule: (typeof scheduleData !== 'undefined' && Array.isArray(scheduleData)) ? scheduleData : (window.scheduleData || []),
        tracking: (typeof trackingData !== 'undefined' && Array.isArray(trackingData)) ? trackingData : (window.trackingData || []),
        checklists: (typeof checklistData !== 'undefined' && Array.isArray(checklistData)) ? checklistData : (window.checklistData || []),
        kocluk: getKoclukSourceList(),
        yksKocluk: getYksKoclukSourceList(),
        exams: (typeof examData !== 'undefined' && Array.isArray(examData)) ? examData : (window.examData || []),
        advancedGroups: (window.advancedGroupData || window.regularGroupsData || (typeof advancedGroupData !== 'undefined' ? advancedGroupData : [])),
        studentTracking: getStudentTrackingSourceMap(),
        lastUpdate: new Date().toISOString()
    };
    try {
        const serialized = JSON.stringify(dataToSaveLocal);
        const userKey = `${STORAGE_KEY}_${uid}`;
        localStorage.setItem(userKey, serialized);
        if (!isUserAdmin) localStorage.setItem(STORAGE_KEY, serialized);
    } catch (e) {
        console.warn("[LocalStorage] Yerel önbellek yazma hatası:", e);
    }
}
window.saveLocalData = saveLocalData;

function saveData(immediate = false) {
    if (saveTimeout) clearTimeout(saveTimeout);

    // Her koşulda önce yerel veriyi garantiye al (çevrimdışıyken veri kaybını sıfırlar)
    saveLocalData();

    // Fallback koruması: Canlı sunucuya erişilemeyip eski yerel yedek gösteriliyorsa,
    // sunucudaki güncel veriyi kazara ezmemek için otomatik yazmayı engelle.
    if (window._isFallbackActive) {
        console.warn("[Veri Güvenliği] Fallback modunda sunucuya otomatik yazma engellendi (Stale Clobbering Koruması).");
        return Promise.resolve(false);
    }

    // Fail-Fast Kontrolü: Çevrimdışı iken sunucuya gitmeyi deneme
    if (!isOnlineAndConnected()) {
        setDbSyncStatus('offline', 'Çevrimdışı (Yerel Hafızaya Kaydedildi)');
        return Promise.reject(new Error("İnternet bağlantısı yok"));
    }

    if (immediate) {
        return _queueSaveData();
    }
    saveTimeout = setTimeout(() => {
        _queueSaveData();
    }, 800); // 800ms debounce
}

async function _queueSaveData() {
    if (!isOnlineAndConnected()) {
        _isSaving = false;
        _hasPendingSave = false;
        setDbSyncStatus('offline', 'Çevrimdışı (İşlem iptal edildi)');
        return;
    }
    if (_isSaving) {
        _hasPendingSave = true;
        return;
    }
    _isSaving = true;
    try {
        await _executeSaveData();
    } catch (err) {
        console.warn("[Kuyruk] Kaydetme hatası/zaman aşımı:", err.message);
        // Hata durumunda bekleyen kayıt kuyruğunu temizle ki sessiz arka plan döngüsü oluşmasın
        _hasPendingSave = false;
    } finally {
        _isSaving = false;
        if (_hasPendingSave && isOnlineAndConnected()) {
            _hasPendingSave = false;
            _queueSaveData();
        } else {
            _hasPendingSave = false;
        }
    }
}

// Çevrimdışı/Sayfa Olayları - Otomatik arka plan eşitlemesi kaldırıldı (Fail-Fast)
window.addEventListener('online', () => {
    console.log("[Ağ] İnternet bağlantısı yeniden kuruldu. (Otomatik arka plan eşitlemesi yapılmaz, manuel istek beklenir).");
    showGlobalToast('<i class="fas fa-wifi"></i> İnternet bağlantısı yeniden kuruldu. Senkronize etmek için durumu yenileyebilirsiniz.', 'info');
    if (typeof window.isFirebaseConnected === 'undefined' || window.isFirebaseConnected) {
        setDbSyncStatus('synced', 'Bağlantı Kuruldu (Senkronizasyon Hazır)');
    }
});

window.addEventListener('offline', () => {
    console.warn("[Ağ] İnternet bağlantısı kesildi. İstekler askıya alınmayacak, fail-fast uygulanacak.");
    setDbSyncStatus('offline', 'Çevrimdışı (Bağlantı Yok - İstekler Durduruldu)');
    showGlobalToast('<i class="fas fa-wifi-slash"></i> İnternet bağlantısı kesildi! İstekler iletilmeyecek.', 'warning');
});

window.addEventListener('beforeunload', () => {
    if (saveTimeout) {
        clearTimeout(saveTimeout);
        if (isOnlineAndConnected()) {
            _executeSaveData().catch(() => { });
        }
    }
});

document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && saveTimeout) {
        clearTimeout(saveTimeout);
        if (isOnlineAndConnected()) {
            _executeSaveData().catch(() => { });
        }
    }
});

async function _executeSaveData() {
    // 0. Fail-Fast Ön Kontrolü: Çevrimdışı veya sunucu bağlantısı yoksa yazma işlemini anında iptal et
    if (!isOnlineAndConnected()) {
        setDbSyncStatus('offline', 'Çevrimdışı (Bağlantı Yok - Kaydedilemedi)');
        showGlobalToast('<i class="fas fa-wifi-slash"></i> İnternet veya veritabanı bağlantısı yok! Kayıt işlemi iptal edildi.', 'error');
        throw new Error("İnternet veya veritabanı bağlantısı yok");
    }
    // 1. UI (DOM) üzerinden mevcut sınıf kümelerini çekme
    const selectedClass = document.getElementById('class-filter') ? document.getElementById('class-filter').value : '';
    if (selectedClass) {
        const safeClass = selectedClass.replace(/\//g, '_');
        if (typeof groupData !== 'object' || groupData === null) groupData = {};

        const container = document.getElementById('groups-container');
        if (container) {
            const cards = container.querySelectorAll('.group-card');
            if (cards.length > 0) {
                const prevGroups = Array.isArray(groupData[safeClass]) ? groupData[safeClass] : [];
                const parsedGroups = [];
                cards.forEach((card, cardIdx) => {
                    const titleInput = card.querySelector('.group-title-input');
                    const title = titleInput ? titleInput.value : '';
                    const students = [];
                    card.querySelectorAll('li').forEach(li => {
                        const nameEl = li.querySelector('.student-name-text');
                        const name = nameEl ? (nameEl.getAttribute('data-name') || nameEl.textContent.split(' - ').pop().trim()) : '';
                        const selectEl = li.querySelector('.role-select');
                        const role = selectEl ? selectEl.value : '';
                        if (name) students.push({ name, role });
                    });
                    const prevMeta = prevGroups.find(g => (g && g.title) === title) || prevGroups[cardIdx] || {};
                    const parseMetaNum = (attrName, fallback) => {
                        const raw = card.getAttribute(attrName);
                        if (raw === null || raw === '') return Number(fallback) || 0;
                        const parsed = parseInt(raw, 10);
                        return isNaN(parsed) ? (Number(fallback) || 0) : Math.max(0, parsed);
                    };
                    const lastEvalAttr = card.getAttribute('data-last-eval');
                    parsedGroups.push({
                        title,
                        students,
                        stars: parseMetaNum('data-stars', prevMeta.stars),
                        evalCount: parseMetaNum('data-eval-count', prevMeta.evalCount),
                        fullTeamBonuses: parseMetaNum('data-full-team-bonuses', prevMeta.fullTeamBonuses),
                        lastEvalDate: (lastEvalAttr !== null && lastEvalAttr !== '') ? lastEvalAttr : (prevMeta.lastEvalDate || '')
                    });
                });
                groupData[safeClass] = parsedGroups;
            }
        }
    }

    // 2. Firebase Atomik Diff (Karşılaştırma) Motoru
    let updates = {};
    const currentUser = window.currentUser || ((typeof firebase !== 'undefined' && firebase.auth) ? firebase.auth().currentUser : null);
    const isUserAdmin = (currentUser && currentUser.email && currentUser.email.toLowerCase().trim() === 'mremzi@gmail.com') || window.isAdminUser;
    const uid = window.activeWorkspaceUid || (!isUserAdmin ? (currentUser ? currentUser.uid : null) : null);

    if (!uid) {
        // Yönetici modunda kişisel veri kaydedilmez
        _isSaving = false;
        _hasPendingSave = false;
        return;
    }

    // Aday referanslar (Sadece başarılı Firebase yazımında commit edilecek!)
    let candidateRefs = {
        students: null,
        projects: null,
        regular_groups: null,
        exams: null,
        schedule: null,
        tracking: null,
        checklists: null,
        kocluk: null,
        yksKocluk: null,
        advanced_groups: null,
        student_tracking: null
    };

    if (uid && window.db) {
        setDbSyncStatus('saving');

        // --- A. STUDENTS ---
        let currentStudents = {};
        studentData.forEach((s, idx) => {
            if (s) {
                const rawKey = s.no ? String(s.no) : ('st_' + (s.sira || idx));
                const safeKey = rawKey.replace(/[\/\.\#\$\/\[\]]/g, '_');
                currentStudents[safeKey] = s;
            }
        });

        // Eklenenler / Değişenler
        for (let safeKey in currentStudents) {
            if (JSON.stringify(currentStudents[safeKey]) !== JSON.stringify(_lastSavedRefs.students[safeKey])) {
                updates[`app_data/${uid}/students/${safeKey}`] = currentStudents[safeKey];
            }
        }
        // Silinenler
        for (let safeKey in _lastSavedRefs.students) {
            if (!currentStudents[safeKey]) updates[`app_data/${uid}/students/${safeKey}`] = null;
        }
        candidateRefs.students = JSON.parse(JSON.stringify(currentStudents));

        // --- B. PROJECTS (Proje Grupları) ---
        let currentProjects = {};
        const pList = window.projeGruplariData || window.projectGroupsData || (typeof projeGruplariData !== 'undefined' ? projeGruplariData : []);
        if (Array.isArray(pList)) {
            pList.forEach((g, i) => {
                if (g) {
                    const gId = g.id ? String(g.id) : `project_${i}`;
                    currentProjects[gId] = g;
                }
            });
        }

        for (let id in currentProjects) {
            if (JSON.stringify(currentProjects[id]) !== JSON.stringify(_lastSavedRefs.projects[id])) {
                updates[`app_data/${uid}/projects/${id}`] = currentProjects[id];
            }
        }
        for (let id in _lastSavedRefs.projects) {
            if (!currentProjects[id]) updates[`app_data/${uid}/projects/${id}`] = null;
        }
        candidateRefs.projects = JSON.parse(JSON.stringify(currentProjects));

        // --- C. REGULAR GROUPS (Normal Kümeler) ---
        let currentRegGroups = {};
        let seenClasses = new Set();
        for (let sinifName in groupData) {
            const safeClass = sinifName.replace(/\//g, '_');
            if (seenClasses.has(safeClass)) continue;
            seenClasses.add(safeClass);

            const sGruplar = groupData[sinifName];
            if (Array.isArray(sGruplar)) {
                sGruplar.forEach((grup, i) => {
                    const gId = `group_${safeClass}_${i}`;
                    currentRegGroups[gId] = {
                        sinif: grup.sinif || sinifName,
                        title: grup.title || `Küme ${i + 1}`,
                        students: grup.students || [],
                        stars: Number(grup.stars) || 0,
                        evalCount: Number(grup.evalCount) || 0,
                        fullTeamBonuses: Number(grup.fullTeamBonuses) || 0,
                        lastEvalDate: grup.lastEvalDate || ''
                    };
                });
            }
        }

        for (let id in currentRegGroups) {
            if (JSON.stringify(currentRegGroups[id]) !== JSON.stringify(_lastSavedRefs.regular_groups[id])) {
                updates[`app_data/${uid}/regular_groups/${id}`] = currentRegGroups[id];
            }
        }
        for (let id in _lastSavedRefs.regular_groups) {
            if (!currentRegGroups[id]) updates[`app_data/${uid}/regular_groups/${id}`] = null;
        }
        candidateRefs.regular_groups = JSON.parse(JSON.stringify(currentRegGroups));

        // --- D. EXAMS (Sınavlar) ---
        let currentExams = {};
        examData.forEach((e, i) => {
            const eId = e.id || `exam_${i}`;
            currentExams[eId] = e;
        });

        for (let id in currentExams) {
            if (JSON.stringify(currentExams[id]) !== JSON.stringify(_lastSavedRefs.exams[id])) {
                updates[`app_data/${uid}/exams/${id}`] = currentExams[id];
            }
        }
        for (let id in _lastSavedRefs.exams) {
            if (!currentExams[id]) updates[`app_data/${uid}/exams/${id}`] = null;
        }
        candidateRefs.exams = JSON.parse(JSON.stringify(currentExams));

        // --- E. SCHEDULE (Takvim) ---
        const currScheduleStr = JSON.stringify(scheduleData);
        if (currScheduleStr !== JSON.stringify(_lastSavedRefs.schedule)) {
            updates[`app_data/${uid}/schedule`] = scheduleData;
        }
        candidateRefs.schedule = scheduleData ? JSON.parse(JSON.stringify(scheduleData)) : [];

        // --- F. TRACKING (Ödev & Proje Takip Sistemi) ---
        let currentTracking = {};
        (trackingData || []).forEach((item, i) => {
            if (item) {
                const trackId = item.id ? String(item.id) : ('trk_' + i);
                const safeTrackId = item.firebaseKey || encodeFirebaseKey(trackId).replace(/[\/\.\#\$\/\[\]]/g, '_');
                currentTracking[safeTrackId] = buildTrackingWireFormat(item, safeTrackId);
            }
        });

        if (!_lastSavedRefs.tracking || typeof _lastSavedRefs.tracking !== 'object') {
            _lastSavedRefs.tracking = {};
        }

        // Eklenenler / Güncellenenler
        for (let safeTrackId in currentTracking) {
            if (JSON.stringify(currentTracking[safeTrackId]) !== JSON.stringify(_lastSavedRefs.tracking[safeTrackId])) {
                updates[`app_data/${uid}/tracking/${safeTrackId}`] = currentTracking[safeTrackId];
            }
        }
        // Silinenler
        for (let safeTrackId in _lastSavedRefs.tracking) {
            if (!currentTracking[safeTrackId]) {
                updates[`app_data/${uid}/tracking/${safeTrackId}`] = null;
            }
        }
        candidateRefs.tracking = JSON.parse(JSON.stringify(currentTracking));

        // --- G. CHECKLISTS (Öğretmen Takip ve Kontrol Çizelgeleri) ---
        let currentChecklists = {};
        const chkSourceList = (typeof checklistData !== 'undefined' && Array.isArray(checklistData)) ? checklistData : (window.checklistData || []);
        chkSourceList.forEach((item, i) => {
            if (item) {
                const chkId = item.id ? String(item.id) : ('chk_' + i);
                const safeChkId = item.firebaseKey || encodeFirebaseKey(chkId).replace(/[\/\.\#\$\/\[\]]/g, '_');
                currentChecklists[safeChkId] = buildChecklistWireFormat(item, safeChkId);
            }
        });

        if (!_lastSavedRefs.checklists || typeof _lastSavedRefs.checklists !== 'object') {
            _lastSavedRefs.checklists = {};
        }

        for (let safeChkId in currentChecklists) {
            if (JSON.stringify(currentChecklists[safeChkId]) !== JSON.stringify(_lastSavedRefs.checklists[safeChkId])) {
                updates[`app_data/${uid}/checklists/${safeChkId}`] = currentChecklists[safeChkId];
            }
        }
        for (let safeChkId in _lastSavedRefs.checklists) {
            if (!currentChecklists[safeChkId]) {
                updates[`app_data/${uid}/checklists/${safeChkId}`] = null;
            }
        }
        candidateRefs.checklists = JSON.parse(JSON.stringify(currentChecklists));

        // --- H. KOCLUK (LGS Bilişsel Koçluk & Mentorluk) ---
        let currentKocluk = {};
        const kocSourceList = getKoclukSourceList();
        kocSourceList.forEach((item, i) => {
            if (item) {
                const kocId = item.id ? String(item.id) : ('koc_' + i);
                const safeKocId = item.firebaseKey || encodeFirebaseKey(kocId).replace(/[\/\.\#\$\/\[\]]/g, '_');
                currentKocluk[safeKocId] = {
                    id: item.id || safeKocId,
                    studentNo: item.studentNo || '',
                    adSoyad: item.adSoyad || '',
                    sinif: item.sinif || '',
                    vak: item.vak || '',
                    hedefLise: item.hedefLise || '',
                    hedefYuzdelik: item.hedefYuzdelik || '',
                    baslangicNeti: item.baslangicNeti ?? 65,
                    hedefNet: item.hedefNet ?? 85,
                    haftalikHedefSoru: Number(item.haftalikHedefSoru) || 600,
                    aktifStratejiKurali: item.aktifStratejiKurali || 'Sayısal oturumda 120 saniyeyi aşan soruya [?] koyup derhal geç.',
                    bilesenNotu: item.bilesenNotu || '',
                    hataDefteri: Array.isArray(item.hataDefteri) ? item.hataDefteri : [],
                    gorusmeler: Array.isArray(item.gorusmeler) ? item.gorusmeler : [],
                    denemeler: Array.isArray(item.denemeler) ? item.denemeler : [],
                    haftalikPlan: item.haftalikPlan || null,
                    haftalikTakip: Array.isArray(item.haftalikTakip) ? item.haftalikTakip : [],
                    createdAt: item.createdAt || new Date().toISOString()
                };
            }
        });

        if (!_lastSavedRefs.kocluk || typeof _lastSavedRefs.kocluk !== 'object') {
            _lastSavedRefs.kocluk = {};
        }

        for (let safeKocId in currentKocluk) {
            if (JSON.stringify(currentKocluk[safeKocId]) !== JSON.stringify(_lastSavedRefs.kocluk[safeKocId])) {
                updates[`app_data/${uid}/kocluk/${safeKocId}`] = currentKocluk[safeKocId];
            }
        }
        for (let safeKocId in _lastSavedRefs.kocluk) {
            if (!currentKocluk[safeKocId]) {
                updates[`app_data/${uid}/kocluk/${safeKocId}`] = null;
            }
        }
        candidateRefs.kocluk = JSON.parse(JSON.stringify(currentKocluk));

        // --- H. YKS BİLİŞSEL KOÇLUK & MENTORLUK (12. Sınıf TYT-AYT) ---
        let currentYks = {};
        const activeYksList = getYksKoclukSourceList();
        activeYksList.forEach((item, idx) => {
            if (item) {
                const rawKocId = item.id ? String(item.id) : ('yks_' + (item.studentNo || idx));
                const safeKocId = encodeFirebaseKey(rawKocId).replace(/[\/\.\#\$\/\[\]]/g, '_');
                currentYks[safeKocId] = {
                    id: item.id || safeKocId,
                    studentNo: item.studentNo || '',
                    adSoyad: item.adSoyad || '',
                    sinif: item.sinif || '12. Sınıf',
                    alan: item.alan || 'SAY',
                    obp: Number(item.obp) || 0,
                    hedefSiralama: Number(item.hedefSiralama) || 0,
                    hedefTytNet: Number(item.hedefTytNet) || 0,
                    hedefAytNet: Number(item.hedefAytNet) || 0,
                    baslangicTytNet: Number(item.baslangicTytNet) || 0,
                    baslangicAytNet: Number(item.baslangicAytNet) || 0,
                    haftalikHedefSoru: Number(item.haftalikHedefSoru) || 800,
                    vakStili: item.vakStili || 'Görsel',
                    aktifFaz: Number(item.aktifFaz) || 1,
                    bilesenNotu: item.bilesenNotu || '',
                    hataDefteri: Array.isArray(item.hataDefteri) ? item.hataDefteri : [],
                    denemeler: Array.isArray(item.denemeler) ? item.denemeler : [],
                    haftalikSoruSayisi: item.haftalikSoruSayisi || { duzey1: 0, duzey2: 0, duzey3: 0, duzey4: 0, toplam: 0, kaiSkor: 0 },
                    haftalikPlan: item.haftalikPlan || null,
                    haftalikTakip: Array.isArray(item.haftalikTakip) ? item.haftalikTakip : [],
                    createdAt: item.createdAt || new Date().toISOString()
                };
            }
        });

        if (!_lastSavedRefs.yksKocluk || typeof _lastSavedRefs.yksKocluk !== 'object') {
            _lastSavedRefs.yksKocluk = {};
        }

        for (let safeKocId in currentYks) {
            if (JSON.stringify(currentYks[safeKocId]) !== JSON.stringify(_lastSavedRefs.yksKocluk[safeKocId])) {
                updates[`app_data/${uid}/yks_kocluk/${safeKocId}`] = currentYks[safeKocId];
            }
        }
        for (let safeKocId in _lastSavedRefs.yksKocluk) {
            if (!currentYks[safeKocId]) {
                updates[`app_data/${uid}/yks_kocluk/${safeKocId}`] = null;
            }
        }
        candidateRefs.yksKocluk = JSON.parse(JSON.stringify(currentYks));

        // --- I. ADVANCED GROUPS (İleri Çalışma Grupları) ---
        let currentAdv = {};
        const advList = window.advancedGroupData || window.regularGroupsData || (typeof advancedGroupData !== 'undefined' ? advancedGroupData : []);
        if (Array.isArray(advList)) {
            advList.forEach((ag, idx) => {
                if (ag) {
                    const rawId = ag.id || `adv_${ag.sinif || 'all'}_${idx}`;
                    const safeAgId = encodeFirebaseKey(String(rawId)).replace(/[\/\.\#\$\/\[\]]/g, '_');
                    currentAdv[safeAgId] = ag;
                }
            });
        }

        if (!_lastSavedRefs.advanced_groups || typeof _lastSavedRefs.advanced_groups !== 'object') {
            _lastSavedRefs.advanced_groups = {};
        }

        for (let agId in currentAdv) {
            if (JSON.stringify(currentAdv[agId]) !== JSON.stringify(_lastSavedRefs.advanced_groups[agId])) {
                updates[`app_data/${uid}/advanced_groups/${agId}`] = currentAdv[agId];
            }
        }
        for (let agId in _lastSavedRefs.advanced_groups) {
            if (!currentAdv[agId]) updates[`app_data/${uid}/advanced_groups/${agId}`] = null;
        }
        candidateRefs.advanced_groups = JSON.parse(JSON.stringify(currentAdv));

        // --- J. STUDENT TRACKING (10. Öğrenci Takibi — Maarif SDB, Veli Görüşme, MTSS) ---
        let currentStudentTracking = {};
        const stMap = getStudentTrackingSourceMap();
        Object.entries(stMap).forEach(([rawKey, rec]) => {
            if (!rec || typeof rec !== 'object') return;
            const safeStKey = encodeFirebaseKey(String(rawKey)).replace(/[\/\.\#\$\/\[\]]/g, '_');
            const wire = buildStudentTrackingWireFormat(rec, safeStKey);
            if (!wire) return;
            const hasContent = (
                wire.sdbAssessments.length > 0 ||
                wire.parentMeetings.length > 0 ||
                wire.interventions.length > 0 ||
                wire.teacherPrivateNote.trim() !== ''
            );
            if (hasContent) {
                currentStudentTracking[safeStKey] = wire;
            }
        });

        if (!_lastSavedRefs.student_tracking || typeof _lastSavedRefs.student_tracking !== 'object') {
            _lastSavedRefs.student_tracking = {};
        }

        for (let stKey in currentStudentTracking) {
            if (JSON.stringify(currentStudentTracking[stKey]) !== JSON.stringify(_lastSavedRefs.student_tracking[stKey])) {
                updates[`app_data/${uid}/student_tracking/${stKey}`] = currentStudentTracking[stKey];
            }
        }
        for (let stKey in _lastSavedRefs.student_tracking) {
            if (!currentStudentTracking[stKey]) {
                updates[`app_data/${uid}/student_tracking/${stKey}`] = null;
            }
        }
        candidateRefs.student_tracking = JSON.parse(JSON.stringify(currentStudentTracking));
    }

    // 3. Değişiklikleri Firebase'e Tek Seferde Yaz (Atomik - Fail-Fast Zaman Aşımı Korumalı)
    try {
        const updateCount = Object.keys(updates).length;
        if (uid && window.db && updateCount > 0) {
            // withTimeout ile 7 saniye süre tanınır, aşılırsa reject olur ve catch'e düşer
            await withTimeout(window.db.ref().update(updates), 7000, "Sunucu zaman aşımı (7 sn): Veriler kaydedilemedi");
            console.log(`[Firebase Atomik] ${updateCount} farklı kayıt (delta) başarıyla güncellendi.`);

            // Başarılı yazımda referansları commit et
            if (candidateRefs.students) _lastSavedRefs.students = JSON.parse(JSON.stringify(candidateRefs.students));
            if (candidateRefs.projects) _lastSavedRefs.projects = JSON.parse(JSON.stringify(candidateRefs.projects));
            if (candidateRefs.regular_groups) _lastSavedRefs.regular_groups = JSON.parse(JSON.stringify(candidateRefs.regular_groups));
            if (candidateRefs.exams) _lastSavedRefs.exams = JSON.parse(JSON.stringify(candidateRefs.exams));
            if (candidateRefs.schedule !== null) _lastSavedRefs.schedule = candidateRefs.schedule ? JSON.parse(JSON.stringify(candidateRefs.schedule)) : [];
            if (candidateRefs.tracking) _lastSavedRefs.tracking = JSON.parse(JSON.stringify(candidateRefs.tracking));
            if (candidateRefs.checklists) _lastSavedRefs.checklists = JSON.parse(JSON.stringify(candidateRefs.checklists));
            if (candidateRefs.kocluk) _lastSavedRefs.kocluk = JSON.parse(JSON.stringify(candidateRefs.kocluk));
            if (candidateRefs.yksKocluk) _lastSavedRefs.yksKocluk = JSON.parse(JSON.stringify(candidateRefs.yksKocluk));
            if (candidateRefs.advanced_groups) _lastSavedRefs.advanced_groups = JSON.parse(JSON.stringify(candidateRefs.advanced_groups));
            if (candidateRefs.student_tracking) _lastSavedRefs.student_tracking = JSON.parse(JSON.stringify(candidateRefs.student_tracking));

            setDbSyncStatus('synced', `Realtime DB Güncel (${updateCount} delta)`);
        } else if (uid && window.db) {
            // Fark yok, zaten güncel
            setDbSyncStatus('synced', 'Realtime DB Güncel');
        } else {
            setDbSyncStatus('offline', 'Çevrimdışı / Bağlantı Yok');
        }
    } catch (e) {
        console.error("Realtime DB güncelleme hatası (Fail-Fast):", e);
        // Hata durumunda _lastSavedRefs değiştirilmez!
        setDbSyncStatus('error', 'Kayıt Hatası: ' + (e.message || 'Zaman aşımı'));
        showGlobalToast(`<i class="fas fa-exclamation-triangle"></i> Veri Kaydedilemedi: ${e.message || 'Zaman aşımı'}`, 'error');
        throw e;
    }

    // LocalStorage Yedeği
    saveLocalData();
}

let initialLoadComplete = false;

// UI Aktif mi Kontrolü (Form doldururken tablo renderını engeller)
function isUIActive() {
    const activeModals = ['chart-modal', 'pg-create-modal', 'pg-detail-modal', 'evaluation-modal', 'xp-modal', 'checklist-eval-modal', 'checklist-criteria-modal']
        .some(id => {
            const el = document.getElementById(id);
            return el && (el.style.display === 'block' || el.style.display === 'flex');
        });
    const activeInput = document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName);
    return activeModals || activeInput;
}

// Çalışma Alanını Tamamen Temizleme (Yönetici Modu / Hesap Değişimi)
function clearWorkspaceData() {
    studentData = [];
    window.studentData = [];
    examData = [];
    window.examData = [];
    scheduleData = [];
    window.scheduleData = [];
    trackingData = [];
    window.trackingData = [];
    checklistData = [];
    window.checklistData = [];
    koclukData = [];
    window.koclukData = [];
    yksKoclukData = [];
    window.yksKoclukData = [];
    advancedGroupData = [];
    window.advancedGroupData = [];
    projeGruplariData = [];
    window.projeGruplariData = [];
    groupData = {};
    window.groupData = {};
    window.studentTrackingData = {};
    window._cachedStudentForms = [];

    _lastSavedRefs = {
        students: {},
        projects: {},
        regular_groups: {},
        exams: {},
        schedule: null,
        tracking: {},
        checklists: {},
        kocluk: {},
        yksKocluk: {},
        advanced_groups: {},
        student_tracking: {}
    };

    if (typeof fullUIRender === 'function') fullUIRender();
    if (window.OgrenciTakipUI && typeof window.OgrenciTakipUI.resetCaches === 'function') {
        window.OgrenciTakipUI.resetCaches();
    }
    if (window.SoruTakipUI && typeof window.SoruTakipUI.resetOverviewCache === 'function') {
        window.SoruTakipUI.resetOverviewCache();
    }
    if (typeof renderKoclukModule === 'function') renderKoclukModule();
    if (typeof renderYksKoclukModule === 'function') renderYksKoclukModule();
    if (typeof renderChecklistList === 'function') renderChecklistList();
    if (typeof renderTrackingList === 'function') renderTrackingList();
    if (typeof renderSchedule === 'function') renderSchedule();
    if (typeof pgRenderList === 'function') pgRenderList();
    if (typeof ileriSinifDoldur === 'function') ileriSinifDoldur();
}
window.clearWorkspaceData = clearWorkspaceData;

// Ana Veri Yükleme (Doğrudan Sunucudan Okuma - Fail-Fast Modeli)
async function loadFromLocalStorage(uidOverride = null) {
    try {
        if (!window.db) throw new Error("Firebase bağlantısı yok");
        const currentUser = firebase.auth().currentUser;
        if (!currentUser) return;

        const isUserAdmin = (currentUser.email && currentUser.email.toLowerCase().trim() === 'mremzi@gmail.com') || window.isAdminUser;
        const targetUid = uidOverride || window.activeWorkspaceUid || (!isUserAdmin ? currentUser.uid : null);

        // Eğer yönetici ise ve henüz bir öğretmen seçilmemişse yöneticinin hesabında veri TUTMA / YÜKLEME!
        if (!targetUid) {
            console.log("[Yönetici Modu] Yönetici kendi hesabında kişisel veri tutmaz. Temiz çalışma alanı sağlandı.");
            clearWorkspaceData();
            detachListeners();
            setDbSyncStatus('synced', '👑 Yönetici Modu (Öğretmen hesabı seçin)');
            return;
        }

        const uid = targetUid;

        // 0. Bağlantı Ön Kontrolü: Çevrimdışı iken sunucuya gitmeyi denemeden fail-fast fırlat
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
            throw new Error("İnternet bağlantısı yok.");
        }

        // Firebase ilk bağlantı el sıkışmasını bekle (en fazla 2.5 sn - sayfa açılışındaki yarış durumunu çözer)
        if (window.isFirebaseConnected !== true) {
            await waitForFirebaseConnection(2500);
        }

        if (typeof navigator !== 'undefined' && !navigator.onLine) {
            throw new Error("İnternet bağlantısı yok.");
        }

        setDbSyncStatus('saving', 'Canlı veriler sunucudan çekiliyor...');
        console.log(`[Veri] Doğrudan uzak sunucudan (Firebase RTDB - app_data/${uid}) veri çekiliyor...`);

        // 1. Öğrencileri Doğrudan Sunucudan Çek (7 sn zaman aşımı wrapper)
        let studentsFound = false;
        const snap = await withTimeout(
            window.db.ref().child('app_data/' + uid + '/students').once('value'),
            7000,
            "Öğrenci verisi sunucudan çekilemedi (Zaman Aşımı)"
        );

        if (snap.exists()) {
            const val = snap.val();
            let loadedStudents = [];
            let normalizedRefs = {};
            if (Array.isArray(val)) {
                loadedStudents = val.filter(Boolean);
                loadedStudents.forEach((s, idx) => {
                    const safeKey = s.no ? String(s.no).replace(/[\/\.\#\$\/\[\]]/g, '_') : ('st_' + idx);
                    normalizedRefs[safeKey] = s;
                });
            } else if (typeof val === 'object' && val !== null) {
                loadedStudents = Object.values(val);
                normalizedRefs = val;
            }
            if (loadedStudents.length > 0) {
                studentData = loadedStudents;
                _lastSavedRefs.students = JSON.parse(JSON.stringify(normalizedRefs));
                studentsFound = true;
                fullUIRender();
            }
        }

        // Eğer Firebase'de öğrenci yoksa boş başlat; YEREL VERİYİ SUNUCUYA OTOMATİK EŞİTLEME!
        if (!studentsFound) {
            studentData = [];
            _lastSavedRefs.students = {};
            fullUIRender();
        }

        // 2. Ödev & Proje Takip (Tracking) Doğrudan Sunucudan Çek (7 sn zaman aşımı wrapper)
        let trackingFound = false;
        const migrationDoneKey = 'tracking_migration_done_' + uid;
        const alreadyMigrated = localStorage.getItem(migrationDoneKey) === 'true';

        try {
            const trackSnap = await withTimeout(
                window.db.ref('app_data/' + uid + '/tracking').once('value'),
                7000,
                "Takip verisi sunucudan çekilemedi (Zaman Aşımı)"
            );
            if (trackSnap.exists()) {
                const trackVal = trackSnap.val();
                let normalizedList = [];
                let normalizedRefs = {};

                if (trackVal && typeof trackVal === 'object') {
                    const entries = Array.isArray(trackVal)
                        ? trackVal.map((v, i) => [String(i), v]).filter(([_, v]) => Boolean(v))
                        : Object.entries(trackVal);

                    entries.forEach(([fbKey, item]) => {
                        if (item) {
                            const trackId = item.id ? String(item.id) : ('trk_' + fbKey);
                            const safeTrackId = encodeFirebaseKey(fbKey).replace(/[\/\.\#\$\/\[\]]/g, '_');
                            item.id = trackId;
                            item.firebaseKey = safeTrackId;

                            // Diff motoru için wire-format referansını in-place çözmeden önce standartlaştır
                            normalizedRefs[safeTrackId] = buildTrackingWireFormat(item, safeTrackId);

                            const decodedSubmissions = {};
                            if (item.submissions && typeof item.submissions === 'object') {
                                for (let k in item.submissions) {
                                    decodedSubmissions[decodeFirebaseKey(k)] = item.submissions[k];
                                }
                            }
                            item.submissions = decodedSubmissions;
                            normalizedList.push(item);
                        }
                    });
                }

                // Tekrarlanan ödevleri engelle (Deduplication)
                const seenTrackKeys = new Set();
                const cleanTrackingList = [];
                normalizedList.forEach(item => {
                    const uniqueKey = String(item.id || item.firebaseKey || `${item.title}_${item.sinif}_${item.date}`);
                    if (!seenTrackKeys.has(uniqueKey)) {
                        seenTrackKeys.add(uniqueKey);
                        cleanTrackingList.push(item);
                    }
                });

                trackingData = cleanTrackingList;
                window.trackingData = cleanTrackingList;
                _lastSavedRefs.tracking = JSON.parse(JSON.stringify(normalizedRefs));
                trackingFound = true;
                localStorage.setItem(migrationDoneKey, 'true');
                renderTrackingList();
            }
        } catch (e) {
            console.warn("Firebase tracking doğrudan yükleme hatası:", e);
        }


        // Eğer Firebase'de hiç tracking yoksa boş başlat; YEREL VERİYİ OTOMATİK İTME!
        if (!trackingFound) {
            trackingData = [];
            _lastSavedRefs.tracking = {};
            renderTrackingList();
        }

        // 3. Çizelgeler (Checklists) Doğrudan Sunucudan Çek (7 sn zaman aşımı wrapper)
        let checklistsFound = false;
        try {
            const chkSnap = await withTimeout(
                window.db.ref('app_data/' + uid + '/checklists').once('value'),
                7000,
                "Çizelge verisi sunucudan çekilemedi (Zaman Aşımı)"
            );
            if (chkSnap.exists()) {
                const chkVal = chkSnap.val();
                let normalizedList = [];
                let normalizedRefs = {};
                if (chkVal && typeof chkVal === 'object') {
                    const entries = Array.isArray(chkVal)
                        ? chkVal.map((v, i) => [String(i), v]).filter(([_, v]) => Boolean(v))
                        : Object.entries(chkVal);

                    entries.forEach(([fbKey, item]) => {
                        if (item) {
                            const chkId = item.id ? String(item.id) : ('chk_' + fbKey);
                            const safeChkId = encodeFirebaseKey(fbKey).replace(/[\/\.\#\$\/\[\]]/g, '_');
                            item.id = chkId;
                            item.firebaseKey = safeChkId;

                            // Diff motoru için wire-format referansını in-place çözmeden önce standartlaştır
                            normalizedRefs[safeChkId] = buildChecklistWireFormat(item, safeChkId);

                            const decodedEvaluations = {};
                            if (item.evaluations && typeof item.evaluations === 'object') {
                                for (let k in item.evaluations) {
                                    decodedEvaluations[decodeFirebaseKey(k)] = item.evaluations[k];
                                }
                            }
                            item.evaluations = decodedEvaluations;

                            // Kriter ve simge dizilerini garantiye al (Firebase nesne dönüşümü koruması)
                            if (item.criteria && typeof item.criteria === 'object' && !Array.isArray(item.criteria)) {
                                item.criteria = Object.values(item.criteria);
                            }
                            if (!Array.isArray(item.criteria)) item.criteria = [];

                            if (item.customSymbols && typeof item.customSymbols === 'object' && !Array.isArray(item.customSymbols)) {
                                item.customSymbols = Object.values(item.customSymbols);
                            }

                            normalizedList.push(item);
                        }
                    });
                }
                checklistData = normalizedList;
                window.checklistData = normalizedList;
                _lastSavedRefs.checklists = JSON.parse(JSON.stringify(normalizedRefs));
                checklistsFound = true;
                if (typeof renderChecklistList === 'function') renderChecklistList();
            }
        } catch (e) {
            console.warn("Firebase checklists doğrudan yükleme hatası:", e);
        }

        // Eğer Firebase'de çizelge yoksa boş başlat; YEREL VERİYİ OTOMATİK İTME!
        if (!checklistsFound) {
            checklistData = [];
            window.checklistData = [];
            _lastSavedRefs.checklists = {};
            if (typeof renderChecklistList === 'function') renderChecklistList();
        }

        // 3.5. LGS Koçluk Verilerini Doğrudan Sunucudan Çek
        let koclukFound = false;
        try {
            const kocSnap = await withTimeout(
                window.db.ref('app_data/' + uid + '/kocluk').once('value'),
                7000,
                "Koçluk verisi sunucudan çekilemedi (Zaman Aşımı)"
            );
            if (kocSnap.exists()) {
                const kocVal = kocSnap.val();
                let normalizedList = [];
                let normalizedRefs = {};
                if (kocVal && typeof kocVal === 'object') {
                    const entries = Array.isArray(kocVal)
                        ? kocVal.map((v, i) => [String(i), v]).filter(([_, v]) => Boolean(v))
                        : Object.entries(kocVal);

                    entries.forEach(([fbKey, item]) => {
                        if (item) {
                            const kocId = item.id ? String(item.id) : ('koc_' + fbKey);
                            const safeKocId = encodeFirebaseKey(fbKey).replace(/[\/\.\#\$\/\[\]]/g, '_');
                            item.id = kocId;
                            item.firebaseKey = safeKocId;
                            normalizedList.push(item);
                            normalizedRefs[safeKocId] = item;
                        }
                    });
                }
                koclukData = normalizedList;
                window.koclukData = normalizedList;
                _lastSavedRefs.kocluk = JSON.parse(JSON.stringify(normalizedRefs));
                koclukFound = true;
                if (typeof renderKoclukModule === 'function') renderKoclukModule();
            }
        } catch (e) {
            console.warn("Firebase kocluk doğrudan yükleme hatası:", e);
        }

        if (!koclukFound) {
            // LocalStorage'da önceden saklanan koçluk yedeğini kontrol et (offline/yenileme kurtarma)
            let localKocluk = [];
            try {
                const userKey = uid ? `${STORAGE_KEY}_${uid}` : STORAGE_KEY;
                const cachedRaw = localStorage.getItem(userKey) || localStorage.getItem(STORAGE_KEY);
                if (cachedRaw) {
                    const parsed = JSON.parse(cachedRaw);
                    if (Array.isArray(parsed.kocluk) && parsed.kocluk.length > 0) {
                        localKocluk = parsed.kocluk;
                    }
                }
            } catch (err) { }

            if (localKocluk.length > 0) {
                console.log("[Koçluk Kurtarma] Firebase verisi henüz hazır değil, yerel önbellekteki " + localKocluk.length + " öğrenci geri yüklendi.");
                koclukData = localKocluk;
                window.koclukData = localKocluk;
                _lastSavedRefs.kocluk = {};
                koclukFound = true;
                if (typeof renderKoclukModule === 'function') renderKoclukModule();
                // Sunucuya aktar
                saveData(true);
            } else {
                const emptyKoc = [];
                koclukData = emptyKoc;
                window.koclukData = emptyKoc;
                _lastSavedRefs.kocluk = {};
                if (typeof renderKoclukModule === 'function') renderKoclukModule();
            }
        }

        // 3.6. YKS Koçluk Verilerini (12. Sınıf TYT-AYT) Doğrudan Sunucudan Çek
        let yksFound = false;
        try {
            const yksSnap = await withTimeout(
                window.db.ref('app_data/' + uid + '/yks_kocluk').once('value'),
                7000,
                "YKS Koçluk verisi sunucudan çekilemedi (Zaman Aşımı)"
            );
            if (yksSnap.exists()) {
                const yksVal = yksSnap.val();
                let normalizedList = [];
                let normalizedRefs = {};
                if (yksVal && typeof yksVal === 'object') {
                    const entries = Array.isArray(yksVal)
                        ? yksVal.map((v, i) => [String(i), v]).filter(([_, v]) => Boolean(v))
                        : Object.entries(yksVal);

                    entries.forEach(([fbKey, item]) => {
                        if (item) {
                            const kocId = item.id ? String(item.id) : ('yks_' + fbKey);
                            const safeKocId = encodeFirebaseKey(fbKey).replace(/[\/\.\#\$\/\[\]]/g, '_');
                            item.id = kocId;
                            item.firebaseKey = safeKocId;
                            normalizedList.push(item);
                            normalizedRefs[safeKocId] = item;
                        }
                    });
                }
                yksKoclukData = normalizedList;
                window.yksKoclukData = normalizedList;
                _lastSavedRefs.yksKocluk = JSON.parse(JSON.stringify(normalizedRefs));
                yksFound = true;
                if (typeof renderYksKoclukModule === 'function') renderYksKoclukModule();
            }
        } catch (e) {
            console.warn("Firebase yks_kocluk doğrudan yükleme hatası:", e);
        }

        if (!yksFound) {
            // LocalStorage'da YKS yedeğini kontrol et
            let localYks = [];
            try {
                const userKey = uid ? `${STORAGE_KEY}_${uid}` : STORAGE_KEY;
                const cachedRaw = localStorage.getItem(userKey) || localStorage.getItem(STORAGE_KEY);
                if (cachedRaw) {
                    const parsed = JSON.parse(cachedRaw);
                    if (Array.isArray(parsed.yksKocluk) && parsed.yksKocluk.length > 0) {
                        localYks = parsed.yksKocluk;
                    }
                }
            } catch (err) { }

            if (localYks.length > 0) {
                console.log("[YKS Koçluk Kurtarma] Firebase verisi hazır değil, yerel önbellekteki " + localYks.length + " öğrenci geri yüklendi.");
                yksKoclukData = localYks;
                window.yksKoclukData = localYks;
                _lastSavedRefs.yksKocluk = {};
                yksFound = true;
                if (typeof renderYksKoclukModule === 'function') renderYksKoclukModule();
                saveData(true);
            } else {
                const emptyYks = [];
                yksKoclukData = emptyYks;
                window.yksKoclukData = emptyYks;
                _lastSavedRefs.yksKocluk = {};
                if (typeof renderYksKoclukModule === 'function') renderYksKoclukModule();
            }
        }

        // 3.7. Öğrenci Takibi (Maarif SDB, Veli Görüşme, MTSS) Verilerini Doğrudan Sunucudan Çek
        let stTrackingFound = false;
        try {
            const stSnap = await withTimeout(
                window.db.ref('app_data/' + uid + '/student_tracking').once('value'),
                7000,
                "Öğrenci Takibi verisi sunucudan çekilemedi (Zaman Aşımı)"
            );
            if (stSnap.exists()) {
                const stVal = stSnap.val();
                const normalizedMap = {};
                if (stVal && typeof stVal === 'object') {
                    Object.entries(stVal).forEach(([fbKey, rec]) => {
                        if (rec && typeof rec === 'object') {
                            const safeKey = encodeFirebaseKey(fbKey).replace(/[\/\.\#\$\/\[\]]/g, '_');
                            normalizedMap[safeKey] = buildStudentTrackingWireFormat(rec, safeKey);
                        }
                    });
                }
                window.studentTrackingData = normalizedMap;
                _lastSavedRefs.student_tracking = JSON.parse(JSON.stringify(normalizedMap));
                stTrackingFound = true;
            }
        } catch (e) {
            console.warn("Firebase student_tracking doğrudan yükleme hatası:", e);
        }

        if (!stTrackingFound) {
            let localStMap = {};
            try {
                const userKey = uid ? `${STORAGE_KEY}_${uid}` : STORAGE_KEY;
                const cachedRaw = localStorage.getItem(userKey) || localStorage.getItem(STORAGE_KEY);
                if (cachedRaw) {
                    const parsed = JSON.parse(cachedRaw);
                    if (parsed.studentTracking && typeof parsed.studentTracking === 'object' && !Array.isArray(parsed.studentTracking)) {
                        localStMap = parsed.studentTracking;
                    }
                }
            } catch (_) { }
            window.studentTrackingData = localStMap;
            _lastSavedRefs.student_tracking = {};
        }

        // 4. Canlı dinleyicileri bağla
        attachListeners(uid);

        initialLoadComplete = true;
        window._isFallbackActive = false;
        setDbSyncStatus('synced', 'Canlı Veriler Yüklendi');

        // Soru takip modülü entegrasyonu
        listenToStudentForms();

    } catch (e) {
        console.error("Yükleme hatası (Fail-Fast):", e);
        setDbSyncStatus('error', 'Veri Çekme Hatası: ' + (e.message || 'Sunucuya ulaşılamadı'));
        showGlobalToast('<i class="fas fa-plug-circle-xmark"></i> Canlı veri yüklenemedi: ' + (e.message || 'Sunucu yanıt vermedi'), 'error');
        // Kullanıcıya çevrimdışı uyarısı ver ve sadece salt-okunur yerel yedeği göster
        window._isFallbackActive = true;
        loadLocalFallback();
    }
}

let _activeDbListeners = [];

function detachListeners() {
    if (_activeDbListeners && _activeDbListeners.length > 0) {
        _activeDbListeners.forEach(ref => {
            try {
                if (ref && typeof ref.off === 'function') {
                    ref.off();
                }
            } catch (e) {
                console.warn("[Firebase RTDB] Dinleyici kapatma hatası:", e);
            }
        });
        _activeDbListeners = [];
    }
    if (window._studentFormsRef) {
        try { window._studentFormsRef.off(); } catch (e) { }
        window._studentFormsRef = null;
    }
    if (window._pgFormsRef) {
        try { window._pgFormsRef.off(); } catch (e) { }
        window._pgFormsRef = null;
    }
}
window.detachListeners = detachListeners;

function attachListeners(uid) {
    detachListeners();
    const db = window.db;
    if (!db || !uid) return;

    // --- STUDENTS ---
    const studentsRef = db.ref(`app_data/${uid}/students`);
    _activeDbListeners.push(studentsRef);

    studentsRef.on('child_changed', snap => {
        const student = snap.val();
        if (!student) return;
        const targetNo = String(student.no || snap.key);
        const idx = studentData.findIndex(s => String(s.no) === targetNo);
        if (idx > -1) {
            studentData[idx] = student;
        } else {
            studentData.push(student);
        }
        _lastSavedRefs.students[snap.key] = JSON.parse(JSON.stringify(student));
        if (!isUIActive()) {
            renderStudentTable();
            if (typeof updateStudentPickers === 'function') updateStudentPickers();
        }
    });

    studentsRef.on('child_added', snap => {
        const student = snap.val();
        if (!student) return;
        const targetNo = String(student.no || snap.key);
        const exists = studentData.some(s => String(s.no) === targetNo);
        if (!exists) {
            studentData.push(student);
            _lastSavedRefs.students[snap.key] = JSON.parse(JSON.stringify(student));
            if (!isUIActive() && initialLoadComplete) {
                renderStudentTable();
                if (typeof syncStudentsWithTracking === 'function') syncStudentsWithTracking();
                if (typeof renderTrackingList === 'function') renderTrackingList();
            }
        }
    });

    studentsRef.on('child_removed', snap => {
        const key = snap.key;
        const student = snap.val();
        const targetNo = (student && student.no) ? String(student.no) : String(key);

        // Key migration koruması: Eğer öğrenci hala geçerli bir no ile listede/referansta varsa silme
        const stillInRefs = Object.values(_lastSavedRefs.students || {}).some(s => s && String(s.no) === targetNo);
        if (!stillInRefs) {
            studentData = studentData.filter(s => String(s.no) !== targetNo);
            delete _lastSavedRefs.students[key];
            if (!isUIActive()) {
                renderStudentTable();
                if (typeof syncStudentsWithTracking === 'function') syncStudentsWithTracking();
                if (typeof renderTrackingList === 'function') renderTrackingList();
            }
        }
    });

    // Diğer koleksiyonlar genellikle çok büyük olmadığı için on('value') ile kolayca dinlenebilir
    const projectsRef = db.ref(`app_data/${uid}/projects`);
    _activeDbListeners.push(projectsRef);
    projectsRef.on('value', snap => {
        const val = snap.val() || {};
        const projects = Object.values(val).map((p, idx) => {
            const rawMembers = Array.isArray(p.members) && p.members.length ? p.members : (Array.isArray(p.uyeler) ? p.uyeler : []);
            const pType = p.type || p.grupTipi || 'tasarim';
            const pTitle = p.title || p.projeAdi || ('Proje Takımı ' + (idx + 1));
            return {
                ...p,
                id: String(p.id || ('proj_' + idx)),
                title: pTitle,
                projeAdi: pTitle,
                type: pType,
                grupTipi: pType,
                members: rawMembers,
                uyeler: rawMembers,
                asamalar: Array.isArray(p.asamalar) ? p.asamalar : [],
                odevLinks: Array.isArray(p.odevLinks) ? p.odevLinks : [],
                mesajlar: Array.isArray(p.mesajlar) ? p.mesajlar : []
            };
        });
        if (typeof projeGruplariData !== 'undefined') projeGruplariData = projects;
        window.projeGruplariData = projects;
        window.projectGroupsData = projects;
        _lastSavedRefs.projects = JSON.parse(JSON.stringify(val));
        if (typeof pgFillSinifDropdowns === 'function') pgFillSinifDropdowns();
        // initialLoadComplete kontrolü kaldırıldı - veri hazır olunca her zaman render et (modal kapalıysa)
        if (!isUIActive() && typeof pgRenderList === 'function') {
            pgRenderList();
            if (typeof pgUpdateTypeCounts === 'function') pgUpdateTypeCounts();
        }
    });

    const advGroupsRef = db.ref(`app_data/${uid}/advanced_groups`);
    _activeDbListeners.push(advGroupsRef);
    advGroupsRef.on('value', snap => {
        const val = snap.val() || {};
        const rawList = Object.values(val);
        // Modern nesne şemasını koru, eski dizi formatı varsa geriye dönük destekle
        const advList = rawList.map((g, idx) => {
            if (!g) return null;
            if (typeof g === 'object' && (g.grupAdi || g.ogrenciler || g.tierKey || g.seviye || g.istasyonTipi)) {
                const ogrs = Array.isArray(g.ogrenciler) ? g.ogrenciler : (Array.isArray(g.members) ? g.members : (Array.isArray(g.uyeler) ? g.uyeler : []));
                return {
                    ...g,
                    id: g.id || ('adv_grp_' + idx),
                    ogrenciler: ogrs,
                    members: ogrs,
                    gorevler: Array.isArray(g.gorevler) ? g.gorevler : []
                };
            }
            if (Array.isArray(g)) {
                const first = g[0] || {};
                return {
                    id: 'adv_grp_' + Date.now() + '_' + idx,
                    sinif: first.sinif || 'Genel',
                    grupAdi: `🚀 İleri Çalışma Grubu ${idx + 1}`,
                    seviye: 'Temel Kavrama Grubu',
                    tierKey: 'temel',
                    odakKonu: 'Müfredat kazanımlarının pekiştirilmesi',
                    istasyonTipi: 'Problem Çözüm İstasyonu',
                    bloomSeviyesi: 'Uygulama & Çözümleme',
                    ogrenciler: g.map(o => ({
                        id: o.id || o.no || '',
                        no: o.no || '',
                        adSoyad: o.adSoyad || o.name || 'Öğrenci',
                        sinif: o.sinif || first.sinif || '',
                        score: Number(o._skor || o.score || 75),
                        vak: o.vak || 'Görsel'
                    })),
                    gorevler: [
                        { id: 't1_' + idx, baslik: 'İstasyon Giriş Analizi', durum: 'tamamlandi' },
                        { id: 't2_' + idx, baslik: 'ZPD Derinleşme Etkinliği', durum: 'bekliyor' }
                    ]
                };
            }
            if (g && Array.isArray(g.members)) {
                return {
                    ...g,
                    ogrenciler: g.members,
                    gorevler: Array.isArray(g.gorevler) ? g.gorevler : []
                };
            }
            return null;
        }).filter(Boolean);

        if (typeof advancedGroupData !== 'undefined') advancedGroupData = advList;
        window.advancedGroupData = advList;
        window.regularGroupsData = advList;
        _lastSavedRefs.advanced_groups = JSON.parse(JSON.stringify(val));
        if (!isUIActive()) {
            if (typeof renderIleriGruplarModule === 'function') {
                renderIleriGruplarModule(advList);
            } else if (typeof ileriGrupRenderExisting === 'function') {
                ileriGrupRenderExisting();
            }
        }
    });

    const regGroupsRef = db.ref(`app_data/${uid}/regular_groups`);
    _activeDbListeners.push(regGroupsRef);
    regGroupsRef.on('value', snap => {
        const val = snap.val() || {};
        let reconstructed = {};
        Object.values(val).forEach(g => {
            if (g.sinif) {
                const safeClass = g.sinif.replace(/\//g, '_');
                if (!reconstructed[safeClass]) reconstructed[safeClass] = [];
                reconstructed[safeClass].push(g);
                if (safeClass !== g.sinif) {
                    reconstructed[g.sinif] = reconstructed[safeClass];
                }
            }
        });
        groupData = reconstructed;
        _lastSavedRefs.regular_groups = JSON.parse(JSON.stringify(val));

        if (!isUIActive() && initialLoadComplete) {
            const selectedClass = document.getElementById('class-filter') ? document.getElementById('class-filter').value : '';
            if (selectedClass) loadClassGroups(selectedClass);
        }
    });

    const examsRef = db.ref(`app_data/${uid}/exams`);
    _activeDbListeners.push(examsRef);
    examsRef.on('value', snap => {
        const val = snap.val() || {};
        examData = Object.values(val);
        _lastSavedRefs.exams = JSON.parse(JSON.stringify(val));
        if (!isUIActive() && initialLoadComplete) renderExams();
    });

    const scheduleRef = db.ref(`app_data/${uid}/schedule`);
    _activeDbListeners.push(scheduleRef);
    scheduleRef.on('value', snap => {
        scheduleData = snap.val() || [];
        _lastSavedRefs.schedule = JSON.parse(JSON.stringify(scheduleData));
        if (!isUIActive() && initialLoadComplete) renderSchedule();
    });

    const trackingRef = db.ref(`app_data/${uid}/tracking`);
    _activeDbListeners.push(trackingRef);
    trackingRef.on('value', snap => {
        const val = snap.val();
        if (val && typeof val === 'object') {
            const entries = Array.isArray(val)
                ? val.map((v, i) => [String(i), v]).filter(([_, v]) => Boolean(v))
                : Object.entries(val);

            let normalizedList = [];
            let normalizedRefs = {};
            entries.forEach(([fbKey, item]) => {
                if (item) {
                    const trackId = item.id ? String(item.id) : ('trk_' + fbKey);
                    const safeTrackId = encodeFirebaseKey(fbKey).replace(/[\/\.\#\$\/\[\]]/g, '_');
                    item.id = trackId;
                    item.firebaseKey = safeTrackId;

                    // Diff motoru için wire-format referansını in-place çözmeden önce standartlaştır
                    normalizedRefs[safeTrackId] = buildTrackingWireFormat(item, safeTrackId);

                    const decodedSubmissions = {};
                    if (item.submissions && typeof item.submissions === 'object') {
                        for (let k in item.submissions) {
                            decodedSubmissions[decodeFirebaseKey(k)] = item.submissions[k];
                        }
                    }
                    item.submissions = decodedSubmissions;
                    normalizedList.push(item);
                }
            });
            trackingData = normalizedList;
            window.trackingData = normalizedList;
            _lastSavedRefs.tracking = JSON.parse(JSON.stringify(normalizedRefs));
        } else {
            if (initialLoadComplete) {
                trackingData = [];
                window.trackingData = [];
                _lastSavedRefs.tracking = {};
            }
        }
        if (!isUIActive() && initialLoadComplete) renderTrackingList();
    });

    // Checklists (Öğretmen Takip ve Kontrol Çizelgeleri) Dinleyicisi
    const checklistsRef = db.ref(`app_data/${uid}/checklists`);
    _activeDbListeners.push(checklistsRef);
    checklistsRef.on('value', snap => {
        const val = snap.val();
        if (val) {
            let entries = Object.entries(val);
            let normalizedList = [];
            let normalizedRefs = {};
            entries.forEach(([fbKey, item]) => {
                if (item) {
                    const chkId = item.id ? String(item.id) : ('chk_' + fbKey);
                    const safeChkId = encodeFirebaseKey(fbKey).replace(/[\/\.\#\$\/\[\]]/g, '_');
                    item.id = chkId;
                    item.firebaseKey = safeChkId;

                    // Diff motoru için wire-format referansını in-place çözmeden önce standartlaştır
                    normalizedRefs[safeChkId] = buildChecklistWireFormat(item, safeChkId);

                    const decodedEvaluations = {};
                    if (item.evaluations && typeof item.evaluations === 'object') {
                        for (let k in item.evaluations) {
                            decodedEvaluations[decodeFirebaseKey(k)] = item.evaluations[k];
                        }
                    }
                    item.evaluations = decodedEvaluations;

                    // Kriter ve simge dizilerini garantiye al (Firebase nesne dönüşümü koruması)
                    if (item.criteria && typeof item.criteria === 'object' && !Array.isArray(item.criteria)) {
                        item.criteria = Object.values(item.criteria);
                    }
                    if (!Array.isArray(item.criteria)) item.criteria = [];

                    if (item.customSymbols && typeof item.customSymbols === 'object' && !Array.isArray(item.customSymbols)) {
                        item.customSymbols = Object.values(item.customSymbols);
                    }

                    normalizedList.push(item);
                }
            });
            checklistData = normalizedList;
            window.checklistData = normalizedList;
            _lastSavedRefs.checklists = JSON.parse(JSON.stringify(normalizedRefs));
        } else {
            if (initialLoadComplete) {
                checklistData = [];
                window.checklistData = [];
                _lastSavedRefs.checklists = {};
            }
        }
        if (!isUIActive() && initialLoadComplete && typeof renderChecklistList === 'function') {
            renderChecklistList();
        }
    });

    // LGS Koçluk & Mentorluk Dinleyicisi
    const koclukRef = db.ref(`app_data/${uid}/kocluk`);
    _activeDbListeners.push(koclukRef);
    koclukRef.on('value', snap => {
        const val = snap.val();
        if (val) {
            let entries = Object.entries(val);
            let normalizedList = [];
            let normalizedRefs = {};
            entries.forEach(([fbKey, item]) => {
                if (item) {
                    const kocId = item.id ? String(item.id) : ('koc_' + fbKey);
                    const safeKocId = encodeFirebaseKey(fbKey).replace(/[\/\.\#\$\/\[\]]/g, '_');
                    item.id = kocId;
                    item.firebaseKey = safeKocId;
                    normalizedList.push(item);
                    normalizedRefs[safeKocId] = item;
                }
            });
            koclukData = normalizedList;
            window.koclukData = normalizedList;
            _lastSavedRefs.kocluk = JSON.parse(JSON.stringify(normalizedRefs));
        } else {
            if (initialLoadComplete) {
                // Eğer yerel bellekte henüz sunucuya gitmekte olan veri varsa ezme
                if (!window.koclukData || window.koclukData.length === 0) {
                    const emptyKoc = [];
                    koclukData = emptyKoc;
                    window.koclukData = emptyKoc;
                    _lastSavedRefs.kocluk = {};
                }
            }
        }
        if (!isUIActive() && initialLoadComplete && typeof renderKoclukModule === 'function') {
            renderKoclukModule();
        }
    });

    // 12. Sınıf YKS Koçluk Dinleyicisi
    const yksKoclukRef = db.ref(`app_data/${uid}/yks_kocluk`);
    _activeDbListeners.push(yksKoclukRef);
    yksKoclukRef.on('value', snap => {
        const val = snap.val();
        if (val) {
            let entries = Object.entries(val);
            let normalizedList = [];
            let normalizedRefs = {};
            entries.forEach(([fbKey, item]) => {
                if (item) {
                    const kocId = item.id ? String(item.id) : ('yks_' + fbKey);
                    const safeKocId = encodeFirebaseKey(fbKey).replace(/[\/\.\#\$\/\[\]]/g, '_');
                    item.id = kocId;
                    item.firebaseKey = safeKocId;
                    normalizedList.push(item);
                    normalizedRefs[safeKocId] = item;
                }
            });
            yksKoclukData = normalizedList;
            window.yksKoclukData = normalizedList;
            _lastSavedRefs.yksKocluk = JSON.parse(JSON.stringify(normalizedRefs));
        } else {
            if (initialLoadComplete) {
                if (!window.yksKoclukData || window.yksKoclukData.length === 0) {
                    const emptyYks = [];
                    yksKoclukData = emptyYks;
                    window.yksKoclukData = emptyYks;
                    _lastSavedRefs.yksKocluk = {};
                }
            }
        }
        if (!isUIActive() && initialLoadComplete && typeof renderYksKoclukModule === 'function') {
            renderYksKoclukModule();
        }
    });

    // 10. Öğrenci Takibi (Maarif SDB, Veli Görüşme, MTSS) Canlı Dinleyicisi
    const stTrackingRef = db.ref(`app_data/${uid}/student_tracking`);
    _activeDbListeners.push(stTrackingRef);
    stTrackingRef.on('value', snap => {
        const val = snap.val();
        if (val && typeof val === 'object') {
            const normalizedMap = {};
            Object.entries(val).forEach(([fbKey, rec]) => {
                if (rec && typeof rec === 'object') {
                    const safeKey = encodeFirebaseKey(fbKey).replace(/[\/\.\#\$\/\[\]]/g, '_');
                    normalizedMap[safeKey] = buildStudentTrackingWireFormat(rec, safeKey);
                }
            });
            window.studentTrackingData = normalizedMap;
            _lastSavedRefs.student_tracking = JSON.parse(JSON.stringify(normalizedMap));
        } else if (initialLoadComplete) {
            window.studentTrackingData = {};
            _lastSavedRefs.student_tracking = {};
        }
        if (!isUIActive() && initialLoadComplete && window.OgrenciTakipUI && typeof window.OgrenciTakipUI.refreshIfActive === 'function') {
            window.OgrenciTakipUI.refreshIfActive();
        }
    });
}

function fullUIRender() {
    renderStudentTable();
    renderSchedule();
    renderTrackingList();
    if (typeof updateChecklistClassContainer === 'function') updateChecklistClassContainer();
    if (typeof renderChecklistList === 'function') renderChecklistList();
    if (typeof renderKoclukModule === 'function') renderKoclukModule();
    if (typeof renderYksKoclukModule === 'function') renderYksKoclukModule();
    renderExams();
    updateClassDropdown();
    if (typeof ileriSinifDoldur === 'function') ileriSinifDoldur();
    if (typeof ileriGrupRenderExisting === 'function') ileriGrupRenderExisting();
    const selectedClass = document.getElementById('class-filter') ? document.getElementById('class-filter').value : '';
    if (selectedClass) {
        loadClassGroups(selectedClass);
        if (typeof updateStudentPickers === 'function') updateStudentPickers();
    }
    if (typeof pgFillSinifDropdowns === 'function') pgFillSinifDropdowns();
    if (typeof pgRenderList === 'function') pgRenderList();
    if (typeof pgUpdateTypeCounts === 'function') pgUpdateTypeCounts();
    if (window.SoruTakipUI) {
        if (typeof window.SoruTakipUI.populateClassDropdown === 'function') {
            window.SoruTakipUI.populateClassDropdown();
        }
        if (typeof window.SoruTakipUI.populateStudentDropdown === 'function') {
            window.SoruTakipUI.populateStudentDropdown();
        }
    }
    if (window.OgrenciTakipUI && typeof window.OgrenciTakipUI.refreshIfActive === 'function') {
        window.OgrenciTakipUI.refreshIfActive();
    }
}

async function loadLocalFallback() {
    setDbSyncStatus('offline', 'Çevrimdışı (Yerel Salt Okunur Önbellek)');
    window._isFallbackActive = true;
    const currentUser = (typeof firebase !== 'undefined' && firebase.auth) ? firebase.auth().currentUser : null;
    const uid = currentUser?.uid || '';
    const userKey = uid ? `${STORAGE_KEY}_${uid}` : STORAGE_KEY;
    const savedData = localStorage.getItem(userKey) || localStorage.getItem(STORAGE_KEY);
    if (savedData) {
        try {
            const p = JSON.parse(savedData);
            studentData = p.students || [];
            window.studentData = studentData;
            if (typeof advancedGroupData !== 'undefined') {
                advancedGroupData = p.advancedGroups || [];
            }
            window.advancedGroupData = p.advancedGroups || [];
            if (typeof projeGruplariData !== 'undefined') {
                projeGruplariData = p.projects || p.projeGruplari || [];
            }
            window.projeGruplariData = p.projects || p.projeGruplari || [];
            groupData = p.groups || {};
            window.groupData = groupData;
            scheduleData = p.schedule || [];
            window.scheduleData = scheduleData;
            trackingData = p.tracking || [];
            window.trackingData = trackingData;
            checklistData = p.checklists || [];
            window.checklistData = checklistData;
            koclukData = p.kocluk || [];
            window.koclukData = koclukData;
            examData = p.exams || [];
            window.examData = examData;
            window.studentTrackingData = (p.studentTracking && typeof p.studentTracking === 'object' && !Array.isArray(p.studentTracking))
                ? p.studentTracking
                : {};
            fullUIRender();
        } catch (e) {
            console.error("[Fallback] Yerel önbellek yükleme hatası:", e);
        }
    }
}

// Soru takip modülü form dinleyicisi
function listenToStudentForms() {
    const listContainer = document.getElementById('student-forms-list');
    if (!listContainer || !window.db) return;

    // Önceki dinleyiciyi kapat (bellek sızıntısını ve çift tetiklemeyi önle)
    if (window._studentFormsRef) {
        try { window._studentFormsRef.off(); } catch (e) { }
    }
    const currentUserForForms = window.currentUser || ((typeof firebase !== 'undefined' && firebase.auth) ? firebase.auth().currentUser : null);
    const isUserAdminForForms = (currentUserForForms && currentUserForForms.email && currentUserForForms.email.toLowerCase().trim() === 'mremzi@gmail.com') || window.isAdminUser;
    const targetUidForForms = window.activeWorkspaceUid || (!isUserAdminForForms ? currentUserForForms?.uid : null);
    const formsPath = targetUidForForms ? ('student_forms/' + targetUidForForms) : 'student_forms/_legacy';
    window._studentFormsRef = window.db.ref(formsPath).orderByKey().limitToLast(100);
    window._studentFormsRef.on('value', (snapshot) => {
        if (!snapshot.exists()) {
            window._cachedStudentForms = [];
            listContainer.innerHTML = '<div style="text-align: center; color: var(--text-muted); padding: 20px;">Henüz doldurulmuş form bulunmuyor.</div>';
            if (!isUIActive() && window.OgrenciTakipUI && typeof window.OgrenciTakipUI.refreshIfActive === 'function') {
                window.OgrenciTakipUI.refreshIfActive();
            }
            return;
        }
        listContainer.innerHTML = '';
        const formsObj = snapshot.val();
        const formsArray = Object.keys(formsObj).map(key => ({ id: key, ...formsObj[key] })).reverse();
        window._cachedStudentForms = formsArray;

        // Çoklu Kiracı / Rol İzolasyonu: Sadece öğretmenin kendi öğrencilerine ait formlar listelenir (Admin hariç)
        const currentUser = window.currentUser || ((typeof firebase !== 'undefined' && firebase.auth) ? firebase.auth().currentUser : null);
        const isUserAdmin = (currentUser && currentUser.email && currentUser.email.toLowerCase().trim() === 'mremzi@gmail.com') || window.isAdminUser;
        const myStudents = (Array.isArray(studentData) && studentData.length > 0)
            ? studentData
            : (Array.isArray(window.studentData) ? window.studentData : []);
        const formsToRender = isUserAdmin ? formsArray : formsArray.filter(f => {
            if (!f) return false;
            return myStudents.some(s => {
                const noMatch = s.no && String(s.no) === String(f.ogrenciNo);
                const classMatch = s.sinif && (s.sinif === f.sinif || (window.normSinif && window.normSinif(s.sinif) === window.normSinif(f.sinif)));
                return noMatch || classMatch;
            });
        });

        if (formsToRender.length === 0) {
            listContainer.innerHTML = '<div style="text-align: center; color: var(--text-muted); padding: 20px;">Sınıflarınıza ait doldurulmuş form bulunmuyor.</div>';
            if (!isUIActive() && window.OgrenciTakipUI && typeof window.OgrenciTakipUI.refreshIfActive === 'function') {
                window.OgrenciTakipUI.refreshIfActive();
            }
            return;
        }

        function escapeHTML(str) {
            if (typeof window.escapeHtml === 'function') return window.escapeHtml(str);
            return (str || '').toString()
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;")
                .replace(/"/g, "&quot;")
                .replace(/'/g, "&#39;");
        }

        const fragment = document.createDocumentFragment();
        const processedVakStudents = new Set();
        let anyVakUpdated = false;

        formsToRender.forEach(data => {
            const isVakForm = Boolean(
                (data.formTitle && String(data.formTitle).includes('VAK')) ||
                (data.formResponse && (data.formResponse['VAK Detay'] || data.formResponse['Öğrenme Stili Envanteri']))
            );

            let typeText = '';
            let borderStyle = '';
            if (data.type === 'LGS_BEFORE') {
                typeText = '<span style="color:#ea580c; font-weight:bold;"><i class="fas fa-bullseye"></i> 🎯 LGS Seans Öncesi</span>';
                borderStyle = '4px solid #ea580c';
            } else if (data.type === 'LGS_AFTER') {
                typeText = '<span style="color:#059669; font-weight:bold;"><i class="fas fa-clipboard-check"></i> 🏁 LGS Seans Sonu</span>';
                borderStyle = '4px solid #059669';
            } else if (isVakForm) {
                typeText = '<span style="color:#0284c7; font-weight:bold;"><i class="fas fa-brain"></i> 🧠 Bilişsel Stil Envanteri (VAK)</span>';
                borderStyle = '4px solid #0284c7';
            } else if (data.type === 'BEFORE') {
                typeText = '<span style="color:var(--yellow); font-weight:bold;"><i class="fas fa-home"></i> Dersten Önce</span>';
                borderStyle = '4px solid var(--yellow)';
            } else {
                typeText = '<span style="color:#8b5cf6; font-weight:bold;"><i class="fas fa-graduation-cap"></i> Dersten Sonra</span>';
                borderStyle = '4px solid #8b5cf6';
            }

            let parsedVakDetail = null;
            if (data.formResponse && data.formResponse['VAK Detay']) {
                try {
                    const rawDetail = data.formResponse['VAK Detay'];
                    const obj = typeof rawDetail === 'string' ? JSON.parse(rawDetail) : rawDetail;
                    if (obj && obj.vak_scores && obj.vak_scores.dominant_key) {
                        parsedVakDetail = obj;
                    }
                } catch (_) {
                    parsedVakDetail = null;
                }
            }

            if (data.type === 'BEFORE' && data.formResponse) {
                let vakAnswers = [];
                if (!parsedVakDetail) {
                    for (const [key, val] of Object.entries(data.formResponse)) {
                        if (key.includes("Öğrenme Stili") && val != null) {
                            const tokens = String(val).toLocaleLowerCase('tr-TR').match(/görsel|işitsel|kinestetik/g);
                            if (tokens && tokens.length > 0) {
                                tokens.forEach(tok => {
                                    if (tok === 'görsel') vakAnswers.push('V');
                                    else if (tok === 'işitsel') vakAnswers.push('A');
                                    else if (tok === 'kinestetik') vakAnswers.push('K');
                                });
                            }
                        }
                    }
                }

                if ((parsedVakDetail || vakAnswers.length > 0) && data.ogrenciNo) {
                    const sIdx = studentData.findIndex(s => {
                        const noMatch = s.no && s.no.toString() === data.ogrenciNo.toString();
                        const classMatch = s.sinif && (s.sinif === data.sinif || (window.normSinif && window.normSinif(s.sinif) === window.normSinif(data.sinif)));
                        if (!noMatch || !classMatch) return false;
                        if (data.adSoyad && s.adSoyad) {
                            const n1 = s.adSoyad.trim().toLocaleLowerCase('tr-TR');
                            const n2 = data.adSoyad.trim().toLocaleLowerCase('tr-TR');
                            return n1 === n2 || n1.includes(n2) || n2.includes(n1);
                        }
                        return true;
                    });

                    // formsToRender yeniden eskiye sıralıdır; her öğrenci için yalnızca en güncel VAK kaydı uygulanır
                    if (sIdx !== -1 && !processedVakStudents.has(sIdx)) {
                        processedVakStudents.add(sIdx);
                        let assessment = parsedVakDetail;
                        if (!assessment && vakAnswers.length > 0 && window.VakEngine && window.VakEngine.calculateVakScores) {
                            const gradeLevel = window.VakEngine.parseGradeLevel
                                ? window.VakEngine.parseGradeLevel(studentData[sIdx].sinif || data.sinif)
                                : 8;
                            assessment = window.VakEngine.calculateVakScores(vakAnswers, gradeLevel, studentData[sIdx]);
                        }

                        const newVak = assessment && assessment.vak_scores && assessment.vak_scores.dominant_key
                            ? assessment.vak_scores.dominant_key
                            : null;

                        if (newVak) {
                            const prevDom = studentData[sIdx].vakDetails && studentData[sIdx].vakDetails.vak_scores
                                ? studentData[sIdx].vakDetails.vak_scores.dominant_style
                                : '';
                            const nextDom = assessment && assessment.vak_scores ? assessment.vak_scores.dominant_style : '';
                            if (studentData[sIdx].vak !== newVak || !studentData[sIdx].vakDetails || prevDom !== nextDom) {
                                studentData[sIdx].vak = newVak;
                                studentData[sIdx].ogrenmeStili = newVak;
                                if (assessment) studentData[sIdx].vakDetails = assessment;
                                anyVakUpdated = true;
                            }
                        }
                    }
                }
            }

            let answersHTML = '';
            if (data.type === 'LGS_BEFORE') {
                const focusStars = '⭐'.repeat(Math.min(5, Math.max(1, Number(data.focusScore) || 3)));
                answersHTML = `
                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(130px, 1fr)); gap:8px; margin-top:8px;">
                    <div style="background:var(--bg); padding:6px 10px; border-radius:6px; font-size:12px;"><strong>Branş:</strong> ${escapeHTML(data.brans || '-')}</div>
                    <div style="background:var(--bg); padding:6px 10px; border-radius:6px; font-size:12px;"><strong>Odaklanma:</strong> ${focusStars} (${escapeHTML(data.focusScore || '-')}/5)</div>
                    <div style="background:var(--bg); padding:6px 10px; border-radius:6px; font-size:12px;"><strong>Hedef Soru:</strong> <span style="font-weight:bold; color:#ea580c;">${escapeHTML(data.targetQuestions || '-')}</span></div>
                    <div style="background:var(--bg); padding:6px 10px; border-radius:6px; font-size:12px;"><strong>120 sn Kuralı:</strong> ${data.kural120Kabul ? '<span style="color:#10b981; font-weight:bold;">✅ Kabul</span>' : '<span style="color:#ef4444;">❌</span>'}</div>
                    <div style="background:var(--bg); padding:6px 10px; border-radius:6px; font-size:12px;"><strong>Öz-Yeterlik:</strong> ${escapeHTML(data.selfEfficacy || '-')}/5</div>
                </div>
                ${data.ogrenciNot ? `<div style="margin-top:8px; font-size:12px; background:rgba(234,88,12,0.06); padding:8px; border-radius:6px; border-left:3px solid #ea580c;"><strong>Öğrenci Notu:</strong> ${escapeHTML(data.ogrenciNot)}</div>` : ''}
                `;
            } else if (data.type === 'LGS_AFTER') {
                let causesHtml = '';
                if (Array.isArray(data.rootCauses) && data.rootCauses.length > 0) {
                    causesHtml = data.rootCauses.map(rc => `<span style="display:inline-block; font-size:11px; font-weight:700; background:rgba(239,68,68,0.12); color:#dc2626; padding:2px 8px; border-radius:12px; margin-right:4px; margin-top:2px;">${escapeHTML(rc)}</span>`).join('');
                }
                answersHTML = `
                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(110px, 1fr)); gap:8px; margin-top:8px;">
                    <div style="background:var(--bg); padding:6px 10px; border-radius:6px; font-size:12px;"><strong>Branş:</strong> ${escapeHTML(data.brans || '-')}</div>
                    <div style="background:var(--bg); padding:6px 10px; border-radius:6px; font-size:12px;"><strong>Soru:</strong> ${escapeHTML(data.totalQuestions || '0')} (D:${escapeHTML(data.dogru || 0)} Y:${escapeHTML(data.yanlis || 0)} B:${escapeHTML(data.bos || 0)})</div>
                    <div style="background:rgba(5,150,105,0.08); padding:6px 10px; border-radius:6px; font-size:12px; border:1px solid rgba(5,150,105,0.2);"><strong>Net:</strong> <span style="font-weight:800; font-size:14px; color:#059669;">${escapeHTML(data.net || '0')}</span></div>
                    <div style="background:var(--bg); padding:6px 10px; border-radius:6px; font-size:12px;"><strong>Süre:</strong> ${escapeHTML(data.durationMin || '0')} dk</div>
                    <div style="background:rgba(59,130,246,0.08); padding:6px 10px; border-radius:6px; font-size:12px; border:1px solid rgba(59,130,246,0.2);"><strong>Hız:</strong> <span style="font-weight:700; color:#2563eb;">${escapeHTML(data.secPerQuestion || '-')} sn/soru</span></div>
                </div>
                ${causesHtml ? `<div style="margin-top:8px;"><strong>Hata Teşhisi:</strong> ${causesHtml}</div>` : ''}
                ${data.eksikKazanim ? `<div style="margin-top:8px; background:rgba(239,68,68,0.1); padding:10px; border-radius:6px; border-left:4px solid var(--red); font-size:13px; color:var(--text-main);"><strong style="color:var(--red);"><i class="fas fa-exclamation-triangle"></i> Eksik Kazanım (Ev Ödevi):</strong><br>${escapeHTML(data.eksikKazanim)}</div>` : ''}
                ${data.hataDefteriZamani ? `<div style="margin-top:6px; font-size:11.5px; color:var(--text-muted);"><i class="fas fa-book-open text-primary me-1"></i> Hata Defteri Planı: <strong>${escapeHTML(data.hataDefteriZamani)}</strong></div>` : ''}
                ${data.ogrenciNot ? `<div style="margin-top:6px; font-size:12px; background:var(--bg); padding:6px 10px; border-radius:4px;"><strong>Not:</strong> ${escapeHTML(data.ogrenciNot)}</div>` : ''}
                `;
            } else if (isVakForm && parsedVakDetail && parsedVakDetail.vak_scores) {
                const sc = parsedVakDetail.vak_scores;
                const summary = parsedVakDetail.pedagogical_insights && parsedVakDetail.pedagogical_insights.summary
                    ? escapeHTML(parsedVakDetail.pedagogical_insights.summary)
                    : '';
                answersHTML = `
                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(115px, 1fr)); gap:8px; margin-top:8px;">
                    <div style="background:rgba(2,132,199,0.08); padding:6px 10px; border-radius:6px; font-size:12px; border:1px solid rgba(2,132,199,0.2);"><strong>Baskın Stil:</strong> <span style="font-weight:800; color:#0284c7;">${escapeHTML(sc.dominant_style || sc.dominant_key || '-')}</span></div>
                    <div style="background:var(--bg); padding:6px 10px; border-radius:6px; font-size:12px;"><strong>Görsel (V):</strong> %${escapeHTML(sc.visual_percentage ?? 0)}</div>
                    <div style="background:var(--bg); padding:6px 10px; border-radius:6px; font-size:12px;"><strong>İşitsel (A):</strong> %${escapeHTML(sc.auditory_percentage ?? 0)}</div>
                    <div style="background:var(--bg); padding:6px 10px; border-radius:6px; font-size:12px;"><strong>Kinestetik (K):</strong> %${escapeHTML(sc.kinesthetic_percentage ?? 0)}</div>
                </div>
                ${summary ? `<div style="margin-top:8px; font-size:12px; background:rgba(2,132,199,0.05); padding:8px 10px; border-radius:6px; border-left:3px solid #0284c7;">${summary}</div>` : ''}
                `;
            } else if (data.formResponse) {
                for (const [key, val] of Object.entries(data.formResponse)) {
                    if (key === 'VAK Detay') continue;
                    const safeKey = escapeHTML(key);
                    const safeVal = escapeHTML(val);
                    if (key === "Eksik Kazanım (Ödev)") {
                        answersHTML += `<div style="margin-top: 8px; background: rgba(239, 68, 68, 0.1); padding: 10px; border-radius: 6px; border-left: 4px solid var(--red); font-size: 13px; color: var(--text-main);">
                        <strong style="color: var(--red);"><i class="fas fa-exclamation-circle"></i> Öğrencinin Kişisel Ev Ödevi:</strong> <br> ${safeVal}</div>`;
                    } else {
                        answersHTML += `<div style="margin-top: 8px; background: var(--bg); padding: 8px; border-radius: 4px; font-size: 13px;">
                        <strong>Soru:</strong> ${safeKey} <br> <strong>Cevap:</strong> ${safeVal}</div>`;
                    }
                }
            }

            const dateStr = data.timestamp ? new Date(data.timestamp).toLocaleString('tr-TR') : escapeHTML(data.tarih || '');
            const safeName = escapeHTML(data.adSoyad);
            const safeClass = escapeHTML(data.sinif);
            const safeNo = escapeHTML(data.ogrenciNo);

            const div = document.createElement('div');
            div.className = 'group-card';
            div.style.borderLeft = borderStyle;
            div.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom: 10px;">
                <div>
                    <h4 style="margin:0 0 5px 0;">${safeName} <span style="font-size:12px; color:var(--text-muted);">(${safeClass} - No: ${safeNo})</span></h4>
                    <div style="font-size:12px; color:var(--text-muted);"><i class="fas fa-clock"></i> ${dateStr}</div>
                </div>
                <div style="font-size: 13px;">${typeText}</div>
            </div>
            ${answersHTML}`;
            fragment.appendChild(div);
        });
        listContainer.appendChild(fragment);

        if (anyVakUpdated) {
            saveData(); // Atomik güncelleme motorunu tek seferde tetikler
            if (!isUIActive() && typeof renderStudentTable === 'function') renderStudentTable();
        }
        if (!isUIActive() && window.OgrenciTakipUI && typeof window.OgrenciTakipUI.refreshIfActive === 'function') {
            window.OgrenciTakipUI.refreshIfActive();
        }
    });
}

function exportToJson() {
    const dataToSave = {
        students: studentData,
        projects: window.projeGruplariData || window.projectGroupsData || (typeof projeGruplariData !== 'undefined' ? projeGruplariData : []),
        groups: typeof groupData === 'object' ? groupData : {},
        schedule: scheduleData,
        tracking: trackingData,
        checklists: typeof checklistData !== 'undefined' ? checklistData : (window.checklistData || []),
        kocluk: getKoclukSourceList(),
        yksKocluk: getYksKoclukSourceList(),
        exams: examData,
        advancedGroups: window.advancedGroupData || window.regularGroupsData || (typeof advancedGroupData !== 'undefined' ? advancedGroupData : []),
        studentTracking: getStudentTrackingSourceMap(),
        lastUpdate: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(dataToSave, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `yedekveri.json`; document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
}

function importFromJson(input) {
    const file = input.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = function (e) {
        try {
            const parsed = JSON.parse(e.target.result);
            if (parsed.students) {
                if (confirm('Mevcut tüm veriler silinecek ve dosyadan yükleme yapılacak. Onaylıyor musunuz?')) {
                    studentData = parsed.students || [];
                    window.studentData = studentData;
                    const importedProjects = parsed.projects || [];
                    if (typeof projeGruplariData !== 'undefined') projeGruplariData = importedProjects;
                    window.projeGruplariData = importedProjects;
                    window.projectGroupsData = importedProjects;
                    const importedAdvGroups = parsed.advancedGroups || [];
                    if (typeof advancedGroupData !== 'undefined') advancedGroupData = importedAdvGroups;
                    window.advancedGroupData = importedAdvGroups;
                    window.regularGroupsData = importedAdvGroups;
                    groupData = parsed.groups || {};
                    window.groupData = groupData;
                    scheduleData = parsed.schedule || [];
                    window.scheduleData = scheduleData;
                    trackingData = parsed.tracking || [];
                    window.trackingData = trackingData;
                    checklistData = parsed.checklists || [];
                    window.checklistData = checklistData;
                    koclukData = parsed.kocluk || [];
                    window.koclukData = koclukData;
                    yksKoclukData = Array.isArray(parsed.yksKocluk) ? parsed.yksKocluk : [];
                    window.yksKoclukData = yksKoclukData;
                    examData = parsed.exams || [];
                    window.examData = examData;
                    window.studentTrackingData = (parsed.studentTracking && typeof parsed.studentTracking === 'object' && !Array.isArray(parsed.studentTracking))
                        ? parsed.studentTracking
                        : {};

                    saveData(); // Atomik olarak Firebase'e iter
                    fullUIRender();
                    alert('Veriler başarıyla yüklendi.');
                }
            } else { alert('Geçersiz yedek dosyası formatı!'); }
        } catch (err) { alert('Dosya okunurken bir hata oluştu!'); }
        input.value = '';
    };
    reader.readAsText(file);
}

function resetAllData() {
    if (confirm('Sistemdeki TÜM veriler (Öğrenciler, Sınavlar, Gruplar) temizlenecek! Emin misiniz?')) {
        if (confirm('Bu işlem GERİ ALINAMAZ! Tüm verilerin silinmesini kesin olarak onaylıyor musunuz?')) {
            studentData = [];
            window.studentData = [];
            examData = [];
            window.examData = [];
            trackingData = [];
            window.trackingData = [];
            checklistData = [];
            window.checklistData = [];
            koclukData = [];
            window.koclukData = [];
            yksKoclukData = [];
            window.yksKoclukData = [];
            scheduleData = [];
            window.scheduleData = [];
            if (typeof projeGruplariData !== 'undefined') projeGruplariData = [];
            window.projeGruplariData = [];
            window.projectGroupsData = [];
            if (typeof advancedGroupData !== 'undefined') advancedGroupData = [];
            window.advancedGroupData = [];
            window.regularGroupsData = [];
            groupData = {};
            window.groupData = {};
            window.studentTrackingData = {};
            const grpCont = document.getElementById('groups-container');
            if (grpCont) grpCont.innerHTML = '';

            saveData(); // Firebase'deki ilgili ağaçları null yapar (siler)
            fullUIRender();
            alert('Sistem sıfırlandı.');
        }
    }
}
