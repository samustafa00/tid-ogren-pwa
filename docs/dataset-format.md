# TID Veri Mimarisi ve Landmark Dataset Format

Bu proje goruntu kaydetmeden, tarayicida MediaPipe Hands tarafindan uretilen landmark verisini kaydeder. Gercek TID modeli egitmek icin ayni isaretin farkli kullanicilar, isik kosullari, kamera acilari ve sag/sol el varyasyonlariyla tekrarli ornekleri gerekir.

## Veri Katmanlari

```text
public/data/
  legacy/veri_seti_old.json
  reference/isaretce_references.json
  reference/isaretce_landmark_references.json
  collected/user_landmark_dataset.json
  labels/sign_labels.json
```

- `reference_data`: Isaretce kaynakli, izinli ogretici icerik. Ipucu, dogru isaret referansi ve baslangic sablonu olarak kullanilir.
- `collected_data`: Kullanici kamerasi ile toplanan landmark verisi. Gercek modelin saglamlasmasi icin ana egitim kaynagi burada buyur.
- `labels`: Unite, label, stage ve referans baglantilarini tutan katalog.
- `legacy`: Eski `veri_seti.json` yedegi. Dogrudan silinmez.

## Isaretce Referans Semasi

```json
{
  "schemaVersion": "tid-reference-data/v1",
  "references": [
    {
      "id": "isaretce-unit-merhaba-1",
      "source": "isaretce",
      "permission": true,
      "label": "Merhaba",
      "unitId": "Ünite_2_Günlük_Konuşmalar",
      "stageId": 0,
      "mediaPath": "/gifs/merhaba_1.gif",
      "mediaType": "gif",
      "description": "Izinli Isaretce referans icerigi.",
      "quality": "multi_frame",
      "available": true,
      "weakReference": false
    }
  ]
}
```

`quality` degerleri:

- `multi_frame`: GIF/video gibi cok kareli kaynaklardan landmark cikarmaya uygundur.
- `single_image`: Tek ekran goruntusu veya placeholder. Zayif referans kabul edilir.
- `legacy_template`: Eski JSON sablonundan gelen baslangic referansi.

## Export Semasi

```json
{
  "schemaVersion": "tid-landmark-export/v1",
  "exportedAt": "2026-04-26T12:00:00.000Z",
  "sampleCount": 1,
  "samples": [
    {
      "schemaVersion": "tid-landmark-sample/v1",
      "id": "uuid",
      "label": "Merhaba",
      "unitId": "Ünite_2_Günlük_Konuşmalar",
      "stageId": 0,
      "handedness": ["Right"],
      "landmarks": [
        [
          { "x": 0.41, "y": 0.33, "z": -0.01 }
        ]
      ],
      "normalizedFeatures": [0.12, -0.31, 0.02],
      "timestamp": "2026-04-26T12:00:00.000Z",
      "deviceInfo": {
        "userAgent": "Browser user agent",
        "platform": "Win32",
        "viewport": "390x844"
      }
    }
  ]
}
```

## Alanlar

- `label`: Isaretin insan tarafindan verilen etiketi.
- `unitId`: Ders/unite kimligi.
- `stageId`: Cok asamali isaretlerde asama numarasi. Ilk asama `0`.
- `handedness`: MediaPipe handedness bilgisinin ayna etkisi dikkate alinmis hali.
- `landmarks`: Her el icin 21 MediaPipe landmark noktasi.
- `normalizedFeatures`: Bilek merkezli, el boyutuna gore olceklenmis ve rotasyon etkisi azaltilmis feature vektoru.
- `deviceInfo`: Veri kalitesi analizi icin cihaz/tarayici bilgisi.

## Notlar

Mevcut `veri_seti.json` legacy sablon verisidir. Bu veri yayinlanabilir prototip icin `public/data/legacy/veri_seti_old.json` altinda korunur, fakat gercek ML modeli icin yeterli degildir. Yeni veri toplama modundan disari aktarilan JSON dosyalari `training/preprocess_dataset.py` ile egitim formatina donusturulur.

Isaretce medya iceriklerinden landmark cikarmak icin:

```bash
python training/extract_reference_landmarks.py --references public/data/reference/isaretce_references.json --out public/data/reference/isaretce_landmark_references.json
```

GIF/video kaynaklari coklu frame olarak islenir. Tek gorsel kaynaklari `single_image` olarak isaretlenir ve gercek zamanli tanima icin tek basina yeterli kabul edilmez.
