# Ronin: Last Dawn

> One blade. Endless darkness. Survive until dawn.

Game web **action roguelite / hack-and-slash survivor** bertema samurai dark fantasy, dibangun dari [Game Design Document](docs/GDD.md). Dirancang untuk HP portrait (iPhone Safari) dan juga jalan di desktop.

**Main:** https://ronin-last-dawn.vercel.app

## Kontrol

| | Mobile (sentuh) | Desktop |
|---|---|---|
| Bergerak | Sentuh & geser di mana saja (floating joystick) | WASD / panah |
| Serang | Otomatis: kombo 3 tebasan + finisher ke musuh terdekat | Otomatis |
| Dash / hindar | Tombol **DASH** (i-frame, menebas musuh yang dilewati) | Shift / K / L |
| Zanshin | Tombol **ZANSHIN** (saat fokus 100%): tangkis + counter | Spasi / J |
| Pause | Tombol ❚❚ | Esc / P |
| Pilih upgrade | Ketuk kartu | 1 / 2 / 3 |

## Fitur v2

- **2 pendekar**:
  - **Bangun 岩**: ōdachi berat, HP 125, tebasan lebar. Finisher *Tebasan Gunung* (hantaman + gelombang kejut). Jurus khas *Gempa Bumi*.
  - **Asyaa 風**: dua wakizashi, HP 100, serangan kilat, crit tinggi, dash cepat. Finisher *Tarian Angin* (putaran 360°). Jurus khas *Lingkar Bilah* (bilah roh mengitari).
  - Model low-poly berartikulasi (pinggul, kaki, lengan atas/bawah, kepala, senjata), animasi idle/lari/kombo/dash/terluka, serta jubah/syal/rambut yang berayun.
- **Hack and slash**:
  - Jejak pedang 3D (ribbon aditif), kombo 3 hit dengan animasi yang sinkron dengan hit.
  - Hit-stop, getar kamera, knockback, reaksi kena pukul, kilatan & percikan, angka damage.
  - Musuh mati larut menjadi kabut roh.
  - Counter combo dan kill streak (*Tebasan Beruntun!*, *Badai Pedang!*, *Hyakunin-giri!* …).
- **Map tanpa batas**: dunia di-generate per chunk 16×16 secara deterministik dan di-recycle saat bergerak. Ground, prop (InstancedMesh) dan collider ikut dibuat ulang. Musuh yang tertinggal jauh di-recycle.
- **4 bioma** (pilih di layar Mode & Map). Masing-masing punya palet, kabut, prop, tanah dan partikel sendiri:
  - **Fallen Sakura Village**: pohon sakura, rumah terbakar, lentera, torii, kelopak.
  - **Bamboo Forest**: rumpun bambu, kuil kecil, pakis, kunang-kunang.
  - **Snowy Mountain Shrine**: pinus bersalju, torii merah, jizo, kristal es, salju turun.
  - **Burning Castle**: menara kastil, tembok runtuh, retakan lava, bara naik.
- **Minimap** bundar: pemain (arah hadap), musuh, elite & boss (menempel di tepi bila di luar jangkauan), onigiri, orb besar, rintangan.
- **Mode**:
  - **Misi** (10 menit, kalahkan Oni General, raih fajar).
  - **Arcade** tanpa batas waktu: spawn, HP & damage musuh terus naik, elite tiap 70 dtk, Oni General kembali tiap 4 menit (lebih kuat). Ada skor (kill × bonus combo, elite, boss, waktu), rekor skor & waktu.
- **Musuh baru**:
  - **Shadow Ninja**: garis emas, lalu dash kilat. Bisa ditangkis.
  - **Tengu Guardian**: hembusan angin merah lebar. Wajib dihindari.
- **Grafis**: tone mapping ACES, shadow map (directional light mengikuti pemain), cahaya hemisfer + cahaya pribadi pendekar, bloom (kualitas Tinggi), partikel instanced (percikan, debu, kabut, bara), partikel ambient per bioma.
- **Kualitas adaptif**: Auto (default; turun level otomatis jika FPS < 40) / Rendah / Sedang / Tinggi. Mengatur pixel ratio, bayangan, bloom dan jumlah partikel.
- **Pencapaian** (9), **rekor** per mode & per pendekar, **Dojo** (dipakai kedua pendekar), getaran (Android), pause yang menampilkan build.
- Tetap ada dari v1: Zanshin (tangkis/counter), 6 teknik + 5 pasif + evolusi Moon Severance, enemy director per fase, boss 3 fase, save lokal.

## Catatan tuning

Nilai di luar GDD ditandai `TUNING` di [`src/data.ts`](src/data.ts) / [`src/game.ts`](src/game.ts). Setelah v2 (diuji dengan bot simulasi; pemain yang bergerak & menghindar bisa menang Misi dengan kedua pendekar, berdiri diam kalah di ±3 menit):

- Onigiri: drop 2% per kill dan pasti dari elite. Naik level memulihkan 8 HP.
- Pemanah: bidikan 0,7 dtk, panah 6,5 u/dtk, jeda tembak 4–5,5 dtk, mundur lebih lambat. Maks 2 penembak membidik bersamaan.
- Ninja: ancang-ancang 0,7 dtk. Hembusan tengu 80% damage.
- Arcade: budget spawn `min(9, 1 + t/60)`, HP musuh `1 + 0,12·menit + 0,25·(t/300)²`, damage +5%/menit.

## Pengembangan

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + build ke dist/
```

Stack: Vite + TypeScript + Three.js (semua model, efek & audio prosedural, tanpa aset pihak ketiga). Deploy: Vercel (preset Vite, auto-deploy dari `main`).

Struktur: `src/data.ts` (angka & konten) · `game.ts` (simulasi) · `rig.ts` (model & animasi) · `world.ts` (chunk, bioma, cahaya) · `fx.ts` (jejak pedang, partikel) · `main.ts` (UI, input, kualitas) · `audio.ts` · `save.ts`.

### Uji otomatis (opsional)

```bash
npm run build && npx vite preview --port 4173 &
npm i -D playwright-core
node tools/smoke.mjs http://localhost:4173/ ./shots 12000 high   # semua layar, 2 pendekar × 2 mode × 4 bioma
node tools/sim.mjs asyaa story fight                             # simulasi balancing headless
```
