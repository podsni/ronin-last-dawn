# Ronin: Last Dawn

> One blade. Endless darkness. Survive until dawn.

Prototipe web **action roguelite / survivor-like** bertema samurai dark fantasy, dibangun dari [Game Design Document](docs/GDD.md) (v0.1). Main langsung di browser HP (portrait 9:16) atau desktop.

**Main:** https://ronin-last-dawn.vercel.app

## Kontrol

| | Mobile (sentuh) | Desktop |
|---|---|---|
| Bergerak | Sentuh & geser di mana saja (floating joystick) | WASD / tombol panah |
| Serang | Otomatis — katana menebas musuh terdekat dalam jangkauan | Otomatis |
| Zanshin | Tombol **ZANSHIN** kanan bawah (saat fokus 100%) | Spasi / J / K / Shift |
| Pause | Tombol ❚❚ kanan atas | Esc / P |
| Pilih upgrade | Ketuk kartu | 1 / 2 / 3 |

## Yang sudah ada (scope MVP GDD)

- **Akira** — HP 100, damage 20, interval 0,8 dtk, jangkauan 2,2, tebasan sektor 100°, maks 5 target, kecepatan 4,5, crit 5% ×1,5, i-frame 0,5 dtk.
- **Zanshin** — meter fokus 0–100 (+2 per kill, +12 per menghindar serangan bertelegraph tepat waktu, jeda 1 dtk). Saat penuh: jendela tangkis 0,35 dtk → counter area 250%, atau tebasan area 125% jika tidak ada serangan. Telegraph **emas berkedip** = bisa ditangkis, **merah** = wajib dihindari.
- **4 musuh MVP** — Cursed Ashigaru, Hungry Spirit, Corrupted Archer (proyektil bertelegraph), Armored Oni (hentakan area) + **elite** di menit 3, 5, 7.
- **Enemy director** — budget spawn per detik sesuai fase (1 / 2 / 3 / 4,5 / 6 / 0,5), biaya Ashigaru 1, Spirit 1, Archer 3, Oni 6, spawn di luar layar, cap 150 musuh aktif.
- **Misi 10 menit** di *Fallen Sakura Village*, 6 fase (The Awakening → Oni General).
- **Boss Oni General — The Broken Warlord** di menit 9: HP 2.500, 3 fase (tebasan frontal + hentakan; area meluas + maks 4 minion; serangan berantai), recovery terlihat. Menang jika boss mati dan timer mencapai 10:00; batas akhir menit 12.
- **XP & level** — `XP_required = round(6 + 3(L-1) + 0.35(L-1)²)`, XP sisa dipertahankan, level-up beruntun diantre, simulasi berhenti saat memilih.
- **6 teknik** (Crescent Slash, Wind Blade, Spirit Kunai, Sakura Storm, Thunder Draw, Iron Resolve), **5 pasif** (Focus, Swift Step, Spirit Magnet, Vitality, Precision), maks 4 slot teknik aktif, level maks 5, **evolusi Moon Severance** (Crescent Slash Lv5 + Focus Lv3 + elite dikalahkan). Pool berbobot dengan seed run; pengisi "Onigiri Roh"/"Kantong Koin" bila pilihan < 3.
- **Dojo** (Spirit Coin) — Body Training, Sword Training, Footwork, Meditation; biaya `50 × level²`. Reward run `floor(kill/5) + 50 (menang) + 100 (clear pertama)`, diklaim sekali per run ID.
- **Save lokal** (localStorage): koin, dojo, rekor (bertahan terlama, kill, level, jumlah fajar), pengaturan.
- **UI**: layar judul, HUD (HP, XP, level, timer menuju fajar, fase, kill, fokus, HP boss), pause, kartu upgrade gulungan kertas, layar hasil, pengaturan (suara, getaran, efek kilatan rendah, UI besar).
- **Visual & audio prosedural** — low-poly dari primitive Three.js, kabut, cahaya bulan, kelopak sakura, torii, transisi langit indigo → emas saat fajar; SFX & ambience WebAudio. Tanpa aset pihak ketiga.
- **Performa** — InstancedMesh per tipe musuh/proyektil/XP, object pooling, spatial hash grid untuk query, fixed timestep 60 Hz, cap musuh 150, pixel ratio dibatasi.

## Belum ada (di luar MVP / roadmap GDD)

Aliran Api & Bayangan, Shadow Ninja & Tengu Guardian, bab 2–6, perlengkapan, evolusi selain Moon Severance, tutorial interaktif penuh (sekarang berupa petunjuk singkat), cerita/dialog, cloud save, analytics, monetisasi.

## Catatan tuning

Angka GDD dipakai apa adanya. Nilai yang tidak disebut GDD ditandai `TUNING` di [`src/data.ts`](src/data.ts) / [`src/game.ts`](src/game.ts): kecepatan musuh, ancang-ancang serangan kontak (0,4–0,7 dtk), skala HP musuh +8%/menit, maks 2 pemanah membidik bersamaan, onigiri heal 25 HP (1,2% per kill, pasti dari elite), radius pickup 2,3. Semua masih perlu playtest.

## Pengembangan

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + build ke dist/
```

Stack: Vite + TypeScript + Three.js. Deploy: Vercel (preset Vite).

### Uji otomatis (opsional)

`tools/smoke.mjs` (main 20 detik di viewport 390×844 + screenshot) dan `tools/sim.mjs` (simulasi balancing headless dengan bot) memakai `playwright-core` + Chrome lokal:

```bash
npm run build && npx vite preview --port 4173 &
npm i -D playwright-core && node tools/smoke.mjs http://localhost:4173/ ./shots
node tools/sim.mjs fight,kite
```
