/**
 * ui-soru-takip.js
 * Soru Çözüm Takip Sistemi — Öğretmen Paneli İş Mantığı Modülü
 *
 * Kapsam (Rapor doğrultusunda):
 *  - Kural 1: Zahmetsiz veri girişi → WhatsApp link üretici
 *  - Kural 2: Fotoğraflı soru köprüsü → fotoğraflı kayıtları tabloda gösterme
 *  - Kural 3: Trend & Eğilim Analizi → Radar Grafik + Çizgi Grafik (Chart.js)
 *  - Kural 4: Yapay Zeka Koçluğu → Gemini API ile zayıf konu analizi
 */

document.addEventListener('DOMContentLoaded', () => {
    console.log('[SoruTakip] Modül yüklendi.');

    const soruTakipUI = {

        /** @type {firebase.database.Reference|null} */
        activeListener: null,
        /** @type {Chart|null} */
        radarChart: null,
        /** @type {Chart|null} */
        trendChart: null,
        /** @type {Array} Tablodaki mevcut veri seti (AI analizi için saklanır) */
        currentData: [],
        /** @type {{uid:string, sid:string, data:Object|null, ts:number}|null} */
        lastRawSnapshot: null,
        /** @type {Window|null} */
        _lastOpenedFormWin: null,
        _handoffMessageBound: false,
        currentWeekNo: 1,
        scannerStream: null,
        scannerInterval: null,
        viewMode: 'overview',          // 'overview' | 'detail'
        overviewScope: 'period',       // 'period' | '30d' | 'all'
        overviewSearch: '',
        overviewSort: 'total',         // 'total' | 'recent' | 'acc' | 'no'
        overviewIncludeEmpty: false,
        overviewCache: { uid: '', fetchedAt: 0, loading: false, byStudent: {} },

        // ─────────────────────────────────────────────
        // BAŞLATICI
        // ─────────────────────────────────────────────
        init() {
            if (this._initialized) return;
            this.container = document.getElementById('soru-takip-container');
            if (!this.container) return;
            this._initialized = true;

            this.classSelect     = document.getElementById('soru-takip-class-select');
            this.studentSelect   = document.getElementById('soru-takip-student-select');
            this.linkOutput      = document.getElementById('soru-takip-link-output');
            this.whatsappBtn     = document.getElementById('soru-takip-whatsapp-btn');
            this.bipBtn          = document.getElementById('soru-takip-bip-btn');
            this.tableBody       = document.getElementById('soru-takip-table-body');
            this.aiResultBox     = document.getElementById('soru-takip-ai-result');

            // Yeni Dönem & Barkod Elemanları
            this.dersSelect      = document.getElementById('soru-takip-ders-select');
            this.startDateInput  = document.getElementById('soru-takip-start-date');
            this.endDateInput    = document.getElementById('soru-takip-end-date');
            this.weekBadge       = document.getElementById('soru-takip-week-badge');
            this.linkStatus      = document.getElementById('soru-takip-link-status');
            this.btnThisWeek     = document.getElementById('btn-period-this-week');
            this.btnNextWeek     = document.getElementById('btn-period-next-week');
            this.btnPeriod21Days = document.getElementById('btn-period-21-days');
            this.btnScanBarcode  = document.getElementById('btn-scan-paper-barcode');
            this.btnOpenDirect   = document.getElementById('btn-open-direct-form');
            this.btnCopyLink     = document.getElementById('btn-copy-smart-link');
            this.scannerModal     = document.getElementById('soru-takip-scanner-modal');
            this.scannerVideo     = document.getElementById('soru-takip-scanner-video');
            this.scannerCanvas    = document.getElementById('soru-takip-scanner-canvas');
            this.scannerFeedback  = document.getElementById('soru-takip-scanner-feedback');
            this.scannerFileInput = document.getElementById('soru-takip-scanner-file-input');
            this.btnUploadFile    = document.getElementById('btn-scanner-upload-file');
            this.btnQuickUpload   = document.getElementById('btn-scanner-quick-upload');
            this.scannerDropzone  = document.getElementById('soru-takip-scanner-dropzone');
            this.scannerCurrentFacingMode = 'environment';

            // Özet Liste & Detay Geçiş Elemanları
            this.overviewView            = document.getElementById('soru-takip-overview-view');
            this.detailView              = document.getElementById('soru-takip-detail-view');
            this.analyticsPanel          = document.getElementById('soru-takip-student-analytics-panel');
            this.overviewKpiBar          = document.getElementById('soru-overview-kpi-bar');
            this.overviewTableBody       = document.getElementById('soru-overview-table-body');
            this.overviewActiveFilters   = document.getElementById('soru-overview-active-filters');
            this.overviewScopePills      = document.getElementById('soru-overview-scope-pills');
            this.overviewPeriodBanner    = document.getElementById('soru-overview-period-banner');
            this.overviewSearchInput     = document.getElementById('soru-overview-search');
            this.overviewSortSelect      = document.getElementById('soru-overview-sort');
            this.overviewIncludeEmptyChk = document.getElementById('soru-overview-include-empty');
            this.detailStudentTitle      = document.getElementById('soru-detail-student-title');
            this.detailStudentMeta       = document.getElementById('soru-detail-student-meta');

            this.initPeriodDefaults();
            this.bindEvents();
            this.populateClassDropdown();
            this.populateStudentDropdown();
            this.setViewMode(this.studentSelect && this.studentSelect.value ? 'detail' : 'overview', this.studentSelect ? this.studentSelect.value : '');
            window.SoruTakipUI = this;
        },

        getEffectiveTeacherUid() {
            return window.activeWorkspaceUid || (window.currentUser && window.currentUser.uid) || '';
        },

        // Aynı gunTarihi için revizyon (7g_YYYY-MM-DD_rev_*) düğümleri oluşmuşsa yalnızca en güncel kaydı seçer
        dedupeHaftalik7Data(rawData) {
            if (!rawData || typeof rawData !== 'object') {
                return { cleanMap: rawData, revisionGroups: [] };
            }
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

            const revisionGroups = [];
            byDay.forEach((group, dayKey) => {
                if (group.length === 1) {
                    cleanMap[group[0].key] = group[0].entry;
                    revisionGroups.push({
                        dayKey,
                        canonicalKey: `7g_${dayKey}`,
                        winner: group[0],
                        losers: [],
                        all: group
                    });
                    return;
                }

                const scoreOf = item => {
                    const e = item.entry || {};
                    const revTs = Number(e.revisionTs) || 0;
                    if (revTs > 0) return revTs;
                    const isoTs = e.sonGuncelleme ? Date.parse(e.sonGuncelleme) : 0;
                    if (!isNaN(isoTs) && isoTs > 0) return isoTs;
                    return Number(e.timestamp) || 0;
                };

                const sorted = group.slice().sort((a, b) => scoreOf(b) - scoreOf(a));
                const winner = sorted[0];
                const losers = sorted.slice(1);
                const canonicalKey = `7g_${dayKey}`;
                cleanMap[canonicalKey] = winner.entry;
                revisionGroups.push({
                    dayKey,
                    canonicalKey,
                    winner,
                    losers,
                    all: group
                });
            });

            return { cleanMap, revisionGroups };
        },

        getHaftalikSubjectLabel(key) {
            const map = {
                matematik: 'Matematik',
                turkce: 'Türkçe',
                fen: 'Fen Bilimleri',
                sosyal: 'Sosyal Bilgiler',
                ingilizce: 'İngilizce',
                din: 'Din Kültürü',
                inkilap: 'T.C. İnkılap Tarihi'
            };
            const k = String(key || '').trim().toLowerCase();
            return map[k] || (k ? k.charAt(0).toLocaleUpperCase('tr-TR') + k.slice(1) : 'Diğer');
        },

        // haftalik7 ({ d, y, b, kaynak, konu, soruTipi }) ve eski haftalik5 (sayı) kayıtlarını ortak yapıya çevirir
        parseHaftalikDersler(entry) {
            const items = [];
            let toplamDogru = 0;
            let toplamYanlis = 0;
            let toplamBos = 0;
            let toplamSoru = 0;
            let toplamOgrSoru = 0;
            let hasBreakdown = false;
            const validTypes = ['temel', 'yeni-nesil', 'karisik'];

            if (entry && entry.dersler && typeof entry.dersler === 'object') {
                Object.entries(entry.dersler).forEach(([k, v]) => {
                    const label = this.getHaftalikSubjectLabel(k);
                    if (v && typeof v === 'object') {
                        const d = Math.max(0, parseInt(v.d, 10) || 0);
                        const y = Math.max(0, parseInt(v.y, 10) || 0);
                        const b = Math.max(0, parseInt(v.b, 10) || 0);
                        const total = d + y + b;
                        const kaynak = typeof v.kaynak === 'string' ? v.kaynak.trim() : '';
                        const konu = typeof v.konu === 'string' ? v.konu.trim() : '';
                        const hasExplicitSoruTipi = validTypes.includes(v.soruTipi);
                        const soruTipi = hasExplicitSoruTipi ? v.soruTipi : 'temel';
                        const ogrSoru = Math.max(0, parseInt(v.ogrSoru, 10) || 0);
                        items.push({
                            key: k,
                            label,
                            d,
                            y,
                            b,
                            total,
                            kaynak,
                            konu,
                            soruTipi,
                            ogrSoru,
                            hasExplicitSoruTipi,
                            hasBreakdown: true
                        });
                        toplamDogru += d;
                        toplamYanlis += y;
                        toplamBos += b;
                        toplamSoru += total;
                        toplamOgrSoru += ogrSoru;
                        hasBreakdown = true;
                    } else if (typeof v === 'number' && !isNaN(v)) {
                        const total = Math.max(0, Math.floor(v));
                        items.push({
                            key: k,
                            label,
                            d: 0,
                            y: 0,
                            b: 0,
                            total,
                            kaynak: '',
                            konu: '',
                            soruTipi: 'temel',
                            hasExplicitSoruTipi: false,
                            hasBreakdown: false
                        });
                        toplamSoru += total;
                    }
                });
            }

            if (hasBreakdown) {
                if (typeof entry.toplamDogru === 'number' && !isNaN(entry.toplamDogru) && items.length === 0) {
                    toplamDogru = entry.toplamDogru;
                    toplamYanlis = Number(entry.toplamYanlis) || 0;
                    toplamBos = Number(entry.toplamBos) || 0;
                    toplamSoru = toplamDogru + toplamYanlis + toplamBos;
                }
            } else if (typeof entry?.toplamSoru === 'number' && !isNaN(entry.toplamSoru) && items.length === 0) {
                toplamSoru = entry.toplamSoru;
            }

            if (toplamOgrSoru === 0 && entry && Number(entry.ogrSoru) > 0) {
                toplamOgrSoru = Math.max(0, parseInt(entry.ogrSoru, 10) || 0);
            }

            return { items, toplamDogru, toplamYanlis, toplamBos, toplamSoru, toplamOgrSoru, hasBreakdown };
        },

        // 21 Günlük Tek Ders Dönemi Belirleme (1 Sayfa = 21 Gün)
        set21DaysPeriod() {
            let startVal = this.startDateInput?.value;
            if (!startVal) {
                const today = new Date();
                const day = today.getDay();
                const diff = today.getDate() - day + (day === 0 ? -6 : 1);
                const mon = new Date(today.setDate(diff));
                startVal = mon.toISOString().split('T')[0];
                if (this.startDateInput) this.startDateInput.value = startVal;
            }

            const parts = startVal.split('-');
            if (parts.length === 3) {
                const sDate = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
                const eDate = new Date(sDate);
                eDate.setDate(sDate.getDate() + 20); // 21 gün (0..20)
                const yyyy = eDate.getFullYear();
                const mm = String(eDate.getMonth() + 1).padStart(2, '0');
                const dd = String(eDate.getDate()).padStart(2, '0');
                if (this.endDateInput) this.endDateInput.value = `${yyyy}-${mm}-${dd}`;
            }

            if (this.weekBadge) {
                this.weekBadge.textContent = `${this.currentWeekNo}. Hafta (21 Gün)`;
            }

            const ders = this.dersSelect?.value || '';
            if (this.linkStatus) {
                this.linkStatus.textContent = ders ? `● ${ders} (21 Gün Kilitli)` : '● 21 Gün Kilitli';
            }

            const sid = this.studentSelect ? this.studentSelect.value : '';
            if (sid) {
                this.generateLink(sid);
            } else if (this.viewMode === 'overview') {
                this.renderOverviewList();
            }
        },

        // Varsayılan Haftayı ve Tarihleri Hesapla
        initPeriodDefaults() {
            const today = new Date();
            const day = today.getDay();
            const diff = today.getDate() - day + (day === 0 ? -6 : 1);
            const mon = new Date(today.setDate(diff));
            const sun = new Date(mon);
            sun.setDate(mon.getDate() + 6);

            const monStr = mon.toISOString().split('T')[0];
            const sunStr = sun.toISOString().split('T')[0];

            if (this.startDateInput && !this.startDateInput.value) this.startDateInput.value = monStr;
            if (this.endDateInput && !this.endDateInput.value) this.endDateInput.value = sunStr;

            // Hafta hesapla (Eylül başlangıçlı MEB takvimi)
            let sepStart = new Date(new Date().getFullYear(), 8, 8);
            if (new Date() < sepStart && new Date().getMonth() < 6) {
                sepStart = new Date(new Date().getFullYear() - 1, 8, 8);
            }
            const diffDays = Math.floor((new Date() - sepStart) / (1000 * 60 * 60 * 24));
            this.currentWeekNo = Math.max(1, Math.min(40, Math.floor(diffDays / 7) + 1));

            if (this.weekBadge) this.weekBadge.textContent = `${this.currentWeekNo}. Hafta`;
            if (this.linkStatus) {
                const ders = this.dersSelect?.value || '';
                this.linkStatus.textContent = ders ? `● ${ders} Kilitli` : '● Tarih Kilitli';
            }
        },

        // ─────────────────────────────────────────────
        // OLAYLAR
        // ─────────────────────────────────────────────
        bindEvents() {
            if (this.classSelect) {
                this.classSelect.addEventListener('change', () => {
                    this.populateStudentDropdown();
                    const sid = this.studentSelect ? this.studentSelect.value : '';
                    if (sid) {
                        this.generateLink(sid);
                        this.loadStudentData(sid);
                    } else {
                        this.backToOverview(false);
                        this.renderOverviewList();
                    }
                });
            }

            if (this.studentSelect) {
                this.studentSelect.addEventListener('change', (e) => {
                    const sid = e.target.value;
                    if (sid) {
                        this.generateLink(sid);
                        this.loadStudentData(sid);
                    } else {
                        this.backToOverview();
                    }
                });
            }

            // Tarih değişimleri
            if (this.startDateInput) {
                this.startDateInput.addEventListener('change', () => {
                    const sid = this.studentSelect ? this.studentSelect.value : '';
                    if (sid) this.generateLink(sid);
                    else this.renderOverviewList();
                });
            }
            if (this.endDateInput) {
                this.endDateInput.addEventListener('change', () => {
                    const sid = this.studentSelect ? this.studentSelect.value : '';
                    if (sid) this.generateLink(sid);
                    else this.renderOverviewList();
                });
            }

            // Hızlı dönem butonları
            if (this.btnThisWeek) {
                this.btnThisWeek.addEventListener('click', () => {
                    const now = new Date();
                    const day = now.getDay();
                    const diff = now.getDate() - day + (day === 0 ? -6 : 1);
                    const mon = new Date(now.setDate(diff));
                    const sun = new Date(mon);
                    sun.setDate(mon.getDate() + 6);
                    if (this.startDateInput) this.startDateInput.value = mon.toISOString().split('T')[0];
                    if (this.endDateInput) this.endDateInput.value = sun.toISOString().split('T')[0];
                    
                    let sep = new Date(new Date().getFullYear(), 8, 8);
                    if (new Date() < sep && new Date().getMonth() < 6) sep = new Date(new Date().getFullYear() - 1, 8, 8);
                    this.currentWeekNo = Math.max(1, Math.min(40, Math.floor((new Date() - sep)/(1000*60*60*24*7)) + 1));
                    if (this.weekBadge) this.weekBadge.textContent = `${this.currentWeekNo}. Hafta`;
                    
                    const sid = this.studentSelect ? this.studentSelect.value : '';
                    if (sid) this.generateLink(sid);
                    else this.renderOverviewList();
                });
            }

            if (this.btnNextWeek) {
                this.btnNextWeek.addEventListener('click', () => {
                    const next = new Date();
                    next.setDate(next.getDate() + 7);
                    const day = next.getDay();
                    const diff = next.getDate() - day + (day === 0 ? -6 : 1);
                    const mon = new Date(next.setDate(diff));
                    const sun = new Date(mon);
                    sun.setDate(mon.getDate() + 6);
                    if (this.startDateInput) this.startDateInput.value = mon.toISOString().split('T')[0];
                    if (this.endDateInput) this.endDateInput.value = sun.toISOString().split('T')[0];
                    
                    this.currentWeekNo = (this.currentWeekNo || 1) + 1;
                    if (this.weekBadge) this.weekBadge.textContent = `${this.currentWeekNo}. Hafta`;
                    
                    const sid = this.studentSelect ? this.studentSelect.value : '';
                    if (sid) this.generateLink(sid);
                    else this.renderOverviewList();
                });
            }

            // Ders Değişimi (Seçimli ve Değiştirilebilir)
            if (this.dersSelect) {
                this.dersSelect.addEventListener('change', () => {
                    const ders = this.dersSelect.value;
                    if (ders) {
                        this.set21DaysPeriod();
                    } else {
                        this.initPeriodDefaults();
                    }
                    const sid = this.studentSelect ? this.studentSelect.value : '';
                    if (sid) this.generateLink(sid);
                    else this.renderOverviewList();
                });
            }

            if (this.btnPeriod21Days) {
                this.btnPeriod21Days.addEventListener('click', () => {
                    this.set21DaysPeriod();
                });
            }

            // Link Kopyala Butonu
            if (this.btnCopyLink) {
                this.btnCopyLink.addEventListener('click', () => {
                    const val = this.linkOutput ? this.linkOutput.value : '';
                    if (!val) {
                        alert('Lütfen önce bir öğrenci seçiniz.');
                        return;
                    }
                    navigator.clipboard.writeText(val).then(() => {
                        this.btnCopyLink.innerHTML = '<i class="fas fa-check" style="color:#059669;"></i>';
                        setTimeout(() => {
                            this.btnCopyLink.innerHTML = '<i class="fas fa-copy"></i>';
                        }, 1800);
                    });
                });
            }

            // Doğrudan Forma Git Butonu
            if (this.btnOpenDirect) {
                this.btnOpenDirect.addEventListener('click', () => {
                    this.openDirectForm();
                });
            }

            // Öğretmen "Forma Git" sekmesiyle güvenli postMessage veri el sıkışması
            if (!this._handoffMessageBound && typeof window.addEventListener === 'function') {
                this._handoffMessageBound = true;
                window.addEventListener('message', (e) => {
                    const msg = e && e.data;
                    if (!msg || msg.type !== 'VELI_FORM_REQUEST_TEACHER_DATA') return;
                    if (!this._lastOpenedFormWin || e.source !== this._lastOpenedFormWin) return;
                    const teacherUid = this.getEffectiveTeacherUid();
                    const activeSid = String(this.studentSelect ? this.studentSelect.value : '');
                    if (!teacherUid || !activeSid) return;
                    if (String(msg.uid || '') !== String(teacherUid) || String(msg.sid || '') !== activeSid) return;

                    const payloadData = this.getSnapshotMapForHandoff(teacherUid, activeSid);
                    try {
                        e.source.postMessage({
                            type: 'VELI_FORM_TEACHER_DATA',
                            uid: teacherUid,
                            sid: activeSid,
                            data: payloadData
                        }, '*');
                    } catch (_) {}
                });
            }

            // Kağıt / Barkod Tara Butonu
            if (this.btnScanBarcode) {
                this.btnScanBarcode.onclick = (e) => {
                    if (e) e.preventDefault();
                    this.openScannerModal();
                };
            }

            // Dosyadan / Fotoğraftan Barkod Tara Butonları
            if (this.btnUploadFile && this.scannerFileInput) {
                this.btnUploadFile.addEventListener('click', () => this.scannerFileInput.click());
            }
            if (this.btnQuickUpload && this.scannerFileInput) {
                this.btnQuickUpload.addEventListener('click', () => this.scannerFileInput.click());
            }
            if (this.scannerFileInput) {
                this.scannerFileInput.addEventListener('change', (e) => {
                    const file = e.target.files?.[0];
                    if (file) this.scanImageFile(file);
                });
            }

            // Sürükle & Bırak ile Dosyadan Tarama
            const dropTarget = this.scannerDropzone || this.scannerVideo?.parentElement;
            if (dropTarget) {
                ['dragenter', 'dragover'].forEach(evt => {
                    dropTarget.addEventListener(evt, (e) => {
                        e.preventDefault();
                        dropTarget.style.outline = '3px dashed #3b82f6';
                        dropTarget.style.outlineOffset = '-4px';
                    });
                });
                ['dragleave', 'drop'].forEach(evt => {
                    dropTarget.addEventListener(evt, (e) => {
                        e.preventDefault();
                        dropTarget.style.outline = 'none';
                    });
                });
                dropTarget.addEventListener('drop', (e) => {
                    const file = e.dataTransfer?.files?.[0];
                    if (file && file.type.startsWith('image/')) {
                        this.scanImageFile(file);
                    }
                });
            }

            // Kamera Değiştir Butonu
            const btnSwitchCam = document.getElementById('btn-scanner-switch-camera');
            if (btnSwitchCam) {
                btnSwitchCam.addEventListener('click', (e) => {
                    e.preventDefault();
                    this.switchCamera();
                });
            }

            // Siyah ekrana veya tap-to-play uyarısına tıklayarak videoyu başlatma
            const tapOverlay = document.getElementById('soru-takip-scanner-tap-to-play');
            const handleManualPlay = () => {
                if (this.scannerVideo) {
                    this.scannerVideo.play().then(() => {
                        if (tapOverlay) tapOverlay.style.display = 'none';
                        this.startScanningLoop();
                    }).catch(e => console.warn(e));
                }
            };
            if (tapOverlay) tapOverlay.addEventListener('click', handleManualPlay);
            if (this.scannerVideo) this.scannerVideo.addEventListener('click', handleManualPlay);

            // Mesaj Şablonu Oluşturucu (Deneme Sınavları Standardında)
            const buildSoruTakipVeliMessage = (platform = 'wa') => {
                const link = this.linkOutput?.value;
                if (!link) return null;
                const student = typeof studentData !== 'undefined' ? studentData.find(s => String(s.no) === String(this.studentSelect?.value)) : null;
                const sname = student ? student.adSoyad : '';
                const sno = student ? student.no : '';
                const sinif = student ? student.sinif : (this.classSelect?.value || '-');
                const ders = this.dersSelect?.value || 'Tüm Dersler';
                const periodDesc = this.dersSelect?.value ? '21 Günlük Çizelge' : `${this.currentWeekNo}. Hafta Soru Takibi`;
                const platformTag = platform === 'bip' ? ' (BiP)' : '';

                const isBip = platform === 'bip';
                const b = (t) => (isBip ? t : `*${t}*`);
                const it = (t) => (isBip ? t : `_${t}_`);

                return `📊 ${b(`HAFTALIK SORU ÇÖZÜM TAKİBİ${platformTag}`)}
👤 ${b('Öğrenci:')} ${sno ? sno + ' - ' : ''}${sname || 'Öğrencimiz'}
🏫 ${b('Sınıf:')} ${sinif}
📚 ${b('Kapsam:')} ${ders} — ${periodDesc}

Değerli Velimiz,
Öğrencimizin evdeki günlük soru çözüm sayılarını, doğru/yanlışlarını ve çalışma sürelerini aşağıdaki bağlantıdan sisteme girebilirsiniz:

🔗 ${b('Veri Giriş Bağlantısı:')}
${link}

${it('Proje Tabanlı Ders İşleme Sistemi — otomatik oluşturulmuştur.')}`;
            };

            // WhatsApp Butonu
            if (this.whatsappBtn) {
                this.whatsappBtn.addEventListener('click', () => {
                    const text = buildSoruTakipVeliMessage('wa');
                    if (text) {
                        window.open(`https://api.whatsapp.com/send/?text=${encodeURIComponent(text)}`, '_blank');
                    } else {
                        alert('Lütfen önce bir öğrenci seçiniz.');
                    }
                });
            }

            // BiP Butonu
            if (!this.bipBtn) {
                this.bipBtn = document.getElementById('soru-takip-bip-btn');
            }
            if (this.bipBtn) {
                this.bipBtn.addEventListener('click', () => {
                    const text = buildSoruTakipVeliMessage('bip');
                    if (text) {
                        const student = typeof studentData !== 'undefined' ? studentData.find(s => String(s.no) === String(this.studentSelect?.value)) : null;
                        const sname = student ? student.adSoyad : 'Öğrenci';
                        const phone = student ? (student.veliTelefon || student.veliTel || student.telefon || student.tel || '') : '';
                        if (typeof window.shareViaBip === 'function') {
                            window.shareViaBip(text, `${sname} - Soru Takip Formu`, phone);
                        } else {
                            if (window.copyTextToClipboard) window.copyTextToClipboard(text);
                            window.open('https://web.bip.com/', '_blank');
                        }
                    } else {
                        alert('Lütfen önce bir öğrenci seçiniz.');
                    }
                });
            }

            // AI Analiz Butonları (Kural 4 & Faz 4)
            const aiBtn = document.getElementById('soru-takip-ai-btn');
            if (aiBtn) {
                aiBtn.addEventListener('click', () => this.runAIAnalysis());
            }

            const veliAiBtn = document.getElementById('soru-takip-veli-ai-btn');
            if (veliAiBtn) {
                veliAiBtn.addEventListener('click', () => this.runParentReport());
            }
        },

        // ─────────────────────────────────────────────
        // KAĞIT / BARKOD TARAYICI METOTLARI
        // ─────────────────────────────────────────────
        openScannerModal() {
            if (!this.scannerModal) return;
            this.scannerModal.style.display = 'flex';
            this.startScanner();
        },

        closeScannerModal() {
            this.stopScanner();
            if (this.scannerModal) this.scannerModal.style.display = 'none';
            const tapOverlay = document.getElementById('soru-takip-scanner-tap-to-play');
            if (tapOverlay) tapOverlay.style.display = 'none';
        },

        switchCamera() {
            const nextMode = (this.scannerCurrentFacingMode === 'environment') ? 'user' : 'environment';
            this.startScanner(nextMode);
        },

        async startScanner(preferredFacingMode) {
            if (!this.scannerVideo) return;

            // Önceki yayını durdur
            this.stopScanner();

            if (preferredFacingMode) {
                this.scannerCurrentFacingMode = preferredFacingMode;
            } else if (!this.scannerCurrentFacingMode) {
                this.scannerCurrentFacingMode = 'environment';
            }

            if (this.scannerFeedback) {
                this.scannerFeedback.textContent = "📷 Kamera başlatılıyor...";
                this.scannerFeedback.style.color = "#0284c7";
            }

            const tapOverlay = document.getElementById('soru-takip-scanner-tap-to-play');
            if (tapOverlay) tapOverlay.style.display = 'none';

            // Tarayıcı MediaDevices desteği kontrolü
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                if (this.scannerFeedback) {
                    this.scannerFeedback.innerHTML = "⚠️ Tarayıcınız doğrudan kamera erişimini desteklemiyor.<br>Lütfen aşağıdaki <strong>'Dosyadan / Fotoğraftan Tara'</strong> butonunu kullanarak fotoğraf çekiniz.";
                    this.scannerFeedback.style.color = "#ef4444";
                }
                return;
            }

            // Mobil Safari/Chrome için zorunlu video özellikleri
            this.scannerVideo.setAttribute('autoplay', '');
            this.scannerVideo.setAttribute('muted', '');
            this.scannerVideo.setAttribute('playsinline', '');
            this.scannerVideo.setAttribute('webkit-playsinline', '');
            this.scannerVideo.playsInline = true;
            this.scannerVideo.muted = true;

            const mode = this.scannerCurrentFacingMode;

            // Kademeli deneme listesi (ideal environment -> exact environment -> ideal user -> genel video)
            const constraintsList = [
                { video: { facingMode: { ideal: mode }, width: { ideal: 1280 }, height: { ideal: 720 } } },
                { video: { facingMode: { ideal: mode } } },
                { video: { facingMode: mode } },
                { video: true }
            ];

            let stream = null;
            let lastErr = null;

            for (const constraints of constraintsList) {
                try {
                    stream = await navigator.mediaDevices.getUserMedia(constraints);
                    if (stream) break;
                } catch(err) {
                    lastErr = err;
                }
            }

            if (!stream) {
                let errText = "Kamera açılamadı";
                if (lastErr) {
                    if (lastErr.name === 'NotAllowedError' || lastErr.name === 'PermissionDeniedError') {
                        errText = "🔒 Kamera izni reddedildi. Lütfen tarayıcı adres çubuğundaki kilit (veya site ayarı) simgesine dokunup kamera iznini açınız.";
                    } else if (lastErr.name === 'NotFoundError' || lastErr.name === 'DevicesNotFoundError') {
                        errText = "Cihazda kullanılabilir kamera bulunamadı.";
                    } else if (lastErr.name === 'NotReadableError' || lastErr.name === 'TrackStartError') {
                        errText = "Kamera başka bir uygulama tarafından kullanılıyor olabilir.";
                    } else {
                        errText = "Kamera açılamadı: " + (lastErr.message || lastErr.name);
                    }
                }
                if (this.scannerFeedback) {
                    this.scannerFeedback.innerHTML = errText + "<br><small style='color:#64748b;'>Alternatif olarak aşağıdaki 'Dosyadan / Fotoğraftan Tara' butonuna dokunup kameranızla fotoğraf çekebilirsiniz.</small>";
                    this.scannerFeedback.style.color = "#ef4444";
                }
                return;
            }

            this.scannerStream = stream;
            this.scannerVideo.srcObject = stream;

            // Mobilde play() kilidini çözmek için onloadedmetadata dinle ve play()'i güvenli çağır
            let loopStarted = false;
            const initiatePlay = () => {
                if (loopStarted) return;
                const playPromise = this.scannerVideo.play();
                if (playPromise !== undefined) {
                    playPromise.then(() => {
                        if (tapOverlay) tapOverlay.style.display = 'none';
                        loopStarted = true;
                        this.startScanningLoop();
                    }).catch(playErr => {
                        console.warn("Otomatik video oynatma engellendi:", playErr);
                        if (tapOverlay) tapOverlay.style.display = 'block';
                        if (this.scannerFeedback) {
                            this.scannerFeedback.textContent = "👆 Kamerayı başlatmak için siyah alana dokunun...";
                            this.scannerFeedback.style.color = "#d97706";
                        }
                    });
                } else {
                    loopStarted = true;
                    this.startScanningLoop();
                }
            };

            this.scannerVideo.onloadedmetadata = () => {
                initiatePlay();
            };

            // Yedek başlatıcı (bazı Android tarayıcılarında onloadedmetadata geç tetiklenebilir)
            setTimeout(() => {
                if (!loopStarted) {
                    initiatePlay();
                }
            }, 600);
        },

        stopScanner() {
            if (this.scannerInterval) {
                clearInterval(this.scannerInterval);
                this.scannerInterval = null;
            }
            if (this.scannerStream) {
                this.scannerStream.getTracks().forEach(t => t.stop());
                this.scannerStream = null;
            }
            if (this.scannerVideo) {
                this.scannerVideo.srcObject = null;
            }
        },

        startScanningLoop() {
            if (this.scannerInterval) {
                clearInterval(this.scannerInterval);
                this.scannerInterval = null;
            }
            if (!this.scannerCanvas || !this.scannerVideo) return;
            const ctx = this.scannerCanvas.getContext('2d');
            
            if (this.scannerFeedback) {
                const isBackCam = (this.scannerCurrentFacingMode === 'environment');
                this.scannerFeedback.innerHTML = `🎯 Kağıdın sağ üstündeki karekodu kameraya gösteriniz... <span style="font-size:11px; color:#64748b;">(${isBackCam ? 'Arka Kamera' : 'Ön Kamera'})</span>`;
                this.scannerFeedback.style.color = "#059669";
            }

            const hasBarcodeDetector = ('BarcodeDetector' in window);
            let detector = null;
            if (hasBarcodeDetector) {
                try {
                    detector = new BarcodeDetector({ formats: ['qr_code', 'code_128', 'code_39', 'ean_13'] });
                } catch(e) {}
            }

            this.scannerInterval = setInterval(async () => {
                if (this.scannerVideo.readyState < 2 || this.scannerVideo.paused || !this.scannerVideo.videoWidth) return;
                
                // 1. Öncelik: Yerel Tarayıcı BarcodeDetector Motoru (Ultra Hızlı ve Donanım Destekli)
                if (detector) {
                    try {
                        const barcodes = await detector.detect(this.scannerVideo);
                        if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
                            this.handleScannedCode(barcodes[0].rawValue);
                            return;
                        }
                    } catch(e) {}
                }

                // 2. Öncelik: jsQR Canvas Kare Analizi
                if (typeof jsQR !== 'undefined') {
                    this.scannerCanvas.width = this.scannerVideo.videoWidth;
                    this.scannerCanvas.height = this.scannerVideo.videoHeight;
                    ctx.drawImage(this.scannerVideo, 0, 0, this.scannerCanvas.width, this.scannerCanvas.height);

                    const imageData = ctx.getImageData(0, 0, this.scannerCanvas.width, this.scannerCanvas.height);
                    const code = jsQR(imageData.data, imageData.width, imageData.height, {
                        inversionAttempts: 'attemptBoth'
                    });

                    if (code && code.data) {
                        this.handleScannedCode(code.data);
                    }
                }
            }, 200);
        },

        // ─────────────────────────────────────────────
        // DOSYADAN / FOTOĞRAFTAN KAREKOD TARAMA
        // ─────────────────────────────────────────────
        scanImageFile(file) {
            if (!file || !file.type.startsWith('image/')) {
                if (this.scannerFeedback) {
                    this.scannerFeedback.textContent = "⚠️ Lütfen geçerli bir resim dosyası seçiniz (PNG, JPG, WEBP vb.).";
                    this.scannerFeedback.style.color = "#dc2626";
                }
                return;
            }

            if (this.scannerFeedback) {
                this.scannerFeedback.innerHTML = `<i class="fas fa-spinner fa-spin"></i> Dosya inceleniyor: <strong>${file.name}</strong>...`;
                this.scannerFeedback.style.color = "#2563eb";
            }

            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = async () => {
                    const canvas = document.createElement('canvas');
                    const ctx = canvas.getContext('2d');
                    
                    const codeData = await this.decodeQRFromImage(img, canvas, ctx);
                    if (codeData) {
                        if (this.scannerFeedback) {
                            this.scannerFeedback.innerHTML = `✅ <strong>Dosyadaki karekod başarıyla okundu!</strong>`;
                            this.scannerFeedback.style.color = "#059669";
                        }
                        this.handleScannedCode(codeData);
                    } else {
                        if (this.scannerFeedback) {
                            this.scannerFeedback.innerHTML = `❌ Görselde karekod tespit edilemedi. Lütfen kağıdın sağ üst köşesini net gösteren aydınlık bir fotoğraf yükleyiniz veya doğrudan telefon kameranızla okutunuz.`;
                            this.scannerFeedback.style.color = "#dc2626";
                        }
                    }
                    if (this.scannerFileInput) this.scannerFileInput.value = '';
                };
                img.onerror = () => {
                    if (this.scannerFeedback) {
                        this.scannerFeedback.textContent = "❌ Resim yüklenirken bir sorun oluştu.";
                        this.scannerFeedback.style.color = "#dc2626";
                    }
                    if (this.scannerFileInput) this.scannerFileInput.value = '';
                };
                img.src = e.target.result;
            };
            reader.readAsDataURL(file);
        },

        // Çok Kademeli Akıllı QR & Barkod Çözücü
        async decodeQRFromImage(img, canvas, ctx) {
            // 1. Strateji: Donanım Hızlandırmalı Modern Tarayıcı Motoru (Chromium BarcodeDetector API)
            if ('BarcodeDetector' in window) {
                try {
                    const detector = new BarcodeDetector({ formats: ['qr_code', 'code_128', 'code_39', 'ean_13', 'upc_a'] });
                    const codes = await detector.detect(img);
                    if (codes && codes.length > 0 && codes[0].rawValue) {
                        return codes[0].rawValue;
                    }
                } catch (e) {
                    console.warn("BarcodeDetector hatası, jsQR motoruna geçiliyor:", e);
                }
            }

            if (typeof jsQR === 'undefined') {
                console.error('jsQR kütüphanesi bulunamadı.');
                return null;
            }

            const nw = img.naturalWidth;
            const nh = img.naturalHeight;

            // Yardımcı test fonksiyonu: Belirtilen alanı çizer, jsQR ile arar, başarısız olursa kontrast binarizasyonu dener
            const testCanvasRegion = (targetW, targetH, sx = 0, sy = 0, sw = nw, sh = nh) => {
                canvas.width = targetW;
                canvas.height = targetH;
                ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
                let idata = ctx.getImageData(0, 0, targetW, targetH);
                let res = jsQR(idata.data, targetW, targetH, { inversionAttempts: 'attemptBoth' });
                if (res && res.data) return res.data;

                // Kontrast Eşikleme / Binarizasyon Filtresi (Gölgeli ve Loş Işıklı Kağıtlar İçin)
                const d = idata.data;
                let minL = 255, maxL = 0;
                for (let i = 0; i < d.length; i += 4) {
                    let lum = 0.299 * d[i] + 0.587 * d[i+1] + 0.114 * d[i+2];
                    if (lum < minL) minL = lum;
                    if (lum > maxL) maxL = lum;
                }
                if (maxL - minL > 25) {
                    const thresh = minL + (maxL - minL) * 0.52;
                    for (let i = 0; i < d.length; i += 4) {
                        let lum = 0.299 * d[i] + 0.587 * d[i+1] + 0.114 * d[i+2];
                        let v = lum < thresh ? 0 : 255;
                        d[i] = v;
                        d[i+1] = v;
                        d[i+2] = v;
                    }
                    res = jsQR(d, targetW, targetH, { inversionAttempts: 'attemptBoth' });
                    if (res && res.data) return res.data;
                }
                return null;
            };

            // 2. Strateji: Doğrudan Tam Görsel (Kullanıcı sadece karekodu veya üst kısmı kırpıp yüklediyse)
            let found = testCanvasRegion(Math.min(nw, 1400), Math.round(nh * (Math.min(nw, 1400) / nw)));
            if (found) return found;

            found = testCanvasRegion(Math.min(nw, 800), Math.round(nh * (Math.min(nw, 800) / nw)));
            if (found) return found;

            // 3. Strateji: A4 Takip Formu Sağ Üst Köşe (Tam Kağıt Çekimlerinde Odaklanma)
            const cropW1 = Math.round(nw * 0.45);
            const cropH1 = Math.round(nh * 0.35);
            const cropX1 = Math.round(nw - cropW1);
            found = testCanvasRegion(cropW1, cropH1, cropX1, 0, cropW1, cropH1);
            if (found) return found;

            // 4. Strateji: Genişletilmiş Sağ Üst Çeyrek (%60 x %45)
            const cropW2 = Math.round(nw * 0.60);
            const cropH2 = Math.round(nh * 0.45);
            const cropX2 = Math.round(nw - cropW2);
            found = testCanvasRegion(cropW2, cropH2, cropX2, 0, cropW2, cropH2);
            if (found) return found;

            // 5. Strateji: Orijinal Tam Çözünürlük (2600px'e kadar)
            if (nw <= 2600 && nh <= 2600) {
                found = testCanvasRegion(nw, nh);
                if (found) return found;
            }

            return null;
        },

        handleScannedCode(rawText) {
            let targetSid = '';
            let targetStart = '';
            let targetEnd = '';
            let targetWeek = '';
            let targetDers = '';

            // 1. URL formatı mı?
            if (rawText.startsWith('http://') || rawText.startsWith('https://')) {
                try {
                    const urlObj = new URL(rawText);
                    targetSid   = urlObj.searchParams.get('sid') || urlObj.searchParams.get('s');
                    targetStart = urlObj.searchParams.get('start') || urlObj.searchParams.get('st');
                    targetEnd   = urlObj.searchParams.get('end') || urlObj.searchParams.get('ed');
                    targetWeek  = urlObj.searchParams.get('week') || urlObj.searchParams.get('w');
                    targetDers  = urlObj.searchParams.get('ders') || urlObj.searchParams.get('d');
                } catch(e) {}
            } else if (rawText.startsWith('{')) {
                try {
                    const parsed = JSON.parse(rawText);
                    targetSid   = parsed.sid || parsed.no || parsed.s;
                    targetStart = parsed.start || parsed.st;
                    targetEnd   = parsed.end || parsed.ed;
                    targetWeek  = parsed.week || parsed.w;
                    targetDers  = parsed.ders || parsed.d;
                } catch(e) {}
            } else if (rawText.startsWith('ST-')) {
                // ST-101-W05 veya ST-101-W05-MAT
                const parts = rawText.split('-');
                if (parts.length >= 2) targetSid = parts[1];
                if (parts.length >= 3) targetWeek = parts[2].replace(/\D/g, '');
                if (parts.length >= 4) {
                    const dCode = parts[3].toUpperCase();
                    const codeMap = {
                        'MAT': 'Matematik',
                        'TÜR': 'Türkçe',
                        'TUR': 'Türkçe',
                        'FEN': 'Fen Bilimleri',
                        'SOS': 'Sosyal Bilgiler',
                        'İNG': 'İngilizce',
                        'ING': 'İngilizce',
                        'DİN': 'Din Kültürü',
                        'DIN': 'Din Kültürü',
                        'İNK': 'T.C. İnkılap Tarihi',
                        'INK': 'T.C. İnkılap Tarihi'
                    };
                    targetDers = codeMap[dCode] || parts[3];
                }
            }

            if (!targetSid) return;

            // Sesli bildirim (Soft Beep)
            try {
                const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.type = 'sine';
                osc.frequency.value = 880;
                gain.gain.value = 0.15;
                osc.connect(gain);
                gain.connect(audioCtx.destination);
                osc.start();
                setTimeout(() => { osc.stop(); audioCtx.close(); }, 120);
            } catch(e) {}

            this.stopScanner();

            // Öğrenciyi veritabanında bul
            const stList = typeof studentData !== 'undefined' ? studentData : [];
            const foundStudent = stList.find(s => String(s.no) === String(targetSid));

            if (targetStart && this.startDateInput) this.startDateInput.value = targetStart;
            if (targetEnd && this.endDateInput) this.endDateInput.value = targetEnd;
            if (targetWeek) {
                this.currentWeekNo = parseInt(targetWeek, 10) || this.currentWeekNo;
                if (this.weekBadge) this.weekBadge.textContent = `${this.currentWeekNo}. Hafta`;
            }
            if (targetDers && this.dersSelect) {
                this.dersSelect.value = targetDers;
            }

            if (foundStudent) {
                if (foundStudent.sinif && this.classSelect) {
                    this.classSelect.value = foundStudent.sinif;
                    this.populateStudentDropdown();
                }
                if (this.studentSelect) {
                    this.studentSelect.value = foundStudent.no;
                }
                this.generateLink(foundStudent.no);
                this.loadStudentData(foundStudent.no);

                if (this.scannerFeedback) {
                    const esc = (typeof window.escapeHTML === 'function') ? window.escapeHTML : (s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'));
                    const safeAdSoyad = esc(foundStudent.adSoyad || '');
                    const safeNo = esc(foundStudent.no || '');
                    const safeDers = targetDers ? esc(targetDers) : '';
                    const dersBadge = safeDers ? ` &middot; 📘 ${safeDers}` : '';
                    this.scannerFeedback.innerHTML = `
                        <div style="background:#ecfdf5; border:1.5px solid #059669; border-radius:8px; padding:10px; margin-top:4px;">
                            <div style="font-size:13.5px; font-weight:800; color:#065f46;">
                                🎉 <strong>${safeAdSoyad} (${safeNo})</strong> Tanındı!
                            </div>
                            <div style="font-size:11.5px; color:#047857; margin-top:3px;">
                                📅 ${this.currentWeekNo}. Hafta${dersBadge} &middot; Sistem Senkronize Edildi
                            </div>
                            <div style="display:flex; gap:6px; justify-content:center; margin-top:8px;">
                                <button type="button" onclick="window.SoruTakipUI.openDirectForm(); window.SoruTakipUI.closeScannerModal();" class="btn" style="background:#059669; color:#fff; font-size:11.5px; padding:6px 12px; border-radius:6px; font-weight:700; border:none; cursor:pointer;">
                                    ⚡ Doğrudan Veri Girişini Aç
                                </button>
                                <button type="button" onclick="window.SoruTakipUI.closeScannerModal();" class="btn" style="background:#e2e8f0; color:#1e293b; font-size:11.5px; padding:6px 12px; border-radius:6px; font-weight:600; border:none; cursor:pointer;">
                                    Tabloyu Göster
                                </button>
                            </div>
                        </div>`;
                }
            } else {
                if (this.studentSelect) this.studentSelect.value = targetSid;
                this.generateLink(targetSid);
                this.loadStudentData(targetSid);
                if (this.scannerFeedback) {
                    const esc = (typeof window.escapeHTML === 'function') ? window.escapeHTML : (s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'));
                    const safeSid = esc(targetSid || '');
                    this.scannerFeedback.innerHTML = `🎉 <strong>Öğrenci No: ${safeSid}</strong> Başarıyla Tanındı!`;
                    this.scannerFeedback.style.color = "#059669";
                }
            }

            // Kullanıcı buton tıklamazsa 1.8 sn sonra modalı yumuşak kapatır
            setTimeout(() => {
                if (this.scannerModal && this.scannerModal.style.display !== 'none') {
                    this.closeScannerModal();
                }
            }, 1800);
        },

        getSnapshotMapForHandoff(teacherUid, sid) {
            if (this.lastRawSnapshot &&
                String(this.lastRawSnapshot.uid) === String(teacherUid) &&
                String(this.lastRawSnapshot.sid) === String(sid)) {
                return this.lastRawSnapshot.data || {};
            }
            const fallbackMap = {};
            if (Array.isArray(this.currentData)) {
                this.currentData.forEach((item, idx) => {
                    if (!item || typeof item !== 'object') return;
                    const key = item.id || `rec_${idx}`;
                    const clone = { ...item };
                    delete clone.id;
                    fallbackMap[key] = clone;
                });
            }
            return fallbackMap;
        },

        writeTeacherHandoffSnapshot(teacherUid, sid) {
            if (!teacherUid || !sid) return false;
            try {
                const payload = {
                    uid: String(teacherUid),
                    sid: String(sid),
                    data: this.getSnapshotMapForHandoff(teacherUid, sid),
                    savedAt: Date.now()
                };
                localStorage.setItem(`veli_teacher_handoff_${teacherUid}_${sid}`, JSON.stringify(payload));
                return true;
            } catch (err) {
                console.warn('[SoruTakip] Öğretmen veri aktarım köprüsü yazılamadı:', err);
                return false;
            }
        },

        buildTeacherDirectUrl(baseLink) {
            if (!baseLink) return '';
            try {
                const urlObj = new URL(baseLink, window.location.href);
                urlObj.searchParams.set('view', 'teacher');
                urlObj.searchParams.set('v', '11');
                return urlObj.toString();
            } catch (_) {
                const sep = baseLink.includes('?') ? '&' : '?';
                return `${baseLink}${sep}view=teacher&v=11`;
            }
        },

        openDirectForm() {
            const link = this.linkOutput?.value;
            if (link) {
                const teacherUid = this.getEffectiveTeacherUid();
                const activeSid = String(this.studentSelect ? this.studentSelect.value : '');
                if (teacherUid && activeSid) {
                    this.writeTeacherHandoffSnapshot(teacherUid, activeSid);
                }
                const directUrl = this.buildTeacherDirectUrl(link);
                const popup = window.open(directUrl, '_blank');
                if (popup) this._lastOpenedFormWin = popup;
            } else {
                alert('Lütfen önce bir öğrenci seçiniz veya A4 formundan karekod okutunuz.');
            }
        },

        // ─────────────────────────────────────────────
        // SINIF LİSTESİ DROPDOWN
        // ─────────────────────────────────────────────
        populateClassDropdown() {
            if (!this.classSelect || typeof studentData === 'undefined') return;
            const currentSelection = this.classSelect.value;
            const classes = Array.from(new Set(studentData.map(s => s.sinif).filter(Boolean))).sort();
            
            this.classSelect.innerHTML = '<option value="">Tüm Sınıflar</option>';
            classes.forEach(c => {
                const opt = document.createElement('option');
                opt.value = c;
                opt.textContent = c;
                this.classSelect.appendChild(opt);
            });
            if (currentSelection && classes.includes(currentSelection)) {
                this.classSelect.value = currentSelection;
            }
        },

        // ─────────────────────────────────────────────
        // ÖĞRENCİ LİSTESİ DROPDOWN
        // ─────────────────────────────────────────────
        populateStudentDropdown() {
            if (!this.studentSelect || typeof studentData === 'undefined') return;
            const currentSelection = this.studentSelect.value;
            const selectedClass = this.classSelect ? this.classSelect.value : '';

            const defaultLabel = selectedClass ? '-- Tüm Sınıf (Toplu Form) --' : 'Öğrenci Seçiniz...';
            this.studentSelect.innerHTML = `<option value="">${defaultLabel}</option>`;
            
            const norm = s => String(s || '').replace(/[\/_-]/g, '').trim().toUpperCase();
            let filtered = studentData;
            if (selectedClass) {
                filtered = studentData.filter(s => s.sinif === selectedClass || norm(s.sinif) === norm(selectedClass));
            }

            filtered.slice().sort((a, b) => (parseInt(a.no) || 0) - (parseInt(b.no) || 0)).forEach(s => {
                const opt = document.createElement('option');
                opt.value = s.no;
                opt.textContent = `${s.no} - ${s.adSoyad}${selectedClass ? '' : ' (' + (s.sinif || '') + ')'}`;
                this.studentSelect.appendChild(opt);
            });

            // Varsa eski seçimi geri yükle
            if (currentSelection && Array.from(this.studentSelect.options).some(o => o.value === currentSelection)) {
                this.studentSelect.value = currentSelection;
            }
        },

        // ─────────────────────────────────────────────
        // KURAL 1 — WhatsApp Link Üretici
        // ─────────────────────────────────────────────
        generateLink(sid) {
            const teacherUid = this.getEffectiveTeacherUid();
            if (!teacherUid) return;
            
            let baseUrl = "https://mraokul-hub.github.io/ProjeTabanliDers";
            if (window.location.origin && window.location.origin.startsWith('http')) {
                baseUrl = window.location.origin + window.location.pathname.substring(0, window.location.pathname.lastIndexOf('/'));
            }
            
            const selectedClass = this.classSelect ? this.classSelect.value : '';
            const normCls = c => String(c || '').replace(/[\/_-]/g, '').trim().toUpperCase();
            let student = null;
            if (typeof studentData !== 'undefined') {
                if (selectedClass) {
                    student = studentData.find(s => String(s.no) === String(sid) && normCls(s.sinif) === normCls(selectedClass));
                }
                if (!student) {
                    student = studentData.find(s => String(s.no) === String(sid));
                }
            }
            const sname   = student ? student.adSoyad : '';
            const start   = this.startDateInput?.value || '';
            const end     = this.endDateInput?.value || '';
            const week    = this.currentWeekNo || 1;
            const ders    = this.dersSelect?.value || '';

            let link = `${baseUrl}/veli-form.html?uid=${encodeURIComponent(teacherUid)}&sid=${encodeURIComponent(sid)}&sname=${encodeURIComponent(sname)}`;
            if (start && end) {
                link += `&start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}&week=${encodeURIComponent(week)}`;
            }
            if (ders) {
                link += `&ders=${encodeURIComponent(ders)}`;
            }
            if (this.linkOutput) this.linkOutput.value = link;

            if (this.linkStatus) {
                this.linkStatus.textContent = ders ? `● ${ders} (21 Gün Kilitli)` : '● Tarih Kilitli';
            }
        },

        // ─────────────────────────────────────────────
        // ÖZET LİSTE & DETAY GÖRÜNÜMÜ MOTORU
        // ─────────────────────────────────────────────
        getAllStudentsList() {
            if (Array.isArray(window.studentData) && window.studentData.length > 0) return window.studentData;
            if (typeof studentData !== 'undefined' && Array.isArray(studentData)) return studentData;
            return Array.isArray(window.studentData) ? window.studentData : [];
        },

        normalizeSubjectKey(raw) {
            const s = String(raw || '').trim().toLocaleLowerCase('tr-TR');
            if (!s) return '';
            if (s === 'matematik' || s.startsWith('mat')) return 'matematik';
            if (s === 'türkçe' || s === 'turkce' || s.startsWith('türk') || s.startsWith('turk')) return 'turkce';
            if (s === 'fen' || s.startsWith('fen')) return 'fen';
            if (s === 'sosyal' || s.startsWith('sosyal')) return 'sosyal';
            if (s === 'ingilizce' || s === 'ing' || s.startsWith('ing')) return 'ingilizce';
            if (s === 'din' || s.startsWith('din')) return 'din';
            if (s === 'inkilap' || s.includes('inkılap') || s.includes('inkilap')) return 'inkilap';
            return s;
        },

        parseEntryDateISO(entry) {
            const raw = String((entry && (entry.gunTarihi || entry.tarih)) || '').trim();
            if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
            const tr = raw.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);
            if (tr) return `${tr[3]}-${tr[2].padStart(2, '0')}-${tr[1].padStart(2, '0')}`;
            if (entry && Number(entry.timestamp) > 0) {
                const d = new Date(Number(entry.timestamp));
                if (!isNaN(d.getTime())) {
                    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                }
            }
            return '';
        },

        formatShortDateTR(iso) {
            if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return '—';
            const [y, m, d] = iso.slice(0, 10).split('-');
            return `${d}.${m}.${y}`;
        },

        daysAgoFromISO(iso) {
            if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return null;
            const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
            const target = new Date(y, m - 1, d);
            const now = new Date();
            const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            return Math.round((today.getTime() - target.getTime()) / 86400000);
        },

        setViewMode(mode, sid = '') {
            this.viewMode = (mode === 'detail') ? 'detail' : 'overview';
            const isDetail = this.viewMode === 'detail';
            if (this.overviewView) this.overviewView.style.display = isDetail ? 'none' : 'block';
            if (this.detailView) this.detailView.style.display = isDetail ? 'block' : 'none';
            if (this.analyticsPanel) this.analyticsPanel.style.display = isDetail ? 'block' : 'none';

            if (isDetail && sid) {
                this.updateDetailHeader(sid, null);
            }
        },

        updateDetailHeader(sid, stats) {
            if (!this.detailStudentTitle && !this.detailStudentMeta) return;
            const students = this.getAllStudentsList();
            const selectedClass = this.classSelect ? this.classSelect.value : '';
            const normCls = c => String(c || '').replace(/[\/_\-\s]/g, '').trim().toUpperCase();
            let student = null;
            if (selectedClass) {
                student = students.find(s => s && String(s.no) === String(sid) && normCls(s.sinif) === normCls(selectedClass));
            }
            if (!student) {
                student = students.find(s => s && String(s.no) === String(sid));
            }
            if (this.detailStudentTitle) {
                this.detailStudentTitle.textContent = student
                    ? `${student.no} - ${student.adSoyad}${student.sinif ? ' (' + student.sinif + ')' : ''}`
                    : `Öğrenci No: ${sid}`;
            }
            if (this.detailStudentMeta) {
                if (stats && stats.entryCount > 0) {
                    const accStr = stats.acc !== null ? ` · %${stats.acc} başarı` : '';
                    this.detailStudentMeta.textContent = `${stats.entryCount} kayıt · ${stats.total} toplam soru (${stats.dogru}D / ${stats.yanlis}Y / ${stats.bos}B)${accStr}`;
                } else {
                    const ders = this.dersSelect?.value || 'Tüm Dersler';
                    this.detailStudentMeta.textContent = `Seçili ders filtresi: ${ders}`;
                }
            }
        },

        async onTabOpen() {
            this.populateClassDropdown();
            this.populateStudentDropdown();
            const sid = this.studentSelect ? this.studentSelect.value : '';
            if (sid) {
                this.setViewMode('detail', sid);
                return;
            }
            this.setViewMode('overview');
            this.renderOverviewList();
            const fetched = await this.loadOverviewData(false);
            if (fetched || this.viewMode === 'overview') {
                this.renderOverviewList();
            }
        },

        async loadOverviewData(force = false) {
            const teacherUid = this.getEffectiveTeacherUid();
            if (!teacherUid) return false;
            const db = window.db || ((typeof firebase !== 'undefined' && firebase.database) ? firebase.database() : null);
            if (!db) return false;

            const fresh = (this.overviewCache.uid === String(teacherUid)) && (Date.now() - this.overviewCache.fetchedAt < 90000);
            if (!force && fresh) return false;
            if (this.overviewCache.loading) return false;

            this.overviewCache.loading = true;
            if (this.overviewTableBody && (!fresh || force)) {
                this.overviewTableBody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:24px; color:var(--text-muted);"><i class="fas fa-spinner fa-spin"></i> Soru takip listesi yükleniyor...</td></tr>';
            }

            try {
                const snap = await db.ref(`soru_takip_forms/${teacherUid}`).once('value');
                this.overviewCache.uid = String(teacherUid);
                this.overviewCache.byStudent = (snap && snap.exists() && snap.val()) ? snap.val() : {};
                this.overviewCache.fetchedAt = Date.now();
                return true;
            } catch (err) {
                console.warn('[SoruTakip] Özet liste buluttan okunamadı:', err && err.message ? err.message : err);
                return false;
            } finally {
                this.overviewCache.loading = false;
            }
        },

        async refreshOverview() {
            await this.loadOverviewData(true);
            this.renderOverviewList();
        },

        resetOverviewCache() {
            this.overviewCache = { uid: '', fetchedAt: 0, loading: false, byStudent: {} };
            this.backToOverview(false);
        },

        setOverviewScope(scope) {
            if (!['period', '30d', 'all'].includes(scope)) return;
            this.overviewScope = scope;
            this.renderOverviewList();
        },

        setOverviewSearch(val) {
            this.overviewSearch = String(val || '');
            this.renderOverviewList();
        },

        setOverviewSort(val) {
            this.overviewSort = val || 'total';
            this.renderOverviewList();
        },

        setOverviewIncludeEmpty(flag) {
            this.overviewIncludeEmpty = Boolean(flag);
            this.renderOverviewList();
        },

        computeStudentOverviewStats(rawStudentMap, opts = {}) {
            const empty = {
                total: 0, dogru: 0, yanlis: 0, bos: 0, acc: null,
                activeDays: 0, entryCount: 0, ogrSoru: 0, fotoCount: 0, ynCount: 0,
                latestDateIso: '', daysSinceLast: null, allTimeTotal: 0
            };
            if (!rawStudentMap || typeof rawStudentMap !== 'object') return empty;

            const { cleanMap } = this.dedupeHaftalik7Data(rawStudentMap);
            if (!cleanMap || typeof cleanMap !== 'object') return empty;

            const scope = opts.scope || 'period';
            const startDate = opts.startDate || '';
            const endDate = opts.endDate || '';
            const targetDersKey = this.normalizeSubjectKey(opts.ders || '');

            const cutoff30 = Date.now() - (30 * 86400000);
            const activeDaysSet = new Set();
            let total = 0, dogru = 0, yanlis = 0, bos = 0;
            let entryCount = 0, ogrSoru = 0, fotoCount = 0, ynCount = 0;
            let latestDateIso = '';
            let allTimeTotal = 0;

            Object.values(cleanMap).forEach(entry => {
                if (!entry || typeof entry !== 'object') return;
                const dayIso = this.parseEntryDateISO(entry);
                let inScope = true;
                if (scope === 'period') {
                    if (!dayIso) inScope = false;
                    else {
                        if (startDate && dayIso < startDate) inScope = false;
                        if (endDate && dayIso > endDate) inScope = false;
                    }
                } else if (scope === '30d') {
                    let ms = Number(entry.timestamp) || 0;
                    if (dayIso) {
                        const [y, m, d] = dayIso.split('-').map(Number);
                        ms = new Date(y, m - 1, d).getTime();
                    }
                    inScope = ms >= cutoff30;
                }

                let eTotal = 0, eD = 0, eY = 0, eB = 0, eOgr = 0, eYn = 0;
                if (entry.mod === 'haftalik7' || entry.mod === 'haftalik5') {
                    const parsed = this.parseHaftalikDersler(entry);
                    parsed.items.forEach(it => {
                        const itemKey = this.normalizeSubjectKey(it.key || it.label);
                        if (targetDersKey && itemKey !== targetDersKey) return;
                        eTotal += it.total;
                        eD += it.d;
                        eY += it.y;
                        eB += it.b;
                        eOgr += (it.ogrSoru || 0);
                        if (it.soruTipi === 'yeni-nesil' || it.soruTipi === 'karisik') eYn += it.total;
                    });
                    if (!targetDersKey && eOgr === 0 && parsed.toplamOgrSoru > 0) {
                        eOgr = parsed.toplamOgrSoru;
                    }
                } else {
                    const entryKey = this.normalizeSubjectKey(entry.ders);
                    if (targetDersKey && entryKey !== targetDersKey) return;
                    eD = Math.max(0, parseInt(entry.dogru, 10) || 0);
                    eY = Math.max(0, parseInt(entry.yanlis, 10) || 0);
                    eB = Math.max(0, parseInt(entry.bos, 10) || 0);
                    eTotal = eD + eY + eB;
                    eOgr = Math.max(0, parseInt(entry.ogrSoru, 10) || 0);
                    if (entry.soruTipi === 'yeni-nesil' || entry.soruTipi === 'karisik') eYn = eTotal;
                }

                const hasRecord = eTotal > 0 || eOgr > 0 || Boolean(entry.fotoBase64);
                if (!hasRecord) return;

                allTimeTotal += eTotal;
                if (!inScope) return;

                total += eTotal;
                dogru += eD;
                yanlis += eY;
                bos += eB;
                ogrSoru += eOgr;
                ynCount += eYn;
                entryCount++;
                if (entry.fotoBase64) fotoCount++;
                if (dayIso) {
                    activeDaysSet.add(dayIso);
                    if (!latestDateIso || dayIso > latestDateIso) latestDateIso = dayIso;
                }
            });

            const denom = dogru + yanlis;
            const acc = denom > 0 ? Math.round((dogru / denom) * 100) : null;
            return {
                total, dogru, yanlis, bos, acc,
                activeDays: activeDaysSet.size,
                entryCount, ogrSoru, fotoCount, ynCount,
                latestDateIso,
                daysSinceLast: this.daysAgoFromISO(latestDateIso),
                allTimeTotal
            };
        },

        renderOverviewList() {
            if (!this.overviewTableBody) return;

            const escFn = (typeof window.escapeHTML === 'function')
                ? window.escapeHTML
                : (s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'));

            const selectedClass = this.classSelect ? this.classSelect.value : '';
            const selectedDers  = this.dersSelect ? this.dersSelect.value : '';
            const startDate     = this.startDateInput ? this.startDateInput.value : '';
            const endDate       = this.endDateInput ? this.endDateInput.value : '';
            const normCls = c => String(c || '').replace(/[\/_\-\s]/g, '').trim().toUpperCase();

            // Kapsam hap butonlarını aktif hale getir
            if (this.overviewScopePills && typeof this.overviewScopePills.querySelectorAll === 'function') {
                this.overviewScopePills.querySelectorAll('button[data-scope]').forEach(btn => {
                    const active = btn.getAttribute('data-scope') === this.overviewScope;
                    btn.style.background = active ? 'var(--primary)' : 'transparent';
                    btn.style.color = active ? '#fff' : 'var(--text-muted)';
                });
            }

            // Aktif filtre özet rozeti
            if (this.overviewActiveFilters) {
                const clsTxt = selectedClass || 'Tüm Sınıflar';
                const dersTxt = selectedDers || 'Tüm Dersler';
                const scopeTxt = this.overviewScope === 'period'
                    ? `${this.formatShortDateTR(startDate)} – ${this.formatShortDateTR(endDate)}`
                    : (this.overviewScope === '30d' ? 'Son 30 Gün' : 'Tüm Kayıtlar');
                this.overviewActiveFilters.textContent = `• ${clsTxt} · ${dersTxt} · ${scopeTxt}`;
            }

            const allStudents = this.getAllStudentsList();
            const byStudent = (this.overviewCache && this.overviewCache.byStudent && typeof this.overviewCache.byStudent === 'object')
                ? this.overviewCache.byStudent
                : {};

            // Öğrenci havuzu (sınıf filtresine göre)
            const seenSids = new Set();
            const candidates = [];
            allStudents.forEach(s => {
                if (!s || !s.no) return;
                if (selectedClass && normCls(s.sinif) !== normCls(selectedClass)) return;
                const sid = String(s.no).trim();
                seenSids.add(sid);
                candidates.push({ sid, no: sid, adSoyad: s.adSoyad || `Öğrenci ${sid}`, sinif: s.sinif || '' });
            });

            // Sınıf filtresi yoksa, studentData'da silinmiş/bulunmayan ancak soru kaydı olan öğrencileri de koru
            if (!selectedClass) {
                Object.keys(byStudent).forEach(rawSid => {
                    const sid = String(rawSid).trim();
                    if (!sid || seenSids.has(sid)) return;
                    const firstRec = byStudent[rawSid] && typeof byStudent[rawSid] === 'object'
                        ? Object.values(byStudent[rawSid]).find(x => x && (x.ogrenciAdi || x.sname || x.adSoyad))
                        : null;
                    candidates.push({
                        sid,
                        no: sid,
                        adSoyad: (firstRec && (firstRec.ogrenciAdi || firstRec.sname || firstRec.adSoyad)) || `Öğrenci #${sid}`,
                        sinif: (firstRec && firstRec.sinif) || '—'
                    });
                });
            }

            const filterOpts = {
                scope: this.overviewScope,
                startDate,
                endDate,
                ders: selectedDers
            };

            const computed = candidates.map(c => ({
                ...c,
                stats: this.computeStudentOverviewStats(byStudent[c.sid], filterOpts)
            }));

            const trackedInScope = computed.filter(r => r.stats.total > 0 || r.stats.entryCount > 0);
            const otherPeriodTrackedCount = computed.filter(r => r.stats.allTimeTotal > 0).length;

            // Seçili dönemde kayıt yok ama başka dönemlerde kayıt varsa akıllı geçiş çubuğu
            if (this.overviewPeriodBanner) {
                if (this.overviewScope === 'period' && trackedInScope.length === 0 && otherPeriodTrackedCount > 0) {
                    this.overviewPeriodBanner.style.display = 'block';
                    this.overviewPeriodBanner.innerHTML = `
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; padding:10px 14px; border-radius:9px; background:rgba(245,158,11,0.1); border:1px solid rgba(245,158,11,0.35); font-size:12.5px;">
                            <div>
                                <strong>ℹ️ Seçili dönemde (${escFn(this.formatShortDateTR(startDate))} – ${escFn(this.formatShortDateTR(endDate))}) henüz giriş yok.</strong>
                                Diğer dönemlerde takibi yapılan <strong>${otherPeriodTrackedCount} öğrenci</strong> bulundu.
                            </div>
                            <div style="display:flex; gap:6px;">
                                <button type="button" class="btn" onclick="window.SoruTakipUI.setOverviewScope('30d')" style="padding:5px 10px; font-size:11.5px; background:#d97706; color:#fff; border-radius:6px; font-weight:700; cursor:pointer;">🗓️ Son 30 Günü Göster</button>
                                <button type="button" class="btn" onclick="window.SoruTakipUI.setOverviewScope('all')" style="padding:5px 10px; font-size:11.5px; background:var(--primary); color:#fff; border-radius:6px; font-weight:700; cursor:pointer;">♾️ Tüm Kayıtları Göster</button>
                            </div>
                        </div>`;
                } else {
                    this.overviewPeriodBanner.style.display = 'none';
                    this.overviewPeriodBanner.innerHTML = '';
                }
            }

            // Arama + Kayıtsızlar filtresi
            const q = this.overviewSearch.trim().toLocaleLowerCase('tr-TR');
            let rows = this.overviewIncludeEmpty ? computed.slice() : trackedInScope.slice();
            if (q) {
                rows = rows.filter(r =>
                    String(r.no).toLocaleLowerCase('tr-TR').includes(q) ||
                    String(r.adSoyad).toLocaleLowerCase('tr-TR').includes(q) ||
                    String(r.sinif).toLocaleLowerCase('tr-TR').includes(q)
                );
            }

            // Sıralama
            rows.sort((a, b) => {
                if (this.overviewSort === 'recent') {
                    if (b.stats.latestDateIso !== a.stats.latestDateIso) return b.stats.latestDateIso.localeCompare(a.stats.latestDateIso);
                    return b.stats.total - a.stats.total;
                }
                if (this.overviewSort === 'acc') {
                    const aAcc = a.stats.acc === null ? -1 : a.stats.acc;
                    const bAcc = b.stats.acc === null ? -1 : b.stats.acc;
                    if (bAcc !== aAcc) return bAcc - aAcc;
                    return b.stats.total - a.stats.total;
                }
                if (this.overviewSort === 'no') {
                    return (parseInt(a.no, 10) || 0) - (parseInt(b.no, 10) || 0);
                }
                // default: 'total'
                if (b.stats.total !== a.stats.total) return b.stats.total - a.stats.total;
                return (parseInt(a.no, 10) || 0) - (parseInt(b.no, 10) || 0);
            });

            // 4 KPI Kartı (kapsamdaki takipli öğrenciler üzerinden)
            const kpiSource = trackedInScope;
            const kpiTotalQ = kpiSource.reduce((s, r) => s + r.stats.total, 0);
            const kpiD      = kpiSource.reduce((s, r) => s + r.stats.dogru, 0);
            const kpiY      = kpiSource.reduce((s, r) => s + r.stats.yanlis, 0);
            const kpiB      = kpiSource.reduce((s, r) => s + r.stats.bos, 0);
            const kpiAcc    = (kpiD + kpiY) > 0 ? Math.round((kpiD / (kpiD + kpiY)) * 100) : null;
            const kpiOgr    = kpiSource.reduce((s, r) => s + r.stats.ogrSoru, 0);
            const kpiFoto   = kpiSource.reduce((s, r) => s + r.stats.fotoCount, 0);

            if (this.overviewKpiBar) {
                this.overviewKpiBar.innerHTML = `
                    <div class="form-box" style="margin:0; padding:10px 12px; border-left:4px solid #4f46e5;">
                        <div style="font-size:11px; color:var(--text-muted); font-weight:700;">👥 TAKİPLİ ÖĞRENCİ</div>
                        <div style="font-size:20px; font-weight:800; color:var(--text-main); margin-top:2px;">${trackedInScope.length} <span style="font-size:12px; font-weight:600; color:var(--text-muted);">/ ${candidates.length}</span></div>
                    </div>
                    <div class="form-box" style="margin:0; padding:10px 12px; border-left:4px solid #10b981;">
                        <div style="font-size:11px; color:var(--text-muted); font-weight:700;">📝 TOPLAM SORU</div>
                        <div style="font-size:20px; font-weight:800; color:#059669; margin-top:2px;">${kpiTotalQ.toLocaleString('tr-TR')}</div>
                        <div style="font-size:10.5px; color:var(--text-muted);">${kpiD}D · ${kpiY}Y · ${kpiB}B</div>
                    </div>
                    <div class="form-box" style="margin:0; padding:10px 12px; border-left:4px solid #0284c7;">
                        <div style="font-size:11px; color:var(--text-muted); font-weight:700;">🎯 ORTALAMA BAŞARI</div>
                        <div style="font-size:20px; font-weight:800; color:#0284c7; margin-top:2px;">${kpiAcc !== null ? '%' + kpiAcc : '—'}</div>
                        <div style="font-size:10.5px; color:var(--text-muted);">Doğru / (Doğru+Yanlış)</div>
                    </div>
                    <div class="form-box" style="margin:0; padding:10px 12px; border-left:4px solid #f97316;">
                        <div style="font-size:11px; color:var(--text-muted); font-weight:700;">🙋 ÖĞR. SORU / 📷 FOTO</div>
                        <div style="font-size:20px; font-weight:800; color:#ea580c; margin-top:2px;">${kpiOgr} <span style="font-size:13px; color:var(--text-muted);">· 📷 ${kpiFoto}</span></div>
                    </div>
                `;
            }

            // Tablo satırları
            if (rows.length === 0) {
                const msg = (this.overviewScope === 'period' && otherPeriodTrackedCount > 0)
                    ? 'Seçili dönemde veri girişi olan öğrenci yok. Yukarıdaki butonlardan Son 30 Gün veya Tüm Kayıtlar görünümüne geçebilirsiniz.'
                    : 'Seçili kriterlere uygun soru çözümü takip kaydı bulunamadı.';
                this.overviewTableBody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:26px; color:var(--text-muted);">${msg}</td></tr>`;
                return;
            }

            this.overviewTableBody.innerHTML = rows.map(r => {
                const st = r.stats;
                const safeSidAttr = String(r.sid).replace(/['"\\]/g, '');
                const hasData = st.total > 0 || st.entryCount > 0;

                let recencyBadge = '<span style="color:var(--text-muted);">—</span>';
                if (st.latestDateIso) {
                    const days = st.daysSinceLast;
                    let pill = '';
                    if (days === 0) pill = '<span style="background:rgba(16,185,129,0.14); color:#059669; padding:1px 6px; border-radius:10px; font-size:10px; font-weight:700; margin-left:4px;">Bugün</span>';
                    else if (days !== null && days > 0 && days <= 7) pill = `<span style="background:rgba(59,130,246,0.12); color:#2563eb; padding:1px 6px; border-radius:10px; font-size:10px; font-weight:700; margin-left:4px;">${days}g önce</span>`;
                    else if (days !== null && days >= 14) pill = `<span style="background:rgba(239,68,68,0.12); color:#dc2626; padding:1px 6px; border-radius:10px; font-size:10px; font-weight:700; margin-left:4px;">${days}g</span>`;
                    recencyBadge = `<span style="font-weight:600; font-size:12px;">${escFn(this.formatShortDateTR(st.latestDateIso))}</span>${pill}`;
                }

                let accBadge = '<span style="color:var(--text-muted);">—</span>';
                if (st.acc !== null) {
                    const accColor = st.acc >= 80 ? '#059669' : (st.acc >= 60 ? '#2563eb' : '#dc2626');
                    const accBg    = st.acc >= 80 ? 'rgba(16,185,129,0.12)' : (st.acc >= 60 ? 'rgba(37,99,235,0.12)' : 'rgba(239,68,68,0.12)');
                    accBadge = `<span style="background:${accBg}; color:${accColor}; padding:3px 8px; border-radius:12px; font-weight:800; font-size:12px;">%${st.acc}</span>`;
                }

                const ynPct = st.total > 0 && st.ynCount > 0 ? Math.round((st.ynCount / st.total) * 100) : 0;
                const dybCell = hasData
                    ? `<span style="color:#10b981;font-weight:700;">${st.dogru}D</span> · <span style="color:#ef4444;font-weight:700;">${st.yanlis}Y</span> · <span style="color:#6b7280;font-weight:700;">${st.bos}B</span>`
                    : '<span style="color:var(--text-muted); font-size:11.5px;">Kayıt Yok</span>';

                return `
                    <tr onclick="window.SoruTakipUI.selectStudentFromOverview('${safeSidAttr}')" style="cursor:pointer;" title="Soru çözüm ayrıntılarını görüntülemek için tıklayın">
                        <td>
                            <div style="font-weight:700; color:var(--text-main);">${escFn(r.no)} - ${escFn(r.adSoyad)}</div>
                            <div style="font-size:11px; color:var(--text-muted);">${escFn(r.sinif || '—')}</div>
                        </td>
                        <td>${recencyBadge}</td>
                        <td style="font-size:12px; color:var(--text-main);">${hasData ? `<strong>${st.activeDays}</strong> gün <span style="color:var(--text-muted);">(${st.entryCount} kayıt)</span>` : '—'}</td>
                        <td>
                            <strong style="font-size:14px; color:var(--primary);">${st.total}</strong>
                            ${ynPct > 0 ? `<div style="font-size:10.5px; color:#7c3aed; font-weight:700;">🧠 %${ynPct} YN/Karışık</div>` : ''}
                        </td>
                        <td style="font-size:12px; white-space:nowrap;">${dybCell}</td>
                        <td>${accBadge}</td>
                        <td style="text-align:center;">${st.ogrSoru > 0 ? `<span style="color:#ea580c; font-weight:800;">🙋 ${st.ogrSoru}</span>` : '—'}</td>
                        <td style="text-align:center; white-space:nowrap;" onclick="event.stopPropagation()">
                            <button type="button" class="btn" onclick="window.SoruTakipUI.selectStudentFromOverview('${safeSidAttr}')"
                                style="padding:5px 10px; font-size:11.5px; background:var(--primary); color:#fff; border-radius:6px; font-weight:700; cursor:pointer; margin-right:4px;">
                                Detay →
                            </button>
                            <button type="button" class="btn" onclick="window.SoruTakipUI.openDirectFormForStudent('${safeSidAttr}')"
                                style="padding:5px 8px; font-size:11.5px; background:#059669; color:#fff; border-radius:6px; cursor:pointer;" title="Öğrencinin formunu yeni sekmede aç">
                                <i class="fas fa-external-link-alt"></i>
                            </button>
                        </td>
                    </tr>`;
            }).join('');
        },

        selectStudentFromOverview(sid) {
            const targetSid = String(sid || '').trim();
            if (!targetSid) return;
            if (this.studentSelect) {
                const hasOpt = Array.from(this.studentSelect.options || []).some(o => String(o.value) === targetSid);
                if (!hasOpt) {
                    if (this.classSelect) this.classSelect.value = '';
                    this.populateStudentDropdown();
                }
                this.studentSelect.value = targetSid;
            }
            this.generateLink(targetSid);
            this.loadStudentData(targetSid);
        },

        openDirectFormForStudent(sid) {
            const targetSid = String(sid || '').trim();
            if (!targetSid) return;
            this.selectStudentFromOverview(targetSid);
            const teacherUid = this.getEffectiveTeacherUid();
            if (teacherUid && this.overviewCache && this.overviewCache.byStudent && this.overviewCache.byStudent[targetSid]) {
                this.lastRawSnapshot = {
                    uid: String(teacherUid),
                    sid: targetSid,
                    data: this.overviewCache.byStudent[targetSid],
                    ts: Date.now()
                };
            }
            this.openDirectForm();
        },

        backToOverview(triggerRender = true) {
            if (this.activeListener) {
                try { this.activeListener.off(); } catch (_) {}
                this.activeListener = null;
            }
            this.lastRawSnapshot = null;
            this.currentData = [];
            if (this.studentSelect) this.studentSelect.value = '';
            if (this.linkOutput) this.linkOutput.value = '';
            if (this.aiResultBox) {
                this.aiResultBox.style.display = 'none';
                this.aiResultBox.innerHTML = '';
            }
            this.destroyCharts();
            this.setViewMode('overview');
            if (triggerRender) this.renderOverviewList();
        },

        // ─────────────────────────────────────────────
        // FİREBASE REAL-TIME DİNLEYİCİ
        // ─────────────────────────────────────────────
        loadStudentData(sid) {
            const teacherUid = this.getEffectiveTeacherUid();
            this.setViewMode('detail', sid);
            if (!teacherUid) return;

            // Önceki dinleyiciyi kapat
            if (this.activeListener) {
                this.activeListener.off();
                this.activeListener = null;
            }
            this.lastRawSnapshot = null;

            if (this.tableBody) {
                this.tableBody.innerHTML = '<tr><td colspan="10">Yükleniyor...</td></tr>';
            }

            // Yeni veri yolunu dinle — güvenli ortak havuz (database.rules.json ile korunur)
            this.activeListener = firebase.database().ref(`soru_takip_forms/${teacherUid}/${sid}`);
            this.activeListener.on('value', (snapshot) => {
                const rawData = snapshot.val();
                this.lastRawSnapshot = {
                    uid: String(teacherUid),
                    sid: String(sid),
                    data: rawData || null,
                    ts: Date.now()
                };
                if (this.overviewCache && this.overviewCache.uid === String(teacherUid)) {
                    if (rawData) this.overviewCache.byStudent[String(sid)] = rawData;
                    else delete this.overviewCache.byStudent[String(sid)];
                }
                if (this._lastOpenedFormWin && !this._lastOpenedFormWin.closed) {
                    try {
                        this._lastOpenedFormWin.postMessage({
                            type: 'VELI_FORM_TEACHER_DATA',
                            uid: String(teacherUid),
                            sid: String(sid),
                            data: rawData || {}
                        }, '*');
                    } catch (_) {}
                }
                const { cleanMap } = this.dedupeHaftalik7Data(rawData);
                const detailStats = this.computeStudentOverviewStats(rawData, { scope: 'all' });
                this.updateDetailHeader(sid, detailStats);
                this.renderTable(cleanMap);
                this.renderCharts(cleanMap);   // Kural 3: Grafikleri güncelle
                this.processUnawardedXP(rawData, sid); // FAZ 1: Otomatik XP Kazanımı & Revizyon Konsolidasyonu
            });
        },

        // ─────────────────────────────────────────────
        // FAZ 1: Oyunlaştırma ve XP Entegrasyonu
        // ─────────────────────────────────────────────
        async processUnawardedXP(data, sid) {
            const teacherUid = this.getEffectiveTeacherUid();
            if (!data || !teacherUid || !window.studentData || typeof window.saveData !== 'function') return;
            const updates = {};
            let totalDeltaXp = 0;

            const { revisionGroups } = this.dedupeHaftalik7Data(data);

            // 1. 7 Günlük (haftalik7) kayıtları ve varsa revizyon düğümleri için XP delta + kanonik birleştirme
            revisionGroups.forEach(grp => {
                const winnerEntry = grp.winner.entry;
                const parsed = this.parseHaftalikDersler(winnerEntry);
                let targetXp = 0;
                if (parsed.items.length > 0 && parsed.hasBreakdown) {
                    parsed.items.forEach(it => {
                        let dersXp = (it.d * 3) + (it.y * 1);
                        if (it.soruTipi === 'yeni-nesil' || it.soruTipi === 'karisik') {
                            dersXp += Math.floor(dersXp * 0.5);
                        }
                        targetXp += dersXp;
                    });
                } else {
                    targetXp = (parsed.toplamDogru * 3) + (parsed.toplamYanlis * 1);
                }

                const prevGroupAwarded = grp.all.reduce((sum, item) => {
                    const val = item.entry && item.entry.awardedXp !== undefined && item.entry.awardedXp !== null
                        ? (parseInt(item.entry.awardedXp, 10) || 0)
                        : 0;
                    return sum + val;
                }, 0);
                const delta = targetXp - prevGroupAwarded;

                const hasExtraRevisions = grp.all.length > 1 || grp.winner.key !== grp.canonicalKey;
                if (hasExtraRevisions) {
                    const consolidated = { ...winnerEntry, awardedXp: targetXp, xpAdded: true };
                    delete consolidated.replacesId;
                    delete consolidated.revisionTs;
                    updates[`soru_takip_forms/${teacherUid}/${sid}/${grp.canonicalKey}`] = consolidated;
                    grp.all.forEach(item => {
                        if (item.key !== grp.canonicalKey) {
                            updates[`soru_takip_forms/${teacherUid}/${sid}/${item.key}`] = null;
                        }
                    });
                    totalDeltaXp += delta;
                } else if (delta !== 0 || !winnerEntry.xpAdded || winnerEntry.awardedXp === undefined) {
                    totalDeltaXp += delta;
                    updates[`soru_takip_forms/${teacherUid}/${sid}/${grp.winner.key}/awardedXp`] = targetXp;
                    updates[`soru_takip_forms/${teacherUid}/${sid}/${grp.winner.key}/xpAdded`] = true;
                }
            });

            // 2. Tekli / Fotoğraflı / OMR kayıtları
            Object.entries(data).forEach(([key, entry]) => {
                if (!entry || entry.mod === 'haftalik5' || entry.mod === 'haftalik7') return;

                if (!entry.xpAdded) {
                    const dogru = parseInt(entry.dogru) || 0;
                    const yanlis = parseInt(entry.yanlis) || 0;
                    
                    // Pedagojik Güncelleme (Growth Mindset): 
                    // - Yanlışlardan puan düşülmez (hata yapma korkusunu yenmek için).
                    // - Doğru için +3 XP
                    // - Yanlış (deneme/çaba) için +1 XP
                    // - Yeni nesil (LGS) testi çözüldüyse ekstra %50 XP bonusu.
                    let earned = (dogru * 3) + (yanlis * 1);
                    
                    if (entry.soruTipi === 'yeni-nesil' || entry.soruTipi === 'karisik') {
                        earned += Math.floor(earned * 0.5); // Zorluk bonusu
                    }

                    if (earned > 0) {
                        totalDeltaXp += earned;
                    }
                    // Formun XP'si işlendi olarak işaretle
                    updates[`soru_takip_forms/${teacherUid}/${sid}/${key}/xpAdded`] = true;
                }
            });

            if (Object.keys(updates).length > 0) {
                const student = window.studentData.find(s => String(s.no) === String(sid));
                if (student && totalDeltaXp !== 0) {
                    student.xp = Math.max(0, (parseInt(student.xp) || 0) + Math.trunc(totalDeltaXp));
                    window.saveData();
                }

                await firebase.database().ref().update(updates);

                if (student && totalDeltaXp !== 0) {
                    if (typeof window.showStatus === 'function') {
                        const msg = totalDeltaXp > 0
                            ? `🎉 Tebrikler! Soru çözümlerinden +${Math.trunc(totalDeltaXp)} XP eklendi!`
                            : `ℹ️ Aynı gün güncellemesiyle ${Math.trunc(totalDeltaXp)} XP düzeltildi.`;
                        window.showStatus(msg, false);
                    }
                    if (typeof window.renderStudentTable === 'function') {
                        window.renderStudentTable();
                    }
                }
            }
        },

        // ─────────────────────────────────────────────
        // TABLO ÇİZDİRME
        // Kural 2: Fotoğraflı kayıtlar 📷 simgesiyle işaretlenir
        // ─────────────────────────────────────────────
        renderTable(data) {
            if (!this.tableBody) return;
            this.tableBody.innerHTML = '';
            this.currentData = [];

            const { cleanMap } = this.dedupeHaftalik7Data(data);

            if (!cleanMap || Object.keys(cleanMap).length === 0) {
                this.tableBody.innerHTML = '<tr><td colspan="10">Henüz veri girişi yapılmamış.</td></tr>';
                this.destroyCharts();
                return;
            }

            const entries = Object.entries(cleanMap)
                .map(([k, v]) => ({ id: k, ...v }))
                .sort((a, b) => new Date(b.tarih) - new Date(a.tarih));

            this.currentData = entries;
            const fragment = document.createDocumentFragment();

            // Soru Tipi badge
            const tipiBadge = {
                'temel'     : '<span title="Temel (Kazanım)" style="font-size:0.75rem;background:#d1fae5;color:#065f46;padding:2px 7px;border-radius:12px;font-weight:600;">🎯 Temel</span>',
                'yeni-nesil': '<span title="Yeni Nesil (LGS)"  style="font-size:0.75rem;background:#ede9fe;color:#5b21b6;padding:2px 7px;border-radius:12px;font-weight:600;">🧠 YN</span>',
                'karisik'   : '<span title="Karışık"           style="font-size:0.75rem;background:#fef3c7;color:#92400e;padding:2px 7px;border-radius:12px;font-weight:600;">🔀 Karışık</span>',
            };

            entries.forEach(entry => {
                const hasFoto = Boolean(entry.fotoBase64);
                const isHaftalik7 = entry.mod === 'haftalik7';
                const isHaftalik5 = entry.mod === 'haftalik5';
                const modBadge = {
                    haftalik7       : '<span title="7 Günlük Veli Takip (D/Y/B)" style="font-size:0.74rem;background:#e0e7ff;color:#3730a3;padding:2px 7px;border-radius:6px;font-weight:700;white-space:nowrap;">📅 7 Günlük</span>',
                    haftalik5       : '<span title="5 Günlük Veli Takip (Eski)" style="font-size:0.74rem;background:#f1f5f9;color:#475569;padding:2px 7px;border-radius:6px;font-weight:700;white-space:nowrap;">📅 5 Günlük</span>',
                    elle            : '<span title="Elle Giriş"     style="font-size:1rem;">✍️</span>',
                    'elle+fotograf' : '<span title="Elle + Foto"    style="font-size:1rem;">✍️+📷</span>',
                    fotograf        : '<span title="Fotoğraflı"     style="font-size:1rem;">📷</span>',
                    omr             : '<span title="Kağıt Okutma"   style="font-size:1rem;">📄</span>',
                }[entry.mod] || '';

                const escFn = (typeof window.escapeHTML === 'function')
                    ? window.escapeHTML
                    : (s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'));

                let safeDers = escFn(entry.ders || '-');
                let safeKonu = '';
                let tipStr   = tipiBadge[entry.soruTipi] || '';
                let dogruCell  = entry.dogru  ?? '-';
                let yanlisCell = entry.yanlis ?? '-';
                let bosCell    = entry.bos    ?? '-';

                if (isHaftalik7) {
                    const parsed = this.parseHaftalikDersler(entry);
                    const acc = (parsed.toplamDogru + parsed.toplamYanlis) > 0
                        ? Math.round((parsed.toplamDogru / (parsed.toplamDogru + parsed.toplamYanlis)) * 100)
                        : null;
                    safeDers = `📅 7 Günlük (${parsed.items.length} Ders)`;
                    const miniTipMap = { 'temel': '🎯 Temel', 'yeni-nesil': '🧠 YN', 'karisik': '🔀 Karışık' };
                    const dagilimHtml = parsed.items
                        .map(it => {
                            const base = `${escFn(it.label)}: ${it.d}D/${it.y}Y/${it.b}B`;
                            const metaParts = [];
                            if (it.soruTipi && it.soruTipi !== 'temel') {
                                metaParts.push(miniTipMap[it.soruTipi] || '');
                            }
                            const kk = [it.kaynak, it.konu].filter(Boolean).map(escFn).join(' / ');
                            if (kk) {
                                if (it.soruTipi === 'temel' && metaParts.length === 0) metaParts.push('🎯 Temel');
                                metaParts.push(kk);
                            }
                            if (it.ogrSoru > 0) {
                                metaParts.push(`🙋 ${it.ogrSoru}`);
                            }
                            return metaParts.length > 0
                                ? `${base} <span style="font-size:0.74rem;color:#4f46e5;font-weight:600;">(${metaParts.join(' · ')})</span>`
                                : base;
                        })
                        .join(' · ');
                    safeKonu = dagilimHtml || '-';
                    const nonDefaultTypes = [...new Set(parsed.items.map(it => it.soruTipi).filter(t => t && t !== 'temel'))];
                    const extraTipHtml = nonDefaultTypes.map(t => tipiBadge[t] || '').filter(Boolean).join(' ');
                    tipStr = `<span title="7 Günlük Toplam Soru & Başarı" style="font-size:0.75rem;background:#e0e7ff;color:#3730a3;padding:2px 7px;border-radius:12px;font-weight:700;white-space:nowrap;">📊 Toplam: ${parsed.toplamSoru}${acc !== null ? ' (%' + acc + ')' : ''}</span>` +
                        (extraTipHtml ? `<div style="margin-top:3px;display:flex;gap:3px;flex-wrap:wrap;">${extraTipHtml}</div>` : '');
                    dogruCell = parsed.toplamDogru;
                    yanlisCell = parsed.toplamYanlis;
                    bosCell = parsed.toplamBos;
                } else if (isHaftalik5) {
                    const parsed = this.parseHaftalikDersler(entry);
                    safeDers = `📅 5 Günlük (${parsed.items.length} Ders)`;
                    const dagilim = parsed.items
                        .map(it => `${it.label}: ${it.total}`)
                        .join(' · ');
                    safeKonu = escFn(dagilim || '-');
                    tipStr = `<span title="5 Günlük Toplam Soru" style="font-size:0.75rem;background:#f1f5f9;color:#475569;padding:2px 7px;border-radius:12px;font-weight:700;white-space:nowrap;">📊 Toplam: ${parsed.toplamSoru}</span>`;
                    dogruCell = '-';
                    yanlisCell = '-';
                    bosCell = '-';
                } else {
                    const rawKonu = [entry.kaynak, entry.konu].filter(Boolean).join(' / ') || (entry.aciklama || '-');
                    safeKonu = escFn(rawKonu);
                }

                const safeTarih = escFn(entry.tarih || '-');
                const safeId = (entry.id || '').replace(/['"\\]/g, '');
                const ogrCount = isHaftalik7
                    ? (this.parseHaftalikDersler(entry).toplamOgrSoru || 0)
                    : (parseInt(entry.ogrSoru, 10) || 0);
                const ogrStr  = ogrCount > 0 ? `<span style="color:#F97316;font-weight:700;">🙋 ${ogrCount}</span>` : '-';

                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>${safeTarih}</td>
                    <td>${safeDers}</td>
                    <td style="font-size:0.82rem;color:#374151;">${safeKonu}</td>
                    <td>${tipStr}</td>
                    <td style="color:#10B981;font-weight:700;">${dogruCell}</td>
                    <td style="color:#EF4444;font-weight:700;">${yanlisCell}</td>
                    <td style="color:#6B7280;font-weight:700;">${bosCell}</td>
                    <td style="text-align:center;">${ogrStr}</td>
                    <td style="text-align:center;">${modBadge}
                        ${hasFoto
                            ? `<button onclick="window.SoruTakipUI.showPhoto('${safeId}')"
                                style="font-size:10px;padding:3px 7px;background:#F97316;color:#fff;border:none;border-radius:5px;cursor:pointer;margin-left:4px;">
                                Fotoğrafı Gör</button>`
                            : ''}
                    </td>
                    <td style="text-align:center;">
                        <button onclick="window.SoruTakipUI.deleteEntry('${safeId}')" style="background: none; border: none; color: var(--red); cursor: pointer; padding: 4px;" title="Bu kaydı sil">
                            <i class="fas fa-trash-alt"></i>
                        </button>
                    </td>`;
                fragment.appendChild(tr);
            });
            this.tableBody.appendChild(fragment);
        },

        // Kural 2: Fotoğraflı soru köprüsü — fotoğraf popup (XSS & Protocol Injection korumalı)
        showPhoto(entryId) {
            const entry = this.currentData.find(e => e.id === entryId);
            if (!entry?.fotoBase64) return;
            // Protokol ve veri doğrulaması (Sadece güvenli data:image/ URL'lerine izin ver)
            if (!entry.fotoBase64.startsWith('data:image/')) {
                alert('Güvenlik Uyarısı: Geçersiz veya desteklenmeyen görsel formatı.');
                return;
            }
            const win = window.open('', '_blank');
            if (!win) return;
            win.document.title = 'Soru Fotoğrafı';
            win.document.body.style.margin = '0';
            win.document.body.style.background = '#111';
            win.document.body.style.display = 'flex';
            win.document.body.style.justifyContent = 'center';
            win.document.body.style.alignItems = 'center';
            win.document.body.style.minHeight = '100vh';
            const img = win.document.createElement('img');
            img.src = entry.fotoBase64;
            img.style.maxWidth = '100%';
            img.style.maxHeight = '100vh';
            img.style.borderRadius = '8px';
            win.document.body.appendChild(img);
        },

        deleteEntry(entryId) {
            const teacherUid = this.getEffectiveTeacherUid();
            if (!teacherUid || !this.studentSelect.value) return;
            if (!confirm('Bu kayıt tamamen silinecek. Öğrenci tablosuna otomatik olarak eklenmiş XP varsa manuel düşmeniz gerekebilir, devam etmek istiyor musunuz?')) return;
            const sid = this.studentSelect.value;
            firebase.database().ref(`soru_takip_forms/${teacherUid}/${sid}/${entryId}`).remove()
                .then(() => {
                    if (typeof window.showStatus === 'function') window.showStatus('Kayıt başarıyla silindi.', false);
                })
                .catch(err => {
                    console.error("Silme hatası:", err);
                    alert("Kayıt silinemedi!");
                });
        },

        // ─────────────────────────────────────────────
        // KURAL 3 — Trend ve Eğilim Analizi
        // Chart.js ile Radar + Çizgi Grafikler
        // ─────────────────────────────────────────────
        renderCharts(data) {
            this.destroyCharts();
            const { cleanMap } = this.dedupeHaftalik7Data(data);
            if (!cleanMap || Object.keys(cleanMap).length === 0) return;

            const entries = Object.values(cleanMap);

            // ── A. Radar Grafik: Ders bazlı doğru/yanlış (7 Günlük D/Y/B doğrudan beslenir) ──
            const dersOzet = {};
            let hasHaftalik5Radar = false;
            entries.forEach(e => {
                if (!e) return;
                if (e.mod === 'haftalik7') {
                    const parsed = this.parseHaftalikDersler(e);
                    parsed.items.forEach(it => {
                        if (!dersOzet[it.label]) dersOzet[it.label] = { dogru: 0, yanlis: 0, haftalik5: 0 };
                        dersOzet[it.label].dogru  += it.d;
                        dersOzet[it.label].yanlis += it.y;
                    });
                    return;
                }
                if (e.mod === 'haftalik5' && e.dersler && typeof e.dersler === 'object') {
                    Object.entries(e.dersler).forEach(([k, v]) => {
                        const qty = parseInt(v, 10) || 0;
                        const label = this.getHaftalikSubjectLabel(k);
                        if (!dersOzet[label]) dersOzet[label] = { dogru: 0, yanlis: 0, haftalik5: 0 };
                        dersOzet[label].haftalik5 += qty;
                        if (qty > 0) hasHaftalik5Radar = true;
                    });
                    return;
                }
                if (!e.ders) return;
                if (!dersOzet[e.ders]) dersOzet[e.ders] = { dogru: 0, yanlis: 0, haftalik5: 0 };
                dersOzet[e.ders].dogru  += (e.dogru  || 0);
                dersOzet[e.ders].yanlis += (e.yanlis || 0);
            });

            const dersLabels      = Object.keys(dersOzet);
            const dogruValues     = dersLabels.map(d => dersOzet[d].dogru);
            const yanlisValues    = dersLabels.map(d => dersOzet[d].yanlis);
            const haftalik5Values = dersLabels.map(d => dersOzet[d].haftalik5);

            const radarDatasets = [
                {
                    label: 'Doğru',
                    data: dogruValues,
                    backgroundColor: 'rgba(16,185,129,0.15)',
                    borderColor: '#10B981',
                    pointBackgroundColor: '#10B981',
                    borderWidth: 2,
                },
                {
                    label: 'Yanlış',
                    data: yanlisValues,
                    backgroundColor: 'rgba(239,68,68,0.15)',
                    borderColor: '#EF4444',
                    pointBackgroundColor: '#EF4444',
                    borderWidth: 2,
                }
            ];
            if (hasHaftalik5Radar) {
                radarDatasets.push({
                    label: '5 Günlük Toplam Soru (Eski)',
                    data: haftalik5Values,
                    backgroundColor: 'rgba(79,70,229,0.16)',
                    borderColor: '#4F46E5',
                    pointBackgroundColor: '#4F46E5',
                    borderWidth: 2,
                });
            }

            const radarCtx = document.getElementById('soru-takip-radar-chart');
            if (radarCtx && dersLabels.length > 0 && typeof Chart !== 'undefined') {
                this.radarChart = new Chart(radarCtx, {
                    type: 'radar',
                    data: {
                        labels: dersLabels,
                        datasets: radarDatasets
                    },
                    options: {
                        responsive: true,
                        layout: { padding: { top: 15, bottom: 25, left: 20, right: 20 } },
                        plugins: { legend: { position: 'top' } },
                        scales: { r: { beginAtZero: true, pointLabels: { font: { size: 11, weight: 'bold' }, padding: 10 } } }
                    }
                });
            }

            // ── B. Çizgi Grafik: Tarihe göre günlük toplam doğru trendi ──
            const tarihOzet = {};
            const tarih5GunOzet = {};
            let hasHaftalik5Trend = false;
            entries
                .filter(e => e && e.tarih)
                .sort((a, b) => new Date(a.tarih) - new Date(b.tarih))
                .forEach(e => {
                    if (e.mod === 'haftalik7') {
                        const parsed = this.parseHaftalikDersler(e);
                        tarihOzet[e.tarih] = (tarihOzet[e.tarih] || 0) + parsed.toplamDogru;
                        if (!(e.tarih in tarih5GunOzet)) tarih5GunOzet[e.tarih] = 0;
                    } else if (e.mod === 'haftalik5') {
                        const parsed = this.parseHaftalikDersler(e);
                        tarih5GunOzet[e.tarih] = (tarih5GunOzet[e.tarih] || 0) + parsed.toplamSoru;
                        if (!(e.tarih in tarihOzet)) tarihOzet[e.tarih] = 0;
                        hasHaftalik5Trend = true;
                    } else {
                        tarihOzet[e.tarih] = (tarihOzet[e.tarih] || 0) + (e.dogru || 0);
                        if (!(e.tarih in tarih5GunOzet)) tarih5GunOzet[e.tarih] = 0;
                    }
                });

            const tarihLabels    = Object.keys(tarihOzet).sort((a, b) => new Date(a) - new Date(b));
            const tarihDogrular  = tarihLabels.map(t => tarihOzet[t] || 0);
            const tarih5GunData  = tarihLabels.map(t => tarih5GunOzet[t] || 0);

            const trendDatasets = [{
                label: 'Günlük Toplam Doğru',
                data: tarihDogrular,
                borderColor: '#4F46E5',
                backgroundColor: 'rgba(79,70,229,0.08)',
                tension: 0.4,
                fill: true,
                pointBackgroundColor: '#4F46E5',
                pointRadius: 4,
            }];
            if (hasHaftalik5Trend) {
                trendDatasets.push({
                    label: '5 Günlük Toplam Soru',
                    data: tarih5GunData,
                    borderColor: '#F97316',
                    backgroundColor: 'rgba(249,115,22,0.10)',
                    tension: 0.35,
                    fill: false,
                    pointBackgroundColor: '#F97316',
                    pointRadius: 4,
                });
            }

            const trendCtx = document.getElementById('soru-takip-trend-chart');
            if (trendCtx && tarihLabels.length > 1 && typeof Chart !== 'undefined') {
                this.trendChart = new Chart(trendCtx, {
                    type: 'line',
                    data: {
                        labels: tarihLabels,
                        datasets: trendDatasets
                    },
                    options: {
                        responsive: true,
                        plugins: { legend: { position: 'top' } },
                        scales: { y: { beginAtZero: true } }
                    }
                });
            }
        },

        destroyCharts() {
            if (this.radarChart) { this.radarChart.destroy(); this.radarChart = null; }
            if (this.trendChart) { this.trendChart.destroy(); this.trendChart = null; }
        },

        // ─────────────────────────────────────────────
        // GÜVENLİ PANO KOPYALAMA YARDIMCISI
        // Önemli: Her zaman window.open()'dan ÖNCE çağrılmalıdır;
        // aksi halde yeni sekme açıldığında sayfa odağını (focus) kaybeder
        // ve navigator.clipboard.writeText 'Document is not focused' ile reddedilir.
        // ─────────────────────────────────────────────
        async copyTextReliably(text) {
            const payload = String(text ?? '');
            if (!payload) return false;

            // 1. Modern Clipboard API (HTTPS / localhost + odak aktifken)
            try {
                if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                    await navigator.clipboard.writeText(payload);
                    return true;
                }
            } catch (_) {}

            // 2. Senkron Fallback (file:// veya Clipboard API kısıtlı ortamlar)
            try {
                const ta = document.createElement('textarea');
                ta.value = payload;
                ta.setAttribute('readonly', '');
                ta.style.cssText = 'position:fixed;top:0;left:-9999px;opacity:0;pointer-events:none;';
                document.body.appendChild(ta);
                if (typeof ta.focus === 'function') {
                    try { ta.focus({ preventScroll: true }); } catch (_) { ta.focus(); }
                }
                ta.select();
                if (typeof ta.setSelectionRange === 'function') {
                    ta.setSelectionRange(0, payload.length);
                }
                const ok = typeof document.execCommand === 'function' ? Boolean(document.execCommand('copy')) : false;
                ta.remove();
                return ok;
            } catch (_) {
                return false;
            }
        },

        getGeminiTargetInfo() {
            const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
            const isAndroid = /Android/i.test(ua);
            const isIOS = /iPhone|iPad|iPod/i.test(ua) ||
                (typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);
            const webUrl = 'https://gemini.google.com/app';
            const androidIntentUrl = 'intent://gemini.google.com/app#Intent;scheme=https;package=com.google.android.apps.bard;S.browser_fallback_url=' + encodeURIComponent(webUrl) + ';end';
            const isMobile = isAndroid || isIOS;
            return {
                isAndroid,
                isIOS,
                isMobile,
                webUrl,
                href: isAndroid ? androidIntentUrl : webUrl,
                linkAttrs: isAndroid ? '' : 'target="_blank" rel="noopener noreferrer"',
                buttonLabel: isMobile ? '✨ Gemini Uygulamasını Aç' : '✨ Gemini\'yi Aç'
            };
        },

        openGeminiTarget() {
            const target = this.getGeminiTargetInfo();
            try {
                if (target.isAndroid) {
                    window.location.href = target.href;
                } else {
                    window.open(target.webUrl, '_blank');
                }
            } catch (_) {}
            return target;
        },

        async shareLastPromptNative() {
            if (!this.lastGeneratedPrompt) return false;
            if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
                try {
                    await navigator.share({
                        title: 'AI Koçluk Raporu Promptu',
                        text: this.lastGeneratedPrompt
                    });
                    return true;
                } catch (err) {
                    if (err && err.name === 'AbortError') return false;
                }
            }
            return await this.copyLastPrompt();
        },

        async copyLastPrompt(btnEl) {
            if (!this.lastGeneratedPrompt) return false;
            const ok = await this.copyTextReliably(this.lastGeneratedPrompt);
            if (btnEl) {
                const prevHtml = btnEl.dataset.origHtml || btnEl.innerHTML;
                btnEl.dataset.origHtml = prevHtml;
                btnEl.innerHTML = ok ? '✅ Panoya Kopyalandı!' : '⚠️ Kopyalanamadı — Aşağıdan Seçin';
                setTimeout(() => { btnEl.innerHTML = prevHtml; }, 2200);
            }
            if (ok && typeof window.showGlobalToast === 'function') {
                window.showGlobalToast('📋 Prompt panoya kopyalandı!', 'success');
            }
            return ok;
        },

        // ─────────────────────────────────────────────
        // KURAL 4 — Yapay Zeka (Gemini) Koçluğu
        // API key gereksiz. Prompt otomatik oluşturulur,
        // panoya kopyalanır ve gemini.com açılır.
        // ─────────────────────────────────────────────
        async runAIAnalysis() {
            if (this.currentData.length === 0) {
                alert('Analiz için önce bir öğrenci seçiniz ve verilerin yüklenmesini bekleyiniz.');
                return;
            }

            const aiBox = document.getElementById('soru-takip-ai-result');
            const aiBtn = document.getElementById('soru-takip-ai-btn');

            // Ders bazlı özet hesapla
            const dersOzet = {};
            let toplamKayit = 0;
            this.currentData.forEach(e => {
                if (!e) return;
                if (e.mod === 'haftalik7') {
                    const parsed = this.parseHaftalikDersler(e);
                    parsed.items.forEach(it => {
                        if (!dersOzet[it.label]) dersOzet[it.label] = {
                            dogru: 0, yanlis: 0, bos: 0, haftalik5Soru: 0,
                            temel: 0, yeniNesil: 0, karisik: 0, ogrSoru: 0,
                            gun: new Set(), konular: new Set()
                        };
                        dersOzet[it.label].dogru  += it.d;
                        dersOzet[it.label].yanlis += it.y;
                        dersOzet[it.label].bos    += it.b;
                        dersOzet[it.label].ogrSoru += (it.ogrSoru || 0);
                        if (it.hasExplicitSoruTipi) {
                            if (it.soruTipi === 'temel') dersOzet[it.label].temel++;
                            else if (it.soruTipi === 'yeni-nesil') dersOzet[it.label].yeniNesil++;
                            else if (it.soruTipi === 'karisik') dersOzet[it.label].karisik++;
                        }
                        const kk = [it.kaynak, it.konu].filter(Boolean).join(' / ');
                        if (kk) dersOzet[it.label].konular.add(kk);
                        if (e.tarih) dersOzet[it.label].gun.add(e.tarih);
                    });
                    toplamKayit++;
                    return;
                }
                if (e.mod === 'haftalik5' && e.dersler && typeof e.dersler === 'object') {
                    Object.entries(e.dersler).forEach(([k, v]) => {
                        const label = this.getHaftalikSubjectLabel(k);
                        if (!dersOzet[label]) dersOzet[label] = {
                            dogru: 0, yanlis: 0, bos: 0, haftalik5Soru: 0,
                            temel: 0, yeniNesil: 0, karisik: 0, ogrSoru: 0,
                            gun: new Set(), konular: new Set()
                        };
                        dersOzet[label].haftalik5Soru += (parseInt(v, 10) || 0);
                        if (e.tarih) dersOzet[label].gun.add(e.tarih);
                    });
                    toplamKayit++;
                    return;
                }
                if (!e.ders) return;
                if (!dersOzet[e.ders]) dersOzet[e.ders] = { 
                    dogru: 0, yanlis: 0, bos: 0, haftalik5Soru: 0,
                    temel: 0, yeniNesil: 0, karisik: 0, ogrSoru: 0,
                    gun: new Set(), konular: new Set()
                };
                dersOzet[e.ders].dogru   += (parseInt(e.dogru)  || 0);
                dersOzet[e.ders].yanlis  += (parseInt(e.yanlis) || 0);
                dersOzet[e.ders].bos     += (parseInt(e.bos)    || 0);
                dersOzet[e.ders].ogrSoru += (parseInt(e.ogrSoru) || 0);
                
                if (e.soruTipi === 'temel') dersOzet[e.ders].temel++;
                else if (e.soruTipi === 'yeni-nesil') dersOzet[e.ders].yeniNesil++;
                else if (e.soruTipi === 'karisik') dersOzet[e.ders].karisik++;

                const tekliKk = [e.kaynak, e.konu].filter(Boolean).join(' / ');
                if (tekliKk) dersOzet[e.ders].konular.add(tekliKk);

                if (e.tarih) dersOzet[e.ders].gun.add(e.tarih);
                toplamKayit++;
            });

            const student = typeof studentData !== 'undefined' ? studentData.find(s => s.no == this.studentSelect?.value) : null;
            const ad   = student?.adSoyad || 'Öğrenci';
            const sinif = student?.sinif   || '';

            // Veri tablosu (prompt için okunabilir format)
            const dersTablosu = Object.entries(dersOzet).map(([ders, v]) => {
                if (v.dogru + v.yanlis === 0 && v.haftalik5Soru > 0) {
                    return `- ${ders}: 📅 5 Günlük Takip: ${v.haftalik5Soru} soru (${v.gun.size} gün)`;
                }
                const basari = v.dogru + v.yanlis > 0
                    ? Math.round((v.dogru / (v.dogru + v.yanlis)) * 100)
                    : 0;
                let detay = `- ${ders}: ${v.dogru}D, ${v.yanlis}Y, ${v.bos}B → Başarı: %${basari}`;
                if (v.temel > 0 || v.yeniNesil > 0 || v.karisik > 0) {
                    const tipParts = [];
                    if (v.temel > 0) tipParts.push(`${v.temel} Temel`);
                    if (v.yeniNesil > 0) tipParts.push(`${v.yeniNesil} LGS tarzı test`);
                    if (v.karisik > 0) tipParts.push(`${v.karisik} Karışık test`);
                    detay += ` | (${tipParts.join(', ')})`;
                }
                if (v.konular && v.konular.size > 0) {
                    detay += ` | Konu/Kaynak: ${Array.from(v.konular).slice(0, 5).join(', ')}`;
                }
                if (v.haftalik5Soru > 0) detay += ` | 📅 Eski Takip: +${v.haftalik5Soru} soru`;
                if (v.ogrSoru > 0) detay += ` | 🙋 Öğretmene soracağı soru: ${v.ogrSoru}`;
                return detay;
            }).join('\n');

            // Son 5 girişin tarihleri (trend için)
            const sonGirisler = [...this.currentData]
                .filter(e => e && e.tarih && (e.ders || e.mod === 'haftalik7' || e.mod === 'haftalik5'))
                .slice(0, 5)
                .map(e => {
                    if (e.mod === 'haftalik7') {
                        const p = this.parseHaftalikDersler(e);
                        return `  • ${e.tarih} | 📅 7 Günlük Takip: ${p.toplamDogru}D / ${p.toplamYanlis}Y / ${p.toplamBos}B (Toplam ${p.toplamSoru})`;
                    }
                    if (e.mod === 'haftalik5') {
                        const p = this.parseHaftalikDersler(e);
                        return `  • ${e.tarih} | 📅 5 Günlük Takip: Toplam ${p.toplamSoru} soru`;
                    }
                    return `  • ${e.tarih} | ${e.ders}: ${e.dogru ?? 0}D / ${e.yanlis ?? 0}Y`;
                })
                .join('\n');

            // ── Prompt oluştur ──
            const prompt = `Sen deneyimli bir Türk eğitim koçusun. Aşağıdaki öğrencinin soru çözüm verilerini analiz ederek kapsamlı bir koçluk raporu hazırla.

═══════════════════════════════════
ÖĞRENCİ BİLGİSİ VE PROFİLİ
═══════════════════════════════════
Ad Soyad : ${ad}${sinif ? '\nSınıf    : ' + sinif : ''}
Öğrenme Stili (VAK): ${student?.ogrenmeStili || student?.vak || 'Bilinmiyor'}
Toplam Soru Girişi : ${toplamKayit} adet veri

═══════════════════════════════════
DERS BAZLI SORU ANALİZİ
═══════════════════════════════════
${dersTablosu}

═══════════════════════════════════
SON GİRİŞLER (Trend)
═══════════════════════════════════
${sonGirisler || '  (Henüz yeterli veri yok)'}

═══════════════════════════════════
RAPORDAN BEKLENTİLER
═══════════════════════════════════
Lütfen şu başlıkları içeren bir koçluk raporu hazırla:

1. 📊 GENEL DURUM DEĞERLENDİRMESİ
   Öğrencinin genel çalışma düzenini ve performansını özetle.

2. 💪 GÜÇLÜ YÖNLER
   En başarılı olduğu ders(ler) ve bu başarının sebeplerini açıkla.

3. ⚠️ GELİŞİM GEREKTİREN ALANLAR
   En düşük başarı oranına sahip ders(ler)i ve olası sebebi belirt.

4. 🎯 DERS BAZLI STRATEJİLER
   Her ders için 1-2 somut, uygulanabilir öneri sun.

5. 📅 HAFTALIK ÇALIŞMA PLANI
   Verilere dayalı kısa bir haftalık program öner.

6. 🌟 MOTİVASYON MESAJI
   Öğrenciye özel, pozitif ve teşvik edici bir kapanış mesajı yaz.

Türkçe yaz. Sade, anlaşılır ve uygulanabilir ol.`;

            this.lastGeneratedPrompt = prompt;

            // ── 1. ÖNCE Panoya Kopyala (Sayfa hâlâ odaktayken!) ──
            const kopyalandi = await this.copyTextReliably(prompt);

            // ── 2. SONRA Gemini uygulamasını / web'i aç (Android Intent, iOS Universal Link, Masaüstü Web) ──
            const geminiTarget = this.openGeminiTarget();

            // ── Kullanıcıya bilgi kutusu göster ──
            if (aiBox) {
                aiBox.style.display = 'block';
                const statusIcon = kopyalandi ? '✅' : '⚠️';
                const statusTitle = kopyalandi
                    ? 'Prompt Panoya Kopyalandı!'
                    : 'Otomatik Kopyalama Engellendi — Aşağıdaki Butona Tıklayın';
                const statusColor = kopyalandi ? 'var(--primary,#4F46E5)' : '#d97706';
                const copyBtnLabel = kopyalandi ? '📋 Prompt\'u Tekrar Kopyala' : '📋 Prompt\'u Panoya Kopyala';
                const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
                const shareBtnHtml = canNativeShare
                    ? `<button type="button" onclick="window.SoruTakipUI.shareLastPromptNative()"
                            style="background:#0ea5e9; color:#fff; border:none; border-radius:8px; padding:7px 13px; font-size:0.82rem; font-weight:700; cursor:pointer;">
                            📤 Telefonda Paylaş
                       </button>`
                    : '';

                aiBox.innerHTML = `
                    <div style="text-align:center; padding:0.5rem 0 0.75rem;">
                        <div style="font-size:2rem; margin-bottom:0.4rem;">${statusIcon}</div>
                        <strong style="font-size:1rem; color:${statusColor};">
                            ${statusTitle}
                        </strong>
                        <div style="margin-top:0.65rem; display:flex; justify-content:center; flex-wrap:wrap; gap:6px;">
                            <a href="${geminiTarget.href}" ${geminiTarget.linkAttrs}
                                style="background:linear-gradient(135deg,#2563eb,#4f46e5); color:#fff; text-decoration:none; border-radius:8px; padding:7px 14px; font-size:0.82rem; font-weight:700; display:inline-flex; align-items:center; gap:5px; box-shadow:0 2px 6px rgba(79,70,229,0.28);">
                                ${geminiTarget.buttonLabel}
                            </a>
                            <button type="button" onclick="window.SoruTakipUI.copyLastPrompt(this)"
                                style="background:var(--card-bg,#fff); color:var(--primary,#4F46E5); border:1.5px solid var(--primary,#4F46E5); border-radius:8px; padding:6px 13px; font-size:0.82rem; font-weight:700; cursor:pointer;">
                                ${copyBtnLabel}
                            </button>
                            ${shareBtnHtml}
                        </div>
                    </div>
                    <ol style="margin:0; padding-left:1.25rem; font-size:0.88rem; line-height:1.9; color:var(--text-main,#111827);">
                        <li>${geminiTarget.isMobile ? 'Gemini uygulaması açılmadıysa yukarıdaki <strong>Gemini Uygulamasını Aç</strong> butonuna dokun' : `Gemini sekmesi açıldı <em>(açılmadıysa <a href="${geminiTarget.webUrl}" target="_blank" rel="noopener noreferrer" style="color:#4F46E5;">buraya tıkla</a>)</em>`}</li>
                        <li>Gemini'deki mesaj kutusuna dokun / tıkla</li>
                        <li>${geminiTarget.isMobile ? '<strong>Yapıştır</strong> seçeneğine dokun' : '<kbd style="background:#f3f4f6;border:1px solid #e5e7eb;border-radius:4px;padding:1px 6px;">Ctrl+V</kbd> ile yapıştır'}</li>
                        <li>Gönder → Raporunu oku 📊</li>
                    </ol>
                    <hr style="border:none;border-top:1px dashed var(--border,#e5e7eb);margin:1rem 0 0.75rem;">
                    <details style="font-size:0.8rem; color:var(--text-muted,#6b7280);">
                        <summary style="cursor:pointer; font-weight:600; color:var(--primary,#4F46E5);">
                            🔍 Oluşturulan Prompt'u Görüntüle
                        </summary>
                        <pre style="margin-top:0.75rem; white-space:pre-wrap; background:var(--input-bg,#f8fafc);
                                    padding:0.75rem; border-radius:8px; border:1px solid var(--border,#e5e7eb);
                                    font-family:monospace; font-size:0.78rem; line-height:1.6;
                                    max-height:300px; overflow-y:auto;">${prompt.replace(/</g,'&lt;').replace(/>/g,'&gt;')}</pre>
                    </details>`;
            }
        },

        // ─────────────────────────────────────────────
        // FAZ 4: VELİ GELİŞİM KARNESİ (Yapay Zeka)
        // ─────────────────────────────────────────────
        async runParentReport() {
            if (this.currentData.length === 0) {
                alert('Yapay zeka analizi için henüz veri girişi yapılmamış.');
                return;
            }

            const sid = this.studentSelect.value;
            const student = typeof studentData !== 'undefined' ? studentData.find(s => String(s.no) === String(sid)) : null;
            if (!student) {
                alert('Veli raporu için lütfen önce geçerli bir öğrenci seçiniz.');
                return;
            }

            const ad = student.adSoyad || 'Öğrenci';
            const sinif = student.sinif || '';
            const toplamKayit = this.currentData.length;

            const dersOzet = {};
            this.currentData.forEach(e => {
                if (!e) return;
                if (e.mod === 'haftalik7') {
                    const parsed = this.parseHaftalikDersler(e);
                    parsed.items.forEach(it => {
                        if (!dersOzet[it.label]) dersOzet[it.label] = {
                            dogru: 0, yanlis: 0, bos: 0, haftalik5Soru: 0,
                            temel: 0, yeniNesil: 0, karisik: 0, ogrSoru: 0,
                            gun: new Set(), konular: new Set()
                        };
                        dersOzet[it.label].dogru  += it.d;
                        dersOzet[it.label].yanlis += it.y;
                        dersOzet[it.label].bos    += it.b;
                        dersOzet[it.label].ogrSoru += (it.ogrSoru || 0);
                        if (it.hasExplicitSoruTipi) {
                            if (it.soruTipi === 'temel') dersOzet[it.label].temel++;
                            else if (it.soruTipi === 'yeni-nesil') dersOzet[it.label].yeniNesil++;
                            else if (it.soruTipi === 'karisik') dersOzet[it.label].karisik++;
                        }
                        const kk = [it.kaynak, it.konu].filter(Boolean).join(' / ');
                        if (kk) dersOzet[it.label].konular.add(kk);
                        if (e.tarih) dersOzet[it.label].gun.add(e.tarih);
                    });
                    return;
                }
                if (e.mod === 'haftalik5' && e.dersler && typeof e.dersler === 'object') {
                    Object.entries(e.dersler).forEach(([k, v]) => {
                        const label = this.getHaftalikSubjectLabel(k);
                        if (!dersOzet[label]) dersOzet[label] = {
                            dogru: 0, yanlis: 0, bos: 0, haftalik5Soru: 0,
                            temel: 0, yeniNesil: 0, karisik: 0, ogrSoru: 0,
                            gun: new Set(), konular: new Set()
                        };
                        dersOzet[label].haftalik5Soru += (parseInt(v, 10) || 0);
                        if (e.tarih) dersOzet[label].gun.add(e.tarih);
                    });
                    return;
                }
                if (!e.ders) return;
                if (!dersOzet[e.ders]) dersOzet[e.ders] = { 
                    dogru: 0, yanlis: 0, bos: 0, haftalik5Soru: 0,
                    temel: 0, yeniNesil: 0, karisik: 0, ogrSoru: 0,
                    gun: new Set(), konular: new Set()
                };
                dersOzet[e.ders].dogru   += (parseInt(e.dogru)  || 0);
                dersOzet[e.ders].yanlis  += (parseInt(e.yanlis) || 0);
                dersOzet[e.ders].bos     += (parseInt(e.bos)    || 0);
                dersOzet[e.ders].ogrSoru += (parseInt(e.ogrSoru) || 0);
                
                if (e.soruTipi === 'temel') dersOzet[e.ders].temel++;
                else if (e.soruTipi === 'yeni-nesil') dersOzet[e.ders].yeniNesil++;
                else if (e.soruTipi === 'karisik') dersOzet[e.ders].karisik++;

                const tekliKk = [e.kaynak, e.konu].filter(Boolean).join(' / ');
                if (tekliKk) dersOzet[e.ders].konular.add(tekliKk);

                if (e.tarih) dersOzet[e.ders].gun.add(e.tarih);
            });

            const dersTablosu = Object.entries(dersOzet).map(([ders, v]) => {
                if (v.dogru + v.yanlis === 0 && v.haftalik5Soru > 0) {
                    return `- ${ders}: 📅 5 Günlük Takip: ${v.haftalik5Soru} soru (${v.gun.size} gün)`;
                }
                const basari = v.dogru + v.yanlis > 0 ? Math.round((v.dogru / (v.dogru + v.yanlis)) * 100) : 0;
                let msj = `- ${ders}: ${v.dogru}D, ${v.yanlis}Y, ${v.bos}B → Başarı: %${basari}`;
                if (v.temel > 0 || v.yeniNesil > 0 || v.karisik > 0) {
                    const tipParts = [];
                    if (v.temel > 0) tipParts.push(`${v.temel} Temel`);
                    if (v.yeniNesil > 0) tipParts.push(`${v.yeniNesil} LGS tarzı test`);
                    if (v.karisik > 0) tipParts.push(`${v.karisik} Karışık test`);
                    msj += ` (${tipParts.join(', ')})`;
                }
                if (v.konular && v.konular.size > 0) {
                    msj += ` | Konu/Kaynak: ${Array.from(v.konular).slice(0, 5).join(', ')}`;
                }
                if (v.haftalik5Soru > 0) msj += ` | 📅 Eski Takip: +${v.haftalik5Soru} soru`;
                if (v.ogrSoru > 0) msj += ` | Öğretmene soracağı: ${v.ogrSoru} soru var.`;
                return msj;
            }).join('\n');

            const prompt = `Sen deneyimli, samimi ve motive edici bir öğretmensin. Aşağıdaki soru çözüm verilerine ve notlara bakarak öğrencinin velisine (WhatsApp'tan gönderilmek üzere) kısa, anlaşılır ve yapıcı bir 'Aylık Gelişim Raporu' mesajı yaz.

═══════════════════════════════════
ÖĞRENCİ BİLGİSİ
═══════════════════════════════════
Öğrenci: ${ad} (${sinif || ''})
XP Puanı: ${student?.xp || 0}
Öğrenme Stili: ${student?.ogrenmeStili || student?.vak || 'Bilinmiyor'}
Çözülen Soru Verisi: Toplam ${toplamKayit} kayıt
Son Durum:
${dersTablosu}

═══════════════════════════════════
BEKLENEN FORMAT (Veliye Hitaben)
═══════════════════════════════════
- Mesaj direkt "Değerli velimiz," şeklinde başlamalı.
- Soru çözüm disiplini övülmeli (XP veya Soru sayısı).
- Hangi derste çok iyi, hangi derste biraz daha dikkatli olması gerektiği kibar bir dille söylenmeli.
- VAK (öğrenme stili) bilgisine uygun 1-2 çok basit ev içi pratik tavsiyesi verilmeli.
- Uzun paragraflar yerine madde işaretleri ve emojiler kullanılmalı.`;

            this.lastGeneratedPrompt = prompt;

            // 1. ÖNCE panoya kopyala (sayfa odaktayken!)
            const kopyalandi = await this.copyTextReliably(prompt);

            // 2. SONRA Gemini uygulamasını / web'i aç (Android Intent, iOS Universal Link, Masaüstü Web)
            const geminiTarget = this.openGeminiTarget();
            
            const aiBox = document.getElementById('soru-takip-ai-result');
            if (aiBox) {
                aiBox.style.display = 'block';
                const statusTitle = kopyalandi
                    ? 'Veli Raporu Promptu Kopyalandı!'
                    : 'Otomatik Kopyalama Engellendi — Aşağıdaki Butona Tıklayın';
                const copyBtnLabel = kopyalandi ? '📋 Prompt\'u Tekrar Kopyala' : '📋 Prompt\'u Panoya Kopyala';
                const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
                const shareBtnHtml = canNativeShare
                    ? `<button type="button" onclick="window.SoruTakipUI.shareLastPromptNative()"
                            style="background:#0ea5e9; color:#fff; border:none; border-radius:8px; padding:7px 13px; font-size:0.82rem; font-weight:700; cursor:pointer;">
                            📤 Telefonda Paylaş
                       </button>`
                    : '';
                aiBox.innerHTML = `
                    <div style="text-align:center; padding:0.5rem 0 0.75rem;">
                        <div style="font-size:2rem; margin-bottom:0.4rem;">${kopyalandi ? '📱' : '⚠️'}</div>
                        <strong style="font-size:1rem; color:${kopyalandi ? 'var(--orange)' : '#d97706'};">
                            ${statusTitle}
                        </strong>
                        <div style="margin-top:0.65rem; display:flex; justify-content:center; flex-wrap:wrap; gap:6px;">
                            <a href="${geminiTarget.href}" ${geminiTarget.linkAttrs}
                                style="background:linear-gradient(135deg,#f97316,#ea580c); color:#fff; text-decoration:none; border-radius:8px; padding:7px 14px; font-size:0.82rem; font-weight:700; display:inline-flex; align-items:center; gap:5px; box-shadow:0 2px 6px rgba(249,115,22,0.28);">
                                ${geminiTarget.buttonLabel}
                            </a>
                            <button type="button" onclick="window.SoruTakipUI.copyLastPrompt(this)"
                                style="background:var(--card-bg,#fff); color:var(--orange,#f97316); border:1.5px solid var(--orange,#f97316); border-radius:8px; padding:6px 13px; font-size:0.82rem; font-weight:700; cursor:pointer;">
                                ${copyBtnLabel}
                            </button>
                            ${shareBtnHtml}
                        </div>
                    </div>
                    <p style="font-size:12.5px;">Gemini'den alacağınız yanıtı kopyalayarak, üstteki <b>WhatsApp'tan Gönder</b> butonu yardımıyla veliye iletebilirsiniz.</p>
                    <details style="font-size:0.8rem; color:var(--text-muted,#6b7280); margin-top:0.6rem;">
                        <summary style="cursor:pointer; font-weight:600; color:var(--orange,#f97316);">
                            🔍 Oluşturulan Prompt'u Görüntüle
                        </summary>
                        <pre style="margin-top:0.6rem; white-space:pre-wrap; background:var(--input-bg,#f8fafc);
                                    padding:0.75rem; border-radius:8px; border:1px solid var(--border,#e5e7eb);
                                    font-family:monospace; font-size:0.78rem; line-height:1.6;
                                    max-height:300px; overflow-y:auto;">${prompt.replace(/</g,'&lt;').replace(/>/g,'&gt;')}</pre>
                    </details>
                `;
            }
        }
    };

    // DOM yüklendiğinde hemen başlat
    soruTakipUI.init();

    // Global nesneye ata (dışarıdan erişim için)
    window.SoruTakipUI = soruTakipUI;
});

// A4 Soru Takip Formu Yazdırma Penceresini Açma Yardımcısı
window.openSoruTakipKagitFormu = function() {
    const classVal   = document.getElementById('soru-takip-class-select')?.value || '';
    const studentVal = document.getElementById('soru-takip-student-select')?.value || '';
    const dersVal    = document.getElementById('soru-takip-ders-select')?.value || '';
    const startVal   = document.getElementById('soru-takip-start-date')?.value || '';
    const endVal     = document.getElementById('soru-takip-end-date')?.value || '';
    const weekVal    = window.SoruTakipUI?.currentWeekNo || 1;
    const teacherUid = window.SoruTakipUI?.getEffectiveTeacherUid
        ? window.SoruTakipUI.getEffectiveTeacherUid()
        : (window.activeWorkspaceUid || window.currentUser?.uid || '');
    
    const allStudents = (typeof studentData !== 'undefined' ? studentData : (window.studentData || []));
    
    try {
        sessionStorage.setItem('soru_takip_print_class', classVal);
        sessionStorage.setItem('soru_takip_print_student_no', studentVal);
        sessionStorage.setItem('soru_takip_print_ders', dersVal);
        sessionStorage.setItem('soru_takip_print_students', JSON.stringify(allStudents));
        sessionStorage.setItem('soru_takip_print_all_students', JSON.stringify(allStudents));
        sessionStorage.setItem('soru_takip_print_uid', teacherUid);
        sessionStorage.setItem('soru_takip_print_start_date', startVal);
        sessionStorage.setItem('soru_takip_print_end_date', endVal);
        sessionStorage.setItem('soru_takip_print_week', weekVal);

        localStorage.setItem('soru_takip_print_class', classVal);
        localStorage.setItem('soru_takip_print_student_no', studentVal);
        localStorage.setItem('soru_takip_print_ders', dersVal);
        localStorage.setItem('soru_takip_print_students', JSON.stringify(allStudents));
        localStorage.setItem('soru_takip_print_all_students', JSON.stringify(allStudents));
        localStorage.setItem('soru_takip_print_uid', teacherUid);
        localStorage.setItem('soru_takip_print_start_date', startVal);
        localStorage.setItem('soru_takip_print_end_date', endVal);
        localStorage.setItem('soru_takip_print_week', weekVal);
    } catch(e) {}
    
    let url = 'Soru_Cozum_Kagit_Formu.html';
    const params = [];
    if (classVal) params.push('class=' + encodeURIComponent(classVal));
    if (studentVal) params.push('no=' + encodeURIComponent(studentVal));
    if (dersVal) params.push('ders=' + encodeURIComponent(dersVal));
    if (teacherUid) params.push('uid=' + encodeURIComponent(teacherUid));
    if (startVal) params.push('start=' + encodeURIComponent(startVal));
    if (endVal) params.push('end=' + encodeURIComponent(endVal));
    if (weekVal) params.push('week=' + encodeURIComponent(weekVal));
    if (params.length > 0) url += '?' + params.join('&');
    
    window.open(url, '_blank');
};

