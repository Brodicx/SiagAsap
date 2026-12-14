# Product Requirements Document (PRD)

## SiagAsap

| Informasi | Nilai |
|---|---|
| Status dokumen | Baseline berjalan, perlu konfirmasi pemilik untuk keputusan yang ditandai |
| Versi dokumen | 1.5 |
| Terakhir diperbarui | 11 Desember 2026 |
| Cakupan | Riwayat yang diketahui, kondisi aplikasi dalam repositori, kebutuhan produk, dan arah pengembangan |
| Sumber utama | Kode dalam repositori dan `PANDUAN_DEPLOY.md`; riwayat awal VPS/manual berdasarkan keterangan pemilik |

> Dokumen ini adalah acuan produk SiagAsap. Baseline kode merujuk pada working tree saat PRD dibuat, termasuk perubahan lokal yang belum tentu sudah dirilis. Bedakan fakta yang terlihat di kode, catatan yang hanya dilaporkan dokumentasi, dan rencana yang belum diterapkan. Status implementasi atau deployment tidak boleh dianggap terbaru tanpa verifikasi pada kode dan lingkungan yang relevan.

## 1. Ringkasan produk

SiagAsap adalah aplikasi web informasi dan pelaporan untuk membantu warga memantau estimasi kualitas udara, mengirim laporan titik api, serta menemukan fasilitas kesehatan di sekitar wilayah pilihan. Petugas dapat meninjau laporan, mengubah status penanganan, menghapus laporan, dan mengunduh data laporan ke Excel.

Produk berkembang dari pengelolaan posko yang sebelumnya mengandalkan input manual dan hosting awal melalui VPS, menurut keterangan pemilik. Implementasi dalam repositori kini menggunakan backend Express, PostgreSQL, frontend React/Vite, dan pencarian rumah sakit OpenStreetMap melalui Overpass.

**Catatan ruang lingkup OpenStreetMap:** implementasi saat ini menggabungkan hasil rumah sakit dari OpenStreetMap dengan posko medis yang dikelola aplikasi. Data posko, kontak, dan stok logistik masih dibaca dari tabel PostgreSQL. Aplikasi belum menampilkan peta interaktif khusus; pengguna dapat membuka data OSM dan petunjuk arah dari tautan.

## 2. Masalah dan tujuan

### Masalah yang ditangani

- Warga membutuhkan akses ringkas ke estimasi kualitas udara dan saran kesehatan umum.
- Warga perlu cara mengirim laporan titik api beserta deskripsi lokasi dan, bila diizinkan, koordinat GPS.
- Petugas perlu antrean terpusat untuk verifikasi dan pembaruan status laporan.
- Daftar rumah sakit yang dimasukkan manual sulit menjadi direktori yang luas dan terbarui. Pencarian OSM mengurangi ketergantungan pada input manual untuk data rumah sakit, tetapi cakupannya mengikuti kontribusi OSM.
- Informasi posko dan stok operasional tetap membutuhkan sumber yang dapat dikelola petugas karena tidak seluruhnya tersedia dari OSM.

### Tujuan produk

1. Menyajikan estimasi kualitas udara dengan sumber dan batasan data yang mudah dipahami.
2. Mempermudah warga mengirim laporan yang dapat ditindaklanjuti petugas.
3. Menyediakan alur kerja petugas untuk memverifikasi dan memperbarui status laporan.
4. Menampilkan rumah sakit sekitar dari OpenStreetMap dengan atribusi yang sesuai, sekaligus tetap mendukung posko yang dikelola aplikasi.
5. Menjaga laporan dan dokumen proyek tetap sesuai dengan implementasi dan status deployment terbaru.

### Bukan tujuan

- Mengklaim data estimasi ISPU sebagai data resmi KLHK atau BMKG.
- Menganggap data rumah sakit OSM lengkap, selalu benar, atau menggantikan verifikasi lapangan.
- Menghapus kebutuhan pengelolaan manual posko dan stok tanpa keputusan operasional yang jelas.
- Menjadi sistem dispatch darurat atau pengganti arahan BPBD, tenaga kesehatan, dan petugas lapangan.

