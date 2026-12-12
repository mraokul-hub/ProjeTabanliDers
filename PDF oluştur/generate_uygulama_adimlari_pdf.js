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
    line-height: 1.35;
    font-size: 7.8pt;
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
  h2 { font-size: 9.6pt; margin-top: 5px; margin-bottom: 3px; border-bottom: 1.5px solid #cbd5e1; padding-bottom: 2px; }
  h3 { font-size: 8.5pt; margin-bottom: 2px; }
  p { margin: 0 0 3px 0; }
  
  .header-card {
    border: 1.5px solid #0284c7;
    background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%);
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
  .badge-system { background: #334155; color: #ffffff; }
  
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
    background: #eff6ff;
    color: #1d4ed8;
    font-size: 6.6pt;
    font-weight: 700;
    padding: 1.5px 5px;
    border-radius: 3px;
    border: 1px solid #bfdbfe;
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
  .box-system {
    background: #f8fafc;
    border-left: 3px solid #475569;
    color: #334155;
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
  
  .crisis-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px;
    margin-top: 3px;
    font-size: 7pt;
  }
  .crisis-card {
    border: 1px solid #e2e8f0;
    border-radius: 4px;
    padding: 4px 5px;
    background: #f8fafc;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .crisis-card h4 {
    margin: 0 0 2px 0;
    font-size: 7.3pt;
    color: #b91c1c;
  }

  .session-flow {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 3.5px;
    margin-top: 3px;
    font-size: 6.9pt;
  }
  .session-flow-col {
    background: #f1f5f9;
    border: 1px solid #cbd5e1;
    border-radius: 4px;
    padding: 3.5px 4.5px;
  }
  .session-flow-col strong {
    color: #0369a1;
    display: block;
    margin-bottom: 2px;
  }
`;

const htmlContent = `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8">
  <title>LGS Koçluk Uygulama Adımları: Ne Zaman, Hangi Form İle, Neyi Yapmalı?</title>
  <style>${BASE_CSS}</style>
</head>
<body>

  <!-- ================= SAYFA 1 ================= -->
  <div class="header-card">
    <span class="badge badge-coach">LGS BİLİŞSEL KOÇLUK UYGULAMA REHBERİ</span>
    <span class="badge badge-system">MEB MAARİF MODELİ &bull; SÜREÇ YÖNETİMİ</span>
    <h1>LGS Koçluk Uygulama Adımları: Ne Zaman, Hangi Form İle, Neyi Yapmalı?</h1>
    <p style="font-size: 7.5pt; color: #334155; margin-bottom: 2px;">
      Bu operasyonel rehber; 12 yaşındaki bir LGS öğrencisinin ve eğitim koçunun günlük, haftalık ve deneme süreçlerinde hangi aşamada hangi barkodu/formu kullanacağını, masada ne yapacağını ve hangi pedagojik adımı atacağını adım adım açıklar.
    </p>
    <div class="meta-grid">
      <div class="meta-item"><strong>Hedef:</strong> 8. Sınıf Öğrencisi &bull; Koç İşbirliği</div>
      <div class="meta-item"><strong>Çekirdek Sistem:</strong> Proje Tabanlı Ders İşleme Altyapısı</div>
      <div class="meta-item"><strong>Temel Araçlar:</strong> Sınıf/Öğrenci Barkodları, HTML Formlar</div>
      <div class="meta-item"><strong>Zaman Disiplini:</strong> 120 Sn Kuralı &bull; Turlama Tekniği</div>
      <div class="meta-item"><strong>Hata Yönetimi:</strong> 4 Kök Hata &bull; 1-3-14 Gün Defteri</div>
      <div class="meta-item"><strong>Resmî Dosya:</strong> uygulama adımları.pdf (A4 Tam Protokol)</div>
    </div>
  </div>

  <h2>1. GENEL SÜREÇ ZAMAN ÇİZELGESİ VE HIZLI BAŞVURU</h2>
  <table class="summary-table">
    <thead>
      <tr>
        <th style="width: 18%;">Zamanlama (Ne Zaman?)</th>
        <th style="width: 24%;">Kullanılan Form &amp; Barkod</th>
        <th style="width: 24%;">Öğrenci Ne Yapacak? (12 Yaş Dili)</th>
        <th style="width: 34%;">Koç Ne Yapacak? (Sistem Eylemi)</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Sene / Dönem Başlangıcı</strong></td>
        <td><code>vak_formu.html</code> (FRM-01)</td>
        <td>30 soruyu yanıtla, Görsel/İşitsel/Kinestetik stilini öğren. Masanı buna göre düzenle.</td>
        <td>VAK motorundan öğrencinin öğrenme profilini onayla, özel masa stratejisi ata.</td>
      </tr>
      <tr>
        <td><strong>Her Seans Öncesi (2 Dk Önce)</strong></td>
        <td><code>lgs_seans_oncesi_formu.html</code> (Turuncu QR)</td>
        <td>Barkodu okut; hedef sorunu, planlanan süreni yaz, 120 sn kuralını onayla ve başla.</td>
        <td>Panelde <code>student_forms</code> havuzuna düşen hedefi ve odak skorunu izle.</td>
      </tr>
      <tr>
        <td><strong>Masada Soru Çözerken</strong></td>
        <td><code>Soru_Cozum_Kagit_Formu.html</code> (A4 Şablon)</td>
        <td>Kronometreni aç, 120 sn kuralına uy. Çözemediğin soruya (?) koy ve sonraki soruya geç.</td>
        <td>Haftalık görüşmede işlem adımlarını ve soru kağıdı düzenini denetle.</td>
      </tr>
      <tr>
        <td><strong>Seans Biter Bitmez (İlk 3 Dk)</strong></td>
        <td><code>lgs_seans_sonrasi_formu.html</code> (Yeşil QR)</td>
        <td>D, Y, B ve süreni gir. 4 Kök Hata tuzağından birini seç. Netini ve hızını gör!</td>
        <td>Öğrencinin netini, soru başına saniye hızını ve kök hata kodunu panelden incele.</td>
      </tr>
      <tr>
        <td><strong>Her Akşam Saat 20:30'da</strong></td>
        <td><code>Hata Defteri</code> (A4 Fiziksel Defter)</td>
        <td>Günün yanlış sorularını makasla kesip yapıştır. 1, 3 ve 14 gün sonra tekrar çözüp tik at.</td>
        <td>Defterden 3. tiki almış rastgele bir soruyu canlı çözdürerek kalıcılığı test et.</td>
      </tr>
      <tr>
        <td><strong>Hafta Sonu Deneme Bitiminde</strong></td>
        <td><code>#tab6 Deneme Analiz</code> (Radar Grafik)</td>
        <td>Netlerine üzülme; Radar grafiğine bak. Türkçe/Mat/Fen kanatlarını eşit tutmaya çalış.</td>
        <td>MEB katsayılı analiz yap, 3Y1D kayıplarını raporla, eksik kazanımlara reçete yaz.</td>
      </tr>
      <tr>
        <td><strong>Haftalık Koçluk Randevusunda</strong></td>
        <td><code>#tab-koc-gorusme</code> &bull; TDE Skoru</td>
        <td>Hata defterinle koçuna git. TDE puanını ve masadaki zaferlerini koçunla kutla.</td>
        <td>30 dakikalık bireysel görüşmeyi yürüt; TDE ve plato durumuna göre haftayı planla.</td>
      </tr>
      <tr>
        <td><strong>Pazar Akşamı (Veli İletişimi)</strong></td>
        <td><code>veli-form.html</code> &bull; WA/BiP Bülteni</td>
        <td>Ailenden baskı görmeden haftanı tamamla. Koçunun rehberliğine güven.</td>
        <td>İki modlu WhatsApp/BiP bültenini veliye at; evde net konuşulmasını kesin yasakla.</td>
      </tr>
    </tbody>
  </table>

  <h2>2. ADIM ADIM AYRINTILI UYGULAMA REHBERİ (NE ZAMAN, NEYİ, NASIL YAPMALI?)</h2>

  <!-- AŞAMA 1 -->
  <div class="step-card">
    <div class="step-header">
      <span class="step-title">Aşama 1: Sene ve Dönem Başlangıcı &bull; Bilişsel Stil ve Başlangıç Taraması</span>
      <span class="form-tag">vak_formu.html &bull; FRM-01</span>
    </div>
    <div class="step-body">
      <div class="box box-when">
        <div class="box-title">⏰ Ne Zaman?:</div>
        LGS yolculuğunun ilk haftasında bir kez yapılır.
      </div>
      <div class="box box-guide">
        <div class="box-title">🧒 12 Yaşındaki Çocuğa Anlatım:</div>
        <em>"Her futbolcunun favori bir ayağı vardır; senin de beyninin dünyayı en iyi algıladığı bir süper gücü var. 30 soruluk testimizi dolduruyoruz ve senin Görsel mi, İşitsel mi, Kinestetik mi olduğunu keşfediyoruz. Masanı senin beynine göre süslüyoruz!"</em>
      </div>
      <div class="box box-system">
        <div class="box-title">🧑‍🏫 Koçun Eylemi:</div>
        <code>vak-engine.js</code> skorlarını inceler. Görsel öğrenciye formül panosu, işitsel öğrenciye sesli akran anlatımı, kinestetik öğrenciye 35 dk pomodoro blokları atar.
      </div>
    </div>
  </div>

  <!-- AŞAMA 2 -->
  <div class="step-card">
    <div class="step-header">
      <span class="step-title">Aşama 2: Günlük Seans Öncesi &bull; Barkod Okutma ve Zihni Derse Kilitleme</span>
      <span class="form-tag">lgs_seans_oncesi_formu.html &bull; FRM-02</span>
    </div>
    <div class="step-body">
      <div class="box box-when">
        <div class="box-title">⏰ Ne Zaman?:</div>
        Masa başına oturulduğu an, kitap açılmadan <strong>2 dakika önce</strong>.
      </div>
      <div class="box box-guide">
        <div class="box-title">🧒 12 Yaşındaki Çocuğa Anlatım:</div>
        <em>"Masaya hedefsiz oturursan beynin hayal kurmaya başlar. Telefonunla masandaki turuncu barkodu okutuyorsun. Sınıfın ve adın hazır geliyor. 'Bugün Matematikten 25 soru çözeceğim ve 120 saniye kuralına uyacağım' diyorsun. Zihnin bir savaş uçağı gibi kilitleniyor!"</em>
      </div>
      <div class="box box-system">
        <div class="box-title">🧑‍🏫 Koçun Eylemi:</div>
        Firebase <code>student_forms/$teacherId</code> havuzundan seans hedefini ve odak puanını kontrol eder. Odak < 3 ise öğrenciye seans yükünü hafifletme uyarısı verir.
      </div>
    </div>
  </div>

  <div class="page-break"></div>

  <!-- ================= SAYFA 2 ================= -->
  <h2>2. ADIM ADIM AYRINTILI UYGULAMA REHBERİ (Devamı)</h2>

  <!-- AŞAMA 3 -->
  <div class="step-card">
    <div class="step-header">
      <span class="step-title">Aşama 3: Masada İcra &bull; Kronometre Disiplini ve 120 Saniye Kuralı</span>
      <span class="form-tag">Soru_Cozum_Kagit_Formu.html &bull; FRM-03</span>
    </div>
    <div class="step-body">
      <div class="box box-when">
        <div class="box-title">⏰ Ne Zaman?:</div>
        Kronometrenin çalıştığı 40-50 dakikalık soru çözme seansı boyunca.
      </div>
      <div class="box box-guide">
        <div class="box-title">🧒 12 Yaşındaki Çocuğa Anlatım:</div>
        <em>"Sorularla asla inatlaşma! Yeni nesil bir soruda 120 saniyede (2 dakika) çözüm yolunu bulamazsan dur; soru kağıdına büyük bir (?) koy ve sıradaki soruya geç. Tüm testi bitirdikten sonra kalan vaktinde (?) koyduğun sorulara dön. Buna Turlama Tekniği denir!"</em>
      </div>
      <div class="box box-system">
        <div class="box-title">🧑‍🏫 Koçun Eylemi:</div>
        Öğrencinin A4 soru çözüm kağıdında işlemlerini dağınık yapıp yapmadığını, soru başına harcanan süreyi ve turlama tekniğine sadakatini denetler.
      </div>
    </div>
  </div>

  <!-- AŞAMA 4 -->
  <div class="step-card">
    <div class="step-header">
      <span class="step-title">Aşama 4: Seans Sonu &bull; Çıkış Biletini Kesme ve 4 Kök Hata Dedektifliği</span>
      <span class="form-tag">lgs_seans_sonrasi_formu.html &bull; FRM-04</span>
    </div>
    <div class="step-body">
      <div class="box box-when">
        <div class="box-title">⏰ Ne Zaman?:</div>
        Seans bitip cevaplar kontrol edildikten sonra <strong>masadan kalkmadan ilk 3 dakikada</strong>.
      </div>
      <div class="box box-guide">
        <div class="box-title">🧒 12 Yaşındaki Çocuğa Anlatım:</div>
        <em>"Yeşil barkodu okut. Doğru, yanlış, boş sayılarını ve geçen süreni gir. Sistem netini ve soru başına kaç saniye harcadığını hemen hesaplasın. Yanlış sorularına bak ve 'Neden kaçırdım?' dedektifliğini yap: Konuyu mu unuttun? Acele mi ettin? Dikkatin mi dağıldı? Birini seç!"</em>
      </div>
      <div class="box box-system">
        <div class="box-title">🧑‍🏫 Koçun Eylemi:</div>
        Öğrencinin netini ve hızını (ortalama sn/soru) takip eder. Kök hata dağılımına göre konu anlatımı mı yoksa dikkat egzersizi mi atanacağına karar verir.
      </div>
    </div>
  </div>

  <!-- AŞAMA 5 -->
  <div class="step-card">
    <div class="step-header">
      <span class="step-title">Aşama 5: Gün Sonu &bull; Hata Defteri ve 1 - 3 - 14 Gün Aralıklı Tekrar</span>
      <span class="form-tag">Fiziksel Hata Defteri &bull; tab-koc-hata</span>
    </div>
    <div class="step-body">
      <div class="box box-when">
        <div class="box-title">⏰ Ne Zaman?:</div>
        Her akşam saat <strong>20:30 - 21:00</strong> arasında 25 dakika.
      </div>
      <div class="box box-guide">
        <div class="box-title">🧒 12 Yaşındaki Çocuğa Anlatım:</div>
        <em>"Yanlış yaptığın sorular senin altın madenindir! Makasla kesip Hata Defterine yapıştır. Doğru çözümünü altına yaz. 1 gün sonra, 3 gün sonra ve 14 gün sonra aynı soruyu tekrar çözüp tik at. 3 tiki alan soru artık LGS'de senin banko netindir!"</em>
      </div>
      <div class="box box-system">
        <div class="box-title">🧑‍🏫 Koçun Eylemi:</div>
        Haftalık görüşmede hata defterinden rastgele 3. tiki almış bir soruyu canlı çözdürür. Unutma eğrisinin kırıldığını doğrular.
      </div>
    </div>
  </div>

  <!-- AŞAMA 6 -->
  <div class="step-card">
    <div class="step-header">
      <span class="step-title">Aşama 6: Hafta Sonu &bull; Deneme Sınavı Cerrahisi ve Radar Grafik Analizi</span>
      <span class="form-tag">#tab6 Deneme Analiz &bull; ui-exams.js</span>
    </div>
    <div class="step-body">
      <div class="box box-when">
        <div class="box-title">⏰ Ne Zaman?:</div>
        Hafta sonu uygulanan deneme sınavının sonuçları çıktığı gün.
      </div>
      <div class="box box-guide">
        <div class="box-title">🧒 12 Yaşındaki Çocuğa Anlatım:</div>
        <em>"Toplam puana bakıp üzülmek veya havalara girmek yok! Koçunun ekranındaki Radar Grafiğine bakıyoruz. Türkçe, Matematik ve Fen kolların dengeli mi? Fen netin geride mi kalmış? Eksik kalan yeri hemen tespit edip hafta içine telafi koyuyoruz."</em>
      </div>
      <div class="box box-system">
        <div class="box-title">🧑‍🏫 Koçun Eylemi:</div>
        Katsayısı 4 olan derslerde (Türkçe, Mat, Fen) 3Y1D kuralı net kaybını inceler. Deneme yanlışlarının Hata Defterine aktarılmasını zorunlu kılar.
      </div>
    </div>
  </div>

  <div class="page-break"></div>

  <!-- ================= SAYFA 3 ================= -->
  <h2>3. 4 KÖK HATA EYLEM VE İYİLEŞTİRME MATRİSİ (12 YAŞ DİLİYLE)</h2>
  <div class="crisis-grid">
    <div class="crisis-card">
      <h4 style="color:#b91c1c;">🟥 KOD 1: Bilgi ve Konu Eksikliği ("Konuyu Bilmiyordum")</h4>
      <p style="font-size:6.9pt; color:#334155;">
        <strong>Çocuğun Yaşadığı:</strong> Soruyu okuduğunda formülü, kuralı veya tanımı hiç hatırlayamadı.<br>
        <strong>Uygulanacak Eylem:</strong> Yeni nesil soru çözümü hemen durdurulur! MEB ders kitabından veya konu anlatım videosundan eksik mikro-kazanım 20 dakika çalışılır, ardından 10 adet kolay kazanım sorusu çözülür.
      </p>
    </div>
    <div class="crisis-card">
      <h4 style="color:#c2410c;">🟧 KOD 2: Soru Kökü ve Dikkatsizlik ("Gözümden Kaçtı")</h4>
      <p style="font-size:6.9pt; color:#334155;">
        <strong>Çocuğun Yaşadığı:</strong> "Hangisi söylenemez" diyordu, söylenebilir sandı; ya da basit toplama hatası yaptı.<br>
        <strong>Uygulanacak Eylem:</strong> Sorunun kökü fosforlu kalemle boyanır. "Soruyu çözmeden önce soru kökünü sesli fısılda" kuralı getirilir. Masada su içme ve nefes molası verilir.
      </p>
    </div>
    <div class="crisis-card">
      <h4 style="color:#854d0e;">🟨 KOD 3: Zaman Baskısı ve Panik ("Süre Yetmeyecek Sandım")</h4>
      <p style="font-size:6.9pt; color:#334155;">
        <strong>Çocuğun Yaşadığı:</strong> Kronometre ilerlerken heyecanlandı, acele edip ilk gördüğü şıkkı işaretledi.<br>
        <strong>Uygulanacak Eylem:</strong> 120 saniye kuralı sıkılaştırılır. Takıldığı soruda hemen (?) koyup sonraki soruya geçme (turlama tekniği) canlandırma provası yapılır.
      </p>
    </div>
    <div class="crisis-card">
      <h4 style="color:#1d4ed8;">🟦 KOD 4: Akıl Yürütme ve Çeldirici ("İki Şık Arasında Kaldım")</h4>
      <p style="font-size:6.9pt; color:#334155;">
        <strong>Çocuğun Yaşadığı:</strong> Soru yazarının kurduğu tuzak şıkkı doğru sandı, derin düşünemedi.<br>
        <strong>Uygulanacak Eylem:</strong> Soru Hata Defterine yapıştırılır. Şıkların yanına "Neden A değil, neden C doğru?" gerekçesi tek tek yazdırılır (Feynman Akran Metodu).
      </p>
    </div>
  </div>

  <h2>4. 30 DAKİKALIK HAFTALIK BİREYSEL KOÇLUK GÖRÜŞME AKIŞI</h2>
  <div class="session-flow">
    <div class="session-flow-col">
      <strong>1. Faz: Duygu Regülasyonu (0-5 Dk)</strong>
      Kesinlikle ders konuşulmaz! Çocuğun haftalık ruh hali, uykusu, enerjisi dinlenir. Korkuları ve kaygısı hafifletilir.
    </div>
    <div class="session-flow-col">
      <strong>2. Faz: Veri Cerrahisi (6-15 Dk)</strong>
      Sistemden Seans Öncesi/Sonu kayıtları ve TDE puanı incelenir. 120 sn kuralına ne kadar uyulduğu değerlendirilir.
    </div>
    <div class="session-flow-col">
      <strong>3. Faz: Hata Defteri Sınavı (16-25 Dk)</strong>
      Fiziksel Hata Defteri açılır. 3. tiki almış bir soru canlı çözdürülür. Yanlışların neden nete dönüştüğü kutlanır.
    </div>
    <div class="session-flow-col">
      <strong>4. Faz: Yeni Hafta Hedefi (26-30 Dk)</strong>
      Gelecek haftanın hedef soru sayısı, branşları belirlenir. Veliye gönderilecek bülten modu (Standart vs Krizsiz) seçilir.
    </div>
  </div>

  <h2>5. RESMÎ LGS FORM VE BARKOD ENTEGRASYON DİZİNİ</h2>
  <table class="summary-table">
    <thead>
      <tr>
        <th style="width:12%;">Form Kodu</th>
        <th style="width:28%;">Resmî Dosya / Araç Adı</th>
        <th style="width:20%;">Erişim Şekli</th>
        <th style="width:15%;">Uygulayıcı</th>
        <th style="width:25%;">Kritik Görevi</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>FRM-01</strong></td>
        <td><code>vak_formu.html</code></td>
        <td>Web Link / Sınıf QR</td>
        <td>Öğrenci &bull; Koç</td>
        <td>30 Soru Bilişsel Algı ve Masa Düzeni Tespiti</td>
      </tr>
      <tr>
        <td><strong>FRM-02</strong></td>
        <td><code>lgs_seans_oncesi_formu.html</code></td>
        <td>Turuncu Barkod (Sınıf/Fiş)</td>
        <td>Öğrenci</td>
        <td>Hedef Soru, Odak (1-5), 120 Sn Taahhüt Sözleşmesi</td>
      </tr>
      <tr>
        <td><strong>FRM-03</strong></td>
        <td><code>Soru_Cozum_Kagit_Formu.html</code></td>
        <td>Masada A4 Baskı</td>
        <td>Öğrenci</td>
        <td>Canlı Seans İşlem Düzeni, 120 Sn Kuralı ve Kronometre</td>
      </tr>
      <tr>
        <td><strong>FRM-04</strong></td>
        <td><code>lgs_seans_sonrasi_formu.html</code></td>
        <td>Yeşil Barkod (Sınıf/Fiş)</td>
        <td>Öğrenci</td>
        <td>Canlı Net, Sn/Soru Hızı, 4 Kök Hata Teşhisi</td>
      </tr>
      <tr>
        <td><strong>FRM-05</strong></td>
        <td><code>Fiziksel Hata Defteri</code></td>
        <td>A4 Defter &bull; Tab 13</td>
        <td>Öğrenci &bull; Koç</td>
        <td>1 - 3 - 14 Gün Aralıklı Tekrar Takip Sistemi</td>
      </tr>
      <tr>
        <td><strong>FRM-06</strong></td>
        <td><code>#tab6 Deneme Analiz</code></td>
        <td>Radar Grafiği &bull; ui-exams.js</td>
        <td>Koç &bull; Öğrenci</td>
        <td>Branş Net Cerrahisi ve 3Y1D Kayıp Raporu</td>
      </tr>
      <tr>
        <td><strong>FRM-07</strong></td>
        <td><code>veli-form.html &amp; WA/BiP</code></td>
        <td>WhatsApp / BiP Köprüsü</td>
        <td>Koç &bull; Veli</td>
        <td>İki Modlu Veli Bülteni (Evde Net Konuşmasını Yasaklama)</td>
      </tr>
    </tbody>
  </table>

  <div class="footer-notice">
    LGS Koçluk Uygulama Adımları Rehberi (uygulama adımları.pdf) &copy; 2026. MEB Maarif Modeli ile %100 Uyumludur.
  </div>

</body>
</html>`;

async function generatePdf() {
  const tmpDir = os.tmpdir();
  const htmlPath = path.join(tmpDir, 'uygulama_adimlari.html');
  const pdfTmp = path.join(tmpDir, 'uygulama_adimlari_tmp.pdf');
  const pdfDest = path.join(WORKSPACE_DIR, 'uygulama adımları.pdf');

  console.log("Writing temporary HTML file...");
  fs.writeFileSync(htmlPath, htmlContent, 'utf8');

  const fileUrl = 'file:///' + htmlPath.replace(/\\/g, '/');

  console.log("Generating 'uygulama adımları.pdf' via Headless Chrome...");
  const cmd = `"${CHROME_PATH}" --headless=new --no-sandbox --disable-gpu --print-to-pdf="${pdfTmp}" "${fileUrl}"`;
  execSync(cmd, { stdio: 'inherit' });

  console.log("Copying generated PDF to workspace...");
  fs.copyFileSync(pdfTmp, pdfDest);

  const stat = fs.statSync(pdfDest);
  console.log(`\n================ SUCCESS ================`);
  console.log(`Created: ${pdfDest} (${stat.size} bytes)`);
  console.log(`=========================================\n`);

  // Clean up temp
  try {
    fs.unlinkSync(htmlPath);
    fs.unlinkSync(pdfTmp);
  } catch(e) {}
}

generatePdf().catch(err => {
  console.error("Error generating PDF:", err);
  process.exit(1);
});
