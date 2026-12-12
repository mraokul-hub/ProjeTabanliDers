const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const WORKSPACE_DIR = __dirname;

const BASE_CSS = `
  @page {
    size: A4 portrait;
    margin: 9mm 8mm 9mm 8mm;
  }
  *, *::before, *::after {
    box-sizing: border-box;
  }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    color: #0f172a;
    background: #ffffff;
    line-height: 1.36;
    font-size: 7.9pt;
    margin: 0;
    padding: 0;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  h1, h2, h3, h4, h5 {
    color: #0f172a;
    font-weight: 700;
    margin-top: 0;
    line-height: 1.2;
  }
  h1 { font-size: 13pt; margin-bottom: 2px; }
  h2 { font-size: 9.8pt; margin-top: 5px; margin-bottom: 3px; border-bottom: 1.5px solid #cbd5e1; padding-bottom: 2px; }
  h3 { font-size: 8.6pt; margin-bottom: 2px; }
  p { margin: 0 0 3px 0; }
  
  .header-card {
    border: 1.5px solid #0284c7;
    background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%);
    border-radius: 6px;
    padding: 7px 10px;
    margin-bottom: 5px;
  }
  .header-card-student {
    border: 1.5px solid #059669;
    background: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%);
    border-radius: 6px;
    padding: 7px 10px;
    margin-bottom: 5px;
  }
  .badge {
    display: inline-block;
    padding: 2px 6px;
    font-size: 6.6pt;
    font-weight: 700;
    border-radius: 4px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin-bottom: 2px;
  }
  .badge-coach { background: #0284c7; color: #ffffff; }
  .badge-student { background: #059669; color: #ffffff; }
  .badge-system { background: #334155; color: #ffffff; }
  .badge-code { background: #ea580c; color: #ffffff; font-family: Consolas, monospace; }
  
  .meta-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 3px;
    margin-top: 3px;
    font-size: 6.9pt;
    background: rgba(255, 255, 255, 0.92);
    padding: 3px 6px;
    border-radius: 4px;
    border: 1px solid #cbd5e1;
  }
  .meta-item strong { color: #0369a1; }
  .meta-item-student strong { color: #059669; }
  
  .summary-table {
    width: 100%;
    border-collapse: collapse;
    margin: 4px 0 6px 0;
    font-size: 7pt;
  }
  .summary-table th {
    background: #0f172a;
    color: #ffffff;
    text-align: left;
    padding: 3px 5px;
    font-weight: 600;
  }
  .summary-table td {
    border: 1px solid #cbd5e1;
    padding: 2.8px 4.5px;
    vertical-align: top;
  }
  .summary-table tr:nth-child(even) {
    background: #f8fafc;
  }

  .step-card {
    border: 1px solid #cbd5e1;
    border-radius: 5px;
    margin-bottom: 4.5px;
    background: #ffffff;
    overflow: hidden;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .step-header {
    background: #f1f5f9;
    border-bottom: 1px solid #cbd5e1;
    padding: 3.5px 7px;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .step-title {
    font-size: 8.2pt;
    font-weight: 700;
    color: #0f172a;
    margin: 0;
  }
  .form-tag {
    background: #e0e7ff;
    color: #3730a3;
    font-size: 6.6pt;
    font-weight: 700;
    padding: 1.5px 5px;
    border-radius: 3px;
    border: 1px solid #c7d2fe;
    font-family: Consolas, monospace;
  }

  .step-body {
    padding: 5px 7px;
  }
  
  .box {
    border-radius: 4px;
    padding: 3.5px 5.5px;
    margin-bottom: 3px;
    font-size: 7pt;
    line-height: 1.33;
  }
  .box-when {
    background: #fdf4ff;
    border-left: 3px solid #c026d3;
    color: #701a75;
  }
  .box-form {
    background: #f0fdfa;
    border-left: 3px solid #0d9488;
    color: #134e4a;
  }
  .box-guide {
    background: #eff6ff;
    border-left: 3px solid #2563eb;
    color: #1e3a8a;
  }
  .box-action {
    background: #fef2f2;
    border-left: 3px solid #dc2626;
    color: #7f1d1d;
  }
  .box-importance {
    background: #f0fdf4;
    border-left: 3px solid #16a34a;
    color: #14532d;
  }
  .box-warning {
    background: #fffbeb;
    border-left: 3px solid #d97706;
    color: #78350f;
  }
  
  .box-title {
    font-weight: 700;
    margin-bottom: 1.5px;
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 7.1pt;
  }
  
  ul, ol {
    margin: 0;
    padding-left: 13px;
  }
  li {
    margin-bottom: 1.5px;
  }
  
  .page-break {
    break-after: page;
    page-break-after: always;
  }
  
  .footer-notice {
    font-size: 6.4pt;
    color: #64748b;
    text-align: center;
    margin-top: 4px;
    border-top: 1px dashed #cbd5e1;
    padding-top: 2px;
  }
  
  .grid-2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px;
    margin-top: 3px;
    font-size: 7pt;
  }
  .grid-card {
    border: 1px solid #e2e8f0;
    border-radius: 4px;
    padding: 4px 5px;
    background: #f8fafc;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .grid-card h4 {
    margin: 0 0 2px 0;
    font-size: 7.3pt;
    color: #b91c1c;
  }

  .timeline-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 3.5px;
    margin-top: 3px;
    font-size: 6.8pt;
  }
  .timeline-col {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 4px;
    padding: 3.5px 4.5px;
  }
  .timeline-col strong {
    color: #059669;
    display: block;
    margin-bottom: 2px;
    border-bottom: 1px solid #cbd5e1;
    padding-bottom: 1px;
  }
`;