## 3. Riwayat dan perubahan produk

Riwayat di bawah merangkum informasi yang tersedia saat dokumen dibuat. Tanggal, konfigurasi, dan detail migrasi yang tidak ditemukan tidak diasumsikan.

| Tahap | Informasi | Status bukti |
|---|---|---|
| 26 Oktober 2026 | Riwayat Git menunjukkan commit awal proyek dengan tiga commit pada hari yang sama. Pemilik menyatakan aplikasi awalnya di-host pada VPS dan data posko diinput manual. | Tanggal commit terverifikasi di Git; rincian hosting VPS dan proses input manual berasal dari keterangan pemilik. |
| 20 November 2026 | Perubahan besar menambahkan pencarian rumah sakit melalui OpenStreetMap/Nominatim, memperluas fasilitas kesehatan, dan menambahkan ekspor Excel serta beberapa pembaruan antarmuka. | Commit `3b995e2` dan catatan pembaruan bertanggal 20 November yang tersimpan di histori Git. Catatan uji di dalamnya bersifat historis, bukan hasil uji terbaru. |
| 21 November 2026 | Backend berpindah dari MySQL/MariaDB ke PostgreSQL; panduan deployment dan konfigurasi database diperbarui. | Commit `4fd0f42` dan `PANDUAN_DEPLOY.md` di histori Git. |
| Integrasi OSM saat ini | Backend mengambil rumah sakit bertag `amenity=hospital` atau `healthcare=hospital` melalui Overpass berdasarkan koordinat terpilih, lalu membatasi radius dan mengurutkan jarak. Jika Overpass gagal, backend mencoba pencarian Nominatim. Nominatim juga digunakan untuk saran tempat dan reverse geocoding. | Terlihat di `backend/controllers/hospitalController.mjs`; posko manual tetap berasal dari basis data aplikasi. |
| Hosting yang tercatat | `PANDUAN_DEPLOY.md` menyebut frontend telah dideploy ke Vercel dan backend production belum dikonfirmasi. | Klaim dokumentasi, belum diverifikasi langsung ke provider pada pembaruan PRD ini. |
| Kondisi deployment saat ini | URL frontend/backend production, status database production, dan keterhubungan frontend-backend belum dapat dipastikan dari kode saja. | Perlu pemeriksaan langsung di provider dan pengujian endpoint. |

Untuk histori yang presisi, lengkapi tabel ini dari commit, catatan deployment, dan keputusan pemilik. Jangan mengarang tanggal migrasi atau menganggap konfigurasi lama masih aktif.

## 4. Pengguna dan kebutuhan

### Warga

- Ingin melihat kondisi udara untuk kota atau lokasi saat ini.
- Ingin memperoleh saran umum yang relevan dengan kategori udara.
- Ingin mengirim laporan titik api dengan kontak yang bisa dihubungi petugas.
- Ingin menemukan rumah sakit dan posko sekitar, melihat jarak/kontak yang tersedia, dan membuka petunjuk arah.

### Petugas atau admin

- Ingin masuk ke ruang kerja dengan kredensial admin yang dikonfigurasi di backend.
- Ingin melihat laporan, kontak pelapor, lokasi deskriptif, tingkat asap, dan status penanganan.
- Ingin memperbarui status, menghapus laporan yang tidak diperlukan, dan mengunduh daftar ke Excel.

### Pengelola aplikasi

- Ingin mengelola konfigurasi deployment dan layanan eksternal tanpa mengekspos rahasia ke frontend atau repository.
- Ingin memperbarui dokumen proyek sehingga status implementasi, deployment, dan laporan perkembangan tidak saling bertentangan.

## 5. Cakupan fitur

### 5.1 Informasi kualitas udara

**Kondisi implementasi**

