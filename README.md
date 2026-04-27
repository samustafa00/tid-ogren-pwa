# TID Ogren PWA

Turk Isaret Dili ogrenme uygulamasi, eski tek dosyali HTML prototipinden React + Vite + TypeScript tabanli yayinlanabilir PWA mimarisine tasindi. Uygulama Vercel'de statik olarak yayinlanabilir, HTTPS uzerinden mobil tarayicida kamera izni alabilir ve ana ekrana eklenebilir.

## Durum

- Mevcut `veri_seti.json` korunur ve `public/data/legacy/veri_seti_old.json` olarak yedeklenir.
- Isaretce kaynakli izinli icerikler `public/data/reference/isaretce_references.json` altinda `reference_data` olarak ayrilir.
- Kullanici kamerasi ile toplanacak landmark verisi `collected_data` katmaninda tutulur.
- Legacy dosyalar `legacy/` altinda yedeklendi.
- `gifs/` varliklari `public/gifs/` altina kopyalandi.
- `.venv-mp/` artik `.gitignore` icinde; tasinabilir olmayan eski Python ortamina guvenilmez.
- Giriş/kayıt akışı Firebase Auth ile çalışır; misafir modunda alıştırma, sınav ve skor tutulmaz.
- Gerçek lig tablosu Firestore `users` koleksiyonundan canlı okunur ve toplam puana göre sıralanır.

## Komutlar

```bash
npm install
npm run dev
npm run build
npm run test
npm run validate:dataset
npm run validate:references
npm run check:gifs
npm run fetch:isaretce
npm run migrate:dataset
```

Yerel Firebase ayarları için `.env.example` dosyasını `.env.local` olarak kopyala ve Firebase web app config değerlerini doldur:

```bash
cp .env.example .env.local
```

Python egitim hazirligi:

```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python training/preprocess_dataset.py path\to\exported-samples.json
python training/train_static_classifier.py
python training/evaluate_model.py
python training/export_model.py
python training/extract_reference_landmarks.py --references public/data/reference/isaretce_references.json
```

Gercek veri seti henuz yoksa egitim komutlari calistirilmaz. Sahte TID verisi uretilmemistir.

## Vercel Deploy

1. Repoyu Vercel'e bagla.
2. Framework olarak Vite secilir.
3. Build command: `npm run build`
4. Output directory: `dist`
5. Environment Variables bolumune Firebase `VITE_FIREBASE_*` degerlerini ekle.
6. `vercel.json` bu ayarlari projede tutar.

Kamera izni tarayicilarda HTTPS gerektirir. Vercel yayinlari HTTPS ile geldigi icin kamera mobilde calisir. Lokal gelistirmede `localhost`/`127.0.0.1` guvenli kabul edilir.

## Firebase Auth ve Gercek Lig

1. Firebase Console'da yeni proje olustur.
2. Project settings > General > Your apps bolumunden Web App ekle.
3. Web App config degerlerini `.env.local` ve Vercel Environment Variables alanina gir:

```text
VITE_FIREBASE_API_KEY
VITE_FIREBASE_AUTH_DOMAIN
VITE_FIREBASE_PROJECT_ID
VITE_FIREBASE_STORAGE_BUCKET
VITE_FIREBASE_MESSAGING_SENDER_ID
VITE_FIREBASE_APP_ID
```

4. Authentication > Sign-in method icinde Email/Password saglayicisini aktif et.
5. Firestore Database olustur.
6. Firestore Rules alanina `firestore.rules` dosyasindaki kurallari yukle.
7. Deploy sonrasi kullanicilar uygulama icinden kayit olur; her kullanici `users/{uid}` dokumanina yazilir.
8. Lig sayfasi `users` koleksiyonunu `totalScore` alanina gore buyukten kucuge siralar.

Not: Bu kurulum gercek ortak kullanici ve lig tablosu saglar. Puan yazimi istemci tarafindan yapildigi icin ileri asamada hileye dayanikli yapi icin Vercel Serverless Function veya Firebase Cloud Functions ile puan dogrulama eklenmelidir.

## Mimari

```text
src/
  camera/              Kamera stream lifecycle ve hook
  mediapipe/           MediaPipe Hands CDN yukleyici ve frame takip hook'u
  landmark-processing/ Finger state, normalizasyon, canvas cizimi
  classifier/          Landmark, konum, hareket ve guven skoruyla prototip siniflandirma
  lessons/             Dataset yukleme, validasyon, migration
  quiz/                Sinav/gorev secimi
  score/               Can, puan ve sinav gecmisi durum servisi
  dataset-tools/       Landmark ornek kaydi ve JSON export
  components/          UI ekranlari
  utils/               Ortak yardimcilar
```