// ============================================================================
// REPORT 1: UZMAN EĞİTİM KOÇU UYGULAMA VE İZLEME PROTOKOLÜ (LGS_Kocluk_Master_Raporu.pdf)
// ============================================================================
const htmlCoachReport = `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8">
  <title>LGS Eğitim Koçu Uygulama ve İzleme Protokolü (koç.pdf)</title>
  <style>${BASE_CSS}</style>
</head>
<body>

  <!-- ================= SAYFA 1 ================= -->
  <div class="header-card">
    <span class="badge badge-coach">UZMAN EĞİTİM KOÇU MASTER PROTOKOLÜ</span>
    <span class="badge badge-system">MEB MAARİF MODELİ &bull; LGS BİLİŞSEL TAKİP SİSTEMİ</span>
    <h1>LGS Bilişsel Performans, Koçluk ve Süreç İzleme Protokolü</h1>
    <p style="font-size: 7.5pt; color: #334155; margin-bottom: 2px;">
      Bu kurumsal protokol; "Proje Tabanlı Ders İşleme" yazılımı formları (FRM-01 &rarr; FRM-07), Firebase RTDB bulut veri tabanı, Sınıf/Öğrenci barkod motoru ve TDE analiz kontrolcüleriyle entegre olarak hazırlanmış resmî koçluk yönergesidir.
    </p>
    <div class="meta-grid">
      <div class="meta-item"><strong>Rol:</strong> Uzman Eğitim Koçu &amp; Sınav Stratejisti</div>
      <div class="meta-item"><strong>Hedef Öğrenci:</strong> LGS 8. Sınıf (12-13 Yaş)</div>
      <div class="meta-item"><strong>Pedagojik Yaklaşım:</strong> Yargısız, Çaba ve Süreç Odaklı</div>
      <div class="meta-item"><strong>Anahtar Metrikler:</strong> 120 Sn Kuralı &bull; TDE Skoru &bull; 4 Kök Hata</div>
      <div class="meta-item"><strong>Veri İzolasyonu:</strong> $teacherId / $studentId BOLA Güvenlikli</div>
      <div class="meta-item"><strong>Resmî Belge:</strong> LGS_Kocluk_Master_Raporu.pdf (A4 Master)</div>
    </div>
  </div>

  <h2>BÖLÜM 1: 12 YAŞINDAKİ ÇOCUĞA KOÇLUK YAKLAŞIMI VE ADIM ADIM İZLEME PROTOKOLÜ</h2>

  <!-- KOÇ ADIM 1 -->
  <div class="step-card">
    <div class="step-header">
      <span class="step-title">1. Başlangıç Taraması ve Bilişsel Algı Kodunun Belirlenmesi</span>
      <span class="form-tag">FRM-01 &bull; vak_formu.html</span>
    </div>
    <div class="step-body">
      <div class="box box-when">
        <div class="box-title">⏰ Ne Zaman Uygulanacak?:</div>
        Dönem başında veya öğrenciyle koçluk sürecine başlanan ilk hafta uygulanır. Dönem ortasında ihtiyaç duyulursa tekrarlanır.
      </div>
      <div class="box box-form">
        <div class="box-title">📋 Kullanılan Araç ve Form (FRM-01):</div>
        <code>vak_formu.html</code> linki veya Tab 7'deki <strong>Bilişsel VAK Envanteri</strong> QR kodu öğrenciye verilir. 30 soruluk MEB Maarif Modeli kalibre VAK testi doldurulur.
      </div>
      <div class="box box-guide">
        <div class="box-title">🎯 12 Yaşındaki Çocuğa Nasıl Anlatılmalı &amp; Koç Ne Yapmalı?:</div>
        <em>"Bu bir zeka ya da başarı sınavı değil. Tıpkı göz rengin gibi senin beyninin de dünyayı nasıl öğrendiğini (gözlerinle mi, kulaklarınla mı, ellerinle mi) anlamak için yapılan eğlenceli bir keşiftir."</em><br>
        <strong>Koçun Eylemi:</strong> Sistemdeki baskın sonuca göre (Görsel %40+: Renkli fosforlu kalem, zihin haritası; İşitsel %40+: Sesli okuma, Feynman akran anlatımı; Kinestetik %40+: 35 dk'lık bloklar, şık eleme tekniği) öğrencinin masasını ve çalışma ortamını yapılandırır.
      </div>
    </div>
  </div>

  <!-- KOÇ ADIM 2 -->
  <div class="step-card">
    <div class="step-header">
      <span class="step-title">2. Barkodların Dağıtımı ve Seans Öncesi Hedef Sözleşmesi Takibi</span>
      <span class="form-tag">FRM-02 &bull; lgs_seans_oncesi_formu.html</span>
    </div>
    <div class="step-body">
      <div class="box box-when">
        <div class="box-title">⏰ Ne Zaman Uygulanacak?:</div>
        Her çalışma seansına oturmadan <strong>2 dakika önce</strong> (okulda, kursta veya evde masa başına oturulduğunda).
      </div>
      <div class="box box-form">
        <div class="box-title">📋 Kullanılan Araç ve Barkod Sistemi (FRM-02):</div>
        Sistemden (Tab 7) üretilen <strong>Sınıf Panosu Afişi QR</strong> veya öğrencinin masasına yapıştırılan <strong>Bireysel Öğrenci Fişi QR</strong> okutulur. <code>lgs_seans_oncesi_formu.html</code> açılır.
      </div>
      <div class="box box-guide">
        <div class="box-title">🎯 12 Yaşındaki Çocuğa Nasıl Anlatılmalı &amp; Koç Ne Yapmalı?:</div>
        <em>"Uçağa binerken nasıl biletini okutuyorsan, ders masasına otururken de zihnini derse kilitlemek için barkodunu okutuyorsun. 'Bu seansta Matematikten 25 soru çözeceğim ve 120 saniye kuralına sadık kalacağım' diyerek sözleşmeni imzalıyorsun."</em><br>
        <strong>Koçun Eylemi:</strong> Koç panelinde <code>student_forms/$teacherId</code> havuzuna düşen <code>LGS_BEFORE</code> kayıtlarını izler. Odaklanma puanı 1-2 olan öğrencilere seans öncesi kısa bir nefes/motivasyon telkini yapar.
      </div>
    </div>
  </div>

  <!-- KOÇ ADIM 3 -->
  <div class="step-card">
    <div class="step-header">
      <span class="step-title">3. Masada İcra Denetimi: 120 Saniye Kuralı ve Soru Çözüm Kağıdı</span>
      <span class="form-tag">FRM-03 &bull; Soru_Cozum_Kagit_Formu.html</span>
    </div>
    <div class="step-body">
      <div class="box box-when">
        <div class="box-title">⏰ Ne Zaman Uygulanacak?:</div>
        Öğrenci masadayken kronometre çalıştığı 40-50 dakikalık odak bloğu boyunca.
      </div>
      <div class="box box-form">
        <div class="box-title">📋 Kullanılan Araç (FRM-03):</div>
        Öğrencinin masasında basılı bulunan <strong>A4 Soru Çözüm Kağıdı</strong> (<code>Soru_Cozum_Kagit_Formu.html</code>) ve masa tipi dijital kronometre.
      </div>
      <div class="box box-guide">
        <div class="box-title">🎯 12 Yaşındaki Çocuğa Nasıl Anlatılmalı &amp; Koç Ne Yapmalı?:</div>
        <em>"Sorularla kavga etmek yok! Bir yeni nesil soruda 120 saniyede (2 dakika) net bir yol haritası kuramazsan hemen yanına (?) koy ve bir sonraki soruya geç. Bu pes etmek değil, savaşı kazanmak için turlama tekniğidir."</em><br>
        <strong>Koçun Eylemi:</strong> Öğrencinin soru kağıdındaki işlem adımlarını, şık eleme disiplinini ve takıldığı soruda inatlaşmama alışkanlığını haftalık denetler.
      </div>
    </div>
  </div>

  <div class="page-break"></div>

  <!-- ================= SAYFA 2 ================= -->
  <h2>BÖLÜM 1: UZMAN EĞİTİM KOÇU UYGULAMA PROTOKOLÜ (Devamı)</h2>

  <!-- KOÇ ADIM 4 -->
  <div class="step-card">
    <div class="step-header">
      <span class="step-title">4. Seans Sonu Çıkış Bileti, Hız Ölçümü ve 4 Kök Hata Teşhisi</span>
      <span class="form-tag">FRM-04 &bull; lgs_seans_sonrasi_formu.html</span>
    </div>
    <div class="step-body">
      <div class="box box-when">
        <div class="box-title">⏰ Ne Zaman Uygulanacak?:</div>
        Seans biter bitmez, cevap anahtarı kontrol edildikten sonra <strong>ilk 3 dakika içinde</strong> (öğrenci masadan kalkmadan).
      </div>
      <div class="box box-form">
        <div class="box-title">📋 Kullanılan Araç ve Barkod (FRM-04):</div>
        Öğrenci barkodunu okutarak <code>lgs_seans_sonrasi_formu.html</code> formunu açar. D, Y, B, süre girilir; form anında <strong>Net</strong> ve <strong>Saniye/Soru</strong> hızını hesaplar.
      </div>
      <div class="box box-guide">
        <div class="box-title">🎯 12 Yaşındaki Çocuğa Nasıl Anlatılmalı &amp; Koç Ne Yapmalı?:</div>
        <em>"Yanlış yapmak ayıp veya suç değil; yanlışlar bizim en iyi öğretmenimizdir. Şimdi dedektif şapkanı tak ve soruyu neden kaçırdığını söyle: Konuyu mu unuttun (KOD 1)? Dikkatin mi dağıldı (KOD 2)? Süre mi yetişmedi (KOD 3)? Yoksa çeldiriciye mi aldandın (KOD 4)?"</em><br>
        <strong>Koçun Eylemi:</strong> Panelde biriken kök nedenleri izler. <code>KOD 1</code> ağırlıktaysa soru çözümü dondurulup konu anlatımı; <code>KOD 2</code> ağırlıktaysa soru kökünü fosforlama eğitimi; <code>KOD 3</code> ağırlıktaysa 120 sn kuralı sıkılaştırılır.
      </div>
    </div>
  </div>

  <!-- KOÇ ADIM 5 -->
  <div class="step-card">
    <div class="step-header">
      <span class="step-title">5. Hata Defteri Sistemi ve 1 - 3 - 14 Gün Aralıklı Tekrar Protokolü</span>
      <span class="form-tag">FRM-05 &bull; Hata Defteri &bull; tab-koc-hata</span>
    </div>
    <div class="step-body">
      <div class="box box-when">
        <div class="box-title">⏰ Ne Zaman Uygulanacak?:</div>
        Her gün akşam saat <strong>20:30 - 21:00</strong> arasında 25 dakikalık sabit zaman diliminde.
      </div>
      <div class="box box-form">
        <div class="box-title">📋 Kullanılan Araç:</div>
        Fiziksel Hata Defteri (A4 Çizgisiz Defter), makas, yapıştırıcı ve sistemdeki <code>#tab-koc-hata</code> aralıklı tekrar matrisi.
      </div>
      <div class="box box-guide">
        <div class="box-title">🎯 12 Yaşındaki Çocuğa Nasıl Anlatılmalı &amp; Koç Ne Yapmalı?:</div>
        <em>"Doğru yaptığın soru sana bir şey öğretmez, asıl seni fen lisesine taşıyacak olan yanlış yaptığın sorulardır. Onları makasla kesip hazine defterine yapıştırıyoruz. 1 gün sonra, 3 gün sonra ve 14 gün sonra tekrar çözeceksin. 3 tik alan soru artık senin süper gücün olur!"</em><br>
        <strong>Koçun Eylemi:</strong> Koçluk randevusunda hata defterini açar; 3. tiki almış rastgele bir soruyu çocuğa çözdürür. Çözerse kalıcı hafıza onaylanır.
      </div>
    </div>
  </div>

  <!-- KOÇ ADIM 6 -->
  <div class="step-card">
    <div class="step-header">
      <span class="step-title">6. Deneme Sınavı Cerrahisi ve Radar Grafik Branş Dengesi</span>
      <span class="form-tag">FRM-06 &bull; #tab6 Deneme Analiz</span>
    </div>
    <div class="step-body">
      <div class="box box-when">
        <div class="box-title">⏰ Ne Zaman Uygulanacak?:</div>
        Her hafta sonu uygulanan kurumsal veya genel LGS deneme sınavı bittiği gün.
      </div>
      <div class="box box-form">
        <div class="box-title">📋 Kullanılan Araç:</div>
        Sistem sekmesi <code>#tab6 Deneme Sınavları & Detaylı Grafik Analiz</code> (Radar Grafiği, Şube Kıyaslama, Branş Karnesi).
      </div>
      <div class="box box-guide">
        <div class="box-title">🎯 12 Yaşındaki Çocuğa Nasıl Anlatılmalı &amp; Koç Ne Yapmalı?:</div>
        <em>"Sadece toplam puana bakmak gözü kapalı araba sürmeye benzer. Biz seninle radar grafiğini açıyoruz: Türkçe, Matematik ve Fen kanatların eşit mi uçuyor? Fen netimiz aşağıya mı inmiş? Birlikte röntgenini çekip hemen pansuman yapıyoruz."</em><br>
        <strong>Koçun Eylemi:</strong> Katsayısı 4 olan derslerde (Türkçe, Mat, Fen) 3Y1D kuralı nedeniyle kaçan netleri hesaplar; eksik kazanımları bir sonraki haftanın çalışma planına zorunlu ekler.
      </div>
    </div>
  </div>

  <!-- KOÇ ADIM 7 -->
  <div class="step-card">
    <div class="step-header">
      <span class="step-title">7. Taktiksel Disiplin Endeksi (TDE) ve Plato Kriz Yönetimi</span>
      <span class="form-tag">FRM-07 &bull; TDE Skoru (0-100) &bull; tab-koc-gorusme</span>
    </div>
    <div class="step-body">
      <div class="box box-when">
        <div class="box-title">⏰ Ne Zaman Uygulanacak?:</div>
        Haftalık koçluk görüşmesinde veya öğrencinin netlerinin 2-3 hafta üst üste takıldığı (plato dönemi) anlarda.
      </div>
      <div class="box box-guide">
        <div class="box-title">🎯 12 Yaşındaki Çocuğa Nasıl Anlatılmalı &amp; Koç Ne Yapmalı?:</div>
        <em>"Senin değerin netlerinle ölçülmez. Bizim için önemli olan masadaki cesaretin ve disiplinindir. TDE puanın senin masadaki süper kahraman skorundur. Netlerin bazen durur; bu beyninin yeni bilgileri sindirme dinlenmesidir. Sakın moralini bozma, vitesi düşürme!"</em><br>
        <strong>Koçun Eylemi:</strong> TDE < 70 olduğunda öğrenciye asla ceza verilmez; seans süreleri 30 dakikaya çekilir, kolay-orta seviye sorularla özgüven aşısı yapılır.
      </div>
    </div>
  </div>

  <div class="page-break"></div>

  <!-- ================= SAYFA 3 ================= -->
  <h2>BÖLÜM 1: UZMAN EĞİTİM KOÇU UYGULAMA PROTOKOLÜ (Görüşme &amp; Veli İletişimi)</h2>

  <!-- HAFTALIK KOÇLUK GÖRÜŞME AKIŞI -->
  <div class="step-card">
    <div class="step-header">
      <span class="step-title">30 Dakikalık Haftalık Bireysel Koçluk Görüşmesi Protokolü</span>
      <span class="form-tag">Haftalık Yüz Yüze / Canlı Mentorluk</span>
    </div>
    <div class="step-body">
      <div class="timeline-grid">
        <div class="timeline-col">
          <strong>İlk 5 Dakika (Duygu Regülasyonu)</strong>
          Ders konuşulmaz! Çocuğun genel enerjisi, uykusu, hobileri ve ruh hali dinlenir. Güven bağı tazelenir.
        </div>
        <div class="timeline-col">
          <strong>6-15. Dakika (Veri İnceleme)</strong>
          Sistemden Seans Öncesi/Sonu kayıtları ve TDE puanı açılır. Çocuğa sorular çözdürülerek 120 sn kuralı kontrol edilir.
        </div>
        <div class="timeline-col">
          <strong>16-25. Dakika (Hata Cerrahisi)</strong>
          Fiziksel Hata Defteri incelenir. 1-3-14 tekrarından sorular seçilir. Kök hata nedenlerine göre mikro-ödevler yazılır.
        </div>
        <div class="timeline-col">
          <strong>Son 5 Dakika (Sözleşme &amp; Kapanış)</strong>
          Gelecek haftanın hedef soru sayısı, seans saatleri belirlenir. Çocuk motive edilerek alkışla uğurlanır.
        </div>
      </div>
    </div>
  </div>

  <!-- VELİ İLETİŞİM PROTOKOLÜ -->
  <div class="step-card">
    <div class="step-header">
      <span class="step-title">İki Modlu Veli İletişimi: Evde Net Konuşmasını Yasaklama Protokolü</span>
      <span class="form-tag">WhatsApp &amp; BiP Bültenleri &bull; veli-form.html</span>
    </div>
    <div class="step-body">
      <div class="grid-2">
        <div class="grid-card">
          <h4 style="color:#059669;"><i class="fas fa-sun"></i> Mod 1: Standart Gelişim Bülteni (TDE &ge; 70)</h4>
          <p style="font-size:6.9pt; color:#475569;">
            Öğrencinin haftalık soru hedefine ulaştığı, hata defterini düzenli tuttuğu durumlarda veliye otomatik giden takdir ve süreç bilgilendirme mesajıdır. Çocuğun çabası övülür.
          </p>
        </div>
        <div class="grid-card">
          <h4 style="color:#dc2626;"><i class="fas fa-shield-alt"></i> Mod 2: Krizsiz Diyalog Bülteni (TDE &lt; 70 veya Plato)</h4>
          <p style="font-size:6.9pt; color:#475569;">
            <strong>Veliye Kesin Kural:</strong> Evde asla net ve puan konuşulmayacak! Çocuğa "Neden az net yaptın?" denmeyecek. Koç veliye 10 dakikalık empatik dinleme rehberi gönderir.
          </p>
        </div>
      </div>
    </div>
  </div>

  <!-- ENTEGRE LGS FORM MATRİSİ -->
  <h2>BÖLÜM 3: ENTEGRE LGS TAKİP FORMLARI VE SİSTEM DİZİNİ</h2>
  <table class="summary-table">
    <thead>
      <tr>
        <th style="width:10%;">Kod</th>
        <th style="width:23%;">Form / Araç Adı</th>
        <th style="width:16%;">Sistem Sekmesi</th>
        <th style="width:14%;">Uygulayıcı</th>
        <th style="width:15%;">Ne Zaman?</th>
        <th style="width:22%;">Ölçülen Kritik Alan</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>FRM-01</strong></td>
        <td><code>vak_formu.html</code></td>
        <td>Tab 7 &bull; Tab 13</td>
        <td>Öğrenci &bull; Koç</td>
        <td>Dönem Başı</td>
        <td>30 Soru Maarif Modeli VAK Algı Skoru</td>
      </tr>
      <tr>
        <td><strong>FRM-02</strong></td>
        <td><code>lgs_seans_oncesi_formu.html</code></td>
        <td>Tab 7 QR Paneli</td>
        <td>Öğrenci (Barkod)</td>
        <td>Seans Öncesi (2 Dk)</td>
        <td>Hedef Soru, Odak (1-5), 120 Sn Taahhüdü</td>
      </tr>
      <tr>
        <td><strong>FRM-03</strong></td>
        <td><code>Soru_Cozum_Kagit_Formu.html</code></td>
        <td>Masada A4 Çıktı</td>
        <td>Öğrenci</td>
        <td>Masada Canlı</td>
        <td>120 Sn Kuralı, D/Y/B, Süre, İşlem Düzeni</td>
      </tr>
      <tr>
        <td><strong>FRM-04</strong></td>
        <td><code>lgs_seans_sonrasi_formu.html</code></td>
        <td>Tab 7 QR Paneli</td>
        <td>Öğrenci (Barkod)</td>
        <td>Seans Sonu (İlk 3 Dk)</td>
        <td>Net, Sn/Soru Hızı, 4 Kök Hata (KOD 1-4)</td>
      </tr>
      <tr>
        <td><strong>FRM-05</strong></td>
        <td><code>Hata Defteri &amp; Matrisi</code></td>
        <td>Tab 13 &bull; tab-koc-hata</td>
        <td>Öğrenci &bull; Koç</td>
        <td>Her Akşam 20:30</td>
        <td>1 - 3 - 14 Gün Aralıklı Tekrar Takibi</td>
      </tr>
      <tr>
        <td><strong>FRM-06</strong></td>
        <td><code>#tab6 Deneme Analiz</code></td>
        <td>Tab 6 Cerrahisi</td>
        <td>Koç &bull; Öğrenci</td>
        <td>Hafta Sonu</td>
        <td>Radar Grafik, Türkçe/Mat/Fen Branş Netleri</td>
      </tr>
      <tr>
        <td><strong>FRM-07</strong></td>
        <td><code>veli-form.html &amp; Bülten</code></td>
        <td>Tab 13 &bull; WhatsApp/BiP</td>
        <td>Koç &bull; Veli</td>
        <td>Pazar Akşamı</td>
        <td>TDE Karnesi, İki Modlu Krizsiz Veli Bülteni</td>
      </tr>
    </tbody>
  </table>

  <div class="footer-notice">
    LGS Uzman Eğitim Koçu Uygulama ve İzleme Protokolü (LGS_Kocluk_Master_Raporu.pdf) &copy; 2026. Millî Eğitim Bakanlığı Maarif Modeli ile Tam Uyumludur.
  </div>

</body>
</html>`;