- Backend mengambil data kualitas udara dari Open-Meteo dan menghitung estimasi indeks/kategori menggunakan helper aplikasi.
- Pengguna dapat mencari kota atau kabupaten, menggunakan koordinat GPS, dan melihat peringkat kota pantauan.
- Antarmuka menunjukkan waktu pengambilan data serta status loading, error, dan kosong.
- Saran kesehatan ditampilkan sebagai informasi umum, bukan diagnosis.

**Kebutuhan**

- **FR-AIR-01:** Pengguna dapat mencari estimasi berdasarkan nama wilayah atau lokasi perangkat setelah memberi izin.
- **FR-AIR-02:** Aplikasi menampilkan kategori, nilai yang tersedia, waktu data, dan penjelasan bahwa nilai merupakan estimasi.
- **FR-AIR-03:** Jika sumber tidak dapat diakses atau wilayah tidak ditemukan, aplikasi menampilkan status yang jujur dan tidak menyamarkan data lama sebagai data terbaru.
- **FR-AIR-04:** Saran kesehatan tidak menggantikan arahan otoritas atau tenaga kesehatan.

### 5.2 Pelaporan titik api

**Kondisi implementasi**

- Form meminta nama pelapor, nomor telepon/WhatsApp, dan deskripsi lokasi. Warga wajib melampirkan setidaknya satu foto sebagai bukti visual; pemilihan kondisi asap tidak lagi diminta agar penilaian tidak bergantung pada tebakan pelapor.
- Form menyertakan peta interaktif OpenStreetMap dan saran pencarian tempat saat warga mengetik minimal tiga karakter. Warga dapat memilih hasil untuk mengisi alamat sekaligus memindahkan penanda, atau memilih titik dengan mengeklik peta maupun menggeser penanda; reverse geocoding mengisi deskripsi alamat yang masih dapat diedit. Tombol lokasi perangkat tetap tersedia; input alamat manual tetap berfungsi jika peta atau layanan pencarian tidak tersedia.
- Laporan dan hingga lima foto JPG/PNG/WebP (maksimal 5 MB per foto) dikirim ke API. Foto disimpan di PostgreSQL dan hanya dapat diambil oleh admin terautentikasi.
- Koordinat GPS disimpan bila tersedia; laporan tanpa GPS tidak diberi koordinat pengganti.
- Ringkasan agregat tersedia untuk halaman publik; rincian laporan dibatasi ke admin.

**Kebutuhan**

- **FR-REP-01:** Warga dapat mengirim laporan dengan informasi wajib yang tervalidasi.
- **FR-REP-02:** Kegagalan pengiriman harus diberitahukan tanpa menghapus isian formulir.
- **FR-REP-03:** Warga diberi tahu bahwa laporan perlu diverifikasi petugas dan bukan kanal dispatch darurat yang terjamin.
- **FR-REP-04:** Ringkasan publik hanya menampilkan data agregat yang telah ditentukan; informasi identitas dan kontak pelapor tidak ditampilkan ke publik.
- **FR-REP-05:** Koordinat yang tidak tersedia harus tetap kosong dan tidak diganti dengan lokasi default yang dapat menyesatkan petugas.
- **FR-REP-06:** Form mewajibkan setidaknya satu lampiran foto JPG, PNG, atau WebP, dengan batas lima foto dan 5 MB per foto. Pengguna dapat melihat dan menghapus pilihan sebelum mengirim; laporan tidak dapat dikirim tanpa foto.
- **FR-REP-07:** Lampiran disimpan bersama laporan secara atomik, dibatasi ukurannya dan tipe kontennya, serta tidak dapat diakses melalui endpoint publik.
- **FR-REP-08:** Warga dapat memilih koordinat laporan pada peta atau memakai lokasi perangkat; deskripsi alamat diisi otomatis melalui reverse geocoding dan tetap dapat dikoreksi manual.
- **FR-REP-09:** Jika peta, izin lokasi, atau reverse geocoding gagal, aplikasi menjelaskan kegagalan dan mempertahankan jalur input alamat manual tanpa mengarang alamat.
- **FR-REP-10:** Saat warga mengetik minimal tiga karakter pada alamat kejadian, aplikasi menampilkan saran tempat dari OpenStreetMap. Memilih saran mengisi alamat dan koordinat serta memperbarui penanda peta; kegagalan pencarian tidak menghalangi input manual.

