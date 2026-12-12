/**
 * generate_gorusme_belgesi_pdf.js
 * LGS Bilişsel Koçluk Görüşme Protokolü ve Öğrenci Görüşme Belgesi PDF Oluşturucu
 * 
 * Çalıştırma: node PDF/generate_gorusme_belgesi_pdf.js
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PDF_DIR = __dirname;
const OUTPUT_PDF = path.join(PDF_DIR, "GorusmeBelgesi.pdf");
const TEMP_HTML = path.join(PDF_DIR, "_temp_gorusme_belgesi.html");

const HTML_CONTENT = `<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <title>LGS Bilişsel Koçluk Öğrenci Görüşme Belgesi ve Protokolü</title>
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;700&display=swap');

        @page {
            size: A4 portrait;
            margin: 0;
        }

        *, *::before, *::after {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
        }

        body {
            margin: 0;
            padding: 0;
            background-color: #f1f5f9;
            font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            color: #1e293b;
            font-size: 11px;
            line-height: 1.45;
        }

        .page-sheet {
            width: 210mm;
            min-height: 297mm;
            height: 297mm;
            margin: 0 auto;
            padding: 12mm 14mm;
            background: #ffffff;
            position: relative;
            page-break-after: always;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            box-shadow: 0 4px 20px rgba(0,0,0,0.08);
        }

        @media print {
            body { background: none; }
            .page-sheet {
                box-shadow: none;
                margin: 0;
                width: 210mm;
                height: 297mm;
                min-height: 297mm;
            }
        }

        /* HEADER */
        .header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            border-bottom: 2px solid #4f46e5;
            padding-bottom: 8px;
            margin-bottom: 10px;
        }
        .header-title-box {
            display: flex;
            align-items: center;
            gap: 12px;
        }
        .header-badge {
            background: linear-gradient(135deg, #4f46e5, #3b82f6);
            color: #ffffff;
            width: 38px;
            height: 38px;
            border-radius: 10px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-weight: 800;
            font-size: 16px;
            box-shadow: 0 4px 10px rgba(79, 70, 229, 0.3);
        }
        .header h1 {
            font-size: 15px;
            font-weight: 800;
            color: #0f172a;
            margin: 0;
            letter-spacing: -0.3px;
            text-transform: uppercase;
        }
        .header p {
            font-size: 9.5px;
            color: #64748b;
            margin: 2px 0 0 0;
            font-weight: 600;
        }
        .header-meta {
            text-align: right;
            font-size: 9px;
            color: #475569;
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            padding: 4px 8px;
            border-radius: 6px;
        }

        /* SECTION STYLING */
        .section-title {
            font-size: 10.5px;
            font-weight: 800;
            color: #1e1b4b;
            background: #eef2ff;
            border-left: 3px solid #4f46e5;
            padding: 4px 8px;
            margin-bottom: 6px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            border-radius: 0 4px 4px 0;
            text-transform: uppercase;
            letter-spacing: 0.3px;
        }
        .section-title span.tag {
            font-size: 8px;
            background: #4f46e5;
            color: #fff;
            padding: 1px 6px;
            border-radius: 10px;
            font-weight: 700;
        }

        /* PROTOCOL CARDS (PAGE 1) */
        .step-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 8px;
            margin-bottom: 8px;
        }
        .step-card {
            border: 1px solid #e2e8f0;
            border-radius: 7px;
            padding: 7px 9px;
            background: #ffffff;
            border-top: 3px solid #6366f1;
            box-shadow: 0 1px 3px rgba(0,0,0,0.02);
        }
        .step-card.warning-card { border-top-color: #f59e0b; }
        .step-card.success-card { border-top-color: #10b981; }
        .step-card.danger-card  { border-top-color: #ef4444; }
        .step-card.purple-card  { border-top-color: #8b5cf6; }
        .step-card.blue-card    { border-top-color: #0284c7; }

        .step-header {
            display: flex;
            align-items: center;
            gap: 6px;
            margin-bottom: 4px;
        }
        .step-num {
            background: #0f172a;
            color: #fff;
            font-size: 9px;
            font-weight: 800;
            width: 17px;
            height: 17px;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
        }
        .step-title {
            font-weight: 700;
            font-size: 10px;
            color: #0f172a;
        }
        .step-desc {
            font-size: 8.5px;
            color: #475569;
            line-height: 1.35;
            margin-bottom: 4px;
        }
        .step-bullets {
            margin: 0;
            padding-left: 14px;
            font-size: 8.5px;
            color: #334155;
        }
        .step-bullets li {
            margin-bottom: 2px;
        }
        .step-bullets strong {
            color: #0f172a;
        }

        /* TABLES */
        table.doc-table {
            width: 100%;
            border-collapse: collapse;
            font-size: 8.5px;
            margin-bottom: 8px;
        }
        table.doc-table th {
            background: #f1f5f9;
            color: #334155;
            font-weight: 700;
            text-align: left;
            padding: 4px 6px;
            border: 1px solid #cbd5e1;
            text-transform: uppercase;
            font-size: 8px;
        }
        table.doc-table td {
            padding: 4px 6px;
            border: 1px solid #cbd5e1;
            color: #1e293b;
            vertical-align: middle;
        }

        /* FORM ELEMENTS (PAGE 2) */
        .form-grid-info {
            display: grid;
            grid-template-columns: 2fr 1fr 1fr 1.2fr;
            gap: 6px;
            margin-bottom: 8px;
            background: #f8fafc;
            border: 1px solid #cbd5e1;
            padding: 8px;
            border-radius: 6px;
        }
        .form-field {
            display: flex;
            flex-direction: column;
            gap: 2px;
        }
        .form-field label {
            font-size: 8px;
            font-weight: 700;
            color: #475569;
            text-transform: uppercase;
        }
        .form-field .field-box {
            background: #fff;
            border: 1px dashed #94a3b8;
            height: 22px;
            border-radius: 4px;
            display: flex;
            align-items: center;
            padding: 0 6px;
            font-size: 9px;
            font-weight: 600;
            color: #0f172a;
        }

        .net-grid {
            display: grid;
            grid-template-columns: repeat(6, 1fr) 1.2fr;
            gap: 4px;
            margin-bottom: 8px;
        }
        .net-box {
            border: 1px solid #cbd5e1;
            border-radius: 5px;
            padding: 4px;
            text-align: center;
            background: #fff;
        }
        .net-box.total-box {
            background: #eef2ff;
            border-color: #818cf8;
        }
        .net-box-label {
            font-size: 7.5px;
            font-weight: 700;
            color: #475569;
            text-transform: uppercase;
            border-bottom: 1px solid #e2e8f0;
            padding-bottom: 2px;
            margin-bottom: 3px;
        }
        .net-box-inputs {
            display: flex;
            justify-content: center;
            gap: 3px;
            font-size: 8.5px;
            font-weight: 600;
        }
        .net-slot {
            width: 100%;
            height: 18px;
            border: 1px dashed #cbd5e1;
            border-radius: 3px;
            background: #f8fafc;
            line-height: 18px;
            font-family: 'JetBrains Mono', monospace;
            font-size: 8.5px;
        }

        /* PIRAMIT VE ANALIZ KUTUSU */
        .analysis-grid {
            display: grid;
            grid-template-columns: 1.1fr 1fr;
            gap: 8px;
            margin-bottom: 8px;
        }
        .analysis-card {
            border: 1px solid #cbd5e1;
            border-radius: 6px;
            padding: 7px;
            background: #ffffff;
        }
        .analysis-card-title {
            font-size: 9px;
            font-weight: 700;
            color: #0f172a;
            border-bottom: 1px solid #e2e8f0;
            padding-bottom: 3px;
            margin-bottom: 5px;
            display: flex;
            align-items: center;
            justify-content: space-between;
        }

        /* CHECKBOX / PILL LIST */
        .pill-list {
            display: flex;
            flex-wrap: wrap;
            gap: 4px;
        }
        .pill-item {
            border: 1px solid #cbd5e1;
            padding: 2px 6px;
            border-radius: 12px;
            font-size: 7.5px;
            font-weight: 600;
            color: #334155;
            background: #f8fafc;
            display: flex;
            align-items: center;
            gap: 3px;
        }
        .pill-box {
            width: 8px;
            height: 8px;
            border: 1px solid #64748b;
            border-radius: 2px;
            display: inline-block;
        }

        .write-area {
            border: 1px dashed #94a3b8;
            border-radius: 5px;
            min-height: 48px;
            background: #fcfcfd;
            padding: 5px 7px;
            font-size: 8.5px;
            color: #475569;
            margin-bottom: 6px;
            line-height: 1.4;
        }

        .action-plan-rows {
            display: flex;
            flex-direction: column;
            gap: 3px;
            margin-bottom: 6px;
        }
        .action-row {
            display: grid;
            grid-template-columns: 24px 1.5fr 1fr 70px;
            gap: 4px;
            align-items: center;
            font-size: 8px;
        }
        .action-num {
            background: #4f46e5;
            color: #fff;
            text-align: center;
            border-radius: 3px;
            font-weight: 700;
            height: 18px;
            line-height: 18px;
        }
        .action-cell {
            border: 1px dashed #cbd5e1;
            height: 18px;
            border-radius: 3px;
            background: #fff;
        }

        /* SCORE SCALE */
        .score-scale {
            display: flex;
            justify-content: space-between;
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            padding: 5px 8px;
            border-radius: 6px;
            margin-bottom: 6px;
        }
        .score-opt {
            display: flex;
            align-items: center;
            gap: 4px;
            font-size: 8px;
            font-weight: 600;
            color: #334155;
        }
        .score-circle {
            width: 12px;
            height: 12px;
            border-radius: 50%;
            border: 1.5px solid #4f46e5;
            display: inline-block;
        }

        /* FOOTER & SIGNATURE */
        .doc-footer {
            border-top: 1px solid #e2e8f0;
            padding-top: 6px;
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            font-size: 8px;
            color: #64748b;
        }
        .sign-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 20px;
            text-align: center;
        }
        .sign-box {
            border-top: 1px dotted #94a3b8;
            padding-top: 3px;
            width: 110px;
            font-size: 8px;
            font-weight: 700;
            color: #1e293b;
        }
    </style>
</head>
<body>

    <!-- ======================================================== -->
    <!-- SAYFA 1: LGS BİLİŞSEL KOÇLUK GÖRÜŞME METODOLOJİSİ & ADIMLARI -->
    <!-- ======================================================== -->
    <div class="page-sheet">
        <div>
            <!-- ÜST BAŞLIK -->
            <div class="header">
                <div class="header-title-box">
                    <div class="header-badge">LGS</div>
                    <div>
                        <h1>LGS Bilişsel Koçluk &amp; Mentorluk Protokolü</h1>
                        <p>5-8. Sınıf K-12 Bilişsel Mimarlık • Sweller Bilişsel Yük &amp; Flavell Metabiliş Standartları</p>
                    </div>
                </div>
                <div class="header-meta">
                    <strong>MEB Maarif Modeli Uyumlu</strong><br>
                    <span>Protokol Kodu: LGS-KOC-v3.0</span>
                </div>
            </div>

            <!-- GİRİŞ & KOÇLUK FELSEFESİ -->
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:6px; padding:6px 10px; margin-bottom:8px; font-size:8.5px; color:#334155; line-height:1.4;">
                <strong style="color:#4f46e5;">📌 Bilişsel Koçluk Temel İlkesi:</strong> Koçluk sadece "kaç soru çözdün?" sorgulaması değildir. Amaç; öğrencinin denemelerde ve yeni nesil sorularda yaşadığı <strong>bilişsel darboğazları (bottleneck)</strong> tespit etmek, <strong>TDE (Taktiksel Deneme Esnekliği)</strong> süre ve turlama taktiklerini yerleştirmek ve 4 kök neden analiziyle kalıcı refleks inşa etmektir.
            </div>

            <!-- 6 ADIMLI BİLİŞSEL GÖRÜŞME AKIŞI -->
            <div class="section-title">
                <span>1. Öğrenci Görüşmesinde İzlenecek 6 Kritik Adım</span>
                <span class="tag">Bilişsel Döngü</span>
            </div>

            <div class="step-grid">
                <!-- ADIM 1 -->
                <div class="step-card purple-card">
                    <div class="step-header">
                        <span class="step-num">1</span>
                        <span class="step-title">Zihinsel Zindelik &amp; Duygusal Check-in</span>
                    </div>
                    <div class="step-desc">Görüşmeye doğrudan akademik veriyle başlanmaz. Öğrencinin kaygı, stres ve zihinsel direnç düzeyi taranır.</div>
                    <ul class="step-bullets">
                        <li><strong>Duygu Durumu:</strong> Hafta nasıl geçti? Kendini enerjik mi yoksa tükenmiş mi hissediyor?</li>
                        <li><strong>Fiziksel Rutin:</strong> Uyku kalitesi (en az 7-8 saat) ve telefon/ekran süresi yoklaması.</li>
                        <li><strong>Bilişsel Güven:</strong> Masaya otururken erteleme davranışı yaşandı mı?</li>
                    </ul>
                </div>

                <!-- ADIM 2 -->
                <div class="step-card blue-card">
                    <div class="step-header">
                        <span class="step-num">2</span>
                        <span class="step-title">Soru Piramidi &amp; Konfor Alanı Denetimi</span>
                    </div>
                    <div class="step-desc">Öğrencinin çözdüğü soru sayısı tek başına başarı ölçütü değildir; soruların zorluk dağılımı denetlenir.</div>
                    <ul class="step-bullets">
                        <li><strong>LGS İdeal Piramidi:</strong> %40-50 Kavrama, %25-30 Orta Düzey, %25-30 Yeni Nesil LGS.</li>
                        <li><strong>Konfor Alanı Tuzağı:</strong> Yeni nesil oranı %15'in altındaysa öğrenci kolay sorularla kendini kandırıyordur!</li>
                        <li><strong>Odak Blokları:</strong> 8. sınıfta 40 dk blok + 10 dk mola disiplinine uyuldu mu?</li>
                    </ul>
                </div>

                <!-- ADIM 3 -->
                <div class="step-card success-card">
                    <div class="step-header">
                        <span class="step-num">3</span>
                        <span class="step-title">Deneme Karnesi &amp; TDE Süre Analizi</span>
                    </div>
                    <div class="step-desc">Taktiksel Deneme Esnekliği (TDE) ve turlama tekniğinin uygulanma kalitesi ölçülür.</div>
                    <ul class="step-bullets">
                        <li><strong>120 Saniye Kuralı:</strong> Matematik ve Fen'de bir soruya 2 dakikadan fazla takılıp kaldı mı?</li>
                        <li><strong>Turlama Uygulaması:</strong> Kolay sorular ilk turda bitirildi mi? Sayısal 2. tura zaman arttı mı?</li>
                        <li><strong>İdeal TDE Süreleri:</strong> Fen: Maksimum 24-26 dk, Matematik: 32-35 dk ayrılmalıdır.</li>
                    </ul>
                </div>

                <!-- ADIM 4 -->
                <div class="step-card danger-card">
                    <div class="step-header">
                        <span class="step-num">4</span>
                        <span class="step-title">Hata Defteri &amp; 4 Kök Neden Teşhisi</span>
                    </div>
                    <div class="step-desc">Yanlış yapılan ve boş bırakılan sorular "Flavell Metabilişsel Süzgecinden" geçirilir.</div>
                    <ul class="step-bullets">
                        <li><strong>1. Bilgi Eksikliği:</strong> Formül, kavram veya konu adımı bilinmiyor (Konu tekrarı şart).</li>
                        <li><strong>2. Dikkat / Soru Kökü:</strong> Olumsuz kök veya öncül atlandı (Altını çizme refleksi).</li>
                        <li><strong>3. Zaman Baskısı:</strong> Sona kalan sorular yetiştirilemedi (Turlama taktiği).</li>
                        <li><strong>4. Muhakeme / Modelleme:</strong> İpuçları denklem/şekle dökülemedi (Görselleştirme çalışması).</li>
                    </ul>
                </div>

                <!-- ADIM 5 -->
                <div class="step-card warning-card">
                    <div class="step-header">
                        <span class="step-num">5</span>
                        <span class="step-title">Dayanıklılık Puanlaması (1 - 5 Yıldız)</span>
                    </div>
                    <div class="step-desc">Öğrencinin haftalık eforu, pes etmeme direnci ve odak performansı objektif olarak puanlanır.</div>
                    <ul class="step-bullets">
                        <li><strong>5 (Zirve Odak):</strong> Planı %90+ uyguladı, zor sorularda mücadele etti.</li>
                        <li><strong>4 (İyi):</strong> İstikrarlı, ufak aksamalar dışında hedefleri tamamladı.</li>
                        <li><strong>3 (Plato):</strong> Çalışıyor ancak yöntem verimsiz, ilerleme durakladı.</li>
                        <li><strong>2 (Direnç):</strong> Kaygı yüksek, masa başından kaçma ve erteleme var.</li>
                        <li><strong>1 (Donma):</strong> Aşırı sınav stresi, soru çözememe, tükenmişlik alarmı.</li>
                    </ul>
                </div>

                <!-- ADIM 6 -->
                <div class="step-card purple-card">
                    <div class="step-header">
                        <span class="step-num">6</span>
                        <span class="step-title">Haftalık Eylem Planı &amp; Veli Bildirimi</span>
                    </div>
                    <div class="step-desc">Görüşme soyut tavsiyelerle değil, somut ve takip edilebilir görevlerle kapatılır.</div>
                    <ul class="step-bullets">
                        <li><strong>SMART Eylemler:</strong> "Çok çalış" yerine: "Salı-Perşembe 25'er adet Üslü Sayılar LGS sorusu".</li>
                        <li><strong>Mikro-Kazanım Görevi:</strong> Hata defterinden seçilen en zayıf 2 konuya odaklanma.</li>
                        <li><strong>Veli Bildirim Modu:</strong> WhatsApp/BiP üzerinden: Standart / Takdir / Kritik Alarm.</li>
                    </ul>
                </div>
            </div>

            <!-- GÖRÜŞMEDE DİKKAT EDİLECEK REFERANS VERİLER TABLOSU -->
            <div class="section-title">
                <span>2. Kademelere Göre Pedagojik Konfigürasyon Tablosu (5 - 8. Sınıf)</span>
                <span class="tag">Bilişsel Yük Standartları</span>
            </div>

            <table class="doc-table">
                <thead>
                    <tr>
                        <th style="width:14%;">Sınıf Düzeyi</th>
                        <th style="width:22%;">Bilişsel Aşama &amp; Hedef</th>
                        <th style="width:22%;">Odaklanma Modeli</th>
                        <th style="width:24%;">Soru Piramidi (Kavrama / Orta / Yeni)</th>
                        <th style="width:18%;">Haftalık Hedef</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td><strong>5. Sınıf</strong></td>
                        <td>Bilişsel Temel &amp; Okuma Becerisi</td>
                        <td>25 dk Odak + 5 dk Mola (Pomodoro)</td>
                        <td>%60 Kavrama • %25 Orta • %15 Yeni Nesil</td>
                        <td>350 - 450 Soru</td>
                    </tr>
                    <tr>
                        <td><strong>6. Sınıf</strong></td>
                        <td>Analitik Muhakeme &amp; Soyut Düşünme</td>
                        <td>30 dk Odak + 5 dk Mola</td>
                        <td>%50 Kavrama • %30 Orta • %20 Yeni Nesil</td>
                        <td>400 - 500 Soru</td>
                    </tr>
                    <tr>
                        <td><strong>7. Sınıf</strong></td>
                        <td>Ön LGS Çıraklığı &amp; TDE Giriş</td>
                        <td>35 dk Odak + 5-10 dk Mola</td>
                        <td>%45 Kavrama • %30 Orta • %25 Yeni Nesil</td>
                        <td>450 - 550 Soru</td>
                    </tr>
                    <tr style="background:#eef2ff; font-weight:600;">
                        <td><strong style="color:#4f46e5;">8. Sınıf (LGS)</strong></td>
                        <td><strong style="color:#4f46e5;">Bilişsel İcra &amp; Sınav Kondisyonu</strong></td>
                        <td><strong>40 dk Blok Odak + 10 dk Mola</strong></td>
                        <td><strong>%40 Kavrama • %30 Orta • %30 Yeni Nesil</strong></td>
                        <td><strong>450 - 650+ Soru</strong></td>
                    </tr>
                </tbody>
            </table>
        </div>

        <!-- SAYFA 1 FOOTER -->
        <div class="doc-footer">
            <div>MEB Türkiye Yüzyılı Maarif Modeli • Bilişsel Kademeli LGS Koçluk Sistemi</div>
            <div>Sayfa 1 / 2 (Metodoloji &amp; Adımlar Rehberi)</div>
        </div>
    </div>


    <!-- ======================================================== -->
    <!-- SAYFA 2: BİREBİR ÖĞRENCİ LGS GÖRÜŞME VE EYLEM BELGESİ -->
    <!-- ======================================================== -->
    <div class="page-sheet">
        <div>
            <!-- ÜST BAŞLIK -->
            <div class="header">
                <div class="header-title-box">
                    <div class="header-badge" style="background: linear-gradient(135deg, #059669, #10b981);">FORM</div>
                    <div>
                        <h1>LGS Bilişsel Öğrenci Görüşme &amp; Eylem Belgesi</h1>
                        <p>Birebir Mentorluk Takip, Kök Neden Teşhis ve Haftalık Karar Çizelgesi</p>
                    </div>
                </div>
                <div class="header-meta">
                    <strong>Görüşme No:</strong> [ &nbsp; &nbsp; &nbsp; &nbsp; ]<br>
                    <strong>Tarih:</strong> ..... / ..... / 202...
                </div>
            </div>

            <!-- ÖĞRENCİ KÜNYESİ -->
            <div class="form-grid-info">
                <div class="form-field">
                    <label>Öğrenci Adı Soyadı</label>
                    <div class="field-box"></div>
                </div>
                <div class="form-field">
                    <label>Sınıfı / Şubesi &amp; No</label>
                    <div class="field-box"></div>
                </div>
                <div class="form-field">
                    <label>VAK Öğrenme Stili</label>
                    <div class="field-box" style="font-size:8px;">[ ] Görsel &nbsp; [ ] İşitsel &nbsp; [ ] Kinestetik</div>
                </div>
                <div class="form-field">
                    <label>Hedef Lise &amp; Dilim</label>
                    <div class="field-box"></div>
                </div>
            </div>

            <!-- NET ANALİZİ VE DENEME KARNESİ -->
            <div class="section-title">
                <span>1. Son Deneme Netleri &amp; TDE Süre Göstergeleri</span>
                <span class="tag">90 Soru Üzerinden</span>
            </div>

            <div class="net-grid">
                <div class="net-box">
                    <div class="net-box-label">Türkçe (20)</div>
                    <div class="net-slot">D: &nbsp; &nbsp; Y: &nbsp; &nbsp; N:</div>
                </div>
                <div class="net-box">
                    <div class="net-box-label">Matematik (20)</div>
                    <div class="net-slot">D: &nbsp; &nbsp; Y: &nbsp; &nbsp; N:</div>
                </div>
                <div class="net-box">
                    <div class="net-box-label">Fen Bilim. (20)</div>
                    <div class="net-slot">D: &nbsp; &nbsp; Y: &nbsp; &nbsp; N:</div>
                </div>
                <div class="net-box">
                    <div class="net-box-label">İnkılap (10)</div>
                    <div class="net-slot">D: &nbsp; &nbsp; Y: &nbsp; &nbsp; N:</div>
                </div>
                <div class="net-box">
                    <div class="net-box-label">Din Kült. (10)</div>
                    <div class="net-slot">D: &nbsp; &nbsp; Y: &nbsp; &nbsp; N:</div>
                </div>
                <div class="net-box">
                    <div class="net-box-label">İngilizce (10)</div>
                    <div class="net-slot">D: &nbsp; &nbsp; Y: &nbsp; &nbsp; N:</div>
                </div>
                <div class="net-box total-box">
                    <div class="net-box-label" style="color:#4338ca;">Toplam Net (90)</div>
                    <div class="net-slot" style="background:#e0e7ff; font-weight:700; color:#312e81;">Net:</div>
                </div>
            </div>

            <!-- ANALİZ VE TEŞHİS BÖLÜMÜ (PİRAMİT + HATA KÖK NEDENLERİ) -->
            <div class="analysis-grid">
                <!-- HAFTALIK SORU PİRAMİDİ -->
                <div class="analysis-card">
                    <div class="analysis-card-title">
                        <span>📊 Haftalık Çözülen Soru Dağılımı</span>
                        <span style="font-size:7.5px; color:#4f46e5;">Hedef: ............ Soru</span>
                    </div>
                    <table style="width:100%; font-size:8px; border-collapse:collapse; margin-bottom:5px;">
                        <tr style="border-bottom:1px dashed #e2e8f0;">
                            <td style="padding:2px 0;"><strong>Kavrama (Temel):</strong></td>
                            <td style="text-align:right;">............ Soru</td>
                            <td style="text-align:right; color:#64748b;">(İdeal: %40)</td>
                        </tr>
                        <tr style="border-bottom:1px dashed #e2e8f0;">
                            <td style="padding:2px 0;"><strong>Orta Seviye (Pekiştirme):</strong></td>
                            <td style="text-align:right;">............ Soru</td>
                            <td style="text-align:right; color:#64748b;">(İdeal: %30)</td>
                        </tr>
                        <tr>
                            <td style="padding:2px 0;"><strong>Yeni Nesil (LGS Muhakeme):</strong></td>
                            <td style="text-align:right; font-weight:700; color:#4f46e5;">............ Soru</td>
                            <td style="text-align:right; color:#64748b;">(İdeal: %30)</td>
                        </tr>
                    </table>
                    <div style="font-size:7.5px; color:#dc2626; font-weight:600;">
                        [ ] Konfor Alanı Tuzağı Var (Yeni Nesil &lt; %15) &nbsp; [ ] İdeal Denge
                    </div>
                </div>

                <!-- 4 KÖK NEDEN ANALİZİ -->
                <div class="analysis-card">
                    <div class="analysis-card-title">
                        <span>🎯 Hata Defteri: Hakim Kök Neden</span>
                        <span style="font-size:7.5px; color:#64748b;">John Flavell Teşhisi</span>
                    </div>
                    <div class="pill-list" style="margin-bottom:5px;">
                        <span class="pill-item"><span class="pill-box"></span> Bilgi / Kavram Eksikliği</span>
                        <span class="pill-item"><span class="pill-box"></span> Dikkat / Soru Kökü Hatası</span>
                        <span class="pill-item"><span class="pill-box"></span> Zaman Baskısı / Turlama Yok</span>
                        <span class="pill-item"><span class="pill-box"></span> Yeni Nesil Modelleme Hatası</span>
                    </div>
                    <div style="font-size:7.5px; color:#334155;">
                        <strong>Turlama / 120 Sn Kuralı:</strong> [ ] Başarılı &nbsp; [ ] Soruya Takıldı
                    </div>
                </div>
            </div>

            <!-- TESPİT EDİLEN TEMEL DARBOĞAZ (BOTTLENECK) -->
            <div class="section-title">
                <span>2. Öğrencinin Bu Haftaki Ana Darboğazı (Bottleneck Teşhisi)</span>
                <span class="tag" style="background:#ea580c;">Tıkanıklık Noktası</span>
            </div>
            <div class="write-area" style="min-height:36px;">
                <em>Örn: Matematikte cebirsel ifadeler yeni nesil soru kökünü denkleme dökemiyor; fen denemesinde süreyi 30 dakikaya aşırarak matematik 2. turunu feda ediyor...</em>
            </div>

            <!-- HAFTALIK BİLİŞSEL EYLEM PLANI (SMART GÖREVLER) -->
            <div class="section-title">
                <span>3. Gelecek Haftanın Bilişsel Eylem Planı (Somut Görevler)</span>
                <span class="tag" style="background:#059669;">Eylem Planı</span>
            </div>

            <div class="action-plan-rows">
                <div class="action-row">
                    <div class="action-num">1</div>
                    <div class="action-cell" style="padding-left:4px; line-height:18px; font-weight:600;">Ders / Konu:</div>
                    <div class="action-cell" style="padding-left:4px; line-height:18px;">Hedef Soru / Deneme:</div>
                    <div class="action-cell" style="padding-left:4px; line-height:18px;">Kontrol Tarihi:</div>
                </div>
                <div class="action-row">
                    <div class="action-num">2</div>
                    <div class="action-cell"></div>
                    <div class="action-cell"></div>
                    <div class="action-cell"></div>
                </div>
                <div class="action-row">
                    <div class="action-num">3</div>
                    <div class="action-cell"></div>
                    <div class="action-cell"></div>
                    <div class="action-cell"></div>
                </div>
                <div class="action-row">
                    <div class="action-num">4</div>
                    <div class="action-cell"></div>
                    <div class="action-cell"></div>
                    <div class="action-cell"></div>
                </div>
            </div>

            <!-- KOÇUN ÖZEL GÖZLEMLERİ VE STRATEJİK TAVSİYELERİ -->
            <div class="section-title">
                <span>4. Koçun Gözlemleri &amp; Bilişsel Rehberlik Notu</span>
                <span class="tag">Mentor Notları</span>
            </div>
            <div class="write-area" style="min-height:45px;"></div>

            <!-- DAYANIKLILIK PUANI VE VELİ BİLDİRİM PLANI -->
            <div style="display:grid; grid-template-columns:1.3fr 1fr; gap:8px; margin-bottom:8px;">
                <!-- DAYANIKLILIK PUANI -->
                <div>
                    <div style="font-size:8px; font-weight:700; color:#475569; text-transform:uppercase; margin-bottom:3px;">
                        Bilişsel &amp; Zihinsel Dayanıklılık Puanı (1 - 5)
                    </div>
                    <div class="score-scale">
                        <div class="score-opt"><span class="score-circle"></span> 1 (Donma)</div>
                        <div class="score-opt"><span class="score-circle"></span> 2 (Direnç)</div>
                        <div class="score-opt"><span class="score-circle"></span> 3 (Plato)</div>
                        <div class="score-opt"><span class="score-circle"></span> 4 (İyi)</div>
                        <div class="score-opt"><span class="score-circle"></span> 5 (Zirve)</div>
                    </div>
                </div>

                <!-- VELİ BİLDİRİM MODU -->
                <div>
                    <div style="font-size:8px; font-weight:700; color:#475569; text-transform:uppercase; margin-bottom:3px;">
                        Veli İletişim Stratejisi (WhatsApp / BiP)
                    </div>
                    <div style="background:#f8fafc; border:1px solid #e2e8f0; padding:4px 6px; border-radius:6px; font-size:7.5px; display:flex; flex-direction:column; gap:2px;">
                        <span>[ ] Standart Haftalık İlerleme Bülteni Gönderimi</span>
                        <span>[ ] Takdir &amp; Yüksek Motivasyon Tebriği</span>
                        <span>[ ] Kritik Bilişsel Darboğaz &amp; Destek Çağrısı</span>
                    </div>
                </div>
            </div>
        </div>

        <!-- İMZA VE SONRAKİ RANDEVU KUTUSU -->
        <div>
            <div style="background:#eef2ff; border:1px solid #c7d2fe; border-radius:6px; padding:6px 10px; margin-bottom:6px; display:flex; justify-content:space-between; align-items:center;">
                <div style="font-size:8.5px; font-weight:700; color:#312e81;">
                    📅 Bir Sonraki Görüşme Randevusu: &nbsp; &nbsp; ..... / ..... / 202... &nbsp; &nbsp; Saat: ..... : .....
                </div>
                <div style="font-size:8px; color:#4338ca;">
                    Kontrol Edilecek Çıktı: [ ] Hata Defteri &nbsp; [ ] Soru Takip Föyü &nbsp; [ ] Deneme
                </div>
            </div>

            <div class="doc-footer">
                <div>
                    <strong>Proje Tabanlı Ders İşleme Sistemi</strong> • LGS Bilişsel Koçluk Portali<br>
                    <span style="font-size:7.5px; color:#94a3b8;">Belge No: KOC-LGS-FRM-01</span>
                </div>
                <div class="sign-grid">
                    <div class="sign-box">
                        Öğrenci İmzası<br>
                        <span style="font-size:7px; color:#94a3b8; font-weight:normal;">(Taahhüt Ederim)</span>
                    </div>
                    <div class="sign-box">
                        Koç Öğretmen İmzası<br>
                        <span style="font-size:7px; color:#94a3b8; font-weight:normal;">(Onay)</span>
                    </div>
                </div>
            </div>
        </div>
    </div>

</body>
</html>
`;

function generatePdf() {
    console.log("1. Geçici HTML dosyası yazılıyor...");
    fs.writeFileSync(TEMP_HTML, HTML_CONTENT, 'utf8');

    console.log("2. Chrome Headless ile PDF derleniyor...");
    const cmd = `"${CHROME_PATH}" --headless --no-sandbox --disable-gpu --no-pdf-header-footer --print-to-pdf="${OUTPUT_PDF}" "${TEMP_HTML}"`;

    try {
        execSync(cmd, { stdio: 'inherit' });
        if (fs.existsSync(OUTPUT_PDF)) {
            const stats = fs.statSync(OUTPUT_PDF);
            console.log(`✅ BAŞARILI: ${OUTPUT_PDF} oluşturuldu (${stats.size} bayt).`);
        } else {
            console.error("❌ HATA: PDF dosyası oluşturulamadı.");
        }
    } catch (err) {
        console.error("❌ Derleme Hatası:", err.message);
    } finally {
        if (fs.existsSync(TEMP_HTML)) {
            fs.unlinkSync(TEMP_HTML);
            console.log("3. Geçici HTML temizlendi.");
        }
    }
}

generatePdf();

