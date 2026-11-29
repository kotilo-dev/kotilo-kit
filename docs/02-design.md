# 02 — Tasarım

Mockup (Claude Design canvas, 3 artboard): **Palette 720×480**, **Tam pencere 1280×800 (Base64)**, **Ayarlar › Tema 1280×800**. 1.1 ekleri ayrı canvas'ta ("Kotilo Kit 1.1 Mockup", 5 artboard): **Pipeline düzenleyici 1280×800**, **Pipeline'a ekle menüsü**, **Ayarlar › Pipeline'lar**, **Ayarlar › Eklentiler**, **kit add onayı** (`docs/mockup/`, aşağıda *1.1*). 1.1.1 ekleri: "Kotilo Kit 1.1.1 Ayarlar Mockup" canvas'ı, 5 artboard: **Ayarlar › Genel**, **Kısayollar**, **Pano algılama**, **Gizlilik**, **Hakkında** (aşağıda *1.1.1*). Her artboard'un Tweaks panelinde `theme` anahtarı 7 temayı gösterir; uygulama görünümü bu mockup'a birebir uyar.

## Token'lar
Tüm Kotilo ürünleriyle ortak ad seti. CSS değişkeni `--kit-<token>`; değerler yalnızca `05-themes.toml`'dan gelir.

| Token | Rol | Mocha örneği |
|---|---|---|
| `crust` | durum çubuğu, en alt katman | #11111b |
| `mantle` | kenar çubuğu, panel zemini, başlık çubuğu | #181825 |
| `base` | pencere zemini | #1e1e2e |
| `s0` (surface0) | seçili satır, kart, kenarlık | #313244 |
| `s1` (surface1) | pencere kenarlığı, kısayol rozeti kenarı | #45475a |
| `overlay` | ikincil ikon, kısayol metni, bölüm başlığı | #6c7086 |
| `subtext` | açıklama metni, pasif menü | #a6adc8 |
| `text` | ana metin | #cdd6f4 |
| `blue` | birincil aksiyon (Kopyala, aktif segment), Kodlama kategorisi | #89b4fa |
| `mauve` | palette'te seçili araç ikonu, Üreteç kategorisi | #cba6f7 |
| `green` | çevrimdışı rozeti, çıktı metni, Metin kategorisi | #a6e3a1 |
| `yellow` | Format kategorisi, uyarı | #f9e2af |
| `peach` | Zaman kategorisi | #fab387 |
| `red` | hata satırı, kapatma noktası | #f38ba8 |
| `teal` | pano algılama şeridi, Web kategorisi | #94e2d5 |

Aksan üstüne metin daima `crust` (ör. mavi buton → `crust` yazı). Kategori renkleri sabit eşleme: Kodlama=blue, Format=yellow, Metin=green, Zaman·Sayı=peach, Üreteç·Kripto=mauve, Web·Ağ=teal, Renk·Görsel=red.

## Tipografi
- UI: Inter 400/500/600 (paketli). Başlık 20/600, menü 13, açıklama 12, bölüm etiketi 10–11/600 letter-spacing 0.06–0.08em büyük harf.
- Kod/giriş/çıktı/kısayol: JetBrains Mono 400/500 (paketli; Fira Code, Cascadia Code, Iosevka seçenek). Varsayılan 13 px, satır 1.6.
- Fontlar uygulamayla gelir; ağdan font yüklenmez.

## Yerleşim

### Palette (720×480, köşe 14, kenarlık `s1`, gölge 0 24 64 rgba(0,0,0,.5))
1. Arama satırı 52 px: büyüteç ikon (`subtext`), input mono 18/500, sağda `esc` rozeti.
2. Pano şeridi 40 px, zemin `mantle`: pano ikonu + "Panoda JWT algılandı" (`teal` 12/500) + içerik önizleme mono 12 `overlay` ellipsis. Pano algılanmadıysa şerit yok.
3. Liste: bölüm başlığı "ÖNERİLEN" / "SON KULLANILAN" (11/600 `overlay`). Satır 52 px: 32 px ikon kutusu (seçili: aksan zemin + `crust` ikon; diğer: `s0` zemin + aksan ikon), ad 14/600 (seçili) veya 14/500, açıklama 12 `subtext`, sağda kısayol (`enter` rozeti seçilide aksan zemin; diğerlerinde `⌘2` mono `overlay`).
4. Alt çubuk 36 px `mantle`: `↵ çalıştır ve panoya yaz · ctrl ↵ tam pencerede aç · tab seçenekler`, sağda yeşil nokta + tema adı.

