// ============================================================
// ui-tracking.js
// Ödev ve görev takip sistemi
// ============================================================

        let _editingTrackingId = null; // Düzenle modu için
        let _trackPenaltyManuallyEdited = false; // #track-penalty elle düzenlendi mi?

        /**
         * Ödev/görev için geçerli ceza XP tutarını döner (B2 + C2):
         * - item.xp <= 0 ise ceza 0 kabul edilir (gereksiz 0 XP log yazılmaz).
         * - item.penaltyXp tanımlı bir sayı ise o değer geçerlidir (C2).
         * - Eksik/eski kayıtlarda otomatik Math.floor(xp / 2) hesaplanır (B2).
         */
        function getTrackingPenaltyXp(item) {
            if (!item) return 0;
            const baseXp = parseInt(item.xp, 10);
            if (!isNaN(baseXp) && baseXp <= 0) return 0;
            if (item.penaltyXp !== undefined && item.penaltyXp !== null && item.penaltyXp !== '') {
                const parsedPen = parseInt(item.penaltyXp, 10);
                if (!isNaN(parsedPen)) return Math.max(0, parsedPen);
            }
            const safeXp = Math.max(0, isNaN(baseXp) ? 0 : baseXp);
            return Math.max(0, Math.floor(safeXp / 2));
        }
        window.getTrackingPenaltyXp = getTrackingPenaltyXp;

        function getSubAppliedPenalty(sub, item) {
            if (!sub) return 0;
            if (sub.appliedPenalty !== undefined && sub.appliedPenalty !== null) {
                return Math.max(0, Number(sub.appliedPenalty) || 0);
            }
            if (sub.penalty !== undefined && sub.penalty !== null) {
                return Math.max(0, Number(sub.penalty) || 0);
            }
            return getTrackingPenaltyXp(item);
        }

        function isTrackingSubUnmarked(sub) {
            if (!sub) return true;
            return !sub.done && !sub.absent && !sub.getirmedi && !sub.materyaliYok;
        }

        function findTrackingStudentIndex(item, name) {
            if (typeof studentData === 'undefined' || !Array.isArray(studentData) || !name) return -1;
            if (item && item.sinif) {
                const norm = s => String(s || '').replace(/[\/_-]/g, '').trim().toUpperCase();
                const targetClassNorm = norm(item.sinif);
                const classMatchIdx = studentData.findIndex(
                    s => s && s.adSoyad === name && (s.sinif === item.sinif || norm(s.sinif) === targetClassNorm)
                );
                if (classMatchIdx !== -1) return classMatchIdx;
            }
            return studentData.findIndex(s => s && s.adSoyad === name);
        }
        window.findTrackingStudentIndex = findTrackingStudentIndex;

        function onTrackXpInput() {
            const xpEl = document.getElementById('track-xp');
            const penEl = document.getElementById('track-penalty');
            if (!xpEl || !penEl) return;
            // C1 Kuralı: Ödül XP değiştiğinde ceza kutusu her zaman yeni XP'nin yarısına (xp <= 0 ise 0) güncellenir
            const xpVal = Math.max(0, parseInt(xpEl.value, 10) || 0);
            penEl.value = xpVal <= 0 ? 0 : Math.floor(xpVal / 2);
            _trackPenaltyManuallyEdited = false;
        }
        window.onTrackXpInput = onTrackXpInput;

        /**
         * Ödev/proje/görev XP ödülü veya ceza puanı güncellendiğinde daha önce
         * değerlendirilmiş tüm öğrencilerin puanlarını yalnızca fark (delta) kadar
         * atomik olarak senkronize eder (Seçenek A1 — çift puanlama korumalı).
         */
        function reconcileTrackingItemXpChanges(item, oldXp, oldPenalty, newXp, newPenalty, oldSinif) {
            const summary = {
                affectedStudents: 0,
                doneAdjusted: 0,
                penaltyAdjusted: 0,
                totalNetDelta: 0
            };
            if (!item || !item.submissions || typeof item.submissions !== 'object') return summary;

            const safeOldXp = Math.max(0, parseInt(oldXp, 10) || 0);
            const safeNewXp = Math.max(0, parseInt(newXp, 10) || 0);
            const safeOldPen = Math.max(0, parseInt(oldPenalty, 10) || 0);
            const safeNewPen = safeNewXp <= 0 ? 0 : Math.max(0, parseInt(newPenalty, 10) || 0);
            const oldFallbackItem = {
                sinif: oldSinif || item.sinif,
                xp: safeOldXp,
                penaltyXp: safeOldPen
            };
            const nowIso = new Date().toISOString();

            Object.entries(item.submissions).forEach(([name, sub]) => {
                if (!sub || typeof sub !== 'object') return;

                const isDone = !!sub.done;
                const isAbsent = !!sub.absent;
                const isGetirmedi = !!sub.getirmedi;
                const isMateryaliYok = !!sub.materyaliYok;
                const isLegacyUnmarked = (!isDone && !isAbsent && !isGetirmedi && !isMateryaliYok && !sub.unmarkedPenalized && Boolean(sub.date));
                const isUnmarkedPenalized = !!sub.unmarkedPenalized || isLegacyUnmarked;

                const sIdx = findTrackingStudentIndex(oldFallbackItem, name);

                if (isDone) {
                    const oldSubXp = (sub.xp !== undefined && sub.xp !== null) ? Number(sub.xp) : safeOldXp;
                    const delta = safeNewXp - oldSubXp;
                    sub.xp = safeNewXp;
                    sub.penalty = safeNewPen;
                    if (delta !== 0) {
                        if (sIdx !== -1 && typeof studentData !== 'undefined' && Array.isArray(studentData)) {
                            if (!studentData[sIdx].xpLogs) studentData[sIdx].xpLogs = [];
                            studentData[sIdx].xp = (studentData[sIdx].xp || 0) + delta;
                            studentData[sIdx].xpLogs.push({
                                reason: `${item.title} (XP Güncelleme Farkı: +${oldSubXp} → +${safeNewXp})`,
                                amount: delta,
                                date: nowIso
                            });
                        }
                        summary.affectedStudents++;
                        summary.doneAdjusted++;
                        summary.totalNetDelta += delta;
                    }
                } else if (isGetirmedi || isUnmarkedPenalized) {
                    const oldAppliedPen = getSubAppliedPenalty(sub, oldFallbackItem);
                    const delta = oldAppliedPen - safeNewPen;
                    sub.xp = safeNewXp;
                    sub.penalty = safeNewPen;
                    sub.appliedPenalty = safeNewPen;
                    if (isLegacyUnmarked) sub.unmarkedPenalized = true;
                    if (delta !== 0) {
                        if (sIdx !== -1 && typeof studentData !== 'undefined' && Array.isArray(studentData)) {
                            if (!studentData[sIdx].xpLogs) studentData[sIdx].xpLogs = [];
                            studentData[sIdx].xp = (studentData[sIdx].xp || 0) + delta;
                            const label = isGetirmedi ? 'Materyal Getirmedi Ceza Farkı' : 'Yapmadı Ceza Farkı';
                            studentData[sIdx].xpLogs.push({
                                reason: `${item.title} (${label}: -${oldAppliedPen} → -${safeNewPen})`,
                                amount: delta,
                                date: nowIso
                            });
                        }
                        summary.affectedStudents++;
                        summary.penaltyAdjusted++;
                        summary.totalNetDelta += delta;
                    }
                } else {
                    // Gelmedi (Muaf), Materyali Yok (Muaf) veya Bekleyen kayıtlar
                    sub.xp = safeNewXp;
                    sub.penalty = safeNewPen;
                    sub.appliedPenalty = 0;
                }
            });

            return summary;
        }
        window.reconcileTrackingItemXpChanges = reconcileTrackingItemXpChanges;

        function resetTrackingFormUI() {
            _editingTrackingId = null;
            _trackPenaltyManuallyEdited = false;
            const typeEl = document.getElementById('track-type');
            const titleEl = document.getElementById('track-title');
            const dateEl = document.getElementById('track-date');
            const xpEl = document.getElementById('track-xp');
            const penEl = document.getElementById('track-penalty');
            const btn = document.getElementById('track-add-btn');
            const cancelBtn = document.getElementById('track-cancel-edit-btn');
            const heading = document.getElementById('track-form-heading');

            if (typeEl) typeEl.value = 'Ödev';
            if (titleEl) titleEl.value = '';
            if (dateEl) dateEl.value = '';
            if (xpEl) xpEl.value = '10';
            if (penEl) penEl.value = '5';
            if (btn) btn.innerHTML = '<i class="fas fa-check"></i> Çalışmayı Başlat';
            if (cancelBtn) cancelBtn.style.display = 'none';
            if (heading) heading.innerHTML = '<i class="fas fa-plus-circle"></i> Yeni Çalışma Oluştur';

            document.querySelectorAll('.track-class-checkbox, .track-student-checkbox').forEach(cb => cb.checked = false);
            document.querySelectorAll('[id^="student-list-"]').forEach(el => el.style.display = 'none');
        }

        function cancelEditTrackingItem() {
            resetTrackingFormUI();
            if (typeof showGlobalToast === 'function') {
                showGlobalToast('ℹ️ Düzenleme iptal edildi.', 'info');
            }
        }
        window.cancelEditTrackingItem = cancelEditTrackingItem;

        function onTrackPenaltyManualInput() {
            const penEl = document.getElementById('track-penalty');
            if (!penEl) return;
            const raw = String(penEl.value ?? '').trim();
            _trackPenaltyManuallyEdited = raw !== '';
        }
        window.onTrackPenaltyManualInput = onTrackPenaltyManualInput;

        function getUnmarkedPendingStudents(item, students) {
            if (!item) return [];
            const list = Array.isArray(students) ? students : getTrackingItemStudents(item);
            const submissions = item.submissions || {};
            return list.filter(s => {
                if (!s || !s.adSoyad) return false;
                const sub = submissions[s.adSoyad];
                if (!isTrackingSubUnmarked(sub)) return false;
                return !(sub && sub.unmarkedPenalized);
            });
        }

        /**
         * 4 kutusu da işaretlenmemiş ve henüz cezalandırılmamış öğrencilere
         * idempotent olarak yarı ceza (-XP) işler (Seçenek A1).
         */
        function applyUnmarkedTrackingPenalties(item) {
            if (!item) return { count: 0, penaltyPerStudent: 0, totalPenalty: 0, alreadyApplied: true };
            if (!item.submissions) item.submissions = {};

            const students = getTrackingItemStudents(item);
            const penaltyXp = getTrackingPenaltyXp(item);
            const rewardXp = Math.max(0, parseInt(item.xp, 10) || 0);
            const nowStr = new Date().toLocaleString('tr-TR');
            const nowIso = new Date().toISOString();

            let count = 0;
            students.forEach(s => {
                if (!s || !s.adSoyad) return;
                const name = s.adSoyad;
                const existing = item.submissions[name];
                if (!isTrackingSubUnmarked(existing)) return;
                if (existing && existing.unmarkedPenalized) return;

                if (!item.submissions[name]) {
                    item.submissions[name] = {
                        done: false,
                        absent: false,
                        getirmedi: false,
                        materyaliYok: false,
                        unmarkedPenalized: false,
                        appliedPenalty: 0,
                        date: '',
                        xp: rewardXp,
                        penalty: penaltyXp
                    };
                }

                const sub = item.submissions[name];
                sub.unmarkedPenalized = true;
                sub.penalty = penaltyXp;
                sub.appliedPenalty = penaltyXp;
                sub.date = nowStr;

                if (penaltyXp > 0) {
                    const sIdx = findTrackingStudentIndex(item, name);
                    if (sIdx !== -1) {
                        if (!studentData[sIdx].xpLogs) studentData[sIdx].xpLogs = [];
                        studentData[sIdx].xp = (studentData[sIdx].xp || 0) - penaltyXp;
                        studentData[sIdx].xpLogs.push({
                            reason: `${item.title} (Yapmadı)`,
                            amount: -penaltyXp,
                            date: nowIso
                        });
                    }
                }
                count++;
            });

            item.unmarkedPenaltiesApplied = true;
            return {
                count,
                penaltyPerStudent: penaltyXp,
                totalPenalty: count * penaltyXp,
                alreadyApplied: count === 0
            };
        }
        window.applyUnmarkedTrackingPenalties = applyUnmarkedTrackingPenalties;

        function applyUnmarkedTrackingPenaltiesAction() {
            if (!activeTrackingId) return;
            const item = trackingData.find(i => String(i.id) === String(activeTrackingId));
            if (!item) return;

            const pending = getUnmarkedPendingStudents(item);
            const penaltyXp = getTrackingPenaltyXp(item);
            if (pending.length === 0) {
                if (typeof showGlobalToast === 'function') {
                    showGlobalToast('Eksik kalan tüm öğrencilerin cezaları zaten işlenmiş.', 'info');
                }
                return;
            }

            const msg = penaltyXp > 0
                ? `İşaretlenmeyen ${pending.length} öğrenciye -${penaltyXp} XP (Yapmadı) cezası işlenecek. Onaylıyor musunuz?`
                : `İşaretlenmeyen ${pending.length} öğrenci "Yapmadı" (0 XP) olarak işaretlenecek. Onaylıyor musunuz?`;
            if (!confirm(msg)) return;

            const result = applyUnmarkedTrackingPenalties(item);
            if (typeof renderStudentTable === 'function') renderStudentTable();
            renderTrackingList();
            if (typeof saveData === 'function') saveData(true);
            openEvaluation(activeTrackingId);

            if (typeof showGlobalToast === 'function') {
                const toastMsg = result.penaltyPerStudent > 0
                    ? `✅ ${result.count} yapmayan öğrenciye -${result.penaltyPerStudent} XP cezası işlendi.`
                    : `✅ ${result.count} öğrenci "Yapmadı" olarak işaretlendi.`;
                showGlobalToast(toastMsg, 'success');
            }
        }
        window.applyUnmarkedTrackingPenaltiesAction = applyUnmarkedTrackingPenaltiesAction;

        /**
         * Değerlendirme aşamasındaki (tamamlanmamış) ödev-proje-görevleri
         * sınıftaki güncel öğrencilerle senkronize eder.
         * Yeni öğrenci eklendiğinde değerlendirme listesinde ve hedefte görünmesini sağlar.
         */
        function syncStudentsWithTracking() {
            if (typeof trackingData === 'undefined' || !Array.isArray(trackingData) ||
                typeof studentData === 'undefined' || !Array.isArray(studentData)) {
                return false;
            }
            const norm = s => String(s || '').replace(/[\/_-]/g, '').trim().toUpperCase();
            let hasChanges = false;

            trackingData.forEach(item => {
                if (!item || item.isEvaluated) return; // Sadece değerlendirme aşamasındaki (arşivlenmemiş) kayıtlar

                const itemClassNorm = norm(item.sinif);
                const classStudents = studentData.filter(s => norm(s.sinif) === itemClassNorm);
                if (classStudents.length === 0) return;

                // 1. targetStudents null ise zaten tüm sınıfı dinamik alır.
                if (item.targetStudents === null || item.targetStudents === undefined) {
                    return;
                }

                // 2. targetStudents dizi ise:
                if (Array.isArray(item.targetStudents)) {
                    // Sınıftaki öğrencilerin kaç tanesi targetStudents içinde?
                    const inTarget = classStudents.filter(s => item.targetStudents.includes(s.adSoyad));
                    
                    // Eğer targetStudents sınıfın çoğunu içeriyorsa (bütün sınıfa atanmış bir ödev/proje ise)
                    const isClassWide = (inTarget.length >= classStudents.length - 2) || 
                                        (classStudents.length > 0 && (inTarget.length / classStudents.length) >= 0.5);

                    if (isClassWide) {
                        // Sınıfa yeni eklenmiş öğrencileri targetStudents'a ekle
                        classStudents.forEach(s => {
                            if (s.adSoyad && !item.targetStudents.includes(s.adSoyad)) {
                                item.targetStudents.push(s.adSoyad);
                                hasChanges = true;
                            }
                        });
                        // Sistemden silinmiş öğrencileri targetStudents'tan temizle
                        const prevLen = item.targetStudents.length;
                        item.targetStudents = item.targetStudents.filter(name => studentData.some(s => s.adSoyad === name));
                        if (item.targetStudents.length !== prevLen) hasChanges = true;
                    }
                }
            });

            if (hasChanges && typeof saveData === 'function') {
                saveData(true);
            }
            return hasChanges;
        }
        window.syncStudentsWithTracking = syncStudentsWithTracking;

        /**
         * Bir ödev/proje/görev için geçerli öğrencileri döner.
         * Değerlendirme aşamasındaki sınıf ödevlerinde yeni öğrencileri otomatik kapsar.
         */
        function getTrackingItemStudents(item) {
            if (!item) return [];
            const norm = s => String(s || '').replace(/[\/_-]/g, '').trim().toUpperCase();
            const itemClassNorm = norm(item.sinif);
            const classStudents = studentData.filter(s => s.sinif === item.sinif || norm(s.sinif) === itemClassNorm);

            // Hedef öğrenci kısıtlaması yoksa tüm sınıf
            if (!item.targetStudents || !Array.isArray(item.targetStudents) || item.targetStudents.length === 0) {
                return classStudents;
            }

            // Değerlendirme aşamasındaki görevlerde sınıf çapında görev kontrolü
            if (!item.isEvaluated) {
                const inTarget = classStudents.filter(s => item.targetStudents.includes(s.adSoyad));
                const isClassWide = (inTarget.length >= classStudents.length - 2) || 
                                    (classStudents.length > 0 && (inTarget.length / classStudents.length) >= 0.5);
                if (isClassWide) {
                    // Yeni öğrencileri anında dahil et
                    classStudents.forEach(s => {
                        if (s.adSoyad && !item.targetStudents.includes(s.adSoyad)) {
                            item.targetStudents.push(s.adSoyad);
                        }
                    });
                    return classStudents;
                }
            }

            // Özel seçilmiş kısıtlı grup ödevi
            return classStudents.filter(s => item.targetStudents.includes(s.adSoyad));
        }
        window.getTrackingItemStudents = getTrackingItemStudents;

        function addTrackingItem() {
            const type = document.getElementById('track-type').value; 
            const title = document.getElementById('track-title').value; 
            const date = document.getElementById('track-date').value;
            const xp = Math.max(0, parseInt(document.getElementById('track-xp').value, 10) || 0);
            const rawPenVal = String(document.getElementById('track-penalty').value ?? '').trim();
            const penaltyXp = xp <= 0
                ? 0
                : (rawPenVal === ''
                    ? Math.max(0, Math.floor(xp / 2))
                    : Math.max(0, parseInt(rawPenVal, 10) || 0));
            let classSet = new Set();
            document.querySelectorAll('.track-class-checkbox:checked').forEach(cb => classSet.add(cb.value));
            document.querySelectorAll('.track-student-checkbox:checked').forEach(cb => classSet.add(cb.dataset.class));
            const selectedClasses = Array.from(classSet);

            if (!title || selectedClasses.length === 0 || !date) return alert("Lütfen gerekli alanları doldurun!");

            const norm = s => String(s || '').replace(/[\/_-]/g, '').trim().toUpperCase();

            // Düzenle modu: submissions korunarak güncelle + A1 otomatik XP/ceza fark senkronizasyonu
            let editFeedbackMsg = '';
            let editedItemId = null;
            let affectedStudentsCount = 0;

            if (_editingTrackingId !== null) {
                const idx = trackingData.findIndex(i => String(i.id) === String(_editingTrackingId));
                if (idx !== -1) {
                    const prevItem = trackingData[idx];
                    const oldXp = Math.max(0, parseInt(prevItem.xp, 10) || 0);
                    const oldPenalty = getTrackingPenaltyXp(prevItem);
                    const oldSinif = prevItem.sinif;
                    const existingSubmissions = prevItem.submissions || {};

                    trackingData[idx] = { ...prevItem, type, title, date, xp, penaltyXp, submissions: existingSubmissions };
                    // Sınıf değiştiyse sınıfı da güncelle
                    if (selectedClasses.length === 1) trackingData[idx].sinif = selectedClasses[0];
                    const targetSinif = trackingData[idx].sinif;
                    const classStudents = studentData.filter(s => s.sinif === targetSinif || norm(s.sinif) === norm(targetSinif));
                    const selectedStudents = Array.from(document.querySelectorAll(`.track-student-checkbox[data-class="${targetSinif}"]:checked`)).map(cb => cb.value);
                    const isClassChecked = !!document.querySelector(`.track-class-checkbox[value="${targetSinif}"]:checked`);
                    
                    // Tüm sınıf seçilmişse targetStudents: null yap (böylece yeni eklenen öğrenciler daima dinamik görünür)
                    const isAllClass = isClassChecked && (selectedStudents.length === 0 || selectedStudents.length >= classStudents.length);
                    trackingData[idx].targetStudents = isAllClass ? null : (selectedStudents.length > 0 ? selectedStudents : null);

                    // A1: Mevcut değerlendirilmiş öğrencilerin XP/ceza puanlarını atomik fark (delta) ile eşitle
                    const reconcileResult = reconcileTrackingItemXpChanges(trackingData[idx], oldXp, oldPenalty, xp, penaltyXp, oldSinif);
                    affectedStudentsCount = reconcileResult.affectedStudents;
                    editedItemId = trackingData[idx].id;

                    const penText = penaltyXp > 0 ? ` / Ceza: -${penaltyXp} XP` : '';
                    if (affectedStudentsCount > 0) {
                        editFeedbackMsg = `✅ "${title}" güncellendi (+${xp} XP${penText}). ${affectedStudentsCount} öğrencinin puan farkı otomatik işlendi.`;
                    } else if (oldXp !== xp || oldPenalty !== penaltyXp) {
                        editFeedbackMsg = `✅ "${title}" puanı güncellendi (+${oldXp} → +${xp} XP${penText}).`;
                    } else {
                        editFeedbackMsg = `✅ "${title}" başarıyla güncellendi.`;
                    }
                }
            } else {
                // Yeni kayıt
                selectedClasses.forEach(sinif => {
                    const classStudents = studentData.filter(s => s.sinif === sinif || norm(s.sinif) === norm(sinif));
                    const selectedStudents = Array.from(document.querySelectorAll(`.track-student-checkbox[data-class="${sinif}"]:checked`)).map(cb => cb.value);
                    const isClassChecked = !!document.querySelector(`.track-class-checkbox[value="${sinif}"]:checked`);
                    
                    // Tüm sınıf seçilmişse targetStudents: null yap
                    const isAllClass = isClassChecked && (selectedStudents.length === 0 || selectedStudents.length >= classStudents.length);
                    const targetList = isAllClass ? null : (selectedStudents.length > 0 ? selectedStudents : null);

                    const newId = 'trk_' + Date.now() + '_' + Math.floor(Math.random() * 10000);
                    trackingData.push({ id: newId, type, title, sinif, date, xp, penaltyXp, targetStudents: targetList, submissions: {}, isNotified: false, unmarkedPenaltiesApplied: false });
                });
            }

            window.trackingData = trackingData;
            if (affectedStudentsCount > 0 && typeof renderStudentTable === 'function') {
                renderStudentTable();
            }
            renderTrackingList();
            if (editedItemId !== null && typeof activeTrackingId !== 'undefined' && String(activeTrackingId) === String(editedItemId)) {
                openEvaluation(activeTrackingId);
            }
            if (typeof saveData === 'function') saveData(true);
            resetTrackingFormUI();

            if (editFeedbackMsg && typeof showGlobalToast === 'function') {
                showGlobalToast(editFeedbackMsg, 'success');
            }
        }

        function toggleDeadlineDropdown(event) {
            if (event && event.target && event.target.closest('.deadline-close-btn')) return;
            const body = document.getElementById('deadline-dropdown-body');
            const chevron = document.getElementById('deadline-chevron');
            if (!body) return;
            
            const isVisible = window.getComputedStyle(body).display !== 'none';
            if (isVisible) {
                body.style.display = 'none';
                if (chevron) chevron.style.transform = 'rotate(0deg)';
            } else {
                body.style.display = 'block';
                if (chevron) chevron.style.transform = 'rotate(180deg)';
            }
        }

        function closeDeadlineBanner(event) {
            if (event) {
                event.stopPropagation();
                event.preventDefault();
            }
            const banner = document.getElementById('deadline-banner');
            if (banner) banner.style.display = 'none';
        }

        window.toggleDeadlineDropdown = toggleDeadlineDropdown;
        window.closeDeadlineBanner = closeDeadlineBanner;

        function isTrackingItemPassive(item, now = new Date()) {
            if (!item) return true;
            if (item.isEvaluated || item.isArchived || item.isPassive) return true;
            if (!item.date) return false;
            const deadline = new Date(item.date);
            const isActiveDay = deadline.toDateString() === now.toDateString();
            return !isActiveDay && deadline < now;
        }
        window.isTrackingItemPassive = isTrackingItemPassive;

        function navigateToTrackingItem(taskId) {
            if (typeof openTab === 'function') {
                openTab('tab5');
            }
            setTimeout(() => {
                const card = document.getElementById(`tracking-card-${taskId}`);
                if (card) {
                    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    const origTransition = card.style.transition;
                    const origShadow = card.style.boxShadow;
                    const origTransform = card.style.transform;
                    card.style.transition = 'all 0.3s ease';
                    card.style.boxShadow = '0 0 0 3px #10b981, 0 10px 25px -5px rgba(16, 185, 129, 0.45)';
                    card.style.transform = 'scale(1.02)';
                    setTimeout(() => {
                        card.style.boxShadow = origShadow || '';
                        card.style.transform = origTransform || '';
                        card.style.transition = origTransition || '';
                    }, 2500);
                } else {
                    const list = document.getElementById('tracking-list-active');
                    if (list) list.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            }, 120);
        }
        window.navigateToTrackingItem = navigateToTrackingItem;

        function checkDeadlines() {
            const banner = document.getElementById('deadline-banner');
            const bannerText = document.getElementById('deadline-banner-text');
            const countBadge = document.getElementById('deadline-badge');
            if (!banner || !bannerText) return;

            const now = new Date();
            let upcomingTasks = (trackingData || []).filter(item => {
                if (!item || !item.date) return false;

                // Pasif hale geçenleri (değerlendirilmiş veya süresi bitmiş) kesinlikle gösterme!
                if (isTrackingItemPassive(item, now)) return false;

                const deadline = new Date(item.date);
                const diffTime = deadline - now;
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                return diffDays >= 0 && diffDays <= 7;
            });

            if (upcomingTasks.length > 0) {
                banner.style.display = 'block';
                if (countBadge) {
                    countBadge.textContent = upcomingTasks.length;
                }
                
                // Tarihe göre yakından uzağa sırala
                upcomingTasks.sort((a, b) => new Date(a.date) - new Date(b.date));
                
                let htmlParts = upcomingTasks.map((task, idx) => {
                    const diffDays = Math.ceil((new Date(task.date) - now) / (1000 * 60 * 60 * 24));
                    let dayText = `Son ${diffDays} gün`;
                    let badgeClass = 'deadline-tag-days';
                    if (diffDays === 0) {
                        dayText = 'Bugün';
                        badgeClass = 'deadline-tag-today';
                    } else if (diffDays === 1) {
                        dayText = 'Yarın';
                        badgeClass = 'deadline-tag-tomorrow';
                    }

                    const safeTitle = typeof escapeHTML === 'function' ? escapeHTML(task.title) : task.title;
                    const safeSinif = typeof escapeHTML === 'function' ? escapeHTML(task.sinif || '') : (task.sinif || '');
                    const safeId = String(task.id || '').replace(/'/g, "\\'");

                    return `
                    <div class="deadline-task-row" onclick="navigateToTrackingItem('${safeId}')" title="📜 6. Ödev & Proje Takip Sistemi'nde Aç" style="cursor: pointer;">
                        <div class="deadline-task-main">
                            <span class="deadline-task-idx">${idx + 1}</span>
                            <span class="deadline-task-desc">${safeTitle}</span>
                        </div>
                        <div class="deadline-task-meta">
                            <span class="deadline-class-pill">${safeSinif}</span>
                            <span class="deadline-time-pill ${badgeClass}">${dayText}</span>
                            <i class="fas fa-arrow-right" style="font-size: 11px; opacity: 0.6; margin-left: 4px;"></i>
                        </div>
                    </div>`;
                });
                
                bannerText.innerHTML = htmlParts.join('');
            } else {
                banner.style.display = 'none';
            }
        }
        window.checkDeadlines = checkDeadlines;

        function renderTrackingList() {
            if (typeof syncStudentsWithTracking === 'function') syncStudentsWithTracking();

            const activeList = document.getElementById('tracking-list-active');
            const passiveList = document.getElementById('tracking-list-passive');
            if (!activeList || !passiveList) return;
            activeList.innerHTML = '';
            passiveList.innerHTML = '';

            const now = new Date();
            // Günün sonunu baz al: bugün son tarihse hala aktif
            const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);

            let passiveCount = 0;
            let activeCount = 0;

            trackingData.forEach(item => {
                const isPassive = isTrackingItemPassive(item, now);

                const assignedStudents = getTrackingItemStudents(item);
                const totalCount = assignedStudents.length;
                const doneCount = item.submissions ? assignedStudents.filter(s => item.submissions[s.adSoyad]?.done).length : 0;

                const borderColor = isPassive ? '#6b7280' : 'var(--secondary)';
                const badgeExtra = isPassive ? ' style="background:#6b7280;"' : '';
                const pasifLabel = isPassive ? `<span style="font-size:10px; background:#6b7280; color:white; padding:2px 6px; border-radius:4px; margin-left:6px;">PASİF</span>` : '';

                const isChecked = window._selectedTrackingCardIds && window._selectedTrackingCardIds.has(String(item.id));
                const cardSelectHtml = (!isPassive) ? `
                    <div class="tracking-card-checkbox-col" style="${window._trackingInlineSelectMode ? 'display:flex;' : 'display:none;'} align-items:center; margin-right:12px;">
                        <input type="checkbox" class="tracking-card-select-chk" value="${item.id}" ${isChecked ? 'checked' : ''} onchange="onTrackingCardCheckboxChange(this)" style="width:19px; height:19px; cursor:pointer; accent-color:#ef4444;">
                    </div>
                ` : '';

                const card = document.createElement('div');
                card.className = 'form-box';
                card.id = `tracking-card-${item.id}`;
                card.style = `margin-bottom:15px; border-left: 5px solid ${borderColor}; ${isPassive ? 'opacity:0.75;' : ''} ${isChecked ? 'background:rgba(239,68,68,0.06); border-color:#ef4444;' : ''}`;
                const safeType = typeof window.escapeHTML === 'function' ? window.escapeHTML(item.type) : (item.type || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
                const safeTitle = typeof window.escapeHTML === 'function' ? window.escapeHTML(item.title) : (item.title || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
                const safeSinif = typeof window.escapeHTML === 'function' ? window.escapeHTML(item.sinif) : (item.sinif || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
                const cardRewardXp = Math.max(0, parseInt(item.xp, 10) || 0);
                const cardPenaltyXp = getTrackingPenaltyXp(item);
                const xpRewardPill = `<span style="font-size:10.5px; background:rgba(16,185,129,0.12); color:#059669; padding:2px 7px; border-radius:4px; font-weight:700; margin-left:6px;">+${cardRewardXp} XP</span>`;
                const xpPenaltyPill = cardPenaltyXp > 0
                    ? `<span style="font-size:10.5px; background:rgba(239,68,68,0.1); color:#dc2626; padding:2px 7px; border-radius:4px; font-weight:700; margin-left:4px;">-${cardPenaltyXp} XP</span>`
                    : '';
                card.innerHTML = `<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; flex-wrap:wrap;">
                <div style="display:flex; align-items:flex-start;">
                    ${cardSelectHtml}
                    <div>
                        <span class="xp-badge"${badgeExtra}>${safeType}</span>${xpRewardPill}${xpPenaltyPill}${pasifLabel}
                        <h4 style="margin:5px 0;">${safeTitle} (${safeSinif})</h4>
                        <p style="font-size:12px; margin:0; color:var(--text-muted);">Teslim: ${doneCount} / ${totalCount} | Son Tarih: ${new Date(item.date).toLocaleString('tr-TR')}</p>
                    </div>
                </div>
                <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                ${isPassive ? `<span style="font-size:10px; color:#6b7280; white-space:nowrap;"><i class="fas fa-info-circle"></i> Tarihi değiştirerek aktif edin</span>` : ''}
                <button class="btn" style="padding:5px 12px; font-size:11px;" onclick="openEvaluation('${item.id}')">Değerlendir</button>
                <button class="btn" style="background:#25D366; padding:5px 12px; font-size:11px;" onclick="shareTrackingSummary('${item.id}')"><i class="fab fa-whatsapp"></i> WA Özet</button>
                <button class="btn" style="background:#00B2FF; padding:5px 12px; font-size:11px;" onclick="shareTrackingSummaryBip('${item.id}')" title="BiP ile Sınıf Özeti Paylaş (BiP Web)"><i class="fas fa-comment-dots"></i> BiP Özet</button>
                <button class="action-btn" style="background:#f59e0b; color:white;" onclick="editTrackingItem('${item.id}')" title="Düzenle"><i class="fas fa-pen"></i></button>
                <button class="action-btn btn-delete" onclick="deleteTrackingItem('${item.id}')"><i class="fas fa-trash"></i></button>
                </div></div>`;

                if (isPassive) {
                    passiveList.appendChild(card);
                    passiveCount++;
                } else {
                    activeList.appendChild(card);
                    activeCount++;
                }
            });

            // Aktif sayaç rozetini güncelle
            const activeCountBadge = document.getElementById('active-tracking-count-badge');
            if (activeCountBadge) {
                activeCountBadge.textContent = activeCount;
            }

            if (activeCount === 0) {
                activeList.innerHTML = `<div style="text-align:center; padding:30px 20px; color:var(--text-muted); background:var(--tab-bg); border-radius:12px; border:1px dashed var(--border);">
                    <i class="fas fa-clipboard-check" style="font-size:28px; opacity:0.4; margin-bottom:8px;"></i>
                    <p style="margin:0; font-size:13px;">Şu anda aktif ödev veya proje bulunmuyor.</p>
                </div>`;
            }

            // Pasif bölüm başlığını güncelle
            const pasifBtn = passiveList.previousElementSibling?.querySelector('button');
            if (pasifBtn) {
                const countBadge = passiveCount > 0 ? ` <span style="background:#6b7280; color:white; font-size:10px; padding:1px 6px; border-radius:10px;">${passiveCount}</span>` : '';
                pasifBtn.innerHTML = `<i class="fas fa-archive"></i> Eski Ödevler (Pasif)${countBadge}<i id="pasif-arrow" class="fas fa-chevron-down" style="margin-left:auto; transition:transform 0.3s; transform:${passiveList.style.display !== 'none' && passiveList.style.display !== '' ? 'rotate(180deg)' : 'none'}"></i>`;
            }

            checkDeadlines();
        }

        function togglePasifOdevler() {
            const list = document.getElementById('tracking-list-passive');
            const arrow = document.getElementById('pasif-arrow');
            if (!list) return;
            const isOpen = list.style.display === 'flex';
            list.style.display = isOpen ? 'none' : 'flex';
            if (arrow) arrow.style.transform = isOpen ? 'rotate(0deg)' : 'rotate(180deg)';
        }



        async function deleteTrackingItem(id) {
            const itemToDelete = trackingData.find(i => String(i.id) === String(id));
            const itemTitle = itemToDelete ? itemToDelete.title : 'Bu görevi';
            if (!confirm(`"${itemTitle}" kaydını kalıcı olarak silmek istiyor musunuz?`)) {
                return;
            }

            // 1. Yerel listeden kaldır
            trackingData = trackingData.filter(i => String(i.id) !== String(id));
            renderTrackingList();

            // 2. Doğrudan Firebase'den kalıcı olarak sil
            const safeTrackId = (typeof encodeFirebaseKey === 'function') 
                ? encodeFirebaseKey(String(id)).replace(/[\/\.\#\$\/\[\]]/g, '_') 
                : String(id);
            const altKey = itemToDelete ? itemToDelete.firebaseKey : null;

            const currentUser = (typeof firebase !== 'undefined' && firebase.auth) ? firebase.auth().currentUser : null;
            const uid = currentUser ? currentUser.uid : (window.currentUser ? window.currentUser.uid : null);

            if (uid && window.db) {
                try {
                    // Kullanıcı altındaki kaydı sil
                    await window.db.ref(`app_data/${uid}/tracking/${safeTrackId}`).remove();
                    if (altKey && altKey !== safeTrackId) {
                        await window.db.ref(`app_data/${uid}/tracking/${altKey}`).remove();
                    }

                    // Eğer admin ise main_data altındaki kopyayı da kaldır ki geri yüklenmesin
                    if (currentUser && currentUser.email === 'mremzi@gmail.com') {
                        window.db.ref(`app_data/main_data/tracking/${safeTrackId}`).remove().catch(()=>{});
                        if (altKey && altKey !== safeTrackId) {
                            window.db.ref(`app_data/main_data/tracking/${altKey}`).remove().catch(()=>{});
                        }
                    }
                    console.log(`[Firebase] Görev/Proje kalıcı olarak silindi: ${safeTrackId}`);
                } catch(err) {
                    console.error("Firebase doğrudan silme hatası:", err);
                }
            }

            // 3. Genel veritabanı diff ve localStorage senkronizasyonu
            if (typeof saveData === 'function') {
                saveData(true);
            }

            // 4. Görsel Toast bildirimi ve durum güncellemesi
            if (typeof showGlobalToast === 'function') {
                showGlobalToast(`🗑️ "${itemTitle}" başarıyla silindi ve veritabanından kaldırıldı.`, 'success');
            }
            if (typeof setDbSyncStatus === 'function') {
                setDbSyncStatus('synced', 'Kayıt Başarıyla Silindi');
            }
        }

        // ── TOPLU VE SEÇİMLİ ÖDEV SİLME İŞLEMLERİ ──
        window._trackingInlineSelectMode = false;
        window._selectedTrackingCardIds = new Set();

        async function deleteMultipleTrackingItems(ids) {
            if (!ids || ids.length === 0) return;
            const idList = Array.from(ids).map(String);
            const idSet = new Set(idList);

            // 1. Yerel listeden kaldır
            trackingData = trackingData.filter(i => !idSet.has(String(i.id)));
            window.trackingData = trackingData;

            // 2. Firebase'den doğrudan ve kalıcı sil
            const currentUser = (typeof firebase !== 'undefined' && firebase.auth) ? firebase.auth().currentUser : null;
            const uid = window.activeWorkspaceUid || (!window.isAdminUser ? currentUser?.uid : null);

            if (uid && window.db) {
                try {
                    const updates = {};
                    idList.forEach(id => {
                        const safeTrackId = (typeof encodeFirebaseKey === 'function')
                            ? encodeFirebaseKey(String(id)).replace(/[\/\.\#\$\/\[\]]/g, '_')
                            : String(id);
                        updates[`app_data/${uid}/tracking/${safeTrackId}`] = null;
                        if (currentUser && currentUser.email === 'mremzi@gmail.com') {
                            updates[`app_data/main_data/tracking/${safeTrackId}`] = null;
                        }
                    });
                    await window.db.ref().update(updates);
                    console.log(`[Firebase] ${idList.length} adet görev/proje silindi.`);
                } catch (err) {
                    console.error("Firebase toplu silme hatası:", err);
                }
            }

            // 3. Senkronizasyon ve Kaydetme
            if (typeof saveData === 'function') {
                saveData(true);
            }

            // 4. UI Yenileme
            window._selectedTrackingCardIds.clear();
            renderTrackingList();

            // 5. Toast
            if (typeof showGlobalToast === 'function') {
                showGlobalToast(`🗑️ ${idList.length} adet aktif ödev başarıyla silindi.`, 'success');
            }
            if (typeof setDbSyncStatus === 'function') {
                setDbSyncStatus('synced', `${idList.length} Kayıt Silindi`);
            }
        }
        window.deleteMultipleTrackingItems = deleteMultipleTrackingItems;

        // Kartlar üzerinden seçim modu
        function toggleTrackingInlineSelectMode() {
            window._trackingInlineSelectMode = !window._trackingInlineSelectMode;
            const btn = document.getElementById('btn-toggle-tracking-cards-select');
            const bulkBar = document.getElementById('tracking-inline-bulk-bar');

            if (btn) {
                if (window._trackingInlineSelectMode) {
                    btn.innerHTML = '<i class="fas fa-times"></i> Seçimi Kapat';
                    btn.style.background = '#fee2e2';
                    btn.style.color = '#ef4444';
                    btn.style.borderColor = '#fca5a5';
                } else {
                    btn.innerHTML = '<i class="fas fa-check-square"></i> Kartlardan Seç';
                    btn.style.background = '#f1f5f9';
                    btn.style.color = '#475569';
                    btn.style.borderColor = '#cbd5e1';
                }
            }

            if (bulkBar) {
                bulkBar.style.display = window._trackingInlineSelectMode ? 'inline-flex' : 'none';
            }

            // Tüm kartlardaki checkbox sütunlarını göster/gizle
            document.querySelectorAll('.tracking-card-checkbox-col').forEach(el => {
                el.style.display = window._trackingInlineSelectMode ? 'flex' : 'none';
            });

            if (!window._trackingInlineSelectMode) {
                window._selectedTrackingCardIds.clear();
                document.querySelectorAll('.tracking-card-select-chk').forEach(c => c.checked = false);
                document.querySelectorAll('#tracking-list-active .form-box').forEach(c => {
                    c.style.background = '';
                });
                const cnt = document.getElementById('checked-cards-count');
                if (cnt) cnt.textContent = '0';
            }
        }
        window.toggleTrackingInlineSelectMode = toggleTrackingInlineSelectMode;

        function onTrackingCardCheckboxChange(el) {
            if (!el) return;
            const id = String(el.value);
            if (el.checked) {
                window._selectedTrackingCardIds.add(id);
            } else {
                window._selectedTrackingCardIds.delete(id);
            }

            const card = document.getElementById(`tracking-card-${id}`);
            if (card) {
                card.style.background = el.checked ? 'rgba(239,68,68,0.06)' : '';
            }

            const cnt = document.getElementById('checked-cards-count');
            if (cnt) cnt.textContent = window._selectedTrackingCardIds.size;
        }
        window.onTrackingCardCheckboxChange = onTrackingCardCheckboxChange;

        function toggleSelectAllActiveTrackingCards() {
            const chks = Array.from(document.querySelectorAll('.tracking-card-select-chk'));
            const anyUnchecked = chks.some(c => !c.checked);

            chks.forEach(c => {
                c.checked = anyUnchecked;
                const id = String(c.value);
                if (anyUnchecked) {
                    window._selectedTrackingCardIds.add(id);
                } else {
                    window._selectedTrackingCardIds.delete(id);
                }
                const card = document.getElementById(`tracking-card-${id}`);
                if (card) {
                    card.style.background = anyUnchecked ? 'rgba(239,68,68,0.06)' : '';
                }
            });

            const cnt = document.getElementById('checked-cards-count');
            if (cnt) cnt.textContent = window._selectedTrackingCardIds.size;
        }
        window.toggleSelectAllActiveTrackingCards = toggleSelectAllActiveTrackingCards;

        async function deleteCheckedTrackingCards() {
            const count = window._selectedTrackingCardIds.size;
            if (count === 0) {
                alert("Lütfen silmek istediğiniz en az bir ödev seçiniz.");
                return;
            }

            if (!confirm(`Seçilen ${count} adet aktif ödev kalıcı olarak silinecek. Onaylıyor musunuz?`)) {
                return;
            }

            const ids = Array.from(window._selectedTrackingCardIds);
            await deleteMultipleTrackingItems(ids);
            toggleTrackingInlineSelectMode(); // Seçim modunu kapat
        }
        window.deleteCheckedTrackingCards = deleteCheckedTrackingCards;

        // ── LİSTE HALİNDE SEÇİMLİ SİLME MODALI KONTROLLERİ ──
        function openSelectiveDeleteTrackingModal() {
            const modal = document.getElementById('modal-selective-delete-tracking');
            if (!modal) return;

            const now = new Date();
            const activeItems = (trackingData || []).filter(item => !isTrackingItemPassive(item, now));

            const totalBadge = document.getElementById('selective-tracking-total-badge');
            if (totalBadge) totalBadge.textContent = `${activeItems.length} Aktif Ödev`;

            const searchInput = document.getElementById('selective-tracking-search');
            if (searchInput) searchInput.value = '';

            renderSelectiveTrackingModalRows(activeItems);

            const masterChk = document.getElementById('chk-selective-tracking-all');
            if (masterChk) masterChk.checked = false;

            updateModalTrackingSelectedCount();
            modal.style.display = 'flex';
        }
        window.openSelectiveDeleteTrackingModal = openSelectiveDeleteTrackingModal;

        function closeSelectiveDeleteTrackingModal() {
            const modal = document.getElementById('modal-selective-delete-tracking');
            if (modal) modal.style.display = 'none';
        }
        window.closeSelectiveDeleteTrackingModal = closeSelectiveDeleteTrackingModal;

        function renderSelectiveTrackingModalRows(items) {
            const tbody = document.getElementById('selective-tracking-table-body');
            if (!tbody) return;

            if (!items || items.length === 0) {
                tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:30px; color:var(--text-muted);"><i class="fas fa-info-circle" style="margin-right:6px;"></i>Silinebilecek aktif ödev bulunmuyor.</td></tr>`;
                return;
            }

            // Tarihe göre sırala
            const sorted = [...items].sort((a, b) => new Date(a.date) - new Date(b.date));

            let html = '';
            sorted.forEach(item => {
                const assignedStudents = getTrackingItemStudents(item);
                const totalCount = assignedStudents.length;
                const doneCount = item.submissions ? assignedStudents.filter(s => item.submissions[s.adSoyad]?.done).length : 0;
                const safeTitle = (item.title || '-').replace(/</g, "&lt;");
                const safeClass = (item.sinif || '-').replace(/</g, "&lt;");
                const safeType = (item.type || 'Ödev').replace(/</g, "&lt;");
                const dateStr = item.date ? new Date(item.date).toLocaleString('tr-TR', { day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit' }) : '-';

                html += `
                    <tr class="selective-tracking-row" data-title="${safeTitle.toLowerCase()}" data-class="${safeClass.toLowerCase()}">
                        <td style="text-align:center;">
                            <input type="checkbox" class="modal-tracking-chk" value="${item.id}" onchange="updateModalTrackingSelectedCount()" style="width:17px; height:17px; accent-color:#ef4444; cursor:pointer;">
                        </td>
                        <td><span class="xp-badge" style="font-size:10.5px;">${safeType}</span></td>
                        <td style="font-weight:600;">${safeTitle}</td>
                        <td style="text-align:center;"><span style="background:rgba(59,130,246,0.1); color:#2563eb; padding:2px 8px; border-radius:8px; font-weight:700; font-size:11px;">${safeClass}</span></td>
                        <td style="font-size:11.5px; color:var(--text-muted);">${dateStr}</td>
                        <td style="text-align:center; font-weight:700; font-size:11.5px;">${doneCount} / ${totalCount}</td>
                    </tr>
                `;
            });

            tbody.innerHTML = html;
        }

        function filterSelectiveTrackingList() {
            const query = (document.getElementById('selective-tracking-search')?.value || '').trim().toLowerCase();
            document.querySelectorAll('.selective-tracking-row').forEach(row => {
                const t = row.getAttribute('data-title') || '';
                const c = row.getAttribute('data-class') || '';
                if (!query || t.includes(query) || c.includes(query)) {
                    row.style.display = '';
                } else {
                    row.style.display = 'none';
                }
            });
            updateModalTrackingSelectedCount();
        }
        window.filterSelectiveTrackingList = filterSelectiveTrackingList;

        function onSelectAllModalTrackingCheckboxChange(checked) {
            document.querySelectorAll('.selective-tracking-row').forEach(row => {
                if (row.style.display !== 'none') {
                    const chk = row.querySelector('.modal-tracking-chk');
                    if (chk) chk.checked = checked;
                }
            });
            updateModalTrackingSelectedCount();
        }
        window.onSelectAllModalTrackingCheckboxChange = onSelectAllModalTrackingCheckboxChange;

        function toggleSelectAllModalTracking() {
            const visibleChks = Array.from(document.querySelectorAll('.selective-tracking-row'))
                .filter(r => r.style.display !== 'none')
                .map(r => r.querySelector('.modal-tracking-chk'))
                .filter(Boolean);

            const anyUnchecked = visibleChks.some(c => !c.checked);
            visibleChks.forEach(c => c.checked = anyUnchecked);

            const masterChk = document.getElementById('chk-selective-tracking-all');
            if (masterChk) masterChk.checked = anyUnchecked;

            updateModalTrackingSelectedCount();
        }
        window.toggleSelectAllModalTracking = toggleSelectAllModalTracking;

        function updateModalTrackingSelectedCount() {
            const checkedBoxes = document.querySelectorAll('.modal-tracking-chk:checked');
            const count = checkedBoxes.length;

            const countEl = document.getElementById('modal-tracking-selected-count');
            if (countEl) countEl.textContent = count;

            const btn = document.getElementById('btn-execute-selective-tracking-delete');
            if (btn) {
                btn.disabled = count === 0;
                btn.style.opacity = count > 0 ? '1' : '0.6';
                btn.innerHTML = `<i class="fas fa-trash-alt"></i> Seçilenleri Sil (${count})`;
            }
        }
        window.updateModalTrackingSelectedCount = updateModalTrackingSelectedCount;

        async function executeSelectiveDeleteTracking() {
            const checkedBoxes = Array.from(document.querySelectorAll('.modal-tracking-chk:checked'));
            const count = checkedBoxes.length;
            if (count === 0) {
                alert("Lütfen silinecek en az bir ödev seçiniz.");
                return;
            }

            if (!confirm(`Seçilen ${count} adet aktif ödev kalıcı olarak silinecektir. Bu işlem geri alınamaz.\n\nDevam etmek istiyor musunuz?`)) {
                return;
            }

            const ids = checkedBoxes.map(cb => cb.value);
            const btn = document.getElementById('btn-execute-selective-tracking-delete');
            if (btn) {
                btn.disabled = true;
                btn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> Siliniyor...`;
            }

            try {
                await deleteMultipleTrackingItems(ids);
                closeSelectiveDeleteTrackingModal();
            } finally {
                if (btn) {
                    btn.disabled = false;
                    btn.innerHTML = `<i class="fas fa-trash-alt"></i> Seçilenleri Sil`;
                }
            }
        }
        window.executeSelectiveDeleteTracking = executeSelectiveDeleteTracking;

        function editTrackingItem(id) {
            const item = trackingData.find(i => String(i.id) === String(id));
            if (!item) return;

            // Düzenle moduna geç, kaydı SILME
            _editingTrackingId = id;

            // Formu doldur
            const itemXp = Math.max(0, parseInt(item.xp, 10) || 0);
            const itemPenalty = getTrackingPenaltyXp(item);
            document.getElementById('track-type').value = item.type || 'Ödev';
            document.getElementById('track-title').value = item.title || '';
            document.getElementById('track-xp').value = itemXp;
            document.getElementById('track-penalty').value = itemPenalty;
            _trackPenaltyManuallyEdited = false;

            // Tarihi datetime-local formatına çevir
            if (item.date) {
                try {
                    const d = new Date(item.date);
                    const pad = n => String(n).padStart(2, '0');
                    document.getElementById('track-date').value =
                        `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
                } catch(e) {}
            }

            // Sınıf checkbox'larını işaretle
            document.querySelectorAll('.track-class-checkbox').forEach(cb => { cb.checked = cb.value === item.sinif; });

            // Belirli öğrenciler varsa onları da işaretle; tüm sınıf ise tamamını işaretle
            if (item.targetStudents && item.targetStudents.length > 0) {
                const studentList = document.getElementById(`student-list-${item.sinif}`);
                if (studentList) studentList.style.display = 'block';
                document.querySelectorAll(`.track-student-checkbox[data-class="${item.sinif}"]`).forEach(cb => {
                    cb.checked = item.targetStudents.includes(cb.value);
                });
            } else {
                document.querySelectorAll(`.track-student-checkbox[data-class="${item.sinif}"]`).forEach(cb => {
                    cb.checked = true;
                });
            }

            // Butonu 'Güncelle' olarak değiştir ve İptal butonunu aç
            const btn = document.getElementById('track-add-btn');
            if (btn) btn.innerHTML = '<i class="fas fa-save"></i> Güncelle';
            const cancelBtn = document.getElementById('track-cancel-edit-btn');
            if (cancelBtn) cancelBtn.style.display = 'inline-flex';
            const heading = document.getElementById('track-form-heading');
            if (heading) heading.innerHTML = '<i class="fas fa-edit" style="color:#f59e0b;"></i> Çalışmayı Düzenle';

            // Forma kaydır ve odaklan
            const titleField = document.getElementById('track-title');
            if (titleField) { titleField.scrollIntoView({ behavior: 'smooth', block: 'center' }); titleField.focus(); }
        }

        let evalSortMode = localStorage.getItem('eval_sort_mode') || 'no'; // 'no' veya 'name'
        let evalSortAsc = localStorage.getItem('eval_sort_asc') !== 'false'; // true veya false

        function setEvalSort(mode) {
            if (evalSortMode === mode) {
                evalSortAsc = !evalSortAsc;
            } else {
                evalSortMode = mode;
                evalSortAsc = true;
            }
            localStorage.setItem('eval_sort_mode', evalSortMode);
            localStorage.setItem('eval_sort_asc', evalSortAsc);
            if (activeTrackingId) {
                openEvaluation(activeTrackingId);
            }
        }
        window.setEvalSort = setEvalSort;

        function toggleEvalSortHeader() {
            if (evalSortMode === 'no') {
                if (evalSortAsc) {
                    evalSortAsc = false;
                } else {
                    evalSortMode = 'name';
                    evalSortAsc = true;
                }
            } else {
                if (evalSortAsc) {
                    evalSortAsc = false;
                } else {
                    evalSortMode = 'no';
                    evalSortAsc = true;
                }
            }
            localStorage.setItem('eval_sort_mode', evalSortMode);
            localStorage.setItem('eval_sort_asc', evalSortAsc);
            if (activeTrackingId) {
                openEvaluation(activeTrackingId);
            }
        }
        window.toggleEvalSortHeader = toggleEvalSortHeader;

        function openEvaluation(id) {
            const modalEl = document.getElementById('evaluation-modal');
            const wasModalOpen = modalEl && modalEl.style.display === 'block' && String(activeTrackingId) === String(id);
            const prevScrollTop = wasModalOpen ? (modalEl.scrollTop || 0) : 0;

            activeTrackingId = id; activeExamId = null;
            const item = trackingData.find(i => String(i.id) === String(id));
            if (!item) return;
            if (typeof syncStudentsWithTracking === 'function') syncStudentsWithTracking();
            let students = getTrackingItemStudents(item);

            // Öğrencileri ada veya numaraya göre sırala
            students.sort((a, b) => {
                if (evalSortMode === 'name') {
                    const nameA = String(a.adSoyad || '').trim();
                    const nameB = String(b.adSoyad || '').trim();
                    const res = nameA.localeCompare(nameB, 'tr-TR', { sensitivity: 'base' });
                    return evalSortAsc ? res : -res;
                } else {
                    // Numaraya göre sırala
                    const valA = parseInt(a.no, 10);
                    const valB = parseInt(b.no, 10);
                    if (!isNaN(valA) && !isNaN(valB)) {
                        const diff = valA - valB;
                        if (diff !== 0) return evalSortAsc ? diff : -diff;
                    } else if (!isNaN(valA)) {
                        return evalSortAsc ? -1 : 1;
                    } else if (!isNaN(valB)) {
                        return evalSortAsc ? 1 : -1;
                    } else {
                        const strDiff = String(a.no || '').localeCompare(String(b.no || ''), undefined, { numeric: true });
                        if (strDiff !== 0) return evalSortAsc ? strDiff : -strDiff;
                    }
                    return (a.adSoyad || '').localeCompare(b.adSoyad || '', 'tr-TR');
                }
            });

            document.getElementById('eval-title').textContent = `${item.title} - Değerlendirme`;

            const submissions = item.submissions || {};
            const rewardXp = Math.max(0, parseInt(item.xp, 10) || 0);
            const penaltyXp = getTrackingPenaltyXp(item);

            let doneCount = 0;
            let muafCount = 0;
            let getirmediCount = 0;
            let unmarkedTotalCount = 0;
            let unmarkedPendingCount = 0;
            let unmarkedPenalizedCount = 0;
            let eligibleTotalCount = 0;
            let eligibleDoneCount = 0;

            students.forEach(s => {
                if (!s || !s.adSoyad) return;
                const sub = submissions[s.adSoyad];
                const isSpecialException = Boolean(sub && (sub.absent || sub.getirmedi || sub.materyaliYok));
                if (!isSpecialException) {
                    eligibleTotalCount++;
                    if (sub && sub.done) eligibleDoneCount++;
                }

                if (sub && sub.done) {
                    doneCount++;
                } else if (sub && (sub.absent || sub.materyaliYok)) {
                    muafCount++;
                } else if (sub && sub.getirmedi) {
                    getirmediCount++;
                } else {
                    unmarkedTotalCount++;
                    if (sub && sub.unmarkedPenalized) {
                        unmarkedPenalizedCount++;
                    } else {
                        unmarkedPendingCount++;
                    }
                }
            });

            const allEligibleDone = eligibleTotalCount > 0 && eligibleDoneCount === eligibleTotalCount;
            const someEligibleDone = eligibleDoneCount > 0 && eligibleDoneCount < eligibleTotalCount;
            const remainingToMarkDone = Math.max(0, eligibleTotalCount - eligibleDoneCount);

            const infoEl = document.getElementById('eval-info');
            if (infoEl) {
                const cezaBadge = penaltyXp > 0 ? `-${penaltyXp} XP` : '0 XP';
                const bulkBtnDisabled = eligibleTotalCount === 0;
                const bulkBtnHtml = bulkBtnDisabled
                    ? `<button type="button" class="btn" id="eval-btn-toggle-all-done" disabled style="padding:5px 11px; font-size:11.5px; border-radius:7px; opacity:0.55; cursor:not-allowed; background:var(--input-bg, #f1f5f9); color:var(--text-muted); border:1px solid var(--border); font-weight:700;" title="Uygun öğrenci yok (tüm öğrenciler muaf/getirmedi durumunda)">
                            <i class="fas fa-check-double"></i> Tümünü Yapıldı Seç (0)
                       </button>`
                    : (allEligibleDone
                        ? `<button type="button" class="btn" id="eval-btn-toggle-all-done" onclick="toggleAllTrackingDone()" style="padding:5px 11px; font-size:11.5px; border-radius:7px; cursor:pointer; background:rgba(245,158,11,0.12); color:#b45309; border:1px solid rgba(245,158,11,0.4); font-weight:700; display:inline-flex; align-items:center; gap:5px;" title="İşaretli tüm 'Yapıldı' durumlarını geri al (özel durumlar korunur)">
                                <i class="fas fa-undo"></i> Tüm Yapıldı İşaretlerini Kaldır (${eligibleDoneCount})
                           </button>`
                        : `<button type="button" class="btn" id="eval-btn-toggle-all-done" onclick="toggleAllTrackingDone()" style="padding:5px 11px; font-size:11.5px; border-radius:7px; cursor:pointer; background:var(--accent, #10b981); color:#ffffff; border:none; font-weight:700; box-shadow:0 2px 5px rgba(16,185,129,0.28); display:inline-flex; align-items:center; gap:5px;" title="Gelmedi, Getirmedi ve Materyali Yok dışındaki kalan öğrencileri tek tıkla Yapıldı işaretle">
                                <i class="fas fa-check-double"></i> Tümünü Yapıldı Seç (${remainingToMarkDone})
                           </button>`);
                infoEl.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin:4px 0 10px 0;">
                    <div style="display:flex; flex-direction:column; gap:5px;">
                        <div style="font-size:13px; font-weight:600; color:var(--text-muted); display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                            <i class="fas fa-users" style="color:var(--secondary);"></i>
                            <span>${item.sinif} Sınıfı Listesi</span>
                            <span style="font-size:11px; opacity:0.8; font-weight:normal;">(${students.length} Öğrenci)</span>
                        </div>
                        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; font-size:11.5px; font-weight:600;">
                            <span style="color:var(--accent, #10b981);">Yapıldı: ${doneCount}</span>
                            <span style="opacity:0.4;">·</span>
                            <span style="color:#6b7280;">Muaf: ${muafCount}</span>
                            <span style="opacity:0.4;">·</span>
                            <span style="color:#d97706;">Getirmedi: ${getirmediCount}</span>
                            <span style="opacity:0.4;">·</span>
                            <span style="color:${unmarkedTotalCount > 0 ? '#ef4444' : 'var(--text-muted)'};">Yapmadı: ${unmarkedTotalCount}</span>
                            <span style="opacity:0.4;">·</span>
                            <span style="background:rgba(16,185,129,0.12); color:#059669; padding:1px 7px; border-radius:6px;">Ödül: +${rewardXp} XP</span>
                            <span style="background:rgba(239,68,68,0.1); color:#dc2626; padding:1px 7px; border-radius:6px;">Ceza: ${cezaBadge}</span>
                        </div>
                    </div>
                    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                        ${bulkBtnHtml}
                        <div style="display:inline-flex; align-items:center; gap:5px; background:var(--input-bg, rgba(0,0,0,0.03)); padding:4px 8px; border-radius:8px; border:1px solid var(--border, #cbd5e1);">
                            <span style="font-size:11px; font-weight:700; color:var(--text-muted); margin-right:4px;"><i class="fas fa-sort"></i> SIRALA:</span>
                            <button type="button" class="btn" onclick="setEvalSort('no')" style="padding:4px 10px; font-size:11.5px; border-radius:6px; cursor:pointer; transition:all 0.2s; ${evalSortMode === 'no' ? 'background:var(--secondary); color:#fff; font-weight:700; box-shadow:0 2px 4px rgba(59,130,246,0.3);' : 'background:transparent; color:var(--text-main); border:1px solid var(--border);'}">
                                <i class="fas ${evalSortMode === 'no' ? (evalSortAsc ? 'fa-sort-numeric-down' : 'fa-sort-numeric-up') : 'fa-sort-numeric-down'}"></i> Numaraya Göre ${evalSortMode === 'no' ? (evalSortAsc ? '(1→9)' : '(9→1)') : ''}
                            </button>
                            <button type="button" class="btn" onclick="setEvalSort('name')" style="padding:4px 10px; font-size:11.5px; border-radius:6px; cursor:pointer; transition:all 0.2s; ${evalSortMode === 'name' ? 'background:var(--secondary); color:#fff; font-weight:700; box-shadow:0 2px 4px rgba(59,130,246,0.3);' : 'background:transparent; color:var(--text-main); border:1px solid var(--border);'}">
                                <i class="fas ${evalSortMode === 'name' ? (evalSortAsc ? 'fa-sort-alpha-down' : 'fa-sort-alpha-up') : 'fa-sort-alpha-down'}"></i> Ada Göre ${evalSortMode === 'name' ? (evalSortAsc ? '(A→Z)' : '(Z→A)') : ''}
                            </button>
                        </div>
                    </div>
                </div>`;
            }

            const sortBadge = `
                <span style="display:inline-flex; align-items:center; gap:4px; font-size:11px; padding:2px 7px; border-radius:6px; margin-left:8px; vertical-align:middle; background:${evalSortMode === 'name' ? 'rgba(59,130,246,0.18)' : 'rgba(16,185,129,0.18)'}; color:${evalSortMode === 'name' ? 'var(--secondary, #2563eb)' : 'var(--accent, #059669)'}; font-weight:700;">
                    <i class="fas ${evalSortMode === 'name' ? (evalSortAsc ? 'fa-sort-alpha-down' : 'fa-sort-alpha-up') : (evalSortAsc ? 'fa-sort-numeric-down' : 'fa-sort-numeric-up')}"></i>
                    ${evalSortMode === 'name' ? (evalSortAsc ? 'Ad (A→Z)' : 'Ad (Z→A)') : (evalSortAsc ? 'No (1→9)' : 'No (9→1)')}
                </span>
            `;

            document.querySelector('#evaluation-modal thead tr').innerHTML = `
                <th onclick="toggleEvalSortHeader()" style="cursor:pointer; user-select:none; transition:background 0.2s;" title="Numaraya veya ada göre sıralamak için tıklayın">
                    <span style="display:inline-flex; align-items:center;">
                        ÖĞRENCİ ${sortBadge}
                        <i class="fas fa-sort" style="margin-left:6px; opacity:0.4; font-size:11px;"></i>
                    </span>
                </th>
                <th style="text-align:center; min-width:105px;">
                    <div style="display:flex; flex-direction:column; align-items:center; gap:3px;">
                        <span>DURUM</span>
                        <label style="cursor:${eligibleTotalCount === 0 ? 'not-allowed' : 'pointer'}; display:inline-flex; align-items:center; gap:4px; font-size:10.5px; font-weight:700; color:var(--accent, #10b981); text-transform:none; letter-spacing:0; opacity:${eligibleTotalCount === 0 ? '0.5' : '1'};" title="${eligibleTotalCount === 0 ? 'Uygun öğrenci yok' : (allEligibleDone ? 'Tüm Yapıldı işaretlerini kaldır' : 'Kalan tüm uygun öğrencileri Yapıldı seç')}">
                            <input type="checkbox" id="eval-chk-all-done" ${allEligibleDone ? 'checked' : ''} ${eligibleTotalCount === 0 ? 'disabled' : ''}>
                            <span>Tümü</span>
                        </label>
                    </div>
                </th>
                <th style="text-align:center; min-width:85px;">GELMEDİ</th>
                <th style="text-align:center; min-width:135px;">ÖDEV MATERYALİ GETİRMEDİ</th>
                <th style="text-align:center; min-width:130px;">ÖDEV MATERYALİ YOK</th>
                <th style="min-width:110px;">TESLİM ZAMANI</th>
                <th style="min-width:95px;">XP</th>
                <th style="min-width:75px;">PAYLAŞ</th>
            `;

            const masterDoneChk = document.getElementById('eval-chk-all-done');
            if (masterDoneChk) {
                masterDoneChk.checked = allEligibleDone;
                masterDoneChk.indeterminate = someEligibleDone;
                masterDoneChk.onchange = () => toggleAllTrackingDone();
            }

            const body = document.getElementById('eval-body'); body.innerHTML = '';
            students.forEach(s => {
                const sub = submissions[s.adSoyad] || {
                    done: false,
                    absent: false,
                    getirmedi: false,
                    materyaliYok: false,
                    unmarkedPenalized: false,
                    appliedPenalty: 0,
                    date: '',
                    xp: rewardXp,
                    penalty: penaltyXp
                };
                
                let xpText = '';
                if (sub.absent) {
                    xpText = '<span style="color:#6b7280; font-weight:700;">Muaf (0)</span>';
                } else if (sub.done) {
                    const doneAmt = (sub.xp !== undefined && sub.xp !== null) ? Number(sub.xp) : rewardXp;
                    xpText = `<span style="color:var(--accent); font-weight:700;">+${doneAmt}</span>`;
                } else if (sub.getirmedi) {
                    const pen = getSubAppliedPenalty(sub, item);
                    xpText = `<span style="color:#d97706; font-weight:700;">${pen > 0 ? '-' + pen : '0'}</span>`;
                } else if (sub.materyaliYok) {
                    xpText = '<span style="color:#7c3aed; font-weight:700;">Muaf (0)</span>';
                } else if (sub.unmarkedPenalized || Boolean(sub.date)) {
                    const pen = getSubAppliedPenalty(sub, item);
                    xpText = `<span style="color:var(--red, #ef4444); font-weight:700;">${pen > 0 ? '-' + pen : '0'} <span style="font-size:10px; font-weight:600;">(Yapmadı)</span></span>`;
                } else if (penaltyXp > 0) {
                    xpText = `<span style="color:#d97706; font-size:11px; font-weight:600;" title="Eksiklere Ceza İşle veya Değerlendirmeyi Bitir ile uygulanır">Yapmadı (→ -${penaltyXp})</span>`;
                } else {
                    xpText = '<span style="color:var(--text-muted); font-size:11px;">Bekliyor (0)</span>';
                }

                const escapedName = (typeof window.escapeHTML === 'function') ? window.escapeHTML(s.adSoyad) : s.adSoyad;
                const studentNo = s.no ? ((typeof window.escapeHTML === 'function') ? window.escapeHTML(s.no) : s.no) + ' - ' : '';
                const tr = document.createElement('tr');
                tr.innerHTML = `<td>${studentNo}${escapedName}</td>
                <td style="text-align:center;"><label style="cursor:pointer; display:inline-flex; align-items:center; gap:5px;"><input type="checkbox" class="eval-chk-done" ${sub.done ? 'checked' : ''} ${sub.absent ? 'disabled' : ''}> <span style="font-weight:600; color:var(--accent, #10b981);">Yapıldı</span></label></td>
                <td style="text-align:center;"><label style="cursor:pointer; display:inline-flex; align-items:center; gap:5px;"><input type="checkbox" class="eval-chk-absent" ${sub.absent ? 'checked' : ''}> <span style="font-weight:600; color:#6b7280;">Gelmedi</span></label></td>
                <td style="text-align:center;"><label style="cursor:pointer; display:inline-flex; align-items:center; gap:5px;"><input type="checkbox" class="eval-chk-getirmedi" ${sub.getirmedi ? 'checked' : ''} ${sub.absent ? 'disabled' : ''}> <span style="font-weight:600; color:#d97706;">Getirmedi</span></label></td>
                <td style="text-align:center;"><label style="cursor:pointer; display:inline-flex; align-items:center; gap:5px;"><input type="checkbox" class="eval-chk-materyali-yok" ${sub.materyaliYok ? 'checked' : ''} ${sub.absent ? 'disabled' : ''}> <span style="font-weight:600; color:#7c3aed;">Materyali Yok</span></label></td>
                <td><span style="font-size:11px;">${sub.date || '-'}</span></td>
                <td>${xpText}</td>
                <td style="display:flex;gap:4px;align-items:center;">
                    <button type="button" class="action-btn eval-btn-wa" style="color:#25D366; background:none; font-size:16px; cursor:pointer;" title="WhatsApp"><i class="fab fa-whatsapp"></i></button>
                    <button type="button" class="action-btn eval-btn-bip" style="color:#00B2FF; background:none; font-size:16px; cursor:pointer;" title="BiP ile Sonucu İlet"><i class="fas fa-comment-dots"></i></button>
                </td>`;

                const chkDone = tr.querySelector('.eval-chk-done');
                const chkAbsent = tr.querySelector('.eval-chk-absent');
                const chkGetirmedi = tr.querySelector('.eval-chk-getirmedi');
                const chkMateryaliYok = tr.querySelector('.eval-chk-materyali-yok');
                const btnWa = tr.querySelector('.eval-btn-wa');
                const btnBip = tr.querySelector('.eval-btn-bip');

                if (chkDone) chkDone.onchange = (e) => updateSubmissionStatus(s.adSoyad, 'done', e.target.checked);
                if (chkAbsent) chkAbsent.onchange = (e) => updateSubmissionStatus(s.adSoyad, 'absent', e.target.checked);
                if (chkGetirmedi) chkGetirmedi.onchange = (e) => updateSubmissionStatus(s.adSoyad, 'getirmedi', e.target.checked);
                if (chkMateryaliYok) chkMateryaliYok.onchange = (e) => updateSubmissionStatus(s.adSoyad, 'materyaliYok', e.target.checked);
                if (btnWa) btnWa.onclick = () => shareStudentResult(String(id), s.adSoyad);
                if (btnBip) btnBip.onclick = () => shareStudentResultBip(String(id), s.adSoyad);

                body.appendChild(tr);
            });
            const finishBtn = document.getElementById('finish-evaluation-btn');
            if (finishBtn) finishBtn.style.display = 'inline-block';

            const applyPenaltyBtn = document.getElementById('apply-unmarked-penalties-btn');
            if (applyPenaltyBtn) {
                applyPenaltyBtn.style.display = 'inline-flex';
                if (unmarkedPendingCount > 0) {
                    applyPenaltyBtn.disabled = false;
                    applyPenaltyBtn.style.opacity = '1';
                    applyPenaltyBtn.style.cursor = 'pointer';
                    applyPenaltyBtn.style.background = '#dc2626';
                    applyPenaltyBtn.style.color = '#ffffff';
                    applyPenaltyBtn.innerHTML = penaltyXp > 0
                        ? `<i class="fas fa-minus-circle"></i> Eksiklere -${penaltyXp} XP İşle (${unmarkedPendingCount} Öğrenci)`
                        : `<i class="fas fa-user-times"></i> Eksikleri Yapmadı İşle (${unmarkedPendingCount} Öğrenci)`;
                } else {
                    applyPenaltyBtn.disabled = true;
                    applyPenaltyBtn.style.opacity = '0.7';
                    applyPenaltyBtn.style.cursor = 'default';
                    applyPenaltyBtn.style.background = '#10b981';
                    applyPenaltyBtn.style.color = '#ffffff';
                    applyPenaltyBtn.innerHTML = (unmarkedPenalizedCount > 0 || item.unmarkedPenaltiesApplied)
                        ? '<i class="fas fa-check-circle"></i> Eksik Cezaları İşlendi ✓'
                        : '<i class="fas fa-check-circle"></i> Eksik Öğrenci Yok ✓';
                }
            }
            if (modalEl) {
                modalEl.style.display = 'block';
                if (wasModalOpen) {
                    modalEl.scrollTop = prevScrollTop;
                }
            }
        }

        /**
         * Tek bir öğrencinin ödev teslim durumunu (done / absent / getirmedi / materyaliYok)
         * XP ve ceza iadeleriyle birlikte atomik olarak bellek üzerinde günceller.
         * Toplu işlemlerde N×DOM/Firebase çağrısı oluşturmadan güvenle yeniden kullanılır.
         */
        function applySingleSubmissionTransition(item, name, field, value, nowStr, nowIso) {
            if (!item || !name) return { changed: false, refundedPenalty: 0 };
            if (!item.submissions) item.submissions = {};
            const currentXpReward = Math.max(0, parseInt(item.xp, 10) || 0);
            const currentPenaltyXp = getTrackingPenaltyXp(item);
            if (!item.submissions[name]) {
                item.submissions[name] = {
                    done: false,
                    absent: false,
                    getirmedi: false,
                    materyaliYok: false,
                    unmarkedPenalized: false,
                    appliedPenalty: 0,
                    date: '',
                    xp: currentXpReward,
                    penalty: currentPenaltyXp
                };
            }

            const sub = item.submissions[name];
            if (Boolean(sub[field]) === Boolean(value)) return { changed: false, refundedPenalty: 0 };

            const sIdx = findTrackingStudentIndex(item, name);
            const tsStr = nowStr || new Date().toLocaleString('tr-TR');
            const tsIso = nowIso || new Date().toISOString();

            const prevDone = !!sub.done;
            const prevAbsent = !!sub.absent;
            const prevGetirmedi = !!sub.getirmedi;
            const prevMateryaliYok = !!sub.materyaliYok;
            const prevUnmarkedPenalized = !!sub.unmarkedPenalized;
            const prevLegacyUnmarked = (!prevDone && !prevAbsent && !prevGetirmedi && !prevMateryaliYok && !prevUnmarkedPenalized && Boolean(sub.date));
            const wasUnmarkedPenalized = prevUnmarkedPenalized || prevLegacyUnmarked;

            // Özel optimizasyon 1: Yapmadı (-oldPen) → Getirmedi (-newPen) çift log önlemi
            if (wasUnmarkedPenalized && field === 'getirmedi' && value === true) {
                const oldPen = getSubAppliedPenalty(sub, item);
                const newPen = currentPenaltyXp;
                sub.done = false;
                sub.absent = false;
                sub.materyaliYok = false;
                sub.getirmedi = true;
                sub.unmarkedPenalized = false;
                sub.penalty = newPen;
                sub.appliedPenalty = newPen;
                sub.date = tsStr;
                if (sIdx !== -1 && oldPen !== newPen) {
                    if (!studentData[sIdx].xpLogs) studentData[sIdx].xpLogs = [];
                    const delta = oldPen - newPen;
                    studentData[sIdx].xp = (studentData[sIdx].xp || 0) + delta;
                    studentData[sIdx].xpLogs.push({
                        reason: `${item.title} (Yapmadı → Materyal Getirmedi Farkı)`,
                        amount: delta,
                        date: tsIso
                    });
                }
                return { changed: true, refundedPenalty: 0 };
            }

            // Özel optimizasyon 2: Cezalar işlenmiş ödevde Getirmedi (-oldPen) tiki kaldırılınca doğrudan Yapmadı (-newPen) geçişi
            if (prevGetirmedi && field === 'getirmedi' && value === false && (item.unmarkedPenaltiesApplied || item.isEvaluated)) {
                const oldPen = getSubAppliedPenalty(sub, item);
                const newPen = currentPenaltyXp;
                sub.done = false;
                sub.absent = false;
                sub.materyaliYok = false;
                sub.getirmedi = false;
                sub.unmarkedPenalized = true;
                sub.penalty = newPen;
                sub.appliedPenalty = newPen;
                sub.date = tsStr;
                if (sIdx !== -1 && oldPen !== newPen) {
                    if (!studentData[sIdx].xpLogs) studentData[sIdx].xpLogs = [];
                    const delta = oldPen - newPen;
                    studentData[sIdx].xp = (studentData[sIdx].xp || 0) + delta;
                    studentData[sIdx].xpLogs.push({
                        reason: `${item.title} (Materyal Getirmedi → Yapmadı Farkı)`,
                        amount: delta,
                        date: tsIso
                    });
                }
                return { changed: true, refundedPenalty: 0 };
            }

            // 1. Önceki durumu nötrle (revert)
            let refundedPenalty = 0;
            if (sIdx !== -1) {
                if (!studentData[sIdx].xpLogs) studentData[sIdx].xpLogs = [];
                if (prevDone) {
                    const oldAmt = (sub.xp !== undefined && sub.xp !== null) ? Number(sub.xp) : currentXpReward;
                    if (oldAmt !== 0) {
                        studentData[sIdx].xp = (studentData[sIdx].xp || 0) - oldAmt;
                        studentData[sIdx].xpLogs.push({ reason: `${item.title} (İptal)`, amount: -oldAmt, date: tsIso });
                    }
                } else if (prevGetirmedi) {
                    const oldAmt = getSubAppliedPenalty(sub, item);
                    if (oldAmt > 0) {
                        refundedPenalty = oldAmt;
                        studentData[sIdx].xp = (studentData[sIdx].xp || 0) + oldAmt;
                        studentData[sIdx].xpLogs.push({ reason: `${item.title} (Materyal Getirmedi İptal)`, amount: oldAmt, date: tsIso });
                    }
                } else if (wasUnmarkedPenalized) {
                    const oldAmt = getSubAppliedPenalty(sub, item);
                    if (oldAmt > 0) {
                        refundedPenalty = oldAmt;
                        studentData[sIdx].xp = (studentData[sIdx].xp || 0) + oldAmt;
                        studentData[sIdx].xpLogs.push({ reason: `${item.title} (Yapmadı Cezası İptal)`, amount: oldAmt, date: tsIso });
                    }
                }
            }

            sub.unmarkedPenalized = false;
            sub.appliedPenalty = 0;

            // 2. Yeni durumu uygula
            sub[field] = value;

            if (field === 'absent') {
                if (value === true) {
                    sub.done = false;
                    sub.getirmedi = false;
                    sub.materyaliYok = false;
                    sub.date = tsStr;
                } else {
                    sub.date = '';
                }
            } else if (field === 'done') {
                if (value === true) {
                    sub.absent = false;
                    sub.getirmedi = false;
                    sub.materyaliYok = false;
                    sub.date = tsStr;
                    sub.xp = currentXpReward;
                    if (sIdx !== -1 && currentXpReward !== 0) {
                        studentData[sIdx].xp = (studentData[sIdx].xp || 0) + currentXpReward;
                        studentData[sIdx].xpLogs.push({ reason: `${item.title} (Tamamladı)`, amount: currentXpReward, date: tsIso });
                    }
                } else {
                    sub.date = '';
                }
            } else if (field === 'getirmedi') {
                if (value === true) {
                    sub.done = false;
                    sub.absent = false;
                    sub.materyaliYok = false;
                    sub.date = tsStr;
                    sub.penalty = currentPenaltyXp;
                    sub.appliedPenalty = currentPenaltyXp;
                    if (sIdx !== -1 && currentPenaltyXp > 0) {
                        studentData[sIdx].xp = (studentData[sIdx].xp || 0) - currentPenaltyXp;
                        studentData[sIdx].xpLogs.push({ reason: `${item.title} (Materyal Getirmedi)`, amount: -currentPenaltyXp, date: tsIso });
                    }
                } else {
                    sub.date = '';
                }
            } else if (field === 'materyaliYok') {
                if (value === true) {
                    sub.done = false;
                    sub.absent = false;
                    sub.getirmedi = false;
                    sub.date = tsStr;
                    // Materyali Yok durumunda muaf (0 XP) sayılır, ceza uygulanmaz.
                } else {
                    sub.date = '';
                }
            }

            // 3. Cezalar zaten işlenmiş / değerlendirilmiş ödevde satır boşa düşerse anında Yapmadı cezası uygula
            if (isTrackingSubUnmarked(sub) && (item.unmarkedPenaltiesApplied || item.isEvaluated)) {
                sub.unmarkedPenalized = true;
                sub.penalty = currentPenaltyXp;
                sub.appliedPenalty = currentPenaltyXp;
                sub.date = tsStr;
                if (sIdx !== -1 && currentPenaltyXp > 0) {
                    if (!studentData[sIdx].xpLogs) studentData[sIdx].xpLogs = [];
                    studentData[sIdx].xp = (studentData[sIdx].xp || 0) - currentPenaltyXp;
                    studentData[sIdx].xpLogs.push({ reason: `${item.title} (Yapmadı)`, amount: -currentPenaltyXp, date: tsIso });
                }
            }

            return { changed: true, refundedPenalty };
        }

        window.updateSubmissionStatus = function(name, field, value) {
            const item = trackingData.find(i => String(i.id) === String(activeTrackingId));
            if (!item) return;

            const result = applySingleSubmissionTransition(
                item,
                name,
                field,
                value,
                new Date().toLocaleString('tr-TR'),
                new Date().toISOString()
            );
            if (!result.changed) return;

            if (typeof renderStudentTable === 'function') renderStudentTable();
            renderTrackingList();
            if (typeof saveData === 'function') saveData();
            openEvaluation(activeTrackingId);
        };

        /**
         * Ödev & Proje Değerlendirme modalında DURUM sütunu için "Tümünü Yapıldı Seç / Kaldır".
         * - Gelmedi, Getirmedi ve Materyali Yok işaretli istisna öğrencilere dokunmaz (Seçenek A).
         * - Kalan uygun öğrenciler varsa tek tıkla hepsini Yapıldı (+XP) yapar; tamamı zaten Yapıldı ise
         *   onay penceresiyle işaretleri geri alır (Seçenek A).
         * - Tüm öğrenciler için tek seferde DOM yenileme ve tek saveData(true) çağrısı yapar.
         */
        window.toggleAllTrackingDone = function() {
            if (!activeTrackingId) return;
            const item = trackingData.find(i => String(i.id) === String(activeTrackingId));
            if (!item) return;

            const students = getTrackingItemStudents(item);
            const submissions = item.submissions || {};

            const eligible = students.filter(s => {
                if (!s || !s.adSoyad) return false;
                const sub = submissions[s.adSoyad];
                return !(sub && (sub.absent || sub.getirmedi || sub.materyaliYok));
            });

            if (eligible.length === 0) {
                openEvaluation(activeTrackingId);
                return;
            }

            const eligibleDone = eligible.filter(s => submissions[s.adSoyad] && submissions[s.adSoyad].done);
            const shouldMarkDone = eligibleDone.length < eligible.length;
            const rewardXp = Math.max(0, parseInt(item.xp, 10) || 0);
            const penaltyXp = getTrackingPenaltyXp(item);
            const penaltiesActive = Boolean(item.unmarkedPenaltiesApplied || item.isEvaluated);

            // Yalnızca toplu geri alma (tüm Yapıldı işaretlerini kaldırma) işleminde dinamik onay sor
            if (!shouldMarkDone) {
                const count = eligibleDone.length;
                let confirmMsg = `${count} öğrencinin "Yapıldı" işareti kaldırılacak ve verilen +${rewardXp} XP puanları geri düşülecek.\n\nOnaylıyor musunuz?`;
                if (penaltiesActive && penaltyXp > 0) {
                    confirmMsg = `Bu ödevde eksik cezaları aktif.\n\n${count} öğrencinin "Yapıldı" işareti kaldırılacak (+${rewardXp} XP geri alınacak ve her birine -${penaltyXp} XP Yapmadı cezası işlenecek).\n\nOnaylıyor musunuz?`;
                } else if (rewardXp === 0) {
                    confirmMsg = `${count} öğrencinin "Yapıldı" işareti kaldırılacak.\n\nOnaylıyor musunuz?`;
                }
                if (!confirm(confirmMsg)) {
                    // Tarayıcının tıklama anında değiştirdiği master checkbox görselini eski haline senkronla
                    const masterChk = document.getElementById('eval-chk-all-done');
                    if (masterChk) {
                        masterChk.checked = true;
                        masterChk.indeterminate = false;
                    }
                    return;
                }
            }

            const nowStr = new Date().toLocaleString('tr-TR');
            const nowIso = new Date().toISOString();
            let changedCount = 0;
            let refundedCount = 0;

            eligible.forEach(s => {
                const sub = submissions[s.adSoyad];
                const isCurrentlyDone = Boolean(sub && sub.done);
                if (shouldMarkDone && isCurrentlyDone) return;
                if (!shouldMarkDone && !isCurrentlyDone) return;

                const res = applySingleSubmissionTransition(item, s.adSoyad, 'done', shouldMarkDone, nowStr, nowIso);
                if (res.changed) {
                    changedCount++;
                    if (res.refundedPenalty > 0) refundedCount++;
                }
            });

            if (changedCount === 0) {
                openEvaluation(activeTrackingId);
                return;
            }

            if (typeof renderStudentTable === 'function') renderStudentTable();
            renderTrackingList();
            if (typeof saveData === 'function') saveData(true);
            openEvaluation(activeTrackingId);

            if (typeof showGlobalToast === 'function') {
                if (shouldMarkDone) {
                    const refundNote = refundedCount > 0 ? ` (${refundedCount} öğrencinin eski cezası iade edildi)` : '';
                    const xpNote = rewardXp > 0 ? ` (+${rewardXp} XP)` : '';
                    showGlobalToast(`✅ ${changedCount} öğrenci "Yapıldı"${xpNote} olarak işaretlendi.${refundNote}`, 'success');
                } else {
                    const penNote = (penaltiesActive && penaltyXp > 0) ? ` ve -${penaltyXp} XP Yapmadı cezası işlendi` : '';
                    showGlobalToast(`↺ ${changedCount} öğrencinin "Yapıldı" işareti kaldırıldı${penNote}.`, 'info');
                }
            }
        };

        window.finishEvaluation = function() {
            if (!activeTrackingId) return;
            const item = trackingData.find(i => String(i.id) === String(activeTrackingId));
            if (!item) return;

            const pending = getUnmarkedPendingStudents(item);
            const penaltyXp = getTrackingPenaltyXp(item);
            let confirmMsg = 'Bu değerlendirmeyi bitirmek ve ödevi pasife almak istediğinize emin misiniz?';
            if (pending.length > 0 && penaltyXp > 0) {
                confirmMsg = `${pending.length} yapmayan öğrenciye -${penaltyXp} XP (toplam -${pending.length * penaltyXp} XP) ceza işlenip ödev pasife alınacak.\n\nOnaylıyor musunuz?`;
            } else if (pending.length > 0) {
                confirmMsg = `${pending.length} yapmayan öğrenci işaretlenip ödev pasife alınacak.\n\nOnaylıyor musunuz?`;
            }
            if (!confirm(confirmMsg)) return;

            const result = applyUnmarkedTrackingPenalties(item);
            item.isEvaluated = true;
            if (typeof renderStudentTable === 'function') renderStudentTable();
            renderTrackingList();
            if (typeof saveData === 'function') saveData(true);
            if (typeof window.closeEvaluation === 'function') {
                window.closeEvaluation();
            } else {
                closeEvaluation();
            }
            if (typeof showGlobalToast === 'function' && result.count > 0 && result.penaltyPerStudent > 0) {
                showGlobalToast(`✅ ${result.count} yapmayan öğrenciye -${result.penaltyPerStudent} XP işlendi ve ödev pasife alındı.`, 'success');
            }
        }
        function closeEvaluation() {
            const modal = document.getElementById('evaluation-modal');
            if (modal) modal.style.display = 'none';
            activeTrackingId = null;
            activeExamId = null;
            const applyPenaltyBtn = document.getElementById('apply-unmarked-penalties-btn');
            if (applyPenaltyBtn) applyPenaltyBtn.style.display = 'none';
            if (typeof saveData === 'function') saveData(true);
        }

        function maskStudentNameKVKK(fullName, maskChar = '*') {
            if (!fullName) return '';
            return String(fullName).trim().split(/\s+/).map(part => {
                if (part.length <= 1) return part;
                return part.charAt(0) + maskChar.repeat(Math.max(1, Math.min(part.length - 1, 3)));
            }).join(' ');
        }

        function buildTrackingSummaryText(id, platform = 'wa') {
            const item = trackingData.find(i => String(i.id) === String(id)); if (!item) return '';
            if (typeof syncStudentsWithTracking === 'function') syncStudentsWithTracking();
            let students = getTrackingItemStudents(item);
            students.sort((a, b) => (parseInt(a.no) || 0) - (parseInt(b.no) || 0));

            const isBip = platform === 'bip';
            const b = isBip ? '' : '*';
            const iTag = isBip ? '' : '_';
            const maskChar = isBip ? '•' : '*';

            const submissions = item.submissions || {};
            const effectivePenalty = getTrackingPenaltyXp(item);
            let text = `📍 ${b}${item.type.toUpperCase()} BİLGİLENDİRMESİ${b}\n📝 ${b}Konu:${b} ${item.title}\n🏫 ${b}Sınıf:${b} ${item.sinif}\n⏰ ${b}Son Tarih:${b} ${new Date(item.date).toLocaleString('tr-TR')}`;
            if (item.xp) text += `\n⭐ ${b}Puan:${b} +${item.xp} XP` + (effectivePenalty > 0 ? ` (Eksik: -${effectivePenalty} XP)` : '');

            // Gerçek değerlendirme bayrakları varsa yapanlar ve yapmayanlar mesajda gösterilir
            const hasEvaluations = !!item.unmarkedPenaltiesApplied || Object.values(submissions).some(
                sub => sub && (sub.done || sub.absent || sub.getirmedi || sub.materyaliYok || sub.unmarkedPenalized)
            );
            if (hasEvaluations && students.length > 0) {
                const done = students.filter(s => submissions[s.adSoyad]?.done).map(s => (s.no ? s.no + ' - ' : '') + s.adSoyad);
                const absent = students.filter(s => submissions[s.adSoyad]?.absent).map(s => (s.no ? s.no + ' - ' : '') + s.adSoyad);
                const getirmedi = students.filter(s => submissions[s.adSoyad]?.getirmedi).map(s => (s.no ? s.no + ' - ' : '') + maskStudentNameKVKK(s.adSoyad, maskChar));
                const materyaliYok = students.filter(s => submissions[s.adSoyad]?.materyaliYok).map(s => (s.no ? s.no + ' - ' : '') + maskStudentNameKVKK(s.adSoyad, maskChar));
                // Toplu veli gruplarında eksik teslim isimleri maskelenir
                const notDone = students.filter(s => !submissions[s.adSoyad]?.done && !submissions[s.adSoyad]?.absent && !submissions[s.adSoyad]?.getirmedi && !submissions[s.adSoyad]?.materyaliYok).map(s => (s.no ? s.no + ' - ' : '') + maskStudentNameKVKK(s.adSoyad, maskChar));

                text += `\n\n✅ ${b}TAMAMLAYANLAR (${done.length} / ${students.length}):${b}\n` + (done.length > 0 ? '🔷 ' + done.join('\n🔷 ') : 'Henüz teslim eden yok');
                if (getirmedi.length > 0) {
                    text += `\n\n📦 ${b}ÖDEV MATERYALİ GETİRMEYENLER (${getirmedi.length}):${b}\n🔷 ` + getirmedi.join('\n🔷 ');
                }
                if (materyaliYok.length > 0) {
                    text += `\n\n⚠️ ${b}ÖDEV MATERYALİ OLMAYANLAR (${materyaliYok.length}):${b}\n🔷 ` + materyaliYok.join('\n🔷 ');
                }
                text += `\n\n❌ ${b}EKSİK OLANLAR (${notDone.length} / ${students.length}):${b}\n` + (notDone.length > 0 ? '🔸 ' + notDone.join('\n🔸 ') : 'Herkes tamamladı! 🎉');
                text += `\n\n⚪ ${b}GELMEYENLER (${absent.length}):${b}\n` + (absent.length > 0 ? '▫️ ' + absent.join('\n▫️ ') : 'Gelmeyen öğrenci yok');
                text += `\n\n🔒 ${b}Not:${b} Bireysel öğrenci durumları için veli bilgilendirme mesajı ayrıca iletilebilir.`;
            }
            text += `\n\n${iTag}Proje Tabanlı Ders İşleme Sistemi — otomatik oluşturulmuştur.${iTag}`;
            return text;
        }

        function shareTrackingSummary(id) {
            const text = buildTrackingSummaryText(id, 'wa');
            if (!text) return;
            window.open(`https://api.whatsapp.com/send/?text=${encodeURIComponent(text)}`, '_blank');
        }

        function shareTrackingSummaryBip(id) {
            const item = trackingData.find(i => String(i.id) === String(id));
            const text = buildTrackingSummaryText(id, 'bip');
            if (!text) return;
            if (typeof window.shareViaBip === 'function') {
                window.shareViaBip(text, `${item?.sinif || ''} - ${item?.title || ''} Özeti`);
            } else {
                window.copyTextToClipboard ? window.copyTextToClipboard(text) : null;
                window.open(`https://web.bip.com/`, '_blank');
            }
        }

        function buildStudentResultText(id, name, platform = 'wa') {
            const item = trackingData.find(i => String(i.id) === String(id)); if (!item) return '';
            const sub = (item.submissions && item.submissions[name]) ? item.submissions[name] : { done: false, absent: false, getirmedi: false, materyaliYok: false, unmarkedPenalized: false, date: '' };
            const rewardXp = (sub.xp !== undefined && sub.xp !== null) ? Number(sub.xp) : (Number(item.xp) || 0);
            let durumText = '';
            if (sub.absent) {
                durumText = '⚪ Gelmedi / Muaf (0 XP)';
            } else if (sub.done) {
                durumText = '✅ Tamamlandı (+' + rewardXp + ' XP)';
            } else if (sub.getirmedi) {
                const pen = getSubAppliedPenalty(sub, item);
                durumText = '📦 Ödev Materyali Getirmedi (' + (pen > 0 ? '-' + pen : '0') + ' XP)';
            } else if (sub.materyaliYok) {
                durumText = '⚠️ Ödev Materyali Yok (0 XP)';
            } else if (sub.unmarkedPenalized || Boolean(sub.date)) {
                const pen = getSubAppliedPenalty(sub, item);
                durumText = '❌ Yapmadı / Teslim Edilmedi (' + (pen > 0 ? '-' + pen : '0') + ' XP)';
            } else {
                durumText = '⏳ Henüz Teslim Edilmedi / Bekliyor (0 XP)';
            }
            const isBip = platform === 'bip';
            const b = isBip ? '' : '*';
            const iTag = isBip ? '' : '_';

            return `🎯 ${b}${(item.type || 'ÖDEV').toUpperCase()} DEĞERLENDİRME${b}
👤 ${b}Öğrenci:${b} ${name}
🏫 ${b}Sınıf:${b} ${item.sinif || '-'}
📌 ${b}Çalışma:${b} ${item.title || '-'}
📅 ${b}Tarih:${b} ${item.date ? new Date(item.date).toLocaleString('tr-TR') : '-'}
📊 ${b}Sonuç / Durum:${b} ${durumText}

${iTag}Proje Tabanlı Ders İşleme Sistemi — otomatik oluşturulmuştur.${iTag}`;
        }

        function shareStudentResult(id, name) {
            const text = buildStudentResultText(id, name, 'wa');
            if (!text) return;
            window.open(`https://api.whatsapp.com/send/?text=${encodeURIComponent(text)}`, '_blank');
        }

        function shareStudentResultBip(id, name) {
            const item = trackingData.find(i => String(i.id) === String(id));
            const text = buildStudentResultText(id, name, 'bip');
            if (!text) return;
            const matchedIdx = findTrackingStudentIndex(item, name);
            const studentObj = (matchedIdx !== -1 && Array.isArray(studentData))
                ? studentData[matchedIdx]
                : (window.studentData || []).find(s => s.adSoyad === name || String(s.id) === String(name) || String(s.no) === String(name));
            const phone = studentObj?.telefon || studentObj?.veliTel || studentObj?.veliTelefon || studentObj?.tel || '';

            if (typeof window.shareViaBip === 'function') {
                window.shareViaBip(text, `${name} - ${item?.title || ''}`, phone);
            } else {
                window.copyTextToClipboard ? window.copyTextToClipboard(text) : null;
                window.open(`https://web.bip.com/`, '_blank');
            }
        }

        window.openEvaluation = openEvaluation;
        window.renderTrackingList = renderTrackingList;
        window.addTrackingItem = addTrackingItem;
        window.buildTrackingSummaryText = buildTrackingSummaryText;
        window.shareTrackingSummary = shareTrackingSummary;
        window.shareTrackingSummaryBip = shareTrackingSummaryBip;
        window.buildStudentResultText = buildStudentResultText;
        window.shareStudentResult = shareStudentResult;
        window.shareStudentResultBip = shareStudentResultBip;
