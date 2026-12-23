# Solar System Explorer

Proyek akhir mata kuliah **Grafika Komputer** berupa simulasi tata surya 3D interaktif yang dibangun dengan **WebGL 2**, **JavaScript**, dan **GLSL**. Seluruh mekanisme rendering dibuat langsung di atas WebGL tanpa engine 3D; proyek hanya menggunakan `gl-matrix` untuk operasi matematika.

- **Repository:** https://github.com/lemodoescoding/grafkom-efpe-solarsystem
- **Live demo:** https://lemodoescoding.github.io/grafkom-efpe-solarsystem/

## Tim Penyusun

| Nama | NRP |
|---|---|
| Danish Faiq Ibad Yuadi | 5025241038 |
| Ahmad Satrio Arrohman | 5025241061 |
| Liem, Alfred Haryanto | 5025241100 |

## Cara Menjalankan

Proyek ini tidak memerlukan proses build atau instalasi dependency. Namun, aplikasi harus dijalankan melalui **server HTTP lokal** karena menggunakan ES modules, `fetch`, dan tekstur eksternal. Membuka `index.html` langsung melalui `file://` tidak akan bekerja.

### Menjalankan secara lokal

```bash
git clone https://github.com/lemodoescoding/grafkom-efpe-solarsystem.git
cd grafkom-efpe-solarsystem
python3 -m http.server 8000
```

Buka http://localhost:8000 di browser.

Alternatif tanpa Python:

- **Node.js:** jalankan `npx serve .`
- **VS Code:** gunakan ekstensi *Live Server*, lalu pilih **Open with Live Server** pada `index.html`.

### Kebutuhan

- Browser modern yang mendukung **WebGL 2** (Chrome, Edge, Firefox, atau Safari versi terbaru).
- Python 3, Node.js, atau Live Server hanya diperlukan untuk menjalankan proyek secara lokal.

## Kontrol

| Aksi | Kontrol |
|---|---|
| Bergerak bebas | `W` `A` `S` `D`, `Space` untuk naik, `Ctrl` untuk turun |
| Bergerak lebih cepat | Tahan `Shift` |
| Melihat sekitar | Tombol panah atau drag mouse |
| Maju/mundur atau zoom | Scroll mouse |
| Memilih benda langit | Klik objek di scene atau daftar di kanan |
| Mode fokus | Panah/drag untuk mengorbit, scroll untuk zoom, `Esc` atau klik ruang kosong untuk keluar |
| Pause/resume simulasi | `P` |
| Tampilkan/sembunyikan garis orbit | `O` |
| Headlight on/off | `L` |
| Membuka/menutup bantuan | `H` |

Saat berada dalam mode fokus, menekan `W` `A` `S` `D`, `Space`, atau `Ctrl` akan keluar dari mode fokus dan kembali menjelajah bebas.

### Opsi URL

- `?fps` — menampilkan penghitung FPS, contoh: `http://localhost:8000/?fps`
- `?normals` — menampilkan visualisasi normal permukaan, contoh: `http://localhost:8000/?normals`

## Fitur Utama

- Tata surya 3D interaktif: Matahari, delapan planet, Bulan, cincin Saturnus, sabuk asteroid, dan Komet Halley.
- Orbit elips menggunakan penyelesaian persamaan Kepler, dengan inklinasi dan skala yang disesuaikan agar mudah diamati.
- Pencahayaan **Blinn-Phong** dari Matahari sebagai point light serta headlight kamera sebagai spotlight.
- Mode kamera **free flight**, transisi halus (**glide**), dan **focus mode** yang mengorbit serta mengikuti benda langit yang bergerak.
- Pemilihan objek melalui klik menggunakan **ray casting**.
- Bintang latar berupa cube map yang dikonversi dari tekstur peta bintang.
- Garis orbit berupa ribbon yang lebarnya dihitung dalam ruang layar.
- Ekor komet sebagai sistem partikel dengan simulasi usia, drift, dan warna.
- Sabuk asteroid menggunakan **GPU instancing**: 4 bentuk batuan × 600 instance.
- Efek permukaan Matahari beranimasi menggunakan procedural noise di shader.
- Panel informasi, daftar benda langit, label hover/selection, dan kontrol kecepatan simulasi.

## Struktur Proyek

```text
.
├── index.html              # Halaman utama dan elemen HUD
├── style.css               # Styling antarmuka
├── data/
│   └── planets.json        # Data fisika, orbit, material, dan deskripsi benda langit
├── src/
│   ├── main.js             # Inisialisasi aplikasi dan frame loop
│   ├── scene.js            # Scene graph, orbit Kepler, dan animasi
│   ├── camera.js           # Kamera bebas, glide, dan mode fokus
│   ├── gl.js               # Helper WebGL: shader, mesh, tekstur, buffer
│   ├── geometry.js         # Pembuatan geometri prosedural
│   ├── renderer.js         # Pengaturan render pass dan draw call
│   ├── particles.js        # Simulasi ekor komet
│   ├── picking.js          # Ray casting untuk pemilihan objek
│   ├── input.js            # Penanganan keyboard dan mouse
│   └── hud.js              # Panel informasi, label, dan antarmuka
├── shaders/
│   ├── planet.vert / .frag # Pencahayaan Blinn-Phong dan instancing
│   ├── sun.vert / .frag    # Permukaan Matahari dengan procedural noise
│   ├── glow.vert / .frag   # Halo Matahari (billboard)
│   ├── line.vert / .frag   # Garis orbit berbasis screen space
│   ├── sky.vert / .frag    # Latar bintang (cube map)
│   ├── ring.vert / .frag   # Cincin Saturnus
│   └── particle.vert / .frag # Partikel ekor komet
├── textures/               # Tekstur Matahari, planet, Bulan, cincin, dan bintang
├── fonts/                  # Font Jost
├── lib/
│   └── gl-matrix.js        # Library matematika matriks dan vektor
├── LICENSE
└── README.md
```

## Teknologi

- **WebGL 2** dan **GLSL ES 3.00** untuk rendering.
- **JavaScript (ES Modules)** tanpa framework.
- **gl-matrix 3.4.3** untuk operasi vektor dan matriks.

## Kredit dan Lisensi

- Tekstur Matahari, planet, Bulan, cincin Saturnus, dan peta bintang: [Solar System Scope](https://www.solarsystemscope.com/textures/), lisensi [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- [gl-matrix 3.4.3](https://glmatrix.net/), lisensi MIT.
- Font [Jost](https://indestructibletype.com/Jost.html), lisensi SIL Open Font License 1.1.
- Data planet: [JPL Planetary Physical Parameters](https://ssd.jpl.nasa.gov/planets/phys_par.html), [JPL Approximate Positions](https://ssd.jpl.nasa.gov/planets/approx_pos.html), dan [NASA Science](https://science.nasa.gov/solar-system/).

Atribusi lengkap juga tersedia di menu **Help → Credits** di dalam aplikasi. Kode proyek ini dirilis di bawah [MIT License](LICENSE).