### 5.3 Ruang kerja petugas

**Kondisi implementasi**

- Login admin menggunakan konfigurasi backend.
- API detail laporan, perubahan status, dan penghapusan memerlukan token admin dengan masa berlaku delapan jam.
- Petugas dapat mengubah status: menunggu verifikasi, diverifikasi, proses pemadaman, padam, atau laporan palsu.
- Dashboard menyediakan ringkasan status, ekspor Excel, akses kontak pelapor, dan petunjuk arah menuju lokasi laporan.

**Kebutuhan**

- **FR-OPS-01:** Hanya admin terautentikasi yang dapat membaca detail laporan atau mengubah status.
- **FR-OPS-02:** Admin dapat mencoba memuat ulang daftar ketika terjadi kegagalan.
- **FR-OPS-03:** Perubahan status dan penghapusan harus memberi umpan balik keberhasilan/kegagalan kepada petugas. Tinjau bahwa error aksi saat ini hanya dicatat di console frontend.
- **FR-OPS-04:** Ekspor Excel harus mencerminkan data yang sedang ditampilkan dan menunjukkan kegagalan unduh dengan jelas.
- **FR-OPS-05:** Siklus hidup sesi dan logout harus tetap jelas bagi petugas; perilaku refresh halaman perlu diuji karena token saat ini disimpan dalam state aplikasi.
- **FR-OPS-06:** Petugas dapat melihat pratinjau dan membuka lampiran laporan setelah autentikasi. Data laporan lama yang memiliki nilai kondisi asap tetap dibedakan sebagai isian historis.
- **FR-OPS-07:** Ekspor laporan menandai nilai kondisi asap sebagai data laporan lama dan mencantumkan jumlah lampiran.
- **FR-OPS-08:** Petugas dapat membuka petunjuk arah dari kartu laporan. Gunakan koordinat lokasi picker jika valid, atau alamat laporan bila koordinat tidak tersedia.

### 5.4 Rumah sakit, posko, dan logistik

**Kondisi implementasi**

- API `/api/hospitals` mengambil objek bertag `amenity=hospital` atau `healthcare=hospital` melalui Overpass berdasarkan koordinat, lalu membatasi hasil ke radius sekitar 20 km.
- Backend mengurutkan rumah sakit berdasarkan jarak garis lurus, membatasi laju permintaan OpenStreetMap, menyimpan cache dalam memori selama 15 menit, dan membatasi cache hingga 100 entri.
- Hasil OSM ditampilkan bersama posko medis dari tabel `posko_kesehatan`. Posko dapat memuat kontak dan informasi stok.
- Pengguna dapat mengurutkan berdasarkan jarak jika koordinat tersedia, membuka tautan OSM, menelepon kontak, atau membuka petunjuk arah.
- Antarmuka memberi atribusi OpenStreetMap dan memperingatkan bahwa data dapat tidak lengkap.

**Kebutuhan**

- **FR-FAC-01:** Pencarian rumah sakit dilakukan setelah pengguna mencari wilayah atau memakai lokasi, bukan sebagai asumsi bahwa seluruh fasilitas telah terdaftar.
- **FR-FAC-02:** Atribusi OpenStreetMap harus tetap terlihat saat hasil OSM ditampilkan.
- **FR-FAC-03:** Kegagalan OSM tidak boleh menghilangkan posko yang telah disimpan aplikasi.
- **FR-FAC-04:** Bedakan sumber data OSM dari data posko/logistik yang dikelola aplikasi.
- **FR-FAC-05:** Kontak, stok, dan waktu pembaruan posko harus ditampilkan hanya bila diketahui; jangan menyajikan nilai kosong sebagai data terkini.
- **FR-FAC-06:** Jika kebutuhan bisnis benar-benar meminta semua posko berasal dari OSM, definisikan model data, proses validasi, serta nasib stok dan kontak secara terpisah sebelum menghapus sumber manual.