// ============================================================================
// REPORT 2: LGS ÖĞRENCİSİ EYLEM REHBERİ (LGS_Ogrenci_Basari_Kilavuzu.pdf)
// ============================================================================
const htmlStudentReport = `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8">
  <title>LGS Öğrencisi Masada Günlük İcra Rehberi (öğrenci.pdf)</title>
  <style>${BASE_CSS}</style>
</head>
<body>

  <!-- ================= SAYFA 1 ================= -->
  <div class="header-card-student">
    <span class="badge badge-student">LGS ŞAMPİYON ADAYI REHBERİ</span>
    <span class="badge badge-system">HEDEF: NİTELİKLİ LİSE &bull; 12 YAŞ BAŞARI HARİTASI</span>
    <h1>LGS Şampiyonluk Masada Günlük İcra Rehberi</h1>
    <p style="font-size: 7.5pt; color: #166534; margin-bottom: 2px;">
      Sevgili Şampiyon! LGS bir zeka testi değil; doğru alışkanlıkları her gün masada uygulama oyunudur. Bu rehber, ders masana oturduğunda hangi barkodu okutacağını, kronometreyi nasıl kullanacağını ve yanlışlarını nasıl nete çevireceğini sana adım adım anlatır.
    </p>
    <div class="meta-grid">
      <div class="meta-item-student"><strong>Senin Rolün:</strong> Masanın Lideri Olmak &amp; Süreci Yönetmek</div>
      <div class="meta-item-student"><strong>Altın Kuralın:</strong> Şansa Bırakma, Ölç ve Geliştir!</div>
      <div class="meta-item-student"><strong>Zaman Kalkanın:</strong> 120 Saniye Kuralı (İnatlaşma Yok!)</div>
      <div class="meta-item-student"><strong>Gizli Silahın:</strong> Hata Defteri &amp; 1-3-14 Gün Tekrarı</div>
      <div class="meta-item-student"><strong>Süper Gücün:</strong> 4 Kök Hata Dedektifliği</div>
      <div class="meta-item-student"><strong>Resmî Rehber:</strong> LGS_Ogrenci_Basari_Kilavuzu.pdf (Masa Başvuru Kılavuzu)</div>
    </div>
  </div>

  <h2>BÖLÜM 2: 12 YAŞINDAKİ BİR ŞAMPİYONUN ADIM ADIM GÜNLÜK EYLEM PLANI</h2>

  <!-- ÖĞRENCİ ADIM 1 -->
  <div class="step-card">
    <div class="step-header">
      <span class="step-title">Adım 1: Kendi Beyin Kodunu Keşfet (Öğrenme Stilini Bil!)</span>
      <span class="form-tag">FRM-01 &bull; vak_formu.html</span>
    </div>
    <div class="step-body">
      <div class="box box-when">
        <div class="box-title">⏰ Ne Zaman Yapacaksın?:</div>
        LGS hazırlığına başlarken ya da koçunla ilk tanıştığın gün (Sadece 10 dakika sürer).
      </div>
      <div class="box box-form">
        <div class="box-title">📱 Hangi Formu Açacaksın?:</div>
        Koçunun gönderdiği ya da panodaki <code>vak_formu.html</code> linkini aç ve 30 eğlenceli soruyu dürüstçe yanıtla.
      </div>
      <div class="box box-action">
        <div class="box-title">🚀 Masanda Neyi Değiştireceksin?:</div>
        <ul>
          <li><strong>Görsel isen (%40+):</strong> Masana renkli post-it'ler, zihin haritaları as. Sorularda şekilleri boya, anahtar kelimeleri renkli fosforlu kalemle çiz.</li>
          <li><strong>İşitsel isen (%40+):</strong> Takıldığın soruyu kendi sesinle fısılda veya telefonuna ses kaydı alıp dinle. Sanki arkadaşına ders anlatıyormuş gibi sesli düşün (Feynman Taktiği).</li>
          <li><strong>Kinestetik isen (%40+):</strong> Masada put gibi oturma! 35 dakikalık odak blokları yap. Kalemi elinden hiç bırakma, şıkları tek tek eleyerek çiz.</li>
        </ul>
      </div>
      <div class="box box-importance">
        <div class="box-title">💡 Neden Yapıyoruz?:</div>
        Kendi beyninin diline göre çalıştığında ders çalışmak işkence olmaktan çıkar, daha az yorularak iki kat hızlı öğrenirsin.
      </div>
    </div>
  </div>

  <!-- ÖĞRENCİ ADIM 2 -->
  <div class="step-card">
    <div class="step-header">
      <span class="step-title">Adım 2: Masaya Oturur Oturmaz Zihnini Seansa Kilitle!</span>
      <span class="form-tag">FRM-02 &bull; lgs_seans_oncesi_formu.html</span>
    </div>
    <div class="step-body">
      <div class="box box-when">
        <div class="box-title">⏰ Ne Zaman Yapacaksın?:</div>
        Ders masana oturduğun an, test kitabının kapağını açmadan <strong>2 dakika önce</strong>!
      </div>
      <div class="box box-form">
        <div class="box-title">📱 Hangi Barkodu Okutacaksın?:</div>
        Sınıf panosundaki veya masandaki <strong>Seans Öncesi Barkodunu</strong> telefonunun kamerasıyla okut. Formda sınıfın ve adın kilitli gelir.
      </div>
      <div class="box box-action">
        <div class="box-title">🚀 Masanda Ne Yapacaksın?:</div>
        <ol>
          <li>Hangi dersten kaç soru çözeceğini ve süreni yaz (Örn: <em>"Matematik &bull; Çarpanlar ve Katlar &bull; 25 Soru &bull; 40 Dk"</em>).</li>
          <li>O anki zihinsel enerjini ve kendine olan güvenini (1-5) puanla.</li>
          <li><strong>"120 Saniye Kuralını Kabul Ediyorum"</strong> kutucuğunu işaretle ve <em>"Hedefi Onayla"</em> butonuna bas!</li>
        </ol>
      </div>
      <div class="box box-importance">
        <div class="box-title">💡 Neden Yapıyoruz?:</div>
        Masaya hedefsiz oturursan ilk 15 dakikan hayal kurarak veya silgiyle oynayarak heba olur. Bu form beynine <em>"Şimdi odaklanma zamanı!"</em> komutu verir.
      </div>
    </div>
  </div>

  <div class="page-break"></div>

  <!-- ================= SAYFA 2 ================= -->
  <h2>BÖLÜM 2: LGS ÖĞRENCİSİ EYLEM REHBERİ (Masada Soru Çözümü &amp; Çıkış Bileti)</h2>

  <!-- ÖĞRENCİ ADIM 3 -->
  <div class="step-card">
    <div class="step-header">
      <span class="step-title">Adım 3: Masada Kronometre Aç &amp; 120 Saniye Kuralını Uygula!</span>
      <span class="form-tag">FRM-03 &bull; Soru_Cozum_Kagit_Formu.html</span>
    </div>
    <div class="step-body">
      <div class="box box-when">
        <div class="box-title">⏰ Ne Zaman Yapacaksın?:</div>
        Masada soru çözerken, kronometrenin çalıştığı 40-50 dakika boyunca.
      </div>
      <div class="box box-form">
        <div class="box-title">📄 Masandaki Kağıt Şablonu:</div>
        Önünde mutlaka basılı <strong>A4 Soru Çözüm Kağıdı</strong> ve yanında dijital masa kronometren bulunmalıdır.
      </div>
      <div class="box box-action">
        <div class="box-title">🚀 120 Saniye Kuralı Nasıl Çalışır?:</div>
        <ul>
          <li><strong>Kronometreni Başlat:</strong> Teste başlarken kronometreye bas. Plansız, süresiz soru çözmek kesinlikle yasak!</li>
          <li><strong>İnatlaşma Kuralı (120 Sn):</strong> Yeni nesil soruyu okudun. 120 saniye (2 dakika) geçtiği halde çözüm yolu göremiyorsan <strong>DUR!</strong> Soruyla inatlaşma, hemen soru kağıdına büyük bir <strong>(?)</strong> koy ve sonraki soruya geç.</li>
          <li><strong>Turlama Tekniği:</strong> Testin tüm kolay sorularını bitirdikten sonra, kalan sürende (?) koyduğun sorulara geri dön. Zihnin arkada çözümü hazırlamış olacaktır!</li>
        </ul>
      </div>
      <div class="box box-warning">
        <div class="box-title">⚠️ En Büyük Hata:</div>
        Bir soruya 6-7 dakika harcayıp diğer 4 kolay soruyu görememek LGS'de en çok net kaybettiren tuzaktır!
      </div>
    </div>
  </div>

  <!-- ÖĞRENCİ ADIM 4 -->
  <div class="step-card">
    <div class="step-header">
      <span class="step-title">Adım 4: Seans Biter Bitmez Çıkış Biletini Kes &amp; 4 Kök Hatayı Teşhis Et!</span>
      <span class="form-tag">FRM-04 &bull; lgs_seans_sonrasi_formu.html</span>
    </div>
    <div class="step-body">
      <div class="box box-when">
        <div class="box-title">⏰ Ne Zaman Yapacaksın?:</div>
        Seans bitip cevap anahtarını kontrol ettiğin an, <strong>masadan hiç kalkmadan ilk 3 dakikada</strong>!
      </div>
      <div class="box box-form">
        <div class="box-title">📱 Hangi Barkodu Okutacaksın?:</div>
        Masandaki ya da sınıf panosundaki <strong>Seans Sonu Barkodunu</strong> okut (<code>lgs_seans_sonrasi_formu.html</code>).
      </div>
      <div class="box box-action">
        <div class="box-title">🚀 4 Kök Hata Dedektifliği: Neden Yanlış Yaptın?:</div>
        Forma Toplam Soru, Doğru, Yanlış, Boş ve dakikanı yaz (Form netini ve soru başına saniyeni anında hesaplar). Ardından yanlış yaptığın sorulara bakıp şu 4 şıktan birini seç:
        <ul>
          <li>🟥 <strong>KOD 1 - Bilgi / Konu Eksikliği:</strong> "Formülü bilmiyordum ya da konuyu hiç hatırlayamadım."</li>
          <li>🟧 <strong>KOD 2 - Soru Kökü / Dikkatsizlik:</strong> " 'Değildir' diyordu, 'öyledir' okudum! İşlem hatası yaptım."</li>
          <li>🟨 <strong>KOD 3 - Zaman Baskısı / Panik:</strong> "Süre yetmeyecek diye korktum, acele edip yanlış şıkkı işaretledim."</li>
          <li>🟦 <strong>KOD 4 - Çeldiriciye Takılma:</strong> "İki şık arasında kaldım, yazarın kurduğu tatlı tuzağa düştüm!"</li>
        </ul>
      </div>
      <div class="box box-importance">
        <div class="box-title">💡 Neden Yapıyoruz?:</div>
        Neden hata yaptığını bilen bir öğrenciyi LGS'de hiçbir soru tuzağa düşüremez!
      </div>
    </div>
  </div>

  <!-- ÖĞRENCİ ADIM 5 -->
  <div class="step-card">
    <div class="step-header">
      <span class="step-title">Adım 5: Akşam Hata Defteri Seansı (Şampiyonun Gizli Hazinesi)</span>
      <span class="form-tag">FRM-05 &bull; Hata Defteri &bull; 1 - 3 - 14 Gün Kuralı</span>
    </div>
    <div class="step-body">
      <div class="box box-when">
        <div class="box-title">⏰ Ne Zaman Yapacaksın?:</div>
        Her akşam saat <strong>20:30 - 21:00</strong> arasında 25 dakika (Günün en değerli anıdır!).
      </div>
      <div class="box box-action">
        <div class="box-title">🚀 Masanda Nasıl Uygulayacaksın?:</div>
        <ol>
          <li>Gün boyunca testlerde yanlış yaptığın veya boş bıraktığın soruları makasla düzgünce kes.</li>
          <li>Özel <strong>Hata Defterine</strong> yapıştır. Altına video çözümden ya da öğretmeninden öğrendiğin doğru çözüm yolunu kendi cümlelerinle yaz.</li>
          <li><strong>1 - 3 - 14 Gün Kutucuklarını Çiz:</strong>
            Soruyu yapıştırdıktan <strong>1 gün sonra</strong> tekrar çöz &rarr; Tik at! <strong>3 gün sonra</strong> tekrar çöz &rarr; Tik at! <strong>14 gün sonra</strong> tekrar çöz &rarr; 3. tiki at!
          </li>
        </ol>
      </div>
      <div class="box box-importance">
        <div class="box-title">💡 Neden Yapıyoruz?:</div>
        3. tiki alan bir soruyu LGS sınavında karşına çıkarsalar bile artık gözün kapalı çözersin!
      </div>
    </div>
  </div>

  <div class="page-break"></div>

  <!-- ================= SAYFA 3 ================= -->
  <h2>BÖLÜM 2: LGS ÖĞRENCİSİ EYLEM REHBERİ (Deneme Günü &amp; 24 Saatlik Rutin)</h2>

  <!-- ÖĞRENCİ ADIM 6 -->
  <div class="step-card">
    <div class="step-header">
      <span class="step-title">Adım 6: Hafta Sonu Deneme Sınavı Cerrahisi &amp; Radar Analizi</span>
      <span class="form-tag">FRM-06 &bull; #tab6 Deneme Analiz</span>
    </div>
    <div class="step-body">
      <div class="box box-when">
        <div class="box-title">⏰ Ne Zaman Yapacaksın?:</div>
        Her hafta sonu deneme sınavı bittiğinde ve cevaplar açıklandığında.
      </div>
      <div class="box box-action">
        <div class="box-title">🚀 Neye Bakacaksın?:</div>
        <ul>
          <li><strong>Toplam Puana Değil, Radar Grafiğine Bak:</strong> Koçunun sistemindeki Radar Grafiğini aç. Türkçe, Matematik ve Fen kollarının eşit uzayıp uzamadığını gör.</li>
          <li><strong>Katsayısı 4 Olan Dersler:</strong> Matematik, Fen ve Türkçede 3 yanlışın 1 doğruyu götürdüğünü asla unutma. Emin olmadığın soruyu sallama!</li>
          <li><strong>Deneme Yanlışlarını Kes:</strong> Denemedeki tüm yanlış sorular o akşam Hata Defterine yapıştırılır.</li>
        </ul>
      </div>
    </div>
  </div>

  <!-- ÖĞRENCİ ADIM 7 -->
  <div class="step-card">
    <div class="step-header">
      <span class="step-title">Adım 7: Haftalık Koçluk Randevun (Zirve Seansı)</span>
      <span class="form-tag">FRM-07 &bull; Haftada 1 Gün &bull; 30 Dakika</span>
    </div>
    <div class="step-body">
      <div class="box box-when">
        <div class="box-title">⏰ Ne Zaman Yapacaksın?:</div>
        Haftada 1 gün, koçunla belirlediğiniz 30 dakikalık bireysel görüşme saatinde.
      </div>
      <div class="box box-action">
        <div class="box-title">🚀 Koçunla Neler Konuşacaksın?:</div>
        <ul>
          <li>Yanında Hata Defterini götür. Koçun defterinden rastgele bir soru soracak, ona nasıl çözdüğünü anlatacaksın.</li>
          <li>Koçun sistemdeki <strong>TDE Skoruna</strong> (Taktiksel Disiplin Endeksi) bakacak. Bu skor senin kaç net yaptığını değil; ne kadar planlı, dürüst ve odaklı çalıştığını gösterir.</li>
          <li>Birlikte gelecek haftanın hedeflerini belirleyeceksiniz.</li>
        </ul>
      </div>
    </div>
  </div>

  <!-- 24 SAATLİK MÜKEMMEL GÜN RUTİNİ -->
  <h2>LGS 24 SAATLİK MÜKEMMEL GÜN RUTİNİ (12 YAŞ PROTOKOLÜ)</h2>
  <div class="timeline-grid">
    <div class="timeline-col">
      <strong>🌅 07:00 - 08:00 (Sabah Uyanış)</strong>
      Güneş ışığı al, su iç, proteinli kahvaltı yap. Zihnini taze tut.
    </div>
    <div class="timeline-col">
      <strong>🏫 08:30 - 15:30 (Okul / Ders)</strong>
      Dersi derste dinle. Önemli yerlerin altını çiz. Teneffüste gözlerini dinlendir.
    </div>
    <div class="timeline-col">
      <strong>🎯 17:00 - 20:30 (Masa Seansları)</strong>
      Seans Öncesi Barkodu okut &rarr; Kronometreyle soru çöz &rarr; Seans Sonu Çıkış Biletini doldur.
    </div>
    <div class="timeline-col">
      <strong>📖 20:30 - 22:30 (Hata Defteri &amp; Uyku)</strong>
      20:30 Hata Defteri &rarr; 21:30 Kitap okuma &rarr; 22:30 Ekranı kapat, tam 8 saat uyu!
    </div>
  </div>

  <!-- FORMLAR VE BARKODLAR TABLOSU -->
  <h2 style="margin-top:6px;">CEBİNDEKİ FORMLAR VE BARKODLAR SÖZLÜĞÜ</h2>
  <table class="summary-table">
    <thead>
      <tr>
        <th>Form Adı</th>
        <th>Hangi Barkodla Açılır?</th>
        <th>Ne Zaman Açacaksın?</th>
        <th>İçine Ne Yazacaksın?</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>LGS Seans Öncesi Formu</strong></td>
        <td>Turuncu Barkod (Sınıf / Fiş)</td>
        <td>Masaya oturduğun ilk 2 dakikada</td>
        <td>Hedef soru sayısı, branş, odak puanın, 120 sn onayı</td>
      </tr>
      <tr>
        <td><strong>A4 Soru Çözüm Kağıdı</strong></td>
        <td>Masandaki Basılı Kağıt</td>
        <td>Soru çözerken canlı</td>
        <td>İşlemlerin, şık elemelerin, takıldığın soruya (?) işareti</td>
      </tr>
      <tr>
        <td><strong>LGS Seans Sonu Çıkış Bileti</strong></td>
        <td>Yeşil Barkod (Sınıf / Fiş)</td>
        <td>Seans biter bitmez (İlk 3 dk)</td>
        <td>Doğru/Yanlış/Boş, süren, 4 Kök Hatandan biri</td>
      </tr>
      <tr>
        <td><strong>Hata Defteri</strong></td>
        <td>Senin A4 Defterin</td>
        <td>Her akşam 20:30'da</td>
        <td>Kesilen yanlış sorular, çözümler ve 1-3-14 gün tikleri</td>
      </tr>
    </tbody>
  </table>

  <div class="footer-notice">
    LGS Öğrencisi Masada Günlük İcra Rehberi (LGS_Ogrenci_Basari_Kilavuzu.pdf) &copy; 2026. Şampiyonlar Şansa İnanmaz, Sürece İnanır!
  </div>

</body>
</html>`;

