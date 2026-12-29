# MOVA — Motion Music Studio

MOVA, el hareketlerini (veya dokunmatik alanı) sese dönüştüren, mobil ve masaüstü tarayıcılar için hazırlanmış çok sayfalı bir web deneyimidir.

## Sayfalar
- `index.html` — Tanıtım
- `studio.html` — Canlı stüdyo
- `learn.html` — Başlangıç rehberi

## Çalıştırma
Kamera erişimi için siteyi HTTPS üzerinden veya localhost'ta aç:
1. Klasörü VS Code ile aç.
2. Live Server eklentisiyle `index.html` dosyasını başlat.
3. Studio sayfasına gir. Ses için etkileşim düğmesine bas; kamera iznini yalnızca istersen ver.
4. Kamera olmadan da Studio içindeki dokunmatik kontrol alanında sürükleyerek ses üretebilirsin.

## Vercel
Bu klasörün tamamını GitHub deposuna yükleyip Vercel'de **Other** / static site olarak import et. Build command ve output directory gerekmez; root directory proje klasörü olmalı.

## Optimizasyon notları
- El takibi tek el ve 24 FPS ile sınırlandırıldı; kamera 480p hedef çözünürlükte çalışır.
- GPU el takibi kullanılır, desteklenmiyorsa CPU'ya düşer.
- Canvas çözünürlüğü 1.5x DPR ile sınırlandırılır; çizim 30 FPS (hareket azaltma tercihinde 20 FPS) ile yapılır.
- Sekme arka plana geçtiğinde kamera işleme ve ses askıya alınır.
- Mobil cihazlarda dokunmatik alternatif kontrol bulunur.
- Kamera görüntüsü sunucuya gönderilmez ve kaydedilmez; tarayıcı içinde işlenir.

## Gereksinimler
- Güncel Safari, Chrome veya Edge.
- Kamera modu için HTTPS/localhost ve tarayıcı kamera izni.
- İlk açılışta MediaPipe modülü ve el modeli CDN üzerinden indirilir. İlk yükleme internet bağlantısı gerektirir.

## Durum
Bu sürüm optimize edilmiş bir prototiptir. Gerçek cihazlarda kamera performansı, tarayıcı izinleri ve MediaPipe GPU/CPU desteği farklılık gösterebilir. Yayına almadan önce hedef iPhone ve masaüstü tarayıcıda test et.

## Studio: iki el
Sol el bas, sağ el melodi. Yükseklik nota, yatay konum ton, parmak açıklığı ses şiddeti.
Yayın: klasörü Vercel’e yükleyin (Framework: Other, build komutu yok).