### 5.5 Berita

**Kondisi implementasi**

- Backend mengambil RSS dari Antara News (termasuk kanal Warta Bumi), Republika, CNN Indonesia, Tempo, dan Mongabay Indonesia, mengelompokkan artikel relevan ke empat topik, dan menyajikan hingga tiga artikel terbaru per topik.
- Antarmuka menampilkan artikel berita berdasarkan topik dan menyediakan tautan ke sumber penerbit.

**Kebutuhan**

- **FR-NEWS-01:** Tampilkan judul, sumber, dan tautan asli jika tersedia.
- **FR-NEWS-02:** Jika feed tidak dapat diakses atau hasil kosong, tampilkan pesan sesuai kondisi.
- **FR-NEWS-03:** Jangan menyalin isi artikel penuh atau menyatakan berita sebagai informasi resmi aplikasi.
- **FR-NEWS-04:** Kelompokkan artikel ke peringatan/cuaca, kabut asap/kesehatan, penanganan lapangan, atau edukasi/regulasi.

## 6. Alur utama

1. **Memantau:** pengguna membuka beranda, melihat ringkasan laporan publik dan data udara, lalu mencari kota atau memakai lokasi.
2. **Menemukan fasilitas:** aplikasi meminta data rumah sakit untuk koordinat terpilih, menggabungkannya dengan daftar posko dari API, lalu menampilkan sumber dan batasan datanya.
3. **Melapor:** pengguna mengisi form, memilih atau menuliskan lokasi, mengirim laporan, dan menerima hasil pengiriman.
4. **Menindaklanjuti:** admin login, memeriksa antrean, memperbarui status, lalu mengunduh data bila diperlukan.

## 7. Arsitektur dan data saat ini

| Lapisan | Implementasi yang terlihat |
|---|---|
| Frontend | React 19 dan Vite; antarmuka berada di `frontend/src`. |
| Backend | Express 5; server dijalankan dari `backend/server.mjs`. |
| Database | PostgreSQL melalui `pg`; konfigurasi koneksi memakai `DATABASE_URL`. |
| Layanan udara | Open-Meteo, termasuk geocoding dan air-quality API. |
| Peta dan geocoding | Tile OpenStreetMap, pencarian tempat, dan reverse geocoding Nominatim dari backend, dengan endpoint reverse alternatif melalui `NOMINATIM_REVERSE_URL`. |
| Direktori rumah sakit | Overpass/OpenStreetMap, dengan URL dapat dikonfigurasi melalui `OVERPASS_URL`. |
| Berita | RSS Antara News, Warta Bumi, Republika, CNN Indonesia, Tempo, dan Mongabay Indonesia. |
| Laporan dan posko | Tabel PostgreSQL `reports_kebakaran`, `report_attachments`, `users`, dan `posko_kesehatan`. |
| Deployment | Catatan repo menyebut frontend Vercel; backend production dan URL API belum dikonfirmasi. |

### Endpoint API yang teridentifikasi

| Endpoint | Fungsi | Akses |
|---|---|---|
| `GET /api/ispu` | Data udara wilayah, pencarian kota, atau koordinat | Publik |
| `GET /api/ispu/top` | Peringkat kota pantauan | Publik |
| `GET /api/hospitals?lat=...&lng=...` | Pencarian rumah sakit OSM | Publik |
| `GET /api/hospitals/search?q=...` | Saran nama tempat dan alamat untuk location picker | Publik |
| `GET /api/hospitals/reverse?lat=...&lng=...` | Mengubah titik pilihan peta menjadi alamat | Publik |
| `GET /api/posko` | Daftar posko aplikasi; dapat difilter dengan `city` | Publik |
| `GET /api/news` | Artikel RSS yang lolos filter | Publik |
| `POST /api/reports` | Membuat laporan | Publik |
| `GET /api/reports/summary` | Ringkasan agregat laporan | Publik |
| `POST /api/auth/login` | Login admin | Publik |
| `GET /api/reports` | Membaca laporan terperinci | Admin |
| `GET /api/reports/:id/attachments/:attachmentId` | Membaca lampiran foto laporan | Admin |
| `PUT /api/reports/:id` | Mengubah status laporan | Admin |
| `DELETE /api/reports/:id` | Menghapus laporan | Admin |

