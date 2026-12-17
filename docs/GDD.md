     1|# RONIN: LAST DAWN
     2|## Game Design Document (GDD)
     3|
     4|> **Tagline:** One blade. Endless darkness. Survive until dawn.
     5|>
     6|> **Premis:** Seorang ronin menghadapi pasukan makhluk terkutuk dalam malam yang tidak kunjung berakhir. Setiap pertarungan membentuk gaya pedangnya sendiri, dan setiap fajar membuka bagian baru dari misteri dunia.
     7|
     8|| Informasi | Rancangan |
     9||---|---|
    10|| Judul kerja | Ronin: Last Dawn |
    11|| Genre | Action roguelite, survivor-like, bullet heaven |
    12|| Platform utama | Android dan iOS |
    13|| Orientasi | Portrait, 9:16 |
    14|| Kamera | Top-down/isometrik 3D, mengikuti karakter |
    15|| Kontrol | Virtual joystick, serangan otomatis, satu tombol teknik |
    16|| Mode | Single-player, offline-first |
    17|| Durasi misi | 10 menit untuk misi standar; 15 menit untuk mode khusus pasca-MVP |
    18|| Gaya visual | Stylized low-poly, suasana dark fantasy Jepang |
    19|| Model bisnis usulan | Free-to-play, kosmetik dan rewarded ads opsional |
    20|| Referensi mekanik | Monster Survivors, Vampire Survivors, Survivor.io |
    21|| Status | Konsep v0.1; belum diuji kepada pemain |
    22|
    23|Judul, angka, dan semua sistem di dokumen ini adalah usulan desain awal, bukan fakta pasar atau hasil playtest. Periksa merek dagang dan ketersediaan nama sebelum publikasi.
    24|
    25|---
    26|
    27|## 1. Visi game
    28|
    29|Membuat game survival samurai yang mudah dimainkan dengan satu tangan, tetapi menawarkan keputusan taktis yang bermakna. Pemain mengendalikan satu pendekar, menembus kerumunan yokai, mengumpulkan energi roh, mengombinasikan teknik pedang, dan bertahan sampai fajar.
    30|
    31|**Fantasi utama:** dari ronin yang hampir tidak mampu menghadapi sekelompok musuh menjadi ahli pedang yang mampu membelah gelombang monster dengan satu tebasan.
    32|
    33|### Pilar desain
    34|
    35|1. **One against the horde:** seorang pendekar melawan ratusan musuh sepanjang satu misi, dengan jumlah aktif dibatasi oleh performa perangkat.
    36|2. **Easy to learn, hard to master:** bergerak dan menyerang mudah dipahami; posisi, timing teknik, serta pilihan upgrade menentukan keberhasilan.
    37|3. **Blade mastery:** teknik samurai mengubah perilaku pertarungan, bukan sekadar menambah angka damage.
    38|4. **Every run is different:** pilihan upgrade, susunan gelombang, dan peristiwa kecil dapat menghasilkan strategi berbeda.
    39|5. **Fair progression:** kekalahan dapat dijelaskan, seluruh konten pertarungan dapat dicapai tanpa membeli kekuatan.
    40|
    41|### Target pemain
    42|
    43|Penggemar game survival mobile, action roguelite, tema samurai dan dark fantasy, serta pemain yang menyukai sesi singkat. Target ini adalah hipotesis yang harus diuji, bukan profil pengguna yang sudah tervalidasi.
    44|
    45|## 2. Dunia dan cerita
    46|
    47|### Dunia: Kagehara
    48|
    49|Kagehara merupakan kepulauan fiksi yang terinspirasi estetika Jepang feodal dan folklor yokai, bukan rekonstruksi sejarah. Gerhana Hitam memutus batas antara dunia manusia dan dunia roh. Desa-desa tenggelam dalam kabut, para prajurit yang mati bangkit kembali, dan penjaga kuil berubah menjadi iblis.
    50|
    51|### Tokoh utama: Akira, The Nameless Ronin
    52|
    53|Akira adalah ronin yang selamat dari kehancuran klannya. Ia membawa katana retak bernama Tsukikage, yang dapat menyerap energi roh dan berubah mengikuti cara bertarung pemiliknya. Tujuannya adalah mencari sumber Gerhana Hitam, memulihkan kuil-kuil penjaga, dan menemukan kebenaran mengenai masa lalu klannya.
    54|
    55|- Siluet: topi kasa, jubah pendek, syal merah pudar, katana panjang.
    56|- Karakter: pendiam, disiplin, melindungi warga yang tersisa.
    57|- Senjata awal: Tsukikage, katana satu bilah.
    58|- Kekuatan khas: Zanshin, teknik fokus dan serangan balik.
    59|- Perkembangan cerita: fragmen dialog sebelum dan sesudah misi, bukan cutscene panjang.
    60|
    61|### Faksi antagonis
    62|
    63|The Hollow Shogun merupakan penguasa terkutuk yang menjaga gerbang menuju dunia roh. Tiga jenis ancaman: roh liar, manusia yang terkorupsi, dan penjaga kuno. Identitas serta motivasinya dibuka bertahap melalui artefak.
    64|
    65|## 3. Core gameplay loop
    66|
    67|```mermaid
    68|flowchart TD
    69|    A[Dojo: pilih misi dan perlengkapan] --> B[Masuk arena]
    70|    B --> C[Bergerak dan tebas musuh otomatis]
    71|    C --> D[Kumpulkan spirit XP]
    72|    D --> E{Naik level?}
    73|    E -->|Ya| F[Pilih 1 dari 3 teknik]
    74|    F --> C
    75|    E -->|Tidak| G{Boss atau akhir misi?}
    76|    G -->|Belum| C
    77|    G -->|Boss| H[Hadapi boss]
    78|    H -->|Menang| I[Fajar dan hadiah]
    79|    H -->|Kalah| J[Ringkasan kekalahan]
    80|    C -->|HP habis| J
    81|    I --> K[Upgrade dojo dan buka teknik]
    82|    J --> K
    83|    K --> A
    84|```
    85|
    86|### Siklus per detik, per misi, dan jangka panjang
    87|
    88|| Skala | Aktivitas |
    89||---|---|
    90|| 1–5 detik | Menghindar, tebas, membaca serangan, mencari celah |
    91|| 20–60 detik | Naik level, pilih teknik, ubah strategi |
    92|| 2–3 menit | Gelombang elite atau peristiwa arena |
    93|| 10 menit | Boss, kemenangan atau kekalahan |
    94|| Antarmisi | Buka teknik, latihan dojo, peralatan dan bab cerita |
    95|
    96|## 4. Kontrol dan kamera
    97|
    98|- Sentuh dan geser di area bawah layar untuk bergerak dengan floating joystick.
    99|- Katana menyerang otomatis ke musuh valid terdekat dalam jangkauan; tidak menyerang melalui penghalang padat.
   100|- Tombol Zanshin di kanan bawah mengaktifkan teknik fokus jika energi penuh.
   101|- Karakter berhenti bergerak ketika joystick dilepas, tetapi serangan otomatis tetap berjalan.
   102|- Layar pemilihan upgrade menghentikan waktu simulasi, termasuk musuh, cooldown, dan timer misi.
   103|- Kamera top-down/isometrik mengikuti pemain dengan smoothing; tidak perlu rotasi manual.
   104|- Aksesibilitas: pilihan ukuran UI, efek kilatan rendah, getaran yang dapat dimatikan, indikator serangan yang tidak mengandalkan warna saja.
   105|
   106|## 5. Combat system
   107|
   108|### 5.1 Katana dan statistik awal
   109|
   110|| Parameter | Nilai awal usulan |
   111||---|---:|
   112|| HP | 100 |
   113|| Damage dasar | 20 |
   114|| Interval serangan | 0,8 detik |
   115|| Jangkauan | 2,2 unit dunia |
   116|| Sudut tebasan | 100° |
   117|| Kecepatan gerak | 4,5 unit/detik |
   118|| Critical chance | 5% |
   119|| Critical multiplier | 1,5× |
   120|| Invulnerability setelah terkena kontak | 0,5 detik |
   121|
   122|Tebasan mengenai semua musuh di sektor yang valid, dengan batas target awal 5 per ayunan. Target utama ditentukan oleh jarak; arah serangan dikunci ketika animasi mulai agar pemain dapat mempelajari ritmenya. Musuh dan pemain memiliki telegraph/hitbox yang dapat dibaca. Angka ini adalah titik awal tuning.
   123|
   124|Rumus damage awal:
   125|
   126|```text
   127|Damage akhir = max(1, Damage dasar × (1 + bonus_damage) × multiplier_teknik × multiplier_critical × (1 - reduksi_damage))
   128|```
   129|
   130|`reduksi_damage` dibatasi 0–0,8; semua bonus awal menggunakan satu kategori aditif agar mudah diuji. Pembulatan dilakukan sekali di akhir. Critical multiplier bernilai 1 jika tidak terjadi critical. Status seperti burn memakai damage tersendiri.
   131|
   132|### 5.2 Mekanik khas: Zanshin
   133|
   134|Zanshin adalah meter fokus dari 0–100. Mengalahkan musuh memberi 2 fokus. Menghindari serangan telegraphed tepat sebelum aktif dapat memberi 12 fokus, maksimal sekali per serangan dan dengan jeda global 1 detik agar tidak dieksploitasi.
   135|
   136|Ketika meter penuh, pemain dapat menekan tombol teknik untuk membuka jendela parry 0,35 detik. Jika menerima serangan yang bisa ditangkis dalam jendela itu, damage serangan dibatalkan dan ronin melancarkan tebasan balik area 250% damage dasar. Jika tidak ada serangan valid, ia tetap melancarkan tebasan area 125% damage dasar pada akhir jendela. Meter habis saat aktivasi. Serangan yang tidak dapat ditangkis ditandai berbeda. Mekanik ini harus diuji agar tidak terlalu sulit bagi pemain casual.
   137|
   138|### 5.3 Tiga aliran pedang (Roadmap, bukan seluruhnya MVP)
   139|
   140|| Aliran | Identitas | Keunggulan | Kelemahan |
   141||---|---|---|---|
   142|| Kaze / Angin | Tebasan cepat dan proyektil angin | Mobilitas, kontrol kerumunan | Damage per tebasan rendah |
   143|| Hi / Api | Tebasan berat dan burn | Elite dan boss | Serangan lebih lambat |
   144|| Kage / Bayangan | Dash, critical dan afterimage | Burst dan posisi | Butuh timing yang baik |
   145|
   146|MVP hanya memakai aliran Kaze sebagai fondasi. Api dan Bayangan ditambahkan setelah combat dasar terbukti menyenangkan. Pada versi lengkap, pemain memilih satu aliran awal di dojo; upgrade lintas aliran yang kompatibel tetap dapat muncul.
   147|
   148|## 6. Skill, upgrade, dan build
   149|
   150|Setiap kali naik level, tampilkan tiga kartu berbeda dan pemain memilih satu. Upgrade terdiri atas teknik aktif otomatis, peningkatan katana, atau pasif. Pilihan diambil dari pool berbobot dengan seed run; kartu yang tidak memenuhi syarat atau sudah maksimum tidak muncul. Jika pool tersisa kurang dari tiga, tampilkan pilihan yang tersedia ditambah pemulihan HP atau bonus spirit coin.
   151|
   152|### 6.1 Daftar teknik awal
   153|
   154|| Teknik | Fungsi level 1 | Perkembangan / evolusi |
   155||---|---|---|
   156|| Crescent Slash | Tebasan bulan sabit 15 damage setiap 2 detik | Bertambah lebar dan menembus lebih banyak musuh |
   157|| Wind Blade | Proyektil angin 12 damage setiap 1,8 detik | Tambah proyektil dan kecepatan |
   158|| Spirit Kunai | Lempar dua kunai, 8 damage per kunai setiap 2 detik | Tambah kunai, target dan penetrasi |
   159|| Sakura Storm | Area kelopak 6 damage tiap 0,5 detik selama 2 detik; cooldown 8 detik | Radius lebih besar |
   160|| Thunder Draw | Sambaran cepat ke musuh terdekat, 35 damage setiap 5 detik | Menyambar musuh tambahan |
   161|| Iron Resolve | Mengurangi damage masuk 8% | Tambah reduksi dengan batas global |
   162|
   163|MVP memasukkan enam teknik di atas. Teknik otomatis maksimal empat slot (tidak termasuk katana dasar); pasif tidak memakan slot teknik. Tiap teknik maksimum level 5. Upgrade level 2–5 memakai tabel data, dengan peningkatan awal 15–25% pada salah satu atribut utama per level, bukan semuanya sekaligus.
   164|
   165|### 6.2 Evolusi (setelah sistem dasar stabil)
   166|
   167|Evolusi muncul sebagai pilihan khusus setelah teknik utama mencapai level 5, pasif pasangan mencapai level 3, dan pemain menaklukkan elite. Maksimal satu evolusi dari setiap teknik utama dalam satu run.
   168|
   169|| Teknik utama | Pasif pasangan | Evolusi | Efek |
   170||---|---|---|---|
   171|| Crescent Slash | Focus | Moon Severance | Gelombang tebasan besar, menembus banyak musuh |
   172|| Wind Blade | Swift Step | Typhoon Edge | Angin berputar dengan lintasan lebar |
   173|| Sakura Storm | Iron Resolve | Sakura Sanctuary | Area kerusakan sekaligus perlindungan sementara |
   174|| Thunder Draw | Focus | Heaven Splitter | Sambaran berantai kepada beberapa target |
   175|
   176|MVP cukup menguji satu evolusi: Moon Severance. Focus dan Swift Step tersedia sebagai kartu pasif umum. Pemain tidak kehilangan teknik pasangan setelah evolusi.
   177|
   178|### 6.3 Pasif tambahan
   179|
   180|| Pasif | Efek level pertama |
   181||---|---|
   182|| Focus | +10% damage katana |
   183|| Swift Step | +8% kecepatan gerak |
   184|| Spirit Magnet | +20% radius pickup |
   185|| Vitality | +15 maksimum HP; tambah HP saat ini sebesar 15 |
   186|| Precision | +5 poin persentase critical chance |
   187|
   188|Pasif maksimum level 5; kecepatan, critical chance, dan reduksi damage diberi batas agar tidak menghasilkan build yang tak terkendali. Untuk MVP, semua kartu dapat diakses tanpa pembelian.
   189|
   190|### 6.4 Contoh build
   191|
   192|- **Storm Ronin:** Wind Blade + Crescent Slash + Swift Step + Spirit Magnet. Fokus pada mobilitas dan kerumunan.
   193|- **Immortal Samurai:** Iron Resolve + Sakura Storm + Vitality. Fokus pada survivability, dengan kelemahan waktu mengalahkan boss.
   194|- **Lightning Assassin:** Thunder Draw + Precision + Focus + Spirit Kunai. Fokus pada burst dan elite.
   195|
   196|## 7. Musuh dan AI
   197|
   198|| Musuh | HP awal | Damage awal | Perilaku |
   199||---|---:|---:|---|
   200|| Cursed Ashigaru | 35 | 8 | Mendekat dan menyerang jarak dekat |
   201|| Hungry Spirit | 20 | 5 | Cepat dan rapuh, mengejar dari sisi arena |
   202|| Corrupted Archer | 45 | 10 | Menjaga jarak dan menembakkan proyektil bertelegraph |
   203|| Armored Oni | 150 | 18 | Lambat, tebal, serangan area dengan ancang-ancang |
   204|| Shadow Ninja | 65 | 12 | Dash setelah indikator; tidak muncul langsung di atas pemain |
   205|| Tengu Guardian | 100 | 14 | Menyerang dengan gelombang angin dari jarak menengah |
   206|
   207|MVP menggunakan empat tipe pertama. Dua lainnya adalah rencana ekspansi.
   208|
   209|### Enemy director
   210|
   211|Director memiliki budget spawn per detik dan memilih tipe musuh menurut fase misi. Contoh bobot biaya: Ashigaru 1, Spirit 1, Archer 3, Oni 6. Spawn terjadi di luar area aman pemain, idealnya di luar layar atau melalui portal yang terlihat terlebih dahulu. Musuh tidak boleh muncul di area yang tidak bisa dilalui. Jika budget tidak cukup, tunggu hingga budget terakumulasi. Jika cap aktif tercapai, hentikan spawn sementara, jangan menambah antrean tanpa batas.
   212|
   213|Aturan keadilan: serangan besar memiliki telegraph minimal 0,6 detik sebagai nilai awal; proyektil harus kontras; gelombang tidak boleh sengaja memblokir semua jalur keluar. AI dasar memakai steering menuju pemain, separation lokal, dan pemeriksaan spasial, bukan pathfinding mahal untuk setiap musuh setiap frame.
   214|
   215|## 8. Struktur misi pertama
   216|
   217|**Map: Fallen Sakura Village** — desa terbakar, jalan batu, pohon sakura, torii, dan halaman kuil. Batas arena terlihat dan tidak berubah tiba-tiba.
   218|
   219|| Waktu | Fase | Budget spawn awal per detik | Tujuan desain |
   220||---|---|---:|---|
   221|| 0:00–1:00 | The Awakening | 1,0 | Belajar bergerak dan mengambil XP |
   222|| 1:00–3:00 | The Gathering | 2,0 | Mempelajari posisi dan upgrade |
   223|| 3:00–5:00 | The Hunt | 3,0 | Archer pertama; elite pertama pada menit 3 |
   224|| 5:00–7:00 | The Siege | 4,5 | Armored Oni dan kombinasi ancaman |
   225|| 7:00–9:00 | The Black Night | 6,0 | Puncak kepadatan; ruang gerak teruji |
   226|| 9:00–10:00 | Oni General | 0,5 | Boss; kurangi tekanan musuh biasa |
   227|
   228|Boss muncul tepat menit 9. Menang jika boss dikalahkan dan pemain masih hidup saat timer mencapai menit 10; jika boss belum mati pada menit 10, fase boss berlanjut hingga maksimal menit 12, lalu misi dianggap gagal. Timer berhenti saat pause atau pemilihan upgrade. Nilai ini menghindari kemenangan hanya dengan berlari dari boss. MVP memakai urutan gelombang tetap dengan variasi posisi spawn; randomisasi lebih luas menyusul.
   229|
   230|### Boss pertama: Oni General — The Broken Warlord
   231|
   232|- HP awal: 2.500; arena tetap memberi ruang bergerak.
   233|- Fase 1 (100–61% HP): tebasan frontal dan hentakan tanah, bergantian dengan jeda pemulihan.
   234|- Fase 2 (60–31%): serangan area meluas dan panggilan maksimal empat minion per siklus.
   235|- Fase 3 (30–0%): dua serangan berantai dan periode recovery yang tetap terlihat.
   236|- Telegraph yang berbeda untuk serangan parryable dan serangan yang wajib dihindari.
   237|- Tidak ada instant kill dari serangan penuh terhadap pemain sehat pada difficulty awal.
   238|- Reward: spirit coin dan akses misi berikutnya (bila sudah tersedia).
   239|
   240|## 9. Dunia dan konten ekspansi
   241|
   242|| Bab | Arena | Boss |
   243||---|---|---|
   244|| 1 | Fallen Sakura Village | Oni General |
   245|| 2 | Bamboo Forest | White Tengu |
   246|| 3 | Abandoned Shrine | The Faceless Priest |
   247|| 4 | Frozen Mountain | Frost Oni |
   248|| 5 | Burning Castle | Crimson Warlord |
   249|| 6 | Realm of Shadows | The Hollow Shogun |
   250|
   251|Semua bab selain bab pertama berada di roadmap. Tambahkan arena yang mengubah keputusan pemain: jalur sempit, sumber penyembuhan terbatas, rintangan, atau bahaya bertelegraph. Hindari reskin level tanpa variasi mekanik.
   252|
   253|## 10. Progression dan ekonomi
   254|
   255|### Dalam run
   256|
   257|Spirit XP diperoleh dari musuh dan diambil ketika karakter mendekat. XP, upgrade sementara, Zanshin, dan HP direset pada awal misi. XP menuju level berikutnya menggunakan rancangan awal:
   258|
   259|```text
   260|XP_required(level) = round(6 + 3 × (level - 1) + 0.35 × (level - 1)^2)
   261|```
   262|
   263|`level` adalah level saat ini, dimulai dari 1. Ashigaru memberi 1 XP; Spirit 1 XP; Archer 3 XP; Oni 6 XP; boss tidak perlu memberi XP karena merupakan tujuan akhir. Sistem mempertahankan XP sisa ketika naik level dan mengantre pilihan upgrade jika terjadi beberapa level-up sekaligus. Target awal level 20–30 pada akhir misi harus diperiksa melalui simulasi dan playtest.
   264|
   265|### Antarrun: Dojo
   266|
   267|Dojo adalah hub upgrade permanen. Pada MVP, gunakan satu mata uang permanen (Spirit Coin), tanpa premium currency atau gacha.
   268|
   269|| Upgrade | Efek per level | Maksimum |
   270||---|---|---:|
   271|| Body Training | +5 HP | 5 |
   272|| Sword Training | +3% damage dasar | 5 |
   273|| Footwork | +2% kecepatan | 5 |
   274|| Meditation | +5 fokus saat memulai run | 5 |
   275|
   276|Biaya contoh untuk membeli level berikutnya: `50 × level_baru²` spirit coin. Reward selesai run: `floor(kill_count / 5) + 50 jika menang`; bonus clear pertama +100. Kekalahan tetap memperoleh reward berdasarkan kill. Nilai dapat diubah setelah pengujian agar pemain tidak perlu grinding berlebihan.
   277|
   278|Save lokal menyimpan unlock, mata uang, statistik dan versi data; hadiah diberikan sekali per run menggunakan ID run. Jangan menyimpan progres sementara setiap frame. Cloud save bersifat opsional pada versi berikutnya.
   279|
   280|### Perlengkapan (pasca-MVP)
   281|
   282|Katana, armor, charm dan relic memberi variasi gaya, bukan sekadar kelangkaan. Contoh: Moonsteel Katana memperlebar tebasan tetapi memperlambat interval; Wind Charm meningkatkan kecepatan dengan mengurangi HP. Hindari sistem rarity yang membuat item awal tidak berguna tanpa alasan.
   283|
   284|## 11. User interface / user experience
   285|
   286|### HUD pertarungan
   287|
   288|```text
   289|┌──────────────────────────┐
   290|│ ♥  85/100       05:42    │
   291|│ XP ███████░░░   LV 12    │
   292|│                          │
   293|│   y   y      y    y      │
   294|│       ╲  ⚔  ╱            │
   295|│   y     RONIN      y     │
   296|│      y       y           │
   297|│                          │
   298|│   (Joystick)    [ZANSHIN]│
   299|│                Focus 72% │
   300|└──────────────────────────┘
   301|```
   302|
   303|HUD menampilkan HP, timer, XP, level, tombol pause, serta fokus. Boss HP muncul di bagian atas ketika boss aktif. UI tidak menutupi bagian tengah tempat pemain membaca ancaman.
   304|
   305|### Alur layar
   306|
   307|```mermaid
   308|flowchart LR
   309|    A[Home / Dojo] --> B[Mission Select]
   310|    B --> C[Battle]
   311|    C --> D[Upgrade overlay]
   312|    D --> C
   313|    C --> E[Victory / Defeat]
   314|    E --> F[Rewards and run stats]
   315|    F --> A
   316|```
   317|
   318|### Onboarding 60 detik
   319|
   320|- Detik 0–15: gerakkan ronin; serangan otomatis terlihat.
   321|- Detik 15–30: ambil XP dan pilih upgrade pertama.
   322|- Detik 30–60: perkenalkan musuh bertelegraph dan tombol fokus melalui contoh yang jelas.
   323|- Tutorial dapat dilewati atau diulang. Gunakan visual sederhana dan sedikit teks.
   324|
   325|## 12. Art direction
   326|
   327|Gunakan karakter 3D stylized low-poly dengan siluet tegas. Inspirasi estetika: tinta sumi-e, kayu tua, kabut, lentera, arsitektur kuil dan dedaunan. Desain ini adalah fantasi fiksi; jangan mengklaim akurasi sejarah.
   328|
   329|| Elemen | Arah visual |
   330||---|---|
   331|| Ronin | Kasa gelap, syal merah, katana perak, jubah hitam |
   332|| Lingkungan | Kayu hangus, batu, kabut biru, dedaunan sakura |
   333|| Musuh | Siluet berbeda menurut tipe, titik mata atau topeng sebagai penanda |
   334|| Tebasan | Jejak tinta putih dan cyan, bentuk bulan sabit |
   335|| Bahaya | Jingga/merah dengan garis atau pola yang mudah dibedakan |
   336|| Upgrade | Kartu gulungan kertas, ikon minimal |
   337|| Fajar | Peralihan langit dari indigo ke emas hangat |
   338|
   339|Palet usulan: `#141922` charcoal, `#293B50` indigo, `#AD3C40` crimson, `#E9E1CF` parchment, `#9DD9DC` spirit cyan, `#D8A85C` dawn gold. Kontras karakter, musuh dan proyektil lebih penting daripada ornamen. Efek harus memiliki opsi pengurangan intensitas.
   340|
   341|### Animasi dan audio
   342|
   343|MVP: idle, run, attack, hit, death, parry, boss telegraph. Teknik pedang memakai timing animasi yang konsisten dengan hitbox. Audio: shamisen/shakuhachi bernuansa minimal, perkusi taiko saat elite muncul, bunyi katana dan parry yang berbeda, ambience angin. Gunakan audio orisinal atau aset berlisensi; hindari musik dan aset dari game referensi.
   344|
   345|## 13. Monetisasi dan prinsip keadilan
   346|
   347|Usulan: free-to-play dengan pembelian kosmetik (skin, jejak tebasan, aksesori) dan iklan berhadiah opsional setelah run, misalnya bonus coin. MVP tidak memerlukan iklan atau IAP; uji kesenangan gameplay terlebih dahulu. Jangan memunculkan iklan di tengah pertarungan, jangan membuat kemenangan wajib membeli kekuatan, jangan memakai paid random loot pada rancangan awal. Pembelian remove-ads hanya ditawarkan jika memang ada format iklan yang relevan untuk dihapus. Semua transaksi harus mengikuti aturan toko aplikasi yang berlaku saat implementasi.
   348|
   349|## 14. Arsitektur teknis
   350|
   351|### Pilihan engine
   352|
   353|**Usulan utama: Unity + C# + URP** karena target visual 3D mobile dan kebutuhan profiling serta optimasi yang matang. Alternatif: Godot dengan GDScript/C# jika prioritasnya open-source, atau prototipe browser 2D dengan Phaser/TypeScript jika hanya ingin menguji core loop lebih cepat. Jangan memilih versi engine atau paket tertentu sebelum memeriksa dukungan platform dan lisensi yang berlaku.
   354|
   355|| Modul | Tanggung jawab |
   356||---|---|
   357|| InputController | Joystick, tombol fokus, pause |
   358|| PlayerController | Gerak, HP, invulnerability, status |
   359|| CombatSystem | Sektor serang, damage, targeting, hit events |
   360|| FocusSystem | Perolehan fokus, parry, counter |
   361|| EnemySystem | AI, steering, separation, death |
   362|| SpawnDirector | Budget, wave, elite, boss, cap |
   363|| SkillSystem | Teknik otomatis, cooldown, upgrade, evolusi |
   364|| XPSystem | Pickup, level, antrean pilihan |
   365|| RunManager | State machine, timer, seed, hasil run |
   366|| ProgressionSystem | Dojo, unlock, reward dan save |
   367|| AudioVFXSystem | Efek, object pool dan feedback |
   368|| UIManager | HUD, menu, overlay, hasil misi |
   369|
   370|```mermaid
   371|flowchart TD
   372|    I[Input] --> P[Player]
   373|    P --> C[Combat]
   374|    F[Focus] --> C
   375|    S[Skill System] --> C
   376|    D[Spawn Director] --> E[Enemy System]
   377|    C --> E
   378|    E --> X[XP and Rewards]
   379|    X --> U[Upgrade Selection]
   380|    U --> S
   381|    R[Run Manager] --> D
   382|    R --> X
   383|    R --> V[Progression and Save]
   384|```
   385|
   386|### State machine
   387|
   388|`Boot → Home → Loading → Playing ↔ UpgradePaused / Paused → Victory / Defeat → Results → Home`. Hanya state Playing menjalankan timer dan simulasi pertarungan. Event hasil run diproses satu kali.
   389|
   390|### Data-driven design
   391|
   392|Gunakan ScriptableObjects atau tabel JSON terverifikasi untuk konfigurasi enemy, skill, wave, item, dan progression. Contoh data teknik (skema konseptual):
   393|
   394|```json
   395|{
   396|  "id": "wind_blade",
   397|  "name": "Wind Blade",
   398|  "type": "projectile",
   399|  "maxLevel": 5,
   400|  "cooldownSeconds": 1.8,
   401|  "baseDamage": 12,
   402|  "projectileCount": 1,
   403|  "levelModifiers": [
   404|    { "level": 2, "damageMultiplier": 1.2 },
   405|    { "level": 3, "projectileCount": 2 },
   406|    { "level": 4, "cooldownMultiplier": 0.8 },
   407|    { "level": 5, "damageMultiplier": 1.4 }
   408|  ]
   409|}
   410|```
   411|
   412|Multiplier pada contoh ini adalah nilai absolut terhadap statistik dasar; atribut yang tidak ditentukan mempertahankan nilai level sebelumnya. Validasi ID unik, level berurutan, cooldown positif, dan referensi evolusi.
   413|
   414|### Optimasi mobile
   415|
   416|- Object pooling untuk musuh, XP, proyektil, VFX dan angka damage.
   417|- Spatial hash/grid untuk query jarak dekat; hindari pemeriksaan semua pasangan musuh.
   418|- Mesh sederhana, shared material, GPU instancing jika sesuai, batasi bayangan dan partikel transparan.
   419|- AI update bertahap (misalnya 10–20 Hz), gerak dan visual interpolasi per frame jika diperlukan.
   420|- Batasi musuh aktif awal 150; target pengujian versi lanjutan 200–300 setelah profiling, bukan janji performa.
   421|- Target 60 FPS pada perangkat menengah yang diuji, 30 FPS stabil pada perangkat minimum yang ditetapkan. Uji memori, panas dan baterai pada sesi minimal 15 menit.
   422|- Gunakan fixed-step atau delta time yang konsisten; pause menghentikan logika game, tetapi UI tetap responsif.
   423|- Offline-first; tidak perlu backend, akun, atau multiplayer untuk MVP.
   424|
   425|## 15. Scope MVP (Minimum Viable Product)
   426|
   427|### Wajib ada
   428|
   429|- Satu hero (Akira), satu katana, satu aliran Kaze.
   430|- Satu arena, satu misi 10 menit, satu boss, empat tipe musuh.
   431|- Gerak, serangan otomatis, Zanshin, HP, XP, tiga pilihan upgrade.
   432|- Enam teknik awal, lima pasif umum, maksimal satu evolusi sederhana.
   433|- HUD, pause, menu, hasil misi, dojo dengan empat upgrade permanen dan save lokal.
   434|- Placeholder visual/audio yang legal atau orisinal; sentuhan audio dan VFX cukup untuk menilai game feel.
   435|
   436|### Tidak termasuk MVP
   437|
   438|Multiplayer, dunia terbuka, akun online, gacha, enam bab, puluhan karakter, battle pass, cutscene kompleks, iklan dan IAP. Tambahkan hanya jika ada bukti bahwa core loop bekerja.
   439|
   440|## 16. Roadmap pengembangan
   441|
   442|Estimasi perencanaan untuk satu pengembang yang memiliki kemampuan dasar engine; waktu nyata bergantung pada pengalaman, aset, perangkat, serta jam kerja. Tidak termasuk proses persetujuan store.
   443|
   444|| Tahap | Target | Hasil yang harus dapat diuji |
   445||---|---|---|
   446|| Minggu 1 | Graybox | Gerak, katana, satu musuh, collision, restart |
   447|| Minggu 2 | Core loop | Spawn, XP, upgrade tiga pilihan, timer, Zanshin |
   448|| Minggu 3 | Combat content | Empat musuh, enam teknik, boss, wave director |
   449|| Minggu 4 | Vertical slice | Satu run utuh, HUD, feedback audio/VFX, hasil |
   450|| Minggu 5–6 | MVP progression | Dojo, save, balancing, tutorial |
   451|| Minggu 7–8 | QA dan closed test | Optimasi Android/iOS, bug fixes, playtest |
   452|| Sesudah validasi | Ekspansi | Arena baru, aliran, gear, monetisasi opsional |
   453|
   454|Jika sumber daya terbatas, prioritaskan prototipe 2D/graybox dan potong fitur evolusi sebelum mengorbankan kualitas combat dasar.
   455|
   456|## 17. Rencana validasi
   457|
   458|### Hipotesis utama
   459|
   460|Pemain akan menikmati auto-combat bertema samurai lebih lama apabila posisi dan timing Zanshin menciptakan keputusan taktis yang dapat dipahami, tanpa membebani kontrol satu tangan.
   461|
   462|### Uji awal
   463|
   464|1. Rekrut 10–20 pemain yang relevan untuk uji kualitatif; mintalah persetujuan untuk pencatatan sesi.
   465|2. Bandingkan versi A (tebas otomatis saja) dan B (tebas otomatis + Zanshin). Acak urutan versi untuk mengurangi efek belajar.
   466|3. Beri kesempatan mencoba dua run tanpa penjelasan tambahan setelah tutorial.
   467|4. Catat restart sukarela, penggunaan fokus, penyebab kematian, pilihan upgrade dan keluhan pemain. Wawancara singkat tentang bagian yang terasa menyenangkan atau membingungkan.
   468|5. Jika B tidak meningkatkan kesenangan atau membuat kontrol lebih sulit, sederhanakan Zanshin atau ubah menjadi efek otomatis sebelum menambah konten.
   469|
   470|### Metrik dan target internal awal
   471|
   472|| Metrik | Definisi | Target hipotesis |
   473||---|---|---:|
   474|| Tutorial completion | Pemain baru yang menyelesaikan tutorial / pemain baru yang memulai | ≥80% |
   475|| Voluntary second run | Penguji yang memilih run kedua ketika tidak diwajibkan / penguji yang menyelesaikan run pertama | ≥50% |
   476|| First-run clear | Pemain baru yang menang pada run pertama / yang memulai | 25–45% |
   477|| D1 retention | Pemain cohort yang kembali pada hari berikutnya / pemain cohort | ≥30% |
   478|| D7 retention | Pemain cohort yang kembali pada hari ketujuh / pemain cohort | ≥10% |
   479|| Crash-free sessions | Sesi tanpa crash / semua sesi tercatat | ≥99% |
   480|| Frame rate | Pengukuran di perangkat dan kondisi yang ditentukan | 30/60 FPS sesuai tier |
   481|
   482|Target bukan benchmark industri yang telah diverifikasi. D1/D7 memerlukan cohort yang cukup dan pengujian lebih luas; jangan menyimpulkan dari 10–20 responden. Pisahkan uji dua run yang dijadwalkan dari metrik restart sukarela.
   483|
   484|### Event analytics minimal (pasca-prototipe, dengan persetujuan yang sesuai)
   485|
   486|`run_start`, `run_end`, `level_up`, `upgrade_selected`, `focus_used`, `parry_success`, `player_death`, `boss_defeated`, `tutorial_complete`, `frame_sample`. Parameter hanya yang diperlukan (run ID pseudonim, wave, build, durasi, penyebab kekalahan); hindari data sensitif dan identitas langsung.
   487|
   488|## 18. Acceptance criteria sebelum MVP dianggap selesai
   489|
   490|- [ ] Pemain bisa memulai, memenangkan, kalah, dan mengulang misi tanpa error.
   491|- [ ] Gerak, hitbox, auto-target dan cooldown bekerja konsisten pada FPS berbeda.
   492|- [ ] Musuh tidak muncul di atas pemain; serangan besar memiliki indikator.
   493|- [ ] Upgrade menghentikan seluruh simulasi; level-up beruntun tidak menghilangkan XP.
   494|- [ ] Semua skill bisa dinaikkan sampai batasnya; tidak ada kartu ilegal.
   495|- [ ] Zanshin hanya digunakan saat penuh; parry tidak membatalkan serangan non-parryable.
   496|- [ ] Boss, timer, kemenangan dan kekalahan tidak menghasilkan state yang konflik.
   497|- [ ] Reward tidak dapat diklaim ganda; save bertahan setelah aplikasi ditutup.
   498|- [ ] Uji perangkat nyata memenuhi target performa yang disepakati.
   499|- [ ] Semua aset dan audio memiliki izin penggunaan yang sesuai.
   500|
   501|## 19. Risiko dan keputusan yang perlu dikonfirmasi
   502|
   503|| Risiko | Mitigasi |
   504||---|---|
   505|| Game terlalu mirip survivor-like lain | Jadikan Zanshin, timing tebasan, dan aliran pedang pembeda yang diuji |
   506|| Terlalu banyak efek menutupi ancaman | Batasi VFX, prioritaskan kontras dan indikator |
   507|| Upgrade dominan membuat build monoton | Catat pick rate, win rate per build, dan sesuaikan angka |
   508|| Performa buruk saat horde besar | Profiling sejak graybox, pooling, spatial hash dan cap |
   509|| Scope membesar | Satu karakter, arena, boss dan run terlebih dahulu |
   510|| Nama atau aset bermasalah | Cek merek, lisensi, serta buat identitas dan aset sendiri |
   511|| Retention atau monetisasi lemah | Validasi gameplay dahulu; jangan menutupi masalah dengan grinding atau iklan |
   512|
   513|Keputusan yang belum dikonfirmasi pengguna: tema dark fantasy, orientasi portrait, visual 3D, Unity, offline-first, target mobile, durasi 10 menit, nama kerja dan monetisasi free-to-play. Semua dapat diubah. Tidak ada kode game, aset visual, build aplikasi, riset merek atau playtest yang diselesaikan oleh dokumen ini.
   514|
   515|## 20. Referensi desain dan langkah pertama
   516|
   517|- Monster Survivors (referensi yang diberikan): https://apps.apple.com/id/app/monster-survivors/id6463493974?l=id
   518|- Vampire Survivors: referensi umum progres upgrade dan horde survival.
   519|- Survivor.io: referensi umum kontrol mobile dan progres antarmisi.
   520|
   521|Referensi tersebut berfungsi sebagai inspirasi mekanik, bukan sumber aset, cerita, kode, maupun klaim finansial. Dokumen ini tidak menetapkan kebaruan absolut mekanik atau memverifikasi merek dagang.
   522|
   523|**Langkah implementasi pertama:** buat arena kosong dengan karakter kapsul, joystick, satu musuh pengejar, tebasan sektor otomatis, XP, dan tiga pilihan upgrade. Setelah itu implementasikan Zanshin dan bandingkan versi dengan/tanpa mekanik tersebut. Jangan memulai dari sistem toko, inventori, atau membuat banyak map.
   524|
   525|**Definisi keberhasilan prototipe:** satu sesi 3 menit sudah terasa menyenangkan meskipun semua karakter masih berbentuk placeholder, dan pemain mengerti bagaimana keputusan posisi serta timing memengaruhi hasil pertarungan.
   526|