// ==========================================
// PDF GENERATION FUNCTION
// ==========================================
async function generatePdfs() {
  const tmpDir = os.tmpdir();
  
  const coachHtmlPath = path.join(tmpDir, 'lgs_coach_report.html');
  const studentHtmlPath = path.join(tmpDir, 'lgs_student_report.html');
  
  const coachPdfTmp = path.join(tmpDir, 'koc_tmp.pdf');
  const studentPdfTmp = path.join(tmpDir, 'ogrenci_tmp.pdf');
  
  // Primary deliverables: koç.pdf and öğrenci.pdf
  const coachPdfKoc = path.join(WORKSPACE_DIR, 'koç.pdf');
  const studentPdfOgrenci = path.join(WORKSPACE_DIR, 'öğrenci.pdf');

  // Compatibility aliases
  const coachPdfDest = path.join(WORKSPACE_DIR, 'LGS_Kocluk_Master_Raporu.pdf');
  const studentPdfDest = path.join(WORKSPACE_DIR, 'LGS_Ogrenci_Basari_Kilavuzu.pdf');

  console.log("Writing temporary HTML files...");
  fs.writeFileSync(coachHtmlPath, htmlCoachReport, 'utf8');
  fs.writeFileSync(studentHtmlPath, htmlStudentReport, 'utf8');

  const coachUrl = 'file:///' + coachHtmlPath.replace(/\\/g, '/');
  const studentUrl = 'file:///' + studentHtmlPath.replace(/\\/g, '/');

  console.log("Generating Coach PDF via Headless Chrome...");
  const cmdCoach = `"${CHROME_PATH}" --headless=new --no-sandbox --disable-gpu --print-to-pdf="${coachPdfTmp}" "${coachUrl}"`;
  execSync(cmdCoach, { stdio: 'inherit' });

  console.log("Generating Student PDF via Headless Chrome...");
  const cmdStudent = `"${CHROME_PATH}" --headless=new --no-sandbox --disable-gpu --print-to-pdf="${studentPdfTmp}" "${studentUrl}"`;
  execSync(cmdStudent, { stdio: 'inherit' });

  console.log("Copying generated PDFs to workspace as koç.pdf and öğrenci.pdf...");
  fs.copyFileSync(coachPdfTmp, coachPdfKoc);
  fs.copyFileSync(studentPdfTmp, studentPdfOgrenci);

  // Also maintain aliases
  fs.copyFileSync(coachPdfTmp, coachPdfDest);
  fs.copyFileSync(studentPdfTmp, studentPdfDest);

  const kocStat = fs.statSync(coachPdfDest);
  const ogrenciStat = fs.statSync(studentPdfDest);

  console.log(`\n================ SUCCESS ================`);
  console.log(`1. LGS_Kocluk_Master_Raporu.pdf: ${coachPdfDest} (${kocStat.size} bytes)`);
  console.log(`2. LGS_Ogrenci_Basari_Kilavuzu.pdf: ${studentPdfDest} (${ogrenciStat.size} bytes)`);
  console.log(`=========================================\n`);

  // Clean up temp files
  try {
    fs.unlinkSync(coachHtmlPath);
    fs.unlinkSync(studentHtmlPath);
    fs.unlinkSync(coachPdfTmp);
    fs.unlinkSync(studentPdfTmp);
  } catch(e) {}
}

generatePdfs().catch(err => {
  console.error("Error generating PDFs:", err);
  process.exit(1);
});