## 8. Kebutuhan nonfungsional

- **Keamanan:** rahasia database dan sesi admin hanya berada di backend/provider. Jangan memasukkan kredensial ke bundle `VITE_*`, log, dokumen, atau commit.
- **Privasi:** nama dan nomor kontak pelapor adalah data pribadi. Batasi akses, penggunaan, retensi, serta ekspor sesuai kebutuhan operasional dan kebijakan yang disetujui pemilik.
- **Lampiran:** foto dapat memuat wajah, informasi pribadi, atau metadata lokasi. Lampiran hanya disediakan kepada admin; pengguna diminta tidak mengambil risiko demi foto. Tetapkan kebijakan retensi dan penghapusan bersama data laporan.
- **Keandalan:** kegagalan layanan eksternal harus dapat dibedakan dari hasil kosong. Posko internal tetap tersedia saat pencarian OSM gagal.
- **Kepatuhan layanan OSM:** pertahankan batas permintaan, identitas aplikasi, atribusi, cache, serta kebijakan layanan Overpass dan Nominatim. Evaluasi layanan alternatif jika beban atau kebutuhan produksi bertambah.
- **Privasi lokasi:** koordinat yang dipilih dikirim ke backend untuk reverse geocoding; minta izin browser hanya saat pengguna memilih aksi lokasi perangkat. Jelaskan sumber peta dan alamat serta sediakan input manual.
- **Aksesibilitas:** form memiliki label dan pesan validasi; alur utama harus bisa digunakan dengan keyboard dan layar kecil.
- **Konsistensi data:** tampilkan waktu pembaruan bila tersedia. Hindari mengklaim bahwa hasil OSM atau RSS selalu lengkap dan real-time.
- **Observabilitas:** kegagalan deployment, API eksternal, login, penyimpanan laporan, serta pembaruan status perlu dapat ditelusuri tanpa mencatat kata sandi, token, atau data sensitif yang tidak diperlukan.
- **Kinerja:** panggilan eksternal tidak boleh dijalankan berulang tanpa kontrol; gunakan mekanisme cache/rate limit yang sesuai untuk lingkungan yang dipilih.

Target angka availability, waktu respons, kapasitas, retensi, dan dukungan browser belum ditetapkan. Tetapkan target tersebut setelah kebutuhan pengguna, provider, dan pengukuran awal dikonfirmasi.

## 9. Kriteria penerimaan produk

- Pengguna dapat melihat status loading, data, kosong, dan error untuk fitur yang bergantung pada data eksternal.
- Pencarian udara mendukung nama wilayah dan izin lokasi; penolakan izin tidak mencegah pencarian manual.
- Form laporan memberi hasil berhasil/gagal dengan jelas dan tidak membuang isian saat gagal.
- Rincian laporan dan operasi admin ditolak tanpa token admin yang valid.
- Hasil rumah sakit menampilkan atribusi dan tidak dipresentasikan sebagai direktori lengkap.
- Posko dari PostgreSQL tetap dapat tampil saat layanan OpenStreetMap tidak tersedia.
- Data posko, stok, dan rumah sakit dibedakan sumbernya.
- Panduan deployment menjelaskan nilai environment yang dibutuhkan tanpa memuat nilainya.
- Dokumen status mencantumkan waktu verifikasi dan bukti yang dipakai, bukan mengulang status lama sebagai fakta terkini.

## 10. Risiko, batasan, dan hal yang perlu diputuskan