### Tam pencere (1280×800, köşe 12)
- Başlık çubuğu 44 px `mantle`: trafik ışıkları (macOS; Windows/Linux'ta sistem düğmeleri), logo (22 px kare: `base` zemin, `s0` kenar, içinde uygulama ikonundaki salyangoz + İngiliz anahtarı işareti, çizgi `mauve`, anten uçları `yellow`; kaynak `apps/desktop/assets/icon.svg`) + "Kotilo Kit" 13/600, ortada 480 px arama kutusu (`ctrl K` rozeti), sağda tema ve ayarlar ikon butonları (32×32, kenarlık `s0`).
- Kenar çubuğu 232 px `mantle`, sağ kenarlık `s0`: kategori başlıkları 10/600 büyük harf `overlay`; araç satırı 7 px dikey padding, 8 px renkli kare (kategori rengi), seçili: `s0` zemin, `text`, 500.
- Ana alan padding 20 24: başlık satırı (h1 20/600, segmented Encode/Decode — aktif `blue` zemin `crust` yazı 600, checkbox'lar `blue` accent, sağda "Pipeline'a ekle" ikincil buton).
- Giriş/Çıktı: 2 sütun grid gap 16, panel kenarlık `s0`, köşe 10, zemin `mantle`; başlık satırı 36 px (etiket 12/600, meta mono 11 `overlay`, butonlar 11 px). Giriş textarea mono 13/1.6 `text`; çıktı mono 13/1.6 `green`, word-break.
- Öneri şeridi 40 px: kalkan ikon `teal`, "Girişin JSON olduğu algılandı:" `subtext`, linkler `blue` 500 ayırıcı "·".
- Durum çubuğu 28 px `crust`, mono 11 `overlay`: çevrimdışı rozeti · tema · font · (sağ) araç/eklenti sayısı · sürüm.

### Ayarlar › Görünüm
- Kenar çubuğu: Genel, Görünüm, Kısayollar, Pano algılama, Eklentiler, Pipeline'lar, Gizlilik, Hakkında.
- Tema kartları 4 sütun grid: üst yarı temanın `base` zemini üstünde `text`/`subtext` çizgileri ve 7 aksan karesi (16 px, köşe 4); alt yarı ad 13/500 + id mono 11 `overlay`; seçili kart kenarlığı 2 px `blue`, diğerleri `s0`. Son kart "+ Özel tema" kesik kenarlık.
- İki ayar kartı: Yazı tipi (mono seçimi, boyut slider 11–18, ligature) ve Pencere (palette opaklığı 60–100, köşe 0–16, kompakt yoğunluk).

### 1.1 — Pipeline ve eklentiler
- **Pipeline ikonu:** kategori rengi yok; kenar çubuğu ve listelerde 8 px kare yerine 1.5 px kenarlıklı içi boş kare (`text` seçili, `subtext` diğer). Kenar çubuğunda "PIPELINE" bölümü kategorilerin en üstünde.
- **Pipeline'a ekle** (araç başlık satırındaki ikincil buton): butonun altında sağa hizalı 340 px menü, zemin `mantle`, kenarlık `s1`, köşe 10. Üstte "Pipeline ara…" arama; ilk satır "+ Yeni pipeline" (seçili, `enter` rozeti; aracı mevcut seçenekleriyle ilk adım yapar ve düzenleyiciyi açar); "SONUNA EKLE" başlığı altında mevcut pipeline'lar (ad mono 12 + zincir 11 `subtext`). Alt şerit `crust`: "↵ ekle · seçili seçenekler adımla taşınır".
- **Pipeline düzenleyici** (ana alan): başlık satırı "Pipeline / [ad input mono 18/600]" + "N adım · canlı" meta, sağda "Palette'te göster" checkbox, Vazgeç (ikincil), Kaydet (`blue`). Altında grid `360px | 1fr`: solda **Adımlar** paneli (adım kartı: numara mono 11 `overlay`, kategori karesi, ad 13/600, ↑ ↓ × ikon butonları 24 px; kartın içinde aracın seçenekleri aynı bileşenlerle; seçili kart 2 px `blue` kenarlık; kartlar arası "↓ metin" mono 11 `overlay`; en altta kesik kenarlıklı "+ Adım ekle" `ctrl ↵`; panel alt şeridinde dosya yolu mono 11). Sağda Giriş ve Çıktı panelleri alt alta (1fr/1fr); Çıktı başlığında adım seçici (son adım varsayılan, ara çıktılar seçilebilir) + "N satır · N ms".
- **Ayarlar › Pipeline'lar:** başlık + "N dosya" meta, sağda "Klasörü aç" (ikincil), "+ Yeni pipeline" (`blue`). Açıklama satırı CLI örneğiyle. Her pipeline bir satır kartı (`mantle`, köşe 10): ad mono 13/500 (150 px), adım zinciri (kategori karesi + ad, ayırıcı "→" `overlay`), "Palette" checkbox, Düzenle · Çoğalt · Sil. Bozuk pipeline: kenarlık `red` %40, eksik adım üstü çizili `red`, altında `red` 12 px neden satırı; Palette kapalı. Altta "Dosya biçimi" kartı TOML örneği.
- **Ayarlar › Eklentiler:** başlık + "N etkin · N hatalı", "Klasörü aç", "kit-tools'tan ekle…" (`blue`). Kalkan ikonlu bilgi şeridi (sandbox sınırları + klasör yolu). Eklenti kartı: kategori karesi, ad 13/600 + "id · sürüm" mono 11, açıklama 12 `subtext`; kaynak rozeti ("kit-tools · imza doğrulandı" `teal` onay ikonlu ya da "yerel dosya" `subtext`), "Etkin" checkbox, Kaldır. Yüklenemeyen eklenti: kenarlık `red` %40, `red` mono 12 hata satırı, "Yeniden yükle". Alt not: Kit kendiliğinden ağa çıkmaz.
- **kit add onayı:** 480 px modal (`base`, kenarlık `s1`, gölge palette ile aynı), başlık 16/600 "kit-tools'tan eklenti kur", alt metin "Kit'in yaptığı tek ağ çağrısı budur". Eklenti adı input (mono); `mantle` tanım listesi: Bağlanılacak, İndirilecek, Gönderilen, Doğrulama. Alt şerit `mantle`: "esc iptal", İptal, "Bağlan ve kur" (`blue`). "Bir daha sorma" yoktur; her kurulumda sorulur. Tanım listesi değerleri uygulamada gerçek kaynağı gösterir: Bağlanılacak `kotilo.dev/kit-tools`, İndirilecek `index.json · index.json.sig · tools/<ad>.ts`, Doğrulama "…tutmazsa hiçbir şey kurulmaz" (doğrulama yazmadan önce yapılır). Ad geçersizken "Bağlan ve kur" pasiftir; hata `red` 12 px satır olarak listenin altında görünür.

### 1.1.1 — Ayarlar'ın kalan bölümleri
Hepsi Görünüm ile aynı iskelet: 232 px kenar çubuğu, başlık 20/600, kartlar `mantle`, kenarlık `s0`, köşe 10. Satır kartı: solda başlık 13/600 + açıklama 12 `subtext`, sağda kontrol; satırlar arası `s0` çizgi.
- **Genel:** Dil (English · Türkçe segmented; değişince arayüz ve tepsi menüsü hemen döner), "Gizli başlat" checkbox (`general.start_hidden`; kapalıysa açılışta tam pencere de açılır, bir sonraki açılışta geçerli). "Ayar dosyası" kartı: yol mono 12 (`base` zemin kod kutusu) + "Klasörü aç".
- **Kısayollar:** üst kart global kısayol: tuşlar `kbd` çipleri (mono 12/500, kenarlık `s1`, zemin `base`), "Değiştir" (kayıtta `blue`, metin "Vazgeç"; çipler yerine kesik `blue` kenarlıklı "Tuşlara bas…"), "Varsayılan". Kombinasyon fiziksel tuştan okunur (TR-Q'da `ı` → `I`); en az Ctrl/Alt/⌘ gerekir (F tuşları hariç), Windows tuşu kabul edilmez. Kabuk yeni kısayolu önce kaydeder, sonra eskisini bırakır; reddedilirse `red` %40 kenarlıklı uyarı satırı "… kaydedilemedi … Önceki kısayol (…) geçerli kaldı." Altında iki kart (Palette, Tam pencere): sabit uygulama içi kısayollar, `dl` 130 px mono sütun + `subtext` açıklama. Kabuk kısayol değiştiremiyorsa (Host.setHotkey yok) düğmeler gizlenir, açıklama config.toml'u gösterir.
- **Pano algılama:** tek satır kartta "Panodaki içeriğe göre araç öner" checkbox (`clipboard.detect`). "Pano nasıl kullanılır" kartı: üç `teal` onay ikonlu madde. "Örnek" kartı: solda panoda bir JWT (mono kod kutusu), sağda gerçek `detect` sırasıyla ilk 3 araç (seçili satır `s0`, skor mono 11 `overlay`).
- **Gizlilik:** üç sütunlu kalkan ikonlu taahhüt kartı (Ağ yok · Telemetri yok · Pano geçmişi yok). "Son kullanılanlar": araç kimliği çipleri (mono 11) + "Listeyi temizle" (boşken pasif, "Henüz yok."). "Diskte tutulanlar": config.toml, themes.toml, pipelines/, tools/ tanım listesi + klasör yolu mono 11 `overlay` + "Klasörü aç".
- **Hakkında:** üst kart: 48 px logo karesi (başlık çubuğundakiyle aynı işaret), "Kotilo Kit" 18/600 + sürüm mono 13 `subtext`, özet satırı (araç · eklenti · pipeline sayısı), "çevrimdışı" rozeti, "Sürüm bilgisini kopyala". "Bağlantılar": web sitesi, kaynak kod, hata bildir; Kit tarayıcı açmaz, her satırda "Kopyala". "Lisans": MIT + paketli fontların OFL notu.
- Dar pencerede (< 960 px) iki/üç sütunlu kart ızgaraları tek sütuna iner.

## Etkileşim
- Klavye öncelikli: palette'te ↑↓ seçim, `Tab` seçenekler, `Alt+harf` seçenek değiştirme, `Ctrl+Shift+C` çıktıyı kopyala, `Ctrl+L` girişi temizle.
- Çıktı değişiminde 120 ms fade; tema değişiminde 200 ms renk geçişi; başka animasyon yok.
- Hata durumu: çıktı panelinin ilk satırı `red` 12 px ("Geçersiz base64: 17. karakter"), panel kenarlığı `red` %40 opaklık.
- Boş giriş: çıktı panelinde `overlay` 13 px "Bir şey yapıştır ya da yaz" — başka boş durum görseli yok.

## Erişilebilirlik
- Gerçek `<button>`, `<input>`, `<label>`; ikon butonlarda `aria-label`.
- Her temada `text`/`base` ≥ 7:1, `subtext`/`base` ≥ 4.5:1, `overlay`/`base` ≥ 3:1 (11 px etiketler için `overlay` yalnızca büyük harf/600 ağırlıkla; CI testi `pnpm test:contrast`).
- Odak halkası 2 px `blue`, offset 2 px; tüm kabuklarda aynı.