## Isaretce Referans Verisi

Isaretce icerikleri izinli referans veri olarak kullanilmaktadir. Bu veriler kullaniciya ipucu, ornek gorsel/video/GIF ve dogru isaret referansi gostermek icin ayrilmistir. Bunlar tek basina modelin ana veri seti gibi ele alinmaz.

Gercek zamanli tanima basarisini artirmak icin kullanici tabanli landmark veri seti ayrica toplanir. Tek ekran goruntusu temelli eslestirme gercek kullanimda yeterli degildir; bu nedenle uygulama normalize landmark, coklu ornek destegi, confidence tabanli siniflandirma, son N frame uzerinden smoothing/debounce, GIF referanslarindan cikarilan el konumu ve hareket izi kontrolu kullanir.

`npm run fetch:isaretce` komutu izinli Isaretce referans sayfalarindan eksik GIF/video referanslarini `public/gifs/` altina indirir, `sign_labels.json` ve `isaretce_references.json` dosyalarini senkronlar. Bu komut referans/ogretici icerigi gunceller; kullanici landmark veri setinin yerine gecmez.

Isaretce GIF'lerinden cikarilan landmark referanslari `public/data/reference/isaretce_landmark_references.json` icinde tutulur. Bu sayede uygulamadaki tum aktif isaretler kamera alistirmasina girer; GIF'ler yalnizca ipucu ve ogretici referans olarak gosterilir. Daha kesin otomatik tanima icin Veri sekmesinden kullanici landmark ornekleri toplanmaya devam edilmelidir.

Yeni veri katmanlari:

```text
public/data/legacy/veri_seti_old.json
public/data/reference/isaretce_references.json
public/data/collected/user_landmark_dataset.json
public/data/labels/sign_labels.json
```

## Veri ve Model Notu

Mevcut sistem gercek bir TID ML modeli degildir. MediaPipe Hands el landmark'i cikarir; uygulama simdilik Isaretce referans GIF'lerinden uretilen normalize el sekli, yuz/govde bolgesine gore konum ve canli hareket izi kontrollerini birlestiren daha stabil bir prototip siniflandirici kullanir. Boylece yalnizca dogru el seklini kameraya gostermek yeterli sayilmaz; isaretin GIF'teki konuma ve harekete yaklasmasi gerekir.

Statik isaretler icin ilk hedef stabil prototiptir. Dinamik/cok asamali isaretler uygulamada desteklenir ama yeterli gercek hareket verisi toplanana kadar `experimental` kabul edilmelidir.

## Veri Toplama

Uygulamadaki "Veri" sekmesi:

- Kelime ve asama secer.
- Kamera karsisinda el landmark verisini yakalar.
- Goruntu kaydetmez.
- `label`, `unitId`, `stageId`, `handedness`, `landmarks`, `normalizedFeatures`, `timestamp`, `deviceInfo` alanlariyla JSON export uretir.
- Hatali ornekleri tek tek silmeyi destekler.
- Her label icin toplanan ornek sayisini gosterir.

Format ayrintisi: `docs/dataset-format.md`

## Guvenlik

- Kullanici girisi Firebase Auth ile yapilir; sifre uygulama tarafinda tutulmaz.
- Lig tablosu Firestore'dan gelir. Kayitli kullanicilar toplam puana gore buyukten kucuge siralanir.
- UI kullanici girdisini `innerHTML` ile basmaz.
- Demo olmayan gercek cok kullanicili lig icin Firebase servis katmani aktif kullanilir.
- Hileye dayanikli rekabet icin puan artislari ileride server tarafinda dogrulanmalidir.

## Bilinen Veri Uyarilari

`npm run validate:dataset` aktif label listesini ve her label icin kullanilabilir sablon veya referans medya olup olmadigini kontrol eder. `npm run validate:references` Isaretce referans kayitlarini dogrular. `npm run check:gifs` referans JSON'da kullanilan medya dosyalarinin `public/gifs/` altinda bulunup bulunmadigini ve klasorde sahipsiz medya kalip kalmadigini raporlar. Eksik gorseller uygulamayi kirmamak icin runtime'da placeholder'a duser; ipucu gorseli yoksa can harcanmaz.