1. **Ruang lingkup OSM:** apakah OSM hanya menggantikan direktori rumah sakit manual, atau pemilik ingin menghapus seluruh input manual posko? Implementasi sekarang hybrid; stok logistik tidak otomatis tersedia dari OSM.
2. **Status production:** verifikasi URL frontend/backend, provider, database production, CORS, dan konektivitas end-to-end.
3. **Kredensial repository:** `PANDUAN_DEPLOY.md` melaporkan bahwa `backend/.env` pernah terlacak Git. Perlakukan sebagai risiko yang perlu diverifikasi terhadap index dan histori Git, rotasi kredensial yang terdampak, serta jangan menyalin nilainya ke dokumentasi.
4. **Akurasi estimasi:** rumus indeks dan data Open-Meteo bukan pengukuran resmi. Pastikan penjelasan ini konsisten di seluruh halaman dan laporan.
5. **Pembuatan identitas pelapor:** controller laporan membuat rekaman pengguna untuk laporan publik dan menetapkan nilai kata sandi tetap. Tinjau model data ini sebelum production agar tidak menciptakan kredensial yang tidak diperlukan atau menyesatkan.
6. **Kualitas daftar rumah sakit:** hasil Overpass mengikuti kelengkapan dan penandaan data komunitas; rencanakan jalur koreksi bila fasilitas hilang atau keliru.
7. **Pengelolaan posko:** belum terlihat fitur admin untuk membuat/memperbarui posko melalui aplikasi. Proses pengelolaan saat ini perlu dikonfirmasi.
8. **Penyimpanan lampiran:** foto disimpan sebagai `BYTEA` di PostgreSQL sehingga ukuran database dan backup bertambah. Pantau pertumbuhan; pindah ke object storage jika volume lampiran menuntutnya.
9. **Pelaporan status:** log dokumentasi deployment dapat berubah lebih cepat daripada status aktual provider. Catat verifikasi ulang setiap kali membuat laporan.

## 11. Prioritas pengembangan

Urutan berikut adalah rekomendasi berbasis kondisi yang ditemukan, bukan komitmen jadwal.

### P0: Kejelasan dan operasi aman

- Verifikasi dan amankan riwayat file environment yang pernah terlacak; rotasi rahasia yang mungkin terpapar.
- Konfirmasi deployment backend, database production, URL API, CORS, dan alur end-to-end.
- Pastikan koordinat laporan dan validasi server tidak menyimpan fallback yang menyesatkan.
- Jalankan `backend/schema.sql` pada database sebelum merilis penerimaan lampiran dan koordinat opsional.
- Pastikan upload lampiran dan endpoint pratinjau admin berjalan pada deployment aktif.
- Berikan umpan balik yang dapat dilihat admin untuk kegagalan update/hapus, bukan hanya console.
- Pastikan dokumen deployment dan PRD sesuai dengan konfigurasi aktif.

### P1: Pengelolaan fasilitas

- Putuskan batas antara rumah sakit OSM dan posko operasional.
- Tentukan mekanisme pembaruan dan penanggung jawab data posko/stok.
- Tampilkan waktu pembaruan posko apabila datanya dapat disediakan.
- Evaluasi pencarian, hasil duplikat, dan proses koreksi informasi fasilitas.

### P2: Peningkatan produk

- Tetapkan indikator keberhasilan produk dan target teknis berdasarkan penggunaan nyata.
- Evaluasi pengalaman peta interaktif hanya jika kebutuhan pengguna telah dikonfirmasi.
- Tetapkan kebijakan retensi data laporan dan kebijakan privasi yang sesuai.
- Tambahkan pemantauan dan pengujian integrasi untuk layanan eksternal dan deployment.

## 12. Definisi keberhasilan

Keberhasilan awal diukur dengan bukti operasional, bukan angka yang belum dikumpulkan:

- Pengguna berhasil memperoleh data udara untuk wilayah yang dipilih atau mendapat penjelasan kegagalan.
- Laporan tersimpan dan dapat ditindaklanjuti oleh petugas yang berwenang.
- Petugas dapat mengubah status dan mengekspor data tanpa membocorkan akses admin.
- Pengguna menemukan fasilitas dengan informasi sumber dan keterbatasan yang jelas.
- Posko operasional tidak hilang hanya karena layanan OSM gagal.
- Setiap laporan perkembangan membedakan perubahan kode, hasil uji, dan kondisi deployment yang diverifikasi.

