// ============================================================
// ui-ogrenci-takip.js
// 10. Öğrenci Takibi — 360° Bütünsel Gelişim, EWS (Devamsızlıksız),
// MEB Maarif Modeli SDB (9 Beceri), Veli Görüşme & MTSS Destek Planı
// ============================================================

(function () {
    'use strict';

    // ─────────────────────────────────────────────────────────────
    // SABİTLER & PEDAGOJİK ŞEMALAR (DEVAM/DEVAMSIZLIK KAPSAM DIŞI)
    // ─────────────────────────────────────────────────────────────
    const SDB_GROUPS = [
        {
            id: 'sdb1',
            code: 'SDB1',
            title: 'Benlik Becerileri',
            color: '#6366f1',
            skills: [
                { key: 'ozFarkindalik', label: 'Öz Farkındalık', hint: 'Güçlü ve gelişime açık yönlerini tanıma' },
                { key: 'ozDuzenleme',   label: 'Öz Düzenleme',   hint: 'Çalışma, dikkat ve duygu yönetimi' },
                { key: 'ozYansitma',    label: 'Öz Yansıtma',    hint: 'Hata sonrası kendi sürecini değerlendirme' }
            ]
        },
        {
            id: 'sdb2',
            code: 'SDB2',
            title: 'Sosyal Yaşam Becerileri',
            color: '#0ea5e9',
            skills: [
                { key: 'iletisim',   label: 'İletişim',                    hint: 'Kendini ifade etme ve etkin dinleme' },
                { key: 'isBirligi',  label: 'İş Birliği',                  hint: 'Küme ve proje sorumluluklarına katkı' },
                { key: 'empati',     label: 'Sosyal Farkındalık (Empati)', hint: 'Akranlarına ve farklılıklara saygı' }
            ]
        },
        {
            id: 'sdb3',
            code: 'SDB3',
            title: 'Ortak / Birleşik Beceriler',
            color: '#10b981',
            skills: [
                { key: 'uyum',         label: 'Uyum',                hint: 'Sınıf kültürüne ve kurallara uyum' },
                { key: 'esneklik',     label: 'Esneklik',            hint: 'Zorluk ve değişimlere yapıcı tepki' },
                { key: 'sorumluKarar', label: 'Sorumlu Karar Verme', hint: 'Sonuçlarını düşünerek karar alma' }
            ]
        }
    ];

    const SDB_ALL_SKILLS = SDB_GROUPS.reduce((acc, g) => acc.concat(g.skills), []);

    const SDB_LEVELS = [
        { val: 1, short: '1', label: 'Desteklenmeli', color: '#ef4444', bg: 'rgba(239,68,68,0.12)' },
        { val: 2, short: '2', label: 'Gelişmekte',    color: '#f59e0b', bg: 'rgba(245,158,11,0.12)' },
        { val: 3, short: '3', label: 'Yetkin',        color: '#3b82f6', bg: 'rgba(59,130,246,0.12)' },
        { val: 4, short: '4', label: 'Örnek Düzey',   color: '#10b981', bg: 'rgba(16,185,129,0.12)' }
    ];

    const MEETING_PERSONS = ['Anne', 'Baba', 'Vasi / Diğer', 'Öğrenci (Bireysel)', 'Rehberlik Servisi'];
    const MEETING_CHANNELS = ['Yüz Yüze', 'Telefon', 'WhatsApp', 'BiP', 'Okul Toplantısı'];
    const MEETING_CATEGORIES = ['Akademik Gelişim', 'Ödev & Çalışma Düzeni', 'Davranış & SDB', 'Sınav / Hedef Koçluğu', 'Rehberlik / Genel'];

    const MTSS_TIERS = [
        { val: 1, label: '🟢 Düzey 1 (Genel Hedef)',        color: '#059669', bg: 'rgba(16,185,129,0.12)' },
        { val: 2, label: '🟡 Düzey 2 (Hedefli Destek)',     color: '#d97706', bg: 'rgba(245,158,11,0.12)' },
        { val: 3, label: '🔴 Düzey 3 (Öncelikli Bireysel)', color: '#dc2626', bg: 'rgba(239,68,68,0.12)' }
    ];

    const MTSS_AREAS = ['Akademik / Ders Başarısı', 'Soru Çözüm Sürekliliği', 'Ödev & Materyal Alışkanlığı', 'Sosyal-Duygusal (SDB) & Davranış', 'Sınav Stratejisi'];
    const MTSS_STATUSES = [
        { val: 'aktif',      label: '⏳ Aktif',        color: '#2563eb', bg: 'rgba(37,99,235,0.12)' },
        { val: 'gelisme',    label: '📈 Gelişme Var',  color: '#059669', bg: 'rgba(16,185,129,0.12)' },
        { val: 'tamamlandi', label: '✅ Tamamlandı',   color: '#0f766e', bg: 'rgba(15,118,110,0.12)' },
        { val: 'revize',     label: '🔄 Revize Edildi', color: '#d97706', bg: 'rgba(245,158,11,0.12)' }
    ];

    const SUBJECT_LABEL_MAP = {
        matematik: 'Matematik',
        turkce: 'Türkçe',
        fen: 'Fen Bilimleri',
        sosyal: 'Sosyal Bilgiler',
        ingilizce: 'İngilizce',
        din: 'Din Kültürü',
        inkilap: 'T.C. İnkılap Tarihi'
    };

    // ─────────────────────────────────────────────────────────────
    // DURUM & ÖNBELLEK
    // ─────────────────────────────────────────────────────────────
    const state = {
        view: 'class',          // 'class' | 'profile'
        selectedClass: '',
        statusFilter: 'all',    // 'all' | 'red' | 'yellow' | 'green'
        searchQuery: '',
        sortBy: 'risk',         // 'risk' | 'no' | 'name' | 'homework' | 'soru'
        selectedStudentKey: null,
        activeSubTab: 'overview', // 'overview' | 'academic' | 'homework' | 'behavior' | 'meetings'
        obsFilter: 'all',       // 'all' | 'obs' | 'pos' | 'neg'
        sdbDraftTerm: '2026-2027 1. Dönem',
        sdbDraftScores: {},
        sdbDraftNote: '',
        lastAiPrompt: ''
    };

    const soruCache = {
        uid: '',
        fetchedAt: 0,
        loading: false,
        byStudent: {}
    };

    const chartInstances = {
        radar: null,
        examTrend: null
    };

    // ─────────────────────────────────────────────────────────────
    // TEMEL YARDIMCILAR
    // ─────────────────────────────────────────────────────────────
    function esc(str) {
        if (typeof window.escapeHTML === 'function') return window.escapeHTML(str);
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function normCls(c) {
        if (typeof window.normSinif === 'function') return window.normSinif(c);
        return String(c || '').replace(/[\/_\-\s]/g, '').trim().toUpperCase();
    }

    function normName(n) {
        return String(n || '').trim().toLocaleLowerCase('tr-TR');
    }

    function getTodayISO() {
        const d = new Date();
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd}`;
    }

    function parseAnyDateMs(raw) {
        if (!raw) return 0;
        if (typeof raw === 'number' && !isNaN(raw)) return raw;
        const s = String(raw).trim();
        if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
            const p = s.slice(0, 10).split('-').map(Number);
            return new Date(p[0], p[1] - 1, p[2]).getTime();
        }
        // DD.MM.YYYY [HH:mm:ss]
        const trMatch = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);
        if (trMatch) {
            return new Date(Number(trMatch[3]), Number(trMatch[2]) - 1, Number(trMatch[1])).getTime();
        }
        const parsed = Date.parse(s);
        return isNaN(parsed) ? 0 : parsed;
    }

    function formatDateTR(raw) {
        if (!raw) return '—';
        const s = String(raw).trim();
        if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
            const [y, m, d] = s.slice(0, 10).split('-');
            return `${d}.${m}.${y}`;
        }
        const ms = parseAnyDateMs(s);
        if (ms > 0) return new Date(ms).toLocaleDateString('tr-TR');
        return s;
    }

    function daysBetweenISO(isoA, isoB) {
        const msA = parseAnyDateMs(isoA);
        const msB = parseAnyDateMs(isoB);
        if (!msA || !msB) return null;
        return Math.round((msB - msA) / 86400000);
    }

    function pickArraySource(lexVal, winVal) {
        if (Array.isArray(winVal) && winVal.length > 0) return winVal;
        if (Array.isArray(lexVal) && lexVal.length > 0) return lexVal;
        return Array.isArray(lexVal) ? lexVal : (Array.isArray(winVal) ? winVal : []);
    }

    function parseOptionalNum(val) {
        if (val === undefined || val === null) return null;
        const s = String(val).trim().replace(',', '.');
        if (s === '' || s === '-' || s === '—') return null;
        const n = Number(s);
        return isNaN(n) ? null : Number(n.toFixed(2));
    }

    function getStudentsList() {
        return pickArraySource(typeof studentData !== 'undefined' ? studentData : null, window.studentData);
    }

    function getStudentKey(student) {
        if (!student) return '';
        const raw = student.no ? String(student.no).trim() : (`${normCls(student.sinif)}_${normName(student.adSoyad)}`);
        const encoded = typeof window.encodeFirebaseKey === 'function' ? window.encodeFirebaseKey(raw) : raw;
        return encoded.replace(/[\/\.\#\$\[\]]/g, '_');
    }

    function findStudentByKey(key) {
        if (!key) return null;
        return getStudentsList().find(s => s && getStudentKey(s) === String(key)) || null;
    }

    function getTrackingStoreMap() {
        if (typeof window.getStudentTrackingSourceMap === 'function') {
            return window.getStudentTrackingSourceMap();
        }
        if (!window.studentTrackingData || typeof window.studentTrackingData !== 'object') {
            window.studentTrackingData = {};
        }
        return window.studentTrackingData;
    }

    function getOrCreateTrackingRecord(student, createIfMissing = false) {
        const key = getStudentKey(student);
        const map = getTrackingStoreMap();
        let rec = map[key];
        if (!rec) {
            const empty = {
                studentNo: String(student.no || ''),
                adSoyad: String(student.adSoyad || ''),
                sinif: String(student.sinif || ''),
                sdbAssessments: [],
                parentMeetings: [],
                interventions: [],
                teacherPrivateNote: '',
                updatedAt: ''
            };
            if (!createIfMissing) return empty;
            map[key] = empty;
            rec = empty;
        }
        if (!Array.isArray(rec.sdbAssessments)) rec.sdbAssessments = [];
        if (!Array.isArray(rec.parentMeetings)) rec.parentMeetings = [];
        if (!Array.isArray(rec.interventions)) rec.interventions = [];
        if (typeof rec.teacherPrivateNote !== 'string') rec.teacherPrivateNote = '';
        return rec;
    }

    function getEffectiveTeacherUid() {
        if (window.activeWorkspaceUid && String(window.activeWorkspaceUid).trim()) {
            return String(window.activeWorkspaceUid).trim();
        }
        const cur = window.currentUser || ((typeof firebase !== 'undefined' && firebase.auth) ? firebase.auth().currentUser : null);
        return (cur && cur.uid) ? String(cur.uid).trim() : '';
    }

    function persistTrackingChanges() {
        if (typeof window.saveData === 'function') {
            window.saveData();
        } else if (typeof saveData === 'function') {
            saveData();
        }
    }

    function toast(msg, type = 'success') {
        if (typeof window.showGlobalToast === 'function') {
            window.showGlobalToast(msg, type);
        }
    }

    // ─────────────────────────────────────────────────────────────
    // FİREBASE SORU TAKİP ÖNBELLEK YÜKLEYİCİ (LAZY + HAFİF)
    // ─────────────────────────────────────────────────────────────
    async function ensureSoruCache(force = false) {
        const uid = getEffectiveTeacherUid();
        if (!uid) return false;
        const db = window.db || ((typeof firebase !== 'undefined' && firebase.database) ? firebase.database() : null);
        if (!db) return false;

        const fresh = (soruCache.uid === uid) && (Date.now() - soruCache.fetchedAt < 120000);
        if (!force && fresh) return false;
        if (soruCache.loading) return false;

        soruCache.loading = true;
        try {
            const snap = await db.ref(`soru_takip_forms/${uid}`).once('value');
            soruCache.uid = uid;
            soruCache.byStudent = (snap && snap.exists() && snap.val()) ? snap.val() : {};
            soruCache.fetchedAt = Date.now();
            return true;
        } catch (err) {
            console.warn('[ÖğrenciTakip] soru_takip_forms yüklenemedi:', err && err.message ? err.message : err);
            return false;
        } finally {
            soruCache.loading = false;
        }
    }

    function resetCaches() {
        soruCache.uid = '';
        soruCache.fetchedAt = 0;
        soruCache.byStudent = {};
        state.view = 'class';
        state.selectedStudentKey = null;
        destroyCharts();
    }

    function destroyCharts() {
        if (chartInstances.radar) {
            try { chartInstances.radar.destroy(); } catch (_) {}
            chartInstances.radar = null;
        }
        if (chartInstances.examTrend) {
            try { chartInstances.examTrend.destroy(); } catch (_) {}
            chartInstances.examTrend = null;
        }
    }

    // ─────────────────────────────────────────────────────────────
    // 360° VERİ BİRLEŞTİRME MOTORU (8 MEVCUT KAYNAK + 3 YENİ KATMAN)
    // ─────────────────────────────────────────────────────────────
    function dedupeHaftalik7Map(rawData) {
        if (!rawData || typeof rawData !== 'object') return {};
        const cleanMap = {};
        const byDay = new Map();

        Object.entries(rawData).forEach(([key, entry]) => {
            if (!entry || typeof entry !== 'object') return;
            if (entry.mod === 'haftalik7') {
                const dayKey = String(entry.gunTarihi || entry.tarih || key).slice(0, 10);
                if (!byDay.has(dayKey)) byDay.set(dayKey, []);
                byDay.get(dayKey).push({ key, entry });
            } else {
                cleanMap[key] = entry;
            }
        });

        const scoreOf = item => {
            const e = item.entry || {};
            const revTs = Number(e.revisionTs) || 0;
            if (revTs > 0) return revTs;
            const isoTs = e.sonGuncelleme ? Date.parse(e.sonGuncelleme) : 0;
            if (!isNaN(isoTs) && isoTs > 0) return isoTs;
            return Number(e.timestamp) || 0;
        };

        byDay.forEach((group, dayKey) => {
            const winner = group.slice().sort((a, b) => scoreOf(b) - scoreOf(a))[0];
            cleanMap[`7g_${dayKey}`] = winner.entry;
        });

        return cleanMap;
    }

    function aggregateSoruMetrics(student) {
        const sid = String(student.no || '').trim();
        const rawStudentData = sid && soruCache.byStudent ? soruCache.byStudent[sid] : null;
        const cleanMap = dedupeHaftalik7Map(rawStudentData);
        const entries = Object.values(cleanMap);

        const todayISO = getTodayISO();
        const todayMs = parseAnyDateMs(todayISO);
        const day7Cutoff = todayMs - (6 * 86400000);
        const day30Cutoff = todayMs - (29 * 86400000);

        const emptyBucket = () => ({ total: 0, d: 0, y: 0, b: 0, ynCount: 0, ogrSoru: 0, days: new Set() });
        const last7 = emptyBucket();
        const last30 = emptyBucket();
        const allTime = emptyBucket();
        const bySubject30 = {};
        let latestISO = '';
        let latestMs = 0;

        const addToBucket = (bucket, dayIso, d, y, b, total, isYn, ogr) => {
            bucket.total += total;
            bucket.d += d;
            bucket.y += y;
            bucket.b += b;
            if (isYn) bucket.ynCount += total;
            bucket.ogrSoru += ogr;
            if (dayIso) bucket.days.add(dayIso);
        };

        entries.forEach(entry => {
            if (!entry || typeof entry !== 'object') return;
            const dayIso = String(entry.gunTarihi || entry.tarih || '').slice(0, 10);
            const ms = parseAnyDateMs(dayIso) || Number(entry.timestamp) || 0;
            if (ms > latestMs && dayIso) {
                latestMs = ms;
                latestISO = dayIso;
            }
            const in7 = ms >= day7Cutoff;
            const in30 = ms >= day30Cutoff;

            if (entry.mod === 'haftalik7' && entry.dersler && typeof entry.dersler === 'object') {
                Object.entries(entry.dersler).forEach(([k, v]) => {
                    if (!v || typeof v !== 'object') return;
                    const d = Math.max(0, parseInt(v.d, 10) || 0);
                    const y = Math.max(0, parseInt(v.y, 10) || 0);
                    const b = Math.max(0, parseInt(v.b, 10) || 0);
                    const tot = d + y + b;
                    const ogr = Math.max(0, parseInt(v.ogrSoru, 10) || 0);
                    const isYn = (v.soruTipi === 'yeni-nesil' || v.soruTipi === 'karisik');
                    if (tot <= 0 && ogr <= 0) return;

                    addToBucket(allTime, dayIso, d, y, b, tot, isYn, ogr);
                    if (in30) {
                        addToBucket(last30, dayIso, d, y, b, tot, isYn, ogr);
                        const lbl = SUBJECT_LABEL_MAP[String(k).toLowerCase()] || k;
                        if (!bySubject30[lbl]) bySubject30[lbl] = { label: lbl, total: 0, d: 0, y: 0, b: 0 };
                        bySubject30[lbl].total += tot;
                        bySubject30[lbl].d += d;
                        bySubject30[lbl].y += y;
                        bySubject30[lbl].b += b;
                    }
                    if (in7) addToBucket(last7, dayIso, d, y, b, tot, isYn, ogr);
                });
            } else if (entry.mod === 'haftalik5' && entry.dersler && typeof entry.dersler === 'object') {
                Object.entries(entry.dersler).forEach(([k, v]) => {
                    const tot = Math.max(0, parseInt(v, 10) || 0);
                    if (tot <= 0) return;
                    addToBucket(allTime, dayIso, 0, 0, 0, tot, false, 0);
                    if (in30) {
                        addToBucket(last30, dayIso, 0, 0, 0, tot, false, 0);
                        const lbl = SUBJECT_LABEL_MAP[String(k).toLowerCase()] || k;
                        if (!bySubject30[lbl]) bySubject30[lbl] = { label: lbl, total: 0, d: 0, y: 0, b: 0 };
                        bySubject30[lbl].total += tot;
                    }
                    if (in7) addToBucket(last7, dayIso, 0, 0, 0, tot, false, 0);
                });
            } else if (entry.dogru !== undefined || entry.yanlis !== undefined || entry.bos !== undefined) {
                const d = Math.max(0, parseInt(entry.dogru, 10) || 0);
                const y = Math.max(0, parseInt(entry.yanlis, 10) || 0);
                const b = Math.max(0, parseInt(entry.bos, 10) || 0);
                const tot = d + y + b;
                const ogr = Math.max(0, parseInt(entry.ogrSoru, 10) || 0);
                const isYn = (entry.soruTipi === 'yeni-nesil' || entry.soruTipi === 'karisik');
                if (tot <= 0 && ogr <= 0) return;
                addToBucket(allTime, dayIso, d, y, b, tot, isYn, ogr);
                if (in30) {
                    addToBucket(last30, dayIso, d, y, b, tot, isYn, ogr);
                    const lbl = entry.ders || 'Diğer';
                    if (!bySubject30[lbl]) bySubject30[lbl] = { label: lbl, total: 0, d: 0, y: 0, b: 0 };
                    bySubject30[lbl].total += tot;
                    bySubject30[lbl].d += d;
                    bySubject30[lbl].y += y;
                    bySubject30[lbl].b += b;
                }
                if (in7) addToBucket(last7, dayIso, d, y, b, tot, isYn, ogr);
            }
        });

        const calcAcc = (bk) => {
            const denom = bk.d + bk.y;
            return denom > 0 ? Math.round((bk.d / denom) * 100) : null;
        };

        const daysSinceLast = latestISO ? Math.max(0, daysBetweenISO(latestISO, todayISO) || 0) : null;
        const acc30 = calcAcc(last30);
        const accAll = calcAcc(allTime);
        const ynRatio30 = last30.total > 0 ? Math.round((last30.ynCount / last30.total) * 100) : 0;

        // 0-100 Eksen Skoru (yalnızca öğrencinin soru takibi kaydı varsa hesaplanır)
        let axisScore = null;
        if (allTime.total > 0) {
            const activeDays30 = last30.days.size;
            const continuityScore = Math.min(100, Math.round((activeDays30 / 12) * 100));
            const accuracyScore = acc30 !== null ? acc30 : (accAll !== null ? accAll : 65);
            axisScore = Math.round(continuityScore * 0.5 + accuracyScore * 0.5);
        }

        return {
            hasData: allTime.total > 0,
            last7: { ...last7, activeDays: last7.days.size, acc: calcAcc(last7) },
            last30: { ...last30, activeDays: last30.days.size, acc: acc30, ynRatio: ynRatio30 },
            allTime: { ...allTime, activeDays: allTime.days.size, acc: accAll },
            bySubject30: Object.values(bySubject30).sort((a, b) => b.total - a.total),
            latestISO,
            daysSinceLast,
            axisScore
        };
    }

    function aggregateExamMetrics(student) {
        const exams = pickArraySource(typeof examData !== 'undefined' ? examData : null, window.examData);

        const stuNo = String(student.no || '').trim();
        const stuName = normName(student.adSoyad);
        const stuCls = normCls(student.sinif);

        const matched = [];
        exams.forEach((ex, idx) => {
            if (!ex || !ex.results || typeof ex.results !== 'object') return;
            let row = null;
            if (Array.isArray(ex.results)) {
                row = ex.results.find(r => {
                    if (!r) return false;
                    const rNo = String(r.no || '').trim();
                    const rCls = normCls(r.sinif);
                    const rName = normName(r.adSoyad || r.name);
                    if (stuNo && rNo && stuNo === rNo && (!rCls || !stuCls || rCls === stuCls)) return true;
                    if (stuName && rName && stuName === rName && (!rCls || !stuCls || rCls === stuCls)) return true;
                    return false;
                }) || null;
            } else {
                // Production ui-exams.js format: results is an Object keyed by student adSoyad
                const direct = student.adSoyad ? ex.results[student.adSoyad] : null;
                if (direct && typeof direct === 'object') {
                    const dCls = normCls(direct.sinif);
                    if (!dCls || !stuCls || dCls === stuCls) row = direct;
                }
                if (!row) {
                    const entries = Object.entries(ex.results);
                    for (let i = 0; i < entries.length; i++) {
                        const [kName, r] = entries[i];
                        if (!r || typeof r !== 'object') continue;
                        const rNo = String(r.no || '').trim();
                        const rCls = normCls(r.sinif);
                        const rName = normName(r.adSoyad || r.name || kName);
                        if (stuNo && rNo && stuNo === rNo && (!rCls || !stuCls || rCls === stuCls)) { row = r; break; }
                        if (stuName && rName && stuName === rName && (!rCls || !stuCls || rCls === stuCls)) { row = r; break; }
                    }
                }
            }
            if (!row) return;

            const totalNet = parseOptionalNum(row.totalNet);
            const puan = parseOptionalNum(row.puan);
            const dateStr = ex.date || ex.tarih || ex.dateStr || '';
            matched.push({
                id: ex.id || `ex_${idx}`,
                title: ex.title || ex.name || `Sınav ${idx + 1}`,
                date: dateStr,
                dateMs: parseAnyDateMs(dateStr) || idx,
                totalNet,
                puan,
                rankSinif: row.rankSinif || '—',
                rankKurum: row.rankKurum || '—'
            });
        });

        matched.sort((a, b) => a.dateMs - b.dateMs);

        const latest = matched.length > 0 ? matched[matched.length - 1] : null;
        const prev = matched.length > 1 ? matched[matched.length - 2] : null;
        const netDelta = (latest && prev && latest.totalNet !== null && prev.totalNet !== null)
            ? Number((latest.totalNet - prev.totalNet).toFixed(2))
            : null;
        const netDeltaPct = (netDelta !== null && prev.totalNet > 0)
            ? Math.round((netDelta / prev.totalNet) * 100)
            : null;
        const puanDelta = (latest && prev && latest.puan !== null && prev.puan !== null)
            ? Number((latest.puan - prev.puan).toFixed(2))
            : null;
        const puanDeltaPct = (puanDelta !== null && prev.puan > 0)
            ? Math.round((puanDelta / prev.puan) * 100)
            : null;

        // Ardışık düşüş sayısı (son 3 sınav)
        let consecutiveDrops = 0;
        if (matched.length >= 3) {
            const last3 = matched.slice(-3);
            const vals = last3.map(x => x.totalNet !== null ? x.totalNet : x.puan);
            if (vals.every(v => v !== null) && vals[2] < vals[1] && vals[1] < vals[0]) {
                consecutiveDrops = 2;
            }
        }

        // 0-100 Eksen Skoru
        let axisScore = null;
        if (matched.length > 0) {
            const recent = matched.slice(-3);
            const puanVals = recent.map(x => x.puan).filter(v => v !== null && v > 0);
            const netVals = recent.map(x => x.totalNet).filter(v => v !== null && v >= 0);
            if (puanVals.length > 0) {
                const avgPuan = puanVals.reduce((a, b) => a + b, 0) / puanVals.length;
                const base = avgPuan <= 100 ? avgPuan : (avgPuan / 500) * 100;
                axisScore = Math.max(0, Math.min(100, Math.round(base + (netDelta > 0 ? 4 : (netDelta < 0 ? -4 : 0)))));
            } else if (netVals.length > 0) {
                const avgNet = netVals.reduce((a, b) => a + b, 0) / netVals.length;
                const scale = avgNet > 90 ? 120 : 90;
                axisScore = Math.max(0, Math.min(100, Math.round((avgNet / scale) * 100)));
            }
        }

        return {
            hasData: matched.length > 0,
            count: matched.length,
            list: matched,
            latest,
            prev,
            netDelta,
            netDeltaPct,
            puanDelta,
            puanDeltaPct,
            consecutiveDrops,
            axisScore
        };
    }

    function aggregateHomeworkMetrics(student) {
        const list = pickArraySource(typeof trackingData !== 'undefined' ? trackingData : null, window.trackingData);

        const stuCls = normCls(student.sinif);
        const stuName = student.adSoyad;
        const stuNameNorm = normName(stuName);

        let done = 0;
        let notDone = 0;
        let getirmedi = 0;
        let materyaliYok = 0;
        const rows = [];

        list.forEach(item => {
            if (!item) return;
            if (item.sinif && normCls(item.sinif) !== stuCls) return;
            if (Array.isArray(item.targetStudents) && item.targetStudents.length > 0) {
                const isTargeted = item.targetStudents.some(t => normName(t) === stuNameNorm || String(t) === String(student.no));
                if (!isTargeted) return;
            }
            const subs = item.submissions || {};
            // Henüz hiç değerlendirme girilmemiş (gelecek tarihli / kontrol edilmemiş) ödevler paydaya katılmaz
            if (Object.keys(subs).length === 0) return;
            const sub = subs[stuName] || Object.entries(subs).find(([k]) => normName(k) === stuNameNorm)?.[1] || null;

            // Devam/Devamsızlık kapsam dışı: 'absent' (Gelmedi) işaretli ödevler değerlendirme paydasına dahil edilmez!
            if (sub && sub.absent) return;

            let status = 'yapmadi';
            let statusLabel = '❌ Yapmadı';
            let statusColor = '#ef4444';
            if (sub && sub.done) {
                done++;
                status = 'yapti';
                statusLabel = '✅ Yaptı';
                statusColor = '#10b981';
            } else if (sub && sub.getirmedi) {
                getirmedi++;
                status = 'getirmedi';
                statusLabel = '📦 Getirmedi';
                statusColor = '#f59e0b';
            } else if (sub && sub.materyaliYok) {
                materyaliYok++;
                status = 'materyali_yok';
                statusLabel = '⚠️ Materyali Yok';
                statusColor = '#8b5cf6';
            } else {
                notDone++;
            }

            rows.push({
                id: item.id || '',
                title: item.title || 'Ödev',
                type: item.type || 'Ödev',
                date: item.date || '',
                dateMs: parseAnyDateMs(item.date),
                status,
                statusLabel,
                statusColor,
                xp: sub && sub.done ? (Number(sub.xp) || Number(item.xp) || 0) : 0,
                penalty: sub && sub.appliedPenalty ? Number(sub.appliedPenalty) : 0
            });
        });

        rows.sort((a, b) => b.dateMs - a.dateMs);

        const evaluatedTotal = done + notDone + getirmedi + materyaliYok;
        const completionRate = evaluatedTotal > 0 ? Math.round((done / evaluatedTotal) * 100) : null;
        const materialIssues = getirmedi + materyaliYok;

        return {
            hasData: evaluatedTotal > 0,
            evaluatedTotal,
            done,
            notDone,
            getirmedi,
            materyaliYok,
            materialIssues,
            completionRate,
            list: rows,
            axisScore: completionRate
        };
    }

    function aggregateChecklistMetrics(student) {
        const list = pickArraySource(typeof checklistData !== 'undefined' ? checklistData : null, window.checklistData);

        const stuCls = normCls(student.sinif);
        const stuName = student.adSoyad;
        const stuNameNorm = normName(stuName);

        let scoreSumPct = 0;
        let scoreCount = 0;
        let checkPositive = 0;
        let checkEvaluated = 0;
        const rows = [];

        list.forEach(item => {
            if (!item || item.isArchived) return;
            if (item.sinif && normCls(item.sinif) !== stuCls) return;
            if (Array.isArray(item.targetStudents) && item.targetStudents.length > 0) {
                const isTargeted = item.targetStudents.some(t => normName(t) === stuNameNorm || String(t) === String(student.no));
                if (!isTargeted) return;
            }
            const evals = item.evaluations || {};
            const ev = evals[stuName] || Object.entries(evals).find(([k]) => normName(k) === stuNameNorm)?.[1];
            if (!ev || typeof ev !== 'object') return;

            const criteria = Array.isArray(item.criteria) ? item.criteria : [];
            if (item.evalType === 'score') {
                const maxTotal = criteria.reduce((s, c) => s + (Number(c.maxScore) || 0), 0) || 100;
                const total = (ev.total !== undefined && ev.total !== null) ? Number(ev.total) : null;
                if (total !== null && !isNaN(total)) {
                    const pct = Math.min(100, Math.max(0, Math.round((total / maxTotal) * 100)));
                    scoreSumPct += pct;
                    scoreCount++;
                    rows.push({
                        title: item.title || 'Çizelge',
                        badge: item.badge || 'PUAN',
                        date: item.date || '',
                        evalType: 'score',
                        summary: `${total} / ${maxTotal} (%${pct})`,
                        pct,
                        note: ev.note || ''
                    });
                }
            } else {
                const symbols = Array.isArray(item.customSymbols) ? item.customSymbols : null;
                const posKeys = symbols
                    ? symbols.filter(x => x && x.isPositive).map(x => String(x.key))
                    : ['+', '✓', '5', '4', 'A', 'B'];
                let pos = 0;
                let tot = 0;
                criteria.forEach(c => {
                    const v = ev[c.id];
                    if (v === undefined || v === null || v === '') return;
                    // 'G' (Gelmedi) simgesi devamsızlık kapsam dışı olduğu için puanlama paydasına katılmaz
                    if (String(v).toUpperCase() === 'G') return;
                    tot++;
                    if (posKeys.includes(String(v))) pos++;
                });
                if (tot > 0) {
                    const pct = Math.round((pos / tot) * 100);
                    checkPositive += pos;
                    checkEvaluated += tot;
                    rows.push({
                        title: item.title || 'Çizelge',
                        badge: item.badge || 'KONTROL',
                        date: item.date || '',
                        evalType: 'check',
                        summary: `${pos}/${tot} olumlu (%${pct})`,
                        pct,
                        note: ev.note || ''
                    });
                }
            }
        });

        const avgScorePct = scoreCount > 0 ? Math.round(scoreSumPct / scoreCount) : null;
        const checkRatePct = checkEvaluated > 0 ? Math.round((checkPositive / checkEvaluated) * 100) : null;
        let combinedPct = null;
        if (avgScorePct !== null && checkRatePct !== null) combinedPct = Math.round((avgScorePct + checkRatePct) / 2);
        else if (avgScorePct !== null) combinedPct = avgScorePct;
        else if (checkRatePct !== null) combinedPct = checkRatePct;

        return {
            hasData: rows.length > 0,
            count: rows.length,
            avgScorePct,
            checkRatePct,
            combinedPct,
            list: rows
        };
    }

    function aggregateGroupsAndProjects(student) {
        const stuCls = normCls(student.sinif);
        const stuNameNorm = normName(student.adSoyad);
        const stuNo = String(student.no || '').trim();

        const clusters = [];
        const seenClusterKeys = new Set();
        const gData = (window.groupData && typeof window.groupData === 'object' && Object.keys(window.groupData).length > 0)
            ? window.groupData
            : ((typeof groupData !== 'undefined' && groupData && typeof groupData === 'object') ? groupData : {});
        Object.entries(gData).forEach(([clsKey, arr]) => {
            if (!Array.isArray(arr)) return;
            if (clsKey && stuCls && normCls(clsKey) !== stuCls) return;
            arr.forEach(g => {
                if (!g || !Array.isArray(g.students)) return;
                const found = g.students.find(m => m && (normName(m.name || m.adSoyad) === stuNameNorm));
                if (found) {
                    const title = g.title || 'Sınıf Kümesi';
                    const role = found.role || 'Üye';
                    const dedupeKey = `${normName(title)}::${normName(role)}`;
                    if (seenClusterKeys.has(dedupeKey)) return;
                    seenClusterKeys.add(dedupeKey);
                    clusters.push({
                        title,
                        role,
                        stars: Number(g.stars) || 0,
                        evalCount: Number(g.evalCount) || 0
                    });
                }
            });
        });

        const projects = [];
        const pList = window.projeGruplariData || window.projectGroupsData || (typeof projeGruplariData !== 'undefined' ? projeGruplariData : []);
        if (Array.isArray(pList)) {
            pList.forEach(p => {
                if (!p) return;
                const members = Array.isArray(p.members) ? p.members : (Array.isArray(p.uyeler) ? p.uyeler : []);
                const found = members.find(m => m && (
                    (stuNo && m.no && String(m.no).trim() === stuNo) ||
                    normName(m.name || m.adSoyad) === stuNameNorm
                ));
                if (found) {
                    const ms = Array.isArray(p.milestones) ? p.milestones : [];
                    const doneMs = ms.filter(x => x && x.tamamlandi).length;
                    projects.push({
                        title: p.title || p.projeAdi || 'Proje Grubu',
                        role: found.rol || found.role || 'Üye',
                        doneMilestones: doneMs,
                        totalMilestones: ms.length,
                        rubrikToplam: p.rubrikPuanlari && p.rubrikPuanlari.toplam ? Number(p.rubrikPuanlari.toplam) : null
                    });
                }
            });
        }

        return { clusters, projects };
    }

    function aggregateFormsAndCoaching(student) {
        const stuNo = String(student.no || '').trim();
        const stuNameNorm = normName(student.adSoyad);
        const stuCls = normCls(student.sinif);

        const forms = (Array.isArray(window._cachedStudentForms) ? window._cachedStudentForms : []).filter(f => {
            if (!f) return false;
            const noMatch = stuNo && f.ogrenciNo && String(f.ogrenciNo).trim() === stuNo;
            const clsMatch = !f.sinif || !stuCls || normCls(f.sinif) === stuCls;
            const nameMatch = f.adSoyad && normName(f.adSoyad) === stuNameNorm;
            return (noMatch && clsMatch) || (nameMatch && clsMatch);
        });

        const kocList = typeof window.getKoclukSourceList === 'function' ? window.getKoclukSourceList() : (window.koclukData || []);
        const yksList = typeof window.getYksKoclukSourceList === 'function' ? window.getYksKoclukSourceList() : (window.yksKoclukData || []);

        const matchKoc = (arr) => (Array.isArray(arr) ? arr : []).find(k => k && (
            (stuNo && String(k.studentNo || k.no || '').trim() === stuNo) ||
            (normName(k.adSoyad) === stuNameNorm)
        )) || null;

        return {
            forms: forms.slice(0, 8),
            lgsKocluk: matchKoc(kocList),
            yksKocluk: matchKoc(yksList)
        };
    }

    function aggregateBehaviorMetrics(student, checklistMetrics) {
        const xpLogs = Array.isArray(student.xpLogs) ? student.xpLogs : [];
        const artmayanLogs = Array.isArray(student.artmayanLogs) ? student.artmayanLogs : [];
        const gozlemler = Array.isArray(student.gozlemler) ? student.gozlemler : [];

        const cutoff30 = Date.now() - (30 * 86400000);
        let posXp30 = 0;
        let negXp30 = 0;
        let negCount30 = 0;

        const timeline = [];
        xpLogs.forEach(l => {
            if (!l) return;
            const amt = Number(l.amount) || 0;
            const ms = parseAnyDateMs(l.date);
            if (ms >= cutoff30 || ms === 0) {
                if (amt > 0) posXp30 += amt;
                else if (amt < 0) {
                    negXp30 += Math.abs(amt);
                    negCount30++;
                }
            }
            timeline.push({
                kind: amt >= 0 ? 'pos' : 'neg',
                date: l.date || '',
                ms,
                title: amt >= 0 ? `+${amt} XP` : `${amt} XP`,
                text: l.reason || 'XP İşlemi'
            });
        });

        artmayanLogs.forEach(a => {
            if (!a) return;
            const ms = parseAnyDateMs(a.tarih);
            timeline.push({
                kind: 'neg',
                date: a.tarih || '',
                ms,
                title: `⛔ Artmayan -${a.miktar || 0}`,
                text: 'Artmayan Not Uygulaması'
            });
        });

        gozlemler.forEach(g => {
            if (!g) return;
            const ms = parseAnyDateMs(g.tarih);
            timeline.push({
                kind: 'obs',
                date: g.tarih || '',
                ms,
                title: '👁️ Öğretmen Gözlemi',
                text: g.not || ''
            });
        });

        timeline.sort((a, b) => b.ms - a.ms);

        const artmayanNot = Math.max(0, Number(student.artmayanNot) || 0);
        const totalXp = Number(student.xp) || 0;

        // Katılım & Davranış 0-100 Eksen Skoru
        const hasBehaviorSignal = checklistMetrics.hasData || xpLogs.length > 0 || artmayanNot > 0;
        let axisScore = null;
        if (hasBehaviorSignal) {
            let base = checklistMetrics.hasData ? checklistMetrics.combinedPct : 82;
            const penaltyDed = Math.min(45, (artmayanNot * 1.2) + (negCount30 * 5));
            const bonusAdd = Math.min(15, Math.floor(posXp30 / 10));
            axisScore = Math.max(0, Math.min(100, Math.round(base - penaltyDed + bonusAdd)));
        }

        return {
            hasData: hasBehaviorSignal || gozlemler.length > 0,
            totalXp,
            artmayanNot,
            posXp30,
            negXp30,
            negCount30,
            obsCount: gozlemler.length,
            timeline,
            axisScore
        };
    }

    function computeSdbStats(sdbAssessments) {
        const list = Array.isArray(sdbAssessments) ? sdbAssessments.slice() : [];
        list.sort((a, b) => parseAnyDateMs(b.date) - parseAnyDateMs(a.date));
        if (list.length === 0) {
            return { hasData: false, latest: null, list: [], sdb1: null, sdb2: null, sdb3: null, overall: null, axisScore: null };
        }
        const latest = list[0];
        const sc = latest.scores || {};
        const avgOf = (keys) => {
            const vals = keys.map(k => Number(sc[k])).filter(v => !isNaN(v) && v >= 1 && v <= 4);
            if (vals.length === 0) return null;
            return Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2));
        };
        const sdb1 = avgOf(['ozFarkindalik', 'ozDuzenleme', 'ozYansitma']);
        const sdb2 = avgOf(['iletisim', 'isBirligi', 'empati']);
        const sdb3 = avgOf(['uyum', 'esneklik', 'sorumluKarar']);
        const overall = avgOf(SDB_ALL_SKILLS.map(s => s.key));
        const axisScore = overall !== null ? Math.round((overall / 4) * 100) : null;

        return { hasData: overall !== null, latest, list, sdb1, sdb2, sdb3, overall, axisScore };
    }

    // Şeffaf, Devamsızlıksız Erken Uyarı (EWS) Motoru
    function computeEws(exam, soru, homework, checklist, behavior, sdb, record) {
        const flags = [];
        const strengths = [];

        // 1) Akademik / Sınav
        if (exam.hasData) {
            const dropPct = exam.netDeltaPct !== null ? exam.netDeltaPct : exam.puanDeltaPct;
            if (exam.consecutiveDrops >= 2 || (dropPct !== null && dropPct <= -20)) {
                flags.push({ severity: 'red', area: 'Akademik', text: `Sınav performansında belirgin düşüş (${dropPct !== null ? dropPct + '%' : 'ardışık 3 deneme'})` });
            } else if (dropPct !== null && dropPct <= -10) {
                flags.push({ severity: 'yellow', area: 'Akademik', text: `Son sınavda ${dropPct}% düşüş gözlemlendi` });
            } else if (dropPct !== null && dropPct >= 8) {
                strengths.push(`Son sınavda +%${dropPct} yükseliş trendi`);
            }
        }

        // 2) Soru Sürekliliği
        if (soru.hasData) {
            if ((soru.daysSinceLast !== null && soru.daysSinceLast >= 21) || (soru.last30.acc !== null && soru.last30.acc < 45)) {
                const reason = (soru.daysSinceLast >= 21)
                    ? `Son ${soru.daysSinceLast} gündür yeni soru girişi yapılmadı`
                    : `Son 30 gün soru başarı oranı %${soru.last30.acc} (< %45)`;
                flags.push({ severity: 'red', area: 'Soru Takibi', text: reason });
            } else if ((soru.daysSinceLast !== null && soru.daysSinceLast >= 10) || (soru.last30.acc !== null && soru.last30.acc < 60)) {
                const reason = (soru.daysSinceLast >= 10)
                    ? `Son ${soru.daysSinceLast} gündür soru girişi yok`
                    : `Son 30 gün soru başarısı %${soru.last30.acc} (< %60)`;
                flags.push({ severity: 'yellow', area: 'Soru Takibi', text: reason });
            } else if (soru.last30.total >= 120 && (soru.last30.acc === null || soru.last30.acc >= 80)) {
                strengths.push(`Son 30 günde ${soru.last30.total} soru${soru.last30.acc !== null ? ' (%' + soru.last30.acc + ' başarı)' : ''}`);
            }
        }

        // 3) Ödev & Materyal (Gelmedi hariç)
        if (homework.hasData && homework.evaluatedTotal >= 3) {
            if (homework.completionRate < 55) {
                flags.push({ severity: 'red', area: 'Ödev & Materyal', text: `Ödev teslim oranı %${homework.completionRate} (${homework.done}/${homework.evaluatedTotal})` });
            } else if (homework.completionRate < 75 || homework.materialIssues >= 2) {
                const detail = homework.completionRate < 75
                    ? `Ödev teslim oranı %${homework.completionRate} (< %75)`
                    : `${homework.materialIssues} kez materyal/ödev getirmeme kaydı`;
                flags.push({ severity: 'yellow', area: 'Ödev & Materyal', text: detail });
            } else if (homework.completionRate >= 90) {
                strengths.push(`Yüksek ödev sorumluluğu (%${homework.completionRate})`);
            }
        }

        // 4) Katılım & Davranış
        const lowParticipation = checklist.hasData && checklist.combinedPct !== null && checklist.combinedPct < 55;
        const midParticipation = checklist.hasData && checklist.combinedPct !== null && checklist.combinedPct < 70;
        if (behavior.artmayanNot >= 25 || behavior.negCount30 >= 4 || lowParticipation) {
            const parts = [];
            if (behavior.artmayanNot >= 25) parts.push(`Artmayan Not -${behavior.artmayanNot}`);
            if (behavior.negCount30 >= 4) parts.push(`son 30G'de ${behavior.negCount30} olumsuz XP`);
            if (lowParticipation) parts.push(`katılım %${checklist.combinedPct}`);
            flags.push({ severity: 'red', area: 'Katılım & Davranış', text: parts.join(', ') });
        } else if (behavior.artmayanNot >= 10 || behavior.negCount30 >= 2 || midParticipation) {
            const parts = [];
            if (behavior.artmayanNot >= 10) parts.push(`Artmayan Not -${behavior.artmayanNot}`);
            if (behavior.negCount30 >= 2) parts.push(`son 30G'de ${behavior.negCount30} olumsuz XP`);
            if (midParticipation) parts.push(`katılım %${checklist.combinedPct}`);
            flags.push({ severity: 'yellow', area: 'Katılım & Davranış', text: parts.join(', ') });
        } else if (checklist.hasData && checklist.combinedPct >= 85) {
            strengths.push(`Ders içi yüksek katılım (%${checklist.combinedPct})`);
        }

        // 5) MEB Maarif SDB
        if (sdb.hasData) {
            const minComp = Math.min(...[sdb.sdb1, sdb.sdb2, sdb.sdb3].filter(v => v !== null));
            if (minComp < 1.75) {
                flags.push({ severity: 'red', area: 'Maarif SDB', text: `Sosyal-duygusal beceri bileşenlerinden biri destek gerektiriyor (${minComp}/4)` });
            } else if (minComp < 2.2) {
                flags.push({ severity: 'yellow', area: 'Maarif SDB', text: `Sosyal-duygusal beceri gelişim takibi önerilir (${minComp}/4)` });
            } else if (sdb.overall >= 3.3) {
                strengths.push(`Güçlü sosyal-duygusal profil (SDB ${sdb.overall}/4)`);
            }
        }

        // Yaklaşan / geciken görüşme & müdahale takibi sayısı
        const todayISO = getTodayISO();
        let overdueCount = 0;
        (record.parentMeetings || []).forEach(m => {
            if (m && m.status !== 'tamamlandi' && m.followUpDate) {
                const diff = daysBetweenISO(todayISO, m.followUpDate);
                if (diff !== null && diff <= 3) overdueCount++;
            }
        });
        (record.interventions || []).forEach(iv => {
            if (iv && iv.status !== 'tamamlandi' && iv.reviewDate) {
                const diff = daysBetweenISO(todayISO, iv.reviewDate);
                if (diff !== null && diff <= 3) overdueCount++;
            }
        });

        const redCount = flags.filter(f => f.severity === 'red').length;
        const yellowCount = flags.filter(f => f.severity === 'yellow').length;

        let level = 'green';
        let label = '🟢 Yolunda';
        let rank = 0;
        let badgeColor = '#059669';
        let badgeBg = 'rgba(16,185,129,0.12)';
        if (redCount >= 1 || yellowCount >= 2) {
            level = 'red';
            label = '🔴 Öncelikli Destek';
            rank = 2;
            badgeColor = '#dc2626';
            badgeBg = 'rgba(239,68,68,0.12)';
        } else if (yellowCount === 1) {
            level = 'yellow';
            label = '🟡 Yakın İzleme';
            rank = 1;
            badgeColor = '#d97706';
            badgeBg = 'rgba(245,158,11,0.14)';
        }

        return { level, rank, label, badgeColor, badgeBg, flags, strengths, overdueCount };
    }

    function buildStudent360Profile(student) {
        const key = getStudentKey(student);
        const record = getOrCreateTrackingRecord(student, false);
        const exam = aggregateExamMetrics(student);
        const soru = aggregateSoruMetrics(student);
        const homework = aggregateHomeworkMetrics(student);
        const checklist = aggregateChecklistMetrics(student);
        const behavior = aggregateBehaviorMetrics(student, checklist);
        const groups = aggregateGroupsAndProjects(student);
        const formsAndCoaching = aggregateFormsAndCoaching(student);
        const sdb = computeSdbStats(record.sdbAssessments);
        const ews = computeEws(exam, soru, homework, checklist, behavior, sdb, record);

        const meetingsSorted = (record.parentMeetings || []).slice().sort((a, b) => parseAnyDateMs(b.date) - parseAnyDateMs(a.date));
        const interventionsSorted = (record.interventions || []).slice().sort((a, b) => parseAnyDateMs(b.startDate) - parseAnyDateMs(a.startDate));
        const activeInterventions = interventionsSorted.filter(iv => iv && iv.status !== 'tamamlandi');

        const phone = student.veliTelefon || student.veliTel || student.telefon || student.tel || '';
        const vakStyle = student.vak || student.ogrenmeStili || 'Belirtilmedi';

        return {
            key,
            student,
            phone,
            vakStyle,
            record,
            exam,
            soru,
            homework,
            checklist,
            behavior,
            groups,
            formsAndCoaching,
            sdb,
            ews,
            meetings: meetingsSorted,
            lastMeeting: meetingsSorted[0] || null,
            interventions: interventionsSorted,
            activeInterventions,
            radarAxes: [
                { key: 'academic', label: 'Akademik / Sınav',   score: exam.axisScore },
                { key: 'soru',     label: 'Soru Sürekliliği',   score: soru.axisScore },
                { key: 'homework', label: 'Ödev & Materyal',    score: homework.axisScore },
                { key: 'behavior', label: 'Katılım & Davranış', score: behavior.axisScore },
                { key: 'sdb',      label: 'Maarif SDB',         score: sdb.axisScore }
            ]
        };
    }

    // ─────────────────────────────────────────────────────────────
    // ÇIKTI & PAYLAŞIM MOTORU (WA · BiP · A4 PDF · GEMİNİ AI — KVKK UYUMLU)
    // ─────────────────────────────────────────────────────────────
    function buildParentSummaryText(profile, platform = 'wa') {
        const isBip = platform === 'bip';
        const b = (t) => (isBip ? t : `*${t}*`);
        const it = (t) => (isBip ? t : `_${t}_`);
        const platformTag = isBip ? ' (BiP)' : '';
        const s = profile.student;
        const lines = [
            `🎓 ${b(`360° ÖĞRENCİ GELİŞİM ÖZETİ${platformTag}`)}`,
            `👤 ${b('Öğrenci:')} ${s.no ? s.no + ' - ' : ''}${s.adSoyad || ''}`,
            `🏫 ${b('Sınıf:')} ${s.sinif || '-'}${profile.vakStyle && profile.vakStyle !== 'Belirtilmedi' ? ` · 🧠 ${b('Öğrenme Stili:')} ${profile.vakStyle}` : ''}`,
            '',
            'Değerli Velimiz,',
            'Öğrencimizin güncel akademik ve süreç takip özeti aşağıda paylaşılmıştır:',
            ''
        ];

        if (profile.exam.hasData && profile.exam.latest) {
            const lat = profile.exam.latest;
            const scoreTxt = lat.totalNet !== null ? `${lat.totalNet} Net` : (lat.puan !== null ? `${lat.puan} Puan` : '—');
            const deltaTxt = profile.exam.netDelta !== null
                ? ` (Öncekine göre ${profile.exam.netDelta >= 0 ? '+' : ''}${profile.exam.netDelta} net)`
                : '';
            lines.push(`📈 ${b('Sınav Durumu:')} ${lat.title} — ${scoreTxt}${deltaTxt}`);
        }

        if (profile.soru.hasData) {
            const s30 = profile.soru.last30;
            lines.push(`📊 ${b('Soru Çözümü (Son 30 Gün):')} ${s30.total} soru${s30.acc !== null ? ` (%${s30.acc} başarı)` : ''} · ${s30.activeDays} aktif gün`);
        }

        if (profile.homework.hasData || profile.checklist.hasData) {
            const parts = [];
            if (profile.homework.hasData) parts.push(`%${profile.homework.completionRate} ödev teslimi (${profile.homework.done}/${profile.homework.evaluatedTotal})`);
            if (profile.checklist.hasData && profile.checklist.combinedPct !== null) parts.push(`ders içi katılım %${profile.checklist.combinedPct}`);
            lines.push(`📚 ${b('Ödev & Katılım:')} ${parts.join(' · ')}`);
        }

        if (profile.sdb.hasData) {
            lines.push(`🌱 ${b('Sosyal-Duygusal Gelişim (MEB SDB):')} Benlik ${profile.sdb.sdb1 ?? '-'}/4 · Sosyal Yaşam ${profile.sdb.sdb2 ?? '-'}/4 · Ortak Beceriler ${profile.sdb.sdb3 ?? '-'}/4`);
        }

        // KVKK: Yalnızca veli raporuna dahil edilmesi onaylanan görüşmeler ve aktif hedefler eklenir!
        // teacherPrivateNote ve includeInParentReport !== true kayıtları ASLA dahil edilmez!
        const publicMeetings = profile.meetings.filter(m => m && m.includeInParentReport === true && m.decisions);
        if (publicMeetings.length > 0) {
            lines.push(`🤝 ${b('Ortak Karar (' + formatDateTR(publicMeetings[0].date) + '):')} ${publicMeetings[0].decisions}`);
        }

        if (profile.activeInterventions.length > 0) {
            const iv = profile.activeInterventions[0];
            lines.push(`🎯 ${b('Güncel Gelişim Hedefi:')} ${iv.goal}`);
        }

        lines.push('');
        lines.push('Destek ve iş birliğiniz için teşekkür ederiz.');
        lines.push(it('Proje Tabanlı Ders İşleme Sistemi — otomatik oluşturulmuştur.'));

        return lines.join('\n');
    }

    function shareStudentProfileWA(studentKey) {
        const student = findStudentByKey(studentKey);
        if (!student) return;
        const profile = buildStudent360Profile(student);
        const text = buildParentSummaryText(profile, 'wa');
        window.open('https://api.whatsapp.com/send/?text=' + encodeURIComponent(text), '_blank');
    }

    function shareStudentProfileBip(studentKey) {
        const student = findStudentByKey(studentKey);
        if (!student) return;
        const profile = buildStudent360Profile(student);
        const text = buildParentSummaryText(profile, 'bip');
        const title = `${student.adSoyad || 'Öğrenci'} - 360° Gelişim Özeti`;
        if (typeof window.shareViaBip === 'function') {
            window.shareViaBip(text, title, profile.phone);
        } else {
            if (typeof window.copyTextToClipboard === 'function') window.copyTextToClipboard(text);
            window.open('https://web.bip.com/', '_blank');
        }
    }

    function printStudent360Card(studentKey) {
        const student = findStudentByKey(studentKey);
        if (!student) return;
        const p = buildStudent360Profile(student);
        const win = window.open('', '_blank');
        if (!win) return alert('Yazdırma penceresi tarayıcı tarafından engellendi. Lütfen açılır pencerelere izin verin.');

        const publicMeetings = p.meetings.filter(m => m && m.includeInParentReport === true).slice(0, 4);
        const sdbRowsHtml = p.sdb.hasData
            ? SDB_GROUPS.map(g => {
                const sc = p.sdb.latest.scores || {};
                const skillsHtml = g.skills.map(sk => {
                    const v = Number(sc[sk.key]) || 0;
                    const pct = v > 0 ? Math.round((v / 4) * 100) : 0;
                    return `<div style="margin-bottom:5px;">
                        <div style="display:flex;justify-content:space-between;font-size:11px;"><span>${esc(sk.label)}</span><strong>${v > 0 ? v + '/4' : '—'}</strong></div>
                        <div style="height:6px;background:#e2e8f0;border-radius:3px;overflow:hidden;"><div style="width:${pct}%;height:100%;background:${g.color};"></div></div>
                    </div>`;
                }).join('');
                return `<div style="border:1px solid #cbd5e1;border-radius:8px;padding:10px;">
                    <div style="font-size:11.5px;font-weight:800;color:${g.color};margin-bottom:6px;">${esc(g.code)} · ${esc(g.title)}</div>
                    ${skillsHtml}
                </div>`;
            }).join('')
            : '<div style="font-size:12px;color:#64748b;padding:8px 0;">Henüz dönemsel SDB değerlendirmesi girilmemiştir.</div>';

        const examsRowsHtml = p.exam.list.slice(-5).reverse().map(ex => `
            <tr>
                <td>${esc(formatDateTR(ex.date))}</td>
                <td>${esc(ex.title)}</td>
                <td style="text-align:center;font-weight:700;">${ex.totalNet !== null ? ex.totalNet : '—'}</td>
                <td style="text-align:center;">${ex.puan !== null ? ex.puan : '—'}</td>
                <td style="text-align:center;">${esc(ex.rankSinif)}</td>
            </tr>`).join('');

        const html = `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8">
<title>360° Öğrenci Gelişim Karnesi — ${esc(student.adSoyad)}</title>
<style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 0; padding: 12px; font-size: 12px; }
    .sheet { border: 2px solid #1e293b; border-radius: 12px; padding: 18px; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #cbd5e1; padding-bottom: 10px; margin-bottom: 14px; }
    .kpi-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin-bottom: 14px; }
    .kpi { border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px; text-align: center; background: #f8fafc; }
    .kpi .lbl { font-size: 10px; color: #64748b; text-transform: uppercase; font-weight: 700; }
    .kpi .val { font-size: 16px; font-weight: 800; color: #0f172a; margin-top: 3px; }
    h3 { font-size: 13px; margin: 12px 0 6px; color: #1e3a8a; border-left: 4px solid #3b82f6; padding-left: 8px; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 10px; }
    th, td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; }
    th { background: #f1f5f9; }
    .sdb-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
    .sign { display: flex; justify-content: space-between; margin-top: 26px; padding: 0 30px; font-size: 11.5px; }
    @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
</style>
</head>
<body>
<div class="sheet">
    <div class="head">
        <div>
            <div style="font-size:10px;font-weight:800;color:#2563eb;letter-spacing:0.8px;">PROJE TABANLI DERS İŞLEME • MEB MAARİF MODELİ BÜTÜNCÜL TAKİP</div>
            <h1 style="margin:4px 0 2px;font-size:20px;">🎓 360° Öğrenci Gelişim Karnesi</h1>
            <div style="font-size:13px;font-weight:700;">${esc(student.no || '-')} - ${esc(student.adSoyad)} &nbsp;|&nbsp; Sınıf: ${esc(student.sinif || '-')} &nbsp;|&nbsp; VAK: ${esc(p.vakStyle)}</div>
        </div>
        <div style="text-align:right;font-size:11px;color:#475569;">
            <div><strong>Tarih:</strong> ${new Date().toLocaleDateString('tr-TR')}</div>
            ${student.ilgiAlani ? `<div><strong>İlgi Alanı:</strong> ${esc(student.ilgiAlani)}</div>` : ''}
        </div>
    </div>

    <div class="kpi-grid">
        <div class="kpi"><div class="lbl">Son Sınav</div><div class="val">${p.exam.latest ? (p.exam.latest.totalNet !== null ? p.exam.latest.totalNet + ' Net' : (p.exam.latest.puan ?? '—')) : '—'}</div></div>
        <div class="kpi"><div class="lbl">Soru (30G)</div><div class="val">${p.soru.last30.total}</div></div>
        <div class="kpi"><div class="lbl">Ödev Teslimi</div><div class="val">${p.homework.completionRate !== null ? '%' + p.homework.completionRate : '—'}</div></div>
        <div class="kpi"><div class="lbl">Katılım / XP</div><div class="val">${p.checklist.combinedPct !== null ? '%' + p.checklist.combinedPct : (p.behavior.totalXp + ' XP')}</div></div>
        <div class="kpi"><div class="lbl">Maarif SDB</div><div class="val">${p.sdb.overall !== null ? p.sdb.overall + '/4' : '—'}</div></div>
    </div>

    ${p.exam.hasData ? `
    <h3>📈 Son Sınav Performansı</h3>
    <table>
        <thead><tr><th>Tarih</th><th>Sınav Adı</th><th style="text-align:center;">Toplam Net</th><th style="text-align:center;">Puan</th><th style="text-align:center;">Sınıf Sıra</th></tr></thead>
        <tbody>${examsRowsHtml}</tbody>
    </table>` : ''}

    <h3>🌱 MEB Türkiye Yüzyılı Maarif Modeli — Sosyal-Duygusal Gelişim (SDB)</h3>
    <div class="sdb-grid">${sdbRowsHtml}</div>

    ${p.activeInterventions.length > 0 ? `
    <h3>🎯 Güncel Gelişim Hedefleri ve Destek Aksiyonları</h3>
    <ul>${p.activeInterventions.map(iv => `<li><strong>${esc(iv.area)}:</strong> ${esc(iv.goal)} — <em>${esc(iv.action)}</em></li>`).join('')}</ul>` : ''}

    ${publicMeetings.length > 0 ? `
    <h3>🤝 Veli İş Birliği ve Ortak Kararlar</h3>
    <ul>${publicMeetings.map(m => `<li><strong>${esc(formatDateTR(m.date))} (${esc(m.person)}):</strong> ${esc(m.decisions || m.summary)}</li>`).join('')}</ul>` : ''}

    <div class="sign">
        <div style="text-align:center;"><strong>Sınıf / Branş Öğretmeni</strong><br><br>İmza: ..............................</div>
        <div style="text-align:center;"><strong>Veli Bilgilendirme Onayı</strong><br><br>İmza: ..............................</div>
    </div>
</div>
<script>window.onload = () => setTimeout(() => window.print(), 600);<\/script>
</body>
</html>`;
        win.document.write(html);
        win.document.close();
    }

    function buildAi360Prompt(profile) {
        const s = profile.student;
        const lines = [
            'Sen deneyimli bir Türk eğitim koçu ve MEB Türkiye Yüzyılı Maarif Modeli uzmanısın.',
            'Aşağıdaki öğrencinin 360° bütünsel verilerini analiz ederek öğretmen ve veli için somut, uygulanabilir ve yapıcı bir gelişim & destek raporu hazırla.',
            '',
            '========================================',
            'ÖĞRENCİ PROFİLİ',
            '========================================',
            `Ad Soyad      : ${s.adSoyad || '-'}`,
            `Sınıf / No    : ${s.sinif || '-'} / ${s.no || '-'}`,
            `Öğrenme Stili : ${profile.vakStyle}`,
            `İlgi Alanı    : ${s.ilgiAlani || 'Belirtilmedi'}`,
            `Genel Durum   : ${profile.ews.label}`,
            '',
            '========================================',
            '5 EKSENLİ 360° SKORLAR (0-100)',
            '========================================',
            ...profile.radarAxes.map(a => `- ${a.label}: ${a.score !== null ? a.score + '/100' : 'Veri yok'}`),
            '',
            '========================================',
            'AKADEMİK, SORU VE ÖDEV ÖZETİ',
            '========================================',
            `- Sınav Sayısı: ${profile.exam.count} | Son Sınav: ${profile.exam.latest ? `${profile.exam.latest.title} (Net: ${profile.exam.latest.totalNet ?? '-'}, Puan: ${profile.exam.latest.puan ?? '-'})` : 'Yok'}`,
            `- Soru Çözümü (Son 30 Gün): ${profile.soru.last30.total} soru (${profile.soru.last30.d}D/${profile.soru.last30.y}Y/${profile.soru.last30.b}B, Başarı: ${profile.soru.last30.acc !== null ? '%' + profile.soru.last30.acc : '-'}, Aktif Gün: ${profile.soru.last30.activeDays}, Yeni Nesil Oranı: %${profile.soru.last30.ynRatio})`,
            `- Ders Dağılımı (30G): ${profile.soru.bySubject30.length > 0 ? profile.soru.bySubject30.map(x => `${x.label}: ${x.total}`).join(', ') : 'Kayıt yok'}`,
            `- Ödev Durumu: ${profile.homework.hasData ? `%${profile.homework.completionRate} (${profile.homework.done}/${profile.homework.evaluatedTotal}, Getirmedi: ${profile.homework.getirmedi}, Materyali Yok: ${profile.homework.materyaliYok})` : 'Kayıt yok'}`,
            `- Ders İçi Katılım / XP: Katılım ${profile.checklist.combinedPct !== null ? '%' + profile.checklist.combinedPct : '-'} | Toplam XP: ${profile.behavior.totalXp} | Artmayan Not: -${profile.behavior.artmayanNot}`,
            `- Maarif SDB: ${profile.sdb.hasData ? `Genel ${profile.sdb.overall}/4 (SDB1 Benlik: ${profile.sdb.sdb1}, SDB2 Sosyal: ${profile.sdb.sdb2}, SDB3 Ortak: ${profile.sdb.sdb3})` : 'Henüz değerlendirilmedi'}`
        ];

        if (profile.ews.flags.length > 0) {
            lines.push('', 'DİKKAT SİNYALLERİ:');
            profile.ews.flags.forEach(f => lines.push(`- [${f.area}] ${f.text}`));
        }
        if (profile.activeInterventions.length > 0) {
            lines.push('', 'AKTİF DESTEK PLANLARI:');
            profile.activeInterventions.forEach(iv => lines.push(`- (Düzey ${iv.tier} · ${iv.area}) Hedef: ${iv.goal} | Aksiyon: ${iv.action}`));
        }

        lines.push(
            '',
            '========================================',
            'İSTENEN ÇIKTI FORMATI',
            '========================================',
            '1. Güçlü Yönler ve Öğrenme Stiline (VAK) Uygun Çalışma Stratejisi',
            '2. Öncelikli Gelişim Alanları ve Kök Neden Değerlendirmesi',
            '3. Önümüzdeki 2 Hafta İçin Somut Öğrenci Eylem Planı',
            '4. Veliye İletilebilecek Kısa, Yapıcı ve Motive Edici Ev Destek Önerisi (3 madde)'
        );

        return lines.join('\n');
    }

    async function copyTextSafe(text) {
        try {
            if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                await navigator.clipboard.writeText(text);
                return true;
            }
        } catch (_) {}
        try {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.setAttribute('readonly', '');
            ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
            document.body.appendChild(ta);
            ta.focus();
            ta.select();
            const ok = document.execCommand('copy');
            document.body.removeChild(ta);
            return Boolean(ok);
        } catch (_) {
            return false;
        }
    }

    async function launchAi360Prompt(studentKey) {
        const student = findStudentByKey(studentKey);
        if (!student) return;
        const profile = buildStudent360Profile(student);
        const promptText = buildAi360Prompt(profile);
        state.lastAiPrompt = promptText;

        const copied = await copyTextSafe(promptText);
        const box = document.getElementById('ot-ai-prompt-box');
        if (box) {
            box.style.display = 'block';
            box.innerHTML = `
                <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
                    <strong style="color:#6d28d9;font-size:13px;">${copied ? '✅ 360° AI Promptu Panoya Kopyalandı!' : '⚠️ Prompt Hazırlandı (Aşağıdan Kopyalayabilirsiniz)'}</strong>
                    <div style="display:flex;gap:6px;">
                        <button type="button" class="btn" onclick="OgrenciTakipUI.copyLastAiPrompt()" style="padding:4px 10px;font-size:11.5px;background:#7c3aed;color:#fff;border-radius:6px;">📋 Tekrar Kopyala</button>
                        <button type="button" class="btn" onclick="OgrenciTakipUI.openGemini()" style="padding:4px 10px;font-size:11.5px;background:#2563eb;color:#fff;border-radius:6px;">✨ Gemini'yi Aç</button>
                        <button type="button" class="btn btn-clear" onclick="document.getElementById('ot-ai-prompt-box').style.display='none'" style="padding:4px 8px;font-size:11.5px;">✕</button>
                    </div>
                </div>
                <textarea readonly style="width:100%;height:130px;font-family:monospace;font-size:11px;padding:8px;border-radius:6px;border:1px solid var(--border);background:var(--input-bg);color:var(--text-main);">${esc(promptText)}</textarea>
            `;
        }
        toast(copied ? '✨ 360° AI Promptu panoya kopyalandı! Gemini açılıyor...' : '✨ Prompt hazırlandı.', 'info');
        openGemini();
    }

    function openGemini() {
        const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
        const isAndroid = /Android/i.test(ua);
        if (isAndroid) {
            const intentUrl = 'intent://gemini.google.com/app#Intent;scheme=https;package=com.google.android.apps.bard;S.browser_fallback_url=https%3A%2F%2Fgemini.google.com%2Fapp;end';
            window.location.href = intentUrl;
        } else {
            window.open('https://gemini.google.com/app', '_blank');
        }
    }

    // ─────────────────────────────────────────────────────────────
    // ANA RENDER VE ALT GÖRÜNÜMLER
    // ─────────────────────────────────────────────────────────────
    async function initAndRender(forceCloudRefresh = false) {
        const root = document.getElementById('ogrenci-takip-root');
        if (!root) return;

        // Mevcut sınıfları al ve ilk sınıf yoksa varsayılan seçimi ayarla
        renderRoot();
        const updated = await ensureSoruCache(forceCloudRefresh);
        if (updated && !(typeof window.isUIActive === 'function' && window.isUIActive())) {
            renderRoot();
        }
    }

    function refreshIfActive() {
        const tabEl = document.getElementById('tab-ogrenci-takip');
        if (tabEl && tabEl.classList.contains('active')) {
            renderRoot();
        }
    }

    function renderRoot() {
        const root = document.getElementById('ogrenci-takip-root');
        if (!root) return;
        destroyCharts();

        if (state.view === 'profile' && state.selectedStudentKey) {
            const stu = findStudentByKey(state.selectedStudentKey);
            if (stu) {
                renderProfileView(root, stu);
                return;
            }
            state.view = 'class';
            state.selectedStudentKey = null;
        }
        renderClassOverview(root);
    }

    function renderClassOverview(root) {
        const allStudents = getStudentsList();
        const classes = [...new Set(allStudents.map(s => s && s.sinif).filter(c => c && String(c).trim() !== ''))].sort();

        if (state.selectedClass && !classes.includes(state.selectedClass)) {
            state.selectedClass = '';
        }

        let filteredStudents = allStudents.filter(s => s && s.adSoyad);
        if (state.selectedClass) {
            const targetCls = normCls(state.selectedClass);
            filteredStudents = filteredStudents.filter(s => normCls(s.sinif) === targetCls);
        }
        if (state.searchQuery.trim()) {
            const q = normName(state.searchQuery);
            filteredStudents = filteredStudents.filter(s =>
                normName(s.adSoyad).includes(q) || String(s.no || '').includes(q)
            );
        }

        const allProfiles = filteredStudents.map(s => buildStudent360Profile(s));
        const greenCount = allProfiles.filter(p => p.ews.level === 'green').length;
        const yellowCount = allProfiles.filter(p => p.ews.level === 'yellow').length;
        const redCount = allProfiles.filter(p => p.ews.level === 'red').length;
        const totalOverdue = allProfiles.reduce((sum, p) => sum + p.ews.overdueCount, 0);

        const hwProfiles = allProfiles.filter(p => p.homework.hasData);
        const avgHw = hwProfiles.length > 0
            ? Math.round(hwProfiles.reduce((s, p) => s + p.homework.completionRate, 0) / hwProfiles.length)
            : null;
        const activeSoruCount = allProfiles.filter(p => p.soru.last30.total > 0).length;
        const vakCount = allProfiles.filter(p => p.vakStyle && p.vakStyle !== 'Belirtilmedi').length;

        let visibleProfiles = allProfiles;
        if (state.statusFilter !== 'all') {
            visibleProfiles = visibleProfiles.filter(p => p.ews.level === state.statusFilter);
        }

        visibleProfiles.sort((a, b) => {
            if (state.sortBy === 'risk') {
                if (b.ews.rank !== a.ews.rank) return b.ews.rank - a.ews.rank;
                return (parseInt(a.student.no, 10) || 0) - (parseInt(b.student.no, 10) || 0);
            }
            if (state.sortBy === 'name') return String(a.student.adSoyad || '').localeCompare(String(b.student.adSoyad || ''), 'tr');
            if (state.sortBy === 'homework') return (a.homework.completionRate ?? 999) - (b.homework.completionRate ?? 999);
            if (state.sortBy === 'soru') return (b.soru.last30.total || 0) - (a.soru.last30.total || 0);
            return (parseInt(a.student.no, 10) || 0) - (parseInt(b.student.no, 10) || 0);
        });

        const rowsHtml = visibleProfiles.length === 0
            ? `<tr><td colspan="8" style="text-align:center;padding:28px;color:var(--text-muted);">Filtreye uygun öğrenci bulunamadı.</td></tr>`
            : visibleProfiles.map(p => {
                const s = p.student;
                const vakIcon = p.vakStyle.includes('Görsel') ? '👁️'
                    : (p.vakStyle.includes('İşitsel') ? '🎧' : (p.vakStyle.includes('Kinestetik') ? '✋' : ''));
                const ewsTip = p.ews.flags.length > 0
                    ? p.ews.flags.map(f => `${f.area}: ${f.text}`).join(' | ')
                    : 'Tüm takip göstergeleri yolunda';

                const examText = p.exam.latest
                    ? `<strong>${p.exam.latest.totalNet !== null ? p.exam.latest.totalNet + ' Net' : (p.exam.latest.puan ?? '—')}</strong>` +
                      (p.exam.netDelta !== null
                          ? ` <span style="font-size:11px;font-weight:700;color:${p.exam.netDelta >= 0 ? '#059669' : '#dc2626'};">(${p.exam.netDelta >= 0 ? '↗ +' : '↘ '}${p.exam.netDelta})</span>`
                          : '')
                    : '<span style="color:var(--text-muted);">—</span>';

                const soruText = p.soru.last30.total > 0
                    ? `<strong>${p.soru.last30.total}</strong>` + (p.soru.last30.acc !== null ? ` <span style="font-size:11px;color:#059669;">(%${p.soru.last30.acc})</span>` : '') +
                      `<div style="font-size:10.5px;color:var(--text-muted);">${p.soru.last30.activeDays} gün aktif</div>`
                    : '<span style="color:var(--text-muted);">—</span>';

                const hwText = p.homework.hasData
                    ? `<div style="font-weight:700;color:${p.homework.completionRate >= 75 ? '#059669' : (p.homework.completionRate >= 55 ? '#d97706' : '#dc2626')};">%${p.homework.completionRate}</div>
                       <div style="font-size:10.5px;color:var(--text-muted);">${p.homework.done}/${p.homework.evaluatedTotal} ödev</div>`
                    : '<span style="color:var(--text-muted);">—</span>';

                const partText = `<div>${p.checklist.combinedPct !== null ? `<strong>%${p.checklist.combinedPct}</strong> · ` : ''}<span>${p.behavior.totalXp} XP</span></div>` +
                    (p.behavior.artmayanNot > 0 ? `<div style="font-size:10.5px;color:#dc2626;font-weight:700;">Artmayan: -${p.behavior.artmayanNot}</div>` : '');

                const sdbMtgText = `<div>${p.sdb.overall !== null ? `SDB: <strong>${p.sdb.overall}/4</strong>` : '<span style="color:var(--text-muted);">SDB: —</span>'}</div>` +
                    `<div style="font-size:10.5px;color:var(--text-muted);">${p.lastMeeting ? 'Görüşme: ' + formatDateTR(p.lastMeeting.date) : 'Görüşme yok'}${p.ews.overdueCount > 0 ? ' <span style="color:#dc2626;font-weight:800;">🔔</span>' : ''}</div>`;

                const safeKeyAttr = esc(p.key);
                return `
                <tr style="border-bottom:1px solid var(--border);">
                    <td style="padding:10px 8px;">
                        <div style="font-weight:700;color:var(--text-main);cursor:pointer;" onclick="OgrenciTakipUI.openProfile('${safeKeyAttr}')">
                            ${esc(s.no || '-')} - ${esc(s.adSoyad)} ${vakIcon ? `<span title="${esc(p.vakStyle)}">${vakIcon}</span>` : ''}
                        </div>
                        <div style="font-size:11px;color:var(--text-muted);">${esc(s.sinif || '-')}</div>
                    </td>
                    <td style="padding:10px 8px;">
                        <span title="${esc(ewsTip)}" style="display:inline-block;font-size:11px;font-weight:800;padding:3px 9px;border-radius:12px;background:${p.ews.badgeBg};color:${p.ews.badgeColor};white-space:nowrap;">
                            ${p.ews.label}
                        </span>
                        ${p.ews.flags.length > 0 ? `<div style="font-size:10.5px;color:var(--text-muted);margin-top:3px;max-width:190px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${esc(ewsTip)}">${esc(p.ews.flags[0].text)}</div>` : ''}
                    </td>
                    <td style="padding:10px 8px;font-size:12.5px;">${examText}</td>
                    <td style="padding:10px 8px;font-size:12.5px;">${soruText}</td>
                    <td style="padding:10px 8px;font-size:12.5px;">${hwText}</td>
                    <td style="padding:10px 8px;font-size:12.5px;">${partText}</td>
                    <td style="padding:10px 8px;font-size:12px;">${sdbMtgText}</td>
                    <td style="padding:10px 8px;white-space:nowrap;">
                        <div style="display:inline-flex;gap:5px;">
                            <button type="button" class="btn" onclick="OgrenciTakipUI.openProfile('${safeKeyAttr}')" style="padding:5px 10px;font-size:11.5px;background:var(--primary);color:#fff;border-radius:6px;font-weight:700;">
                                <i class="fas fa-id-card me-1"></i> 360° Dosya
                            </button>
                            <button type="button" class="btn" onclick="OgrenciTakipUI.shareWA('${safeKeyAttr}')" style="padding:5px 8px;font-size:11.5px;background:#25D366;color:#fff;border-radius:6px;" title="Veliye WA Gelişim Özeti">
                                <i class="fab fa-whatsapp"></i>
                            </button>
                            <button type="button" class="btn" onclick="OgrenciTakipUI.shareBip('${safeKeyAttr}')" style="padding:5px 8px;font-size:11.5px;background:#00B2FF;color:#fff;border-radius:6px;" title="Veliye BiP Gelişim Özeti">
                                <i class="fas fa-comment-dots"></i>
                            </button>
                        </div>
                    </td>
                </tr>`;
            }).join('');

        root.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px;">
                <div>
                    <h2 style="margin:0;display:flex;align-items:center;gap:8px;">🎓 10. Öğrenci Takibi <span style="font-size:12px;font-weight:700;background:rgba(79,70,229,0.12);color:#4f46e5;padding:3px 10px;border-radius:12px;">360° Gelişim &amp; Erken Uyarı</span></h2>
                    <p style="margin:4px 0 0 0;font-size:12.5px;color:var(--text-muted);">Tüm modüllerdeki akademik, soru, ödev, katılım, MEB Maarif SDB, veli görüşmesi ve destek planı verilerini tek ekranda izleyin.</p>
                </div>
                <button type="button" class="btn" onclick="OgrenciTakipUI.refreshCloud()" style="background:var(--secondary);color:#fff;padding:8px 14px;border-radius:8px;font-size:12.5px;font-weight:700;">
                    <i class="fas fa-sync-alt me-1"></i> Canlı Verileri Yenile
                </button>
            </div>

            <!-- 5 KPI Kartı -->
            <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(170px, 1fr));gap:12px;margin-bottom:16px;">
                <div class="form-box" style="margin:0;padding:14px;border-top:3px solid var(--primary);">
                    <div style="font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;">👥 Takip Edilen Öğrenci</div>
                    <div style="font-size:24px;font-weight:800;color:var(--text-main);margin-top:4px;">${allProfiles.length}</div>
                    <div style="font-size:11.5px;color:var(--text-muted);">VAK tanımlı: ${vakCount}</div>
                </div>
                <div class="form-box" style="margin:0;padding:14px;border-top:3px solid #10b981;">
                    <div style="font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;">🚦 Erken Uyarı (MTSS)</div>
                    <div style="font-size:16px;font-weight:800;margin-top:6px;display:flex;gap:10px;flex-wrap:wrap;">
                        <span style="color:#059669;">🟢 ${greenCount}</span>
                        <span style="color:#d97706;">🟡 ${yellowCount}</span>
                        <span style="color:#dc2626;">🔴 ${redCount}</span>
                    </div>
                    <div style="font-size:11px;color:var(--text-muted);margin-top:3px;">Şeffaf 5 eksenli takip</div>
                </div>
                <div class="form-box" style="margin:0;padding:14px;border-top:3px solid #3b82f6;">
                    <div style="font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;">📚 Ödev Ortalaması</div>
                    <div style="font-size:24px;font-weight:800;color:#2563eb;margin-top:4px;">${avgHw !== null ? '%' + avgHw : '—'}</div>
                    <div style="font-size:11.5px;color:var(--text-muted);">${hwProfiles.length} öğrencide ödev verisi</div>
                </div>
                <div class="form-box" style="margin:0;padding:14px;border-top:3px solid #8b5cf6;">
                    <div style="font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;">📊 Aktif Soru Takibi (30G)</div>
                    <div style="font-size:24px;font-weight:800;color:#7c3aed;margin-top:4px;">${activeSoruCount} <span style="font-size:13px;font-weight:600;color:var(--text-muted);">/ ${allProfiles.length}</span></div>
                    <div style="font-size:11.5px;color:var(--text-muted);">Son 30 günde giriş yapan</div>
                </div>
                <div class="form-box" style="margin:0;padding:14px;border-top:3px solid ${totalOverdue > 0 ? '#ef4444' : '#64748b'};">
                    <div style="font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;">🔔 Yaklaşan Takipler</div>
                    <div style="font-size:24px;font-weight:800;color:${totalOverdue > 0 ? '#dc2626' : 'var(--text-main)'};margin-top:4px;">${totalOverdue}</div>
                    <div style="font-size:11.5px;color:var(--text-muted);">Görüşme / MTSS kontrolü</div>
                </div>
            </div>

            <!-- Filtre Çubuğu -->
            <div class="form-box" style="margin:0 0 16px 0;padding:14px;">
                <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(170px, 1fr));gap:10px;align-items:end;">
                    <div>
                        <label style="font-size:11.5px;font-weight:700;display:block;margin-bottom:4px;">🏫 Sınıf:</label>
                        <select id="ot-class-filter" onchange="OgrenciTakipUI.setFilter('selectedClass', this.value)" style="width:100%;padding:8px 10px;border-radius:6px;border:1px solid var(--border);background:var(--input-bg);color:var(--text-main);font-weight:600;">
                            <option value="">Tüm Sınıflar (${allStudents.length})</option>
                            ${classes.map(c => `<option value="${esc(c)}" ${state.selectedClass === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
                        </select>
                    </div>
                    <div>
                        <label style="font-size:11.5px;font-weight:700;display:block;margin-bottom:4px;">🚦 Durum Filtresi:</label>
                        <select id="ot-status-filter" onchange="OgrenciTakipUI.setFilter('statusFilter', this.value)" style="width:100%;padding:8px 10px;border-radius:6px;border:1px solid var(--border);background:var(--input-bg);color:var(--text-main);font-weight:600;">
                            <option value="all" ${state.statusFilter === 'all' ? 'selected' : ''}>Tümü (${allProfiles.length})</option>
                            <option value="red" ${state.statusFilter === 'red' ? 'selected' : ''}>🔴 Öncelikli Destek (${redCount})</option>
                            <option value="yellow" ${state.statusFilter === 'yellow' ? 'selected' : ''}>🟡 Yakın İzleme (${yellowCount})</option>
                            <option value="green" ${state.statusFilter === 'green' ? 'selected' : ''}>🟢 Yolunda (${greenCount})</option>
                        </select>
                    </div>
                    <div>
                        <label style="font-size:11.5px;font-weight:700;display:block;margin-bottom:4px;">🔍 Öğrenci Ara:</label>
                        <input type="text" id="ot-search-input" value="${esc(state.searchQuery)}" placeholder="Ad soyad veya okul no..." oninput="OgrenciTakipUI.setSearch(this.value)" style="width:100%;padding:8px 10px;border-radius:6px;border:1px solid var(--border);background:var(--input-bg);color:var(--text-main);">
                    </div>
                    <div>
                        <label style="font-size:11.5px;font-weight:700;display:block;margin-bottom:4px;">↕️ Sıralama:</label>
                        <select id="ot-sort-select" onchange="OgrenciTakipUI.setFilter('sortBy', this.value)" style="width:100%;padding:8px 10px;border-radius:6px;border:1px solid var(--border);background:var(--input-bg);color:var(--text-main);font-weight:600;">
                            <option value="risk" ${state.sortBy === 'risk' ? 'selected' : ''}>Öncelik Sırasına Göre (🔴→🟢)</option>
                            <option value="no" ${state.sortBy === 'no' ? 'selected' : ''}>Okul Numarasına Göre</option>
                            <option value="name" ${state.sortBy === 'name' ? 'selected' : ''}>Ada Göre (A→Z)</option>
                            <option value="homework" ${state.sortBy === 'homework' ? 'selected' : ''}>Ödev Yüzdesine Göre (Artan)</option>
                            <option value="soru" ${state.sortBy === 'soru' ? 'selected' : ''}>Son 30G Soru Sayısına Göre</option>
                        </select>
                    </div>
                </div>
            </div>

            <!-- Sınıf İzleme Tablosu -->
            <div class="form-box" style="margin:0;padding:0;overflow-x:auto;">
                <table style="width:100%;border-collapse:collapse;font-size:13px;">
                    <thead>
                        <tr style="background:var(--input-bg);border-bottom:2px solid var(--border);text-align:left;font-size:11px;text-transform:uppercase;color:var(--text-muted);">
                            <th style="padding:11px 8px;">Öğrenci</th>
                            <th style="padding:11px 8px;">Durum (EWS)</th>
                            <th style="padding:11px 8px;">Sınav Trendi</th>
                            <th style="padding:11px 8px;">Soru (30G)</th>
                            <th style="padding:11px 8px;">Ödev (%)</th>
                            <th style="padding:11px 8px;">Katılım &amp; XP</th>
                            <th style="padding:11px 8px;">SDB &amp; Görüşme</th>
                            <th style="padding:11px 8px;">İşlemler</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>
        `;
    }

    // ─────────────────────────────────────────────────────────────
    // 360° BİREYSEL ÖĞRENCİ DOSYASI (5 ALT SEKME)
    // ─────────────────────────────────────────────────────────────
    function renderProfileView(root, student) {
        const p = buildStudent360Profile(student);
        const safeKey = esc(p.key);

        const classPeers = getStudentsList()
            .filter(s => s && normCls(s.sinif) === normCls(student.sinif))
            .sort((a, b) => (parseInt(a.no, 10) || 0) - (parseInt(b.no, 10) || 0));

        const subTabs = [
            { id: 'overview', label: '📌 Genel Bakış & 360° Radar' },
            { id: 'academic', label: '📈 Akademik & Soru Performansı' },
            { id: 'homework', label: '📋 Ödev, Çizelge & Proje' },
            { id: 'behavior', label: '🧭 Davranış & Maarif SDB' },
            { id: 'meetings', label: `🤝 Veli Görüşme & 🎯 Destek (${p.meetings.length + p.activeInterventions.length})` }
        ];

        let subBodyHtml = '';
        if (state.activeSubTab === 'overview') subBodyHtml = renderSubTabOverview(p);
        else if (state.activeSubTab === 'academic') subBodyHtml = renderSubTabAcademic(p);
        else if (state.activeSubTab === 'homework') subBodyHtml = renderSubTabHomework(p);
        else if (state.activeSubTab === 'behavior') subBodyHtml = renderSubTabBehavior(p);
        else if (state.activeSubTab === 'meetings') subBodyHtml = renderSubTabMeetingsAndMtss(p);

        root.innerHTML = `
            <!-- Üst Navigasyon ve Sabit Öğrenci Başlığı -->
            <div class="form-box" style="margin:0 0 14px 0;padding:16px;border-top:4px solid ${p.ews.badgeColor};">
                <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
                    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                        <button type="button" class="btn btn-clear" onclick="OgrenciTakipUI.backToClass()" style="padding:6px 12px;font-size:12px;font-weight:700;">
                            <i class="fas fa-arrow-left me-1"></i> Sınıf Listesine Dön
                        </button>
                        <select onchange="OgrenciTakipUI.openProfile(this.value)" style="padding:6px 10px;border-radius:6px;border:1px solid var(--border);background:var(--input-bg);color:var(--text-main);font-size:12.5px;font-weight:700;">
                            ${classPeers.map(st => {
                                const k = getStudentKey(st);
                                return `<option value="${esc(k)}" ${k === p.key ? 'selected' : ''}>${esc(st.no || '-')} - ${esc(st.adSoyad)}</option>`;
                            }).join('')}
                        </select>
                    </div>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                        <button type="button" class="btn" onclick="OgrenciTakipUI.shareWA('${safeKey}')" style="background:#25D366;color:#fff;padding:6px 11px;font-size:12px;font-weight:700;border-radius:6px;">
                            <i class="fab fa-whatsapp me-1"></i> Veliye WA
                        </button>
                        <button type="button" class="btn" onclick="OgrenciTakipUI.shareBip('${safeKey}')" style="background:#00B2FF;color:#fff;padding:6px 11px;font-size:12px;font-weight:700;border-radius:6px;">
                            <i class="fas fa-comment-dots me-1"></i> Veliye BiP
                        </button>
                        <button type="button" class="btn" onclick="OgrenciTakipUI.printCard('${safeKey}')" style="background:#ef4444;color:#fff;padding:6px 11px;font-size:12px;font-weight:700;border-radius:6px;">
                            <i class="fas fa-print me-1"></i> PDF Karne
                        </button>
                        <button type="button" class="btn" onclick="OgrenciTakipUI.launchAiPrompt('${safeKey}')" style="background:linear-gradient(135deg,#7c3aed,#4f46e5);color:#fff;padding:6px 11px;font-size:12px;font-weight:700;border-radius:6px;">
                            <i class="fas fa-sparkles me-1"></i> ✨ AI 360° Analiz
                        </button>
                    </div>
                </div>

                <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
                    <div>
                        <h3 style="margin:0;font-size:19px;color:var(--primary);">${esc(student.no || '-')} - ${esc(student.adSoyad)}</h3>
                        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px;font-size:12px;color:var(--text-muted);">
                            <span>🏫 <strong>${esc(student.sinif || '-')}</strong></span>
                            <span>🧠 VAK: <strong>${esc(p.vakStyle)}</strong></span>
                            ${student.ilgiAlani ? `<span>🎯 İlgi: <strong>${esc(student.ilgiAlani)}</strong></span>` : ''}
                            ${p.phone ? `<span>📞 Veli: <strong>${esc(p.phone)}</strong></span>` : ''}
                            <span>⭐ XP: <strong>${p.behavior.totalXp}</strong></span>
                        </div>
                    </div>
                    <span style="font-size:12.5px;font-weight:800;padding:6px 14px;border-radius:16px;background:${p.ews.badgeBg};color:${p.ews.badgeColor};">
                        ${p.ews.label}
                    </span>
                </div>

                <div id="ot-ai-prompt-box" style="display:none;margin-top:12px;padding:12px;border-radius:8px;background:rgba(124,58,237,0.06);border:1px solid rgba(124,58,237,0.25);"></div>
            </div>

            <!-- 5 Alt Sekme Çubuğu -->
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px;">
                ${subTabs.map(t => `
                    <button type="button" class="btn" onclick="OgrenciTakipUI.switchSubTab('${t.id}')"
                        style="padding:8px 13px;font-size:12.5px;font-weight:700;border-radius:8px;cursor:pointer;border:1px solid ${state.activeSubTab === t.id ? 'var(--primary)' : 'var(--border)'};background:${state.activeSubTab === t.id ? 'var(--primary)' : 'var(--card-bg)'};color:${state.activeSubTab === t.id ? '#fff' : 'var(--text-main)'};">
                        ${t.label}
                    </button>`).join('')}
            </div>

            <div id="ot-subtab-body">${subBodyHtml}</div>
        `;

        // Chart.js grafiklerini çiz
        if (state.activeSubTab === 'overview') {
            renderRadarChart(p);
        } else if (state.activeSubTab === 'academic') {
            renderExamTrendChart(p);
        }
    }

    // ── ALT SEKME 1: GENEL BAKIŞ & 360° RADAR ──
    function renderSubTabOverview(p) {
        const flagsHtml = p.ews.flags.length > 0
            ? p.ews.flags.map(f => `
                <div style="padding:8px 10px;border-radius:6px;margin-bottom:6px;font-size:12.5px;background:${f.severity === 'red' ? 'rgba(239,68,68,0.1)' : 'rgba(245,158,11,0.12)'};border-left:4px solid ${f.severity === 'red' ? '#dc2626' : '#d97706'};">
                    <strong>${f.severity === 'red' ? '🔴' : '🟡'} ${esc(f.area)}:</strong> ${esc(f.text)}
                </div>`).join('')
            : `<div style="padding:10px;border-radius:6px;background:rgba(16,185,129,0.1);border-left:4px solid #059669;font-size:12.5px;color:#065f46;">
                ✅ Şu an takip edilen 5 boyutta erken uyarı eşiği aşan bir durum görünmüyor.
               </div>`;

        const strengthsHtml = p.ews.strengths.length > 0
            ? p.ews.strengths.map(st => `<div style="padding:6px 10px;border-radius:6px;background:rgba(16,185,129,0.08);font-size:12.5px;margin-bottom:5px;">🌟 ${esc(st)}</div>`).join('')
            : `<div style="font-size:12px;color:var(--text-muted);">Yeterli süreç verisi biriktikçe güçlü yönler burada otomatik özetlenir.</div>`;

        const axisPills = p.radarAxes.map(a => `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 10px;border-radius:6px;background:var(--input-bg);border:1px solid var(--border);font-size:12px;">
                <span>${esc(a.label)}</span>
                <strong style="color:${a.score === null ? 'var(--text-muted)' : (a.score >= 75 ? '#059669' : (a.score >= 55 ? '#d97706' : '#dc2626'))};">
                    ${a.score !== null ? a.score + ' / 100' : 'Veri Bekleniyor'}
                </strong>
            </div>`).join('');

        return `
            <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(310px, 1fr));gap:16px;">
                <div class="form-box" style="margin:0;">
                    <h4 style="margin:0 0 10px 0;"><i class="fas fa-compass me-1" style="color:var(--primary);"></i> 5 Eksenli 360° Gelişim Radarı</h4>
                    <div style="height:260px;position:relative;"><canvas id="ot-radar-canvas"></canvas></div>
                    <div style="display:grid;gap:6px;margin-top:12px;">${axisPills}</div>
                </div>

                <div style="display:flex;flex-direction:column;gap:14px;">
                    <div class="form-box" style="margin:0;">
                        <h4 style="margin:0 0 10px 0;">🚦 Şeffaf Erken Uyarı Sinyalleri</h4>
                        ${flagsHtml}
                        <div style="font-size:11px;color:var(--text-muted);margin-top:8px;">
                            ℹ️ Veri girilmeyen modüller nötr değerlendirilir; nihai pedagojik karar daima öğretmene aittir.
                        </div>
                    </div>

                    <div class="form-box" style="margin:0;">
                        <h4 style="margin:0 0 10px 0;">🌟 Öne Çıkan Güçlü Yönler</h4>
                        ${strengthsHtml}
                    </div>

                    <div class="form-box" style="margin:0;">
                        <h4 style="margin:0 0 10px 0;">⚡ Hızlı Özet</h4>
                        <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;font-size:12px;">
                            <div style="background:var(--input-bg);padding:8px;border-radius:6px;">
                                <div style="color:var(--text-muted);font-size:11px;">Aktif Destek Planı</div>
                                <strong>${p.activeInterventions.length} adet</strong>
                            </div>
                            <div style="background:var(--input-bg);padding:8px;border-radius:6px;">
                                <div style="color:var(--text-muted);font-size:11px;">Son Veli Görüşmesi</div>
                                <strong>${p.lastMeeting ? formatDateTR(p.lastMeeting.date) : 'Henüz yok'}</strong>
                            </div>
                            <div style="background:var(--input-bg);padding:8px;border-radius:6px;">
                                <div style="color:var(--text-muted);font-size:11px;">Son 7G / 30G Soru</div>
                                <strong>${p.soru.last7.total} / ${p.soru.last30.total}</strong>
                            </div>
                            <div style="background:var(--input-bg);padding:8px;border-radius:6px;">
                                <div style="color:var(--text-muted);font-size:11px;">Öğretmene Sorulacak</div>
                                <strong>${p.soru.last30.ogrSoru > 0 ? '🙋 ' + p.soru.last30.ogrSoru + ' soru' : '—'}</strong>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    // ── ALT SEKME 2: AKADEMİK & SORU PERFORMANSI ──
    function renderSubTabAcademic(p) {
        const safeKey = esc(p.key);
        const examTableRows = p.exam.list.slice().reverse().map(ex => `
            <tr style="border-bottom:1px solid var(--border);">
                <td style="padding:7px;">${esc(formatDateTR(ex.date))}</td>
                <td style="padding:7px;font-weight:600;">${esc(ex.title)}</td>
                <td style="padding:7px;font-weight:800;color:var(--primary);">${ex.totalNet !== null ? ex.totalNet : '—'}</td>
                <td style="padding:7px;">${ex.puan !== null ? ex.puan : '—'}</td>
                <td style="padding:7px;">${esc(ex.rankSinif)} / ${esc(ex.rankKurum)}</td>
            </tr>`).join('');

        const maxSubjTotal = p.soru.bySubject30.length > 0 ? Math.max(...p.soru.bySubject30.map(x => x.total), 1) : 1;
        const subjectBarsHtml = p.soru.bySubject30.length > 0
            ? p.soru.bySubject30.map(sub => {
                const w = Math.round((sub.total / maxSubjTotal) * 100);
                const acc = (sub.d + sub.y) > 0 ? Math.round((sub.d / (sub.d + sub.y)) * 100) : null;
                return `<div style="margin-bottom:8px;">
                    <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px;">
                        <strong>${esc(sub.label)}</strong>
                        <span>${sub.total} soru ${acc !== null ? `(${sub.d}D/${sub.y}Y/${sub.b}B · %${acc})` : ''}</span>
                    </div>
                    <div style="height:8px;background:var(--border);border-radius:4px;overflow:hidden;">
                        <div style="width:${w}%;height:100%;background:linear-gradient(90deg,#4f46e5,#0ea5e9);"></div>
                    </div>
                </div>`;
            }).join('')
            : '<div style="font-size:12.5px;color:var(--text-muted);">Son 30 günde ders bazlı soru kaydı bulunmuyor.</div>';

        const koc = p.formsAndCoaching.lgsKocluk || p.formsAndCoaching.yksKocluk;
        const kocHtml = koc
            ? `<div style="background:rgba(99,102,241,0.06);border:1px solid rgba(99,102,241,0.25);padding:12px;border-radius:8px;font-size:12.5px;">
                <strong>🎯 Koçluk Hedefi:</strong> ${esc(koc.hedefLise || (koc.hedefSiralama ? 'Hedef Sıralama: ' + koc.hedefSiralama : 'Tanımlı'))}
                ${koc.hedefNet ? ` · Hedef Net: <strong>${esc(koc.hedefNet)}</strong>` : ''}
                ${koc.haftalikHedefSoru ? ` · Haftalık Hedef: <strong>${esc(koc.haftalikHedefSoru)} soru</strong>` : ''}
                · Hata Defteri: <strong>${Array.isArray(koc.hataDefteri) ? koc.hataDefteri.length : 0} kayıt</strong>
               </div>`
            : '<div style="font-size:12px;color:var(--text-muted);">Bu öğrenci için LGS/YKS Koçluk profili bulunmuyor.</div>';

        const formsHtml = p.formsAndCoaching.forms.length > 0
            ? p.formsAndCoaching.forms.map(f => `
                <div style="padding:8px 10px;border-radius:6px;background:var(--input-bg);border:1px solid var(--border);font-size:12px;margin-bottom:6px;">
                    <strong>${esc(f.formTitle || f.type || 'Form')}</strong> · <span style="color:var(--text-muted);">${esc(formatDateTR(f.timestamp || f.tarih))}</span>
                    ${f.net !== undefined ? ` · Net: <strong>${esc(f.net)}</strong>` : ''}
                    ${f.secPerQuestion ? ` · Hız: <strong>${esc(f.secPerQuestion)} sn/soru</strong>` : ''}
                </div>`).join('')
            : '<div style="font-size:12px;color:var(--text-muted);">Son dönemde doldurulmuş öz-değerlendirme formu yok.</div>';

        return `
            <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(320px, 1fr));gap:16px;">
                <div class="form-box" style="margin:0;">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                        <h4 style="margin:0;">📈 Sınav &amp; Deneme Trendi (${p.exam.count})</h4>
                        <button type="button" class="btn btn-clear" onclick="openTab('tab6')" style="padding:4px 9px;font-size:11px;">8. Sınav Analize Git →</button>
                    </div>
                    ${p.exam.hasData
                        ? `<div style="height:210px;position:relative;margin-bottom:12px;"><canvas id="ot-exam-canvas"></canvas></div>
                           <div style="overflow-x:auto;"><table style="width:100%;border-collapse:collapse;font-size:12px;">
                             <thead><tr style="background:var(--input-bg);font-size:11px;color:var(--text-muted);"><th style="padding:6px;text-align:left;">Tarih</th><th style="padding:6px;text-align:left;">Sınav</th><th style="padding:6px;text-align:left;">Net</th><th style="padding:6px;text-align:left;">Puan</th><th style="padding:6px;text-align:left;">Sıra (S/K)</th></tr></thead>
                             <tbody>${examTableRows}</tbody>
                           </table></div>`
                        : '<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:12.5px;">Bu öğrenciye ait sınav sonucu bulunamadı.</div>'}
                </div>

                <div style="display:flex;flex-direction:column;gap:14px;">
                    <div class="form-box" style="margin:0;">
                        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                            <h4 style="margin:0;">📊 Ev Soru Çözüm Takibi</h4>
                            <button type="button" class="btn" onclick="OgrenciTakipUI.jumpToSoruTakip('${safeKey}')" style="padding:4px 10px;font-size:11px;background:#4f46e5;color:#fff;border-radius:6px;">13. Soru Takibe Git →</button>
                        </div>
                        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px;text-align:center;">
                            <div style="background:var(--input-bg);padding:8px;border-radius:6px;"><div style="font-size:10.5px;color:var(--text-muted);">Son 7 Gün</div><strong style="font-size:16px;">${p.soru.last7.total}</strong></div>
                            <div style="background:var(--input-bg);padding:8px;border-radius:6px;"><div style="font-size:10.5px;color:var(--text-muted);">Son 30 Gün</div><strong style="font-size:16px;color:#4f46e5;">${p.soru.last30.total}</strong></div>
                            <div style="background:var(--input-bg);padding:8px;border-radius:6px;"><div style="font-size:10.5px;color:var(--text-muted);">30G Başarı / YN</div><strong style="font-size:14px;color:#059669;">${p.soru.last30.acc !== null ? '%' + p.soru.last30.acc : '—'} · %${p.soru.last30.ynRatio}</strong></div>
                        </div>
                        ${subjectBarsHtml}
                    </div>

                    <div class="form-box" style="margin:0;">
                        <h4 style="margin:0 0 8px 0;">🎯 Koçluk &amp; Öz-Değerlendirme Formları</h4>
                        ${kocHtml}
                        <div style="margin-top:10px;">${formsHtml}</div>
                    </div>
                </div>
            </div>
        `;
    }

    // ── ALT SEKME 3: ÖDEV, ÇİZELGE & PROJE SÜRECİ ──
    function renderSubTabHomework(p) {
        const hwRows = p.homework.list.slice(0, 20).map(r => `
            <tr style="border-bottom:1px solid var(--border);">
                <td style="padding:7px;font-size:12px;">${esc(formatDateTR(r.date))}</td>
                <td style="padding:7px;font-weight:600;font-size:12.5px;">${esc(r.title)}</td>
                <td style="padding:7px;font-size:11.5px;">${esc(r.type)}</td>
                <td style="padding:7px;font-weight:700;color:${r.statusColor};font-size:12px;">${r.statusLabel}</td>
            </tr>`).join('');

        const chkRows = p.checklist.list.map(c => `
            <div style="padding:8px 10px;border-radius:6px;background:var(--input-bg);border:1px solid var(--border);margin-bottom:6px;font-size:12.5px;">
                <div style="display:flex;justify-content:space-between;gap:8px;">
                    <strong>${esc(c.title)}</strong>
                    <span style="font-weight:800;color:${c.pct >= 75 ? '#059669' : '#d97706'};">${esc(c.summary)}</span>
                </div>
                ${c.note ? `<div style="font-size:11.5px;color:var(--text-muted);margin-top:3px;">Not: ${esc(c.note)}</div>` : ''}
            </div>`).join('');

        const grpHtml = [
            ...p.groups.clusters.map(c => `<div style="padding:8px 10px;border-radius:6px;background:rgba(59,130,246,0.08);margin-bottom:6px;font-size:12.5px;">⛺ <strong>${esc(c.title)}</strong> · Rol: <strong>${esc(c.role)}</strong> · ⭐ ${c.stars} yıldız</div>`),
            ...p.groups.projects.map(pr => `<div style="padding:8px 10px;border-radius:6px;background:rgba(16,185,129,0.08);margin-bottom:6px;font-size:12.5px;">🌳 <strong>${esc(pr.title)}</strong> · Rol: <strong>${esc(pr.role)}</strong> · Aşama: ${pr.doneMilestones}/${pr.totalMilestones}${pr.rubrikToplam !== null ? ` · Rubrik: ${pr.rubrikToplam}/100` : ''}</div>`)
        ].join('') || '<div style="font-size:12px;color:var(--text-muted);">Kayıtlı küme veya proje grubu üyeliği bulunmuyor.</div>';

        return `
            <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(320px, 1fr));gap:16px;">
                <div class="form-box" style="margin:0;">
                    <h4 style="margin:0 0 10px 0;">📜 Ödev &amp; Proje Takip Özeti</h4>
                    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:12px;text-align:center;font-size:12px;">
                        <div style="background:rgba(16,185,129,0.1);padding:7px;border-radius:6px;"><div style="font-size:10.5px;">Yaptı</div><strong style="color:#059669;font-size:16px;">${p.homework.done}</strong></div>
                        <div style="background:rgba(239,68,68,0.1);padding:7px;border-radius:6px;"><div style="font-size:10.5px;">Yapmadı</div><strong style="color:#dc2626;font-size:16px;">${p.homework.notDone}</strong></div>
                        <div style="background:rgba(245,158,11,0.1);padding:7px;border-radius:6px;"><div style="font-size:10.5px;">Getirmedi</div><strong style="color:#d97706;font-size:16px;">${p.homework.getirmedi}</strong></div>
                        <div style="background:rgba(139,92,246,0.1);padding:7px;border-radius:6px;"><div style="font-size:10.5px;">Mat. Yok</div><strong style="color:#7c3aed;font-size:16px;">${p.homework.materyaliYok}</strong></div>
                    </div>
                    ${p.homework.hasData
                        ? `<div style="overflow-x:auto;max-height:360px;overflow-y:auto;"><table style="width:100%;border-collapse:collapse;">
                             <thead><tr style="background:var(--input-bg);font-size:11px;color:var(--text-muted);text-align:left;"><th style="padding:6px;">Tarih</th><th style="padding:6px;">Ödev / Proje</th><th style="padding:6px;">Tür</th><th style="padding:6px;">Durum</th></tr></thead>
                             <tbody>${hwRows}</tbody>
                           </table></div>`
                        : '<div style="font-size:12.5px;color:var(--text-muted);">Bu öğrenci için ödev takip kaydı yok.</div>'}
                </div>

                <div style="display:flex;flex-direction:column;gap:14px;">
                    <div class="form-box" style="margin:0;">
                        <h4 style="margin:0 0 10px 0;">📋 Kontrol &amp; Katılım Çizelgeleri (${p.checklist.count})</h4>
                        ${chkRows || '<div style="font-size:12.5px;color:var(--text-muted);">Bu öğrenci için değerlendirilmiş çizelge bulunmuyor.</div>'}
                    </div>
                    <div class="form-box" style="margin:0;">
                        <h4 style="margin:0 0 10px 0;">⛺ Küme &amp; 🌳 Proje Grupları</h4>
                        ${grpHtml}
                    </div>
                </div>
            </div>
        `;
    }

    // ── ALT SEKME 4: DAVRANIŞ & MEB MAARİF MODELİ SDB (9 BECERİ) ──
    function renderSubTabBehavior(p) {
        const safeKey = esc(p.key);
        const latestScores = (p.sdb.latest && p.sdb.latest.scores) ? p.sdb.latest.scores : {};
        const activeScores = Object.keys(state.sdbDraftScores || {}).length > 0 ? state.sdbDraftScores : latestScores;

        const sdbMatrixHtml = SDB_GROUPS.map(g => `
            <div style="border:1px solid var(--border);border-left:4px solid ${g.color};border-radius:8px;padding:12px;margin-bottom:10px;background:var(--input-bg);">
                <div style="font-weight:800;font-size:13px;color:${g.color};margin-bottom:8px;">${esc(g.code)} — ${esc(g.title)}</div>
                ${g.skills.map(sk => {
                    const currentVal = Number(activeScores[sk.key]) || 0;
                    return `<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;padding:6px 0;border-top:1px dashed var(--border);">
                        <div>
                            <div style="font-weight:700;font-size:12.5px;">${esc(sk.label)}</div>
                            <div style="font-size:11px;color:var(--text-muted);">${esc(sk.hint)}</div>
                        </div>
                        <div style="display:flex;gap:4px;">
                            ${SDB_LEVELS.map(lv => `
                                <button type="button" onclick="OgrenciTakipUI.setSdbScore('${sk.key}', ${lv.val})" title="${esc(lv.label)}"
                                    style="padding:4px 9px;border-radius:6px;font-size:11.5px;font-weight:800;cursor:pointer;border:1.5px solid ${currentVal === lv.val ? lv.color : 'var(--border)'};background:${currentVal === lv.val ? lv.color : 'var(--card-bg)'};color:${currentVal === lv.val ? '#fff' : 'var(--text-main)'};">
                                    ${lv.val}
                                </button>`).join('')}
                        </div>
                    </div>`;
                }).join('')}
            </div>`).join('');

        const sdbHistoryHtml = p.sdb.list.length > 0
            ? p.sdb.list.map(item => {
                const st = computeSdbStats([item]);
                return `<div style="padding:8px 10px;border-radius:6px;background:var(--input-bg);border:1px solid var(--border);margin-bottom:6px;font-size:12px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                        <strong>${esc(item.term || 'Dönem')} (${esc(formatDateTR(item.date))})</strong>
                        <div style="display:flex;align-items:center;gap:8px;">
                            <span style="font-weight:800;color:#4f46e5;">Genel: ${st.overall ?? '-'}/4</span>
                            <button type="button" onclick="OgrenciTakipUI.deleteSdb('${safeKey}', '${esc(item.id)}')" style="background:none;border:none;color:#ef4444;cursor:pointer;" title="Sil"><i class="fas fa-trash-alt"></i></button>
                        </div>
                    </div>
                    <div style="font-size:11.5px;color:var(--text-muted);margin-top:3px;">SDB1: ${st.sdb1 ?? '-'} · SDB2: ${st.sdb2 ?? '-'} · SDB3: ${st.sdb3 ?? '-'}</div>
                    ${item.note ? `<div style="margin-top:4px;">Not: ${esc(item.note)}</div>` : ''}
                </div>`;
            }).join('')
            : '<div style="font-size:12px;color:var(--text-muted);">Henüz kaydedilmiş SDB değerlendirmesi yok.</div>';

        const filteredTimeline = p.behavior.timeline.filter(item => state.obsFilter === 'all' || item.kind === state.obsFilter);
        const timelineHtml = filteredTimeline.length > 0
            ? filteredTimeline.slice(0, 30).map(item => `
                <div style="padding:8px 10px;border-radius:6px;margin-bottom:6px;font-size:12px;background:var(--input-bg);border-left:3px solid ${item.kind === 'pos' ? '#10b981' : (item.kind === 'neg' ? '#ef4444' : '#3b82f6')};">
                    <div style="display:flex;justify-content:space-between;gap:8px;">
                        <strong>${esc(item.title)}</strong>
                        <span style="font-size:11px;color:var(--text-muted);">${esc(item.date)}</span>
                    </div>
                    <div style="margin-top:3px;color:var(--text-main);">${esc(item.text)}</div>
                </div>`).join('')
            : '<div style="font-size:12px;color:var(--text-muted);">Seçili filtrede davranış veya gözlem kaydı bulunmuyor.</div>';

        return `
            <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(340px, 1fr));gap:16px;">
                <div class="form-box" style="margin:0;">
                    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
                        <h4 style="margin:0;">🌱 MEB Maarif Modeli — SDB (9 Beceri)</h4>
                        <select id="ot-sdb-term" onchange="OgrenciTakipUI.setSdbTerm(this.value)" style="padding:5px 8px;border-radius:6px;border:1px solid var(--border);background:var(--input-bg);color:var(--text-main);font-size:12px;font-weight:700;">
                            <option value="2026-2027 1. Dönem" ${state.sdbDraftTerm === '2026-2027 1. Dönem' ? 'selected' : ''}>2026-2027 1. Dönem</option>
                            <option value="2026-2027 2. Dönem" ${state.sdbDraftTerm === '2026-2027 2. Dönem' ? 'selected' : ''}>2026-2027 2. Dönem</option>
                        </select>
                    </div>
                    <div style="font-size:11px;color:var(--text-muted);margin-bottom:10px;">
                        Düzeyler: <strong>1</strong> Desteklenmeli · <strong>2</strong> Gelişmekte · <strong>3</strong> Yetkin · <strong>4</strong> Örnek Düzey
                    </div>
                    ${sdbMatrixHtml}
                    <div style="margin-bottom:10px;">
                        <label style="font-size:11.5px;font-weight:700;display:block;margin-bottom:4px;">Kanıt / Pedagojik Gözlem Notu (isteğe bağlı):</label>
                        <textarea id="ot-sdb-note" rows="2" placeholder="Örn: Grup çalışmalarında arkadaşlarını dinleyip yapıcı katkılar sunuyor..." style="width:100%;padding:8px;border-radius:6px;border:1px solid var(--border);background:var(--input-bg);color:var(--text-main);font-size:12.5px;">${esc(state.sdbDraftNote)}</textarea>
                    </div>
                    <button type="button" class="btn" onclick="OgrenciTakipUI.saveSdbAssessment('${safeKey}')" style="width:100%;background:#10b981;color:#fff;padding:9px;border-radius:8px;font-weight:700;">
                        💾 SDB Değerlendirmesini Kaydet
                    </button>
                    <h5 style="margin:14px 0 8px 0;font-size:12.5px;color:var(--text-muted);">Kaydedilmiş SDB Dönemleri (${p.sdb.list.length})</h5>
                    ${sdbHistoryHtml}
                </div>

                <div class="form-box" style="margin:0;">
                    <h4 style="margin:0 0 10px 0;">👁️ Gözlem, XP &amp; Davranış Zaman Çizelgesi</h4>
                    <div style="display:flex;gap:6px;margin-bottom:12px;">
                        <input type="text" id="ot-quick-obs-input" placeholder="Yeni nesnel öğretmen gözlemi ekle (Tab 1 ile senkron)..." style="flex:1;padding:8px 10px;border-radius:6px;border:1px solid var(--border);background:var(--input-bg);color:var(--text-main);font-size:12.5px;">
                        <button type="button" class="btn" onclick="OgrenciTakipUI.addQuickObservation('${safeKey}')" style="background:var(--primary);color:#fff;padding:8px 14px;border-radius:6px;font-size:12px;font-weight:700;">+ Ekle</button>
                    </div>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
                        ${[
                            { id: 'all', label: 'Tümü' },
                            { id: 'obs', label: '👁️ Gözlemler' },
                            { id: 'pos', label: '⬆️ Pozitif XP' },
                            { id: 'neg', label: '⬇️ Negatif / Artmayan' }
                        ].map(f => `<button type="button" onclick="OgrenciTakipUI.setObsFilter('${f.id}')" style="padding:4px 10px;border-radius:12px;font-size:11.5px;font-weight:700;cursor:pointer;border:1px solid var(--border);background:${state.obsFilter === f.id ? 'var(--primary)' : 'var(--input-bg)'};color:${state.obsFilter === f.id ? '#fff' : 'var(--text-main)'};">${f.label}</button>`).join('')}
                    </div>
                    <div style="max-height:460px;overflow-y:auto;">${timelineHtml}</div>
                </div>
            </div>
        `;
    }

    // ── ALT SEKME 5: VELİ GÖRÜŞME GÜNLÜĞÜ & MTSS DESTEK PLANI ──
    function renderSubTabMeetingsAndMtss(p) {
        const safeKey = esc(p.key);
        const todayISO = getTodayISO();

        const meetingsListHtml = p.meetings.length > 0
            ? p.meetings.map(m => {
                const isDone = m.status === 'tamamlandi';
                return `<div style="padding:10px;border-radius:8px;background:var(--input-bg);border:1px solid var(--border);border-left:4px solid ${isDone ? '#10b981' : '#3b82f6'};margin-bottom:8px;font-size:12.5px;">
                    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                        <div>
                            <strong>${esc(formatDateTR(m.date))}</strong> · ${esc(m.person)} (${esc(m.channel)}) · <span style="font-size:11px;background:rgba(59,130,246,0.12);color:#2563eb;padding:1px 7px;border-radius:10px;font-weight:700;">${esc(m.category)}</span>
                        </div>
                        <div style="display:flex;gap:6px;align-items:center;">
                            <button type="button" onclick="OgrenciTakipUI.toggleMeetingStatus('${safeKey}', '${esc(m.id)}')" style="padding:2px 7px;font-size:11px;border-radius:6px;border:1px solid var(--border);background:${isDone ? '#10b981' : 'var(--card-bg)'};color:${isDone ? '#fff' : 'var(--text-main)'};cursor:pointer;font-weight:700;">
                                ${isDone ? '✅ Tamamlandı' : '⏳ Açık'}
                            </button>
                            <button type="button" onclick="OgrenciTakipUI.deleteMeeting('${safeKey}', '${esc(m.id)}')" style="background:none;border:none;color:#ef4444;cursor:pointer;" title="Sil"><i class="fas fa-trash-alt"></i></button>
                        </div>
                    </div>
                    <div style="margin-top:6px;">${esc(m.summary)}</div>
                    ${m.decisions ? `<div style="margin-top:4px;font-size:12px;color:#059669;"><strong>Karar:</strong> ${esc(m.decisions)}</div>` : ''}
                    <div style="margin-top:5px;font-size:11px;color:var(--text-muted);display:flex;gap:12px;flex-wrap:wrap;">
                        ${m.followUpDate ? `<span>📅 Sonraki Takip: <strong>${esc(formatDateTR(m.followUpDate))}</strong></span>` : ''}
                        <span>${m.includeInParentReport ? '🔓 Veli Raporuna Dahil' : '🔒 Yalnızca Öğretmen İçi'}</span>
                    </div>
                </div>`;
            }).join('')
            : '<div style="font-size:12px;color:var(--text-muted);">Henüz kaydedilmiş veli/rehberlik görüşmesi yok.</div>';

        const interventionsListHtml = p.interventions.length > 0
            ? p.interventions.map(iv => {
                const tierMeta = MTSS_TIERS.find(t => t.val === Number(iv.tier)) || MTSS_TIERS[1];
                const stMeta = MTSS_STATUSES.find(s => s.val === iv.status) || MTSS_STATUSES[0];
                return `<div style="padding:10px;border-radius:8px;background:var(--input-bg);border:1px solid var(--border);border-left:4px solid ${tierMeta.color};margin-bottom:8px;font-size:12.5px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
                        <span style="font-size:11px;font-weight:800;padding:2px 8px;border-radius:10px;background:${tierMeta.bg};color:${tierMeta.color};">${tierMeta.label}</span>
                        <div style="display:flex;gap:6px;align-items:center;">
                            <select onchange="OgrenciTakipUI.updateInterventionStatus('${safeKey}', '${esc(iv.id)}', this.value)" style="padding:2px 6px;font-size:11px;border-radius:6px;border:1px solid var(--border);background:${stMeta.bg};color:${stMeta.color};font-weight:700;">
                                ${MTSS_STATUSES.map(st => `<option value="${st.val}" ${iv.status === st.val ? 'selected' : ''}>${st.label}</option>`).join('')}
                            </select>
                            <button type="button" onclick="OgrenciTakipUI.deleteIntervention('${safeKey}', '${esc(iv.id)}')" style="background:none;border:none;color:#ef4444;cursor:pointer;" title="Sil"><i class="fas fa-trash-alt"></i></button>
                        </div>
                    </div>
                    <div style="font-weight:700;margin-top:6px;">${esc(iv.area)} — ${esc(iv.goal)}</div>
                    <div style="margin-top:3px;color:var(--text-muted);font-size:12px;">Aksiyon: ${esc(iv.action)}</div>
                    <div style="margin-top:5px;font-size:11px;color:var(--text-muted);">
                        Başlangıç: <strong>${esc(formatDateTR(iv.startDate))}</strong>
                        ${iv.reviewDate ? ` · Kontrol: <strong>${esc(formatDateTR(iv.reviewDate))}</strong>` : ''}
                        ${iv.owner ? ` · Sorumlu: ${esc(iv.owner)}` : ''}
                    </div>
                </div>`;
            }).join('')
            : '<div style="font-size:12px;color:var(--text-muted);">Henüz tanımlanmış destek/müdahale planı yok.</div>';

        return `
            <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(340px, 1fr));gap:16px;">
                <!-- Veli Görüşmeleri -->
                <div class="form-box" style="margin:0;">
                    <h4 style="margin:0 0 10px 0;">🤝 Veli Görüşme &amp; İletişim Günlüğü</h4>
                    <div style="background:var(--input-bg);padding:12px;border-radius:8px;border:1px solid var(--border);margin-bottom:12px;">
                        <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-bottom:8px;">
                            <div>
                                <label style="font-size:11px;font-weight:700;display:block;margin-bottom:3px;">Tarih</label>
                                <input type="date" id="ot-mtg-date" value="${todayISO}" style="width:100%;padding:6px;border-radius:6px;border:1px solid var(--border);background:var(--card-bg);color:var(--text-main);font-size:12px;">
                            </div>
                            <div>
                                <label style="font-size:11px;font-weight:700;display:block;margin-bottom:3px;">Görüşülen Kişi</label>
                                <select id="ot-mtg-person" style="width:100%;padding:6px;border-radius:6px;border:1px solid var(--border);background:var(--card-bg);color:var(--text-main);font-size:12px;">
                                    ${MEETING_PERSONS.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('')}
                                </select>
                            </div>
                            <div>
                                <label style="font-size:11px;font-weight:700;display:block;margin-bottom:3px;">Kanal</label>
                                <select id="ot-mtg-channel" style="width:100%;padding:6px;border-radius:6px;border:1px solid var(--border);background:var(--card-bg);color:var(--text-main);font-size:12px;">
                                    ${MEETING_CHANNELS.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('')}
                                </select>
                            </div>
                            <div>
                                <label style="font-size:11px;font-weight:700;display:block;margin-bottom:3px;">Konu Kategorisi</label>
                                <select id="ot-mtg-category" style="width:100%;padding:6px;border-radius:6px;border:1px solid var(--border);background:var(--card-bg);color:var(--text-main);font-size:12px;">
                                    ${MEETING_CATEGORIES.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('')}
                                </select>
                            </div>
                        </div>
                        <textarea id="ot-mtg-summary" rows="2" placeholder="Görüşme özeti (nesnel ve pedagojik dil kullanınız)..." style="width:100%;padding:7px;border-radius:6px;border:1px solid var(--border);background:var(--card-bg);color:var(--text-main);font-size:12px;margin-bottom:6px;"></textarea>
                        <input type="text" id="ot-mtg-decisions" placeholder="Alınan ortak kararlar (isteğe bağlı)..." style="width:100%;padding:7px;border-radius:6px;border:1px solid var(--border);background:var(--card-bg);color:var(--text-main);font-size:12px;margin-bottom:8px;">
                        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
                            <div style="display:flex;align-items:center;gap:6px;font-size:11.5px;">
                                <label style="font-weight:700;">Sonraki Takip:</label>
                                <input type="date" id="ot-mtg-followup" style="padding:4px 6px;border-radius:6px;border:1px solid var(--border);background:var(--card-bg);color:var(--text-main);font-size:11.5px;">
                            </div>
                            <label style="display:inline-flex;align-items:center;gap:5px;font-size:11.5px;cursor:pointer;">
                                <input type="checkbox" id="ot-mtg-public"> Veli Raporuna Dahil Et
                            </label>
                        </div>
                        <button type="button" class="btn" onclick="OgrenciTakipUI.addMeeting('${safeKey}')" style="width:100%;background:#2563eb;color:#fff;padding:8px;border-radius:6px;font-weight:700;font-size:12.5px;">
                            + Görüşme Kaydet
                        </button>
                    </div>
                    ${meetingsListHtml}
                </div>

                <!-- MTSS Destek Planı + KVKK Özel Not -->
                <div style="display:flex;flex-direction:column;gap:14px;">
                    <div class="form-box" style="margin:0;">
                        <h4 style="margin:0 0 10px 0;">🎯 Destek &amp; Müdahale Planı (MTSS)</h4>
                        <div style="background:var(--input-bg);padding:12px;border-radius:8px;border:1px solid var(--border);margin-bottom:12px;">
                            <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-bottom:8px;">
                                <div>
                                    <label style="font-size:11px;font-weight:700;display:block;margin-bottom:3px;">Destek Kademesi</label>
                                    <select id="ot-int-tier" style="width:100%;padding:6px;border-radius:6px;border:1px solid var(--border);background:var(--card-bg);color:var(--text-main);font-size:12px;">
                                        ${MTSS_TIERS.map(t => `<option value="${t.val}" ${t.val === 2 ? 'selected' : ''}>${t.label}</option>`).join('')}
                                    </select>
                                </div>
                                <div>
                                    <label style="font-size:11px;font-weight:700;display:block;margin-bottom:3px;">Odak Alanı</label>
                                    <select id="ot-int-area" style="width:100%;padding:6px;border-radius:6px;border:1px solid var(--border);background:var(--card-bg);color:var(--text-main);font-size:12px;">
                                        ${MTSS_AREAS.map(a => `<option value="${esc(a)}">${esc(a)}</option>`).join('')}
                                    </select>
                                </div>
                            </div>
                            <input type="text" id="ot-int-goal" placeholder="Ölçülebilir hedef (Örn: Haftalık 120 soru ve %85 ödev teslimi)" style="width:100%;padding:7px;border-radius:6px;border:1px solid var(--border);background:var(--card-bg);color:var(--text-main);font-size:12px;margin-bottom:6px;">
                            <input type="text" id="ot-int-action" placeholder="Somut destek aksiyonu (Örn: 7G Veli Formu + haftalık kontrol)" style="width:100%;padding:7px;border-radius:6px;border:1px solid var(--border);background:var(--card-bg);color:var(--text-main);font-size:12px;margin-bottom:8px;">
                            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:8px;">
                                <div>
                                    <label style="font-size:10.5px;font-weight:700;display:block;margin-bottom:2px;">Başlangıç</label>
                                    <input type="date" id="ot-int-start" value="${todayISO}" style="width:100%;padding:5px;border-radius:6px;border:1px solid var(--border);background:var(--card-bg);color:var(--text-main);font-size:11.5px;">
                                </div>
                                <div>
                                    <label style="font-size:10.5px;font-weight:700;display:block;margin-bottom:2px;">Kontrol Tarihi</label>
                                    <input type="date" id="ot-int-review" style="width:100%;padding:5px;border-radius:6px;border:1px solid var(--border);background:var(--card-bg);color:var(--text-main);font-size:11.5px;">
                                </div>
                                <div>
                                    <label style="font-size:10.5px;font-weight:700;display:block;margin-bottom:2px;">Sorumlu</label>
                                    <input type="text" id="ot-int-owner" value="Ders Öğretmeni" style="width:100%;padding:5px;border-radius:6px;border:1px solid var(--border);background:var(--card-bg);color:var(--text-main);font-size:11.5px;">
                                </div>
                            </div>
                            <button type="button" class="btn" onclick="OgrenciTakipUI.addIntervention('${safeKey}')" style="width:100%;background:#059669;color:#fff;padding:8px;border-radius:6px;font-weight:700;font-size:12.5px;">
                                + Destek Planı Oluştur
                            </button>
                        </div>
                        ${interventionsListHtml}
                    </div>

                    <div class="form-box" style="margin:0;border-left:4px solid #64748b;">
                        <h4 style="margin:0 0 6px 0;">🔒 Öğretmen İçi Özel Not (KVKK Korumalı)</h4>
                        <p style="margin:0 0 8px 0;font-size:11.5px;color:var(--text-muted);">Bu alan yalnızca öğretmen ekranında saklanır; WA, BiP, PDF Karne ve AI Prompt çıktılarına <strong>asla</strong> dahil edilmez.</p>
                        <textarea id="ot-private-note" rows="3" placeholder="Sadece kendi takibiniz için pedagojik bağlam notu..." style="width:100%;padding:8px;border-radius:6px;border:1px solid var(--border);background:var(--input-bg);color:var(--text-main);font-size:12.5px;margin-bottom:8px;">${esc(p.record.teacherPrivateNote || '')}</textarea>
                        <button type="button" class="btn btn-clear" onclick="OgrenciTakipUI.savePrivateNote('${safeKey}')" style="padding:6px 14px;font-size:12px;font-weight:700;">💾 Özel Notu Kaydet</button>
                    </div>
                </div>
            </div>
        `;
    }

    // ─────────────────────────────────────────────────────────────
    // CHART.JS GRAFİKLERİ
    // ─────────────────────────────────────────────────────────────
    function renderRadarChart(profile) {
        if (typeof Chart === 'undefined') return;
        const canvas = document.getElementById('ot-radar-canvas');
        if (!canvas) return;
        if (chartInstances.radar) {
            try { chartInstances.radar.destroy(); } catch (_) {}
        }
        const labels = profile.radarAxes.map(a => a.label);
        const dataVals = profile.radarAxes.map(a => a.score !== null ? a.score : 0);
        chartInstances.radar = new Chart(canvas.getContext('2d'), {
            type: 'radar',
            data: {
                labels,
                datasets: [{
                    label: '360° Gelişim Puanı',
                    data: dataVals,
                    backgroundColor: 'rgba(79, 70, 229, 0.18)',
                    borderColor: '#4f46e5',
                    pointBackgroundColor: '#4f46e5',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: { r: { min: 0, max: 100, ticks: { stepSize: 25, backdropColor: 'transparent' } } },
                plugins: { legend: { display: false } }
            }
        });
    }

    function renderExamTrendChart(profile) {
        if (typeof Chart === 'undefined' || !profile.exam.hasData) return;
        const canvas = document.getElementById('ot-exam-canvas');
        if (!canvas) return;
        if (chartInstances.examTrend) {
            try { chartInstances.examTrend.destroy(); } catch (_) {}
        }
        const labels = profile.exam.list.map(e => e.title.length > 16 ? e.title.slice(0, 15) + '…' : e.title);
        const useNet = profile.exam.list.some(e => e.totalNet !== null);
        const values = profile.exam.list.map(e => useNet ? (e.totalNet ?? 0) : (e.puan ?? 0));
        chartInstances.examTrend = new Chart(canvas.getContext('2d'), {
            type: 'line',
            data: {
                labels,
                datasets: [{
                    label: useNet ? 'Toplam Net' : 'Puan',
                    data: values,
                    borderColor: '#2563eb',
                    backgroundColor: 'rgba(37, 99, 235, 0.12)',
                    fill: true,
                    tension: 0.3,
                    pointRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: true } }
            }
        });
    }

    // ─────────────────────────────────────────────────────────────
    // ETKİLEŞİM & CRUD İŞLEYİCİLERİ
    // ─────────────────────────────────────────────────────────────
    function openProfile(studentKey) {
        const student = findStudentByKey(studentKey);
        if (!student) return;
        state.view = 'profile';
        state.selectedStudentKey = getStudentKey(student);
        state.activeSubTab = 'overview';
        state.sdbDraftScores = {};
        state.sdbDraftNote = '';

        const tabEl = document.getElementById('tab-ogrenci-takip');
        if (tabEl && !tabEl.classList.contains('active') && typeof window.openTab === 'function') {
            window.openTab('tab-ogrenci-takip');
            return;
        }
        renderRoot();
        ensureSoruCache(false).then((updated) => {
            if (updated && !(typeof window.isUIActive === 'function' && window.isUIActive())) {
                renderRoot();
            }
        });
    }

    function openProfileByStudentIndex(idx) {
        const stu = getStudentsList()[idx];
        if (!stu) return;
        openProfile(getStudentKey(stu));
    }

    function backToClass() {
        state.view = 'class';
        state.selectedStudentKey = null;
        renderRoot();
    }

    function switchSubTab(subId) {
        state.activeSubTab = subId;
        renderRoot();
    }

    function setFilter(key, val) {
        state[key] = val;
        renderRoot();
    }

    function setSearch(val) {
        state.searchQuery = val;
        renderRoot();
        const inp = document.getElementById('ot-search-input');
        if (inp) {
            inp.focus();
            inp.setSelectionRange(inp.value.length, inp.value.length);
        }
    }

    function setObsFilter(val) {
        state.obsFilter = val;
        renderRoot();
    }

    function setSdbTerm(term) {
        state.sdbDraftTerm = term;
    }

    function setSdbScore(skillKey, val) {
        const student = findStudentByKey(state.selectedStudentKey);
        if (student && Object.keys(state.sdbDraftScores).length === 0) {
            const p = buildStudent360Profile(student);
            if (p.sdb.latest && p.sdb.latest.scores) {
                state.sdbDraftScores = { ...p.sdb.latest.scores };
            }
        }
        state.sdbDraftScores[skillKey] = Number(val);
        const noteEl = document.getElementById('ot-sdb-note');
        if (noteEl) state.sdbDraftNote = noteEl.value;
        renderRoot();
    }

    function saveSdbAssessment(studentKey) {
        const student = findStudentByKey(studentKey);
        if (!student) return;
        const p = buildStudent360Profile(student);
        const scores = Object.keys(state.sdbDraftScores).length > 0
            ? { ...state.sdbDraftScores }
            : (p.sdb.latest && p.sdb.latest.scores ? { ...p.sdb.latest.scores } : {});

        const filledCount = SDB_ALL_SKILLS.filter(sk => Number(scores[sk.key]) >= 1 && Number(scores[sk.key]) <= 4).length;
        if (filledCount === 0) {
            return alert('Lütfen en az bir Sosyal-Duygusal Beceri (1–4) derecesi seçiniz.');
        }

        const termEl = document.getElementById('ot-sdb-term');
        const noteEl = document.getElementById('ot-sdb-note');
        const rec = getOrCreateTrackingRecord(student, true);
        rec.sdbAssessments.unshift({
            id: 'sdb_' + Date.now(),
            term: termEl ? termEl.value : state.sdbDraftTerm,
            date: getTodayISO(),
            scores,
            note: noteEl ? noteEl.value.trim().slice(0, 400) : ''
        });
        rec.updatedAt = new Date().toISOString();
        state.sdbDraftScores = {};
        state.sdbDraftNote = '';
        persistTrackingChanges();
        toast('🌱 MEB Maarif SDB değerlendirmesi kaydedildi!', 'success');
        renderRoot();
    }

    function deleteSdb(studentKey, sdbId) {
        if (!confirm('Bu SDB değerlendirme kaydı silinsin mi?')) return;
        const student = findStudentByKey(studentKey);
        if (!student) return;
        const rec = getOrCreateTrackingRecord(student, false);
        rec.sdbAssessments = rec.sdbAssessments.filter(x => x && x.id !== sdbId);
        rec.updatedAt = new Date().toISOString();
        persistTrackingChanges();
        renderRoot();
    }

    function addQuickObservation(studentKey) {
        const student = findStudentByKey(studentKey);
        if (!student) return;
        const inp = document.getElementById('ot-quick-obs-input');
        const note = inp ? inp.value.trim() : '';
        if (!note) return alert('Lütfen bir gözlem notu yazınız.');
        if (!Array.isArray(student.gozlemler)) student.gozlemler = [];
        student.gozlemler.unshift({ tarih: new Date().toLocaleString('tr-TR'), not: note });
        persistTrackingChanges();
        toast('👁️ Gözlem kaydedildi (Öğrenci Bilgi Sistemi ile senkronize).', 'success');
        renderRoot();
    }

    function addMeeting(studentKey) {
        const student = findStudentByKey(studentKey);
        if (!student) return;
        const summary = (document.getElementById('ot-mtg-summary')?.value || '').trim();
        if (!summary) return alert('Lütfen görüşme özetini yazınız.');

        const rec = getOrCreateTrackingRecord(student, true);
        rec.parentMeetings.unshift({
            id: 'mtg_' + Date.now(),
            date: document.getElementById('ot-mtg-date')?.value || getTodayISO(),
            person: document.getElementById('ot-mtg-person')?.value || 'Anne',
            channel: document.getElementById('ot-mtg-channel')?.value || 'Telefon',
            category: document.getElementById('ot-mtg-category')?.value || 'Akademik Gelişim',
            summary: summary.slice(0, 500),
            decisions: (document.getElementById('ot-mtg-decisions')?.value || '').trim().slice(0, 400),
            followUpDate: document.getElementById('ot-mtg-followup')?.value || '',
            status: 'acik',
            includeInParentReport: Boolean(document.getElementById('ot-mtg-public')?.checked)
        });
        rec.updatedAt = new Date().toISOString();
        persistTrackingChanges();
        toast('🤝 Veli görüşme kaydı eklendi!', 'success');
        renderRoot();
    }

    function toggleMeetingStatus(studentKey, mtgId) {
        const student = findStudentByKey(studentKey);
        if (!student) return;
        const rec = getOrCreateTrackingRecord(student, false);
        const item = rec.parentMeetings.find(m => m && m.id === mtgId);
        if (!item) return;
        item.status = item.status === 'tamamlandi' ? 'acik' : 'tamamlandi';
        rec.updatedAt = new Date().toISOString();
        persistTrackingChanges();
        renderRoot();
    }

    function deleteMeeting(studentKey, mtgId) {
        if (!confirm('Bu görüşme kaydı silinsin mi?')) return;
        const student = findStudentByKey(studentKey);
        if (!student) return;
        const rec = getOrCreateTrackingRecord(student, false);
        rec.parentMeetings = rec.parentMeetings.filter(m => m && m.id !== mtgId);
        rec.updatedAt = new Date().toISOString();
        persistTrackingChanges();
        renderRoot();
    }

    function addIntervention(studentKey) {
        const student = findStudentByKey(studentKey);
        if (!student) return;
        const goal = (document.getElementById('ot-int-goal')?.value || '').trim();
        const action = (document.getElementById('ot-int-action')?.value || '').trim();
        if (!goal || !action) return alert('Lütfen ölçülebilir hedef ve somut destek aksiyonunu giriniz.');

        const rec = getOrCreateTrackingRecord(student, true);
        rec.interventions.unshift({
            id: 'int_' + Date.now(),
            tier: Number(document.getElementById('ot-int-tier')?.value) || 2,
            area: document.getElementById('ot-int-area')?.value || MTSS_AREAS[0],
            goal: goal.slice(0, 300),
            action: action.slice(0, 400),
            owner: (document.getElementById('ot-int-owner')?.value || 'Ders Öğretmeni').trim().slice(0, 80),
            startDate: document.getElementById('ot-int-start')?.value || getTodayISO(),
            reviewDate: document.getElementById('ot-int-review')?.value || '',
            status: 'aktif',
            outcomeNote: ''
        });
        rec.updatedAt = new Date().toISOString();
        persistTrackingChanges();
        toast('🎯 MTSS destek planı oluşturuldu!', 'success');
        renderRoot();
    }

    function updateInterventionStatus(studentKey, intId, newStatus) {
        const student = findStudentByKey(studentKey);
        if (!student) return;
        const rec = getOrCreateTrackingRecord(student, false);
        const item = rec.interventions.find(iv => iv && iv.id === intId);
        if (!item) return;
        item.status = newStatus;
        rec.updatedAt = new Date().toISOString();
        persistTrackingChanges();
        toast('🔄 Destek planı durumu güncellendi.', 'info');
        renderRoot();
    }

    function deleteIntervention(studentKey, intId) {
        if (!confirm('Bu destek planı silinsin mi?')) return;
        const student = findStudentByKey(studentKey);
        if (!student) return;
        const rec = getOrCreateTrackingRecord(student, false);
        rec.interventions = rec.interventions.filter(iv => iv && iv.id !== intId);
        rec.updatedAt = new Date().toISOString();
        persistTrackingChanges();
        renderRoot();
    }

    function savePrivateNote(studentKey) {
        const student = findStudentByKey(studentKey);
        if (!student) return;
        const val = (document.getElementById('ot-private-note')?.value || '').trim().slice(0, 1500);
        const rec = getOrCreateTrackingRecord(student, true);
        rec.teacherPrivateNote = val;
        rec.updatedAt = new Date().toISOString();
        persistTrackingChanges();
        toast('🔒 Öğretmen içi özel not güvenle kaydedildi.', 'success');
    }

    function jumpToSoruTakip(studentKey) {
        const student = findStudentByKey(studentKey);
        if (!student) return;
        if (typeof window.openTab === 'function') window.openTab('tab11');
        setTimeout(() => {
            if (window.SoruTakipUI) {
                if (window.SoruTakipUI.classSelect && student.sinif) {
                    window.SoruTakipUI.classSelect.value = student.sinif;
                    window.SoruTakipUI.populateStudentDropdown();
                }
                if (window.SoruTakipUI.studentSelect && student.no) {
                    window.SoruTakipUI.studentSelect.value = String(student.no);
                    window.SoruTakipUI.generateLink(student.no);
                    window.SoruTakipUI.loadStudentData(student.no);
                }
            }
        }, 120);
    }

    async function copyLastAiPrompt() {
        if (!state.lastAiPrompt) return;
        const ok = await copyTextSafe(state.lastAiPrompt);
        toast(ok ? '📋 Prompt tekrar panoya kopyalandı!' : '⚠️ Pano erişimi reddedildi.', ok ? 'success' : 'warning');
    }

    // ─────────────────────────────────────────────────────────────
    // GLOBAL DIŞA AKTARIM
    // ─────────────────────────────────────────────────────────────
    window.OgrenciTakipUI = {
        SDB_GROUPS,
        SDB_ALL_SKILLS,
        SDB_LEVELS,
        state,
        soruCache,
        render: () => initAndRender(false),
        refreshCloud: () => initAndRender(true),
        refreshIfActive,
        resetCaches,
        getStudentKey,
        buildStudent360Profile,
        buildParentSummaryText,
        buildAi360Prompt,
        openProfile,
        openProfileByStudentIndex,
        backToClass,
        switchSubTab,
        setFilter,
        setSearch,
        setObsFilter,
        setSdbTerm,
        setSdbScore,
        saveSdbAssessment,
        deleteSdb,
        addQuickObservation,
        addMeeting,
        toggleMeetingStatus,
        deleteMeeting,
        addIntervention,
        updateInterventionStatus,
        deleteIntervention,
        savePrivateNote,
        shareWA: shareStudentProfileWA,
        shareBip: shareStudentProfileBip,
        printCard: printStudent360Card,
        launchAiPrompt: launchAi360Prompt,
        copyLastAiPrompt,
        openGemini,
        jumpToSoruTakip
    };
})();