## 13. Standar pembaruan PRD dan laporan

PRD ini menjadi **acuan kebutuhan dan kondisi produk**, bukan bukti bahwa rilis tertentu sudah aktif. Terapkan aturan berikut setiap kali memperbarui dokumentasi atau membuat laporan:

1. Periksa kode yang relevan, konfigurasi non-rahasia, hasil pengujian, dan status deployment terkini sebelum mengubah status fitur.
2. Tandai setiap pernyataan sebagai salah satu dari: **Terverifikasi di kode**, **Terverifikasi di production**, **Dilaporkan dokumentasi**, **Keterangan pemilik**, atau **Rencana/Belum diverifikasi**.
3. Untuk production, catat tanggal pemeriksaan, lingkungan/provider, komponen yang diperiksa, dan hasil uji. Jangan menyebut deployment aktif hanya dari keberadaan konfigurasi.
4. Jangan menyalin rahasia, data pribadi, token, atau isi `.env` ke PRD, laporan, screenshot, maupun log.
5. Perbarui bagian fitur, risiko, roadmap, dan riwayat perubahan dalam PRD saat kebutuhan atau implementasi berubah. Hindari membuat salinan status fitur yang berbeda di dokumen lain.
6. Dokumen turunan seperti laporan progres atau panduan harus menyebut versi/tanggal PRD yang digunakan dan menautkan kembali ke PRD ini.
7. Setiap laporan pekerjaan menyertakan:
   - tanggal pembuatan dan periode yang dilaporkan;
   - commit/branch atau versi kode yang diperiksa, jika tersedia;
   - perubahan yang selesai dan yang belum selesai;
   - pengujian yang benar-benar dijalankan beserta hasilnya;
   - status deployment yang diverifikasi atau label **belum diverifikasi**;
   - risiko, hambatan, dan langkah berikutnya.
8. Jangan mengubah klaim historis menjadi fakta terverifikasi tanpa bukti baru. Jika informasi belum diketahui, tulis **Belum dikonfirmasi**.

### Format ringkas laporan pembaruan

```text
Tanggal laporan:
Periode:
PRD acuan:
Commit/branch:
Perubahan selesai:
Perubahan belum selesai:
Pengujian dan hasil:
Status deployment (provider, lingkungan, waktu verifikasi):
Risiko atau keputusan yang dibutuhkan:
Langkah berikutnya:
```

## 14. Riwayat perubahan dokumen

| Versi | Tanggal | Perubahan |
|---|---|---|
| 1.0 | 2 Desember 2026 | Membuat baseline PRD berdasarkan kode yang ditinjau, panduan deployment yang tersedia, dan riwayat awal yang disampaikan pemilik. Mencatat batas integrasi OSM dan daftar status yang belum diverifikasi. |
| 1.1 | 8 Desember 2026 | Mengganti pilihan kondisi asap pada formulir laporan dengan lampiran foto, mencatat batas unggah dan akses admin, serta menetapkan koordinat tanpa GPS tetap kosong. |
| 1.2 | 10 Desember 2026 | Menambahkan kebutuhan pemilih lokasi peta di formulir laporan dengan reverse geocoding, koreksi alamat manual, dan jalur alternatif jika layanan peta gagal. |
| 1.3 | 10 Desember 2026 | Menetapkan minimal satu foto sebagai syarat pengiriman laporan, termasuk validasi pada backend. |
| 1.4 | 11 Desember 2026 | Menambahkan petunjuk arah pada kartu laporan admin menggunakan koordinat laporan atau alamat sebagai cadangan. |
| 1.5 | 11 Desember 2026 | Menambahkan saran pencarian tempat untuk alamat laporan dan pemilihan hasil yang memperbarui titik peta. |
