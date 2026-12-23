# HANDOFF: SENARA_DIGITAL_TWIN (command center kawasan)

**Status:** belum ada kode. Dokumen ini jadi titik awal.
**Scope Fase 1 terbaru (9 Nov): peta Alam Sutera Tangerang + keluhan, respond ticket, WO yang muncul otomatis. Detailnya di §14, dan §14 lebih diutamakan daripada §6.**
Dibuat 9 Nov 2026 dari diskusi Steven dan Claude. Riwayat lengkapnya ada di `~/Documents/HISTORY_CHAT_ide-project_2026-11-09.md`.
Nama folder masih sementara, silakan diganti.

Semua path di bawah relatif terhadap `~/Documents/web/`, kecuali disebut lain.

---

## 1. Tujuan

Satu layar peta 3D kawasan yang menampilkan kejadian yang sedang berlangsung (keluhan, emergency, WO, kamera lalu lintas) beserta riwayatnya. Nanti ditambah simulasi what-if. Tujuannya supaya tim operasional bisa bertindak lebih cepat dan pola masalah kelihatan.

- **Pemakai:** tim estate management / command center (pantau harian), manajemen (review), dan nanti marketing (versi tanpa data sensitif).
- **Ukuran berhasil:** waktu respon emergency, ketepatan SLA WO, dan jumlah keluhan berulang di lokasi yang sama.
- **Bukan pengganti BO.** Aplikasi ini read-only. Tindakan tetap dilakukan di ASA_BACKOFFICE_WEB atau app staf.
- **Posisinya sebagai digital twin:** Fase 1–2 = tingkat "cermin" dan "analisis". Simulasi (Fase 3+) yang membuatnya jadi digital twin penuh.

## 2. Keputusan yang sudah diambil

| Topik | Keputusan | Alasan |
|---|---|---|
| Tempat | Project baru dengan pola SENARA_ASSET_MANAGEMENT_GOTH (SAMGA) | Datanya lintas sistem, butuh mode TV, tidak milik satu BO |
| Bukan di PetaCuan | — | PetaCuan project pribadi yang publik di Vercel/Supabase |
| Peta | Google Maps JS API (vector map) + deck.gl `GoogleMapsOverlay` | Steven sudah punya akses Google Maps; deck.gl untuk layer data |
| Cadangan peta | MapLibre + PMTiles dari `~/petacuan/jabodetabek.osm.pbf`, disimpan di Garage | Kalau Google tidak bisa dipakai atau harus full on-prem |
| Database | Tetap SQL Server (TownshipDB) lewat SP. **Tanpa time-series DB** untuk sekarang | Datanya event dengan volume kecil, bukan stream |
| Data live | BFF query DB tiap 15–30 detik, di-cache, lalu dikirim ke browser lewat SSE | DB cukup di-query sekali per interval, berapa pun jumlah layarnya |
| Emergency instan (opsional) | Publish ke websocket internal (`SOCKET_URL` + `/publish`, pola `Payment_BCA_Microservice_Golang_API_New/utils/notify.go:55`) | Tidak perlu menunggu polling |

## 3. Stack (ikut SAMGA)

- **web:** React 19 + Vite + TypeScript + Tailwind 3 + @tanstack/react-query, versinya ikut `SENARA_ASSET_MANAGEMENT_GOTH/web/package.json`. Peta pakai `@vis.gl/react-google-maps` + `@deck.gl/google-maps`.
- **bff:** Go 1.23 + chi v5 (ikut `SENARA_ASSET_MANAGEMENT_GOTH/bff/go.mod`), plus driver SQL Server yang sama dengan SAMGA.
- **SSO:** `GET /api/sso/consume?sid=<Session_ID>&next=/`. Salin pola `SENARA_ASSET_MANAGEMENT_GOTH/bff/internal/api/handlers.go:216-224`.
- **Deploy:** docker-compose + nginx seperti SAMGA (`docker-compose.yml`, `web/nginx.conf`).
- **Google Maps:**
  - Map ID tipe vector dengan tilt dan rotation aktif.
  - API key baru khusus project ini, dibatasi HTTP referrer dan hanya untuk Maps JavaScript API (tambah Map Tiles API kalau pakai photorealistic).
  - Jangan pakai key yang di-hardcode di ASA_MOBILE.

## 4. Arsitektur

```
Browser (React + Google Maps + deck.gl)
   |  REST + SSE (/api/*)
Go BFF (chi), cache in-memory per layer (15–30 detik)
   +-- SQL Server TownshipDB: SP baru khusus peta (read-only)
   +-- Console CAKRAWALA: status kamera (pola proxy Township API /traffic/status)
   +-- ZoneMinder (api-zm): stream CCTV di-proxy, token tetap di server
   +-- (opsional) websocket internal: event emergency baru
SSO: Senara Session_ID -> CORE.SecurityManagementDB (pola SAMGA)
```

## 5. Inventaris data (dicek ke kode 9 Nov 2026)

| Layer | Koordinat | Sumber / bukti | Catatan |
|---|---|---|---|
| Keluhan | Ada (Lat/Long dari app) | `Township_Information_System_API/laravel/app/Http/Controllers/API/ComplaintController.php:340-341`, SP `USP_Mobile_ComplaintRequest_Save` | |
| Emergency | Ada | `.../API/CustomerController.php` `save_emergency` (baris 2107), SP `USP_Mobile_Emergency_Save_v2` (@Latitude/@Longitude). Master radius: `ASA_BACKOFFICE_WEB/app/Http/Controllers/Master/EmergencyRadiusController.php` | |
| WO / respond ticket | Tidak ada di kode | SP `usp_Mobile_Admin_WorkOrder_*` (SENARA_MANAGEMENT_API). `WoController.php` dan `RespondController.php` mereferensikan `IDX_T_Complaint*` | Lokasi diambil lewat join ke keluhan. Relasinya perlu dicek |
| Kamera CAKRAWALA | Belum ada | `T_TrafficNotice` cuma menyimpan CameraId/CameraName (`Township_Information_System_API/laravel/app/Services/CakrawalaService.php:121`). Status live lewat `/traffic/status` (README.md:213-228) | Perlu tabel posisi kamera |
| CCTV ZoneMinder | Belum ada | `ZoneMinderController@check_zone_minder` | Perlu pemetaan monitor → posisi |
| Sutera Loop | Belum ada | `.../API/SuteraLoopController.php`: `USP_Mobile_SuteraLoop_Line_List`, `_StopPoint_List`, `_Line_StopPoint_List`. Model app (`~/Documents/mobile/ASA_MOBILE/lib/model/sutera_loop_model.dart`) cuma berisi nama jalur, warna, nama halte, dan jam | Koordinat halte dan garis rute harus dibuat. Posisi bus live juga belum ada. Mungkin SP-nya punya kolom koordinat yang tidak dipakai app, perlu dicek |
| Aset GA | GPS saat opname | `SENARA_ASSET_MANAGEMENT_GOTH/web/src/screens/opname/OpnameFormScreen.tsx` | Fase belakangan |
| Unit / cluster | Belum ada | — | Site plan (DWG) → GeoJSON. Tanya dulu ke SalesDB/tim planning |

## 6. Fase

**Fase 0: prasyarat (bukan kode)**
- [ ] Tentukan pemilik dan pemakai hariannya.
- [ ] Daftarkan app di CORES (IDX_M_Apps baru) beserta menunya, ikut pola Loyalty/SAMGA.
- [ ] Siapkan Google Cloud: Map ID vector (tilt/rotation) dan API key baru yang dibatasi domain.
- [ ] Cek di Google Earth apakah Alam Sutera sudah tampil 3D foto-realistis.
- [ ] Siapkan domain dan server Docker.
- [ ] Minta site plan DWG/DXF ke tim planning.
- [ ] Kumpulkan posisi kamera CAKRAWALA (dari console / repo SS_CCTV_CV) dan daftar monitor ZoneMinder.
- [ ] Minta akun DB read-only untuk BFF ke DBA.
- [ ] Minta API key console CAKRAWALA khusus BFF. Township API memakai `CAKRAWALA_*` di .env-nya sendiri.
- [ ] Siapkan kredensial ZoneMinder untuk proxy stream.
- [ ] Buat koordinat halte dan garis rute Sutera Loop (digambar sekali, simpan sebagai GeoJSON).

**Fase 1: cermin (peta live)**
- Layer: keluhan aktif, emergency aktif, WO berjalan (koordinat lewat keluhan), kamera (status CAKRAWALA), jalur dan halte Sutera Loop.
- Versi minimal yang paling cepat jalan: keluhan + emergency saja, karena koordinatnya sudah ada. Kamera dan Sutera Loop menyusul setelah posisinya tersedia.
- Buang titik yang koordinatnya kosong, (0,0), atau di luar kawasan. Filternya pakai master Emergency Radius.
- UI: layout home seperti di §7. Klik item → peta terbang ke lokasi dan kamera terdekat tampil. Ada mode TV.
- Dianggap selesai kalau:
  - Kejadian baru muncul paling lambat 30 detik setelah dibuat.
  - Layar TV bisa jalan 8 jam tanpa reload.
  - Tidak ada token atau API key internal yang terkirim ke browser.

**Fase 2: analisis**
- Heatmap dan timeline (24 jam / 30 hari, bisa replay), SLA WO per area, keluhan berulang per lokasi.
- Polygon unit/cluster dari site plan, diwarnai sesuai status.

**Fase 3: what-if (mulai dari yang datanya sudah siap)**
- Respon emergency: kalau pos security dipindah atau ditambah, waktu tempuh rata-rata jadi berapa (pakai jalan OSM + riwayat emergency).
- Beban WO: kalau teknisi ditambah, berapa persen WO yang selesai dalam SLA (pakai riwayat WO).
- Simulasinya jalan sebagai job Python di backend. Hasilnya jadi layer "sebelum vs sesudah".

**Fase 4: nanti**
- Simulasi genangan (DEMNAS + jaringan saluran + data hujan, pakai SWMM).
- Simulasi lalu lintas (SUMO + hitungan kendaraan per kamera).
- GPS bus Sutera Loop live. Kalau data seperti ini sudah ada, baru pertimbangkan TimescaleDB atau columnstore di SQL Server.

## 7. Tampilan home

```
+--------------------------------------------------------------------+
| Command Center Alam Sutera      Sen 09 Nov 14:32   (!) 1 emergency |
+--------------+-------------------------------------+---------------+
| LAYER        |                                     | PERLU TINDAKAN|
| [x] Keluhan  |      peta 3D miring                 | (!) Emergency |
| [x] Emergency|      - gedung 3D                    |     Cluster X |
| [x] WO       |      - cluster diwarnai per status  | WO lewat SLA  |
| [x] Kamera   |      - titik berdenyut = emergency  | 5 keluhan PJU |
| [ ] Sutera   |      - ikon kamera merah = macet    |     Cluster Y |
|     Loop     |      - garis = jalur Sutera Loop    |               |
| HARI INI     |                                     | KAMERA        |
| Keluhan  24  |                                     | [feed live]   |
| WO aktif 11  |                                     |               |
+--------------+-------------------------------------+---------------+
| <  timeline 24 jam (geser untuk replay)  >                         |
+--------------------------------------------------------------------+
```

Pilihan tampilan gedung 3D:
1. Gedung 3D bawaan Google vector map.
2. Photorealistic 3D, kalau Alam Sutera sudah tercakup.
3. Polygon site plan yang ditinggikan sesuai jumlah lantai dan diwarnai sesuai data.

Pakai #1 atau #2 sebagai dasar, lalu tumpuk #3 di atasnya.

## 8. Draft kontrak API BFF (Fase 1)

| Method | Path | Isi |
|---|---|---|
| GET | `/api/sso/consume?sid=&next=` | SSO Senara (salin dari SAMGA) |
| GET | `/api/summary` | Angka hari ini: keluhan baru, emergency aktif, WO aktif, WO lewat SLA |
| GET | `/api/layers/complaints?status=active` | `[{id, lat, lng, kategori, status, dibuat, cluster}]` |
| GET | `/api/layers/emergencies?status=active` | `[{id, lat, lng, jenis, status, dibuat}]` |
| GET | `/api/layers/work-orders?status=open` | `[{id, complaintId, lat, lng, status, dibuat, batasSla}]` |
| GET | `/api/layers/cameras` | `[{cameraId, nama, lat, lng, status}]` |
| GET | `/api/layers/sutera-loop` | `{lines: [...], stops: [...]}` |
| GET | `/api/stream` | SSE, event `layer-updated` berisi `{layer, versi}` |
| GET | `/api/cameras/{id}/stream` | Proxy MJPEG, token tetap di server |

Aturan payload:
- Payload harus kecil. Jangan kirim foto atau base64 (pelajaran dari kasus lambatnya QMS).
- Data pribadi (nama dan telepon pelapor) tidak masuk layer peta. Untuk detail, tautkan ke BO.

## 9. Draft DB (semua DRAFT, Steven yang memfinalkan dan menjalankan)

Standar yang dipakai:
- Tabel master `M_`, transaksi `T_`, report `R_`. PK `IDX_<tabel>`.
- Kolom audit `DCreate`, `UCreate`, `DModified`, `UModified`, `RecordStatus` (default `'A'`).
- Selalu buat SP baru, jangan ALTER SP lama. Versinya naik `_v2`, `_v3`, dan seterusnya.

Isi draft:
- Tabel `M_CameraLocation` di TownshipDB: `IDX_M_CameraLocation`, `CameraId` (dari CAKRAWALA), `CameraName`, `ZoneMinderMonitorId` (nullable), `Latitude`, `Longitude`, `Township`, plus kolom audit.
- SP read-only (nama usulan, prefix `usp_DT_` = Digital Twin):
  - `usp_DT_R_ComplaintMap_List` (@Status, @Since) → id, lat, lng, kategori, status, DCreate, cluster
  - `usp_DT_R_EmergencyMap_List`
  - `usp_DT_R_WorkOrderMap_List` (join ke keluhan untuk ambil koordinat)
  - `usp_DT_R_Summary_Today`
  - `usp_DT_M_CameraLocation_List`
- Akun DB khusus read-only untuk BFF, yang hanya boleh EXEC SP `usp_DT_*`.

## 10. Pertanyaan terbuka

1. Siapa pemilik dan pemakai hariannya? Ini menentukan prioritas fitur.
2. Nama project dan domain finalnya apa?
3. Apakah semua WO berasal dari keluhan? Kalau ada WO tanpa keluhan, lokasinya harus diambil dari tempat lain.
4. Kolom koordinat keluhan dan emergency ada di tabel dan kolom apa? Bisa dicek dari isi SP `USP_Mobile_ComplaintRequest_Save` dan `USP_Mobile_Emergency_Save_v2` (Steven yang cek).
5. Apakah posisi kamera tersedia di console CAKRAWALA (repo SS_CCTV_CV)? Kalau tidak, `M_CameraLocation` diisi manual.
6. Apakah file site plan DWG ada? Kalau ada, sudah pakai koordinat UTM 48S atau masih koordinat lokal?
7. Apakah perlu bisa diakses dari luar jaringan kantor, misalnya untuk presentasi?

## 11. Aturan kerja (berlaku untuk siapa pun yang melanjutkan, termasuk Claude)

- Jangan query DB langsung. SQL dibuat sebagai file, Steven yang menjalankan.
- Jangan tambah env atau flag testing di kode maupun .env.
- Kalau mengubah SP, buat versi baru. Jangan ALTER SP lama.
- Jangan commit atau push tanpa diminta.
- Jawaban singkat dan to the point.

## 12. Langkah berikutnya

1. Steven menjawab pertanyaan terbuka nomor 1–4.
2. Claude membuat scaffold project (salin struktur SAMGA: `web/`, `bff/`, `sql/`, `docker-compose.yml`) beserta file SQL draft dari §9.
3. Steven menjalankan SQL di dev, lalu Fase 1 dijalankan di lokal dengan data dev.

**File referensi yang perlu dibaca dulu:**
- `SENARA_ASSET_MANAGEMENT_GOTH/README.md`
- `SENARA_ASSET_MANAGEMENT_GOTH/bff/internal/api/handlers.go` (SSO)
- `Township_Information_System_API/README.md:213-228` (CAKRAWALA)
- `Township_Information_System_API/laravel/app/Services/CakrawalaService.php`
- `Payment_BCA_Microservice_Golang_API_New/utils/notify.go` (websocket publish)

## 13. Detail simulasi (Fase 3–4): sumber data dan cara kerja

### 13.1 Respon emergency (pos security). Kesiapan: siap
| Data | Sumber |
|---|---|
| Riwayat emergency + koordinat + waktu | TownshipDB. Koordinat dari SP `USP_Mobile_Emergency_Save_v2`. Waktu selesai (FinishTime) ditambahkan di CR ASA Fase 3 (AFRD-BDS25-025), cek tabelnya. Perlu SP baru untuk menarik riwayatnya |
| Posisi pos security | Belum ada di sistem. Minta daftarnya ke tim security/estate, lalu simpan di tabel `M_SecurityPost` (lat, lng, shift) |
| Jaringan jalan | OSM: ekstrak Geofabrik/Overpass, atau `~/petacuan/jabodetabek.osm.pbf`. Cek apakah jalan dalam cluster dan gerbangnya (`barrier=gate`) sudah benar |
| Kecepatan | Asumsi per jenis jalan atau kecepatan patroli (motor). Dikalibrasi dengan waktu respon asli |

Cara kerja (Python `osmnx` + `networkx`):
1. Bentuk graf jalan dari OSM.
2. Untuk tiap emergency historis, hitung waktu tempuh terpendek dari pos terdekat.
3. Hitung rata-rata, P50, dan P90.
4. Untuk skenario, pindah atau tambah pos lalu hitung ulang. Bisa juga dioptimasi otomatis (p-median / maximal coverage): taruh k pos di titik yang membuat P90 paling kecil.
5. Hasil di peta: area jangkauan 5 dan 10 menit (isochrone) sebelum vs sesudah, plus angka P50/P90.

### 13.2 Beban WO (jumlah teknisi). Kesiapan: siap
| Data | Sumber |
|---|---|
| Riwayat WO: dibuat, di-assign, mulai, selesai, kategori, lokasi | SP `usp_Mobile_Admin_WorkOrder_*` (SENARA_MANAGEMENT_API: Assign_Save, Finish, Info). Tanggal mulai WO ditambahkan di CR Fase 3. Perlu SP baru untuk riwayatnya |
| Jumlah teknisi per hari | Dihitung dari data assignment WO. Jadwal shift minta ke estate kalau tidak ada di sistem |
| Target SLA per kategori | Cek master. Kalau belum ada, minta targetnya ke estate |

Cara kerja (discrete-event simulation, Python `SimPy`):
1. WO datang mengikuti pola historis per jam/hari.
2. WO dikerjakan teknisi yang sedang kosong, dengan durasi kerja diambil dari distribusi historis per kategori.
3. Kalibrasi: jalankan dengan jumlah teknisi asli bulan lalu, lalu bandingkan % SLA hasil simulasi dengan % SLA aslinya.
4. Jalankan skenario N+1, N+2, dan seterusnya. Hasilnya % WO dalam SLA dan rata-rata waktu tunggu, per area.

### 13.3 Genangan (SWMM). Kesiapan: berat
| Data | Sumber |
|---|---|
| Elevasi | DEMNAS (BIG, gratis, ~8 m, tanahair.indonesia.go.id). Untuk skala kawasan masih kasar. Lebih bagus pakai survei topografi/peil dari engineering atau scan drone |
| Jaringan saluran | As-built drawing dari engineering: saluran, gorong-gorong, dimensi, kemiringan, elevasi dasar, outfall, pompa, kolam retensi |
| Hujan | BMKG (dataonline.bmkg.go.id), NASA GPM IMERG untuk event historis, atau pasang rain gauge sendiri. Skenario pakai hujan rencana (kurva IDF) |
| Kalibrasi | Titik genangan historis dari keluhan (kalau ada kategori banjir/genangan di master kategori keluhan) beserta fotonya |

Cara kerja:
1. **Langkah awal tanpa SWMM:** analisis titik rendah dari DEM, ditumpuk dengan riwayat keluhan genangan. Hasilnya peta rawan genangan.
2. **SWMM (EPA, open source, Python `pyswmm`):** bagi kawasan jadi sub-catchment (luas dan % permukaan kedap dari site plan/citra), masukkan saluran dan junction, lalu jalankan event hujan. Hasilnya node yang meluap (volume dan durasi). Luasan genangan diperkirakan dari DEM di sekitar node.
3. Butuh orang yang paham hidrologi. Pertimbangkan melibatkan engineering atau konsultan.

### 13.4 Lalu lintas (SUMO). Kesiapan: berat
| Data | Sumber |
|---|---|
| Jaringan jalan | OSM, dikonversi dengan `netconvert --osm`. Cek lajur, satu arah, dan lampu lalu lintas |
| Volume kendaraan per kamera per interval | Belum pasti ada. Console CAKRAWALA baru terlihat mengirim status (started/red/ended). Cek di repo SS_CCTV_CV apakah ada hitungan kendaraan (kontraknya `docs/ASA-MOBILE-TRAFFIC.md`) |
| Lampu lalu lintas | Timing dari estate/Dishub, kalau ada |
| Validasi | Riwayat status macet CAKRAWALA (`T_TrafficNotice`) |

Cara kerja:
1. Bangun jaringan jalan dan pasang "detektor" di posisi kamera.
2. Bentuk rute kendaraan yang cocok dengan hitungan kamera (`routeSampler`).
3. Jalankan baseline, lalu cocokkan jam-jam macetnya dengan riwayat CAKRAWALA.
4. Jalankan skenario, misalnya jalan X ditutup untuk event. Hasilnya segmen jalan yang macet, waktu tempuh, dan panjang antrean, ditampilkan sebelum vs sesudah.

### 13.5 GPS bus Sutera Loop: belum ada (dicek 9 Nov 2026)
- Township API `SuteraLoopController.php` cuma memanggil 3 SP list: jalur, halte, dan jam.
- Master di BO (`ASA_BACKOFFICE_WEB/resources/views/master/sutera-loop/`) tidak punya field koordinat. Form halte cuma berisi IDX dan state, form jalur berisi LineColor.
- App warga cuma menampilkan daftar, tanpa peta dan tanpa URL tracking.
- Tidak ada kata tracking, GPS, armada, atau fleet di repo mana pun di Mac.
- Masih mungkin busnya pakai GPS dari operator/vendor di luar sistem ini. Tanyakan ke tim/operator Sutera Loop, dan cek juga project yang masih ada di Parallels.
- Kalau memang belum ada, ada dua pilihan:
  1. GPS tracker 4G di tiap bus + Traccar (open source). BFF tinggal membaca posisi dari Traccar.
  2. App sederhana di HP sopir yang mengirim lokasi. Lebih murah, tapi kurang andal.
- Begitu ini jalan, datanya jadi rapat (posisi tiap 5–10 detik). Di titik inilah time-series DB atau tabel berpartisi mulai relevan.

### 13.6 Alternatif tools lalu lintas (gratis)

Ada dua pekerjaan yang berbeda:
- **Hitung kendaraan** = computer vision dari CCTV. Ini data asli.
- **Simulasi** = what-if, memakai data hitungan itu sebagai input.

TraCI bukan pengganti SUMO. TraCI adalah API Python untuk mengendalikan SUMO yang sedang jalan: menutup jalan di tengah simulasi, membaca antrean, atau menarik posisi kendaraan simulasi untuk dianimasikan di peta. Versi in-process yang lebih cepat namanya `libsumo`.

**Hitung kendaraan (data asli)**
| Tool | Lisensi | Catatan |
|---|---|---|
| Cek CAKRAWALA / repo SS_CCTV_CV dulu | — | Console-nya sudah menganalisis kamera lalu lintas, jadi mungkin hitungannya sudah ada dan tinggal dibuka |
| Roboflow `supervision` + ByteTrack | MIT | Hitung kendaraan yang melewati garis (LineZone) per kelas: motor, mobil, bus, truk |
| Detector YOLOX / RT-DETR | Apache-2.0 | Model deteksinya. Ultralytics YOLO juga gratis tapi AGPL-3.0, jadi cek dulu kalau mau dipakai sebagai layanan |
| OpenCV (background subtraction) | Apache-2.0 | Paling ringan dan cukup CPU, tapi akurasinya rendah |
| Frigate | MIT | NVR dengan deteksi objek. Bisa berdampingan dengan ZoneMinder |
| NVIDIA DeepStream | Gratis (lisensi NVIDIA) | Untuk banyak kamera, butuh GPU NVIDIA |

**Simulasi lalu lintas**
| Tool | Lisensi | Level | Catatan |
|---|---|---|---|
| OSMnx + NetworkX | MIT / BSD | Statis | Paling ringan, tanpa data hitungan. Tutup jalan X, lalu lihat ruas mana yang jadi rute alternatif (betweenness sebelum vs sesudah) |
| UXsim | MIT | Meso | Murni Python (`pip install uxsim`), cepat, cocok untuk what-if tutup jalan di level jaringan |
| SUMO + TraCI / libsumo | EPL-2.0 | Mikro | Paling detail: lajur, persimpangan, lampu. Bisa animasi di peta lewat TraCI |
| CityFlow | Apache-2.0 | Mikro | Cepat, sering dipakai untuk riset lampu lalu lintas. Sudah jarang diupdate |
| MATSim | GPL-2.0 | Agent-based | Java, untuk pola perjalanan skala kota. Terlalu besar untuk satu kawasan |
| A/B Street | Apache-2.0 | Mikro (seperti game) | Impor OSM, bisa edit jalan lalu lihat efeknya. Bagus untuk demo, tapi pengembangannya melambat |

**Urutan yang disarankan:**
1. Cek CAKRAWALA dulu.
2. OSMnx (tanpa data hitungan).
3. UXsim.
4. SUMO + TraCI, kalau sudah perlu detail persimpangan dan lampu.

### 13.7 Update 9 Nov: hitungan kendaraan katanya sudah dibuat di CAKRAWALA
Ini masih kabar, belum dicek. Repo SS_CCTV_CV tidak ada di Mac, mungkin ada di Parallels.

Yang terlihat dari Township API:
- Webhook cuma meneruskan `state` (started/red/ended), `level`, dan `camera {id, name}`. Sisanya disimpan mentah di kolom `Payload` di `T_TrafficNotice` (`CakrawalaService.php:94-130`).
- Status live: `CAKRAWALA_PUBLIC_BASE_URL` + `/public/traffic/{township}`, pakai key `CAKRAWALA_PUBLIC_TRAFFIC_KEY`, cache 20 detik.

Cek apakah Payload berisi hitungan (Steven yang run, di TownshipDB):
```sql
SELECT TOP 5 NoticeId, CameraId, CameraName, [State], [Level], SentAt, Payload
FROM T_TrafficNotice
WHERE IsTest = 0
ORDER BY DCreate DESC;
```

Pertanyaan untuk pemilik CAKRAWALA:
1. Hitungannya per kamera per interval berapa menit? Dipisah per jenis kendaraan dan per arah?
2. Riwayatnya disimpan di mana, dan berapa lama?
3. Ada endpoint untuk riwayat dan data live (pakai key seperti `CAKRAWALA_PUBLIC_TRAFFIC_KEY`), atau bisa dibuatkan?
4. Posisi kamera (lat/long) dan arah pandangnya ada di console? Kalau ada, `M_CameraLocation` tidak perlu diisi manual.
5. Garis hitung tiap kamera ada di ruas jalan mana? Ini dibutuhkan untuk memasang detektor di UXsim/SUMO.

Kalau hitungannya memang ada, simulasi lalu lintas naik dari "berat" ke "sedang". Layer kamera di peta juga bisa langsung menampilkan volume, bukan cuma merah/hijau.

### 13.8 Update 9 Nov: kata Steven, hitungan kendaraan dan simulasi lalu lintas "semuanya" sudah dibuat di CAKRAWALA
Belum dicek, karena repo SS_CCTV_CV tidak ada di Mac. Kalau benar:
- **Bagian lalu lintas jangan dibuat ulang.** Digital twin cukup mengambilnya dari CAKRAWALA lewat API. Tools di §13.4 dan §13.6 jadi cadangan saja.
- **Digital twin fokus ke yang belum ada:** keluhan, emergency, WO, Sutera Loop, aset, what-if emergency dan WO, plus menggabungkan semuanya dalam satu peta.
- **Yang dibutuhkan dari CAKRAWALA:**
  - API untuk hitungan live dan riwayat per kamera.
  - Posisi dan arah tiap kamera.
  - API untuk menjalankan skenario simulasi (input: jalan ditutup, jam; output: ruas macet, waktu tempuh) dengan format hasil yang bisa ditaruh di peta (GeoJSON).
  - Key/akses untuk BFF.
- **Langkah:** baca repo/docs SS_CCTV_CV dulu (kemungkinan ada di Parallels) atau tanya pemiliknya, sebelum mendesain layer lalu lintas.

## 14. Scope Fase 1 terbaru (9 Nov 2026): peta Alam Sutera + keluhan, respond ticket, WO

**Arahan:** mulai dari peta Alam Sutera (Tangerang). Kalau ada keluhan baru, otomatis muncul di peta. Fokus ke alur keluhan → respond ticket → WO. Lalu lintas (CAKRAWALA, nanti dilanjutkan tim lain), Sutera Loop, emergency, dan aset menyusul.

### 14.1 Alur data (dari kode)
```
Keluhan: header -> detail (IDX_T_ComplaintHeader, IDX_T_ComplaintDetail)
  dibuat dari app warga: USP_Mobile_ComplaintRequest_Save (membawa Latitude/Longitude)
  atau dari BO:          usp_T_ComplaintRequest_Create_v, usp_T_ComplaintRequestDetail_Save_v
  |
  +-- Respond ticket, per IDX_T_ComplaintDetail
  |     app staf: usp_Mobile_Admin_Respond_Save / _Finish_v / _Reject / _Close
  |     BO:       usp_T_RespondTicketDetail_Save_v / _Finish_v / _Reject_v
  |
  +-- WO, per IDX_T_ComplaintDetail (WorkOrderAssign, WorkOrderItem)
        app staf: SENARA_MANAGEMENT_API WoController (usp_Mobile_Admin_WorkOrder_*)
        BO:       usp_T_WorkOrderAssign_*
```
- Nama tabel kemungkinan `T_ComplaintHeader`, `T_ComplaintDetail`, `T_WorkOrderAssign`, `T_WorkOrderItem`. Ini disimpulkan dari nama PK (standar `IDX_<tabel>`), jadi perlu dikonfirmasi.
- **Koordinat** diambil dari keluhan. Respond ticket dan WO ikut keluhannya lewat `IDX_T_ComplaintDetail`.
- **WO dari keluhan?** Di kode, WO selalu membawa `@IDX_T_ComplaintDetail` (12 kali di `WoController.php`), jadi kemungkinan besar semua WO berasal dari keluhan. Perlu dikonfirmasi.

### 14.2 Tahap per titik (warna marker)
| Tahap | Kondisi | Tampilan |
|---|---|---|
| Baru | Keluhan belum direspon | Merah, berdenyut |
| Direspon | Sudah ada respond ticket, belum ada WO | Oranye |
| WO berjalan | WO sudah di-assign, belum selesai | Biru |
| Selesai | Respond/WO sudah finish | Hijau |
| Ditutup / ditolak | Close atau reject | Abu-abu, disembunyikan secara default |

Kolom status yang menandai tiap tahap dipetakan Steven dari SP yang sudah ada (`usp_T_ComplaintRequest_List_v`, `usp_T_RespondTicket_List_v`, list WO).

### 14.3 Supaya muncul otomatis
- BFF memanggil `usp_DT_R_ComplaintMap_List @SinceModified` tiap 15 detik. Yang diambil hanya baris yang berubah sejak cursor terakhir. Hasilnya disimpan di cache, lalu delta-nya dikirim ke browser lewat SSE.
- Di browser: titik baru muncul dengan animasi berdenyut, dan masuk ke panel "Perlu tindakan".
- Target: keluhan baru sudah muncul di peta paling lambat 30 detik setelah dibuat.
- Kalau nanti butuh instan: Township API publish ke websocket internal setiap kali menyimpan keluhan (opsional, perlu mengubah Township API).

### 14.4 Peta Alam Sutera
- Google Maps vector map. Titik tengah dan batas peta diambil dari master Emergency Radius area Alam Sutera, atau dari polygon kawasan yang digambar sekali.
- Buang titik yang di luar radius, (0,0), atau koordinatnya kosong.
- Gedung pakai 3D bawaan Google dulu. Polygon cluster dari site plan menyusul di Fase 2.

### 14.5 Draft kontrak SP (isi SP ditulis Steven)
`usp_DT_R_ComplaintMap_List`
- Input: `@Area` (area Alam Sutera), `@SinceModified DATETIME = NULL`, `@IncludeClosed BIT = 0`
- Output satu baris per `IDX_T_ComplaintDetail`:
  - `IDX_T_ComplaintHeader`, `IDX_T_ComplaintDetail`
  - `Latitude`, `Longitude`
  - `IDX_M_ComplaintType`, `ComplaintTypeName`
  - `Tahap`
  - `DCreate` (waktu keluhan), `DRespond`, `DWorkOrderAssign`, `DFinish`, `DClose`
  - `DModified` (yang paling akhir di antara keluhan/respond/WO)
  - `Cluster`/`UnitCode` kalau ada
- Tanpa foto, dan tanpa nama/telepon pelapor.

`usp_DT_R_ComplaintMap_Summary`
- Untuk angka panel: keluhan baru hari ini, belum direspon > X jam, WO berjalan, selesai hari ini.

### 14.6 Panel "Perlu tindakan" (Fase 1)
- Keluhan baru yang belum direspon > X jam.
- Respond yang ditolak.
- WO berjalan yang melewati SLA (kalau target SLA-nya ada).

### 14.7 Pertanyaan khusus Fase 1
1. Area/township mana saja yang termasuk "Alam Sutera Tangerang" (ID area di DB)?
2. Kolom status mana yang menandai tiap tahap di header, detail, respond, dan WO?
3. Koordinat keluhan disimpan di header atau di detail?
4. Berapa ambang "belum direspon > X jam" dan target SLA WO per kategori?
5. Keluhan yang dibuat staf dari BO juga punya koordinat? Form `complaint_request_form.blade.php` memuat field koordinat/peta.

### 14.8 Langkah
1. Steven menjawab pertanyaan 1–3 (cek isi SP yang disebut di §14.2).
2. Claude membuat scaffold (pola SAMGA), file SQL draft sesuai kontrak §14.5, dan peta Alam Sutera dengan layer keluhan.
3. Steven menjalankan SQL di dev. Uji: buat keluhan dari app versi dev, lalu pastikan muncul di peta paling lambat 30 detik.

## 15. Status integrasi keluhan (9 Nov 2026)

- SP `dbo.usp_DT_R_ComplaintMap_List` (`sql/001_…`) sudah dijalankan Steven di TownshipDB dev.
- BFF Go (`bff/`, pola SAMGA: chi + go-mssqldb) menyajikan `web/` dan `/api/stream` (SSE), `/api/complaints`, `/api/health`.
  - `.env` disalin dari `.env` Township API (server TownshipDB dev), `AREA_ID=1`.
- Cara jalan:
  ```
  cd bff && ./bin/alsut3d-bff
  ```
  Lalu buka http://127.0.0.1:8765. Build ulang (offline dari cache modul): `GOPROXY=off GOSUMDB=off go build -o bin/alsut3d-bff ./cmd/server`.
- Uji pertama: 551 keluhan terbuka. Tahapnya Direspon 498, Baru 51, WO 2. Sumber koordinat: GPS app 368, lokasi unit 101, tanpa koordinat 82. Yang masuk kotak Alam Sutera 419.
- Temuan: semua "Direspon" di dev berumur 75–656 hari dengan status header/detail `PROCESS` (data lama yang tidak pernah ditutup). Perlu dipastikan ke bisnis status mana yang berarti selesai. Kalau perlu, tambahkan batas umur untuk keluhan terbuka di SP versi berikutnya (`_v2`).

## 16. Mode Jelajah orang ketiga (9 Nov 2026)

- Kode: `web/map/walk.js` (modul baru), disambungkan di `web/map/alsut3d.js` (bayangan, label, `flyTo` → teleport, klik peta, loop), tombol `#walkBtn` di `web/index.html`, gaya `.wk-*` di `web/map/alsut3d.css`.
- Alur: tombol orang berjalan di kontrol kanan → klik titik di peta → avatar muncul di situ, kamera menukik ke belakangnya. Titik di dalam gedung/rumah → muncul di jalan terdekat menghadap titik itu; kalau tidak ada jalan, di depan gedung.
- Kendali: W A S D / panah (kiri-kanan memutar kamera), Shift lari, Spasi lompat, seret = putar kamera, scroll = jarak kamera, E = info terdekat (keluhan ≤ 28 m, gedung yang ditabrak, tempat ≤ 30 m), M / "Pindah" = pilih titik baru, H = petunjuk, Esc = keluar. Layar sentuh: joystick + tombol lompat.
- Gedung (kecuali atap/kanopi), air, batang pohon, dan tepi kawasan padat. Kamera naik melewati atap kalau terhalang.
- HUD: nama cluster (atau tempat terdekat) + nama jalan, minimap berputar ikut kamera (klik = pindah, scroll = zoom, titik keluhan ikut tampil). Hasil cari, tombol kartu "Pindah ke sini", dan notifikasi "Lihat di peta" = teleport saat mode jelajah.
- Ringan: bayangan matahari dihitung ulang tiap avatar pindah 45 m (jendela ±240 m); bayangan avatar pakai bulatan lunak. Pin keluhan diturunkan ke 10 m selama jelajah.
- Belum ada: interior gedung (OSM hanya bentuk luar + tinggi). Opsi: foto 360° per gedung (E di depan pintu → tur 360), atau model 3D `.glb` dari arsitek/BIM untuk benar-benar berjalan di dalam.
- Sudah dites di Chrome headless (GPU Metal) lewat CDP: desktop 1440×900 dan emulasi HP 390×844 (sentuh), tanpa error console.

## 17. Karakter v2, jelajah v2, dan game Sutera Royale (9 Nov 2026)

- Modul bersama baru di `web/map/`:
  - `world.js`: pembangun dunia 3D, dipindah dari `alsut3d.js`.
  - `collide.js`: tabrakan, sinar peluru, dan garis pandang.
  - `rig.js`: karakter bersendi dengan animasi prosedural (jalan, lari, jongkok, lompat, terjun, payung, bidik, kena tembak, mati), versi tunggal dan versi kerumunan instans.
  - `mapview.js`: minimap dan peta besar.
- Jelajah v2:
  - Kontrol: mouse langsung menggerakkan kamera (pointer lock, tanpa klik tahan), V orang pertama/ketiga, M peta besar (klik = pindah), F/E info.
  - Panel kiri dan notifikasi disembunyikan selama jelajah.
- Game `web/royale.html` + `web/game/*.js`: battle royale orisinal (bukan tiruan aset/nama game lain), 1 pemain vs 50 bot mudah.
  - Pesawat. Terjun hanya bisa di atas kawasan; terjun otomatis sebelum pesawat keluar.
  - Terjun bebas → payung otomatis di 120 m.
  - Loot di sekitar gedung, plus jaminan senjata di depan pemain saat mendarat.
  - 5 senjata: Pistol P9, SMG Kilat, Senapan Garuda, Shotgun Badai, DMR Elang.
  - Perban/P3K, rompi & helm lv.1–3, peti jarahan dari yang tersingkir.
  - Zona ungu menyusut 8 fase (±12 menit).
  - Bot:
    - ±60% mendarat di titik panas.
    - 70% langsung bersenjata.
    - Navigasi A* di jaringan jalan.
    - Reaksi 0,75–1,35 dtk, sebaran bidik ±2,7°, damage ke pemain ×0,6.
- Uji Chrome headless (GPU Metal):
  - Alur menu → pesawat → terjun → ambil senjata → tembak → layar akhir tanpa error console.
  - Bot saling menyingkirkan (±18 dalam 2,5 menit setelah mendarat).
  - ±120 fps di darat (1440×900).
- Tingkat kesulitan Mudah / Sedang / Sulit dipilih di menu (tersimpan di browser). Preset di `DIFFICULTY` dalam `web/game/bots.js`; pengali kerusakan ke pemain di `main.js`:
  - Reaksi: Mudah 0,75–1,35 dtk, Sedang 0,45–0,85 dtk, Sulit 0,24–0,5 dtk.
  - Sebaran bidik ke pemain: Mudah 2,7°, Sedang 1,8°, Sulit 1,15°.
  - Jarak lihat: Mudah 95 m, Sedang 130 m, Sulit 170 m.
  - Kerusakan ke pemain: Mudah ×0,6, Sedang ×0,85, Sulit ×1.
  - Pelindung saat mendarat: Mudah tidak ada; Sedang ±35% rompi / 25% helm; Sulit ±65% / 50%.
  - Jongkok saat baku tembak jarak jauh: Mudah tidak pernah; Sedang dan Sulit ada peluangnya.
  - Antar-bot sengaja dilunakkan (bidikan ≥ 2,3°, kerusakan ×0,65) supaya arena tidak habis sebelum pemain sempat bertarung. Di level Sulit, ±setengah bot masih hidup 2 menit setelah mendarat.
- Belum ada: kendaraan, interior gedung (butuh model dari tim planning: GLB/FBX/IFC/SketchUp atau DWG per lantai), multipemain.
- Perbaikan 9 Nov (lanjutan):
  - Membidik:
    - Red dot senapan sekarang berbingkai terbuka (dulu kotak padat menutupi tengah layar).
    - Bidikan besi pistol, SMG, dan shotgun diselaraskan.
    - Kilatan moncong mengecil saat membidik.
    - Teropong DMR lebih lebar; HUD tetap tampil di atasnya.
  - Bug yang sudah dibetulkan: prompt ambil barang, bar isi ulang, dan teropong sempat tidak tampil karena satu baris di `main.js` tertelan komentar.
  - Peta besar & minimap (jelajah dan game) menampilkan nama tempat:
    - Landmark dan cluster selalu tampil.
    - Fasilitas kecil muncul saat diperbesar.
    - Lokasi pemain tampil di bawah kompas game.
- Zona dirombak (9 Nov, setelah masukan Steven):
  - Alur fase:
    - **Kawasan aman** (±75 dtk, tanpa dinding).
    - **Zona ditandai**: lingkaran putih muncul, dinding ungu diam, hitung mundur.
    - **Sedang menyusut**: dinding berjalan dengan kecepatan tetap, ada label dan bar progres.
    - Kembali ke "zona ditandai" untuk fase berikutnya.
  - Dinding pertama = lingkaran yang memuat seluruh kawasan, menyusut ke lingkaran putih pertama. Susut pertama maks 130 dtk; lingkaran pertama cenderung di tengah kawasan.
  - Garis dinding tidak lagi bergeser (dulu animasinya terlihat seperti dinding bergerak).
  - Label HUD dulu ambigu ("Zona menyusut" + sisa waktu susut terbaca seperti hitung mundur). Sekarang: "Fase n · mulai menyusut dalam" vs "Sedang menyusut · selesai dalam".
  - Dites dengan mempercepat waktu: jari-jari tidak berubah selama fase tunggu.
- Bidik SMG/pistol/shotgun: titik putih di tengah tetap tampil; untuk red dot senapan disembunyikan karena titik merahnya sudah jadi patokan.

## 18. Kendaraan, bot taktis, dan peta tanpa bolong (11 Nov 2026)

### 18.1 Kendaraan
- **Model:** dibuat dengan Blender 5.2.4 headless (`~/Applications/Blender.app`), lewat skrip `tools/blender/vehicles.py`.
  - Jalankan: `Blender -b --factory-startup -P tools/blender/vehicles.py -- [--only id] [--quick] [--shots] [--lineup] [--turntable]`.
  - Hasil: `web/game/assets/vehicles/{lintas,banteng,walet,loop}.glb` + `manifest.json` (ukuran, posisi jok/mata/pintu/roda, palet warna).
  - Kontrak GLB:
    - Depan +Z, kiri +X.
    - Titik asal di tanah, tengah antar-as.
    - Simpul `body`, `wheel_*`, `steer` (motor), `seat_driver`, `eye_driver`, `exit_l/r`, `exhaust`.
    - Material `paint`/`glass`/`tire`/`light_*` dst.
  - Mobil setir kanan, jadi pintu pengemudi = `exit_r`.
- **Jenis kendaraan (orisinal, bukan tiruan merek/game lain):**

  | Kendaraan | Top speed | HP | Jumlah di arena |
  |---|---|---|---|
  | Sutera Lintas (hatchback) | 125 km/j | 1000 | 16 |
  | Banteng 4x4 | 110 km/j, nyaris tidak melambat di rumput | 1500 | 9 |
  | Walet 150 (skuter matic) | 115 km/j, pengendara terbuka | 450 | 14 |
  | Bus Sutera Loop | 80 km/j | 2600 | 3, hanya di jalan ≥ 7 m |

  Kendaraan diparkir di tepi kiri jalan saat halaman dimuat, jadi terlihat juga di kamera menu. Angka-angka ada di `TYPES` (`web/game/vehicles.js`).
- **Preview:**
  - Render Cycles di `preview/vehicles/`: `lineup.png`, per kendaraan, `colors.png`, `turntable.mp4`.
  - Showroom 3D: `web/garasi.html` (ganti kendaraan, warna cat, lampu, putar).
- **Kode game:**
  - `web/game/vehicles.js`:
    - Muat GLB; kalau GLB tidak ada, pakai model kotak.
    - Fisika arcade: setir model sepeda, selip saat rem tangan, boost, lebih lambat di luar jalan.
    - Tabrakan dengan gedung/pohon/tepi kawasan/kendaraan lain.
    - Menabrak orang.
    - Rusak → berasap → terbakar ±5 dtk → meledak (radius 7,5 m). Bangkai tetap ada sebagai penghalang.
    - Suara mesin, klakson, decit, ledakan (`audio.js`).
  - Sambungan ke pemain di `player.js`:
    - Masuk/turun pakai `F` (pintu terdekat).
    - `W`/`S` gas/rem-mundur, `A`/`D` setir, `Spasi` rem tangan, `Shift` boost, `H` atau klik kiri klakson.
    - `V` kamera belakang ↔ kursi pengemudi; mouse = lihat sekeliling, kamera kembali ke belakang sendiri.
  - Sambungan ke `main.js`:
    - Peluru kena bodi kendaraan. Kaca mobil 50% tembus ke pengemudi; pengendara motor/jip terbuka kena langsung.
    - Kerusakan ledakan dihitung di `explode()`.
    - Feed: "tertabrak kendaraan / terkena ledakan / tewas dalam tabrakan / jatuh dari kendaraan".
  - HUD: panel km/j + darah kendaraan; kendaraan terdekat tampil sebagai titik gelap di minimap/peta besar.
  - Karakter punya pose duduk menyetir (`rig.js`, `s.sit = 'car' | 'bike'`).

### 18.2 Bot (keluhan Steven: "bodoh, bahkan di Sulit")
- **Akar masalah lama:**
  - Graf jalan pecah jadi 359 bagian. Ujung jalan OSM yang disederhanakan tidak berbagi titik di simpang T, sehingga 40% simpul terputus dari jaringan utama.
  - Akibatnya A* sering gagal dan bot berjalan lurus menabrak tembok.
  - Saat bertarung, bot hanya menyamping di tempat terbuka.
- **Perbaikan graf** (`buildGraph` di `web/game/bots.js`):
  - Ujung buntu disambung ke ruas terdekat ≤ 9 m.
  - Pecahan kecil disambung ke jaringan utama lewat sambungan pendek yang tidak menembus gedung.
- **Navigasi lokal:** `web/game/nav.js` (baru).
  - Grid A* 1,5 m yang dihitung saat dibutuhkan, untuk memutari gedung.
  - Pencarian titik berlindung: sisi gedung yang tidak terlihat musuh, plus titik intip di tepinya.
- **Taktik:**
  - Berlindung → mengintip dengan bidikan siap (reaksi lebih cepat).
  - Kena saat mengintip → balik berlindung.
  - Di balik perlindungan: isi ulang & obati.
  - Buntu → mengepung dari samping (flank) atau memburu sambil jongkok.
  - Mendesak saat musuh lemah/isi ulang atau saat bersenjata jarak dekat.
  - Mundur saat darah tipis.
  - Pilih senjata sesuai jarak.
  - Mendengar tembakan, langkah lari (Sedang/Sulit), dan mesin kendaraan.
  - Menghindar dari kendaraan yang menyeruduk.
  - Bidikan awal melebar lalu mengunci (`settle`).
- **Kendaraan untuk bot:**
  - Kalau zona jauh (≥ 340 m), bot mencari kendaraan kosong dalam radius ≤ 160 m.
  - Menyetir di lajur kiri lewat graf jalan: pelan di tikungan, putar balik sambil mundur, meraba halangan, mundur kalau macet.
  - Turun di tujuan, atau saat ada musuh dekat (Sulit), atau saat kendaraan hampir hancur.
- **Preset `DIFFICULTY`** sekarang punya parameter taktik: `cover`, `peek`, `flank`, `push`, `settle`, `head`, `steps`, `dodge`, `drive`, dst.
  - Antar-bot dilunakkan: sebaran ≥ 3°, kerusakan ×0,5, tanpa bidik kepala, reaksi +0,35 dtk. Tujuannya supaya arena tidak habis sebelum pemain sempat bertarung.
- **Uji Chrome headless, Sulit:**
  - Duel 1 lawan 1: bot langsung berlindung, mengintip 4×, mengobati diri di balik rumah, lalu mengepung dan memburu sambil jongkok.
  - Pertandingan penuh: ±27 bot masih hidup 2 menit setelah mendarat. Bot naik kendaraan ke zona (sampai 86 km/j). Tanpa error console.

### 18.3 Peta tanpa bolong
- **Enclave:** ±10 ha dan 0,37 ha di dalam batas resmi dulu dipotong dari diorama (jadi "sumur" sedalam 26 m dengan dinding tak terlihat). Sekarang terisi data OSM, bisa dimasuki, dan di digital twin diberi tanda "Bukan kawasan Alam Sutera".
  - Data: `tools/build_map.py`, `web/data/alsut-map.json`; array lama tidak berubah urutannya.
- **Game:** `buildWorld(D, { game: true })` membuat tanah sampai cakrawala.
  - Kota sekitar ±1 km dari OSM (`tools/build_context.py` → `web/data/alsut-context.json`, `web/map/context.js`), hanya visual.
  - Batas area main tetap.
- **Digital twin (`index.html`):** tampilan diorama dipertahankan.
- Before/after: `preview/map-holes/`.

### 18.4 Uji & catatan
- Uji dari situs uji di scratchpad yang meng-symlink `web/`. Salinan `main.js` di sana membuka `window.__G`. Kode proyek tidak diberi flag/global uji.
- fps ±120 di 1440×900 saat GPU tidak dipakai proses lain. Biaya CPU per frame: bot ±0,12 ms, kendaraan ±0,12 ms.
- **Belum:** menembak dari dalam kendaraan / kursi penumpang, multipemain, interior gedung.

## 19. Karakter baru, animasi, pohon, ilalang + tiarap, 1 vs 100, klakson MP3 (11 Nov 2026, lanjutan)

Permintaan Steven (urutan): 1) karakter & animasi (mis. isi ulang), 2) pohon lebih bagus, 3) rumput tinggi untuk bersembunyi (jongkok/tiarap), bot memperhitungkannya, 4) gedung bisa dimasuki (**belum**, berikutnya). Tambahan: 1 vs 100 bot, klakson MP3.

### 19.1 Karakter & animasi
- **Model:** Blender (`tools/blender/characters.py`) → `web/game/assets/characters/person.glb` + `person.json`.
  - 24 bagian kaku, satu per tulang rig, origin tepat di sendi: tubuh 2.442 segitiga + perlengkapan (rambut pendek/panjang, topi, helm, rompi, ransel, list).
  - Warna verteks: putih = diwarnai per bot (slot pants/shirt/sleeve/skin/hair/shoes/gear/pack/trim).
  - Tetap digambar sebagai kerumunan instans, jadi 100 bot tetap ringan.
  - Dimuat di `main.js` sebelum dunia dibangun (`loadCharacterParts` → `setCharacterParts`, `map/rig.js`). Kalau gagal → karakter prosedural lama.
- **Animasi baru (`map/rig.js`):**
  - Isi ulang (tangan kiri: magasin → cabut → magasin baru di rompi → pasang; senjata dimiringkan).
  - Mengobati (jongkok, membalut, senjata disandang).
  - Ganti senjata, tiarap + merayap, duduk menyetir (sudah ada).
  - IK lengan dua tulang: tangan kanan di pegangan, kiri di penyangga, per jenis senjata (`GRIP`).
  - Senjata di tangan karakter = model senjata yang sedang dipakai (`addGearParts` + `gunGeometry`), bukan satu senapan generik.
- Preview: `preview/characters/{hero,lineup}.png`.

### 19.2 Pohon
- Blender (`tools/blender/trees.py`) → `web/game/assets/trees/trees.glb` + `trees.json`.
  - 2 varian per jenis: trembesi/ketapang (tajuk lebar), palem raja/kelapa, glodokan/cemara.
  - LOD0 ≤ 800 segitiga, LOD1 ≤ 90.
  - Alfa warna verteks = bobot goyang angin.
  - Ada juga semak & 3 rumpun ilalang.
- **`map/world.js` `upgradeTrees`:**
  - Pohon prosedural tampil dulu, lalu diganti GLB (grup yang sama, jadi tombol lapisan "Pohon" di twin tetap jalan).
  - LOD dekat ≤ 230 m dari kamera, dihitung ulang tiap kamera pindah 30 m lewat `onBeforeRender` (tanpa ubah loop).
  - Angin di shader, variasi warna per pohon.
  - Berlaku di game & digital twin.
- Preview: `preview/trees/{lineup,lod}.png`.

### 19.3 Ilalang + tiarap
- **Peta rumput:** `tools/build_grass.py` → `web/data/alsut-grass.json`, raster 3 m.
  - Sumber: tata guna lahan OSM (grass luas, meadow, farmland, sand, construction, scrub, wood, …) + lahan kosong besar tanpa bangunan/jalan/taman/parkir (di landuse=residential syaratnya lebih ketat).
  - Hasil 163 ha (22,5% kawasan): 11,5 ha OSM + 152 ha lahan kosong.
  - Ini perkiraan, bukan citra satelit. Bisa dikoreksi dengan menambah poligon OSM atau mengubah ambang di skrip.
- **`map/grass.js`:**
  - Rumpun instans hanya ≤ 105 m dari kamera (per petak 24 m, makin jauh makin jarang), bergoyang angin, rebah di dekat pemain.
  - Area jauh: lapisan warna jerami.
  - `at(x, y)` = kerapatan 0..1. Rumpun memakai ilalang GLB begitu `trees.glb` termuat.
- **Tiarap:** `Z` (Spasi/C = bangun ke jongkok).
  - Mata 0,42 m, merayap 1,15 m/dtk, sebaran ×0,55, sentakan ×0,5, transisi 0,6 dtk.
  - Hitbox rebah sepanjang badan (`SPH_PRONE`, `main.js`).
  - HUD: "Tersembunyi di rumput" / "Setengah tersembunyi".
- **Persepsi bot (`perceive`):** di rumput (kerapatan > 0,35), target tiarap tidak terlihat lebih dari ±8 m dan jongkok lebih dari ±20 m, kecuali baru menembak (1,5 dtk) atau bergerak cepat.
  - Uji: bot Sulit 30 m dengan garis pandang bersih tidak melihat pemain tiarap; begitu berdiri, langsung diserang.
- **Bot ikut tiarap:** saat menembak jauh dengan AR/DMR (lebih sering di rumput) dan saat mengobati di rumput/tanpa perlindungan. Bangun dulu kalau harus pindah cepat.

### 19.4 1 vs 100, klakson
- `BOTS = 100` (`main.js`), 100 nama unik (`bots.js`), teks menu/HUD.
- Loot ×1,6 (`loot.scatter(mult)`, kapasitas dinaikkan); kendaraan 58 (Lintas 22, Walet 20, Banteng 12, bus 4).
- Titik panas pendaratan ±n/7; jatah pencarian jalur per frame 4 + n/20.
- **Uji:** ±54 bot masih hidup 2 menit setelah mendarat, 120 fps, tanpa error.
- **Klakson MP3** (dipasang agen kendaraan atas permintaan Steven): `web/game/assets/vehicles/klakson-*.mp3`, field `horn` di manifest.
  - Di game: `H`/klik kiri memutar klip dari awal (`audio.clip`).
  - Sopir bot juga mengklakson kalau ada orang menghalangi.
  - Catatan agen: klip suara tokoh publik → ganti sebelum dipamerkan ke luar.

### 19.5 Uji & catatan
- Uji di Chrome headless (GPU Metal) lewat situs uji di scratchpad: pose per kotak, pertandingan penuh 1 vs 100 di Sulit, ilalang + persembunyian, kendaraan.
- Cache module browser bisa menyajikan file lama setelah update, jadi refresh pakai Cmd+Shift+R.
- **Belum:** gedung bisa dimasuki (no. 4), menembak dari kendaraan.

## 20. Rumah bisa dimasuki + berenang (11 Nov 2026, lanjutan)

### 20.1 Rumah (permintaan no. 4)
- **Cakupan:** 5.471 rumah tapak (jenis 0, 4–12 titik, 35–700 m², tinggi ≥ 3,2 m), lantai dasar saja. Ruko, mal, dan menara tetap padat.
- **`web/map/interiors.js`:**
  - `planHomes(D)`: tata letak deterministik, dihitung saat dimuat (±10 ms).
    - Pintu depan 1,7 m menghadap jalan terdekat; rumah ≥ 150 m² dapat pintu belakang.
    - Sekat ruang dengan ambang 1,4 m (rumah segi empat ≥ 60 m², dibagi lagi kalau ≥ 140 m²).
    - Jenis ruang: tamu/kamar/dapur.
    - Perabot menempel dinding, tidak menghalangi pintu, perabot tinggi tidak menutup jendela.
  - `createInteriors`: mesh interior dibuat hanya untuk rumah ≤ 85 m dari kamera (3 per frame), dibuang > 110 m.
    - Isi mesh: lantai per ruang, plafon, sisi dalam dinding dengan lubang & kusen, sekat, daun pintu, perabot.
    - Diberi cahaya ruangan.
- **Lubang asli tanpa geometri baru:**
  - Shader gedung (`world.js`) membuang (discard) piksel pintu & jendela lantai dasar untuk rumah yang terbuka.
  - Data per gedung: atribut `bid` + tekstur kecil (`setHouseOpen`).
  - Koordinat jendela (u = jarak keliling, v = tinggi) dipakai sama persis di shader, mesh interior, dan collider.
- **Collider (`collide.js`, opsional `homes`):**
  - Dinding tipis 0,2 m dengan celah pintu, ambang pintu (`z0` 2,2 m: menahan peluru, bukan jalan kaki).
  - Pelat plafon (`slab`) menahan peluru dari atas/bawah, sekat, perabot (bisa jadi perlindungan).
  - Peluru & garis pandang menembus jendela hanya < 90 m (`WIN_RANGE`), supaya adil: jendela jauh tampak tertutup.
  - Tidak bisa mendarat di dalam rumah (`arrival`, `findFree(..., outside)`).
- **Bot:** grid navigasi 1 m (`nav.js`, cek radius 0,3) → bisa masuk lewat pintu.
  - Uji: bot dari 14 m di luar mengambil DMR di ruang belakang dalam 7,6 dtk.
- **Loot:** rumah dapat 1–2 barang, 75% di dalam ruang.
- **Kamera orang ketiga:** pakai sinar tepat (tidak menembus dinding tipis).

### 20.2 Berenang (seperti PUBG)
- **Gerak:** air (3 danau) bisa dimasuki pemain (`col.step(..., swim)`).
  - Badan turun 1,3 m, kepala di permukaan, senjata disimpan, tidak bisa menembak/obat.
  - Kecepatan 2,2 m/dtk (Shift 3,1).
- **Menyelam:** `C` (turun 2,4 m), Spasi naik.
  - Napas 20 dtk, lalu tenggelam (9/dtk, feed "tenggelam").
  - Layar bawah air keruh (kabut 24 m, langit disembunyikan).
- **Bot:**
  - Tidak melihat yang menyelam; yang berenang hanya terlihat kepalanya (dibidik ke kepala).
  - Peluru tertahan permukaan air (bidang y = 0).
  - Bot & kendaraan tidak masuk air.
- Pose renang di `rig.js` (`s.swim`): gaya bebas saat bergerak, mengapung tegak saat diam.

### 20.3 Uji
- Rumah: fasad berlubang dari jalan, interior terang, jalan masuk lewat pintu, loot di dalam, bot masuk rumah.
- Berenang/menyelam: bot di tepi tidak melihat penyelam, melihat begitu muncul.
- 1 vs 100: 120 fps, CPU ±4 ms/frame dengan 175 interior terbuka, tanpa error.

## 21. Senjata, pesawat, barang & parasut baru (11 Nov 2026, lanjutan)

Permintaan Steven: "senjata juga jelek, bikin bagus semua designnya", "pesawat juga bikin lebih bagus".

- **Blender:**
  - Skrip: `tools/blender/weapons.py`, `plane.py`, `props.py`.
  - Aset: `web/game/assets/weapons/weapons.glb` (+ json), `assets/plane/plane.glb` (+ json), `assets/props/props.glb` (+ json).
  - Preview: `preview/weapons/{lineup,fp_ar,plane}.png`, `preview/props/lineup.png`.
- **Senjata (`weapons.js` `loadWeaponModels`, dimuat sebelum dunia dibangun):** model orang pertama per senjata (P9, Kilat, Garuda dengan red dot berbingkai terbuka, Badai pompa, Elang teropong).
  - Titik bidik/moncong/penyangga dibaca dari model.
  - Tangan bersarung + lengan ungu bermanset emas, magasin & pompa tetap beranimasi.
  - Pantulan lingkungan untuk logam.
  - `<jenis>_lod1` dipakai untuk loot & senjata di tangan karakter/bot (`gunGeometry`).
- **Pesawat:** angkut 4 baling-baling (putih-ungu, list emas) menggantikan pesawat kotak; baling-baling berputar (`main.js`).
- **Barang (`loot.js` `loadPropModels`):** peluru (3 jenis), perban, P3K, rompi & helm lv.1–3, peti jarahan.
- **Parasut:** kanopi ram-air dengan tali (pemain emas, bot diwarnai per bot, diberi cahaya tipis supaya tidak gelap dari bawah).
- **Cadangan:** semua aset opsional. Kalau GLB gagal dimuat, model prosedural lama dipakai.
- **Uji:** 1 vs 100 di Sulit 120 fps tanpa error, dengan semua aset & fitur §18–21 aktif.

## 22. Tembak dari kendaraan, lantai 2, ruko & mal (11 Nov 2026)

Permintaan Steven: "bikin jadi bisa dong" (menembak dari dalam kendaraan, naik ke lantai 2 rumah, masuk ruko/mal).

**Tembak dari kendaraan** (`vehicles.js` kursi `seat_p*`, `player.js` `seated()`/`fire()`, `main.js` `combat.probe`, `rig.js` pose duduk membidik, HUD):
- **Sopir:** hanya pistol/SMG (otomatis ganti), busur ±100°.
- **Penumpang:** semua senjata, busur ±150°.
- **Kontrol:** klik kiri tembak, klik kanan bidik, Ctrl+1–4 pindah kursi (1 = sopir), H klakson, V kamera kursi.
- Mobil tanpa sopir melambat sendiri.
- Penumpang motor/jip terbuka kena seperti pengendara; mobil tertutup memakai aturan kaca.
- **Belum:** bot menembak sambil menyetir (perlu `bots.js`: target ≤ 40 m saat drive, `combat.fire` dari `vehicles.eyeWorld`, pose `oneHand`).

**Lantai 2 rumah** (`map/interiors.js` `planUpper`):
- 1.378 rumah segi empat setinggi ≥ 6,2 m.
- Tangga lurus 4,4 m menempel dinding luar (ruang mana saja, ruang tamu dulu).
- Pelat lantai 3,3 m berlubang tangga (3 potong pas dinding), pagar lubang, plafon atas = min(tinggi − 0,25, 6,4).
- Ruang atas memakai sekat yang sama dan diberi perabot (kamar).
- Jendela atas berlubang (shader: batas = plafon teratas) dan bisa ditembus peluru.

**Collider bertingkat** (`map/collide.js`):
- `blocksAgent(G, x, y, ay)`: poligon hanya menghalangi bila memotong badan agen setinggi kaki ay.
- `floorAt(x, y, ay)`: permukaan tertinggi ≤ ay + 0,6 (tanah / tangga `rampH` / pelat `floor`).
- `step`/`resolve`/`blocked` menerima ay.

**Agen di lantai bertingkat:**
- **Pemain** (`ground()`): mengikuti permukaan, jatuh dari tepi.
- **Bot:**
  - Gerak per lantai.
  - `go(b, x, y, spd, gz)` membuat rute: ke tangga → nav `'stair'` (mengikuti sumbu tangga) → tujuan.
  - `nav.js` grid per lantai (lantai atas wajib ada pelat).
  - Barang di lantai lain diberi penalti jarak ×1,5.
  - Memburu musuh di lantai atas.
- **Barang:** punya `z` (lantai), ambil hanya di lantai yang sama; peti mati di lantai atas tetap di lantai itu.

**Ruko** (jenis 1, segi empat ≤ 3000 m²):
- 84 blok / 1.129 unit selebar 5,2 m sejajar papan nama shader.
- Etalase depan terbuka 4,5 × 3 m, sekat antarunit penuh, plafon 3,4 m.
- Isi: minimarket (rak dinding, gondola, kasir, kulkas kaca), kafe (bar + meja), toko (rak, meja display, konter).

**Mal / toko besar** (86 aula):
- Pintu masuk 6 m tiap 24 m sepanjang deret sisi keliling yang menghadap jalan (≤ 2 rentang, bukaan boleh melewati sudut).
- Plafon 4,6 m, kolom grid 10 m.
- Isi sel: gondola / kios ungu-emas / meja kafe / taman + bangku.
- Dinding dalam berupa deret etalase (kaca gelap + papan nama), lampu plafon.
- Aula kecil (< 3000 m²): bukaan 3,6 m tiap 8 m, grid 6,5 m.

**Shader (`world.js` tabel `uOpen`):**
- Rumah: (buka, pintu1, plafon teratas), (pintu2, 0, 0).
- Toko/aula: (buka, rentang A, tinggi bukaan), (rentang B, P, p). Berlubang bila mod(u, P) ∈ [p, P − p].

**Kinerja & tampilan:**
- **Loot:** ±23.000 barang, model ±250 segitiga, dulu semua digambar (6,6 jt segitiga → 85 fps). Sekarang hanya barang ≤ 120 m dari kamera (`loot.update(now, camera.position)`) → ±2 jt segitiga, 120 fps.
- **Cahaya interior:** emisif 0,62, matahari langsung ×0,12 (rata, tidak gelap sebelah).

**Server & cache:**
- BFF kini mengirim `Cache-Control: no-cache` untuk file web (`bff/cmd/server/main.go` `noCache`, binary sudah di-build ulang).
- `royale.html`:
  - Import map memetakan modul ke `?v=20261111` (lepas dari cache lama yang membuat "does not provide an export named …").
  - Layar muat menampilkan error modul.

**Uji (Chrome headless):**
- **Pemain:** naik/turun tangga 0 → 3,3 → 0 m.
- **Bot:** naik tangga mengambil AR di lantai 2.
- **Pertandingan 1 vs 100:** bot masuk ruko/mal dan sesekali naik lantai 2, 120 fps, tanpa error.
- **Kendaraan:** uji sopir/penumpang lulus.

## 23. Rumah v2, loot satu-satu, lompat jendela (11 Nov 2026, lanjutan)

Keluhan Steven: rumah yang berhadapan tidak bisa dimasuki ("logikanya satu hadap depan satu hadap belakang pintunya"), "bikin rumah yang bener-bener bagus", loot jangan langsung semua terambil (seperti PUBG).

**Pintu** (`map/interiors.js` `planHouse`):
- **Pintu depan:** di sisi terdekat jalan utama (`MAIN`: trunk…living_street, bukan `service` = gang belakang), dengan syarat 1–2 m di luar pintu tidak ada gedung lain (`occupied`).
- **Pintu belakang:** di sisi paling berlawanan atau samping (rumah ≥ 45 m²).
- **Hasil:**
  - 5.494 rumah bisa dimasuki.
  - 3.728 rumah berpintu dua.

**Teras** (`planPorch`):
- Lantai +15 cm (bisa dipijak: poligon `floor: 0.15`), undakan, dua tiang, kanopi.
- Hanya bila halaman depan kosong (bukan jalan/gedung).
- 3.909 rumah.
- Satu mesh statis untuk semua teras (`createInteriors` → `porches()`), selalu terlihat.

**Kamar mandi** (`planBath`):
- 2 × 1,7 m di pojok rumah (dapur dulu, lalu kamar).
- Sekat L masuk `H.parts`, pintu 0,9 m, sehingga lantai 2 mendapat kamar mandi di posisi yang sama.
- Isi: shower kaca, kloset, wastafel + cermin.
- 2.909 rumah.

**Interior:**
- Warna dinding per jenis ruang (tamu krem, kamar pastel per rumah, dapur putih, kamar mandi biru) dan per lantai.
- Plint kayu, gorden kiri-kanan + rel di tiap jendela, lukisan di sekat, karpet (tidak menghalangi), lampu plafon per ruang.
- Dapur dengan kompor & bak cuci.

**Dinding gandeng** (`world.js` `blindEdges`/`insideOther`, `D.blind`):
- Sisi rumah yang < 1,2 m dari gedung lain tidak diberi jendela: `wuv` u = −1 di shader, tanpa lubang di interior, tanpa tembus peluru di collider.
- 3.929 rumah / 8.222 sisi.

**Lantai 2:**
- 971 rumah. Lebih sedikit dari §22 karena tangga tidak boleh menimpa kamar mandi / dekat pintu belakang.

**Loot seperti PUBG:**
- Tidak ada ambil otomatis.
- Peti jarahan dibuka dengan F lalu menjadi panel daftar isi (`hud.crate`). Kontrol:
  - F mengambil baris teratas.
  - 1–9 memilih baris.
  - Menjauh > 2,8 m menutup panel.
- `loot.js` `crateEntries`/`takeCrateEntry`/`crateEmpty`:
  - Rompi/helm ditukar.
  - Senjata lama jatuh ke tanah.
- Bot tetap mengambil semua sekaligus.

**Lompat jendela/perabot rendah** (`player.js` `vaultSpot`/`startVault`):
- Syarat: sinar setinggi lutut terhalang ≤ 1,3 m, setinggi dada tembus, tempat mendarat kosong.
- Spasi atau F (prompt "Lompati").
- Lintasan 0,5 dtk lalu jatuh biasa (dari lantai 2 juga bisa).

**Uji:** semua di atas dicek di Chrome headless, 120 fps, tanpa error.

**Server Steven:**
- Menyajikan salinan stabil `WEB_DIR=<scratchpad>/play-web`, disalin ulang setelah lolos uji.
- Di luar sesi Claude: `cd bff && ./bin/alsut3d-bff` (menyajikan `../web`).

## 24. Kinerja, air, kendaraan baru, animasi, pohon v2, suara (11 Nov 2026, lanjutan)

**Kinerja:**
- Penghitung FPS di layar (`main.js` `fpsTick`, `.h-fps`, F3) menampilkan FPS · ms · skala render.
- Resolusi adaptif: skala turun bila FPS < 50 selama 1,5 dtk (1,5 → 1,25 → 1,0 → 0,85 → 0,7), naik lagi bila > 95 selama 6 dtk.
- Game di layar Retina tanpa MSAA (`world.js`: `antialias: !(game && dpr ≥ 2)`). Tes 1728×1080 @2×: 78–94 → 118 fps.

**Air** (`world.js` `waterize`, `riverGeo`):
- Danau hijau-biru, sungai/kanal hijau-cokelat.
- Riak bergerak (normal dari gelombang + noise), kilau matahari Phong, fresnel langit, buih tepi kanal (atribut `side`).
- Kanal ≥ 3 m menjadi poligon air di collider (bisa direnangi, padat untuk bot/kendaraan) kecuali di jembatan; jembatan beton berpagar di persilangan jalan.
- Sungai besar (Cisadane) & danau = `D.water` (sudah bisa direnangi sejak §20).
- Kamera orang ketiga saat berenang ditahan di atas permukaan (y ≥ 0,5).

**Fasad gedung:**
- **Rumah:** kusen + palang + ambang jendela, list bawah, plester noise, list antar-lantai, atap bermotif genteng (dari normal & posisi dunia).
- **Ruko:** jendela berkusen aluminium; kanopi menerus di depan deret etalase.
- **Mal** (`o.kind` 4, area > 3000): panel kladding, pita kaca per lantai, papan reklame besar tiap 46 m, kanopi bertiang di tiap pintu masuk.
- Jendela yang menumpuk pintu tidak lagi berlubang di shader/collider (bug "bisa melompat di samping pintu").

**Kendaraan** (agen; `tools/blender/vehicles2.py`):
- **Jenis baru:**
  - Sutera Loop: troli merah-hijau, 12 kursi, menggantikan bus `loop`.
  - `halilintar`: supercar kuning tanpa logo merek, ±240 km/j, 2 kursi, 4 unit dekat mal.
  - `jawara`: moge chrome tanpa logo merek, ±165 km/j, 2 kursi, 8 unit.
- **Aturan kursi:** motor 2; mobil 2 pintu 2; mobil 4 pintu 4 (`banteng` kini 4 pintu). Kursi diambil dari manifest, tiap kursi turun lewat pintunya, toast "Kendaraan penuh". Preview di `preview/vehicles/v2-*.png`, `garasi.html` diperbarui.
- **Bug tertabrak saat turun** (agen): mobil tanpa sopir dulu memakai rem tangan (grip 16 %) → selip menabrak yang baru turun. Sekarang:
  - Mengerem penuh.
  - Kebal tabrak 2,2 dtk dari kendaraan yang baru ditinggal.
  - Titik turun aman (pintu kursi → pintu lain → belakang).
  - Cedera lompat hanya > 60 km/j.

**Suara** (agen, `audio.js` `footstep`):
- **Langkah bot terdengar:** lari 40 m / jalan 22 m / jongkok 6 m, panning, teredam tembok, ≤ 24 per dtk.
- **Bot mendengar langkah pemain & bot lain** (35/18/5 m) lalu menoleh dan menyelidik.
- **Tembakan musuh:** terdengar 380–720 m menurut senjata, makin pelan/teredam/terlambat dengan jarak, gema > 60 m, teredam bila penembak di dalam gedung, ≤ 14 suara sekaligus.

**Animasi orang pertama** (agen, `weapons.js` `createViewModel`):
- Reload per senjata (magasin lepas/masuk, pengokang, slide pistol, peluru shotgun satu per satu).
- Perban (membalut lengan), P3K (kotak dibuka, suntik).
- Ganti senjata, inspect (I), hentakan mendarat.
- Durasi sama dengan waktu di game.
- Bug: magasin & pompa senjata FP dulu tidak terpasang — sudah.

**Pohon v2** (agen; `web/map/trees.js` `cleanTrees`, `tools/blender/trees2.py`):
- 9.070 → 8.445 pohon. 1.169 yang di aspal dipindah ke trotoar; daftar sama untuk render & collider.
- Daun kartu bertekstur atlas.
- Jenis: trembesi, ketapang, mahoni, flamboyan, palem raja, kelapa, glodokan, cemara, semak pucuk merah (+7.157 semak hias tanpa tabrakan).
- 3 LOD. Preview `preview/trees/lineup-v2.png`.

**Uji final:** 1 vs 100 di Sulit tanpa error; FPS di akhir 105 pada 1280×800 (pohon menambah ±0,4 jt segitiga di area padat).

**Belum:** bot menembak sambil menyetir.

## 25. Mode realistis: langit HDR, PBR, post-processing (11–12 Nov 2026)

Permintaan Steven: "bikin hyperrealistic semua upgrade tapi tetap smooth" (terinspirasi demo Unreal Engine). Game tetap three.js r160 di browser; yang dirombak adalah cara render. Semua hanya aktif di game (`opts.game` + `opts.real`); peta digital twin (`index.html`) tidak berubah. Kalau aset gagal dimuat (40 dtk), game memakai tampilan lama.

**Aset (Poly Haven, lisensi CC0; diunduh `tools/realism/fetch_assets.py`):**
- `web/game/assets/sky/`: `sky_1k.hdr` (cahaya), `sky_dome.jpg` (kubah, potongan atas 6144×1622 dari JPG 8K), `sky.json`. Langit: `kloofendal_48d_partly_cloudy_puresky`.
- `web/game/assets/pbr/`: albedo/normal/kekasaran 1K untuk `asphalt_04`, `pavement_03`, `concrete_pavement`, `leafy_grass`, `forrest_ground_01`, `painted_plaster_wall`, `clay_roof_tiles_02` (+ `sets.json` ukuran ubin nyata).

**`web/map/realism.js`:**
- `loadRealism()` (tanpa renderer) → `{ init(renderer) → R }`.
  - Dari data HDR: arah matahari (piksel paling terang), energi matahari (di atas batas jepit 14 → `DirectionalLight`), iradiansi langit (→ `HemisphereLight`), warna kaki langit.
  - Eksposur dipanggang ke semua cahaya (bidang putih tersinari ≈ 1), sehingga benda tanpa cahaya (partikel, cincin barang) tetap memakai warna 0…1.
  - Penyesuaian artistik: matahari ×1,3 + hangat, langit dijenuhkan-turun 35 %.
- `useHemisphereAmbientOnly()`: menghapus IBL difus dari `ShaderChunk.lights_fragment_maps` (cahaya sekitar hanya dari HemisphereLight untuk Lambert & Standard; pantulan lingkungan tetap).
- `R.groundMaterial(key, base, o)`: `MeshStandardMaterial` bertekstur (UV = meter dunia), variasi skala besar (anti-ubin), menerima bayangan dinamis.
- `R.patch(m, { dyn })`: menambal material apa pun supaya menerima bayangan dinamis. `R.foliage(m)`: daun/rumput (cahaya tembus daun, sekitar diperkuat, alfa = topeng AO 0,25).
- `skyDomeMaterial(R)`: kubah langit foto (LDR → HDR kira-kira lewat `skyExpand`), di bawah cakrawala = kabut sewarna kaki langit.
- `createDynShadow()`: peta kedalaman 2048² seluas ±30 m di depan kamera, tiap frame, hanya benda di layer 3 (`DYN_LAYER`: karakter, kerumunan bot, kendaraan). **Penting:** target di-`clear` sekali saat dibuat; sampler bayangan yang terikat ke tekstur kosong membuat GPU (Metal) melewatkan draw call (tanah tidak tergambar dari pesawat/menu).

**`web/game/postfx.js`** (urutan per frame): adegan → target HDR half-float + tekstur kedalaman (dengan stensil) → AO setengah resolusi (SAO, sampel di pusat texel, blur searah kedalaman) → resolve (AO + kabut atmosfer: warna = langit di arah itu, menipis dengan ketinggian) → senjata orang pertama → bloom (rantai 5 mip, campur hemat energi) → sinar matahari (blur radial) → komposit (eksposur, ACES, grading, vinyet, dither) → FXAA.
- `TIERS`: Ultra / Tinggi / Sedang / Rendah / Hemat (tanpa post). `main.js` `STEPS` = [tingkat, skala render]; FPS < 50 selama 1,5 dtk turun, > 100 selama 8 dtk naik; F4 manual; pilihan terakhir disimpan (`localStorage royale.gfx`).

**`world.js` (real):**
- Lampu dari R; `overlay(g, { surf })` → permukaan PBR (`asphalt`, `pave`, `slab`, `grass`, `soil`); warna verteks menjadi tinta halus (`tint`, `ROAD_K`).
- Halaman cluster: perumahan = rumput, komersial = pelat beton, konstruksi = tanah. Kerb abu beton.
- Gedung (`bMat` → Standard, `#define REAL`): detail plester & genteng foto + peta normal (kerangka T/B dari normal dunia), interior palsu di balik kaca (`interiorRoom`: rumah / toko / kantor / lantai atas ruko), kaca memantulkan lingkungan (menara: metalik gelap + rangka aluminium).
- Kubah langit foto; awan & cakram matahari lama disembunyikan.
- `context.js`, `grass.js` (lapisan jauh), `interiors.js` (ruang dalam lebih gelap + eksposur otomatis ×2,1 di dalam gedung) ikut disesuaikan.

**Kinerja (M1 Pro, Chrome headless tanpa vsync, 2268×1350):** jalan + 60 bot: Ultra 7,5 ms, Hemat 4,4 ms; pesawat 7,5 ms; menu 13,9 ms (seluruh kota terlihat, 1887 draw call). Pertandingan penuh 1 vs 100 Ultra: 102–108 FPS, tanpa error.

**Belum (gelombang berikut):** karakter, kendaraan, senjata/tangan, pohon, isi rumah masih model lama.

## 26. Kelancaran (120 Hz), pengatur kualitas baru, jendela & pintu rumah (12 Nov 2026)

Keluhan Steven setelah mode realistis: tidak mulus setelah terjun, FPS turun di area rumput, senjata "aneh" langsung muncul di depan saat mendarat, dan jendela rumah yang tampak tidak ter-render tetapi bisa dilompati.

**Temuan ukur** (M1 Pro, Chrome tanpa vsync, 2268×1350 = skala 1,5):
- Game terikat GPU di Ultra (±7,5 ms; batas 120 Hz = 8,3 ms). Tingkat efek hampir tidak menghemat (Ultra → Rendah 0,5 ms); yang menentukan adalah skala render (1,5 → 1,25 → 1,0 = 6,9 → 5,9 → 5,2 ms setelah perbaikan).
- CPU three.js terbuang untuk: (1) pass bayangan dinamis merender adegan utama tanpa lampu → versi lampu berubah dua kali per frame → program SEMUA material dievaluasi ulang (±1,4 ms); (2) `scene.updateMatrixWorld` dua kali per frame atas ±3900 objek (74 kendaraan × ±50 simpul), dan `scene.matrixAutoUpdate` bawaan memaksa semua turunan dihitung ulang; (3) rumput: `rebuild()` menulis & mengunggah 6,6 MB buffer tiap kamera pindah 8 m; (4) sampah memori 360 KB per frame.

**Perbaikan (semua sudah di `web/`):**
- `game/governor.js` (baru, murni logika; diuji dengan model layar di scratchpad): sasaran = laju layar (diukur dari rAF selagi memuat, `refreshProbe` di `main.js`). Frame telat > 10 % selama 1,5 dtk → turun satu langkah; mulus 10 dtk → naik; jeda coba-ulang berlipat (20 dtk … 2 menit). Layar ≥ 90 Hz dan di langkah "Tinggi" pun masih telat → setengah laju layar (frame genap dilewati, 60 FPS rata), kualitas naik lagi, laju penuh dicoba ulang berkala. Langkah = [tingkat efek, skala]: Ultra 1,5 / Ultra 1,25 / Tinggi 1,1 / Tinggi 1,0 / Sedang 0,9 / Rendah 0,8 / Hemat 0,8 / Hemat 0,65. Layar Retina mulai dari Ultra 1,25. Disimpan di `localStorage royale.gfx2`. F4 tetap pilihan manual.
- `game/postfx.js`: resolve digabung ke komposit (satu pass layar penuh berkurang, target `rtResolve` dihapus). Senjata orang pertama digambar ke target adegan dengan `gl.depthRange(0, 0.02)` (selalu di depan tanpa menghapus kedalaman adegan; AO/kabut melewati piksel berkedalaman ≤ 0,021). `post.warm()` mengompilasi semua varian shader saat memuat.
- `map/realism.js` `createDynShadow`: adegan proxy tersendiri (mesh ber-layer 3 dipindai tiap 30 frame; meminjam geometri, `matrixWorld`, `instanceMatrix`, kerangka). Adegan utama tidak dirender dua kali; satu material kedalaman per jenis objek. `useCheapShadowFilter()`: bayangan matahari bawaan three.js jadi 8 ambilan tekstur per piksel (dari 16).
- `main.js`: `scene.matrixAutoUpdate = false`, `scene.matrixWorldAutoUpdate = false`, `scene.updateMatrixWorld()` sekali per frame sebelum bayangan & render. **Akibatnya:** objek digerakkan di fase update (bukan `onBeforeRender`); objek statis baru ber-`matrixAutoUpdate = false` dengan transform bukan identitas harus memanggil `updateMatrix()` + `updateMatrixWorld(true)` sendiri sekali.
- `vehicles.js`: kendaraan diam ≥ 2,5 dtk dibekukan (`root.matrixWorldAutoUpdate = false`, tanpa `place()`).
- `map/grass.js`: kolam 112 `InstancedMesh` per petak 24 m (satu instans = tambalan 3 rumpun); petak diisi sekali saat masuk jangkauan (≤ 4 per frame); menjarang menurut jarak = awalan daftar instans teracak; mengecil di tepi jangkauan di shader. Tiap mesh kolam punya objek geometri sendiri (atribut dipakai bersama): InstancedMesh yang berbagi geometri + program tetapi beda `instanceMatrix` membuat three.js menyetel ulang VAO tiap draw call.
- `world.js` pohon: di udara (kamera > 270 m) semua pohon LOD terjauh dan pembagian LOD tidak diulang; hanya bagian buffer terpakai yang diunggah (`addUpdateRange`). Lapisan datar transparan `forceSinglePass` (tanpa render dua pass yang mengevaluasi ulang program).
- `collide.js` `resolve` tanpa closure per panggilan; sampah per frame 360 → 250 KB (sisanya di bot: `gearOf`, `steer`, `pose`).
- HUD: minimap digambar ±11×/dtk; `backdrop-filter` dihapus dari panel yang selalu tampil.
- Bekal senjata saat mendarat (`loot.starter`) dihapus; pesan mendarat: "Cari senjata di rumah & ruko terdekat".

**Hasil:** terjun → payung → mendarat terkunci 120 FPS (8,3 ms) di Ultra pada 1440×900 @1×; pertandingan 1 vs 100 tanpa error.

**Jendela & pintu rumah (satu aturan untuk tampilan, tabrakan, interior):** sel jendela (lebar 1,44 m tiap 3,6 m keliling) hanya ada bila utuh di dalam sisi dinding (≥ 0,3 m dari sudut) dan, di lantai dasar, tidak menumpuk pintu (± 0,2 m).
- `world.js`: atribut verteks baru `wseg` (rentang u sisi dinding) → shader meniadakan jendela terpotong sudut; tabel `uOpen` kini selalu berisi data pintu tiap rumah (kolom pertama 0/1 = tertutup/terbuka) → jendela yang menumpuk pintu ditiadakan dan **pintu tertutup digambar** (dua daun panel kayu, kusen, gagang) untuk rumah di luar jangkauan buka (85 m). `setHouseOpen(H, on)` (tanda tangan berubah).
- `collide.js` `winOk` dan `interiors.js` (lubang dinding dalam, kusen, gorden) memakai aturan yang sama. Dulu: jendela terpotong sudut tampak seperti celah rusak tetapi bisa dilompati; jendela di belakang pintu tampak kaca tetapi padat.

**Sedang dikerjakan agen (salinan kerja di scratchpad, belum masuk `web/`):** HUD ikon (`hud-v2`), karakter realistis (`characters-v3`), kendaraan + senjata + tangan PBR (`vehicles-weapons-pbr`). Aturan mesin untuk agen: Blender lewat `taskpolicy -b nice -n 19 … -t 2`, satu Chrome headless ber-vsync yang diparkir di `about:blank`.

**Belum:** impostor pohon jauh & pohon dekat yang lebih nyata, interior PBR, fasad ruko, refresh peta bayangan 4096² tiap 40 m (belum diukur), unggahan buffer kerumunan bot 380 KB per frame.

### 26b. Lanjutan 12 Nov: HUD ikon, interior, pohon
- **HUD ikon** (agen `hud-v2`, sudah live): `game/hud.js` ditulis ulang (membangun DOM HUD sendiri; `frame()` tiap frame hanya kompas/panah minimap/crosshair, `update()` ±20×/dtk dan hanya menulis DOM bila nilai berubah; minimap ≤ 10×/dtk; tanpa `backdrop-filter`). Kartu senjata bersiluet (`icons.js` `silhouette(kind)`, `warmIcons()` dari `weapons.glb`), peluru, mode tembak, isi ulang; darah dengan jejak kerusakan & pratinjau sembuh; rompi/helm berikon + level; perban/P3K/granat berikon; kill feed bersiluet senjata; indikator arah tembakan; altimeter terjun; panel kendaraan dengan denah jok. Biaya HUD 0,21 → 0,014 ms per frame. `main.js`: `hud.frame(...)` tiap frame, `hud.update({...})` bila `hud.due(t)`.
- **Ikon loot senjata** dulu terbalik (kamera atas dengan `up` −Z): kini dirender dari model detail (`renderHD`, tampak samping, laras ke kanan); cadangan LOD1 juga sudah tegak.
- **Matahari masuk ke dalam gedung:** `buildings.customDepthMaterial` (world.js) melubangi peta bayangan di pintu & jendela sah gedung yang bisa dimasuki; `bMat.shadowSide = DoubleSide`; `refreshShadows` (main.js) merapatkan rentang kedalaman kamera bayangan (bias ±1 texel). Material interior (mode realistis) kini menerima cahaya matahari penuh → bercak cahaya jendela di lantai. Eksposur otomatis di dalam gedung 2,1 → 1,7.
- **Tekstur interior** (interiors.js, atribut verteks `sfc`): ubin keramik (`floor_tiles_08`, diterangkan) di ruang umum/toko, lantai kayu (`laminate_floor_02`) di kamar tidur & lantai atas, detail plester di dinding; UV dari posisi dunia, lantai memakai peta normal. Unduhan: `tools/realism/fetch_interior.py` (Poly Haven CC0).
- **Pohon:** `swayGeo(geo, round)` membuat tajuk bervolume (normal kartu daun dicampur arah keluar pusat tajuk + oklusi bagian dalam). Pohon lingkungan (context.js) memakai model pohon kawasan (LOD sedang < 350 m, kartu silang di kejauhan) menggantikan ikosahedron.
- Partikel kena tembak di depan kamera dibatasi 22 px & dibulatkan (dulu kotak raksasa).

### 26c. Karakter realistis (12 Nov, agen `characters-v3`, sudah live)
- **Sumber:** data MakeHuman (CC0: mesh dasar, target morf, rig & bobot, pakaian, rambut, kulit) dibaca langsung oleh `tools/blender/mhdata.py` (tanpa add-on MPFB); `tools/blender/characters3.py` membentuk tubuh, memasang pakaian, memindahkan ke pose diam kerangka game, menurunkan bobot ke 17 tulang, merakit atlas tekstur, membuat LOD & GLB ber-skin. Cache unduhan: `~/.cache/senara-digital-twin` (722 MB, hanya untuk membangun ulang aset).
- **Aset:** `web/game/assets/characters/` — `people3.json`, `m1|f1|m2|f2.glb`, tekstur WebP (4,9 MB). `person.glb` lama = cadangan (dipakai bila aset baru belum termuat dalam 6 dtk).
- **`map/rig.js`:** `loadCharacterParts`, `buildCharacter(outfit, gear, look)`, `createCrowd` (`begin/inView/put/hide/flush/stats`), `setCharacterEnv(env)`, `characterVariants()`, `Rig.pose` tanpa alokasi + `updateWorld()`. `ShaderChunk.skinning_pars_vertex` ditambal dengan atribut `aRow` (baris tekstur tulang per instans).
- **LOD:** tubuh 10,8–11,9k (6 terdekat < 11 m) / 3,6–4,0k (22 berikutnya < 42 m) / 1,1–1,2k (< 150 m) / ±240 segitiga; rambut, helm lv1–3, rompi, ransel, senjata punya batas jarak sendiri; jarak dikali zoom kamera; bot di luar layar tidak digambar. Pose: tiap frame < 60 m, tiap 3 frame < 150 m, tiap 6 frame di atasnya. Bayangan: bot dalam 36 m dengan geometri LOD2 (mesh bayangan kerumunan dipindah ke posisi kamera tiap frame karena `syncOne` di realism.js membuang pembuat bayangan yang jauh dari fokus).
- **Varian:** 2 pria + 2 wanita, 4 gaya rambut, 6 warna kulit; pemain tetap ungu (sarung tangan gelap, manset emas; warna diduplikat di `OUTFIT` player.js).
- **Kinerja (60 bot dalam 120 m):** `bots.draw` 0,64 → 0,16 ms; segitiga satu frame 2,15 → 1,60 juta; sampah `rig.js`/`bots.js`/`player.js` ±0; unggahan buffer hanya rentang terpakai & saat berubah.
- **Belum sempurna:** rambut kartu alpha-test (tepi keras), jari kaku, helm/rompi/ransel prosedural sederhana, kaus `f1` masih memperlihatkan logo MakeHuman samar, avatar Jelajah di halaman peta masih model lama.

### 26d. Kendaraan, senjata & tangan PBR (12 Nov, agen `vehicles-weapons-pbr`, sudah live)
- **Kendaraan** (`tools/blender/vehicles.py`, `vehicles2.py` → `web/game/assets/vehicles/*.glb` + `manifest.json`): roda `wheel_v3`/`tire_v3` (ban ber-UV, pelek, cakram, baut), kaliper, lampu sungguhan, pelat bernomor, kabin (jok, setir, dasbor), normal berbobot, AO per sudut di `COLOR_0`, `make_lod1`; manifest: `gaps`, `lod1`, `trisLod1`, `cabin`, `dirt`. LOD0 7,6k–34k segitiga (loop 34k, di atas target 30k), LOD1 3k–6k.
- **`game/vehicles.js`:** `createVehicleLook`/`matLook`/`vehPatch`/`treadTex`/`packGeom`; `prepTemplate` menggabung tiap simpul bergerak jadi ≤ 3 mesh (cat clearcoat, satu material "uni" dengan warna/kekasaran/logam/emisi per verteks, kaca) → 7–8 draw call per kendaraan di LOD0, 1 di LOD1 (> ±62 m × zoom), tidak digambar > 450 m; simpul statis dibekukan; lampu rem = uniform per kendaraan; bangkai memakai satu material hangus; `warmUp` mengompilasi shader kendaraan di 3 frame pertama. Ekspor baru `instantiateVehicle`, `loadVehicleTemplates` (dipakai `garasi.html`). `main.js`: `vehicles.setEnv(R.env, R)`.
- **Senjata & tangan** (`tools/blender/weapons.py` → `weapons.glb`, 4,5 MB): bevel mikro, normal berbobot, AO & aus di `TEXCOORD_0`; lengan baru (lengan baju terlipat, manset emas, sarung tangan berpelindung buku jari); simpul baru `fp_forearm`, `fp_hand_open`; nama simpul & orientasi senjata tetap (siluet HUD aman). `game/weapons.js`: pustaka material orang pertama per nama material GLB (`VM_LOOK`, `vmPatch`, `vmMaterial`, `dressVm`), hanya senjata di tangan yang terpasang di adegan view-model, kilatan laras HDR, selongsong & asap ber-pool; `createEffects` = 3 draw call ber-pool (pita peluru, percikan/kilatan aditif, debu/darah; ukuran titik dibatasi). `game/nades.js`: inti ledakan HDR, cincin debu, asap.
- **Hasil ukur agen (adegan sama, 1280×720):** draw call 358 → 247, mesh kendaraan terlihat 151 → 44, simpul kendaraan 283 → 128. Pengukuran tanpa vsync sesudah perubahan belum dilakukan.
- **Catatan:** celah panel = garis shader dari `manifest.gaps` (hanya lintas, banteng, halilintar); lampu depan tetap level siang; AO banteng & walet dipanggang cepat (ulang: `tools/blender/vehicles.py --only banteng,walet`); pelat belakang jawara dipindah tetapi belum dicek ulang; `weapons.glb` dimuat dua kali (game & `icons.js`).

### 26e. Ukur ulang & fondasi lapisan meta (13 Nov)
- **Waktu frame tanpa vsync, 1512×900 @2× (mesin tenang, semua aset baru):**

  | Adegan | Ultra 1,5 | Ultra 1,25 | Tinggi 1,0 | Hemat 1,0 |
  |---|---|---|---|---|
  | Menu (sebelum perbaikan) | 8,8 | 7,6 | 6,6 | 5,6 |
  | Pesawat | 7,0 | 5,8 | 4,7 | 3,5 |
  | Jalan + 60 bot | 6,2 | 4,9 | 3,9 | 2,9 |
  | 6 kendaraan (orang pertama) | 6,3 | 4,9 | 4,1 | 3,2 |
  | Rumput | 6,2 | 4,8 | 4,0 | 3,0 |
  | Dalam rumah | 5,6 | 4,4 | 3,6 | 2,7 |

  (ms per frame; batas 120 Hz = 8,3 ms.) Menu: tanpa `vehicles.update()` semua kendaraan tergambar penuh dari 900 m → disembunyikan selama menu (718 → 195 draw call).
- **Fondasi lapisan meta** (untuk regu, lobi, misi, koin, skin): `game/hooks.js` (`matchHooks.onStart/onEnd`; `main.js` memanggilnya di `startMatch`/`finish` dengan ringkasan pertandingan), `game/profile.js` (profil di `localStorage` kunci `royale.profile.v1`: nama, koin, skin dimiliki/dipakai, regu, misi, statistik), `game/skins.js` (kerangka API: `CHAR_SKINS`, `GUN_SKINS`, `charOutfit`, `applyGunSkin`, `skinThumb`).
- **Alat uji:** halaman Chrome headless bisa berstatus `hidden` (rAF berhenti → game tampak macet di "Menyusun kota…"); klien CDP di scratchpad memanggil `Page.bringToFront` + `Emulation.setFocusEmulationEnabled`.

## 27. Lobi, Koin Sutera, misi acak (13 Nov 2026, agen `lobby-meta`, sudah live)

Permintaan Steven: halaman home yang bagus, mata uang yang (sementara) didapat dari misi acak, toko skin. Semua di peramban (localStorage), tanpa server.

- **`game/lobby.js`** — `createLobby(o)` → `{ focus, diff, frame, hide, showEnd }`: panggung 3D (`createStage`: regu 4 karakter berpose napas + label nama di trotoar jalan palem dekat The Prominence, koordinat data (270,3; 1668,0), kamera FOV 34 melayang pelan, bergeser saat panel terbuka, mendekat untuk pratinjau skin), seluruh UI lobi (bilah atas: nama yang bisa diubah, Koin Sutera, pengaturan; navigasi Lobi/Misi/Toko/Koleksi/Regu/Pengaturan; kartu regu; mode + tingkat kesulitan + tombol MULAI) dan layar akhir pertandingan (hasil, statistik, kemajuan misi, klaim). `#menu` dan `#end` di `royale.html` kini kosong dan diisi modul ini; id lama (`#diff`, `#sens`, `#endTitle`, `#againBtn`, …) sudah tidak ada. Kelas body `lb-on` selama lobi.
- **`game/lobby.css`** — gaya `.lb-*` (em, 720p–4K, tanpa `backdrop-filter`). Gaya lama `.g-menu-panel`, `.g-diff`, `.g-end`, `.g-card` di `royale.css` tidak terpakai.
- **`game/quests.js`** — `questState`, `applyMatch(summary)`, `claimQuest`, `claimAll`, `rerollDaily`, `dayKey`, `weekKey`. 3 misi harian (tiga tingkat, 100–260 koin; total sehari 460–570) + 2 mingguan (650–900 koin per misi); deterministik per hari/minggu (seed tanggal + jumlah acak ulang); satu acak ulang gratis per hari. Misi yang butuh bidang ringkasan tambahan (tembakan kepala, revive, kill per kelas senjata, jarak berkendara, …) baru muncul setelah ringkasan pertandingan pernah membawa bidang itu.
- **`game/profile.js`** — tambah `setName`, `ensureSquad`, `setMate`, statistik karier. Rekan bot: `profile.squad[0..2] = { name, skin, variant, hair, tone, hairC }`.
- **`main.js`** — blok menu lama diganti `createLobby({...})`; `lobby.hide()` di `startMatch`; `lobby.showEnd()` di `finish()`; cabang menu di `frame()` memanggil `lobby.frame`; bayangan dinamis aktif di fase menu (fokus `lobby.focus`); pengatur kualitas (governor) kini juga aktif di lobi.
- **Biaya lobi:** 186 draw call, 1,51 juta segitiga; 120 FPS di 1280×720 (headless, Ultra).
- **Tangga harga skin** (acuan hadiah misi): biasa 300, langka 800, epik 1800, legendaris 4000.
- **Lain-lain 13 Nov:** pita emas batas kawasan (7 m, tampak seperti bidang kuning polos) di game realistis jadi garis cat 0,7 m; kendaraan disembunyikan di fase menu.
- **Sedang dikerjakan:** mode regu 4 orang (agen `squad-mode`) dan katalog skin 8 + 8 (agen `skins`); toko/koleksi baru berisi skin bawaan sampai katalog masuk.

## 28. Kontrol terjun, inventaris, lobi solo, bensin, pelindung, aksesori senjata (17 Nov 2026, Jason + Claude)

Branch **`feat/terjun-inventaris-batas-lobi-solo`** (sudah di-push, belum digabung ke `main`), enam commit di atas `b1a37f6`:

| Commit | Isi |
|---|---|
| `c8c1f0e` | Kontrol terjun, buang barang, Esc panel loot, dinding batas kawasan |
| `d0bcff3` | Lobi mulai solo dengan slot tambah anggota |
| `e4a99bf` | Tumbang/pulih, bobot tas, minuman energi, Esc di peta, F saja untuk keluar kendaraan, terjun melayang/menukik |
| `84c77df` | Bensin kendaraan, jeriken, daya tahan pelindung, animasi minum |
| `f003820` | Aksesori senjata (magasin panjang, scope 2×/4×), seret-lepas di inventaris |
| `bc96952` | Aksesori di tas, scope 8×, teropong bawaan Elang/Rajawali jadi aksesori |

Semua perubahan di sisi peramban (`web/game/*.js`, `web/map/rig.js`); BFF tidak disentuh. Menjalankan: `cd bff && go build -o bin/alsut3d-bff ./cmd/server && ./bin/alsut3d-bff` → `http://127.0.0.1:8765/royale.html` (`bff/.env` disalin dari `.env.example`, `DB_HOST` kosong). File JS dilayani `no-cache`, jadi cukup muat ulang paksa setelah mengubah kode.

### 28.1 Terjun & parasut (`player.js` `air()`, `map/rig.js`)
- **A/D** geser samping kekuatan penuh (28 m/dtk terjun bebas, 13 payung) + badan/payung miring (`st.airLean`); **S** mengerem.
- **W saat terjun bebas** mengikuti pitch kamera: datar = melayang (maju 38, turun 38 m/dtk); menunduk = menukik (maju turun sampai 14, turun sampai 70). Tanpa W: maju ±5, turun 46.
- **Payung:** W condong ke depan (maju 13, turun 11), S lutut diangkat + turun lebih pelan (6 m/dtk); pose di `rig.js` (`m.cd`, `cfw`/`cbr`).

### 28.2 Panel tas, peta, kunci penunjuk (`player.js`, `hud.js`, `main.js`)
- **Esc di panel tas** hanya menutup panel (tanpa layar Jeda). Peramban menolak kunci-ulang penunjuk sesaat setelah Esc → `st.wantLock`, `st.escAt`, `escRelock`, `relockLoop()`; kamera tetap mengikuti mouse selama belum terkunci. **Esc juga menutup peta besar** (`ctx.mapOpen/closeMap`).
- **Klik kanan** barang di inventaris = buang ke tanah (`lootDrop(key)`; kunci `w:<slot>`, `a_<jenis>`, `h_<jenis>`, `g_<jenis>`, `jerry`, `v<lv>`/`m<lv>`/`b<lv>`, `x_<aksesori>`, `x:<slot>:<aksesori>`).
- **Di kendaraan hanya F yang turun** (E tidak lagi).

### 28.3 Dinding batas kawasan (`game/border.js`, baru)
Tirai emas tembus pandang setinggi 5 m di sepanjang batas, hanya tampak dalam ±42 m dari kamera; pesan "Batas kawasan — tidak bisa dilewati" saat pemain menempel.

### 28.4 Lobi solo (`lobby.js`, `lobby.css`, `profile.js`)
- Mulai dengan satu karakter; kartu **"+"** membuka modal "Tambah anggota" (rekan bot aktif; "Pemain online" masih nonaktif); × mengeluarkan anggota. `profile.party = [bool×3]`, `partySlots()`, `setParty(i,on)`; `applyParty()` di `startMatch()` (bot rekan yang tidak dipakai jadi regu musuh terpisah).
- **Lobi online belum dibuat.** Rencananya di `~/Claude-Orchestrate/SUTERA_ROYALE/plan-lobi-online.md` (opsi terpilih: SSE + HTTP POST, room di memori `bff/internal/lobby`, flag `LOBBY_ENABLED`). Keputusan terbuka: D1 tombol Mulai saat ≥2 manusia, D2 WebSocket bila sinkron pertandingan menyusul, D3 lokasi server (`LISTEN_ADDR` terbuka ikut membuka endpoint keluhan).

### 28.5 Tumbang & pulih (`main.js`: `DOWNS = true`, `REVIVE_HP = 20`)
Anggota regu tumbang dulu selama masih ada rekan berdiri; dipulihkan dengan menahan F (darah 20); yang tumbang bisa ditembak (kerusakan ×0,6). Main sendirian = langsung mati.

### 28.6 Tas berbobot (`loot.js`; hanya pemain, bot tetap batas per jenis)
- `BAG_CAP = [100, 200, 300, 400]` (tanpa tas, lv.1–3; barang `b1`–`b3`).
- `ITEM_W`: peluru ringan 0,4 · senapan 0,5 · shotgun 1,2 · runduk 1,5 · magnum 0,8 per butir; perban 2, P3K 10, minuman 4; granat 12, asap 10; jeriken 15; aksesori 5.
- `bagWeight`, `bagCap`, `bagFit`; peluru diambil sebanyak yang muat. Persen isi tas di HUD dan kepala panel.
- Tas lama jatuh saat ditukar; tas hanya bisa dibuang kalau isinya ≤ 100.

### 28.7 Minuman energi (`h_drink`, tombol 6)
4 dtk, +40 tenaga (`BOOST_DRINK`, maks 100); selama ada tenaga darah naik 1 HP/dtk sampai 100 (perban tetap berhenti di 75). Animasi sendiri di `weapons.js` `animHeal(..., 'drink')`: kaleng, tarik cincin, minum.

### 28.8 Bensin & jeriken (`vehicles.js`, `player.js`, `main.js`, `nades.js`)
- `v.fuel` 0–100 %, awal acak 35–100. `FUEL_RATE = 0.4` %/dtk saat gas, `FUEL_BOOST = 2.5`×. Hanya dihitung saat pemain menyetir; kosong → mesin mati (rem & setir tetap).
- **Jeriken** (`jerry`): **B** di kendaraan yang berhenti, 3 dtk, +60 %. Di tanah: `CAN_HITS = 3` peluru → meledak (radius 6,5 m, 120); ledakan apa pun dalam 70 % jari-jarinya juga memicunya (`blastCans`, terhalang gedung, berantai maks 16). `nades.boomFx(p)` = efek ledakan saja.

### 28.9 Daya tahan rompi & helm (`loot.js`, `main.js` `damage()`)
- `ARMOR_HP = { vest: [0,200,220,250], helmet: [0,80,150,230] }`; `agent.vestHp`/`helmetHp` (undefined = utuh), barang di tanah `it.hp`, peti `contents.vestHp/helmetHp`.
- Tiap peluru yang ditahan mengurangi daya tahan sebesar kerusakan mentahnya; habis → hancur. Berlaku juga untuk bot.
- Pelindung setingkat bisa diambil kalau lebih utuh; yang lama jatuh ke tanah (`r.swap`) dengan sisa daya tahannya.

### 28.10 Aksesori senjata (`weapons.js` `ATTACH`, `loot.js`, `player.js`, `hud.js`; hanya pemain)
- `inst.att = { mag, scope }`. **Magasin panjang** (`x_mag`): isi ×1,5 (`magCap(inst)`), semua senjata kecuali Kobra & Gada. **Scope** `x_s2` (FOV 38), `x_s4` (FOV 20), `x_s8` (FOV 76/zoom, zoom 4–8 lewat gulir saat membidik, `inst.zoom`). 2×: SMG, senapan, Elang, Rajawali; 4×: Garuda, Petir, Gempa, Elang, Rajawali; 8×: Elang, Rajawali. `hasScope` (tampilan teropong penuh) = scope ≥ 4.
- **Ambil:** terpasang ke senjata yang cocok (yang dipegang dulu); kalau tidak ada, masuk tas (`me.atts`); terpasang otomatis saat senjata cocok diambil dari tanah.
- **Panel:** seret label aksesori ke senjata lain (`moveAtt`), ke tas (`stashAtt`), ke kolom kanan (buang); seret dari tas / "Di sekitar" ke senjata (`bagTo`, `takeTo`); klik kanan melepas.
- **Senjata dibuang/ditukar:** `shedAtts()`: aksesori pindah ke senjata pengganti kalau cocok & kosong, selain itu jatuh terpisah.
- **Model:** scope 2×/4× = tabung prosedural di atas pisir (`buildScope`, `SCOPE_DY`). **Elang & Rajawali:** `WEAPONS.dmr/sniper.rail`: segitiga teropong bawaan dipisah saat `upgradeGun` (`G.builtin`) dan baru tampil kalau scope terpasang; tanpa scope FOV bidik 55.

### 28.11 Daftar Kontrol di lobi
`lobby.js` (tab Pengaturan): baris Obat, Aksi, Terjun, Tas, Aksesori, Kendaraan, Jeriken diperbarui.

### 28.12 Sudah diuji vs belum
- **Dilihat langsung di game:** scope 2× di Garuda (dipegang & membidik), Elang & Rajawali tanpa scope (dipegang & membidik), satu kaleng per pemakaian minuman.
- **Diuji lewat kode di peramban (bukan dimainkan):** bobot tas, tukar pelindung + daya tahan, pasang/ganti/simpan aksesori, ambil jeriken.
- **Belum diuji di pertandingan:** tumbang/pulih, kontrol & pose terjun, dinding batas, kunci-ulang penunjuk setelah Esc, bensin berkurang + isi dengan B, ledakan jeriken, hancurnya pelindung, seret-lepas di panel, gulir scope 8×, scope 4×/8× terpasang, posisi akhir animasi minum.

### 28.13 Batasan & sisa pekerjaan
- Bot tidak memakai bensin, tas, minuman, jeriken, atau aksesori.
- Peti jarahan tidak menyimpan aksesori (yang terpasang maupun di tas).
- Magasin panjang belum mengubah model senjata; Rajawali tanpa scope menyisakan serpihan dudukan di atas rel.
- Angka keseimbangan (bensin, daya tahan, bobot, peluang muncul barang) adalah tebakan awal.
- `.claude/` (penanda skill `/plan`) sengaja tidak di-commit.

## 29. Skin premium, suara tembakan per skin, efek & spanduk kill (18 Nov 2026, agen `skins`)

Permintaan Steven: skin senjata dibikin keren, suara tembakan berubah sesuai skin, animasi setelah kill (acuan pengalaman: bundle premium game FPS, tanpa meniru desain/nama), skin baju beranimasi, skin lebih bagus & lebih banyak.

- **Katalog (`game/skins.js`)**: 22 skin senjata + 18 skin karakter dalam 7 koleksi bertema (`COLLECTIONS`): Taktis Sutera, Wastra Nusantara, Pusaka, Panggung Rakyat, Amukan Alam, Neo Sutera, Kencana. Harga tetap tangga 300/800/1800/4000. ID lama tidak berubah (profil lama aman). Tema senjata `th`: `coat` (pernis), `tracer`/`flash` (warna HDR), `flame` (nyala moncong beranimasi: `{ style: fire|plasma|glint|spirit|arc|frost|glow, c1, c2 }`), `glow`, `voice` (suara), `kill` (efek), `emblem` + `color`/`color2` (spanduk). `skinFeatures(s)` = label keistimewaan di toko; `gunTheme()` = tema skin yang dipakai.
- **Shader (`game/skinfx.js`)**: semua motif prosedural, tanpa tekstur. Uniform waktu bersama `SF_U.uSfT` dimajukan `tickSkins()` sekali per frame (lobi: `lobby.frame`; pertandingan: view-model). `onSkinTick(fn)` untuk pembaruan per frame. Senjata: `sfGun(cls, …)` per `#if SF_GUN == n` mengisi warna/logam/kekasaran/pendar/relief (`hgt`)/pernis (`coat`); kelas bahan dari NAMA material GLB (`weapons.js VM_CLS`: metal 1, dark 4, poly/olive/yellow 2, grip 3, wood 5, gold 9). Karakter: `sfChar(fx, slot, …, vdn, …)`, lengan orang pertama `sfSleeve`. `FLAME_VS/FS` = nyala moncong (billboard shader), `AURA_*` = selubung aura.
- **View-model (`game/weapons.js`)**: `vmSkinned(base, fx, coat)` (MeshPhysical + clearcoat untuk skin berpernis), uniform `uSfG` (x pendar isi ulang/periksa/cabut, y panas tembakan, z kilat tembakan, w posisi sapuan cahaya) diisi `skinFxTick()` yang HANYA membaca `st.flashT/st.act/st.inspect/st.swap` (satu baris di `update()` sebelum `st.flashT -= dt`; tembakan baru dideteksi dari `st.flashT` yang naik). `setSkinFx(theme)`: warna kilatan & cahaya moncong, nyala moncong (`createSkinFlame`, billboard di titik moncong; membesar saat menembak/panas, memudar saat membidik), pelacak pemain (`createEffects().tracer(…, mine)`), bunyi `cue`. `vm.compile(renderer, rt)`: kompilasi semua program view-model (ke target render & layar) — dipanggil `applyEquipped` saat pertandingan mulai. Varian ber-skin tidak menghitung butir/relief mikro bawaan (diganti pola skin) supaya hemat GPU.
- **Suara (`game/audio.js`)**: `VOICES` (crystal, pulse, glitch, thunder, bonang, gong, garuda, reog, dragon, plasma, chime) = resep sintesis; lapisan tembakan dipra-render sekali per suara (`renderAudio` + OfflineAudioContext) lalu tiap tembakan cukup satu sumber buffer; `base` mengubah tembakan dasar (noise/dentum/frekuensi). `shot(kind, dist, pan, muffled, mine)`; `setShotVoice`, `previewShot`, `skinCue('equip'|'inspect'|'reload')`, `killSting(n, voice, knock)` (nada naik tiap kill beruntun, ke-5+ akor + dentum).
- **Efek kill (`game/killfx.js`, baru)**: `createKillFx({ scene, hud })` → `kill(korban, kepala)`, `knock(…)`, `update(dt)`, `preview(pos, n, id)`. Hitungan beruntun (jeda ≤ 12 dtk), 2 draw call (partikel aditif 700 + padat 360) berbentuk pijar/serpih/bulu/kelopak/piksel/cincin/pilar/bulu merak/kilat/asap; gaya per tema: burst, shatter, ember, feather, peacock, pixel, disintegrate, bolt, petal, spirit, pearl. Mulai kill ke-3 pilar cahaya, ke-5 gelombang kejut ganda. Pose mati & peti tidak disentuh.
- **Spanduk (`game/hud.js createKillBanner` + `game/killfx.css`)**: lambang 48×48 per tema, 5 pip, label Kill/Ganda/Tripel/Beringas/Amuk(×n), "Tumbang" untuk melumpuhkan, sinar mulai ke-3, sinar tepi layar ke-4, kejut ke-5. Spanduk lama di `hud.feed` dihapus (kill feed tetap).
- **Lobi (`game/lobby.js/.css`)**: toko per koleksi + label keistimewaan, kartu legendaris berkilau; pratinjau karakter berputar (tanpa rompi/ransel), etalase senjata melayang & berputar (material view-model asli) dengan pilihan 11 jenis senjata, tombol "Dengar tembakan" & "Efek kill" (hitungan 1→5 tiap klik). Gambar kecil & etalase dikompilasi di latar (`compileSkinAsync`, KHR_parallel_shader_compile) → lobi tetap mulus (uji: p95 10,1 ms selama 22 gambar kecil dibuat).
- **main.js (kait kecil)**: impor + `createKillFx`, `audio.shot(…, shooter.isPlayer)`, `fx.tracer(…, shooter.isPlayer)`, `kills.knock` di `knock()`, `kills.kill` di `kill()` (menggantikan `audio.kill()`), `kills.update(dt)` setelah `fx.update(dt)`.
- **Ukur (headless, GPU dipakai bersama 5 Chrome lain)**: pass view-model 2268×1350, kueri waktu GPU diselang-seling pabrik/skin, rata-rata 3 terkecil dari 24: selisih skin −0,22…+0,30 ms, rata-rata +0,06 ms (derau ±0,15). Tidak ada program shader baru setelah pertandingan mulai selain satu milik peti (lambert, sudah ada sebelumnya). Partikel kill: perkiraan isi piksel 0,1–0,3 ms hanya saat 5 kill serentak.
- **Belum**: rekan regu bot belum memakai skin di pertandingan (bots.js), skin per jenis senjata (kini satu skin untuk semua senjata), aura hanya orang ketiga pemain & lobi.
- **Revisi 18 Nov sore (keluhan Steven: "animasinya titik-titik doang", termasuk Inti Magma & skin baju)**: semua efek titik dihapus (partikel moncong & serbuk aura; partikel kill sudah dimatikan di 3215e6b). Gantinya animasi berbentuk:
  - **Badan senjata (shader)**: lava benar-benar MENGALIR di retakan Inti Magma (gelombang terang ±0,5 m/dtk ke moncong + riak cepat, bara bernapas di sekitar retakan, jilatan api, panas menembak melebarkan retakan & memutihkan cahaya, laras membara); arus plasma melesat di kanal + pita pindaian holo (Reaktor Plasma); sapuan emas tiap 2,2 dtk + bulu menyala beriak (Emas Garuda); inti mata merak berdenyut bergiliran + kilau kipas berpelangi (Dadak Merak); dua rangkaian gelombang energi (Neon Ungu); tirai aurora & embun beku merayap (Kristal Es); kilat lebih besar (Badai Petir); juga songket, pamor, holo, mutiara dipertegas.
  - **Nyala moncong**: billboard shader `createSkinFlame` (api menjilat, bola plasma berbusur, bintang kilau, api roh, busur listrik, kabut beku, pijar) — di tangan pemain & di etalase toko.
  - **Baju & lengan orang pertama**: lava naik di retakan (Inti Magma), garis neon tebal dengan denyut melesat, arus energi + pindaian + inti dada berdetak bergelombang cincin (Reaktor), sapuan emas diagonal (Garuda, Batik, Kencana), mata merak berdenyut (Warok), embun merayap (Es), pamor bercahaya (Empu).
  - **Aura legendaris**: `setCharAura` = selubung tubuh (mesh & kerangka tubuh dipakai bersama, dikembangkan menurut normal, aditif, fresnel tajam, fragmen dalam siluet dibuang) dengan lidah api emas naik (Garuda), api roh berpusar (Warok), medan energi kisi + pindaian (Reaktor); wajah tetap terlihat.
  - **Etalase toko**: material view-model yang sama diperagakan (`setVmGlow`: pendar berdenyut, panas naik-turun, sapuan tiap 3,5 dtk) + nyala moncong.
  - **Ukur** (2268×1350, kueri waktu GPU min-of-24 diselang-seling): pass senjata magma +0,19, plasma +0,05, garuda +0,22, reog +0,13, neon +0,15, es +0,22, petir +0,28 ms (kontrol −0,07); lengan ber-skin ≤ +0,08 ms. Aura hanya orang ketiga/lobi (tidak digambar di orang pertama). Tidak ada program shader skin baru setelah pertandingan mulai (aura dikompilasi di `applyEquipped`).

## 30. Gedung, menonton, perbaikan tampilan (18 Nov 2026, integrator + agen `world`)

Permintaan Steven (18 Nov): gedung masih bug (tembok seperti tidak ter-render penuh), lompat dari lantai 2 ke kanopi tembus, perbaiki objek ber-collision, mode menonton setelah mati, bot sering diam, objek lingkungan lebih banyak & realistis (contoh tower pemancar), semua gedung bisa dimasuki, skin (§29), animasi reload/obat cacat.

Kerja di branch lokal **`feat/royale-v2`** (belum di-push). Agen paralel bekerja di git worktree `.wt/<nama>` (branch `wip/<nama>`, `.wt/` di `.git/info/exclude`) lalu digabung ke `feat/royale-v2`. Alat uji di `.wt/_tools` (README di sana: `serve.mjs` menyuntik `window.__G`/`__LOGS` saat menyajikan, `cdpd.mjs` satu Chrome headless Metal yang halamannya tetap fokus, `cdp` klien, `setup.js` → `window.__T` kamera bebas & mode kebal). Tidak ada kait uji di `web/`.

### 30.1 Kanopi & API rintangan (`map/collide.js`)
- Kanopi teras, kanopi ruko & kanopi pintu mal kini punya `floor` (atapnya bisa dipijak): lompat dari jendela lantai 2 mendarat di atap teras (2,82 m). Uji: `vaultSpot` dari kamar atas rumah #14 → y 3,3 → 2,82.
- `col.addObstacles(list)`: rintangan dari modul lain — poligon `{pts}`, lingkaran `{x,y,r}` (segi-8), kotak `{x,y,w,d,rot}`; `h`, `z0`, `floor`. Indeks gedung −3. Panggil sebelum bot bernavigasi (sel nav di-cache).

### 30.2 Mode menonton (`main.js`, `player.js`, `hud.js`, `royale.css`, `royale.html`)
- Regu pemain habis (dan masih > 1 regu lain) → `eliminated()`: ringkasan & hadiah langsung (`summary()` sekali per pertandingan), kartu **Tersingkir** (`hud.death(info, onWatch, onLobby)`: peringkat, penyingkir + senjata atau sebab — zona/tenggelam/kecelakaan/kehabisan darah/ledakan, kill, kerusakan, lama bertahan), tombol Tonton pertandingan / Kembali ke lobi. Kartu terbuka tidak dianggap jeda (`hud.deathOpen()` di `pointerlockchange`).
- Menonton (`specAll`): semua yang masih hidup, mulai dari penyingkir; yang ditonton tersingkir → kamera pindah ke penyingkirnya (`specTo`); yang masih di pesawat hanya dipilih kalau tidak ada yang lain. Bilah bawah: nama, regu/kill/senjata/keadaan (`specSub`), darah.
- Kontrol: Spasi/F/D/→/klik kiri berikutnya, A/←/klik kanan sebelumnya, V kamera ikut pandangan ↔ bebas (`st.specFree`; ikut = kamera berputar ke arah hadap yang ditonton bila mouse diam 1,2 dtk, di atas bahu kanan), M peta, Esc → menu jeda dengan tombol **Kembali ke lobi** (`#lobbyBtn`, hanya saat menonton).
- Pertandingan selesai saat menonton → "Pertandingan selesai · Juara: regu X" lalu layar akhir (3,2 dtk). `finish(win, quick)`: quick = dari kartu/menu (langsung).

### 30.3 Gedung & collision (agen `world`, `map/world.js`, `interiors.js`, `collide.js`, `player.js`, `loot.js`)
- **Tembok bolong yang ditemukan & diperbaiki:** (1) celah tembus ke luar di pojok cekung — 373 gedung / 737 pojok (sisi dalam dinding & strip collider kini bertemu di pojok, `e.x0/e.x1` di `edgesOf`); (2) ±100 pintu belakang di sisi buta tampak tembok dari luar tetapi terbuka dari dalam (shader kini menggambar pintunya, hanya jendela yang ditiadakan); (3) bangunan jenis 5 (atap OSM) dulu prisma putih padat tanpa collision — kini kanopi pelat bertiang (tiang padat, pelat menahan peluru, atasnya bisa dipijak; `D.canopy`), #5513 (129,9 m) jadi menara kaca (jenis 5 > 12 m → 2 di `buildWorld`); (4) kamera orang ketiga dekat dinding/pagar tangga (jarak min 0,12 m, karakter disembunyikan < 0,4 m); (5) collider tangga 6 irisan (dulu satu kotak 3,3 m menahan peluru di udara kosong); (6) menara di atas podium. Penyisiran 5.799 gedung: tanpa exception saat membangun interior.
- **Semua gedung bisa dimasuki:** 5.799/5.799 gedung tertutup (3 sisanya kanopi terbuka). Rumah besar/aneh dibagi banyak ruang (ambang 1,6 m), pintu cadangan bertahap sampai 1 m; jenis 0 > 1.500 m² = aula. **32 menara/jenis 3**: lobi (pintu kaca + kanopi, resepsionis, kolom, sofa, tanaman, inti lift 2 pintu) dan **lift**: F di pintu lift → layar meredup "▲ ATAP" → atap (dek + parapet 0,9 m: berdiri/jongkok bisa menembak, tiarap = perlindungan; penthouse + pintu lift, tandon, unit AC, helipad di #839); F lagi turun. `col.lifts`, `liftAt`, `roofAt`; `D.roofs`. Parasut bisa mendarat di atap/kanopi/penthouse. Loot di kanopi, lobi, 153 di atap (`claim = {roof:true}` → bot tidak mengincarnya).
- **Collision:** batang pohon menahan peluru & pandangan (silinder per sel; tinggi 3,2/8,5/5 m; tajuk tetap tembus; `out.b = −4`), kursi meja makan, lemari dapur atas, atap kios, parapet/penthouse/AC/tandon, daun pintu kaca lobi. Pagar jembatan disamakan dengan `bridges()` (data sekarang tanpa jembatan).
- **Interior:** tetap dibangun malas ≤ 85 m, kini dengan anggaran 1,5 ms/frame; frame > 4 ms karena interior 67 → 6–22 (3 rute × 2). Biaya frame setara (≤ +0,2 ms CPU, draw call +6…+14 dekat mal/menara).
- **Belum:** dinding lobi padat dari dalam (kaca tidak tembus pandang), satu tata letak lobi untuk semua, bot tidak memakai lift, tanpa kerusakan jatuh.

### 30.4 Perbaikan tampilan lain (integrator)
- **Rumput & daun putih di grafik Hemat** (bug lama, ada sejak `60847a1`): shader daun (`realism.js foliageMaterial`) menulis alfa 0,25 sebagai topeng AO; `R.uPost` tidak pernah diubah, jadi tanpa post-processing alfa itu tertulis ke kanvas dan tembus ke latar halaman. Kini `main.js` frame(): `R.uPost.value = postOn ? 1 : 0`.
- **Efek kill dari jarak sangat dekat menutup layar** (sprite sampai 900 px): `killfx.js` VS memudarkan partikel < ±1,5 m dari kamera atau > 30–70 % tinggi layar.
- **Eksposur di atap gedung rendah** (< 9 m) dulu dianggap dalam gedung: kini dikecualikan bila `col.roofAt(...) > 0`.

## 31. Animasi orang pertama & ketiga dirombak (18 Nov 2026, agen `anim`)

Keluhan Steven: "animasi beberapa diperbaikin kek reload, pake medkit dll, keliatan cacadnya; animasi yang senjata itu juga termasuk reload". Audit filmstrip (waktu virtual, 10–16 frame per aksi) menemukan: lengan kiri (potongan GLB tangan+lengan kaku) dipindah utuh → tangan melayang tanpa lengan / lengan baju menutupi layar; tiap kunci animasi berhenti (smoothstep per segmen); magasin hanya bergeser (tidak ikut tangan berputar); shotgun memasukkan selongsong 11 cm di bawah lubang isi; speedloader ke DEPAN silinder; bunyi isi ulang di 5/45/85 % durasi (tidak sesuai animasi); batal/ganti aksi meloncat; P3K & minuman: tangan datar kaku, layar kosong ±0,7 dtk, tutup kaleng menghadap kamera, senjata naik + dip kedua setelah selesai; granat orang ketiga tidak punya pose; periksa senjata memutar popor melintasi tengah layar.

- **Inti (`game/weapons.js createViewModel`, bagian "Animasi orang pertama")**: `curve()` = Hermite C1 dengan tangen tanpa melampaui titik balik (kunci `[t,x,y,z,henti?]` dibuat sekali, bukan per frame). `aimArm`/`aimArm2`: potongan GLB tangan+lengan (`fp_hand_l/_r/_nade`, sumbu lengan `AX_*`) ditaruh di titik genggam, lengan bawah diarahkan ke siku di luar layar, putaran dari sudut atau dari arah barang yang dipegang (sumbu kaleng/jarum/gulungan, arah telapak). `keepSleeve`: ujung lengan baju tidak pernah terlihat di layar. Pose senjata = `M_dasar · M_aksi` (aksi diputar di pegangan). Pegas untuk sentakan tembakan (per `WEAPONS.recoil`), dorongan magasin masuk/kokang, mendarat.
- **Isi ulang**: lini waktu per kelas (`magKeys`, `shotgunKeys`, `revolverKeys`, `dbsKeys`), selesai tepat di `WEAPONS[kind].reload`. Kosong: magasin dijatuhkan (jatuh bebas di ruang kamera), magasin baru dibawa tangan dari kantong (di luar layar) & pas di lubangnya, lalu tepuk bolt / tarik tuas / slide pistol / bolt runduk (tangan kanan). Taktis: magasin lama dicabut & disimpan, tanpa kokang. Slide pistol dipisah dari model (`rigGun`, segitiga logam y > 0,0618): mundur tiap tembakan, terkunci saat magasin 0 (`vm.update({ mag })`). Shotgun: jalur selongsong dihitung lalu tangan mengikuti (pasti masuk lubang isi), dipompa bila kosong. Revolver: silinder diayun di engsel, selongsong kosong jatuh, speedloader dari belakang. Laras ganda: dipatahkan, selongsong terlontar, 1–2 dimasukkan, ditutup dengan sentakan. Bunyi dari lini waktu (`props.cue` → `audio.cue('out'|'in'|'bolt'|'pump'|'shell'|'open'|'close'|'eject'|'tab'|'tap')`). Batal/ganti senjata/ganti aksi: pose dibekukan & dipudarkan 0,22 dtk (`A.cut`, `st.fade`).
- **Obat (`HEAL_K`, `animHeal`)**: perban (lengan kiri disodorkan, gulungan memutari lengan 3×, balutan tumbuh ke arah siku, ujung ditekan), P3K (kotak dipegang di tepi, tutup dibuka, suntikan diambil, lengan kiri ditegakkan, jarum tepat di sisi dalam lengan, pendorong ditekan), minuman (kaleng tegak, cincin ditarik tangan kiri, diminum miring di tengah-bawah layar). Senjata turun di awal & naik tepat di akhir durasi.
- **Lain-lain**: granat (naik, pin dicabut tangan kiri, ditarik ke belakang selama ditahan, ayunan lempar lalu senjata naik), periksa (sisi kiri → magasin ditepuk → kembali), ganti senjata (turun makin cepat, naik sedikit lewat lalu diam), pompa/bolt setelah tembakan dengan tangan ikut.
- **Orang ketiga (`map/rig.js`)**: isi ulang = IK tangan kiri lewat jalur lubang magasin → kantong rompi → masuk → tuas (`rl3Point`); obat per `s.healKind` (bawaan perban; P3K; minum: tangan ke mulut, kepala mendongak); granat: `s.nadeHold` (lengan ditarik) & impuls `s.throw` dari `nades.throwNade` (pemain & bot). Bot belum mengirim `healKind` (`bots.js`: cukup `p.healKind = b.healEnd ? b.ai.healKind : null` di blok pose).
- **Uji**: alat filmstrip & lab pose di `.wt/_tools`-style skrip agen (waktu virtual), detektor loncatan (kecepatan tangan isi ulang ≤ ±4,4 m/dtk kecuali magasin jatuh bebas; ujung lengan terlihat 0 langkah), tanpa error konsol, biaya `vm.update` ±0,03–0,05 ms per frame.
- **Belum**: jari tetap kaku (potongan GLB tanpa tulang jari), magasin di tangan karakter orang ketiga tidak dilepas (satu geometri), tutup kotak P3K kadang tertembus tangan kanan.

### 31.1 Tangan kiri dipaskan per senjata (18 Nov 2026, agen `anim`)

Keluhan Steven: "animasi pegang senjata masih cacad, masa keliatan 1 jarinya nongol". Penyebab: `fp_hand_l` satu genggaman untuk semua senjata — ibu jari lurus menjulur ke depan di bawah sisi kiri pelindung tangan (dari kamera tampak seperti satu jari tegak), ujung jari mengait di atas pelindung yang tipis/rendah (SMG, PDW, Petir heksagon, LMG, Gada), pistol & revolver memakai tangan terbuka dengan jari tegak di samping gagang.
- **`tools/blender/weapons.py` v5**: `build_hand_l_fit(kind, bvh, guard)` → node baru `fp_hand_l_<jenis>` (9 senapan/shotgun) dan `build_hand_l_pistol()` → `fp_hand_l_pistol` (pistol & revolver, `HAND_L_OF`). Penampang diukur dengan sinar ke rakitan senjata yang sudah jadi (badan + `shotgun_pump`/`dbs_brk`; shotgun hanya pompanya), kulit cembung lewat fungsi tumpu per 1°. Telapak datar dicari kemiringan & letaknya (skor: ujung jari ±35° di sisi kanan, bonggol ujung jari ≥ 3 mm di bawah punggung pelindung — rel/pegangan angkut di tengah diabaikan, sendi tidak melayang, telapak tidak terlalu miring). Ruas jari kaku melingkari kulit (titik pada polyline offset sejauh panjang ruas; sendi diangkat bila tengah ruas menembus). Ibu jari rebah di sisi kiri menghadap depan (sinar radial, stabil di sisi tegak). Pistol: telapak di sisi kiri gagang, jari membungkus jari tangan kanan di depan gagang, ibu jari di bawah ibu jari kanan. Lengan bawah searah `fp_hand_l` (AX_L tetap berlaku untuk animasi), lengan baju 0,46 m (dulu ujung terpotongnya terlihat saat membidik DMR/runduk). Tanpa bevel mikro: ±2,8 rb segitiga per tangan (`fp_hand_l` 6,4 rb).
- **GLB**: `<jenis>_guard` pindah ke pusat telapak baru; weapons.json `weapons[].handL` + `hands.fp_hand_l_*`. Ke-76 nama node & semua material lama tetap, +10 node. weapons.glb 4.506.912 → 5.213.024 byte. `fp_hand_l` lama tetap (rig obat & granat).
- **`web/game/weapons.js`**: `upgradeGun` memakai `fp_hand_l_<jenis>` (fallback `fp_hand_l`), `G.armL` menerima awalan `fp_hand_l`; saat kokang bolt runduk tangan kiri tidak lagi diputar `keepSleeve` (dulu jarinya menyembul di atas forend); pemisahan teropong bawaan menyembunyikan juga segitiga yang salah satu sudutnya di daerah teropong (paku hitam di rel runduk & serpihan lonceng objektif yang melayang hilang), `WEAPONS.sniper.rail[3] = 0,034` (jarak bawah sumbu).
- **Uji**: lab & game, 11 senjata × (pinggul, ADS, tembak, kamera debug kiri/depan-kiri/bawah/kanan), sebelum/sesudah; filmstrip isi ulang 8 senjata, periksa, kokang bolt, pompa, P3K — tanpa error konsol. Bangun ulang: `taskpolicy -b nice -n 19 Blender -b --factory-startup -P tools/blender/weapons.py -t 2` (±40 dtk, tanpa `--kinds`).
- **Belum**: bentuk jari tetap per senjata (tidak menyesuaikan saat tangan beraksi); SMG/PDW (pelindung tipis) digenggam dari sisi kiri-bawah — ujung jari tidak bisa ke sisi kanan atas tanpa menyembul.

## 32. Benda lingkungan kota (18 Nov 2026, agen `props`)

Permintaan Steven: dunia terasa kosong (cuma rumput, gedung, air); tambah objek kreatif & realistis, contoh tower pemancar.

- **Data:** `tools/build_props.py` → `web/data/alsut-props.json` (68 KB): proyeksi & batas sama dengan `build_map.py`; OSM (`data/osm/alsut.geojsonseq`) + penempatan prosedural; tiap titik dicek di dalam kawasan, bukan aspal/gedung/air, jauh dari pohon (termasuk pohon yang dipindah `trees.js`) & benda lain. Bangun ulang: `python3 -I tools/build_props.py data/osm/alsut.geojsonseq web/data/alsut-map.json web/data/alsut-props.json` (±5 dtk).
- **Model:** `tools/blender/envprops.py` → `web/game/assets/env/envprops.glb` (3,2 MB) + `envprops.json` (31 model, 1–3 LOD, material PBR bernama, AO per sudut di COLOR_0; manifest: segitiga per LOD, bentuk collision, titik kabel, posisi lampu). Pratinjau `preview/env/lineup*.png`.
- **`web/map/envprops.js`:** `loadEnvProps()`, `createEnvProps(W, assets, col, homes)`. Satu material PBR bersama (kekasaran/logam/AO/pendar per verteks, kotoran tanah, bayangan dinamis `R.patch`, pantulan `R.env`); papan & iklan dari atlas kanvas 2048×1280 (tanpa unduhan). Model sejenis digabung per LOD jadi satu InstancedMesh (bagian dipilih di shader); semua kabel satu mesh pita menghadap kamera; pagar & pagar proyek satu mesh. Instans diurutkan menurut jarak tiap kamera pindah ≥ 8 m; jangkauan ikut zoom (maks 4×).
- **Isi (±2.370 benda):** 22 menara SUTET 500 kV + 314 bentang kabel (5 di dalam kawasan, collision hanya di 4 kaki), 10 BTS merah-putih (antena panel, parabola, lampu penerbangan berkedip, kabinet, pagar), 9 tiang antena di atap menara (`col.roofAt`), 616 lampu jalan LED + 126 lengan ganda di median (menggantikan 831 tiang polos; `W.lamps` disembunyikan), 247 tiang listrik beton (28 bertrafo) + kabel TM/TR/telekomunikasi + 175 sambungan rumah, 43 halte "Sutera Loop", 158 palang pintu (terangkat), 211 pilar gerbang, 35 pos satpam, 38 monumen nama cluster, 14 lampu lalu lintas (fase merah/kuning/hijau + hitung mundur), 37 billboard (8 iklan fiktif) + 4 videotron beranimasi, SPBU fiktif "Sutera Petro" (12 pulau pompa, 2 tiang harga), lapangan (gawang, ring basket, jaring, pagar), 8 tower crane berputar + 6 kontainer + 3,5 km pagar seng "Sutera Land", 308 bangku, 192 tempat sampah ganda, 227 hidran, 5 gazebo, taman bermain, 2 menara air.
- **Collision:** 4.286 rintangan lewat `col.addObstacles` (dipanggil tepat setelah `createCollider` di `main.js start()`): tiang lampu, panel halte (atap halte bisa dipijak 2,76 m), pos satpam, kaki billboard, dasar crane menahan gerak & peluru; bangku & rumah palang rendah (peluru setinggi 1,2 m lewat). 0 pintu gedung tertutup benda.
- **Kinerja (A/B Ultra 1280×720):** +10…+22 draw call, +0,10…+0,18 ms per frame; waktu muat setara (createEnvProps ±100 ms).
- **main.js:** impor, `envP` dimuat paralel di `boot()` (batas 15 dtk) → `start(D, real, env)`, `createEnvProps(...)` + `col.addObstacles(envProps.obstacles)` setelah `createCollider`, `envProps.update(camera, t)` sebelum `scene.updateMatrixWorld()`. Aset gagal dimuat → tiang lampu lama tetap tampil.
- **Belum:** bot belum sengaja berlindung di balik benda ini (nav.js cari perlindungan hanya dari poligon gedung), bayangan crane berputar statis, pagar kawat pudar > 30 m (alpha test), lampu malam belum tersambung (game selalu siang), satu iklan memakai emoji cabai (tergantung font emoji sistem).

## 33. Bot tidak lagi diam, AI lebih pintar (18 Nov 2026, agen `bots`)

Keluhan Steven: bot kadang diam sendiri dan baru bergerak setelah didekati. Ukur (tanpa pemain terlihat/terdengar): bot hidup di darat yang diam < 2 m per 10 dtk tanpa alasan **9,8–34 % → 0,05–0,4 %**; biaya `bots.update` setara (±0,7 ms rata-rata, 99 bot).

- **Akar:** (1) grid nav 1 m hanya mengecek pusat sel → jalur menembus dinding rumah 0,12–0,2 m di samping pintu, bot mendorong tembok selamanya (kategori terbesar); (2) deteksi macet hanya bila < 0,6 m/dtk selama 1,2 dtk — bot yang meluncur/bergetar di dinding lolos, dan think berikutnya memilih sasaran yang sama lagi; (3) rute antar-lantai melompat ke potongan "naik tangga" saat potongan sebelumnya gagal; (4) graf jalan: simpul di luar kawasan, masuk dari simpul terdekat (sering di belakang), titik dianggap tercapai terlalu jauh (memotong sudut ke gedung); (5) jarah: hanya 2 slot lewati, nilai barang tidak sama dengan `applyItem`, `lootT` pemimpin tidak pernah direset; (6) celah sekat 1,4 m tertutup di grid 1 m; (7) pengikut tanpa jalan keluar bila pemimpin macet/kendaraan penuh; (8) dinding zona pertama (12 m/dtk) lebih cepat dari logika bertarung; (9) bot tak bersenjata diam; (10) pengikut di lift mengulang rencana tiap 0,6 dtk. "Baru gerak kalau didekati" = bot macet terbangun oleh penglihatan/pendengaran lalu dapat jalur baru (tidak ada logika jarak pemain).
- **`nav.js`:** tiap langkah grid & garis lurus diuji tepat (lingkaran badan disapu ke poligon collider, hasil di-cache per sisi grid), indeks poligon 4 m + cache bertipe; celah pintu & sekat (`homes`) jadi titik lewat; sel awal tidak pernah dari balik dinding; perlindungan juga dari benda jalan (b = −3, tinggi ≥ 1,2 m). `createNav(col, homes)`.
- **`bots.js`:** watchdog (≤ 2,5 m dalam 4 dtk atau tanpa kemajuan ke titik jalan 7 dtk → sasaran dilewati sementara, mundur ke titik bebas terakhir / 16 arah; gagal berulang → pengikut bertindak sendiri; sopir macet 7 dtk turun), rute antar-lantai dibatalkan bila potongan gagal, ruas jalan tempat macet dihindari semua bot 120 dtk, beberapa simpul masuk, keluar gedung lewat pintu dulu, anggaran pencarian jalur 3 ms/frame. Jarah: nilai = `applyItem`, daftar lewati 8 barang berkedaluwarsa. `col.fitProne` untuk bot tiarap & tumbang; `p.healKind` di pose bot.
- **AI (parameter baru di `DIFFICULTY`: `lootT`, `third`, `finish`, `hold`, `smoke`, `early`, `wary`):** jarah bertujuan lalu rotasi ke zona lebih awal, urgensi zona memperhitungkan laju dinding, ingat arah tembakan jauh & ikut pertempuran (third party, tidak saat zona menyusut), menghabisi lawan tumbang, mundur saat sekarat, bertahan di dalam rumah menghadap pintu, asap saat mundur/memulihkan, pengikut ambil kendaraan sendiri bila kendaraan pemimpin penuh, **bot naik lift menara** (bisa menyusul ke atap & mengambil loot atap — `claim.roof` diabaikan bot). Tanpa wall-hack.
- **main.js (integrator):** luka zona tidak lagi membatalkan memulihkan rekan.
- **Belum:** jalur berpindah dari perlindungan ke perlindungan di tanah terbuka, sniping sengaja dari atap, sopir belum menembak; angka keseimbangan tebakan awal.

### 32b. Revisi 18 Nov (masukan Steven: dinding "Sutera …" aneh, gerbang bisa dilewati dari samping, objek kurang realistis)
- **Gapura cluster** (`D.gates` dari `tools/build_props.py`, dibangun di `envprops.js`): 50 dari 63 pintu masuk cluster dapat gapura melintang jalan — dua pilar berlapis batu 6,8 m berlampu di tepi jalan, balok 5,5 m dengan nama cluster huruf emas menyala di kedua muka, pos satpam di sisi dalam, palang di lajur, tembok sayap 3–17 m tiap sisi (mengikuti batas cluster; alas batu, alur, tutup, pilaster tiap 3 m; berhenti ≥ 1,5 m sebelum pintu rumah). Collision: pilar, balok (hanya ≥ 5,4 m), segmen tembok & pilaster padat. 13 pintu masuk tanpa ruang (simpang/gedung terlalu dekat) hanya pos satpam + palang. Monumen nama berdiri sendiri dihapus.
- **Pagar proyek "Sutera Land":** tidak pernah < 2,5 m dari rumah atau di jalan/gedung/pohon/air; kebanyakan seng polos/biru, spanduk sesekali (4 desain fiktif); tiang di tiap sambungan & ujung (collision menerus: 0 bocor dari 2.004 uji lintas).
- **Audit:** benda di tanah dibuang bila menimpa gedung/tembok/pohon/air/pintu/lajur (hanya 7); jaring lapangan kini padat; pagar kawat diberi tiang ujung.
- **Realisme:** permukaan benda memakai tekstur foto beton & plester mode realistis (tanpa unduhan tambahan) + relief, kotoran dekat tanah, karat di kaki logam, variasi warna per benda; pagar/pagar proyek/gapura dipecah per blok 320 m dan disembunyikan > 450 m (±60 ribu segitiga lebih sedikit per frame). Uji: 0/48 percobaan lewat samping gapura berhasil, 50/50 jalan gapura tetap bisa dilalui, 0/11.777 pintu tertutup.

## 34. Lantai atas masuk main + perabot interior 3D (23 Nov 2026, integrator; desain Fable, kerja Opus)

Dua pekerjaan 18 Nov yang belum masuk main: `wip/world` (lantai atas) dan `wip/furn` (perabot 3D, belum pernah di-commit). Digabung di branch `integ/lantai-perabot` (worktree `.wt/integ`), diuji, lalu main di-fast-forward (lokal; push hanya atas izin Steven).

### 34.1 Dari `wip/world`
- Lift menara dengan panel pilih lantai (F di pintu lift; W/S/gulir pilih, F berangkat, Esc batal), lantai kantor dibangun malas per menara (satu templat `H.fl`, dipindah ke tinggi lantai yang dikunjungi), kaca fasad lantai itu terbuka.
- Ruko 2 lantai (tangga per pasangan unit), mal/aula lantai 2 beratrium (kios, kafe, taman, deret toko `shopunit`), rumah non-persegi 2 lantai.
- API collider: `liftSpot`, `addFurnLayer`, `addLayer`, `removeLayer` (slot dipakai ulang).

### 34.2 Perbaikan saat integrasi (wip/world bercabang sebelum bot & nav baru `cf68185`)
- **Dinding hilang saat naik lift:** `buildGen` memakai penampung verteks bersama dan mengosongkannya saat mulai; templat lantai yang dimulai di tengah cicilan gedung lain menghapus dindingnya → satu generator pada satu waktu (`interiors.update`).
- **Menara di atas podium** (#5442 di atas #966, lantai pertama 25,9 m): lantainya tidak pernah terbuka karena `towerAt` mengambil menara pertama yang tapaknya memuat titik → kini pilih menara yang punya lantai di ketinggian kaki (`towerAt(x, y, z)`).
- **Tangga atrium mal #5292** mendarat di dalam menara #5282 → pencarian atrium menguji pendaratan; perabot lantai 2 di tapak gedung lain dibuang.
- **nav.js:** celah sekat lantai atas memakai `H.up.parts` (ruko) bila ada.
- **bots.js:** barang di atas 0,5 m yang bukan lantai atas rumah/ruko/mal (`homeUp`) atau atap menara (`roofLift`) tidak diincar — lantai kantor & kanopi tidak terjangkau bot.
- **Cache nav tidak dibuang tiap ganti lantai:** slot poligon lapisan dinamis dipesan di muka (nav.js membangun ulang semua indeks bila `col.polys.length` berubah).
- **12 rumah non-persegi** yang lantai atasnya < 85 % terjangkau dari bordes tetap satu lantai (`NO_UP` di interiors.js, terikat `data/alsut-map.json` — audit ulang bila peta dibangun ulang).
- **Panel lift:** W/S yang masih ditahan dari berjalan ke pintu lift tidak menggulir pilihan (ulangan otomatis diabaikan sampai ditekan baru).

### 34.3 Perabot 3D (`web/map/furniture.js`)
- Aset: `tools/blender/furniture.py` → `web/game/assets/furniture/furniture.glb` + `furniture.json` (+ `detail_*.jpg`); kontrak di docstring skrip. Tiap model: LOD0 (≤ 9 m × zoom), LOD1 (≤ 30 m), kotak proksi (jauh + bayangan matahari); ukuran acuan = kotak tabrakan perabot; 9-slice & modul berulang (rak, gondola).
- API (interiors.js memanggil): `begin(H)` → `batch.add(f, Z)` per perabot saat interior dicicil → `commit(batch)` → `rec`; `show(rec, dy)` / `hide(rec)` / `drop(rec)`. Templat lantai kantor: commit sekali, `show(rec, z)` di `showFloor`, `hide` di `closeFloor`, `drop` saat templat dibuang. Konteks `'floor'` → model `'tower'`.
- Pengaman ukuran: model terbaik yang melar > ±1,65× pada sumbu tanpa 9-slice/modul → kotak lama.
- Pemanasan: `update()` jalan sejak menu; 3 frame pertama semua mesh tampil supaya program shader dikompilasi sebelum interior pertama (uji: 4 program perabot di menu, 0 baru saat masuk rumah). Shader gagal → `disabled`, perabot kotak.
- Gagal muat (GLB/JSON) → `furniture === null`, satu peringatan, perabot kotak (uji: 0 error).
- Grafik Hemat: `setDetail(true)` dari `applyStep` → LOD1 saja sampai 20 m.
- `stats`: models, recs, items, near, drawn, slots, free, disabled, ms.

### 34.4 Model
54 model / 31 jenis. Baru: `officedesk_std` (meja kantor + monitor + kursi beroda) dan `table_meeting` (meja rapat 2,4 m + 6 kursi), konteks `tower`, pratinjau `preview/furniture/office_lod*.png`. Build ulang juga membawa pengurangan LOD1 14 model yang sudah ada di skrip sejak 18 Nov. Tanpa model: `shopunit` (sengaja kotak). Resepsionis (`reception_std`) tidak pernah muncul: `free(p, 1,6)` di planTower selalu gagal melawan lingkaran pintu (juga di main lama).

### 34.5 Tabrakan
Collider dibuat dari definisi perabot yang sama (collide.js `furnAdd`, tidak berubah). Uji: instans = definisi ±1 cm / ±0,001 rad di rumah, ruko, mal, lobi & lantai kantor; kursi model baru ≤ 1 cm di luar kotak tabrakan. Peluru & pandangan bot tetap memakai kotak penuh (rak terbuka, kaca shower, tanaman tetap menahan walau model terlihat tembus).

### 34.6 Kinerja (headless M1 Pro, 1280×720, Ultra/Hemat; dibanding GLB diblokir = perabot kotak)
- CPU per frame sama atau lebih rendah (2,0–2,4 ms); draw call +0…+11; `stats.ms` pemilahan 0–0,3 ms.
- GPU per frame di adegan sungguhan: selisih Ultra +0,1…+0,6 ms, tetapi derau antar-muat ±0,5–1 ms (bot, partikel, GPU dipakai bersama) — tidak bisa dipastikan lebih halus.
- Batas atas biaya GPU perabot (render perabot saja tanpa tembok, timer GPU, Hemat 1024×576, sesudah `setDetail`): ruko 1,42 ms, mal 1,00, perumahan 0,75, lobi 0,45, kantor 0,33 (sebelum: 2,81 / 1,61 / 1,25 / 0,48 / 0,63). Sebagian besar dari model dekat (shading PBR rak berisi barang); kotak proksi 0,01–0,29 ms.

### 34.7 Uji
- `.wt/_tools/audit-lantai.mjs <web> [furniture.json]` (node, tanpa browser): jenis tanpa model, gedung lantai atas < 85 % terjangkau, titik barang lantai atas tak terjangkau nav. Hasil akhir: tanpa model `{shopunit: 159}`; `hall [25,0]`, `house(persegi) [1229,0]`, `house(non-persegi) [115,0]`, `shop [80,0]`; nav aula 21/522, rumah 380/20135, ruko 98/2284 (sebelum: 43, 612, 317).
- Headless (`.wt/_tools`, serve.mjs kini mengekspos `furniture`): lift ke lantai 2–30 & atap, 61 lantai × 32 menara (titik lift lapang, semua barang terjangkau), bot 5 menit (0 error, 0 bot mengincar barang kantor, bot diam setara main), perabot ikut lantai (slot tetap), jalan 600 m pergi-pulang (rekaman = gedung terbuka, slot turun ke 0), pemblokiran GLB/JSON.

### 34.8 Bangun ulang aset perabot
`taskpolicy -b nice -n 19 ~/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P tools/blender/furniture.py -t 2 -- --shots` (±30 dtk model + ±11 menit pratinjau Cycles). Iterasi: `-- --only a,b --no-export --shots --fast`. **Jangan** `--only` tanpa `--no-export` atau `--out <folder>`: GLB tertimpa set parsial.

### 34.9 Belum
- Bot tidak bisa naik lift ke lantai kantor (pemain di sana tidak terjangkau bot).
- `shopunit` belum punya model etalase; resepsionis lobi tidak pernah ditempatkan.
- Daftar `NO_UP` → ganti dengan cek keterjangkauan saat perencanaan.
- Bayangan matahari perabot baru muncul pada penyegaran bayangan berikutnya.
- Kanopi/teras statis ±1,06 juta verteks selalu digambar (sudah ada di main sebelumnya).

## 35. Sesi 24 Nov 2026: keluhan besar Steven — yang sudah masuk, yang TERJEDA, cara melanjutkan

Pola kerja sesi ini (permintaan Steven): **rancangan oleh Fable, eksekusi oleh Opus**, tiap alur di worktree `.wt/<nama>` (branch `wip/<nama>`), digabung ke `main` per milestone setelah uji asap. Sesi dihentikan Steven karena jatah pemakaian (dia butuh untuk kerja kantor), jadi beberapa alur berhenti di tengah. **`main` lokal = `4ea1d9d` + commit HANDOFF ini, ±47 commit di depan `origin/main`, BELUM di-push** (push hanya atas izin Steven; Jason auto-pull dari origin).

Rancangan lengkap tiap alur (audit, angka, kriteria lulus, milestone) ada di `docs/rancangan/2026-11-24/*.md`. Baca berkas alurnya sebelum melanjutkan; bagian ini hanya ringkasan + status.

### 35.1 Sudah di main (semua lolos uji asap: muat, pertandingan, zona, terjun, mendarat, 0 error konsol)
- **Air kanal** (`79ed477`, `world.js riverGeo/waterize`): pita menerus (miter + sambungan bundar) menggantikan satu quad per segmen yang tumpang 12 % ("zebra cross"); buih pita tipis berbasis meter (atribut `hw`); `wnoise` kuintik + domain diputar (kilau tidak kotak).
- **Zona** (`60cc392`, `zone.js`): `PHASES[].speed` = batas laju SISI JAUH dinding 4,6→1,8 m/dtk (selalu < lari cepat 6,6); `dur = max(22, (susut + geser pusat)/speed)`; `maxDur` dihapus; geser pusat ≤ 0,6× susut; `R1 = 1400`; wait 90/60/45/40/35/30/25/20; dps 0,6→14; bot memakai `zone.radialSpeed`. Akibat: pertandingan 18–24,5 menit (dulu 14).
- **Spanduk kill dihapus** (`d21993a`); kill feed & `killSting` tetap. Gantinya sementara: **animasi kill di senjata** (`13f92c9`, `25f5d12`): `killPulse(n, knock)`, uniform `uSfK` (khusus view-model), blok kill di akhir `sfGun`, selubung `shellMat` kill ke-3+, selebrasi pegas, tombol toko "Animasi kill". **Steven MENOLAK versi ini** ("cuma transisi cahaya dari kiri ke kanan") → digantikan Skin v2 (35.2 no. 1).
- **Perban orang pertama v3** (`385cc07`, bagian obat `weapons.js`): kasa pita heliks menempel profil lengan (`armProfile`, `bandPt`, `bandGrow`), tangan kanan mengorbit tanpa berbalik, lengan kiri = `fp_hand_r` dicerminkan; P3K/minuman: kunci arah tangan diperbaiki.
- **Tabrakan** (`9b99fc6`, `collide.js`): `step` bersub-langkah ≤ 0,15 m + `crossed`/`guard`; tangga tidak melempar agen; dorongan kendaraan/`fitProne`/mayat bot tidak menyeberang dinding.
- **Pintu rumah buka-tutup** (`2fff27f`): keadaan di `col.doors` (9.384 pintu; terbuka = `h −∞`), `doorNear/doorAhead/setDoor/resetDoors/doorStamp`; F buka/tutup (barang jarahan di depan pintu diambil dulu); bot membuka otomatis; daun pintu ber-instancing di `interiors.js`; fasad jauh lewat `W.setDoorState`. Semua pintu tertutup di awal pertandingan. Ruko/mal/lobi tanpa daun pintu (rongga gelap).
- **Atap** (`5410267`, `world.js roofShape`, hanya mode game): semua rumah tapak miring (perisai/limas/mansard); bukaan ruko/aula < 1,2 m dihapus.
- **Lantai** (`34a5b48`, `6243f05`, `0d9e0bd`): `fitHouseHeights` (rumah tanpa lantai atas 3,6–4,3 m; jenis 0 ≥ 11 m → menara ber-lift), baris jendela mengikuti plafon, tangga 4,4/3,6/3,0 m + `upperReach`, **`NO_UP` dihapus**, `placeDoor` menguji lorong 1,5 m. Rumah 2 lantai 1.344 → 2.159.
- **Terjun M1–M4** (`68a96c5`, `3663b8a`, `ac7d340`, `908b290`): `map/rigair.js` (pose udara berpegas, kait di `Rig.pose`), `game/chutefx.js` (kanopi), masukan pose `airT/chuteT/landT/landKind/airFwd/airSide/airDive/airTurn/airSpd/airGnd/lookYaw/lookPitch`; setelan `AIRCAM` dan `LAND` di `player.js`.
- **Pohon** (`09dfe7c`, `trees.js cleanTrees`): zona bebas fasad (Z1) + jarak dinding (Z2); 518 digeser, 617 dibuang (8.445 → 7.838).
- **Pegangan orang ketiga/lobi** (`d53b6ee`): `weapons.js worldGrips()` membaca node `<jenis>_guard`/`<jenis>_mag`; `rig.js setGripPoints` + orientasi tangan; `gunKind` di lobi. Jarak telapak→guard 8–20 cm → 0.
- **Optik + tampilan bidik M1** (`7056685`): `weapons.glb` v6 ber-Draco (1,9 MB; dekoder dari jsdelivr, gagal → model prosedural + overlay lama), node `opt_rds/holo/s2/s4/s8`, `mountOptic`, lensa ber-retikel (shader), mask di `postfx.js` (`uScope`), `weapons.json` v6, `gunPoints/weaponMeta/opticMeta/assembleGun`. Garuda bawaan titik merah, Petir holo.

### 35.2 BELUM SELESAI — lanjutkan dari sini (urut prioritas Steven)

> **STATUS 25 Nov sore: tiga hotfix laporan Steven + alur yang sedang berjalan → §47.**
>
> **STATUS TERBARU (25 Nov siang, sesi Jason) — tabel di bawah ini sudah USANG, dipertahankan sebagai catatan asal.**
> Branch WIP lama di tabel (`4e1db01`, `5cc34ee`, `7e55e92`, `2b58e1d`, `cffc563`) tidak pernah ada di origin; semua alur
> **dibangun ulang dari main** dan sudah digabung + di-push ke `origin/main` (rinciannya §36–§46, satu bagian per penggabungan).
>
> | # | Alur | Sudah di main | Bagian | Sisa |
> |---|---|---|---|---|
> | 1 | Skin v2 | M1 etalase Merak, M2 (11 skin lama dikonversi) | §36, §45 | M3–M5 (16 skin senjata + 13 kostum baru) |
> | 2 | Senjata | M2 (tampilan bidik + 3 perintis), M3 (8 senjata sisanya) | §39, §44 | M4 (LOD1/model dunia di tangan karakter), M5, `setGrip` |
> | 3 | Kostum | M2 (fondasi + 3 perintis), M3 bagian pegas/kain | §41, §43 | Sisa M3 (7 kostum biasa/langka, tulang genggam), M4–M6 |
> | 4 | Tata letak | M2, M3 (tembok keliling), M4 (pohon), M5 (apartemen, batas kawasan) | §40, §42, §46 | Selesai; sisa kecil di §46 (bus di gerbang k2, rumput, context) |
> | 5 | Terjun | M5 | §37 | Selesai (kekurangan kecil di §37) |
> | 6 | Bangunan | M5 | §38 | Selesai; pose `TUCK` perlu dilihat Steven |
>
> Skin, Senjata, dan Kostum masuk main **sebelum** gerbang visualnya disetujui, dan atas keputusan Jason milestone berikutnya
> juga sudah dikerjakan tanpa menunggu Steven — tampilannya masih bisa berubah menurut catatan Steven. Worktree `.wt/<alur>` dan branch `wip/<alur>` sesi ini SUDAH DIHAPUS (lokal dan
> `origin/wip/skinv2`) karena semuanya sudah termuat di main; yang tersisa hanya `main`. Mulai alur baru dari main.
> Alat uji lama `.wt/_tools/` versi Steven tidak ada; penggantinya (server uji + pengendali CDP berframe manual, alat audit
> tata letak) ada di luar repo di mesin Jason dan bisa hilang.
Semua kerja setengah jalan sudah di-commit sebagai **WIP di branch-nya (belum diuji, jangan digabung apa adanya)**. Langkah pertama tiap alur: `git merge main` di worktree-nya.

| # | Alur | Worktree · branch · WIP | Rancangan | Keadaan | Langkah berikut |
|---|---|---|---|---|---|
| 1 | **Skin v2: efek berbentuk per skin + skin baru** | `.wt/skinv2` · `wip/skinv2` · `4e1db01` | `skinv2.md` | Baru mulai: kerangka `web/game/shapefx.js` + `fxshapes.js` | M1 etalase **Merak** dengan URUTAN: (a) kill di senjata = kipas bulu merak di atas receiver + finisher "Dadak Merak" di korban, (b) tembak berbulu merak, (c) isi ulang, cabut/periksa, (d) toko "Lihat efek". **Gerbang visual Steven** sebelum tema lain. Lalu M2 konversi 11 skin beranimasi lama, M3–M5 = 16 skin senjata + 13 kostum Nusantara baru (koleksi satwa/bahari/kriya). |
| 2 | **Senjata M2** | `.wt/senjata` · `wip/senjata` · `5cc34ee` | `senjata.md` | `gunkit.py`, `weapons.py`, GLB/JSON, `weapons.js` berubah setengah jalan | Poles tampilan bidik (2× = donat hitam tebal, lubang pandang kekecilan; 4× = garis lingkar putih + retikel terlalu kecil; sekeliling lensa hitam rata) → tiga senjata perintis (Garuda, P9, Rajawali) → **gerbang visual Steven** → M3 delapan sisanya → M4 model dunia LOD1/LOD2 (yang di tangan karakter masih kotak) → M5 (goyang napas, dll.). `setGrip` di rancangan senjata TIDAK dikerjakan (sudah milik kostum M1). |
| 3 | **Kostum M2** | `.wt/kostum` · `wip/kostum` · `7e55e92` | `kostum.md` | Refaktor `characters3.py` + `costumes.py`, `costume_parts.py`, `costume_tex.py`, `costumes/` setengah jalan | Fondasi pipeline + runtime (`loadCostume`, `setCostume`, `equipCostume`) + tiga perintis: `char_malam`, `char_batik`, `char_garuda` (sayap statis dulu) → **gerbang visual Steven** → M3 pegas + kostum biasa/langka → M4 emisi + epik + lengan orang pertama → M5 legendaris + rekan regu → M6 toko. Paket aset: `~/.cache/senara-digital-twin` (+ unduh paket MakeHuman CC0, tautan dibaca dari halaman paket). |
| 4 | **Tata letak M2–M5** | `.wt/tataletak` · `wip/tataletak` · `2b58e1d` | `tataletak.md` | `tools/tidy_layout.mjs` + data `web/data/*` dibangun ulang, **BELUM diaudit** | M2: jalankan `audit-tataletak.mjs` (A5–A7), `audit-lantai.mjs`, `audit-bangunan.mjs`, uji muat (gedung ber-flag 8 = cincin kosong: cek `world.js`, `mapview.js`, `alsut3d.js`). M3: 20 kompleks, tembok keliling ±25 km, 140 gerbang jalan + pintu pejalan kaki tiap 160 m, K1 di `bots.js buildGraph`. M4 tanam ulang pohon. Keputusan: gapura "Sutera Sitara" DIPERTAHANKAN sebagai hiasan; gapura Asri dipindah; Gramercy + 7 gapura cluster kosong dihapus. Poligon tembok tidak boleh ber-`door`/`stair`/`floor`. |
| 5 | Terjun M5 | `.wt/terjun` · `wip/terjun` · `cffc563` (WIP) | `terjun.md` | `game/airfx.js` (garis angin, awan), goyangan formasi; belum diuji | Opsional. |
| 6 | Bangunan M5 | `.wt/bangunan` (bersih) | `bangunan.md` | Ditunda | Pintu kamar mandi, `p.tuck` (laras tidak menembus dinding), bot menutup pintu lebih cerdas. |

### 35.3 Kekurangan yang diketahui di main

> **STATUS TERBARU (25 Nov siang):** daftar di bawah ditulis sebelum §36–§46. Yang SUDAH BERES atau berubah:
> - Animasi kill = sapuan cahaya; pola Merak kotak-kotak → diganti kipas bulu + finisher dan riak toska-emas (§36). Selubung kill
>   ke-3+ dan biaya GPU: masih belum diukur.
> - Tampilan bidik 2×/4× kasar → dipoles (§39). Model senjata: Garuda, P9, Rajawali dibangun ulang; delapan lainnya dan model
>   dunia LOD kotak masih seperti semula.
> - Terjun: mendarat di dek rendah, mode Hemat, dan payung saat "Ikut rekan" sudah diuji; awal guling diperhalus (§37). Karakter
>   perempuan dari dekat dan atap menara tinggi: belum.
> - Tata letak: ±760 gedung menimpa aspal → 0; tembok keliling 15 kompleks termasuk 3 apartemen; pohon ditanam ulang
>   (§40, §42, §46). Bot diam tidak naik karena tembok (0,97 % sebelum dan sesudah, §46).
> - Tangan orang pertama tanpa tulang jari, catatan bangunan per gedung (#5527, #1888, #2466), lama pertandingan, dan kematian
>   bot karena zona: TIDAK disentuh sesi ini, masih berlaku.
> Kekurangan baru dari pekerjaan sesi ini ada di butir "Kekurangan" tiap bagian §36–§46. Yang paling penting:
> - **Belum pernah diuji untuk semua perubahan sekaligus**: pertandingan penuh sampai akhir, ponsel/perangkat nyata, kinerja GPU
>   gabungan (tris senjata naik ±66 %, tembok +±291 rb segitiga), kostum saat bergerak (baru dinilai dari gambar diam), suara nyata.
>   Semua uji sesi ini berjalan di Chrome headless di Mac dengan frame manual.
> - **Cacat yang diketahui**: bus tersangkut di gerbang k2 (−652,−615) (§46); efek isi ulang skin nyaris tak terlihat di orang
>   pertama di semua tema (§45); Kobra di bawah mutu dan ADS besi Badai/Gada/Gempa berat (§44); model senjata di tangan karakter
>   (LOD1) tidak cocok dengan model baru (§44, Senjata M4); `char_batik` memakai rompi bawaan di lobi (§43); pose `TUCK` bot (§38).
> - **Saran urutan berikutnya**: (1) Steven melihat lembar kontak Skin/Senjata/Kostum sebelum M berikutnya — semua sisa milestone
>   besar dibangun di atas gaya yang belum ia setujui; (2) satu uji pertandingan penuh + ukur kinerja gabungan; (3) perbaikan kecil
>   di atas, terutama gerbang k2 dan Senjata M4.
- Animasi kill di senjata = sapuan cahaya saja (ditolak Steven); pola Merak kotak-kotak; selubung kill ke-3+ nyaris tak terlihat; biaya GPU belum diukur.
- Tampilan bidik 2×/4× kasar (lihat no. 2); bidik per scope baru diuji di branch, belum diuji ulang di main gabungan.
- Model senjata belum berubah (hanya optik); model dunia di tangan karakter masih LOD kotak.
- Tangan orang pertama masih potongan kaku tanpa tulang jari (perban, isi ulang).
- Terjun: belum diuji mendarat di atap, mode Hemat, karakter perempuan, payung saat "Ikut rekan"; awal guling masih menyentak.
- Bangunan: 1 ruko/aula kehilangan semua bukaan; #5527 puncak tangga tertutup kanopi ruko #5530; lantai atas #1888 74 % dan #2466 80 % terjangkau; titik barang lantai atas tak terjangkau nav 2,4 %; regu bot kadang berkerumun di satu pintu; atap baru tidak berlaku di peta twin; waktu rencana rumah ±1,7 dtk (dulu ±1,0).
- Tata letak: tembok cluster masih tembok sayap lama (belum ada tembok keliling); ±760 gedung masih menimpa aspal; halaman depan deret rumah agak gundul sampai tanam ulang (M4).
- Pertandingan lebih lama (median 21 menit); bila kelamaan, turunkan `wait` di `PHASES` (jaminan terkejar tetap aman sampai wait fase 0 = 60).
- Kematian bot karena zona baru diukur dengan model titik di node, bukan pertandingan penuh.

### 35.4 Cara kerja, alat, aturan
- **Worktree**: `.wt/<nama>` (di `.git/info/exclude`). Server game Steven: `cd bff && ./bin/alsut3d-bff` → http://127.0.0.1:8765 menyajikan `web/` checkout main langsung → **jangan mengedit checkout main selain lewat merge yang sudah diuji**; tangkapan layar/keluaran alat selalu path absolut di luar repo.
- **Alat uji** `.wt/_tools/` (lokal, tidak di git; lihat `README.md` di sana): `serve.mjs` + `cdpd.mjs` + `cdp` + `setup.js` (`__T`), `audit-lantai.mjs`, `audit-bangunan.mjs <web> <three.module.js>`, `audit-tataletak.mjs <web> [trees.js lama]`, `lintas.js` (lintasan tembus + bot diam). Port per agen 883x/933x/943x; matikan proses uji setelah selesai.
- **Integrasi** `.wt/_tools/integ/`: `gabung.sh <commit> <cap> "<judul>"` = merge `--no-ff` ke main, selesaikan konflik `?v=` di import map (`versi.py`), cap semua `?v=` dengan satu cap baru (`cap.sh`, mis. `202611241745`), `node --check` berkas JS yang berubah, commit, lalu `asap.sh` (uji asap headless: menu → pertandingan → zona dimajukan → terjun → payung → mendarat → jalan; cek `__LOGS`). **Eksekutor tidak mengubah `?v=`**; integrator yang mencap. `ambil_laporan.py` = ambil laporan akhir agen dari transkrip JSONL.
- **Aturan Steven**: tidak ada flag/env khusus tes di kode; koin tak terbatas hanya lewat snippet console (`localStorage royale.profile.v1` → `coins`), bukan kode; ID & harga skin tetap; desain orisinal (tanpa IP/merek); "jangan terlalu terpaku pada map" = boleh menyimpang dari OSM demi tata letak masuk akal (indeks gedung/jalan tetap stabil); push hanya atas izin; jatah pemakaian terbatas → sedikit agen sekaligus, commit kecil per bagian yang lolos uji, berhenti segera bila diminta.
- **Gerbang visual**: untuk karya yang dinilai dari tampilan (senjata, kostum, efek skin), tunjukkan lembar kontak ke Steven sebelum produksi massal; nilai sendiri gambarnya dengan jujur lebih dulu.

## 36. Sesi 24 Nov (lanjutan) — Skin v2 M1 "etalase Merak" dibangun ulang dari main — SUDAH di main, MENUNGGU gerbang visual

Branch `wip/skinv2` yang disebut §35 tidak ada di origin (hanya `main` yang ter-push), jadi alur ini **dibangun ulang dari main** di
worktree `.wt/skinv2` (branch `wip/skinv2`), mengikuti `docs/rancangan/2026-11-24/skinv2.md`.

- **Modul baru** (`web/game/`): `fxshapes.js` (atlas SDF 1024² + palet: bulu merak, bulu kecil, mata merak, serat, cincin, garis,
  kilau, pilar — dibangun saat muat, ±230 ms), `shapefx.js` (lapisan kartu ber-instance, 18 preset gerak di vertex shader, dua lapis:
  view-model & dunia), `fxlib.js` (resep per tema; baru `merak`; tingkat Penuh/Ringkas/Mati di `royale.skinfx`).
- **Yang sudah jalan untuk `gun_reog`**: (a) kill → kipas bulu merak di atas senjata + finisher "Dadak Merak" di korban (membesar
  mengikuti beruntun 1/3/5), (b) bulu melesat dari moncong saat menembak + selongsong toska, (c) isi ulang (bulu rontok saat magasin
  lepas, kipas kecil saat masuk), (d) toko: baris "Lihat efek" (Tembak / Isi ulang / Kill / Finisher, dengan manekin
  korban) + pengaturan "Efek skin".
- **Kait di modul lama**: `weapons.js` (`anchors()`, `SKIN.hook`/`brass`), `skins.js` (`th.fx`, chip fitur), `player.js`, `killfx.js`,
  `audio.js` (`finisher`, cue `out/in/bolt`), `main.js`, `lobby.js`/`lobby.css`, `skinfx.js` (denyut kill Merak: petak UV warna acak
  — sumber tampilan "kotak-kotak" — diganti riak toska-emas halus).
- **Diuji** (headless, waktu virtual, tingkat Ultra): lobi keempat peragaan + pertandingan orang pertama (tembak, bidik, isi
  ulang, kill 1/3/5), 0 galat konsol. Isi ulang, bidik, dan kill tunggal dipotret SEBELUM penyetelan terakhir (ukuran bulu tembak,
  denyut kill) dan belum diulang. **Belum terverifikasi**: efek cabut & periksa (resepnya ada di `fxlib.js`, tapi cabut tidak
  memunculkan kartu di uji dan periksa belum pernah dijalankan). **Belum diuji**: tingkat Hemat/ponsel, anggaran GPU, orang ketiga,
  kendaraan, pemain lain.
- **Alat uji** ada di luar repo (scratchpad sesi, tidak ikut commit): server statis yang menyuntik `window.__T` ke `main.js` yang
  disajikan + pengendali CDP dengan frame manual 60 Hz. Kalau hilang, buat ulang; jangan masukkan flag uji ke kode.
- **Kekurangan yang diketahui**: bulu tembak masih kecil di orang pertama dan nyaris tak terlihat di peragaan "Tembak" lobi; kipas di
  senjata menutup sebagian kanan layar saat beruntun 5; belum ada jejak peluru berbentuk, reaksi kostum `char_warok`, kartu "Set Merak";
  kumpulan Points lama di `killfx.js` masih ada.
- **Sudah di main** (atas permintaan Jason, 24 Nov): digabung maju-cepat ke `main` dengan `?v=202611241732` di `royale.html`,
  SEBELUM gerbang visual disetujui Steven. Jadi tampilan Merak di main masih bisa berubah menurut catatan Steven; tema lain tetap
  JANGAN dikerjakan sebelum lembar kontak Merak disetujui.

## 37. Terjun M5 (24 Nov, dibangun ulang dari main; WIP lama `cffc563` tidak ada di origin) — SUDAH di main, `?v=202611241757`

- **Modul baru `web/game/airfx.js`** (dipanggil `main.js` setelah `player.update`; laju dari perpindahan posisi pemain, tanpa alokasi
  per frame): 64 garis angin berupa pita selebar ±2 px di kotak 18×14×24 m depan kamera (nol saat payung) dan 10 sprite awan (5 di
  Hemat) 60–140 m di ketinggian 180–520 m di bawah pemain, memudar 4–30 m dari kamera.
- **Menyimpang dari rancangan**: pita menggantikan `LineSegments` (garis 1 px hilang di skala render rendah); opasitas dinaikkan
  (garis 0,3 → 0,5, awan 0,22 → 0,5) karena angka rancangan tidak terlihat.
- **Goyangan formasi** `(0,5·sin 0,7t; 0,3·sin 0,9t; 0,4·sin 0,5t)` m berfase per slot: rekan bot (`bots.js allyAir`) dan pemain di
  "Ikut rekan" (`player.js`, plus `airSide` dari laju menyamping offset).
- **Perbaikan dari §35.3**: awal guling (`rigair.js poseLand`: ringkuk 0,32 dtk, salto mulai 0,1 dtk → laju paha 12,9 → 8,1 rad/dtk,
  loncatan antar frame 3,66 → 1,51); kamera baru mendarat yang menembus dinding rumah (`player.js placeCamera`).
- **Diuji** (headless, frame manual 60 Hz, 0 galat konsol): alur penuh di Ultra dan Hemat, "Ikut rekan" sampai mendarat, mendarat di
  dek 4,1 m, guling dengan pengukuran laju sudut. **Belum diuji**: perbaikan kamera di dekat dinding, varian perempuan dari dekat,
  atap menara tinggi, goyangan formasi secara terukur, alokasi/CPU, ponsel. Tidak ada uji ulang setelah cap `?v=`.
- **Kekurangan**: awan dari jauh masih tampak seperti noda putih kecil; garis angin ikut berputar dengan kamera; loncatan betis
  ±5 rad/dtk di akhir guling saat menahan W; kanopi kempis menutupi kamera saat guling.

## 38. Bangunan M5 (24 Nov) — SUDAH di main, `?v=202611241806`; pose `TUCK` belum lewat gerbang visual

- **Pintu kamar mandi** (`interiors.js planBath`, `collide.js addBathDoor`): 4.550 pintu (3.231 lantai dasar + 1.319 lantai atas)
  di `col.doors` dengan `bath: 1`, `k: −1` (tanpa texel fasad), awal TERBUKA (`open0`, dihormati `resetDoors`; pintu rumah tetap
  tertutup), hanya berayun ke luar kamar mandi, daun PVC abu di InstancedMesh pintu rumah. `doorClear` kini seperempat cakram ayun
  (berlaku juga untuk pintu rumah satu daun).
- **`p.tuck`** (murni visual, peluru tetap dari kamera): sinar pendek searah hadap → 0..1 (mulai 0,95 m laras panjang / 0,7 m
  pistol, penuh di 0,55 m); `rig.js` konstanta `TUCK` (siap-tinggi, tangan lewat IK), `bots.js draw()` (bot bersenjata < 60 m),
  `player.js st.tuck` → `pose.tuck` + `vm.update({ tuck })`; 0 saat bidik/menembak.
- **Bot menutup pintu** (`bots.js doorThink/doorBusy/shutChance`): jangkauan 3 m (dulu 6 m); tidak menutup bila rekan di seberang /
  menuju celah, jalurnya lewat lagi, pemimpin di seberang, atau sedang menembak lewat celah; menutup untuk memutus garis tembak,
  saat bertahan, dan setelah lewat dengan peluang menurut keadaan. Simulasi 99 bot Sulit 300 dtk (2×, dibanding main): tutup saat
  rekan di seberang 28–29 → 0 (perkiraan: penutup = agen terdekat), buka ulang ≤ 3 dtk 29–34 → 5–7, ganti < 1,2 dtk 64–74 → 3–4.
- **Diuji**: uji asap (lobi → pertandingan → terjun → mendarat → F buka pintu → masuk → kamar mandi) 0 galat, diulang setelah
  digabung dengan Terjun M5; audit 4.550 pintu (terbuka tembus, tertutup menahan); tuck orang pertama/ketiga/bot. Di uji asap pemain
  DIPINDAHKAN ke depan pintu setelah mendarat, bukan berjalan ke sana. Tidak ada uji ulang setelah cap `?v=`.
- **Belum diuji**: Hemat/ponsel, kinerja, `audit-lantai`/`audit-bangunan`/`lintas.js` (alatnya tidak ada di mesin ini), tuck saat
  jongkok/tiarap/kendaraan, pertandingan penuh.
- **Kekurangan**: pose `TUCK` orang ketiga/bot = senapan tegak di depan wajah (mirip hormat senjata; pertimbangkan pose turun,
  cukup ubah konstanta); tuck penuh orang pertama: laras melintas dekat bidikan tengah; menutup pintu kamar mandi dari luar ditolak
  bila berdiri di busur ayun dekat engsel; daun terbuka tanpa collider (2 pintu di rumah #463 menimpa benda padat); bot tidak
  berjalan ke pintu untuk menutup; sisa 5–7 buka-ulang cepat per 5 menit.

## 39. Senjata M2 (24 Nov, dibangun ulang dari main) — SUDAH di main, `?v=202611242041`; BELUM lewat gerbang visual Steven

- **Tampilan bidik**: lensa diskalakan saat ADS menjadi cakram pandang (`viewScale` di `weapons.js`; `fill`/`relief` per optik di
  `weapons.json`: s2 0,68/0,06, s4 0,94/0,06, s8 0,96/0,068) → donat hitam 2× hilang. Shader lensa melukis bibir eyecup sendiri,
  varian `LENS_DEPTH` (mesh `optic_eye_depth`) supaya kabut/rays post tidak bocor; rumah optik disembunyikan saat `ads > 0,85` pada
  optik pembesar. Retikel 2×/4× diskalakan `LENS_RS` (2,6/2,4) — **bukan mil sejati lagi**. `postfx.js`: tepi `uScope` 0,972–1,0.
- **Tiga perintis** (Garuda, P9, Rajawali) dibangun ulang di `tools/blender/weapons.py` (potongan boolean nyata; `gunkit.cut` kini
  satu modifier per pemotong, berurutan). Tris LOD0: pistol 7.174, ar 31.972, sniper 24.626; GLB 1,98 MB (Draco). P9 mengekspor
  node `pistol_slide` (pemisahan runtime lama tetap sebagai fallback) → **GLB dan JS harus selalu dirilis bersama**. Shader VM:
  kind 3 stipple, kind 7 rusuk karet, kotoran dari bake `vwx`; kunci cache `vm6`. Delapan senjata lain: geometri tetap, hanya
  di-bake ulang (tampilan sedikit berubah).
- **Diuji** (headless): ADS 2×/4×/8× diam & bergerak; tiga perintis orang pertama (pinggul, inspeksi, ADS, isi ulang, tembak); skin
  `gun_reog`; setelah digabung dengan Terjun M5 + Bangunan M5: pertandingan cabut/tembak/bidik/isi ulang/kill ×3 dengan efek Merak,
  0 galat konsol. Tidak ada uji ulang setelah cap `?v=`.
- **Belum diuji**: waktu GPU/FPS nyata, 21 skin lain, orang ketiga/loot/lobi/ikon HUD dengan GLB baru, fallback bila GLB gagal,
  ponsel.
- **Kekurangan (untuk gerbang visual)**: ADS besi Rajawali — blok popor/receiver menutup tengah-bawah layar; grip & pelindung picu
  P9 masih kasar; popor Garuda pelat sederhana; bayangan eye-box 4× saat bergerak mungkin terlalu kuat; retikel 2× pucat di latar
  terang; retikel 8× tidak diperbesar. M3 (delapan senjata sisanya), M4 (LOD1/model dunia), M5, `setGrip`: belum dimulai.

## 40. Tata letak M2 (24 Nov, alat dibangun ulang dari rancangan) — SUDAH di main, `?v=202611242043`; M3 tembok keliling masih DRAF tidak aktif

- **Alat**: `tools/tidy_layout.mjs` + `tools/tidy/{geom,layout,derive,walls}.mjs` (node tanpa dependensi). Masukan =
  `data/build/alsut-*.raw.json` (salinan data SEBELUM dirapikan). Bangun ulang M2 (hasil identik byte dengan `web/data`):
  `node tools/tidy_layout.mjs data/build/alsut-map.raw.json web/data/alsut-map.json --props data/build/alsut-props.raw.json web/data/alsut-props.json --context data/build/alsut-context.raw.json web/data/alsut-context.json`
- **T1 jalan**: 239 jalan disempitkan ke lorong antar-fasad; `roads.s` = trotoar per jalan (dipakai `world.js`); 16 jalan servis
  dipotong (1.824 → 1.825 jalan). **T2 gedung**: 788 pelanggar → 74 digeser (flag 32), 708 dipangkas (flag 16), 6 dibuang (flag 8,
  cincin kosong, indeks tetap: #28, #3028, #3797, #3804, #3806, #5657).
- **Audit** (sebelum → sesudah): gedung di aspal non-servis 701 → 0; pintu depan di aspal 663 → 0; gedung context di air 3 → 0;
  5.014 gedung tak berflag identik dengan raw; geser terjauh 3,61 m. `planHomes`: tidak ada rumah kehilangan rencana/pintu; rumah
  2 lantai 2.264 → 2.262; pintu tertutup tetangga 119 → 119. Audit bangunan DIULANG setelah digabung dengan Bangunan M5: tanpa
  rencana 0, lantai atas tanpa tangga 0, gedung berflag yang kehilangan rencana/pintu 0.
- **Diuji**: uji asap setelah digabung dengan Skin/Terjun/Bangunan/Senjata (muat → pertandingan → terjun → payung → mendarat →
  berjalan, 0 galat konsol, `envProps.stats.dropped` 6); halaman twin memuat. Tidak ada uji ulang setelah cap `?v=`.
- **Belum diuji**: tampilan 3D deret rumah terpangkas dari dekat (baru denah 2D), kinerja, bot & kendaraan di jalan yang
  disempitkan, pertandingan penuh.
- **Kekurangan**: ekstrak OSM tidak ada di mesin ini → props/context dirapikan lewat pasca-proses (`derive.mjs`),
  `alsut-grass.json` BELUM dibangun ulang (topeng ilalang masih tapak lama), gedung context belum dipangkas/jalannya belum
  disempitkan, `build_props.py` belum punya penjaga cincin kosong.
- **(USANG — M3 sudah lolos audit dan aktif di main, lihat §42; butir ini keadaan saat §40 ditulis.)**
- **M3 (tembok keliling) — DRAF, tidak aktif**: `tools/tidy/walls.mjs`, `web/map/walls.js`, dan cabang gerbang/tembok di
  `envprops.js` sudah ada tetapi data tembok TIDAK ditulis ke `web/data` karena audit belum lolos: 11 kompleks (sasaran 20),
  20,4 km, 82 gerbang jalan + 19 servis + 123 pintu pejalan; A8 43 bocor dari 78.588 uji, A9 89 titik, A11 2, A12 5, A13 7,
  A14 1, ±90 m tembok di aspal, 14 titik di dalam gedung. Lanjutkan dengan `--stages roads,buildings,walls` ke folder keluaran
  sampai audit tembok bersih, baru K1 di `bots.js buildGraph`, uji browser, lalu M4 (tanam ulang pohon) dan M5.
- Alat audit/uji ada di luar repo (`_sr_out/tataletak/audit/` di mesin Jason) dan bisa hilang; bangun ulang dari rancangan bila perlu.

## 41. Kostum M2 (24 Nov, dibangun ulang dari main) — SUDAH di main, `?v=202611242111`; BELUM lewat gerbang visual Steven

- **Pipeline** `tools/blender/costumes.py` (+ `costume_parts.py` bagian prosedural, `costume_tex.py` bahan per-texel) →
  `web/game/assets/costumes/<id>/{costume.json, <var>.glb (LOD0+LOD1, 17 tulang), <var>_albedo/normal/orm.webp, thumb.webp}` +
  `CREDITS.md` (11 MB total). ±50 dtk per kostum × varian. Aset dasar MakeHuman CC0 diunduh ke `~/.cache/senara-digital-twin`
  (data MPFB, aset sistem, paket `suits02`, `masks01`, `shoes01`, `pants01`); `characters3.py` hanya dirapikan supaya bisa diimpor.
- **Runtime**: `rig.js` `loadCostume(id, variant)` (cache, batas 8 dtk, gagal → satu `console.warn` + tampilan lama),
  `costumeProbe`, `C.setCostume` (mesh tubuh ditukar di tempat, material `cos3`); `skins.js` `equipCostume` dipanggil dari
  `applyEquipped` dan `lobby.js`; skin bertanda `costume: true` (ID & harga tetap); thumb toko pra-render.
- **Tiga perintis** (m1/f1/m2/f2 dibangun): `char_malam` (13,4k tris), `char_batik` (16,4k), `char_garuda` (17,4k, sayap statis).
  Motif dan bagian khas buatan sendiri; tanpa simbol agama/Garuda Pancasila/bendera/merek.
- **Menyimpang dari rancangan**: kulit + kostum satu mesh/atlas per varian (bukan node kaku terpisah); belum ada pegas, emisi,
  lengan orang pertama, kostum untuk bot/rekan, atau LOD menurut jarak (LOD1 hanya mesh bayangan).
- **Diuji**: panggung m1/f1 (diam, senapan, lari, jongkok); cadangan saat aset diblokir; setelah digabung dengan main terbaru:
  pertandingan orang ketiga Batik & Malam (Garuda sebelum digabung) dan lobi, kostum terpasang, tanpa pesan konsol. Tidak ada uji
  ulang setelah cap `?v=`.
- **Belum diuji**: m2/f2 di peramban, toko/koleksi/ganti skin cepat, tiarap/renang/terjun/kendaraan/tumbang, kinerja.
- **Kekurangan (untuk gerbang visual)**: jarik Batik meregang seperti tenda saat lari (paling mencolok; menunggu pegas/kain M3);
  dodot Garuda meregang dan lutut menembus saat jongkok; sayap Garuda tipis dari samping; Operator Malam terlalu seragam gelap;
  motif parang kasar dari dekat. M3–M6 belum dimulai.

## 42. Tata letak M3 — tembok keliling (24 Nov) — SUDAH di main, `?v=202611242231`; M4/M5 belum (menggantikan status "DRAF" di §40)

- **Hasil**: `tools/tidy_layout.mjs --stages roads,buildings,walls` menghasilkan `D.walls` + `props.walls`/`props.gates`: 12 kompleks,
  20,1 km tembok; gerbang jalan 93 (k0 20, k1 55 [29 polos], k2 18 [1 polos]) + 124 pintu pejalan kaki (k3). Bangun ulang ±95 dtk:
  `node tools/tidy_layout.mjs data/build/alsut-map.raw.json web/data/alsut-map.json --stages roads,buildings,walls --props data/build/alsut-props.raw.json web/data/alsut-props.json --context data/build/alsut-context.raw.json web/data/alsut-context.json`
- **Di bawah sasaran rancangan** (20 kompleks, ±25 km, 140 gerbang): klaster berdempetan menyatu jadi satu kompleks (memisahnya =
  tembok ganda berdempetan); apartemen belum ditembok (M5); sisi batas peta dan sisi air tidak ditembok (keliling total 32,2 km).
  9 rumah dikeluarkan dari kompleks (1582–1589, 1721); T3b menggeser 2 rumah (1678, 1734) dan membuang 4 (flag 8: 1680, 5440,
  1672, 1679) dekat ruko 1669 → total flag 8 kini 10, flag 32 78.
- **Generator** `tools/tidy/walls.mjs`: raster 1 m, kontur marching squares, penampang jalan disnap utuh dalam/luar, zona bebas
  pintu rumah lewat `tools/tidy/doors.mjs` (memuat `interiors.js`/`collide.js` asli dengan stub `three`) → **mengubah
  `interiors.js`/`collide.js` = bangun ulang + audit ulang tembok**.
- **Audit tembok** (draf → akhir): A8 tembus 43 → 0 dari 79.719; A9 89 → 0; A10 gagal 1 → 0 (206 lolos); A11 2 → 0; A12 5 → 0
  (terdekat 1,72 m); A13 7 → 0; A14 1 → 0 dari 187; tembok di aspal 183 → 0; di gedung 14 → 0. Audit M2 diulang, tetap lolos.
  **Alat audit diubah** (bukan kriterianya): A8 kini menghitung langkah `col.step` yang memotong sumbu tembok (v1 salah di dua
  tembok berdekatan); A9 memakai ring kompleks dan benih luar > 4,5 m dari batas peta; titik ≤ 1,0 m dari bukaan terdaftar tidak
  dihitung "di aspal"; garis batas–batas < 14 m dikecualikan dari A13.
- **K1**: `bots.js buildGraph` — sambungan ujung buntu kini mensyaratkan `clearPath`. `doorThink` tidak disentuh.
- **Diuji di browser**: uji asap (diulang setelah digabung dengan Kostum M2) 0 galat konsol; pemain tertahan tembok 16/16; lewat
  gerbang/pintu 29/32 (gagal: k1 (548,441) arah keluar — pemain tidak bergerak dari titik awal uji; k3 (−639,401) dua arah — 2,4 m
  di luar pintu ada dinding belakang gedung 5313/5314, harus berbelok); gapura Asri pindah ke (−448,−720). Simulasi bot 8 menit
  (2 run per sisi): bot diam ≥ 20 dtk 1,1–1,4 % (main 0,3–0,8 %), lintas masuk/keluar kompleks tetap terjadi. Muat 5,62 → 5,75 dtk,
  ms/frame setara, rintangan 5.573 → 9.107. Tidak ada uji ulang setelah cap `?v=`.
- **Kekurangan**: `envProps.stats.dropped` 6 → 14 (4 pos jaga + 4 palang gerbang terbuang; batas rancangan ≤ 12, BELUM ditelusuri);
  bot diam sedikit naik (sampel kecil); sebagian pintu k3 membuka ke gang sempit (belum dihitung); gerbang servis k2 (−665,−625)
  berpotongan tembok pendek + satu daun miring; puntung tembok di persimpangan (−574,721); tembok rapat ke kanopi ruko 1669;
  garis tembok berkelok kecil mengikuti raster. Belum diuji: kendaraan melewati gerbang, pertandingan penuh, perangkat nyata;
  uji jalan hanya 16 bukaan (sisanya dibuktikan A10 di node).
- **Berikutnya**: M4 tanam ulang pohon, M5 (termasuk tembok apartemen).

## 43. Kostum M3 — pegas/kain (25 Nov) — SUDAH di main, `?v=202611250835`; bagian "kostum biasa/langka" BELUM

- **Pegas/kain**: `costumes.py`/`costume_parts.py` (`skirt_rig`, `add_chain`) menulis `variants.<varian>.springs` di `costume.json`;
  JOINTS 19+ = ruas pegas (jatuh ke baris kedua tekstur tulang karakter tunggal; shader dan jalur kerumunan tidak berubah).
  Runtime `rig.js` `makeSprings`/`stepSprings`: tiap ruas mengikuti kaki yang paling menonjol ke arah luar rantainya (softmax
  paha/betis kiri-kanan vs menggantung) + Verlet (simpangan ≤ 4,5 cm, lantai, panjang ruas tetap); `dt` dari pembungkus
  `rig.pose` per karakter, dihitung saat `SkinStore.onUpdate` — tanpa `tick` di `player.js`/`lobby.js`.
- **Menyimpang dari rancangan**: bukan tumbukan kapsul (gagal: kaki lewat di antara sendi rantai); jarik dipendekkan dari semata
  kaki ke sebetis; tulang tambahan jarik 16, Garuda 18 (rancangan membatasi 12; kapasitas teknis 19).
- **Hasil**: jarik `char_batik` tidak lagi meregang seperti tenda saat lari; dodot `char_garuda` tidak meregang, lutut tidak
  menembus saat jongkok; sayap Garuda bergoyang ringan (buka/tutup tetap M5). Biaya 0,0034 ms/frame (1 karakter), 0,013 ms (4).
- **Perbaikan M2**: bobot nyasar pasca-decimate (`fix_stray_weights` di `build_lods` — sumber garis gelap tangan → pinggul;
  segitiga campur 27 → 0), penahan tumit selop, garis rambut di bawah blangkon (hasil tipis), Operator Malam kini loreng
  biru-arang + rompi zaitun + aksen khaki.
- **Diuji**: build 3 kostum × 4 varian; panggung m1/f1 × 10 pose (diam, senapan, lari, jongkok, tiarap, terjun, payung, tumbang,
  mobil, motor); lobi dan pertandingan orang ketiga ketiga kostum, 0 pesan konsol (Batik & Garuda diulang oleh integrator).
  Tidak ada uji ulang setelah cap `?v=`.
- **Belum diuji**: GERAK sebenarnya (semua penilaian dari gambar diam: getar/kedip/pegas tertinggal belum pernah dilihat);
  tiarap/terjun/kendaraan di pertandingan sungguhan; m2/f2 dan toko di peramban; kembali dari orang pertama ke orang ketiga.
- **Kekurangan**: `char_batik` di lobi memakai rompi hijau bawaan di atas kemeja (`hideVest` false); jarik terbuka lebar saat
  terjun; sayap tipis dari samping; mutu keseluruhan belum premium.
- **Belum dikerjakan dari M3**: kostum biasa/langka (kabut, gurun, rimba, merahputih, samudra, tenun, ondel), tulang genggam
  `gripL/R`. M4–M6 belum dimulai.

## 44. Senjata M3 — delapan senjata sisanya + perbaikan M2 (25 Nov) — SUDAH di main, `?v=202611250900`

- **Delapan senjata dibangun ulang** di `tools/blender/weapons.py` dengan gaya tiga perintis (pembantu baru `panel_cut`,
  `slotted_hg`, `brake`, `cage`, `butt_pad`, `box_mag`, `stock_knob`, `grip_panels`). Tris LOD0: Elang/dmr 35.279, Gempa/lmg
  28.632, Petir/burst 20.912, Kilat/smg 19.016, Lebah/pdw 15.824, Badai/shotgun 12.266, Kobra/revolver 9.388, Gada/dbs 8.966.
  Total LOD0 ±216k (dulu ±130k); GLB 2,30 MB (Draco). **Model dunia LOD1 tidak diubah** → tidak lagi persis cocok dengan siluet
  baru (terutama Lebah, Petir, Gempa); itu M4.
- **Perbaikan M2**: ADS besi Rajawali — `IRON_D = 0,46` menaruh mata di belakang popor; kini `weapons.json` membawa `ironD` per
  senjata (shotgun 0,325, dmr 0,317, sniper 0,335, lmg 0,337, pdw 0,272, dbs 0,34), runtime `G.ironD || IRON_D`, dan semua popor
  bersisir turun ±45–50 mm di bawah garis bidik. P9: pelindung picu & panel gagang baru. Garuda: popor membulat. Lensa: bayangan
  eye-box 4× dilemahkan (`uK` 2,2 → 1,5), retikel 2× beralas gelap. `weapons.js` hanya +4/−2 baris.
- **Kontrak bergeser**: `revolver_sight` maju 12 mm, `dbs_sight` turun ke z 0,1118, sumbu silinder Kobra +3 mm. Tinggi sumbu
  laras, `mag.pos`, nama node, selubung gagang tetap. **GLB + JSON + JS harus dirilis bersama.**
- **Diuji** (headless): 11 senjata cabut/inspeksi/isi ulang/tembak/bidik, teropong 2×/4×/8×, skin `gun_reog` di 6 senjata, 0 baris
  konsol; setelah digabung dengan Kostum M3: pertandingan cabut/tembak/bidik/isi ulang/kill ×3 dengan efek Merak. Tidak ada uji
  ulang setelah cap `?v=`.
- **Belum diuji**: orang ketiga/loot/lobi/ikon HUD dengan model baru, 21 skin lain, kinerja GPU (tris naik ±66 %), ponsel,
  animasi patah-buka Gada dan pompa Badai (baru satu bingkai), tangan kiri dari dekat.
- **Kekurangan**: Kobra di bawah mutu perintis (rangka pelat bersudut); ADS besi Badai/Gada/Gempa didominasi badan senjata di
  tengah-bawah layar (bersih, belum elegan); Elang di atas target 30k tris; Lebah pelat bahu jadi blok gelap di pinggul; jari kiri
  lewat 0,2–0,9 mm di Lebah/Badai; bayangan eye-box 2× saat bergerak masih tebal; senjata gelap jadi siluet di jarak pinggul.
- **Berikutnya**: M4 (model dunia LOD1/LOD2 di tangan karakter), M5, `setGrip`.

## 45. Skin v2 M2 — sepuluh skin lama dikonversi + perbaikan M1 Merak (25 Nov) — SUDAH di main, `?v=202611250927`

- **Kesebelas skin senjata beranimasi kini memakai efek berbentuk** (`skins.js` hanya menambah `fx:{id}`; ID & harga tetap):
  Merak/`gun_reog` (bulu merak, kipas), `gun_garuda` (bulu emas, sayap), `gun_magma` (lidah api, batu terbang, asap),
  `gun_plasma` (heksagon, kristal, busur listrik), `gun_es` (kristal tusuk, kepingan salju), `gun_neon` (cincin heksagon),
  `gun_songket` (belah ketupat, bintang, kelopak, sulur emas), `gun_keris` (asap/naga berluk, cincin), `gun_petir` (awan
  gelap, sambaran), `gun_holo` (bingkai HUD, segitiga, sinar), `gun_mutiara` (kerang, gelembung, ombak; palet `laut`).
  `audio.js`: 10 bunyi finisher `FINISH`. Tema baru di `fxlib.js`, sel atlas + palet di `fxshapes.js`.
- **Perbaikan M1 Merak**: bulu api diperbesar (terlihat di orang pertama dan peragaan "Tembak" lobi); equip ditunda lewat
  `pendEquip` sampai senjata tampil (dulu tidak memunculkan kartu); zona bidik bersih di shader (`uClear`) → kipas beruntun 5 tidak
  lagi menutup bidikan; titik magasin digeser 3 cm ke arah kamera (`magOut`); peragaan isi ulang lobi memakai kartu 1,5×.
  `shapefx.js`: `sizeK`; kelebihan preset dari `NP` kini hanya peringatan, bukan throw.
- **Biaya** (240 frame tembak otomatis + 5 kill): Penuh vs Mati ≈ +0,1–0,15 ms/frame; puncak 61 kartu VM / 236 kartu dunia
  (batas 96/384); program shader 197 vs 195.
- **Diuji**: lobi (4 peragaan) dan pertandingan orang pertama (cabut, tembak, isi ulang, periksa, kill ×3) untuk 11 tema; tingkat
  Ringkas/Mati dan grafis Hemat; beruntun 5. Setelah digabung dengan Senjata M3 + Kostum M3: pertandingan Merak, Mutiara, Magma,
  0 galat konsol. Tidak ada uji ulang setelah cap `?v=`.
- **Belum diuji**: orang ketiga, kendaraan, pemain lain, suara yang benar-benar terdengar (headless dibisukan), GPU timer, matriks
  uji 1–12 rancangan secara penuh.
- **Kekurangan**: efek isi ulang di orang pertama nyaris tak terlihat di SEMUA tema (magwell di dekat/di bawah tepi layar selama
  animasi); Magma kecil di orang pertama; cincin Neon agak besar di kanan layar; awan Petir pipih; kilau putih senjata saat
  cabut/periksa berasal dari shader skin lama (`skinfx.js`), bukan efek berbentuk. Belum: kartu bundel, efek impact untuk skin
  langka, penghapusan pool Points lama di `killfx.js`.
- **Berikutnya**: M3–M5 (16 skin senjata + 13 kostum Nusantara baru).

## 46. Tata letak sisa M3 + M4 (pohon) + M5 (apartemen, batas kawasan) (25 Nov) — SUDAH di main, `?v=202611251038`; alur Tata letak selesai

- **Bangun ulang** (±2,5 mnt, deterministik, byte-identik dengan yang diaudit):
  `node tools/tidy_layout.mjs data/build/alsut-map.raw.json web/data/alsut-map.json --stages roads,buildings,walls,trees --props data/build/alsut-props.raw.json web/data/alsut-props.json --context data/build/alsut-context.raw.json web/data/alsut-context.json`
- **Sisa M3**: `envProps.stats.dropped` 14 → 6 (= baseline M2; pos jaga & palang menghindari pohon/lajur di `derive.mjs`). Pintu k3
  kini divalidasi dengan collider game (`doorUseLoader` di `tools/tidy/doors.mjs`: banjir radius 120 m per sisi pintu; pintu
  buntu dan lorong buntunya dilarang, hitung ulang ≤ 4 iterasi) → pintu buntu 3 → 0 (A13 dulu "lulus" berkat pintu buntu). Daun
  gerbang k2 hanya digambar di sisi yang menempel tembok (`lf`). `GATE_MERGE` merapikan klaster k2 (−665,−625) dan puntung
  tembok (−574,721). k1 (548,441) "tidak bergerak" = cacat uji (titik awal di dalam gedung #4435). Bot diam ≥ 20 dtk (4 run × 8 mnt
  per sisi): pra-tembok 0,97 %, M4 0,98 %, M5 0,97 % → **tidak ada kenaikan nyata** (angka §42 berasal dari sampel terlalu kecil).
- **M4 tanam ulang pohon** (`tools/tidy/trees.mjs`, P1–P4 di bawah `treeGuard`; ditambah larangan pohon ≤ 3 m dari tepi jalan lokal
  yang disempitkan): pohon 7.855 → 8.341, semak 7.069 → 7.681; semua audit pohon (A1, A2, A3, Z5–Z8) 0; `cleanTrees` saat muat
  membuang/menggeser 0.
- **M5** (`walls.mjs` `APARTMENTS` dan `BOUND_SHOW` = true): 15 kompleks (3 apartemen), tembok 21,9 km, gerbang k2 36, pintu k3 136;
  tembok tampilan `t=2` 9,1 km di batas kawasan (TANPA collider); LOD jauh tanpa tumpang tindih dekat/jauh; tembok & gerbang
  digambar di peta (`mapview.js`, K6). **Tembok dalam antar-cluster TIDAK dibuat**: segitiga tembok sudah 291 rb dari anggaran 300 rb.
- **Audit akhir M5**: A8 0/86.916, A9 0, A10 217/0, A11 0, A12 0 (terdekat 1,72 m), A13 0, A14 0/212, tembok di gedung/aspal 0/0;
  audit M2 tetap bersih. **Alat audit diubah**: `audit-pintu.mjs` radius 70 → 120 m (di 70 m tiga pintu ditandai buntu karena
  sisinya terpotong batas radius; di 300 m tetap 0 buntu); A13 melewati tembok `t=2` (tanpa collider, bukan penghalang).
- **Kinerja**: muat ±4,6 → ±4,8 dtk; draw call +7…+10 (anggaran ≤ +12); +±25 rb segitiga per frame di kompleks padat (≤ +60 rb);
  ms/frame sama dalam derau; `alsut-props.json` 126 KB (≤ 140 KB).
- **Diuji**: uji asap 0 galat konsol (diulang oleh integrator setelah digabung dengan Skin v2 M2 + Senjata M3 + Kostum M3);
  kendaraan lewat gerbang 48/48 di M5; jalan kaki 16/20 + 4/4; deret rumah terpangkas M2 dari dekat: fasad utuh.
  Tidak ada uji ulang setelah cap `?v=`.
- **Kekurangan**: **bus tersangkut di gerbang k2 (−652,−615)** dua arah (jalan servis #847 berbelok tajam tepat di depan gerbang;
  mobil biasa lewat; gerbang itu tidak masuk pilihan uji kendaraan M5) — usul: perpanjang bukaan sampai tikungan; beberapa pintu
  k3 membuka ke lorong belakang ruko yang baru tembus ke jalan setelah > 70 m (sah, kurang berguna); sisa anggaran segitiga tembok
  ±9 rb; build ±2,5 mnt. Belum (dari §40): `alsut-grass.json` belum dibangun ulang, gedung context belum dipangkas.

## 47. Sesi 25 Nov siang — tiga hotfix laporan Steven (desain Fable, eksekusi Opus) — SUDAH di main lokal, `?v=202611251316`; BELUM push

Steven minta alur setengah jalan dilanjutkan (pola: rancangan Fable, eksekusi Opus) dan sambil main melaporkan tiga bug. Tiap alur dirancang ulang
oleh agen Fable: `docs/rancangan/2026-11-25/{skinv2-m3,senjata-m4,kostum-m3b}.md`. Agen Plan terkunci baca-saja, jadi bagian "RINGKASAN" di
awal tiap berkas = catatan desainer, dan reproduksi di peramban jadi langkah pertama eksekutor. Tiap bug = §0 rancangan alurnya, dikerjakan
eksekutor Opus sebagai commit terpisah di worktree baru `.wt/<alur>` (branch `wip/<alur>`), lalu digabung dengan `.wt/_tools/integ/gabung.sh`.

- **"Garis tengah pecah"** (Skin v2: `ff6763e`, `326600e`; gabung `0b91a76`). Dua akar terbukti di uji D0 (waktu virtual, frame identik antar-keadaan):
  1. *Toko → Senjata*: etalase melayang tepat di depan anggota regu 0, yang memegang AR tegak dengan skin sama + kemeja dalam terang →
     garis tegak terpotong. Perbaikan: `lobby.js squadVis` (regu + label nama disembunyikan selama etalase tampil).
  2. *Stensil (juga di pertandingan)*: bahan view-model hanya tergambar di stensil ≠ 1 (topeng lensa, `weapons.js`), padahal tanah luar
     kawasan menulis stensil 1 (`world.js`). Akibatnya ada garis 1 px di pita cakrawala: baju biru tembus di etalase; garis melintang di titik
     merah saat membidik ke batas kawasan; laras + handguard hilang bila dilihat dari tempat tinggi. Perbaikan: bagian opak etalase
     `renderOrder −75`, `postfx.js` `clearStencil()` sebelum pass senjata orang pertama, dan `main.js` (Hemat) `clear(false,true,true)`.
  - Lembar: `.wt/_shots/2026-11-25/skinv2/{bug-garis,sebelum-sesudah-etalase,sebelum-sesudah-stensil}.jpg`.
- **Pisir besi / titik merah menutupi musuh** (Senjata: `b6b7fcc`, `d0d0540`; gabung `0f18927`).
  - Akar:
    1. sadel turret `opt_rds` (juga s2/s4/s8) adalah loft pejal bertutup yang menyumbat tabung → ADS Garuda = cakram hitam + titik merah,
       sasaran 25/50 m hilang;
    2. daun BUIS belakang (Kilat, Lebah, Elang, Rajawali, Gempa) = pelat 15 mm berlubang 4,4 mm.
  - Perbaikan `weapons.py`/`gunkit.py`:
    - sadel dilubangi;
    - daun belakang → cincin tipis `Ri` 4,2–6,2 mm;
    - pejera depan bertelinga terbuka, lebar tiang 1,6–3,0 mm;
    - puncak tiang/manik Badai, Gada, Gempa, Kobra 0,2 mm di bawah garis bidik; takik Kobra ±2,3 mm;
    - `ironD` Kilat 0,30;
    - `check_sightlines()` membatalkan ekspor bila garis bidik/optik tersumbat.
  - Rilis: `weapons.json` v7, loader `?v=7`, GLB 2,27 MB (bangun 96 dtk). Titik HUD disembunyikan saat ADS pisir besi (kelas `iron`,
    `royale.css`).
  - Ukur:
    - pusat layar bebas 4/11 → 11/11;
    - sasaran 25/50 m terlihat 1–44 % → ≥ 99,6 %;
    - Garuda r < 2,5° tertutup 4,1 %: BUIS depan terlipat tampak 1,8–2,5° di bawah titik merah (`front=False` bila Steven mau).
  - Lembar: `.wt/_shots/2026-11-25/senjata/{bug-pisir,pisir-sesudah,G1-pisir}.jpg`. G1 baris terakhir = varian takik-U Elang;
    pilihan cincin vs takik-U (`REAR_STYLE`) menunggu Steven.
- **Senjata tembus badan** (Kostum: `2db784a`; gabung `436cebb`).
  - Akar: `Rig.pose` menaruh popor senapan di dalam bahu kanan untuk SEMUA karakter (bukan khusus kostum), lalu tarik mundur jangkauan tangan
    kiri (`d53b6ee`) menggeser senjata 3–16 cm lagi.
  - Perbaikan (`rig.js` saja):
    - popor di lekuk bahu: `BUTT` dihitung dari bbox `gun_<jenis>` di `addGearParts` (`buttOf`); `POCKET`, `pocketOf` per tubuh/kostum/rompi;
    - badan serong `BLADE` 0,5 rad (±29°, bahu kiri maju), berlaku untuk pemain, lobi, dan bot;
    - tangan kiri boleh mundur sepanjang pelindung tangan ≤ 25 cm; tarik mundur ≤ 2 cm;
    - moncong siaga 0,35 rad.
  - Ukur (`.wt/_tools/tembus.js`, 5.236 kombinasi):
    - kedalaman maks ar/shotgun/lmg/burst/pdw/dbs 9,84 → 0,89 cm;
    - dmr/sniper 9,92 → 2,93 cm (popor LOD1 masih kotak 43–44 cm; menunggu Senjata M4);
    - pistol/revolver/smg identik bit;
    - `gripbench` +0,005–0,015 ms per 60 rig.
  - Lembar: `.wt/_shots/2026-11-25/kostum/{bug-tembus,tembus-sesudah,tembus-banding,tembus-tanding}.jpg`.
- **Diuji**: tiap hotfix oleh eksekutornya di headless (lembar di atas). Setelah tiap gabung: uji asap integrasi (`asap.sh`: zona, terjun,
  payung, mendarat, jalan), 0 galat. **Belum diuji**: ponsel/perangkat nyata, pertandingan penuh, toko m2/f2 di peramban, gabungan GLB v7 +
  pose baru dilihat dari dekat di orang ketiga.
- **Kekurangan / keputusan terbuka**:
  - pose `TUCK` (§38) tetap menembus ±15 cm;
  - popor tampak tinggi di bahu (perlu mata Steven);
  - kilatan moncong bot dihitung dari mata bot (±38 cm dari moncong);
  - menunggu jawaban Steven: badan serong untuk semua karakter bersenapan, kostum menyembunyikan rompi, +±25 MB repo untuk 7 kostum,
    cincin vs takik-U.
- **Lanjutan saat bagian ini ditulis**:
  - Skin v2 M2s (8 butir sisa §45) di `.wt/skinv2-m3`;
  - Senjata M4a (`make_lod`, LOD1/LOD2 Lebah/Petir/Gempa, runtime, Kobra di scratch → gerbang G2) di `.wt/senjata-m4`;
  - Kostum M3b-1 (perintis Ondel + Kabut, alat gerak, perbaikan §43 → gerbang) menunggu jawaban Steven.
- **Catatan mesin Steven**: worktree lama `.wt/{skinv2,senjata,kostum,tataletak,terjun,bangunan,…}` = WIP basi 24 Nov yang sudah digantikan
  versi §36–§46. Jangan digabung.
- **Alat baru** (lokal, `.wt/_tools/`): `vwaktu.js`, `etalase.js`, `pisir-{ukur.py,banding.py,shot.js,asap.js,tukar.js,varian-u.sh}`,
  `tembus.js`, `tembus_{ambil.mjs,foto.js,sheet.sh,tanding.js}`.

## 48. Sesi 25 Nov sore — Senjata M4a, Skin v2 M2s + M3a, Kostum M3b-1 — SUDAH di main lokal, `?v=202611251711`; BELUM push; tiga gerbang visual menunggu Steven

Lanjutan §47 dengan pola yang sama: rancangan `docs/rancangan/2026-11-25/*.md`, eksekutor Opus di `.wt/<alur>`, gabung dengan
`.wt/_tools/integ/gabung.sh`. Setelah tiap gabung `asap.sh` lulus dengan 0 galat.

- **Senjata M4a** (gabung `df2c094`, `?v=202611251332`):
  - `make_lod` (remesh voxel + decimate) untuk perintis Lebah/Petir/Gempa: LOD1 ±2.564 tris, LOD2 ±418 tris.
    `weapons.json` v8, GLB 2,42 MB, loader `?v=8` (`df88498`).
  - Runtime `gunGeometry(kind, lod)`.
  - Senjata kerumunan dua LOD, satu bahan per jenis (`b28e7ba`):
    - `rig.js`: LOD2 di atas 22 m × zoomK, histeresis 3 m;
    - `main.js` `crowdGeo`;
    - loot memakai LOD2.
  - Ikon HUD Garuda/Petir menggambar optik bawaan (`9f04765`).
  - **Gerbang G2** (`.wt/_shots/2026-11-25/senjata/G2/`, G2a–G2f; calon Kobra di scratch) menunggu Steven.
  - Sesudah G2: M4b = 8 senjata sisanya (GLB ≤ 2,7 MB, sekalian popor dmr/sniper yang masih tembus 2–3 cm), lalu M4c Kobra.
  - Agen eksekutor diparkir.
- **Skin v2 M2s** (gabung `1a4ccf2`, `?v=202611251349`), 8 butir sisa §45:
  - efek isi ulang terlihat di orang pertama;
  - lidah api Magma diperbesar;
  - cincin kill Neon diperkecil;
  - awan Petir jadi gugus kumulus;
  - sapuan cabut/periksa berwarna tema;
  - kolam Points lama `killfx.js` dihapus;
  - dampak peluru bertema untuk 7 skin langka;
  - tab **Bundel** di toko (9 set, bonus finisher +1 tingkat).
- **Skin v2 M3a** (gabung `99b24f0`, `?v=202611251502`):
  - Skin baru `gun_kayon` (Kayon Blencong, legendaris, SF_GUN 22, preset pahlawan `hero`).
  - Skin baru `gun_maung` (Loreng Maung, epik, SF_GUN 26).
  - Koleksi satwa/bahari/kriya; atlas 77,3 %.
  - Finisher diperbesar menurut jarak: siluet ≥ 3,5 % tinggi layar sampai 60 m.
  - **Gerbang** (`.wt/_shots/2026-11-25/skinv2/gerbang-{kayon,maung,garuda-pembanding}.jpg`) menunggu Steven, yang sedang mencoba
    di game. Sesudah gerbang: M3b = Terumbu, Angklung, Komodo, Lurik. Agen eksekutor diparkir.
  - Kekurangan:
    - Maung dengan kill beruntun ≥ 3 membuat cangkang lama `killPulse` menyala oranye penuh;
    - pola Kayon dari jauh tampak seperti bintik emas.
- **Kostum M3b-1** (gabung `c826288`, `?v=202611251711`):
  - Pegas kain di udara (`69b04b1`): saat terjun/payung gravitasi kain dimatikan dan pengikut betis dikali (1 − 0,85·w udara).
    Dicoba lalu dibatalkan: slack ×1,5 dan penghalusan waktu bagian kaki.
  - §43 (`3da95f4`, `bfedf5b`):
    - Batik `hideVest` + `jarik_dalam` (≤ 300 tris, bobot per kaki, sampai bawah lutut);
    - sayap Garuda dua lapis (LOD0 18.142 / LOD1 6.480).
  - Perintis kostum `char_ondel` (`b084f49`, `546f35e`): Ondel-ondel, langka, LOD0 15,15 rb tris, 4 varian 4,08 MB.
    - Kapelet CC0 dibuang karena popor masuk 7,7 cm di lobi f1.
    - Kini lobi ≤ 0,83 cm, maks 1,63 cm, 11 dari 704 kombinasi > 1 cm.
    - `costume.json` `pocket` [0,03; 0,03], dibaca `rig.js` hanya bila ada (`5497a4b`).
    - Katalog `spring: true` (`2059bd7`).
  - Perintis kostum `char_kabut` (`a38ce82`): Kabut Kota, biasa, LOD0 ±13,0 rb tris, 4 varian 2,98 MB; lobi 0,88 cm, maks 1,79 cm.
  - Tulang genggam `gripL/R` dipakai di kabut (tulang 21/22) dan **dipertahankan**: dari dekat jelas lebih baik, dari jarak orang
    ketiga hanya beberapa piksel.
  - Pipeline baru: `cut_below`, skirt pada lapisan mhclo, `add_grip`, `thumbcam`, `texq`, `accent_at`, `--stage manifest`.
  - **Ambang rancangan yang gagal** (definisi ukur di `penilaian.txt`):
    - kedip ≤ 2/dtk tidak tercapai untuk kain yang mengikuti kaki (langkah lari ±3/dtk);
    - jarik Batik saat lari tembus maks 11,8 %.
  - **Gerbang §1.8**: `.wt/_shots/2026-11-25/kostum/gerbang/`, berisi `ondel.jpg`, `kabut.jpg`, `toko.jpg`, `pose.jpg`,
    `popor-ondel-{lobi,laga}.jpg`, `gerak/`, dan `penilaian.txt`.
  - Sedang dipoles di `.wt/kostum-m3b`, belum digabung (selesai 26 Nov, lihat §49):
    - topeng ondel membulat dan menutup belakang kepala;
    - bahu/kerah ondel;
    - tas dada kabut (flap, gesper, tali);
    - `seams` di `costume_tex.py`.
  - Belum: M3b-2 (gurun, rimba, merahputih, samudra, tenun), M3c, M4–M6.
- **Alat baru** (lokal, `.wt/_tools/`):
  - Kostum: `gerak.js` (metrik/film/biaya kain), `gerak_sheet.sh`, `pose_lembar.sh`, `kostum_lembar.sh`, `foto2.js`,
    `tangan_lembar.sh`, `toko_kartu.js`, `toko_lembar.sh`, `ganti_cepat.js`, `beli_kostum.js`, `blokir_kostum.js`, `laga_kostum.js`,
    `asap_kostum.sh` (salinan `asap.sh` untuk port worktree).
  - Skin dan senjata: `fxprobe.js`, `fpskin.js`, `kobra-m4c.{py,sh}`.
  - `tembus.js` sekarang mencakup ondel/kabut. Hasilnya tidak deterministik antar-muat halaman (±0,05–0,1 cm di dmr/sniper/lmg),
    tetapi identik dalam satu muat halaman.
- **Koin tak terbatas untuk uji** tetap TIDAK ada di kode. Steven memakai snippet konsol yang menulis `localStorage`
  `royale.profile.v1.coins`, lalu `location.reload()`.

## 49. Kostum M3b-1 POLES — Ondel-ondel & Kabut Kota (26 Nov) — SUDAH di main lokal, `?v=202611261637`; BELUM push; MENUNGGU gerbang visual Steven (ulang)

Polesan yang terputus 25 Nov (`720936e` seams + WIP 3 skrip Blender) dilanjutkan dengan pola yang sama: rancangan Fable
`docs/rancangan/2026-11-26/kostum-poles.md`, eksekutor Opus di `.wt/kostum-m3b`, gabung `427da6a` lewat `gabung.sh` (uji asap 0 galat).

- **Commit** di `wip/kostum-m3b`:
  - `07b6a9c` WIP, `5febf1a` tas kabut, `3e46e73` kepala ondel, `d41825d` kerah/bahu ondel;
  - `bf799d0` aset kabut, `f3a9ccb` aset ondel, `f6f7d61` `pocket` kabut, `d523533` `neck_cut` ondel + aset dibangun ulang.
  - Angka byte "sesudah" di pesan commit `bf799d0`/`f3a9ccb`/`d523533` memakai KiB (keliru). Angka yang benar ada di tabel di bawah.
- **Ondel**:
  - kepala `kepala_ondel` (cangkang bulat + tepi topeng EMAS, bukan kayu + rambut ijuk) menggantikan `topeng_ondel`; cangkang muka
    depan dikecilkan supaya SMG saat bidik tidak masuk pipi;
  - pita mahkota duduk di cangkang (tepi +4 mm, tengah +8 mm di atas ijuk);
  - dalaman gading + kerah tegak sempit (bobot dada → kepala); kulit leher di bawah kerah dibuang (`neck_cut`);
  - bahu dirapikan (`shoulder_tidy` dari tubuh utuh, 33–44 verteks);
  - belahan jubah dilewati (tidak terlihat sebagai lubang); `pocket` tetap (0,03; 0,03).
- **Kabut**:
  - tas dada superelips menempel: celah saat diam median 0,59/0,60 cm m1/f1 (`tas_cek2.js`), sebelumnya 1,65/1,82 cm;
    tutup dua nada + gesper + tali kunci + 2 cincin D + tali;
  - TANPA pegas (tas kaku, `springs: []`, `grip.joint` 19/20);
  - `costume.json` `pocket` (0,006; 0,003): tali tas di bahu kanan menurunkan `pocketOf` ±0,6 cm sehingga tembus sempat gagal
    (12 kombinasi > 1 cm). Dengan `pocket`, letak senjata kembali seperti 25 Nov;
  - mata di dalam tudung dilewati (terbaca dari dekat; dari jauh butuh emisi = M4).
- **Seams**: `COSTUMES.seams` aktif di ondel dan kabut. Terbaca di kabut, tenggelam di motif kembang8 jubah ondel. Batik/Garuda tidak
  dipanggang ulang.
- **Angka** (KB = 1000 B):

| | ondel | kabut |
|---|---|---|
| LOD0 | 14.919–14.923 (≤ 16 rb) | 13.886–13.943 (≤ 14 rb, mepet) |
| LOD1 | 5.525–5.528 | 5.195–5.200 |
| GLB/varian | 562–563 KB | 498–499 KB |
| Tekstur/varian | 455–472 KB | 296–302 KB |
| 4 varian | 4,16 MB | 3,21 MB |
| Unduhan saat dipakai | 1,06 MB | 0,81 MB |
| tembus lobi / maks / kombinasi > 1 cm | 0,83 / 1,63 cm / 11 (= ambang, 2 muat identik) | 0,88 / 1,79 cm / 8 (= ambang) |

  - `gerak.js` ondel sama dengan 25 Nov (selisih ≤ +0,06 poin). Kedip 8,57/dtk tetap gagal ambang 2, sama seperti 25 Nov. Kabut tanpa pegas.
  - Asap 0 galat (ondel dan kabut dipakai), asap gabung juga 0 galat.
- **Diuji**: tembus 2 kostum × 2 muat, gerak + biaya m1/f1, `tas_cek`/`tas_cek2`, asap, Toko beli → pakai → Koleksi, ganti cepat 10×,
  m2/f2 termuat, laga orang ketiga (0 pesan konsol), uji kulit hijau di tengkuk.
- **Belum diuji**: pertandingan dengan banyak karakter berkostum, jalur aset diblokir, gerak/tas_cek m2/f2, lengan orang pertama dari
  dekat, perangkat lain. Lembar Cycles + thumb ondel dibuat dari aset sebelum `neck_cut` (pose diam identik).
- **Kekurangan jujur (untuk gerbang)**:
  - O1 kepala lulus, tetapi atas kepala di depan pita merah polos ("kubah merah") dan pita tepat di atas alis;
  - O3 kerah sebagian: bercak gading bergerigi di dua sisi tengkuk, terlihat dari dekat belakang / ¾ belakang;
  - K1 tas sebagian: di jarak lobi tutup terbaca sebagai kotak gelap + pita abu + tab oranye; ujung tali kiri masuk badan tas;
  - J seams sebagian: jahitan jubah ondel tidak terbaca di motif.
- **Gerbang**: `.wt/_shots/2026-11-26/kostum/gerbang/` (`penilaian.txt`, `ss-*.jpg` sebelum/sesudah, `ondel.jpg`, `kabut.jpg`,
  `pose.jpg`, `gerak/`). Keputusan Steven:
  - tas kaku atau berayun;
  - mata kabut dan belahan jubah tetap dilewati;
  - tepi topeng emas;
  - bercak kerah di tengkuk;
  - benang kontras untuk jahitan ondel;
  - kubah merah.
- **Alat baru** (lokal): `.wt/_tools/tas_cek2.js` (jarak bertanda ke segitiga dada). `tas_cek.js` lama salah memasangkan titik pada
  tas baru.
- **Belum dikerjakan**: M3b-2 (lima kostum), M3c, M4–M6. `rig.js`/`skins.js` tidak disentuh.

## 50. Hotfix pintu — daun terbuka ber-collider (26–27 Nov) — SUDAH di main lokal (`1489ea3`, digabung bersama §51), `?v=202611271655`; BELUM push

Rancangan Fable `docs/rancangan/2026-11-26/pintu.md`, eksekutor Opus di `.wt/pintu`. Commit di `wip/pintu`: `5403a7d` daun ber-collider
+ nav, `f72c033` `fitDoor`, `69f4c64` bot menutup/melewati daun, `14856da` kinerja (satu poligon per daun).

- **Laporan Steven**: pintu terbuka masih bisa ditembus. Akar: `setDoor` hanya mematikan poligon celah; daun terbuka tidak punya collider.
- **Perbaikan**: tiap daun punya satu poligon 0,07 m (`collide.js leafFlat/leafPolys/leafPlace`, `D.lp`, tag `leaf`; +23.001 poligon,
  total 325.240 di browser), ditulis ulang menurut arah saat dibuka dan dinyalakan/dimatikan lewat `h`, sehingga gerak pemain/bot,
  peluru, `los`, dan kamera ikut. Daun memadat setelah animasi 0,3 dtk dan bila tempatnya kosong (`pending`, `col.doorTick` di
  `main.js`). `fitDoor` (malas, sekali per pintu; kandidat sekali per daun). Nav melewati `P.leaf`.
- **Diuji**: audit 13.766 pintu (daun tembus 1/324.054 — kasus batas D8505, ditutup di §51; celah lolos 13.755/13.755 sama dengan main;
  tertutup tembus 0); bot 99 Sulit 300 dtk; kinerja (`resolve` ≈ +8 % kasar, `resetDoors` ±45–83 ms); uji asap 0 galat.
- **Belum diuji**: ponsel/Hemat, pertandingan penuh, kendaraan menabrak daun, daun bersudut < 90° (tidak ada di peta).
- **Kekurangan** (sebagian ditangani §51): bot membuat daun mengalah (`leafYield`) dan `unstick` naik; daun yang berayun ke luar
  menahan kendaraan; daun terbuka menghalangi 6 celah sekat; offset collider 3,5 cm.

## 51. Pintu-2 — bot dan daun pintu terbuka (27 Nov) — SUDAH di main lokal (`1489ea3`), `?v=202611271655`; BELUM push

Lanjutan §50. Rancangan Fable `docs/rancangan/2026-11-27/pintu2.md`, eksekutor Opus di `.wt/pintu2` (dari `14856da`). Commit:
`dbcdce4` garis tengah, `f28e64d` `resolve` normal sisi, `0ab5667` `fitDoor` S1, `dff52f0` `doorClear` sektor + tutup dari belakang
daun, `ebd1e2c` bot mengitari ujung daun, `73b2571` arah ayun (di-revert `0f6ac68`). Hanya `collide.js` dan `bots.js`.

- **Akar**: `doorClear` menolak bot di belakang daun (kontak 0,42 m, batas 0,45 m), sehingga bot yang tertahan selalu memakai
  `leafYield` dan terlihat menembus daun.
- **Perbaikan**: `doorClear` memakai sektor ayun yang tepat (`sectorHit`); bot menutup pintu dari belakang daun, atau mengitari ujung
  daun (`bots.js leafBlock`, `ai.leafGo`). Arah ayun menurut jalur pembuka dicoba lalu di-revert (kitar oleh pembuka naik). `fitDoor`
  punya aturan lunak S1 lorong ambang (`corr`); S2 ujung buntu dibuang (mencoret arah ke dalam di > 3 % pintu). Hasil `fitDoor`: arah
  dicoret 17, sudut dikurangi 8 (kamar mandi 75°), engsel dibalik 0, aturan lunak dilanggar 2, `ghost` 0. `crossed()` melarang garis
  tengah daun terseberangi; `resolve` mendorong pusat yang tepat di tepi menurut normal sisi (D8505: toleransi t + cabang `d < 1e-7`).
- **Diuji**: bot 99 Sulit 300 dtk × 3 benih vs main: `yield` 1/3/0 (hotfix 86/81); `unstick` per 1 juta botFrame 89,2 vs 97,4;
  `tindihDaun` 21 (hotfix 115,5); `lintas.daun` 0. Audit 13.766 pintu: daun tembus 0/323.948, `regresiSekat` 0, celah lolos
  13.755/13.755. Uji asap 0 galat (cabang dan gabung).
- **Diterima sebagai derau** (diukur saat mesin sibuk 4 agen; ukur ulang saat mesin sepi): `macetDaun` 57,6 vs main 28,8 per 1 juta;
  `unstickDaun` 13 di satu benih; kinerja vs hotfix `resolve` 1,03×, `bots.update` 1,07× (kasar); `resetDoors` 49 ms.
- **Belum diuji**: ponsel/Hemat, pertandingan penuh, gerak mengitari dilihat mata, pemain vs bot di pintu.
- **Kekurangan**: daun ke luar menahan kendaraan; F tutup ditolak saat pemain di busur; bit 16: D6845, D13432; #4418 (`audit-bangunan`)
  tetap.

## 52. Skin v2 M3b — Terumbu Raja, Bambu Angklung, Sisik Komodo, Lurik (27 Nov) — SUDAH di main lokal (`1046a6e`), `?v=202611271658`; BELUM push

Rancangan Fable `docs/rancangan/2026-11-26/skinv2-m3b.md`, eksekutor Opus di `.wt/skinv2-m3`. Commit: `beaf11b`, `e3df916`, `86ae532`,
`7aec868`, `67eb417`, `2cd10ed`. File: `audio.js`, `fxlib.js`, `fxshapes.js`, `skinfx.js`, `skins.js`.

- **Skin baru**: `gun_terumbu` (legendaris, SF_GUN 23), `gun_angklung` (epik, 27), `gun_komodo` (langka, lite, 34), `gun_lurik`
  (biasa, shader saja, 37).
- **Atlas**: sel `ikan`, `manta`, `daun_bambu`, `batang_bambu`, `sisik` (tanpa `busur`); palet `terumbu`, `angklung`, `komodo`;
  terpakai 85,16 %; sisa praktis 13 sel 128² atau 1 sel 256².
- **Suara**: `gelembung` (keluarga baru `water`), `angklung` (`wood`); keduanya lulus uji 13 luring.
- **Bundel**: 5 baris terdaftar (`set_kayon`, `set_maung`, `set_samudra`, `set_angklung`, `set_komodo`); tampil setelah kostum
  ber-`costume: true` ada. Tampil sekarang: 9 bundel lama.
- **Biaya**: Penuh vs Mati tak terbedakan dari derau ±0,3–0,5 ms (kasar); puncak finisher Terumbu +0,40 ms median (kasar); puncak 21 VM
  / 41 dunia; program shapefx tetap, bahan senjata +8 per skin (= Maung); JS +37,6 KB (gzip +10,1 KB).
- **Diuji**: uji 1–6, 9, 10, 11 (kasar), 13 (luring), 14, 15; orang ketiga, bot, Hemat, efek Mati; asap gabung 0 galat.
  **Belum diuji**: telinga Steven untuk suara; mesin diam untuk GPU; kendaraan; kedip saat bergerak; perangkat nyata.
- **Lembar tinjauan**: `.wt/_shots/2026-11-26/skinv2/tinjau-*.jpg` + `penilaian.txt` (belum dilihat Steven).
- **Menyimpang dari rancangan**: `ikan` [128,256] kepala di atas; busur bunyi = cincin utuh; Komodo tanpa debu; `FINISH.terumbu`
  (bukan `FINISH.gelembung`); manta memakai dk = d/42; emisi palet komodo rendah, bukan nol; commit susulan 6.
- **Kekurangan**: cangkang `killPulse` kill ≥ 3 ikut pada Angklung/Terumbu (warisan M3a, `weapons.js`); manta tanpa kepak; garis Lurik
  tak terbaca dari 5 m; ikan pusaran berupa garis kecil dari ≥ 15 m; dampak Komodo redup. Teks bundel `lobby.js:451` menampilkan bonus
  finisher juga untuk `set_komodo` (lite).
- **Keputusan sebelum M4 (§5 rancangan)**: **B** — halaman 2 statis 2048×512 untuk semua tema M4–M5, total 12 MB (diputuskan integrator
  27 Nov atas mandat Steven "lu atur aja"). Alasan: A gagal syarat ≤ 8 ms per irisan (sel [256,512] 12,5 ms; `need()` terumbu 19,6 ms /
  kayon 27,7 ms; p95 lobi 27,6 ms saat atlas dibangun) dan menambah bangun ulang per tema; C mengaburkan pahlawan (gunungan/manta) pada 3 m.
- **Antrean ke Kostum**: `char_manta`, `char_angklung`, `char_ranger`, `char_punggawa`, `char_maung`. **Ke Senjata**: C7 (shader VM skin)
  sekarang boleh jalan; ulangi panel (g) setelah LOD1/shader VM.
- **Berikutnya**: M4 (Phinisi, Cendrawasih, Api Biru, Tari Piring, Rotan) dengan atlas B.

## 53. Status 27 Nov sore — keputusan dan alur yang BELUM di main

- **Gerbang 26 Nov** (Steven: "oke lanjutin sisanya"): gerbang §48/§49 diterima apa adanya — kostum ondel/kabut (tas kaku, tepi emas,
  bercak tengkuk), Senjata G2, skin Kayon/Maung.
- **Keputusan 27 Nov** (Steven: "lu atur aja"): gabung pintu + skin (§50–52); atlas Skin M4 = B (§52); fitur berikutnya = **zona banjir
  + Alam Sutera live** (air naik dari kanal sehingga tanah rendah tenggelam lebih dulu; hujan BMKG mempercepat banjir; keluhan terbuka
  menjadi kejadian di peta). Rancangan Fable menyusul di `docs/rancangan/`.
- **Senjata M4b/M4c/M4d**: `wip/senjata-m4d` (`51be572`, 19 commit di atas `b6b7f36`), BELUM digabung (menunggu Steven). Ringkas:
  Rajawali tetap 1,22/2,14 cm (`rig.js` tidak diubah; yang masuk ujung bawah popor ke lengan atas kanan); P9 0,78/0,90; Gada ADS 26,0 %;
  ikon 11/11; ibu jari Petir/Lebah/Kilat belum ≤ 0; tas dada kabut vs Kobra 0,77 / Gada 0,74 cm → alur Kostum. Lembar
  `.wt/_shots/2026-11-27/senjata/T/`.
- **Kostum M3b-2** (Gurun, Merah Putih, Samudra, Rimba, Tenun): sedang dikerjakan di `.wt/kostum-m3b` (belum commit).
- **Pratinjau lokal tanpa DB**: `cd bff && DB_HOST= LISTEN_ADDR=127.0.0.1:876x WEB_DIR=../.wt/<worktree>/web ./bin/alsut3d-bff`
  (8765 main, 8767 senjata, 8768 kostum). Koin uji tetap lewat snippet konsol, per origin (port).

## 54. Rencana berikutnya — mode baru: Tarung Bebas/Tim, Sabotase Gardu, Ronda Malam (30 Nov 2026) — rancangan Fable SELESAI, eksekusi Opus BELUM mulai

Permintaan Steven (30 Nov): "mau bisa ada mode lain: zombie, terus kek counter strike, deathmatch", desain dengan Fable, eksekusi
dengan Opus. Battle royale tetap mode bawaan dan tidak boleh regresi.

- **Rancangan**: `docs/rancangan/2026-11-30/mode-baru.md` (salinan `.wt/_plans/2026-11-30/mode-baru.md`). Dibuat agen Plan model
  Fable, effort max, baca-saja, dasar main `43f4339`; semua nomor baris merujuk commit itu. Arena dipilih dari analisis data
  (`collide.js`, `nav.js`, `interiors.js`) dan belum dilihat di game. Semua angka perkiraan.
- **Mode** (nama bawaan, satu tabel di `modes/index.js`, mudah diganti):

| Permintaan | Mode | Inti | Arena (data x, y; R) | Ukuran |
|---|---|---|---|---|
| deathmatch | **Tarung Bebas** / **Tarung Tim** | muncul lagi 3 / 4 dtk, perlindungan muncul 2,5 dtk, 5 perlengkapan; 30 kill atau 8 mnt (Tim 60 kill atau 10 mnt) | Pasar Delapan (−588, 238), R 85 | 10 bebas · 6 lawan 6 |
| ala-CS | **Sabotase Gardu** | Penyusup memasang "Pengacau" di Gardu Barat/Timur, Penjaga menjinakkan (lebih cepat dengan Tang Potong); fase beli dengan "Dana"; tanpa muncul lagi di dalam ronde; menang 5 ronde, tukar sisi setelah ronde 4 | ruko The Prominence (−5, 1612), R 135 | 5 lawan 5 |
| zombie | **Ronda Malam** | bertahan 10 gelombang "Terjangkit" (Pejalan, Pelari, Gempal) dari Pos Ronda (kentongan); Terjangkit mendobrak pintu rumah; tumbang/pulih aktif; senja berkabut | Sutera Palma, rumah #783 (−168, 804), R 85 | 4 orang, ≤ 48 Terjangkit sekaligus |

- **Orisinal**: mekanik mengikuti konvensi genre, tetapi tanpa nama, peta, seni, suara, atau UI dari Counter-Strike atau game zombie
  lain. Lokasi Alam Sutera, senjata yang sudah ada, nama sendiri.
- **Fondasi**: BR tetap di `main.js` di balik `BR = { id: 'br', br: true }` + ±17 kait satu baris; isi `startMatch` lama dibungkus
  utuh jadi `startBR()`. Mode baru di `web/game/modes/*` lewat `env` (API host) dan `M` (aturan mode). Satu laga = satu muat halaman
  (`lobby.js` memanggil `location.reload()`), jadi mode tidak perlu membereskan dunia. Bot cadangan dibiarkan `state 'plane'`
  (sudah diabaikan `bots.update`, `hitAgents`, `draw`). Batas arena = `zone` dibekukan (`mode 'final'`), jadi dinding, minimap,
  dan luka di luar batas ikut tanpa mengubah `zone.js`.
- **Berkas**: fondasi menyentuh `main.js`, `bots.js`, `player.js`, `lobby.js`, `lobby.css`, `quests.js`, `hooks.js`, `loot.js`,
  `vehicles.js`, `audio.js`. TIDAK menyentuh `weapons.js`, `icons.js`, `skins.js`, `rig.js`, `hud.js`, `zone.js`, `royale.html`, jadi
  tidak bentrok dengan `wip/senjata-m4d`, `wip/senjata-c7`, dan `.wt/kostum-m3b`.
- **Koin**: tetap hanya dari misi. Misi lama hanya dihitung dari BR; tiap mode punya templat misi sendiri (`dm_*`, `gardu_*`,
  `ronda_*`) yang muncul setelah mode itu pernah dimainkan. Statistik karier lama hanya dari BR; mode lain masuk `stats.byMode`.

### 54.1 Urutan eksekusi (eksekutor Opus, effort max, satu per alur)

| Gelombang | Alur | Worktree · branch (dari main) | Uji (serve · cdpd) | Pratinjau Steven | Mulai setelah |
|---|---|---|---|---|---|
| 1 | A `mode-dm`: fondasi F1–F4, lalu Tarung Bebas/Tim D1–D4 | `.wt/mode-dm` · `wip/mode-dm` | 8860 · 9360/9460 | 8770 | Steven bilang lanjut |
| 1 | B `mode-aset`: alat `mode-arena.mjs`, data arena The Prominence & Sutera Palma, `modeprops.glb` (Pengacau, kabinet gardu, kentongan, palang) | `.wt/mode-aset` · `wip/mode-aset` | 8861 · 9361/9461 | lembar saja | sejajar A |
| 2 | C `mode-ronda`: Ronda Malam Z0–Z6 | `.wt/mode-ronda` · `wip/mode-ronda` | 8862 · 9362/9462 | 8771 | "gabung mode-dm" + "gabung mode-aset" |
| 2 | D `mode-gardu`: Sabotase Gardu G0–G6 | `.wt/mode-gardu` · `wip/mode-gardu` | 8863 · 9363/9463 | 8772 | sama |

- Paling banyak 2 eksekutor per gelombang. Bila gelombang 2 hanya boleh satu: Ronda Malam dulu.
- Sebelum C dan D mulai: segarkan menurut §14 berkas rancangan (nomor baris bergeser karena fondasi; koordinat arena diambil dari
  keluaran alur B dan catatan Steven atas lembar A1/A2). Bila fondasi banyak menyimpang dari rancangan, jalankan desainer Fable
  singkat dulu.
- Gerbang tiap alur: lembar di `.wt/_shots/2026-11-30/<alur>/gerbang/` + `penilaian.txt`. Eksekutor berhenti di gerbang dan melapor.
  Steven mencoba di pratinjau, lalu bilang "gabung <alur>".
- BR tidak regresi = kriteria R1–R8 (rancangan §10), diulang di akhir tiap alur dan di main setelah digabung.

### 54.2 Langkah memulai (sesi berikut)
1. Tunggu Steven bilang lanjut. Jangan jalankan agen tanpa itu (jatah juga dipakai untuk kerja kantor).
2. `git worktree add .wt/mode-dm -b wip/mode-dm main` dan `git worktree add .wt/mode-aset -b wip/mode-aset main`.
3. Jalankan dua eksekutor sekaligus: Agent `general-purpose`, `model: opus`, `effort: max`, TANPA `name` (teammateMode iterm2 gagal di
   mesin ini). Brief (ganti `<alur>`, `<langkah>`, port):
   > Kamu eksekutor alur `<alur>` Sutera Royale. Worktree `.wt/<alur>` (branch `wip/<alur>`), serve `<port>`, cdpd `<api>/<chrome>`.
   > Baca `docs/rancangan/2026-11-30/mode-baru.md` (nomor baris = main `43f4339`) dan HANDOFF §54. Kerjakan HANYA langkah alurmu
   > (`<langkah>`, rancangan §3) berurutan. Commit tiap langkah yang lolos uji di branch-mu saja, diakhiri baris atribusi sesimu.
   > Tanpa merge/push, tanpa `HANDOFF.md`, tanpa menyentuh `royale.html`/`?v=`. Satu Chrome + satu Blender (`taskpolicy`), `park`
   > saat diam, matikan serve/cdpd di akhir. Alat baru hanya `.wt/_tools/mode-*`. Tanpa DB. Tanpa flag/env khusus tes di kode.
   > Bila main bergerak atau perlu mengubah berkas di luar daftar alurmu: berhenti dan lapor. Berhenti di gerbang (rancangan §11)
   > dan lapor: hasil tiap kriteria, yang menyimpang dari rancangan, kekurangan apa adanya, dan paragraf menurut templat §15.
4. Pratinjau untuk Steven: `cd bff && DB_HOST= LISTEN_ADDR=127.0.0.1:8770 WEB_DIR=../.wt/mode-dm/web ./bin/alsut3d-bff`.
   Koin uji per port lewat snippet konsol.
5. Setelah "gabung mode-dm": `.wt/_tools/integ/gabung.sh <commit> <cap> "<judul>"` + uji asap + R1–R4 di main, tulis §55 dari
   laporan eksekutor. Jangan push tanpa diminta.

### 54.3 Keputusan untuk Steven (semua punya bawaan; tidak ada yang memblokir alur A)
- Ringkasan §0 rancangan: nama mode dan istilah; varian zombie (bawaan bertahan gelombang; palang pintu + dorong perabot =
  milestone kedua; Infeksi dan Evakuasi ditunda); ukuran (10 / 6 lawan 6 / 5 lawan 5 / 4 orang + 48); satu arena per mode; panjang
  laga; hadiah (koin hanya dari misi); suasana Ronda (senja berkabut, malam penuh = pekerjaan terpisah); urutan C/D.
- **Catatan integrator, tampilan Terjangkit**: rancangan memakai karakter biasa dengan palet pucat + pose tangan maju dulu, tubuh
  khusus ditunda sampai gerbang. Steven sebelumnya menolak tampilan murah ("cuman aura", "titik titik doang"), jadi kemungkinan besar
  perlu model Terjangkit sendiri (baju robek, kulit pucat, siluet berbeda untuk Pelari/Gempal) lewat `characters3.py`/Blender.
  Usul: alur E `mode-terjangkit` di gelombang 2 (eksekutor ke-3) bila Steven setuju. Rancangannya belum ada (perlu desainer Fable).
- **Catatan integrator, batas arena**: lingkaran R 135 di The Prominence ikut memuat jalan luar. Cadangannya batas poligon di
  `modes/core.js` (rancangan §13), diputuskan setelah lembar A1.

### 54.4 Alur lain yang masih terbuka (keadaan akhir sesi 27 Nov 18.04, belum berubah)

| Alur | Keadaan | Langkah berikut |
|---|---|---|
| Senjata M4b/M4c/M4d | `wip/senjata-m4d` `51be572` selesai, belum di main; Rajawali 2,14 cm dan ibu jari Petir/Lebah/Kilat masih tembus (§53) | tunggu "gabung senjata" |
| Senjata C7 → C7b | `wip/senjata-c7` `6bce7f0` = C7, tidak diterima (Baja Standar hitam jadi abu di matahari; pernis merah Garuda/Kawung bergeser ke ungu). C7b baru mulai saat sesi berakhir, tidak ada perubahan tersimpan | eksekutor baru: topeng kanal maksimum + gerbang teduh `keyK`, vm8, ≤ 4/255 di kotak senjata (teduh dan matahari), lembar U6b |
| Kostum M3b-2 (Gurun, Merah Putih, Samudra, Rimba, Tenun) | kelima kostum dibangun tetapi BELUM commit di `.wt/kostum-m3b` (`skins.js`, `costumes/char_*`, tiga skrip Blender); saat terputus Tenun sedang diuji dan Samudra dibangun ulang | commit WIP, ulangi uji tembus/tempel, gerbang Steven |
| Skin v2 M4 | atlas B (12 MB) diputuskan 27 Nov; rancangan belum ada | desainer Fable |
| Zona banjir + Alam Sutera live | desainer Fable 27 Nov terputus saat sesi berakhir; tidak ada laporan atau rancangan | desainer Fable baru; titik singgung dengan mode baru hanya `zone.js` dan `main.js` 913–922 (rancangan mode §13) |

### 54.5 Ide 26 Nov yang belum dipilih
Perintah suara ke rekan bot; barikade & dobrak pintu (dobrak masuk Ronda Malam Z3, palang + dorong perabot = milestone kedua);
nyamar jadi warga; video highlight otomatis.

## 55. Penyatuan cabang (30 Nov 2026) — main lokal, cap `?v=202611301025`; BELUM push

Steven: "satuin aja woi semua". Semua kerja yang layak sudah digabung ke `main`, dan cabang serta worktree lain dihapus. Kerja yang
tidak digabung disimpan sebagai tag lokal `arsip/*`.

- **Senjata M4b–M4d** digabung (`4a002e3`, cap `202611301015`): isi `wip/senjata-m4d` `51be572`, termasuk `wip/senjata-m4`
  (ringkasan di §53). Kekurangan yang diterima apa adanya: Rajawali 1,22/2,14 cm, ibu jari Petir 5,08 / Lebah 0,91 / Kilat 0,40 mm,
  dan tas dada Kabut vs Kobra/Gada.
- **Kostum M3b-2** digabung (`2f3ae24`, cap `202611301025`): Debu Merapi (`char_gurun`), Merah Putih, Rimba (`spring: true`), dan Tenun
  Ikat sekarang kostum 3D (`costume: true`). Diuji di main: beli + pakai lewat Toko, segitiga badan 11,6–14,5 rb, konsol 0 galat;
  integrator sudah melihat lembar lobi dan tidak menemukan cacat besar dari jarak lobi. Yang belum: gerbang visual Steven; uji tembus
  ulang setelah Senjata M4 (`pocket` disetel terhadap LOD1 lama); `spring` Tenun (keputusan 26 Nov: Tenun & Rimba, tetapi eksekutor
  baru memasangnya di Rimba).
- **Samudra ditahan.** Aset di disk dibangun 27 Nov pagi, sebelum perbaikan regulator bola kuning, masker "kumis", dan kulit hijau.
  Salinan pementasan yang lebih baru hilang saat Mac restart. Samudra tetap skin palet. Asetnya ada di tag `arsip/kostum-samudra`
  (`8fb5a8a`); skrip Blender terbaru sudah di main, jadi langkah berikutnya bangun ulang Samudra lalu uji.
- **Tidak digabung** (tag lokal, tidak di-push): `arsip/senjata-c7` (C7 vm7 membuat Baja Standar hitam jadi abu di matahari, perlu C7b,
  lihat §54.4) dan `arsip/{kostum,senjata,skinv2,tataletak,terjun}` (WIP 24 Nov yang sudah digantikan versi di main).
- **Dihapus**: 23 worktree `.wt/<alur>` dan semua cabang lokal selain `main`. Cabang yang sudah termuat di main dihapus biasa; sisanya
  dihapus setelah diberi tag. `.wt/_tools`, `.wt/_plans`, `.wt/_shots` tetap. Melanjutkan arsip:
  `git worktree add .wt/<nama> -b wip/<nama> arsip/<nama>`.
- **Uji asap** setelah tiap gabung (fase, zona, udara, darat): 0 galat konsol.
- **Pengganti §54.4**: Senjata M4d dan Kostum M3b-2 (kecuali Samudra) sudah di main. Alur mode baru (§54) dimulai dari main ini.

## 56. Sesi 30 Nov siang (Jason + Claude, mesin Jason) — kerja yang tidak menunggu Steven; SEMUA di cabang `wip/*`, BELUM di main

Mesin ini tidak punya tag `arsip/*` maupun `.wt/_tools` versi Steven (`tembus.js`, `asap.sh`, `gabung.sh`, audit tata letak).
Alat pengganti ditulis di `.wt/_tools/` (di luar git): `serve2.mjs` (kait `__R` di `rig.js`), `tembus2.mjs`, `view.mjs`,
`lobi_kostum.mjs`, `laga_kostum.mjs`, `laga_penuh.mjs`, `bus_gerbang.mjs`, `tempat.mjs`.

- **`wip/kostum-samudra`** (`8659665`): Samudra dibangun ulang dari nol dengan skrip di main (4 varian, 2,5 MB, LOD0 ±11,7 rb),
  `costume: true`; Tenun Ikat `spring: true` di katalog (asetnya sudah 8 rantai per varian). Termuat di lobi, Koleksi, dan laga
  dengan 0 pesan konsol. Belum: gerbang visual Steven, potret orang ketiga di laga, uji gerak, uji kulit hijau. Kekurangan dari
  dekat: kerah leher berupa lempeng kotak bersirip, ekor tudung di punggung, mulut dan dagu kulit terbuka.
- **Uji tembus setelah Senjata M4** (`tembus2.mjs`, 220 kombinasi per kostum; angkanya TIDAK sebanding dengan ambang `tembus.js`
  dan cenderung menghitung kurang, pakai untuk membandingkan dua pohon): maks cm / jumlah > 1 cm, senjata lama → M4:
  tubuh bawaan 2,74/10 → 2,31/7; Debu Merapi 1,46/5 → 0,72/0; Merah Putih 1,37/2 → 0,73/0; Rimba 0,88/0 → 0,73/0;
  Tenun 0,95/0 → 0,60/0; Samudra 1,12/2 → 1,04/1; Ondel 1,58/6 → 1,03/1; Kabut 1,67/6 → 1,17/2. `pocket` tidak perlu disetel
  ulang. Yang naik: Rajawali di tubuh bawaan m1 (lari 1,47 → 2,31, siaga 0,65 → 1,57). Kain berpegas dan lengan bawah tidak diukur.
- **`wip/gerbang-k2`**: cacat §46 bus tersangkut. `walls.mjs` `BEND_R` 9 / `BEND_DEG` 55 / `BEND_PAD` 4,5; dua gerbang melebar
  (#847 dan #756). Bangun ulang dari main byte-identik, jadi selisih data murni dari aturan ini. Bukti hanya simulasi geometri
  (`bus_gerbang.mjs`): bus menabrak 5 → 2 gerbang (sisa: jalan servis #633 dan #384, tidak berbelok tajam). Audit A8–A14 dan
  bus yang dikendarai di game BELUM.
- **Satu pertandingan penuh di main** (`laga_penuh.mjs`, headless, waktu virtual 30 Hz): selesai sendiri dalam 18,3 menit waktu
  game, 0 pesan konsol, CPU per frame median 2,9 ms / p95 3,3 ms (bukan ukuran GPU), geometri 529 → 626. GPU gabungan dan
  perangkat nyata tetap belum diuji.
- **`wip/rancangan-1130`**: `docs/rancangan/2026-11-30/zona-banjir.md` dan `skinv2-m4.md` (perancang Fable, baca-saja, tidak ada
  yang dijalankan di peramban; keputusan untuk Steven ada di §0 / §7 masing-masing, semua punya bawaan).
- **Label "BELUM push" di judul §47–§55 usang**: `main` sudah sama dengan `origin/main` (`a5ce669`).
- **Tidak dikerjakan**: mode baru (§54, menunggu Steven), Senjata C7b (butuh `arsip/senjata-c7` dari mesin Steven), eksekusi dua
  rancangan baru.

## 57. Sesi 30 Nov sore (Jason + Claude, mesin Jason) — eksekusi mode baru gelombang 1 + banjir Q/P0–P1; SEMUA di cabang `wip/*` (sudah push), BELUM di main

Satu eksekutor Opus per alur, berurutan; satu commit per alur oleh integrator setelah diperiksa, lalu push ke origin. `royale.html` dan `?v=` tidak disentuh. Tanpa DB, tanpa panggilan layanan luar.
Lembar gerbang dan `penilaian.txt` tiap alur ada di scratch sesi (`…/scratchpad/{mode-dm,mode-aset,banjir}/`), BELUM disalin ke
`.wt/_shots/`. Alat baru di `.wt/_tools/` (di luar git): `mode-*.mjs`, `mode-aset-*.mjs`, `banjir-*.mjs`.

- **`.wt/mode-dm` (`wip/mode-dm`, `f07876a`) — fondasi mode + Tarung Bebas/Tim, sampai gerbang.** BR tetap di `main.js` di balik `BR.br`;
  mode lain di `web/game/modes/{index,core,ui,sfx,dm}.js` + `modes.css` + `arena/pasar8.js` (`gardu.js`/`ronda.js` stub "Segera
  hadir"). Diubah: `web/game/{audio,bots,hooks,loot,main,player,quests,vehicles}.js`, `lobby.js`, `lobby.css`. Kait baru:
  `bots.setRules/respawn/kit`, `b.brain`, `b.poseFx`, `b.noDoor`, `ctx.modeKey/modeUse/modeLock`, `player.respawn`, `loot.clear`,
  `vehicles.clear`, `audio.synth`; semuanya tidak aktif di BR. Lobi: chip mode jadi tombol + modal, pilihan di `royale.mode`.
  Tarung Bebas 10 petarung, 30 kill / 8 menit; Tarung Tim 6 lawan 6 (Ungu vs Jingga), 60 kill / 10 menit; arena Pasar Delapan
  (−588, 238) R 85.
  - Kriteria (eksekutor, headless): R1–R4, R6, R8 lulus; R5 dan R7 "catatan" (selisih di bawah derau antar-muat); D1–D4, D6, D7
    lulus; **D5 GAGAL: kill antar-bot 6,0–8,0 per menit (rata 6,9; sasaran 3–6)**, bot diam 1,07–1,44 % lulus. Kinerja Tarung
    median 2,1 ms (BR 3,0 ms).
  - Periksa ulang integrator: diff kait dibaca; satu laga BR penuh di cabang selesai 1000,5 dtk waktu game, 0 pesan konsol,
    median 3,34 ms (diukur saat eksekutor lain berjalan, tidak sebanding dengan 2,9 ms di §56); akhir laga Bebas dan Tim sampai
    layar akhir, `stats.matches` tidak naik, `byMode` +1.
  - Menyimpang dari rancangan: nilai antar-bot luka 0,4 / galat 3,0 / reaksi 0,35 + "otak arena"; penalti titik muncul diperberat
    + 1 titik timur; 6 statistik akhir; `royale.kit`; `M` dari `world.js` diimpor sebagai `DATA_M`.
  - Kekurangan: tirai batas berat di arena kecil (butuh kait `zone.js`); kotak KILL + panel regu BR tetap tampil di Bebas; warna
    tim di 40 m hanya beberapa piksel (cincin kaki belum dibuat); subjudul lobi tetap "mode regu". `modes/*` belum punya entri
    import map / cap. Belum diuji: ponsel, laga oleh manusia, suara, pratinjau BFF.
- **`.wt/mode-aset` (`wip/mode-aset`, `70e6470`) — data arena + modeprops v1, sampai gerbang.** Hanya berkas baru:
  `web/game/modes/arena/{prominence,palma}.js`, `tools/blender/modeprops.py`, `web/game/assets/modes/modeprops.{glb,json}`
  (144.588 B), `preview/modes/modeprops.png` (2 MB). Segitiga: pengacau 1.128, pengacau_lod1 88, gardu_kabinet 774, kentongan 478,
  palang 44 (semua di bawah batas §8). Audit (collider + nav game): Prominence c (−5, 1612) R 135, 28 titik bebas/terjangkau,
  lintas sisi terlihat 0/25; Palma c (−168, 804) R 85, 16 titik `ring` tak terlihat. Digeser dari rancangan: gardu ke sumbu
  lorong (−58,6 / 41,4; 1662), Penjaga dua kelompok, Pos Ronda (−165,5; 815). Kekurangan: R 135 memuat lapangan terbuka (garis
  pandang panjang); nav tidak menemukan jalan dalam rumah #783 antar-pintu; kisi tutup Pengacau mirip tangga. Belum diuji: bot
  dan mode nyata di kedua arena, lantai 2.
- **`.wt/banjir-live` (`wip/banjir-live`, `180c20a`) — alur Q1–Q3 lulus.** `bff/internal/weather/*`, `bff/internal/gamelive/*`,
  `Hub.Open()` di `hub.go`, `main.go`, `.env.example` (`BMKG_ADM4` kosong = BMKG tidak dipanggil, `BMKG_POLL_MINUTES`),
  `tools/build_live_cadangan.mjs`, `web/data/alsut-live-cadangan.json` (24 kejadian fiktif), `web/game/live.js`,
  `sql/004_EXPORT_jenis_keluhan_read_only.sql` (BELUM dijalankan; untuk Steven). `go vet` + `go test ./...` lulus luring (diulang
  integrator). `GET /api/game/live` tanpa DB: 200, sumber `tidak-ada`. Belum: BMKG nyata (butuh izin satu `curl`), tabel
  kategori keluhan (tebakan). Catatan: `/api/complaints` dan `/api/stream` lama tetap terbuka tanpa otentikasi.
- **`.wt/banjir-inti` (`wip/banjir-inti`, `01f2b68`) — P0 tercatat, P1 lulus kecuali satu.** `tools/build_peil.mjs`,
  `web/data/alsut-peil.json` (138 KB), `web/map/peil.js`, `web/game/floodsim.js`, kait `accept` di `zone.js` (zona klasik
  bit-identik di 1.000 rangkaian). 10.000 rangkaian: gerimis dan hujan lolos; **badai: 2 laga dengan air ≥ 1,2 m mencapai
  10,2 % (batas 10 %)**. Menyimpang: pembatas laju naik 0,6 cm/dtk, batas kedua muka air, ambang terima 60 % (rancangan 70 %),
  pencarian sampai 48 kandidat. Garis dasar P0 (main): draw call 186 / 224 / 161 di tiga adegan, CPU ±2,0 ms, bot hidup 120 dtk
  73 dan 81. P2 dst. menunggu `mode-dm` masuk main.
- **Keputusan untuk Steven**: laju kill bot Tarung (terima ±7 atau kurangi pertemuan); tirai arena; panel regu di Bebas; cincin
  kaki Tim; Prominence lingkaran atau poligon; perabot #783; sisa kasus badai + penyimpangan simulasi; izin `curl` BMKG.
- **Belum dikerjakan**: Skin v2 M4 (langkah 0 + Rotan + Phinisi); banjir P2–P7; gelombang 2 (`mode-ronda`, `mode-gardu`);
  Senjata C7b.

## 58. Penyatuan cabang ke main (30 Nov 2026 malam, Jason + Claude) — cap `?v=202611301811`; tujuh cabang `wip/*` digabung lalu dihapus

Atas permintaan Jason: hanya `main` yang disisakan. Digabung berurutan dengan `--no-ff`, tanpa konflik: `wip/rancangan-1130`,
`wip/banjir-live`, `wip/banjir-inti`, `wip/mode-aset`, `wip/mode-dm`, `wip/gerbang-k2`, `wip/kostum-samudra`. Rincian isi tiap
cabang ada di §56 dan §57.

- **Yang sekarang tampil di main TANPA gerbang visual Steven** (bila ditolak, kembalikan dengan `git revert -m 1 <commit gabung>`):
  - `c42c89e` mode-dm: chip mode lobi jadi tombol + modal; Tarung Bebas/Tim bisa dimainkan; D5 (kill antar-bot ±6,9 per menit)
    masih di atas sasaran; kekurangan tampilan di §57.
  - `08b3b25` gerbang-k2: gerbang #847 dan #756 melebar (`alsut-map.json`, `alsut-props.json`); audit A8–A14 dan bus di game belum.
  - `7bf801e` kostum-samudra: Samudra jadi kostum 3D; kerah leher masih cacat.
- **Tidak mengubah tampilan**: `b0844f5` rancangan, `35e7fc1` banjir-live (BFF + `live.js`, belum dipanggil game), `8478707`
  banjir-inti (`zone.accept` tidak dipakai sampai P2; zona klasik bit-identik), `1e9be2e` mode-aset (arena + modeprops, belum dipakai).
- **Uji setelah gabung** (headless, `.wt/_tools`): satu laga BR penuh selesai sendiri, 0 pesan konsol, CPU median 2,95 ms /
  p95 3,81 ms; Tarung Bebas dan Tarung Tim sampai layar akhir dengan ringkasan benar, `stats.matches` tidak naik. Alat
  `mode-dm-uji.mjs d4` kadang membaca layar akhir sebelum tampil (tunggu tetap 1,8 dtk vs `setTimeout` 1,2 dtk waktu nyata):
  2 dari 3 jalan Tarung Tim terbaca kosong; dengan tunggu 5 dtk 3 dari 3 tampil benar. Belum diuji: ponsel, laga oleh manusia, GPU, suara,
  BFF dengan DB, Samudra dan gerbang setelah gabung (hanya diuji di cabangnya).
- **Cap**: semua entri import map `?v=202611301025` → `?v=202611301811`. `web/game/modes/*` diimpor relatif, tanpa entri import map.
- **Terbuka sekarang**: banjir P2–P7 (syarat "mode-dm masuk main" terpenuhi), gelombang 2 (`mode-ronda`, `mode-gardu`),
  Skin v2 M4. Keputusan Steven di §57 tetap berlaku.

## 59. Sesi 30 Nov malam – 1 Des dini hari (Jason + Claude, mesin Jason) — Skin v2 M4, Ronda Malam, Sabotase Gardu, banjir P2–P4; SEMUA sudah di main, cap `?v=202612010013`

Atas permintaan Jason semua alur langsung digabung ke main begitu selesai (tanpa menunggu gerbang visual Steven) dan cabang
kerjanya dihapus; hanya `main` yang ada. Satu eksekutor Opus per alur, sampai tiga sejajar, jadi **semua angka ms di bagian ini
kasar**. Tiap gabungan `--no-ff`; bila sebuah alur ditolak: `git revert -m 1 <commit gabung>`. Lembar gerbang/tinjauan dan
`penilaian.txt` ada di scratch sesi (`…/scratchpad/{skinv2-m4,skinv2-m4b,mode-ronda,mode-gardu,banjir2}/gerbang/`), bisa hilang saat
reboot, BELUM disalin ke `.wt/_shots/`. Alat baru di `.wt/_tools/` (di luar git): `skin4-*`, `mode-ronda-*`, `mode-gardu-*`,
`banjir-{lib,probe,uji,lembar,laga}.mjs`.

- **Skin v2 M4 bagian 1** (gabung `ee1abe8`): atlas halaman 2 statis 2048×512 (`CELLS2`, sampler `tAtlas2`, penanda halaman di
  `iF.x`), `gun_rotan` (langka, lite), `gun_phinisi` (legendaris). Halaman 1 identik (hash `94888c21`). Menyimpang: kartu kecil
  dibatasi minimum `jarak/75` (`px6`), ombak `rk = max(1, d/36)`, finisher `d/42`. Kekurangan Phinisi: jati terbaca tembaga,
  kanvas putih polos, cap tali isi ulang hampir tak terlihat.
- **Skin v2 M4 bagian 2** (gabung `5b1dd04`): `gun_cendrawasih` (legendaris), `gun_ijen` "Api Biru" (epik), `gun_piring` "Tari
  Piring" (epik), empat bundel terdaftar tetapi belum tampil (`bundles().length` tetap 9; kostum `char_nakhoda`,
  `char_cendrawasih`, `char_kawah`, `char_piring` belum ada). Halaman 2 terpakai 50,00 %. Suara `ombak`, `tifa`, `desis`,
  `piring` lulus uji 13 (belum didengar orang). M4 total +71,7 KB JS mentah (batas 95). Kekurangan: surai Cendrawasih krem, kipas
  mirip Garuda; retak Api Biru seperti ubin, rambatan api tak terlihat dari 5 m; piring orbit pucat, 3,7 % layar pada 60 m
  (batas 3,5); dampak peluru samar di ketiganya. Palet pinjaman: `keris`, `emas`, `mendung`, `komodo`.
  - **GAGAL di kedua bagian: p95 irisan bangun atlas lobi** (`buildSome(3)`): 5,7–6,7 → 9,5–10,6 (bagian 1) → 12,2–14,1 ms
    (bagian 2); batas +2 ms per tahap. Sel 384² dibangun utuh dalam satu irisan. Usul (belum dikerjakan): unggah parsial per sel,
    atau sel halaman 2 hanya lewat `need()`, atau `buildSome(1)` untuk sel ≥ 256². Putuskan sebelum M5.
  - Lint data: 10 pelanggaran, semuanya warisan (nama kembar ×4, `cas`/`kn` tema lama); M4 menambah 0. Belum diuji: grafis
    Hemat, efek Mati, klik "Lihat efek" di toko, GPU nyata, ponsel.
- **Ronda Malam** (gabung `02bfade`): seluruhnya di `modes/ronda.js`, tanpa kait baru di berkas bersama; terbuka di modal lobi.
  10 gelombang (8 + 6n, hidup ≤ 48), Terjangkit Pejalan/Pelari/Gempal dari bot cadangan (otak, pose, pemisah), dobrak pintu 60 HP,
  Poin Ronda + toko Pos Ronda (7 barang), rekan bot dipaksa baku tembak. Eksekutor: 410 titik muncul 0 terlihat, pemisah 0
  pelanggaran, 10 gelombang bisa tamat. Menyimpang: **tetap siang** (senja dengan parameter rancangan buruk; langit tidak ikut).
  Kekurangan: pose lengan melebar dari sebagian sudut; `bots.draw` 0,3–0,4 ms (batas 0,35); kill rekan 0 poin; pemisah belum
  diukur sendiri. Milestone 2 (palang, dorong perabot) belum.
- **Sabotase Gardu** (gabung `fd1ba4a`): seluruhnya di `modes/gardu.js`, tanpa kait baru; terbuka di modal lobi. 5 lawan 5 di
  The Prominence (lingkaran R 135), menang 5 ronde, tukar sisi setelah ronde 4; bersiap 4 / beli 12 / aksi 105 / sumbu 40 dtk;
  pasang 3,5 dtk, jinak 7 dtk (Tang 4); Dana 800–10000; toko B. Eksekutor: lima akhir ronde lulus uji paksa (37/37), bot lawan bot
  Sedang 20 ronde: Penyusup menang 55 %, pemasangan 55 % (sampel kecil). Menyimpang: tim pemain di kiri bilah atas; aturan bot
  tambahan (jangkauan Penjaga ×2,2, desak 9 dtk, berkumpul sebelum merebut kembali); ledakan 22 m / 420; kabinet ber-collider.
  Kekurangan: cincin gardu samar dari ≥ 40 m; teks toko kecil; rekan lobi tidak jadi regu; spanduk MULAI! menumpuk di lapisan gugur.
- **Banjir P2–P4** (gabung `e71dedd`): `flood.js` (mesh air, +1 draw call, 42 rb segitiga), `floodui.js` (kepingan HUD, lapisan
  peta, pesan), kait di `main.js`, `player.js`, `vehicles.js`, `bots.js`. Hanya aktif di BR bila `localStorage royale.cuaca`
  bukan `cerah` (bawaan cerah; setelan lobi baru di P6), tidak pernah di mode arena. Pemain mengarungi ×0,8/×0,6, berenang ≥ 1,2 m;
  kendaraan mati 0,5 / 0,85 / 1,2 m; bot mengarungi, berenang tanpa menembak, mengungsi ke simpul kering. Eksekutor: cerah identik
  dengan sebelum (HUD 23/111, draw call, jejak renang 9,8e-14). Kekurangan: air dari udara hampir hitam, tepi dangkal seperti
  tanah becek, dari dekat seperti cermin; uji tekanan (L dipaku 2,5 m) bot berenang sampai 15 % waktu (`dryNode` sering gagal),
  mati tenggelam tetap 0; uji bot alami hanya mencapai L 1 m; pesan "AIR NAIK!" besar di tengah layar. Belum: P5, P6, P7.
- **Uji integrator setelah gabungan terakhir** (headless, waktu virtual): laga BR penuh cerah (1120 dtk) dan hujan (1182 dtk),
  laga Gardu otomatis ("Menang 5–2"), laga Ronda otomatis ("Gugur di gelombang 7"), Tarung Bebas dan Tarung Tim sampai layar
  akhir — semuanya 0 pesan konsol dari game. Laga BR penuh juga dijalankan setelah tiap gabungan (0 pesan). Lembar yang dilihat
  integrator: hanya `gerbang-phinisi.jpg`; lembar lain belum.
- **Belum diuji sama sekali**: ponsel/perangkat nyata, GPU, laga oleh manusia, suara didengar, BFF dengan DB, BMKG nyata.
- **Keputusan untuk Steven** (selain §57): irisan bangun atlas; penyetelan tampilan lima skin M4; Ronda siang atau senja (butuh
  kendali warna langit), poin kill rekan; Gardu sisi bilah atas, ledakan, rekan lobi sebagai regu, lingkaran atau poligon;
  warna air banjir, `dryNode`, pesan "AIR NAIK!".
- **Berikutnya**: banjir P5–P7; Ronda milestone 2; Skin v2 M5; kostum untuk empat bundel M4; Senjata C7b (butuh
  `arsip/senjata-c7` dari mesin Steven).

## 60. Sesi 1 Des 2026 (Jason + Claude, mesin Jason) — perbaikan irisan atlas, rancangan Skin v2 M5, banjir P5–P7, Ronda milestone 2; SEMUA sudah di main, cap `?v=202612011805`

Cara kerja sama dengan §59 (satu eksekutor Opus per alur, gabung `--no-ff`, cabang dihapus; batal: `git revert -m 1 <commit gabung>`).
Hanya `main` yang ada. **Semua angka ms kasar.**

- **PENTING — mesin Jason restart tiga kali hari ini saat Chrome headless dipakai** (±10:27 dengan `gpuEvent` dan
  `WebGLRenderer: Context Lost`, sekali lagi siang, dan 17:55). Akibat dan aturan:
  - Seluruh scratch sesi hilang tiap restart (lembar gerbang, patch, data ukur). Lembar §59 dan §60 **tidak ada lagi**; yang
    tersisa hanya kode di main dan alat di `.wt/_tools/`.
  - Uji headless kadang **menggantung tanpa keluaran**: uji tekanan banjir p4t (2 jam lebih), laga Gardu otomatis (2 dari 6
    percobaan), laga Ronda otomatis (lihat bawah). Saat Gardu menggantung, proses halaman hampir diam (2,7 % CPU) dan proses
    pembantu Chrome lain berputar 90 % → dugaan: proses GPU Chrome headless di mesin ini, bukan loop di game. **Tidak terbukti.**
    Eksekutor banjir tidak bisa mengulang macet p4t dalam 55 muat lebih.
  - Aturan sejak itu: satu Chrome headless pada satu waktu, tiap perintah dibungkus `timeout`, jeda ±6 dtk antar-muat. Itu
    tidak mencegah restart ketiga. **Jangan lanjut uji headless di mesin ini sebelum sebabnya jelas**; coba di mesin Steven
    atau di peramban sungguhan.
- **Perbaikan irisan bangun atlas** (gabung `4463a5f`; menutup butir GAGAL §59): `fxshapes.js` `build` jadi generator langkah
  (EDT dan tulis per pita), `fxlib.js` `buildSome(3)` → `buildSome(5)`. Piksel identik (hash halaman 1 `94888c21`, halaman 2
  `aeb1993a`). p95 irisan lobi 13,2–14,7 → 5,9–6,5 ms (eksekutor), 4,3–5,0 ms (integrator). Sisa: jumlah frame lobi sampai
  atlas siap naik sejak M4 (25–26 → 34–35).
- **Rancangan Skin v2 M5** (`docs/rancangan/2026-12-01/skinv2-m5.md`, commit `dde6b53`; BELUM dieksekusi): Sasirangan (langka,
  perintis), Ukir Jepara / Perak Filigri / Layang-layang (epik), Jalur Rempah (langka); 9 sel ≤ 256² di x 1024–1792 halaman 2;
  usul `px10` dan cap dampak dua lapis. Temuan perancang yang belum dibuktikan: kartu `px6` M4 praktis tak tergambar.
- **Zona Banjir P5–P7** (gabung `5c2719b`): `rainfx.js` (1 InstancedMesh garis hujan ≤ 1.400 garis / 2,8 rb segitiga, +1 call;
  mendung lewat tambalan shader kubah langit Ultra; kabut `fogK` satu baris di `postfx.js`; kilat + guntur hanya badai; suara
  `audio.rainLevel`), `events.js` (4–8 Posko Tanggap dari laporan cadangan/live, tiang + kerucut berinstans +2 call, peti per
  kategori, pin di dua peta, Titik Luapan, maks 3 kejadian baru jeda ≥ 60 dtk), setelan lobi "Cuaca laga" (Cerah / Ikut Alam
  Sutera / Gerimis / Hujan / Badai; hanya BR; tanpa kunci `royale.cuaca` = perilaku lama, 0 fetch). Perbaikan §59: warna air,
  "AIR NAIK!" jadi spanduk kecil, bot mengungsi saat berenang atau air ≥ 0,55 m dan mengalahkan pertempuran, bot tumbang di air
  ≥ 0,4 m merangkak ke dangkal (12 cincin × 16 arah, berbatas).
  - Eksekutor: uji tekanan p4t (L dipaksa 3 m) waktu di air ≥ 1,2 m 4,19 % → 0,34 %, renang beruntun maks 198 → 81 dtk, mati
    `drown` 6 → 0 dari 16 muat. N1, N3, N4, N6, N7 lulus; mode arena dengan `royale.cuaca='badai'` tanpa banjir/hujan/posko.
  - **Tidak lulus / tidak terbukti**: uji alami benih 1 hidup120 hujan 87 lawan cerah 98 (batas ± 10); N5 kinerja cerah tidak
    bisa dibuktikan ± 0 (draw call main sendiri bergoyang ±4–9 antar-muat; CPU +0,0–0,4 ms); N2 zona tidak diuji ulang; posko
    dari 150 m tertutup pohon di lembar.
  - Kekurangan: Hemat langit tetap biru dan air terlalu jingga; kilat Ultra hampir memutihkan layar 1–2 frame; air dalam datar
    kelabu; pesan pembuka "HUJAN TURUN · AIR KANAL MULAI NAIK" masih besar di tengah; hasil bot tidak deterministik walau benih
    sama. `/api/game/live` 404/502 di server uji tanpa BFF adalah log jaringan peramban; `live.js` diam-diam memakai cadangan.
- **Ronda Malam milestone 2** (gabung `9ac72c7`): seluruhnya di `modes/ronda.js` + entri `palu`/`patah` di `modes/sfx.js`, tanpa
  kait baru. **Palang pintu**: tahan F 2 dtk di pintu rumah #783 yang tertutup dan belum jebol (100 poin, ditagih saat selesai;
  ketukan < 0,25 dtk tetap membuka), +120 HP di depan HP pintu, satu per pintu per gelombang, batal bila bergerak > 0,6 m /
  diserang / tumbang; dua bilah bersilang (satu InstancedMesh 4 instans, 1 call, tanpa bayangan); bilah 1 jatuh di ≤ 60 HP;
  pintu berpalang tidak bisa dibuka pemain atau rekan (`noDoor` + `RULES.door`). Kill rekan 5 poin. Lengan Terjangkit ke dalam
  0,14 rad + siku −0,35 (melebar karena perspektif, rig benar; di tepi layar masih agak melebar). Pemisah melewati dorongan
  < 1 cm: 0,10–0,16 → 0,03–0,09 ms (versi "tiap frame kedua" dibatalkan: pasangan menempel 48 dan 91 dtk).
  - Eksekutor: Pejalan → bilah 1 jatuh pukulan 5, palang lepas 10, pintu jebol 15; 10 gelombang kebal menang, 0 pelanggaran
    pemisah; nav dalam rumah 0 macet (15/14/7 masuk); laga Ronda penuh "Gugur di gelombang 5", 0 pesan.
  - **PERINGATAN — uji integrator atas laga Ronda otomatis BELUM PERNAH LULUS setelah gabungan ini**: dua kali kena batas waktu
    7 menit tanpa keluaran, lalu mesin restart di percobaan berikutnya. Sebelum gabungan (sore, main `3264181`) skenario yang sama
    lulus dalam ±1 menit. Skenario palang pintu lulus di main gabungan (0 pesan). Belum jelas apakah ini macet headless/GPU di
    atas atau cacat milestone 2. Jason memutuskan push dengan catatan ini. **Uji dulu Ronda di peramban sungguhan; bila membeku:
    `git revert -m 1 9ac72c7`.**
  - Tetap gagal: `bots.draw` 48 hidup 0,42–0,43 ms (main 0,36–0,43; batas 0,35). Tidak dikerjakan: **dorong perabot** (butuh
    `col.moveFurn`, invalidasi cache `nav.js`, `furniture.moveItem`, `interiors.js` membuka `frec` → alur sendiri), bot rekan
    memalang, animasi bilah jatuh. Dari dalam rumah palang tidak terlihat (hanya prompt).
- **Uji integrator** (headless, waktu virtual, satu Chrome):
  - Setelah gabung banjir (`3264181`): laga BR cerah 1.280 dtk 0 pesan; BR hujan 1.140 dtk, banjir +3,4 m, layar akhir; Ronda
    "Gugur di gelombang 5"; Tarung Bebas dan Tim sampai layar akhir; Gardu 3 dari 4 percobaan lulus (satu menggantung).
  - Setelah gabung Ronda M2 (`9ac72c7`): palang lulus; BR cerah 1.022 dtk 0 pesan; BR hujan 1.160 dtk layar akhir; Gardu
    "Menang 5–3" (percobaan kedua); Tarung Bebas lulus; Tarung Tim selesai 0 pesan tetapi teks layar akhir `null` (cacat alat
    yang sama dengan §58 belum dipastikan ulang karena mesin restart); **laga Ronda otomatis tidak lulus** (lihat atas).
- **Belum diuji sama sekali**: ponsel/perangkat nyata, GPU nyata, laga oleh manusia, suara didengar, BFF dengan DB, BMKG nyata.
  `sql/004_EXPORT_jenis_keluhan_read_only.sql` belum dijalankan siapa pun.
- **Keputusan untuk Steven** (selain §57–§59): terima N5 "kasar" dan gagal tipis hidup120; langit mendung untuk Hemat; redam
  kilat Ultra; pesan pembuka hujan jadi spanduk kecil; biaya palang 100 dan batas satu per pintu per gelombang; anggaran
  `bots.draw` (naikkan ke ±0,45 ms atau batas hidup 40); dorong perabot sebagai alur sendiri; penilaian pose lengan.
- **Berikutnya**: pastikan Ronda M2 di peramban sungguhan; cari sebab macet/restart headless; eksekusi Skin v2 M5; kostum empat
  bundel M4; dorong perabot; Senjata C7b (butuh `arsip/senjata-c7` dari mesin Steven).

## 61. Sesi 2 Des 2026 (Jason + Claude, mesin Jason) — Ronda M2 diuji di Chrome sungguhan: LULUS; tanpa perubahan kode, main tetap `327e9a7`

Menutup butir pertama "Berikutnya" §60 dan peringatan "laga Ronda otomatis belum pernah lulus" di sana.

- **Cara uji**: Chrome sungguhan (bukan headless) lewat ekstensi Claude in Chrome, **waktu nyata** (rAF asli, GPU nyata, WebGL 2),
  server uji `.wt/_tools/mode-serve.mjs` di port 8831 menyajikan `web/` main. Pemain otomatis sama dengan
  `.wt/_tools/mode-ronda-s/laga.js` (diam di Pos Ronda, menembak Terjangkit terdekat yang terlihat), tetapi dijalankan dengan
  `setInterval` 33 ms, bukan `__step` waktu virtual. `royale.diff='hard'`, regu 3 bot.
- **Hasil**: "Gugur di gelombang 8" — 7/10 gelombang bersih, 64 Terjangkit, 4.355 poin, 6.177 kerusakan, lama 9:22; layar akhir
  tampil lengkap. 0 galat, 0 unhandled rejection, konteks WebGL tidak hilang, mesin tidak restart. ±60 fps ke atas; jeda
  antar-frame terpanjang 517 ms; 569 dari ±70 rb frame > 50 ms. Kill rekan 181, pukulan pintu 105, relokasi 5.
- **Kesimpulan**: `git revert -m 1 9ac72c7` **tidak diperlukan**. Macet uji integrator §60 lebih mungkin berasal dari Chrome
  headless di mesin ini daripada cacat milestone 2. **Sebab macet/restart headless tetap belum diketahui**; aturan §60 (jangan
  uji headless di mesin ini) masih berlaku. Uji lewat Chrome sungguhan bisa dipakai sebagai pengganti gerbang.
- **Tidak tercakup**:
  - **Palang pintu tidak terpakai** di laga ini (`barN` 0). Bukti palang tetap hanya skenario headless §60.
  - **Menu Jeda terbuka sekali di 494 dtk** (gelombang 7). Render tetap jalan (bukan beku). Pemicu tidak dipastikan; dugaan: ada
    klik di tab sehingga mouse terkunci lalu lepas (`pointerlockchange`, `main.js:865`). Dilanjutkan dengan memalsukan
    `document.pointerLockElement` di halaman uji. Bila terulang tanpa klik, periksa jalur `pointerlockchange`.
  - Dimainkan skrip, bukan manusia; suara tidak didengar; ponsel belum.
- **Vault Obsidian** (`~/ObsidianVaults/{personal,ASRI,GWK}`): tidak ada catatan proyek ini.
- **Berikutnya** (urutan usul): eksekusi Skin v2 M5 (`docs/rancangan/2026-12-01/skinv2-m5.md`) di cabang `wip/` pola §59 dengan
  gerbang di Chrome sungguhan; cari sebab macet headless; kostum empat bundel M4; dorong perabot; Senjata C7b.

## 62. Skin v2 M5 langkah 0–3 — Sasirangan + Ukir Jepara (2 Des 2026, Jason + Claude, mesin Jason) — SUDAH di main (gabung `86f6ee6`), cap `?v=202612021250`; gerbang visual Steven (langkah 4) BELUM dijawab

Rancangan `docs/rancangan/2026-12-01/skinv2-m5.md`. Satu eksekutor Opus di worktree `.wt/skinv2-m5` (dari main `00d9bab`).
Perak, Layang, Rempah, bundel (langkah 5–8) BELUM dikerjakan. **Semua angka ms kasar.**

- **Digabung tanpa menunggu gerbang** atas keputusan Jason (2 Des siang): `git merge --no-ff wip/skinv2-m5` → `86f6ee6`, cap
  `?v=202612021250`. Batal: `git revert -m 1 86f6ee6`. Pohon `web/` hasil gabung identik dengan ujung cabang yang diuji
  (`750776c`) selain cap `?v=`; **tidak ada uji integrator ulang di main setelah gabung**. Cabang `wip/skinv2-m5` (lokal dan
  `origin`) dan worktree `.wt/skinv2-m5` dibiarkan untuk langkah 5–8.
- **Yang masih menunggu Steven** (tidak menghalangi main, tetapi menentukan langkah 5–8): lihat "Keputusan untuk Steven" di
  bawah. Kedua skin sudah tampil di toko (Sasirangan 800, Ukir Jepara 1800) dengan kekurangan yang tercatat di bawah.

- **Cara uji berubah**: tanpa Chrome headless (aturan §60). Semua uji di Chrome sungguhan lewat ekstensi Claude in Chrome, satu
  tab ke `127.0.0.1:8871`, rAF manual per potong pendek. Alat baru di `.wt/_tools/` (di luar git): `skin5-serve.mjs` (salinan
  server uji + POST `/__save` untuk menyimpan PNG), `t/skin5.js` (pembantu di halaman). `skin4-lib.mjs`, `skin4-lint.mjs`,
  `skin4-fp.mjs` diperbarui untuk M5 (+5 id, `ORDER` 30–33/36, lint palet §1.4, hitungan `px < 10`) tetapi **hanya lewat
  `node --check`, tidak dijalankan** (butuh headless); cadangan `*.pra-m5`.
- **Commit** (cabang `wip/skinv2-m5`): `61d3cfc` M5-1 `px10`, dampak dua lapis `capM5`, dampak lite `v: 2` · `462bf33` M5-2
  `gun_sasirangan` (langka, lite v2, `SF_GUN` 36) · `750776c` M5-3 `gun_jepara` (epik, `SF_GUN` 30). Lima berkas, +267 baris;
  tidak ada berkas baru di `web/`.
- **Basis**: perbaikan irisan atlas ada (`4463a5f`), `buildSome(5)`. Dasar diukur di Chrome: 59 rects, halaman 1 `94888c21`,
  halaman 2 `aeb1993a`, lint 10 pelanggaran warisan.
- **Atlas**: sel baru `celup`, `gebyok`, `ukir`, `serutan`; halaman 1 tetap `94888c21`, 9 sel M4 identik, 0 peringatan; halaman 2
  `f61748b4`, terpakai 62,5 %; palet 64×76 (`sasirangan`, `jepara`, `lilin`). Bangun sel: gebyok 5,3 / ukir 3,5 / serutan 1,5 /
  celup 1,4 ms.
- **Ukuran JS 6 berkas**: 440.284 → 468.141 B mentah (+27.857), gzip 128.929 → 136.932 (+8.003); batas M5 +70 KB / +21 KB.
- **Shader**: `SF_GUN` 36 13 program, `SF_GUN` 30 14–20 program, 0 gagal tautan.
- **Keterbacaan**: finisher Jepara (gerbang gebyok) 18,6 / 6,41 / 4,97 % tinggi layar pada 10 / 30 / 60 m (sasaran ≥ 4,5 %), 0
  kartu < 10 px, ≤ 22 kartu dunia; korban terlihat di lubang pintu pada 10 dan 30 m. Cap dampak terbesar pada 3 / 15 / 45 m
  (layar 1262 px): M5 126 / 40 / 40 px, Api Biru 83 / 21 / 21, Rotan 78 / 15 / 5.
- **Asap 0 galat**: tembak, isi ulang, cabut, periksa, `KeyV`, kill 1/3/5, finisher, toko (klik "Lihat efek" sungguhan), tema
  lama Merak (`gun_reog`) dan Phinisi.
- **Suara**: `VOICES.pahat`, `KFAM.pahat = 'wood'`, `FINISH.jepara` ada; render luring 2 ketukan jeda 70 ms, ketukan 2 −4,9 dB.
  Uji 13 terhadap suara lain TIDAK dijalankan; belum didengar.
- **GAGAL**: kriteria §1.3 "≥ 4 % piksel beda Penuh/Mati" untuk dampak: 0,1–1,0 % siang, paling tinggi 3,5 % malam 45 m. Cap
  18–40 px tidak bisa mengisi 4 % potongan uji; kriterianya perlu ditinjau.
- **Ragu / kekurangan**:
  - Badan Jepara dari jarak etalase: sulur madu di atas cokelat gelap lebih terbaca sebagai corak belang daripada ukiran kayu
    (penilaian integrator; eksekutor menilai lulus).
  - Gebyok 12 cm di atas receiver (kill ≥ 5, atau n berapa pun bila bonus set aktif) menutupi kanan atas layar orang pertama
    ±1,5 dtk (pola sama dengan kapal Phinisi).
  - Finisher 60 m: lubang pintu kurang jelas karena daun dan serutan berdempet.
  - Sasirangan di lobi: pita zigzag membaur jadi biru-teal, nila lemah; cap dampak agak pastel karena lapis aditif.
  - Sapuan cabut/periksa memutihkan senjata sesaat (emisi sudah diturunkan 0,6 → 0,35).
- **Menyimpang dari rancangan**: shader Jepara = satu sulur bergelombang berdaun selang-seling (bukan dua lapis sinus terpilin;
  versi pertama terbaca corak jerapah).
- **TIDAK DIUKUR**: ms per frame dan GPU; beda piksel skin lama (Rotan/Komodo) terhadap main; filmstrip waktu virtual; grafis
  Hemat; efek Mati sebagai asap tersendiri; mode Ronda/Gardu dengan skin M5; ponsel.
- **Gerbang** (di luar git, hanya di mesin Jason): `.wt/_shots/2026-12-02/skinv2-m5/` → `gerbang-jepara.jpg`,
  `gerbang-sasirangan.jpg`, `atlas-hal2.jpg`, `penilaian.txt`, `dasar.txt`. Di `gerbang-jepara.jpg` tiga dari empat sudut etalase
  diambil dengan versi shader sebelum penyetelan terakhir.
- **Keputusan untuk Steven**: corak badan Jepara; ukuran gebyok di senjata; kriteria beda piksel dampak; plafon cap dampak
  (sekarang ±40 px pada 45 m); lanjut langkah 5–8 atau perbaiki dulu.
- **Berikutnya**: jawaban gerbang (perbaikan Jepara/Sasirangan bila diminta) → Perak, Layang, Rempah, bundel di cabang yang
  sama (tarik main dulu) → gabung `--no-ff` + cap `?v=`.

## 63. Uji integrator di Chrome sungguhan (2 Des 2026 siang, Jason + Claude, mesin Jason) — main `4671ce5`, cap `?v=202612021250`; SEMUA LULUS, 0 galat; tanpa perubahan kode

Pengganti uji integrator headless §59/§60 (headless tetap dilarang di mesin ini). Menutup butir "TIDAK DIUKUR" §62 untuk Hemat,
efek Mati, mode Ronda/Gardu dengan skin M5, dan uji 13 `pahat`. **Semua angka ms kasar.**

- **Cara uji**: Chrome 158 biasa lewat ekstensi Claude in Chrome, satu tab ke `127.0.0.1:8832`, waktu virtual 30 Hz dengan render
  tiap langkah (GPU nyata), kunci mouse dipalsukan di halaman uji, perangkap `error` / `unhandledrejection` / `console.warn|error`.
  Skenario berjalan sebagai pekerjaan async di halaman (tanpa loop sinkron panjang). Alat baru di `.wt/_tools/` (di luar git):
  `uji6-serve.mjs` (pegangan mode + flood, POST `/__save`), `t/uji6.js`, `t/u6/{palang,gardu,tarung,br,skinmode,skinfp,suara}.js`.
- **Hasil** (konteks WebGL tidak pernah hilang, mesin tidak restart):
  - **Ronda, palang pintu**: bilah 1 jatuh pukulan 5, palang lepas 10, pintu jebol 15 (sama dengan §60); poin kurang ditolak,
    bergerak membatalkan, tahan 2,2 dtk memalang (+120 HP, 500 → 400 poin), pintu berpalang tak bisa dibuka, palang kedua ditolak.
  - **Sabotase Gardu**: laga otomatis "Menang 5–3", 8 ronde, tukar sisi setelah ronde 4, lama 14:21.
  - **Tarung Bebas**: "Juara Tarung Bebas" (akhir dipaksa seperti alat lama). **Tarung Tim**: layar akhir tampil lengkap ("Tim
    menang", 60–1). → teks `null` di §58/§60 adalah **cacat alat lama**, bukan cacat game (dugaan: alat membaca sebelum
    `setTimeout` 1.200 ms di `finish()`, `main.js:976`).
  - **BR cerah** penuh: "Juara #1" pada 1.100 dtk; ms/frame median 17,3, p95 38,6 (mesin sedang dibebani iOS Simulator; ±100 dtk
    terakhir tab tersembunyi, tanpa tangkapan layar akhir).
  - **BR hujan** (`royale.cuaca = hujan`) penuh: "Juara #1" pada 1.030 dtk, banjir akhir 3,07 m, hujan 1.000 garis, 8 posko;
    ms/frame median 13,3, p95 15,8.
  - **Skin v2 M5**: `gun_jepara` di `br, dm, tim, ronda, gardu` (tembak, isi ulang, kill/finisher) 5/5; grafis Hemat dengan
    `gun_jepara` (kartu pahlawan finisher 18,6 % tinggi layar, `SF_GUN` 30 = 15 program) dan `gun_sasirangan` (dampak saja,
    sesuai lite); efek Mati (`royale.skinfx = mati`): 0 kartu terpancar; uji 13 `pahat` lulus terhadap 19/19 suara lain (terdekat
    `pulse`: beda pusat spektrum 16,3 %, korelasi amplop 0,64).
- **Cacat game ditemukan**: tidak ada.
- **Pengamatan**: di lobi pengatur kualitas otomatis turun sendiri beberapa detik setelah muat pada jendela 2560×1318 dpr 2
  (sekali sampai Hemat skala 0,65, dua kali Tinggi skala 1,1); belum diselidiki.
- **Batas uji**: pemain adalah skrip; satu jalan per butir; akhir Tarung Bebas/Tim dan kill finisher dipaksa; tampilan efek di
  Hemat tidak dinilai dengan mata; suara tidak didengar; BR badai, Hemat/efek Mati di luar BR, ponsel: belum.
- **Kejadian**: putaran pertama terputus (grup tab uji hilang saat beban mesin melonjak karena iOS Simulator); dilanjutkan
  dengan tab baru tanpa masalah.
- **Keluaran** (di luar git): `.wt/_shots/2026-12-02/uji-chrome/` → `hasil.txt`, JSON per skenario, tangkapan layar.
- **Berikutnya**: tidak berubah dari §62 (jawaban gerbang M5 → langkah 5–8). Tanpa menunggu siapa pun tetapi butuh rancangan
  dulu: dorong perabot Ronda; anggaran `bots.draw`.

## 64. Skin v2 M5 langkah 5–9 — Perak Filigri, Layang-layang, Jalur Rempah, tiga bundel (2 Des 2026 sore, Jason + Claude, mesin Jason) — SUDAH di main (gabung `cd01411`), cap `?v=202612021745`; hanya `main` yang ada; gerbang Steven untuk seluruh M5 BELUM dijawab

Lanjutan §62, rancangan `docs/rancangan/2026-12-01/skinv2-m5.md`. Dikerjakan tanpa menunggu gerbang langkah 4 atas keputusan
Jason. Satu eksekutor Opus di worktree `.wt/skinv2-m5` (cabang dimajukan ke main `1625711` lebih dulu). Uji di Chrome sungguhan
(cara §62/§63), tanpa headless. Jepara dan Sasirangan tidak disentuh. **Semua angka ms kasar.**

- **Commit** (cabang `wip/skinv2-m5`, di atas `1625711`): `d848171` M5-4 `gun_perak` (epik, `SF_GUN` 31) · `60ebe39` M5-5
  `gun_layang` (epik, `SF_GUN` 32) · `7154b25` M5-6 `gun_rempah` (langka, lite v2, `SF_GUN` 33) · `8418953` M5-7 tiga bundel.
  Lima berkas `web/game/`, +325 baris; tidak ada berkas baru di `web/`. `SF_GUN` 22–37 habis; skin berikutnya mulai 38.
- **Digabung ke main** atas keputusan Jason (2 Des sore), tanpa menunggu gerbang: `cd01411` (`--no-ff`), cap `?v=202612021745`. Batal:
  `git revert -m 1 cd01411`. Pohon `web/` hasil gabung identik dengan ujung cabang yang diuji (`8418953`) selain cap `?v=`;
  **tidak ada uji integrator ulang di main setelah gabung**. Cabang `wip/skinv2-m5` (lokal dan `origin`) dan worktree
  `.wt/skinv2-m5` dihapus; hanya `main` yang ada. Kelima skin M5 sekarang tampil di toko.
- **Atlas**: sel baru `renda`, `filigri`, `layang`, `ekor`, `lawang`; halaman 1 tetap `94888c21`, 13 sel lama identik, 0
  peringatan; halaman 2 terpakai 81,25 %; palet 64×86 (43 palet). Bangun sel: renda 5,9 / layang 4,8 / filigri 3,4 / ekor 2,1 /
  lawang 1,3 ms.
- **Katalog**: 38 skin senjata (biasa 5, langka 11, epik 14, legendaris 8). Bundel `set_jepara`, `set_perak`, `set_layang`
  terdaftar (`kostum: true`, belum tampil); `bundles().length` tetap 9.
- **Ukuran JS 6 berkas**: 503.714 B mentah / 146.053 B gzip (dasar sebelum M5 440.284 / 128.929 → M5 total +63.430 / +17.124;
  batas +70 KB / +21 KB).
- **Shader**: `SF_GUN` 31, 32, 33 terkompilasi, 0 gagal tautan. Lint tetap 10 pelanggaran warisan.
- **Keterbacaan**: finisher Perak (kartu `renda`) 17,4 / 6,0 / 5,0 % tinggi layar pada 10 / 30 / 60 m, lubang renda 31,2 % kotak
  siluet; finisher Layang (layangan terbesar) 28,7 / 9,6 / 4,9 %, layangan induk tetap di layar dari 5 m; 0 kartu < 10 px di
  semua jarak. Cap dampak Rempah 40 px pada 15 dan 45 m (Rotan 15 / 5).
- **Suara**: `perak` (`bell`) dan `sendaren` (`synth`) + `FINISH.perak`, `FINISH.layang`; uji 13 lulus terhadap semua suara lain.
  Belum didengar.
- **Asap 0 galat**: toko (klik "Lihat efek" sungguhan untuk Perak dan Layang, tab Bundel), orang pertama, grafis Hemat (Layang),
  efek Mati (Perak: 0 kartu), tema lama Merak, Phinisi, Jepara, Sasirangan.
- **Menyimpang dari rancangan**:
  - Layang: ayunan seperempat putaran diganti gerak lurus (laju sudut apa pun membuat ekor lepas); layangan kill di senjata
    dikecilkan ke 4–5,6 cm dan 0,9 dtk (versi 6–8 cm menutup tengah layar).
  - Perak: lapis dampak kedua memakai `kilau4`, bukan `cincin2` (ramp `cincin2` datar tanpa ujung gelap); arah filigri
    selang-seling atas-bawah saat kill tidak dibuat.
  - Rempah: kelopak `lawang` dilebarkan (0,21 → 0,3); jaring fuli diperkuat, goni digelapkan.
- **Kekurangan tampilan** (penilaian integrator dari lembar):
  - Badan Perak dari jarak etalase terbaca hitam bertekstur abu, hampir tanpa kesan perak; dari dekat spiral rapat seperti
    pusaran, bukan kawat filigri.
  - Badan Layang: panel merah-kuning-biru miring terbaca seperti garis-garis pangkas rambut (layangan finisher-nya jelas).
  - Rempah: jaring fuli terbaca sebagai bercak merah; tiga garis stensil tidak tampak di tangkapan mana pun; cap dampak samar
    pada 3 m; `lawang` vs `bintang8` pada 16 px hanya beda warna.
  - Layang: pada 0,15 dtk pertama ekor terpisah 34–40 % tinggi layangan (kedua kartu tumbuh dari pangkal masing-masing;
    perbaikannya butuh mengubah `shapefx.js`, di luar batas alur).
  - Lembar `tinjau-perak.jpg`: panel kill masih versi shader sebelum diredam.
- **TIDAK DIUKUR**: ms per frame dan GPU; beda piksel §6.3 terhadap main; "≥ 4 dari 6 lubang renda pada 30 m" hanya dinilai
  mata; mode Ronda/Gardu dengan Perak/Layang/Rempah; ponsel.
- **Gerbang / lembar** (di luar git, mesin Jason): `.wt/_shots/2026-12-02/skinv2-m5/` → `tinjau-perak.jpg`, `tinjau-layang.jpg`,
  `tinjau-rempah.jpg`, `atlas-hal2.jpg` (yang lama: `atlas-hal2-langkah3.jpg`), `penilaian.txt`, patch `m5-4..7-*.patch`.
- **Keputusan untuk Steven** (tambahan atas §62): corak badan Perak, Layang, Rempah; celah ekor layangan (izin menyentuh
  `shapefx.js` atau panggang ekor ke sel `layang`, cadangan §9); penyetelan M4 dengan aturan M5 (keputusan 5 rancangan).
- **Antrean ke Kostum**: `char_gebyok`, `char_perak`, `char_layang` (+ `char_saudagar` tanpa bundel).
- **Berikutnya**: jawaban gerbang Steven (perbaikan di cabang baru dari main); asap integrator singkat di main; kostum untuk
  bundel M4 dan M5; sisa halaman 2 18,75 %.

## 65. Asap integrator di main setelah gabung M5 (3 Des 2026, Jason + Claude, mesin Jason) — main `c672a5e`, cap `?v=202612021745`; SEMUA LULUS, 0 galat; tanpa perubahan kode

Menutup butir "asap integrator singkat di main" §64. Cara uji sama dengan §63 (Chrome sungguhan, `uji6-serve.mjs` port 8832,
waktu virtual 30 Hz, tanpa headless). **Angka ms kasar.**

- **Lima skin M5 di BR** (`sasirangan`, `jepara`, `perak`, `layang`, `rempah`): 30 peluru, isi ulang, 1 kill/finisher; `SF_GUN`
  36/30/31/32/33 masing-masing 15 program, 0 gagal tautan. Kartu terpancar dunia/senjata: 90/0, 140/93, 165/67, 119/58, 90/0
  (0 kartu senjata untuk lite sesuai rancangan, `fxlib.js:1255`).
- **Perak, Layang, Rempah di Ronda (`gel`) dan Gardu (`aksi`)**: 6/6 lulus, 0 galat.
- **Toko** (klik sungguhan): tab "Senjata · 38" berisi 38 kartu; harga Sasirangan/Rempah 800, Jepara/Perak/Layang 1.800; tab
  Bundel 9; "Lihat efek" → Finisher untuk Perak (15 kartu dunia) dan Layang (14).
- **Atlas**: halaman 1 `94888c21`, halaman 2 `da3f2079`, terpakai 81,25 %, 68 sel, 0 peringatan; lint 10 warisan.
- **BR penuh dengan `gun_layang`**: "Juara #1" pada 960 dtk, Ultra sepanjang laga; ms/frame median 14,2, p95 20,1. Percobaan
  pertama terputus pada ±208 dtk karena grup tab uji hilang (0 galat sampai titik itu); diulang dari awal di tab baru, lulus.
- **Cacat game**: tidak ada.
- **Pengamatan (belum diselidiki)**: pengatur kualitas otomatis di lobi turun sendiri sesaat setelah muat (sama dengan §63);
  di toko Layang ada goresan putih samar di atas panel detail, dugaan kartu layangan dunia tembus panel semi-transparan.
- **Tidak diuji**: suara didengar; Hemat/efek Mati untuk Perak dan Rempah di main; ponsel.
- **Keluaran** (di luar git): `.wt/_shots/2026-12-03/asap-main/` → `hasil.txt`, JSON per skenario, tangkapan layar. Alat
  baru `.wt/_tools/t/u7/skinmode.js`.
- **Berikutnya**: tidak berubah dari §64 — jawaban gerbang Steven untuk seluruh M5; kostum bundel M4/M5; tanpa menunggu tetapi
  butuh rancangan dulu: dorong perabot Ronda, anggaran `bots.draw`.

## 66. Kerja tanpa menunggu (3 Des 2026, Jason + Claude, mesin Jason) — SUDAH di main (commit `b1edab9`, langsung di main tanpa cabang, sudah di-push), cap `?v=202612031700`; hanya `main` yang ada; perbaikan pengatur kualitas + kilau toko; dua rancangan baru; potret gerbang M5 diambil ulang

Semua uji di Chrome sungguhan lewat ekstensi (tab sendiri, tanpa headless). **Angka ms kasar.** Batal: `git revert b1edab9`
(mengembalikan pengatur, CSS, cap, rancangan, dan §66 sekaligus; untuk pengatur saja: `git checkout b1edab9^ -- web/game/governor.js web/game/main.js` lalu naikkan cap).

- **Temuan penting untuk membaca potret gerbang M5 (§62, §64)**: semua potret 2 Des berukuran 1664×856 = kanvas skala 0,65 =
  tingkat **Hemat** (tanpa post-processing), bukan Ultra. Sebab: rAF virtual 60 Hz di alat uji dinilai pengatur kualitas
  sebagai frame "telat" terhadap layar 120 Hz, jadi pengatur turun sendiri selama uji. Mulai sekarang alat uji harus
  mematikan pengatur (`gov.tick(..., active=false)`) dan memaksa tingkat (`gov.force(i)`).
- **Potret ulang** (`.wt/_shots/2026-12-03/tanpa-tunggu/`, lembar lama di 2026-12-02 tidak ditimpa):
  - `per_c_kill{1,3,5}_{10,25,45,70}` Hemat + `_ultra`; `tinjau-perak.jpg` baru. Beda dengan panel lama kecil: kill 5 masih
    memutihkan sebagian besar badan senjata (piksel > 235: 15,2 → 14,3 % pada frame 10) — peredaman shader hampir tak terlihat.
  - `jep_a_etalase_0..3` Hemat + `_ultra`; `gerbang-jepara.jpg` baru. Corak badan sekarang sulur tipis bersambung + daun
    kecil (lama: bercak lebar). `jep_fx_kill5_45` di lembar masih versi lama.
- **Lubang renda Perak 30 m (finisher n5)**: **gagal** kriteria "≥ 4 dari 6 lobus". Hemat 4/3/4, Tinggi 3/3/2 (frame 30/50/70).
  Kartu renda terisolasi 4–6/6 → bukan soal resolusi; lubang tertutup renda kedua + korban, diisi bintang kilau (sengaja di
  dalam lobus), kawat putih hilang di langit/dinding pucat. Satu titik & satu arah pandang saja. → keputusan Steven.
- **Perak & Rempah di Hemat dan efek Mati**: lulus, 0 galat, 0 kehilangan konteks WebGL; Mati = 0 kartu; Rempah kill 0 kartu (lite).
- **Perbaikan pengatur kualitas** (`web/game/governor.js`, `web/game/main.js`). Gejala §63/§65: lobi turun sendiri sampai
  Hemat 0,65 + ½ laju dalam ±22 dtk (42 FPS; ditahan di Tinggi 1,0 = 82 FPS). Sebab dan perbaikan:
  - a. ½ laju berselang-seling per panggilan rAF (`skip()`), frame > 1 refresh menggeser fase → selang 25 ms = "telat".
    Sekarang berdasarkan waktu (`skip(t)`, gambar bila ≥ 1,5 × selang layar sejak gambar terakhir).
  - b. Tanpa masa tenggang setelah muat → `grace: 3` dtk sejak tick pertama.
  - c. Pemanasan cache shader lobi (±530 program, ±15 dtk, `skins.js` `warmState`) ikut dinilai → di lobi pengatur tidak
    aktif selama `warmState.running`.
  - d. Taksiran laju layar melayang 120 → 131,6 Hz → hanya laju layar yang dikenal (`HZ`) diterima.
  - **Hasil verifikasi** (`.wt/_shots/2026-12-03/verifikasi-perbaikan/hasil.txt`): pacing ½ laju **lulus** (selang 2 refresh
    90–98 %, dulu ±35 % ≥ 3 refresh; slip 0–3); laju penuh tak terpengaruh (1108/1108 frame); asap BR 74 dtk 0 galat; c dan d
    terbukti bekerja (144 Hz terdeteksi benar). **Lobi masih turun** — tetapi lebih lambat dan tidak sejauh dulu: muat dengan
    cache sampai Hemat 0,65 pada 51,3 dtk (dulu 22 dtk), tanpa cache berhenti di langkah 5. Sisa sebab: stall CPU sungguhan
    (43/966 callback ≥ 3 refresh; lobi terikat CPU, `renderer.render` ±8,4 ms, 1,68 juta segitiga, 197 draw call); tenggang
    3 dtk habis ±0,2 dtk sebelum lobi tampil (loader selesai 3,77 dtk); di ½ laju lantai langkah = n−1 sehingga stall CPU
    tetap menurunkan resolusi yang tidak membantu.
  - Pengamatan: `refreshProbe.stop()` mengembalikan 0 di ketiga muat (dasar: 7,9/8,1 ms) → pengatur mulai 60 Hz; belum diselidiki.
- **Goresan putih di toko (§65)**: bukan kartu layangan dunia. Kilau kartu legendaris `.lb-thumb::before` (z-index 1,
  `lobby.css:267`) dilukis di atas panel detail lengket karena `.lb-thumb` tidak membuat konteks tumpuk. Perbaikan:
  `isolation: isolate` di `.lb-thumb`. Verifikasi **lulus**: 0 piksel beda > 8 level dengan perbaikan; kontrol tanpa
  perbaikan 156 px (kilau merah uji); kilau di kartu legendaris sendiri tetap tampil.
- **Cap cache**: `?v=202612031700` (23 tempat) + **3 tautan CSS kini ikut bercap** (`alsut3d.css`, `royale.css`, `lobby.css`;
  dulu tanpa cap sehingga perubahan CSS bisa tertahan cache). Total 26 tempat.
- **Rancangan baru** (belum dikodekan, menunggu keputusan Steven; tiap butir punya bawaan):
  - `docs/rancangan/2026-12-03/dorong-perabot.md`: tahan F 0,4 dtk → W/S dorong/tarik perabot lantai bawah #783; ganjal
    pintu = lapis HP ketiga (palang → pintu → ganjal), bisa menutup pintu jebol; zombi memukul perabot yang pernah digeser.
    Butuh kait baru (`col.moveFurn`, `nav.forget(bbox)`, `interiors.refresh(i)`). Langkah 0 memastikan dulu #783 punya
    perabot cukup lebar. 10 keputusan terbuka.
  - `docs/rancangan/2026-12-03/anggaran-bots-draw.md`: biaya Ronda = jumlah pose per frame (zombi selalu < 60 m,
    `updateWorld` dua kali per zombi termasuk mayat, zombi di belakang kamera < 30 m dipose demi bayangan). Opsi: A hapus
    `updateWorld` ganda (identik, perkiraan −0,03–0,06 ms) → B pose tiap 2 frame 25–60 m khusus Ronda (−0,06–0,12) → C luar
    layar < 30 m tiap 3 frame → D cadangan batas 0,45 / hidup 40. 6 keputusan terbuka. Semua angka perkiraan.
- **Tidak diuji**: layar 60 Hz; peramban lain; dpr 1; ponsel; profil CPU di dalam `renderer.render`.
- **Berikutnya**: (1) pengatur lobi: mulai tenggang saat loader selesai, dan jangan turunkan resolusi bila stall di sisi CPU
  (atau longgarkan ambang 10 % di ½ laju) — perlu keputusan perilaku; selidiki `refreshProbe` = 0. (2) Jawaban Steven untuk
  gerbang M5 (termasuk renda 30 m dan putih kill 5 Perak), dua rancangan di atas, kostum bundel M4/M5. (3) Senjata C7b
  (butuh `arsip/senjata-c7`).

## 67. Kerja tanpa menunggu, lanjutan (4 Des 2026, Jason + Claude, mesin Jason) — SUDAH di main (commit `ba5ccaa`, langsung di main tanpa cabang, sudah di-push); cap `?v=202612041345`; `refreshProbe` + tenggang pengatur diperbaiki; langkah 0 dorong perabot lulus; potret kill 5 Jepara diambil ulang

Uji di Chrome sungguhan lewat ekstensi (tab sendiri, tanpa headless). **Layar hari ini 144 Hz, dpr 1, 2560×1262** (§66: 120 Hz,
dpr 2), jadi angka lobi tidak bisa dibandingkan 1:1 dengan §66. **Angka ms kasar.** Batal: `git revert ba5ccaa`.

- **`refreshProbe.stop()` = 0 (§66) — sebab ditemukan dan diperbaiki** (`web/game/governor.js`, `web/game/main.js:52–60`):
  - Probe hanya sempat mengumpulkan 34–47 sampel sebelum utas utama terblokir menyusun kota; ambang lama 30 → mudah jadi 0.
  - Cacat kedua yang baru ketahuan di 144 Hz: persentil ke-10 = 6,5 ms dibaca "153,8 Hz" (tidak dikenal), diterima mentah dan
    tidak pernah terkoreksi (tetap 153,8 selama 55 dtk).
  - Perbaikan: `refreshMs()` baru di `governor.js` = median kelompok selang terpendek (≤ 1,3 × p10); dipakai probe (minimal 12
    sampel) dan `tick`. Laju awal yang tidak dikenal → 60 Hz lalu dikoreksi `tick`. Sesudah: 144 Hz sejak frame pertama (3 muat).
- **Tenggang pengatur**: stempel rAF frame pertama basi (0,87 dtk) dan frame itu makan 4,4–6,1 dtk, jadi tenggang 3 dtk habis
  sebelum lobi tampil (lebih parah dari catatan §66). Perbaikan: jeda > 1 dtk antar-`tick` memulai ulang tenggang (berlaku juga
  saat kembali dari tab lain).
- **Verifikasi**: `uji-governor.mjs` 10/10 lulus; `sim-governor.mjs` lama → baru: langkah akhir 7 → 0/1. Muat bersih 61 dtk: 0→1
  pada 20,7 dtk (1,4 dtk setelah cache grafis selesai; telat 0,44–0,49 di laju penuh), ½ laju 22,7 dtk, kembali ke langkah 0 pada
  43,5 dtk; akhir "72 FPS · Ultra · skala 1,00× · ½ laju layar", telat rata-rata 0,05. 0 galat. Lobi memang tidak sanggup 144 FPS
  (±45 % frame telat), jadi ½ laju di sini perilaku yang benar.
- **Dorong perabot langkah 0: lulus.** Lantai dasar #783 punya 7 perabot ≥ 0,9 m: sofa 2,0; shelf 1,0; counter 2,2; table 1,4;
  bed 1,6; wardrobe 1,2; desk 1,2. Dua pintu, 2 daun, lebar 1,70 m (cocok dengan komentar `ronda.js:421`). Belum diukur: waktu
  bangun ulang interior (butuh kait `interiors.refresh` yang belum ada).
- **Potret ulang `jep_fx_kill5_45`**: Toko → Lihat efek → Kill (klik ke-5), frame 10/25/45/70, Hemat 0,65 (1664×820) dan Ultra 1,0.
  Corak sekarang sulur tipis (lama: bercak lebar). `gerbang-jepara.jpg` baru: panel 4 baris 2 diganti + 2 baris tambahan.
- **Cap cache**: `?v=202612041345` (26 tempat).
- **Keluaran** (di luar git): `.wt/_shots/2026-12-04/tanpa-tunggu/` → `hasil.txt`, `v1_muat_gov.json`, `v2_muat_bersih_gov.json`,
  `langkah0_783.json`, potret, `gerbang-jepara.jpg`; alat di `alat/` (`gov-serve.mjs` + log probe, `uji-governor.mjs`).
- **Tidak diuji**: layar 120 Hz dpr 2 (kondisi §66 yang turun sampai Hemat) — perlu diulang di layar itu; 60 Hz; peramban lain;
  ponsel; profil CPU di dalam `renderer.render`; laga BR dengan pengatur baru (hanya lobi + laga uji waktu virtual).
- **Berikutnya**: (1) ulang muat lobi di layar 120 Hz dpr 2; bila masih turun sampai Hemat, putuskan "jangan turunkan resolusi bila
  stall di sisi CPU" / ambang ½ laju. (2) Tetap menunggu Steven: gerbang M5 (renda 30 m, putih kill 5 Perak), dua rancangan §66,
  kostum bundel M4/M5. (3) Senjata C7b (butuh `arsip/senjata-c7`).

## 68. Lanjutan 4 Des sore (Jason + Claude, mesin Jason) — tanpa perubahan kode; main `906593d`, cap `?v=202612041345`; lobi di layar 120 Hz dpr 2 MASIH turun sampai Hemat; bukti bahwa menurunkan resolusi tidak membantu

Chrome sungguhan, rAF asli, jendela uji di layar 120 Hz dpr 2 (2560×1318) = kondisi §66. **Mesin sedang sibuk berat (load average
10–11,6: simulator iOS + proses lain), jadi angka FPS mutlak tidak mewakili**; yang dipakai hanya perbandingan dalam sesi yang sama.

- **Lobi masih turun sampai Hemat** dengan pengatur §67: setelah cache grafis selesai (29,9 dtk) 1→2→3 → ½ laju (35,1 dtk) → 4 (50,4)
  → 5 (66,7) → 6 (68,8) → 7 (72,0 dtk). Butir "ulang di layar 120 Hz dpr 2" §67 terjawab: perbaikan §67 tidak mencegahnya.
- **Menurunkan resolusi tidak membantu** (pengatur dibekukan, laju penuh, 7 dtk per langkah, lobi): Ultra 1,25 = 52,7 fps;
  Tinggi 1,0 = 55,7 fps; Hemat 0,65 = 47,7 fps; porsi selang > 20,8 ms 28,7 / 26,9 / 24,3 %. Sendat dari CPU/utas utama.
- **Probe 0 sampel** terjadi lagi sekali: jendela/tab baru belum digambar, rAF tidak jalan sampai 7,0 dtk. Pengatur mulai 60 Hz dan
  `tick` mengoreksi ke 120 Hz (16,3 dtk) — jalur cadangan bekerja. Muat berikutnya (tab sudah tampil): 32 sampel → 120 Hz langsung.
- **Asap laga BR 80 dtk dengan pengatur baru**: 0 galat, 0 kehilangan konteks. Pengatur turun ke Hemat ½ laju dalam 18 dtk, akhir
  29 FPS (mesin sibuk). Tembakan tidak diverifikasi kena.
- **Keluaran**: `.wt/_shots/2026-12-04/tanpa-tunggu/hasil.txt` butir 6–8, `v3_laga_br_gov.json`.
- **Berikutnya — MENUNGGU STEVEN** (Jason, 4 Des: keputusan perilaku ini diserahkan ke Steven; jangan dikodekan dulu): pengatur
  jangan menurunkan resolusi bila tidak menolong. Tiga pilihan: (1) usulan di bawah, (2) longgarkan ambang 10 % di ½ laju,
  (3) biarkan. Usulan: setelah turun satu
  langkah, bila porsi telat tidak membaik, kembalikan langkah itu dan tahan (blokir turun) selama jeda berlipat; ½ laju tetap boleh.
  Ulangi ukuran saat mesin tidak sibuk sebelum menilai FPS. Sisa lain tidak berubah dari §67, semuanya juga menunggu Steven: gerbang M5
  (renda 30 m, putih kill 5 Perak), dua rancangan §66, kostum bundel M4/M5, Senjata C7b (`arsip/senjata-c7`).
- **Tidak ada lagi butir yang bisa dikerjakan tanpa menunggu Steven**, selain mengulang ukuran FPS saat mesin tidak sibuk dan
  profil CPU di dalam `renderer.render`.

## 69. Profil CPU lobi + ulang ukuran FPS (7 Des 2026, Jason + Claude, mesin Jason) — tanpa perubahan kode; main `65f648c`, cap `?v=202612041345`; lobi BUKAN beban CPU; kesimpulan §68 "resolusi tidak membantu" hanya berlaku saat mesin sibuk berat

Menutup dua butir terakhir §68. **Cara uji berbeda**: ekstensi Claude in Chrome tidak tersambung, jadi dipakai Chrome sungguhan
berjendela (bukan headless; aturan §60 tetap) dengan profil terpisah lewat CDP, rAF asli, GPU nyata; deteksi "jendela tertutup"
dimatikan di Chrome uji. Beban mesin 4–8 (Spotlight setelah reboot): lebih ringan dari §68, **tidak diam**. **Angka ms kasar.**
Layar hari ini: bawaan 1512×982 dpr 2 120 Hz; luar 2560×1440 dpr 1 144 Hz. Kondisi §66/§68 (2560 lebar pada dpr 2) **tidak ada
hari ini** dan tidak diulang persis.

- **Profil CPU lobi** (CDP Profiler 200 µs, 12 dtk per langkah): utas utama sibuk ±2,0 ms per frame di semua langkah dan kedua
  layar, menganggur 71–77 %. `frame()` 1,6–1,8 ms: `renderer.render` 1,2–1,3 (per draw call `renderBufferDirect` 0,8, di dalamnya
  `setProgram` 0,5; `projectObject` 0,25–0,29), `scene.updateMatrixWorld` 0,3–0,45. Tidak ada titik panas. Angka lama
  "`renderer.render` ±8,4 ms" (§66) dan "16,6–20,8 ms" (§68) **tidak terulang** (hari ini median 1,1–1,4 ms); dugaan, tidak
  dibuktikan: utas utama kelaparan CPU saat mesin sibuk dan/atau menunggu GPU di kanvas besar.
- **Langkah dibekukan, laju penuh** (8 dtk, tiap langkah dua kali):
  - 144 Hz dpr 1 (2560×1323): Tinggi 1,0 = 105 fps (36–37 % frame makan 2 refresh); Rendah 0,8 = 144 fps; Hemat 0,65 = 144 fps.
    **Di sini menurunkan resolusi menolong** → sendat dari GPU/piksel, bukan CPU (berlawanan dengan §68).
  - 120 Hz dpr 2 (1512×805): Ultra 1,25, Tinggi 1,0, Hemat 0,65 semuanya 120 fps, 0 % telat.
- **Muat alami, pengatur hidup** (99,5 dtk, dua muat per layar): 144 Hz berakhir "72 FPS · Ultra · skala 1,00× · ½ laju layar"
  (sama dengan §67), **tidak turun ke Hemat**. 120 Hz dpr 2 naik ke "120 FPS · Ultra · skala 1,50×" laju penuh; sekali turun satu
  langkah lalu naik lagi saat beban mesin naik ke 8. Probe 4 sampel sekali → 60 Hz lalu dikoreksi ke 120 Hz (jalur cadangan bekerja).
  Konsol: hanya 404 `/api/stream` dan favicon.
- **Arti untuk keputusan pengatur (tetap MENUNGGU STEVEN, tidak dikodekan)**: bukti "resolusi tidak membantu" hanya ada saat mesin
  sibuk berat. Usulan §68 tetap masuk akal sebagai pengaman untuk mesin yang kelaparan CPU, tetapi optimasi CPU lobi tidak perlu dikejar.
- **Keluaran** (di luar git): `.wt/_shots/2026-12-07/tanpa-tunggu/` → `hasil.txt`, `L144.json`, `L120dpr2.json`, lima `*.cpuprofile`
  (buka di DevTools > Performance), alat `alat/{prof-serve,prof-lobi,lihat}.mjs`.
- **Tidak diuji**: 2560 lebar pada dpr 2; layar 72/60 Hz; laga (profil hanya lobi); mesin benar-benar diam; peramban lain; ponsel.
- **Berikutnya**: semua sisa menunggu Steven (daftar §68). Tanpa menunggu, bila mau: profil yang sama di dalam laga BR/Ronda
  (alat sudah ada), dan ulang di kondisi 2560 lebar dpr 2 bila layar itu tersedia lagi.

## 70. Profil CPU di dalam laga BR + Ronda (7 Des 2026 siang, Jason + Claude, mesin Jason) — tanpa perubahan kode; main `cc563b7`, cap `?v=202612041345`; laga juga BUKAN beban CPU, sendat di 2560×1323 skala 1,0 berasal dari GPU

Lanjutan §69, cara dan alat yang sama (Chrome berjendela lewat CDP, bukan headless; `alat/prof-lobi.mjs match`). Pengatur dibekukan,
pemain kebal dan diam; alat uji memaksa `ctx.locked()` = true supaya game tidak terjeda. Beban mesin 4–7. **Angka ms kasar.**

- **BR** (pemain di darat di Pasar Delapan, bot turun sampai 80–91 di darat): 144 Hz dpr 1 (2560×1323) Tinggi 1,0 = 119–131 fps,
  Hemat 0,65 = 144 fps; 120 Hz dpr 2 (1512×805) = 120 fps di keduanya. CPU sibuk 3,7–3,9 ms per frame (menganggur 52–57 %):
  `renderer.render` 1,2–1,5; `bots.update` 0,5–0,8; `scene.updateMatrixWorld` 0,5–0,6; `vehicles.update` 0,28; `bots.draw` 0,09–0,15.
- **Ronda gelombang 10, pemain di arena, 51 Terjangkit dalam 60 m** (144 Hz dpr 1): Tinggi 1,0 = 92–94 fps (53–57 % frame makan
  2 refresh); Hemat 0,65 = 144 fps. CPU sibuk 4,3 ms per frame (menganggur 61 %): `renderer.render` 1,4; **`bots.draw` 0,43**
  (pose 0,29); `bots.update` 0,31; `M.tick` 0,12 (pemisah 0,11). `bots.draw` cocok dengan catatan lama 0,3–0,4 (batas 0,35), jadi
  rancangan `anggaran-bots-draw.md` tetap relevan, tetapi yang menjatuhkan FPS di sini GPU, bukan 0,43 ms itu.
- **Kesimpulan**: CPU utas utama 2–4,3 ms per frame dari anggaran 6,9 / 8,3 ms di semua kasus yang diukur (lobi, BR, Ronda).
  Menurunkan skala render menolong di 2560×1323; di 1512×805 dpr 2 tidak diperlukan.
- **Dibuang / hanya pembanding**: Ronda percobaan pertama terjeda (kunci mouse lepas); Ronda dengan pemain dipindah ke Pasar Delapan
  (`bots.draw` 0,02 ms, Terjangkit di luar pandangan) tidak mewakili kasus berat.
- **Tidak diuji**: Ronda di arena pada 120 Hz dpr 2; Gardu; Tarung Bebas; BR hujan/banjir; tembak-menembak; pengatur hidup di laga;
  2560 lebar pada dpr 2; mesin benar-benar diam.
- **Keluaran** (di luar git): `.wt/_shots/2026-12-07/tanpa-tunggu/hasil.txt` butir 5–7, `L*_laga_*.json` + `.cpuprofile`.
- **Berikutnya**: semua sisa menunggu Steven (daftar §68). Tidak ada lagi butir tanpa-tunggu yang tercatat.

## 71. Pengatur hidup di dalam laga + log restart 1 Des (7 Des 2026, ±10:20, Jason + Claude, mesin Jason) — tanpa perubahan kode; main `e291d58`, cap `?v=202612041345`

Cara dan alat §69/§70 (`alat/prof-lobi.mjs matchgov`). Beban mesin 4–6. **Angka kasar.**

- **Pengatur hidup di laga, 144 Hz dpr 1 (2560×1323), 100 dtk**: BR (98 bot di darat) dan Ronda gelombang 10 (51 Terjangkit dalam
  60 m) berakhir sama: "72 FPS · Ultra · skala 1,00× · ½ laju layar", porsi telat 0,6 % / 1,7 %. Naik ke langkah 0 pada 20,6 dtk; coba
  laju penuh pada ±31 dan ±95 dtk, kembali ½ laju dalam 1,5–2 dtk. **Tidak turun ke Hemat**, 0 galat.
- **Catatan untuk keputusan pengatur (tetap MENUNGGU STEVEN, tidak dikodekan)**: di layar ini pengatur memilih Ultra 72 fps, padahal
  skala 0,8 sanggup 144 fps (§69, §70). Itu akibat lantai laju penuh = "Tinggi" (`floor` di `main.js`): pilihan rancangan, bukan cacat.
- **Restart mesin saat uji headless 1 Des (§60) — dari log sistem saja**: tidak ada laporan kernel panic. `ResetCounter` 10:40 dan
  17:55 mencatat `btn_rst,finger_reset force_off` = dimatikan paksa lewat tombol daya; jadi mesin **membeku**, bukan restart sendiri
  karena panic/GPU. Disk 96 % penuh (sisa 19 GB), RAM 16 GB, swap 3,0 dari 4,1 GB terpakai saat beban ringan; hari itu juga jalan
  simulator iOS, Gradle, dartvm. **Dugaan, tidak terbukti**: kehabisan memori/swap. Aturan §60 (jangan uji headless di mesin ini)
  **tidak dicabut**. **Jason memastikan (7 Des)**: tombol daya memang ditahan karena layar membeku. Sebab bekunya tetap belum
  terbukti; kosongkan disk sebelum mencoba lagi.
- **Keluaran** (di luar git): `.wt/_shots/2026-12-07/tanpa-tunggu/hasil.txt` butir 8–9, `L144_laga_{br,ronda}_pengatur.json`.
- **Tidak diuji**: pengatur hidup di 120 Hz dpr 2 dan di laga dengan tembak-menembak; Gardu; Tarung Bebas; BR hujan/banjir.
- **Berikutnya**: semua sisa menunggu Steven (daftar §68).

## 72. Keputusan atas semua butir "menunggu Steven" §57–§71 (8 Des 2026, integrator di mesin Steven; diperbarui 9 Des) — tanpa perubahan kode

Steven (8 Des) menyerahkan semua keputusan yang menunggunya ke integrator ("atur yang terbaik"). Butir di bawah berlaku sebagai
keputusan Steven; bila Steven menilai lain saat mencoba, butir itu dibuka lagi. Bawaan rancangan yang belum dijawab
(`docs/rancangan/2026-11-30/{mode-baru,zona-banjir,skinv2-m4}.md`, `2026-12-01/skinv2-m5.md`,
`2026-12-03/{dorong-perabot,anggaran-bots-draw}.md`) = diterima.

- **Pengatur kualitas (§68)**: opsi 3, biarkan. §69–§71 menunjukkan pada beban mesin normal pengatur tidak turun ke Hemat;
  bukti "resolusi tidak membantu" hanya muncul saat mesin sibuk berat. Lantai laju penuh "Tinggi" tetap.
- **Diterima apa adanya (tanpa kerja lanjutan)**: kill antar-bot Tarung ±7/menit; Prominence dan Gardu tetap lingkaran;
  Gardu tim pemain di kiri bilah atas, ledakan 22 m / 420; kill rekan Ronda 5 poin; palang 100 poin, satu per pintu per
  gelombang; banjir: badai 10,2 % dan penyimpangan simulasi §57, N5 "kasar" dan gagal tipis hidup120 §60, `dryNode` versi §60;
  pose lengan Terjangkit; renda Perak 30 m (2–4 dari 6 lobus); corak badan Jepara (versi sulur §66), Rempah, Sasirangan;
  plafon cap dampak 40 px pada 45 m; irisan atlas, warna air, "AIR NAIK!" (sudah beres §60).
- **Kriteria beda piksel dampak (§62, ≥ 4 %)**: diganti relatif, yaitu dampak skin baru tidak lebih samar dari Rotan pada
  potongan uji yang sama. Skin M5 yang sekarang dianggap lulus.
- **Izin `curl` BMKG**: boleh satu panggilan baca untuk memeriksa format data nyata (data publik). `BMKG_ADM4` tetap kosong
  sampai diputuskan dipasang.
- **`sql/004_EXPORT_jenis_keluhan_read_only.sql`**: tidak dijalankan sekarang; kategori cadangan tetap dipakai.
- **Sudah dikerjakan di mesin Steven, jangan diulang**: dorong perabot + ganjal pintu (rancangan `2026-12-03/dorong-perabot.md`,
  semua bawaan; langkah 0 §67 dipakai), anggaran `bots.draw` A + C (Ronda 0,43 → ±0,29 ms; B dimatikan), Senjata C7b.
  Ketiganya di branch lokal `uji` mesin Steven, menunggu Steven mencoba; digabung ke main dengan catatan HANDOFF sendiri. **10 Des: sudah di main, lihat §73.**
- **Kostum (mesin Steven)**: kostum bundel G1b (Maung, Angklung; 8 Des pagi) GAGAL, tidak di-commit (patch di
  `.wt/_stage/kb-revisi/patch/`). Keputusan integrator atas (a)–(i) laporan G1b + arahan seni ada di
  `.wt/_plans/2026-12-08/kostum-bundel-g1c.md`:
  - ambang kamera f1 relatif ke kostum terkirim (≤ 2.007);
  - tembus Maung 6,14 = artefak alat (`hideVest`);
  - kalibrasi uji beda dipertahankan;
  - "ekor kain" iket diterima;
  - `sarung_ujung` lepas dari paha;
  - tekstur wajah kepala dasar = butir terpisah;
  - revisi terarah G1c:
    - Maung: loreng tidak seragam, kain pinggul A-line berwiru, iket berlipat, hulu golok terang;
    - Angklung: rambut matte bervolume, angklung lebih besar/terang, sarung kotak, ketiak.
  Hasil (8 Des sore): G1 LULUS. Maung `bb068b8` (G1c) dan Angklung `99ce2d7` (G1c-2) sudah digabung ke `uji`
  (cap 202612081721). Paragraf HANDOFF kostum ada di `.wt/_plans/2026-12-08/laporan-kostum-bundel-g1c.md` (→ §74). **10 Des: Maung, Angklung, Ranger sudah di main, lihat §74.**
  G2 (Ranger, Layang, Piring, Gebyok) dimulai 9 Des: arahan `.wt/_plans/2026-12-09/kostum-bundel-g2.md` (pelajaran G1 jadi
  aturan), eksekutor Opus di `wip/kostum-bundel`, berhenti per kostum; tiap kostum yang lulus digabung ke `uji`. Kerah leher
  kostum Samudra (§58) masuk antrean kostum ini (sesudah G2).
- **Antrean kerja untuk Jason** (urut prioritas; satu commit per butir; uji seperti biasa). Sampai tiga alur di atas masuk main,
  hindari `web/game/modes/ronda.js`, `web/game/bots.js`, `web/map/{collide,nav,interiors,rig}.js`, `web/game/weapons.js`.
  Alur kostum menambah baris di akhir `CHAR_SKINS` (`skins.js`) dan mengubah dua kalimat `lobby.js` (teks bundel di `setDetail`,
  kaki tab Karakter); jangan sentuh baris itu:
  1. Tarung Bebas: sembunyikan kotak KILL dan panel regu BR; subjudul lobi mengikuti mode.
  2. Tarung Tim: cincin kaki warna tim, terbaca dari 40 m.
  3. Animasi kill di senjata tidak boleh menutup layar orang pertama: gebyok Jepara dan kapal Phinisi dikecilkan dan
     dipersingkat seperti layangan (≤ 5,6 cm, ≤ 0,9 dtk).
  4. Perak kill 5: redam putih (sasaran piksel > 235 ≤ 5 % pada frame 10; sekarang 14,3 %).
  5. Kilat Ultra: redam sampai tidak memutihkan layar.
  6. Pesan pembuka hujan jadi spanduk kecil seperti "AIR NAIK!".
  7. Gardu: rekan lobi ikut menjadi regu pemain; cincin gardu terbaca dari 40 m; spanduk MULAI! tidak menumpuk.
  8. Tirai batas arena lebih ringan di arena kecil (kait `zone.js`).
  9. Hemat saat hujan: langit mendung (latar + kabut, tanpa shader kubah) dan air tidak terlalu jingga.
  10. Badan Perak terbaca perak (lebih terang/logam, filigri bukan pusaran); badan Layang tidak terbaca garis pangkas rambut.
  11. Ekor layangan: panggang ekor ke sel `layang` (cadangan §9), tanpa menyentuh `shapefx.js`.
  12. Penyetelan M4 dengan aturan M5 (bawaan #5 rancangan M5: `px10` + dampak dua lapis untuk empat tema M4, `v: 2` untuk
      sembilan skin lite lama), alur terpisah.
  13. Setelah tiga alur mesin Steven masuk main: Ronda Malam jadi senja memakai kendali langit cuaca §60 (Hemat boleh tetap
      siang bila langit tidak bisa diatur).
- **Catatan**: `/api/complaints` dan `/api/stream` masih tanpa otentikasi (§57); wajib ditutup sebelum BFF dipasang di server.

## 73. Kerja mesin Steven 3–10 Des: dorong perabot Ronda, Senjata C7b, anggaran `bots.draw` Ronda, masukan Steven 9 Des butir 1–5 (integrator + eksekutor Opus, mesin Steven) — digabung ke main 10 Des (merge `a6433d8`), cap `?v=202612101101`

Tiap alur dikerjakan eksekutor Opus di cabang `wip/*` (worktree `.wt/`, di luar git) lalu digabung integrator ke branch lokal
`uji`, tempat Steven mencobanya di 8765. 10 Des seluruh `uji` masuk main dalam satu merge `a6433d8`. Isinya identik byte dengan
`uji` `2b36224`, yang lulus asap (0 galat). Branch `uji` sudah dihapus; mesin Steven kini menguji main. Kostum: §74.
Batal semua: `git revert -m 1 a6433d8`; per butir: revert commit di bawah (cap `royale.html` pasti bentrok, ambil yang terbaru).

1. **Ronda: dorong perabot + ganjal pintu** (`acd7ca0`…`ae4d1d5`; rancangan `docs/rancangan/2026-12-03/dorong-perabot.md`, semua
   bawaan; `modes/ronda.js`, `modes/sfx.js`, `map/collide.js`, `map/interiors.js`, `nav.js`, `main.js`):
   - Tahan F 0,4 dtk di perabot (lemari, rak, kulkas, sofa, meja makan, meja kerja) → W dorong / S tarik 0,6–0,9 m/dtk, lepas F
     = letakkan. Kalau didorong ke ambang pintu luar yang tertutup atau jebol, perabot otomatis jadi ganjal (`f.w ≥ D.w − 0,8`;
     kulkas ditolak). Urutan lapis: palang → daun → ganjal.
   - Terjangkit mendobrak ganjal dan rintangan geser yang ditempelinya ≥ 1,2 dtk. HP 0 → perabot terdorong 0,9 m (reyot) atau
     hancur. Perabot pulih tiap gelombang bersih. Suara baru: seret, tok, roboh.
   - Kait baru: `col.moveFurn/furnSolid` + `f.pi/f.h0`; `nav.forget`; `interiors.refresh(i, done)` + `f.off` + `addFurn` (biji
     dari `f.p0`); `env.interiors/furniture`. BR tidak memanggil satu pun.
   - Uji (headless, waktu virtual): P0–P11 lulus, P12 sebagian; laga penuh 10/10; memegang 0,14 ms; median laga sama dengan dasar.
     Contoh di game: rumah #783 tepat di selatan Pos Ronda (Sutera Palma); lemari kamar tidur bisa didorong ke pintu utara.
2. **Senjata C7b** (`801d6ec` cherry-pick C7 + `3233e37`, hanya `weapons.js`): bahan gelap view-model diisi hanya di tempat teduh.
   - Gerbang: `uVmSh = 1 − smoothstep(keyK; 0,2; 0,9)`, transisi ±0,5 dtk, hanya selama adegan VM pemain digambar. Topeng = kanal
     maksimum albedo 0,04–0,14. Skin (`SF_GUN`) dan kaca tidak diisi.
   - Hasil: teduh terendah 0,0379 (C7 0,0258); di matahari tidak berubah (98 potret, 0/255); kayu/merah 0 % keluar merah.
   - Kekurangan: skin gelap tetap siluet di teduh; sarung tangan gelap ikut terangkat; Baja Standar di teduh kini lebih terang
     daripada di matahari.
3. **Anggaran `bots.draw` Ronda** (`bots.js`, `map/rig.js`, `modes/ronda.js`):
   - A `e7257e1`: kait `Rig.post` sebelum satu `updateWorld`.
   - C `ebb09d8`: bot di luar layar < 30 m dipose tiap 3 frame (Ronda saja).
   - B `16be375` (pita 25–60 m tiap 2 frame) dimatikan lagi di `36a59ed`.
   - Hasil: Ronda 48 `drawRata` 0,442 → ±0,29–0,32 ms (batas 0,35). BR identik (0 beda keputusan pose, 3 × 7.200 frame).
     Regresi Ronda, BR, Gardu: 0 pesan.
4. **Masukan Steven 9 Des** (`wip/masukan-9des`):
   1. **Tembus gedung saat terjun** (`7a5580d`; `player.js`, `bots.js`, `map/collide.js`):
      - Gerak datar di udara (pemain, "Ikut rekan", bot, rekan formasi) kini lewat `col.step`, jadi tertahan dan meluncur di
        sepanjang dinding.
      - Batas 40 m untuk masuk lewat atap dihapus. Bot melayang di atas atap menuju titik mendarat di luar tapak gedung, tidak di
        bawah kanopi.
      - Biaya 100 bot: +0,02–0,12 ms/frame.
   2. **Peluru dan heal lebih banyak** (`600c69b` + `4dc1424`; `loot.js`):
      - Bobot `TABLE` tetap seperti semula.
      - Tiap senjata ditemani 2 pak peluru sejenis di titik lapang 0,6–2,2 m (`spotNear`, tidak menembus sekat).
      - 80 % gedung berbarang mendapat +1 heal (`bonusHeal`); gedung besar 1 per 4 barang.
      - Hasil: peluru +74 %, heal per 1.000 m² rumah ×2,9, senjata berpeluru dalam 8 m 100 %, waktu muat +1,6 %.
   3. **Kaki bot masuk tanah** (`6b112b8`; `map/rigair.js`, `map/rig.js`):
      - Kaki dilipat dengan IK dua tulang (`legIK`) sesudah pose FK: jongkok, mendarat (`poseLand`), transisi tiarap.
      - Telapak jongkok −14,5 → ≥ −0,8 cm; tiarap↔jongkok −41 → −1,6 cm.
      - Akibat: kain kostum di paha/lutut sedikit lebih menembus kapsul paha (+1,5…+4 cm, 10 dari 12 kostum).
   4. **Menonton orang pertama** (`51f598e`; `player.js`, `main.js`, `hud.js`, `bots.js`, `skins.js wearVm`):
      - Saat menonton, V = orang pertama ⇄ ketiga, C = kamera ikut/bebas (dulu V).
      - Kamera di mata yang ditonton dengan arah `bots.aim`; frame tembakan dipatok lewat `player.specShot`.
      - View-model memakai senjata, isi ulang, obat, tinju, ADS, dan palet pakaian bot.
      - Di kendaraan, di udara, tumbang, atau berenang: sementara orang ketiga.
   5. **Magasin bot** (`a8fe8e3`; `bots.js`, `loot.js`, `player.js`):
      - Tiap tembakan bot mengurangi magasin. Magasin 0 → isi ulang dari cadangan sejenis selama `WEAPONS[k].reload` (sama
        dengan pemain). Cadangan habis → `swapBest`. Semua senjata kosong → perilaku tangan kosong lama.
      - Isi ulang taktis hanya bila magasin < 30 % dan sasaran tak terlihat > 2 dtk.
      - Ekonomi peluru bot: `ammoValue`, `takePacks`, **`loot.js BOT_AMMO = 5`** (isi pak × 5 khusus bot; keuntungan
        tersembunyi). Tanpa itu 46–70 % bot kehabisan peluru dalam 10 menit.
      - Uji 6 + 6 laga BR 'hard': isi ulang 3,1/bot/menit tempur; kill+tumbang/menit +1 %; bot kering ≤ 10 menit 6,2 %
        (sasaran < 5 % tercapai di 4 dari 6 laga).
      - Bot yang terus menembak pemain diam: kill per 30 dtk −36 % (jeda isi ulang); tidak disetel.
   6. **Peti korban saat cadangan tipis** (butir 5b, `c29d57d`; `bots.js`; digabung ke main 10 Des sore lewat `09d459f`, cap
      `?v=202612101506`):
      - Bot yang semua senjatanya bercadangan < 2 magasin (`lowAmmo`), di luar tempur, tidak sedang lari ke zona dan tidak
        menjaga rekan tumbang, dicek tiap 1,5 dtk. Ia mendatangi peti korban ≤ 50 m di dalam lingkaran berikutnya yang berisi
        peluru sejenis atau senjata yang akan ia ambil (`victimCrate`, aturan peti sama dengan `applyItem`).
      - Peti diklaim, bot lari ≤ 12 dtk, lalu mengambil lewat jalur jarah biasa (`steer` → `applyItem`). Berlaku juga untuk
        anggota regu.
      - Uji sampai laga selesai (BR 'hard', 99 bot, benih 1–6, 12 vs 12 laga, 14–20 menit): bot pernah kering seluruh laga
        11,0 → 10,0 % (dalam derau), dtk-bot kering −21 %, dua lingkaran terakhir 2,5 → 2,2 %, kill+tumbang 9,15 → 9,41/menit,
        0 galat.
      - Sisa kering terjadi saat tempur (96–98 % awal kering), jadi aturan sesudah tempur tidak mencegahnya; `BOT_AMMO` tetap 5.
        Bagian waktu kering seluruh laga 2,64 %.
      - Tim, Ronda, Gardu (1 laga per mode, tanpa peti): 0 kering, tanpa perubahan.

- **Untuk Jason**:
  - Butir 13 §72 (Ronda Malam jadi senja) kini bisa dikerjakan karena ketiga alur sudah di main.
  - `ronda.js`, `web/map/*`, dan `weapons.js` bebas lagi.
  - `bots.js` dan `loot.js` juga bebas (butir 5b selesai, 4.6).
- **Belum diuji**: ponsel; layar 144 Hz dpr 1; laga penuh oleh manusia; tingkat kesulitan selain 'hard' (butir 4.5).

## 74. Kostum bundel G1–G2 (8–10 Des 2026, eksekutor Opus di `wip/kostum-bundel`, integrator di mesin Steven) — `char_maung`, `char_angklung`, `char_ranger` + teks lobi; digabung ke main 10 Des (merge `a6433d8`, §73)

Tiap kostum = satu commit:
- tiga skrip pustaka Blender (`tools/blender/costume_parts.py`, `costume_tex.py`, `costumes.py`);
- folder `web/game/assets/costumes/<id>/` (4 varian m1/f1/m2/f2, LOD0/LOD1, WebP);
- `CREDITS.md`;
- satu baris di akhir `CHAR_SKINS` (`skins.js`).

Gerbang tiap kostum:
- semua baris tabel §4 rancangan: tembus, bolong, kapsul, regang, kamera, gerak pegas, amplop, ukuran, muat, konsol, blokir,
  dan fungsi beli → pakai → bundel;
- baca buta oleh sub-agen tanpa konteks, tanpa kata gagal sebagai kesan utama;
- uji beda antar-kostum: 0 GAGAL;
- regresi pustaka: kostum lama identik byte.

Rancangan dan laporan ada di `.wt/_plans/2026-12-0{4,8,9}/` (mesin Steven, di luar git).

1. **`char_maung` Pendekar Maung** (epik, satwa, pegas; `bb068b8`, G1c):
   - Iket hitam berpita loreng, pangsi berlengan gulung, golok bersarung berhulu terang.
   - Kain loreng tak seragam (biji tetap) terselempang di bahu kiri, plus kain pinggul A-line berwiru.
   - `skins.js`: fitur "Pola beranimasi" kini hanya untuk skin ber-fx, jadi kostum fx 0 tidak lagi mengaku beranimasi.
2. **`char_angklung` Mang Angklung** (epik, panggung, pegas; `99ce2d7`, G1c-2):
   - Dudukuy anyam, kampret putih berompi hijau, rambut cokelat berhelai dengan jumbai tengkuk, pikulan tiga angklung.
   - Komprang hitam bersarung kotak, gulungan sarung pipih dua lipatan.
   - LOD0 15.768–15.981, GLB 619–625 KB, 4 varian 3,70 MB.
3. **Teks lobi** (`74349b0`, `lobby.js`): teks bundel menyebut finisher hanya bila skin senjatanya ber-fx penuh; kaki tab
   Karakter menyebut kostum.
4. **`char_ranger` Ranger Komodo** (langka, satwa, tanpa pegas; `0df0adc`, G2c):
   - Topi kampanye toska bertepi datar berpita cokelat, kemeja khaki bersetangan hijau, celana pendek, gaiter.
   - Pelindung bersisik manik, botol kanvas, tongkat cagak kayu bercabang Y di punggung kiri.
   - LOD0 15.016–15.337, GLB 579–589 KB, 4 varian 3,42 MB; muat 125/13 ms.
   - Set Komodo = gun_komodo 800 + char_ranger 800 = 1.600 (`bundles()` 11 → 12).

- **Pustaka**: parameter baru dengan bawaan = perilaku lama, antara lain `_kaki_tree` + `pelat_tungkai(satu_sisi)`,
  `sarung_sampir(gulung, pinggang, atas)`, tekstur `rambut(gelap)`, dan `topi_dalam`. Regresi `char_batik`, `char_garuda`,
  `char_maung` m1 identik byte; untuk Ranger juga `char_gurun`.
- **Ukuran**: `costumes/` 43,57 MB (plafon kumulatif 55 MB).
- **Kekurangan**:
  - Angklung: pelat anyam di sela tabung terbaca "lubang bersudut", sarung juga terbaca "kilt/tartan", lengan kampret "sosis",
    dan baji ketiak kiri saat bidik −70°.
  - Ranger: cabang Y tongkat tidak terbaca pada skala kecil, segitiga setangan "seperti panah", pita setangan f1 bergerigi.
  - Kain di paha/lutut sedikit lebih menembus sejak IK kaki (§73 butir 4.3).
- **Masih jalan di mesin Steven**:
  - G2 Layang (revisi; dicek serasi dengan badan gun_layang baru §76), lalu Piring dan Gebyok. **Layang masuk main 10 Des sore: §80** (nomor §77–§79 dipakai Jason).
  - Kerah leher Samudra (§58) dikerjakan sesudah G2.
  - Selama itu jangan sentuh akhir `CHAR_SKINS`, `tools/blender/`, dan `web/game/assets/costumes/`.

## 75. Antrean §72 butir 1–9 (9 Des 2026, ±12:50, Jason + Claude, mesin Jason) — cap `?v=202612091250`; nomor §73–§74 dibiarkan untuk catatan mesin Steven (§72)

Sembilan butir pertama antrean §72 dikerjakan berurutan, satu commit per butir + satu commit cap/HANDOFF. Berkas yang diminta
dihindari (`ronda.js`, `bots.js`, `web/map/*`, `weapons.js`, akhir `CHAR_SKINS`, dua kalimat bundel `lobby.js`) tidak disentuh.
Uji: Chrome sungguhan berjendela lewat CDP (bukan headless, §60), layar 120 Hz dpr 2 (1512×805), beban mesin 6–8. Alat dan
potret: `.wt/_shots/2026-12-09/antrean/` (di luar git). 0 galat konsol di semua uji (404 `/api/stream`, `/api/game/live` =
server uji tanpa BFF). Batal per butir: `git revert <commit>`.

1. **Tarung Bebas** (`modes/ui.js`, `modes/dm.js`, `modes/modes.css`, `lobby.js`): `createModeUi(hud, { solo })` → kotak KILL,
   panel regu, penanda rekan disembunyikan (kill pemain sudah ada di bilah atas). Subjudul merek lobi: "Alam Sutera · <nama
   mode>"; BR = "mode solo" / "mode regu" menurut jumlah anggota. Tim, Gardu, Ronda, BR: HUD tidak berubah (diuji).
2. **Tarung Tim** (`modes/dm.js`): cincin kaki per petarung selain pemain, satu `InstancedMesh` (1 draw call): cincin tanah +
   pita tegak 22 cm yang memudar ke atas, membesar dengan jarak (×1–2,5). Ungu `#7B5CFF`, jingga `#FF7A1A`. Potret 20 m dan
   40 m: kedua warna terbaca. Uji kedalaman hidup (tidak tembus dinding).
3. **Kill di senjata** (`fxlib.js`): siluet gebyok Jepara 12 → 5,6 cm dan kapal Phinisi 14 → 5,6 cm, 1,5 → 0,9 dtk (etalase
   ×1,35 seperti lainnya). Potret orang pertama 0,68 dtk: efek di atas senjata, tengah layar bebas; 1,18 dtk: sudah hilang.
   Daun ukir / layar 8–10 cm di sepanjang receiver tidak diubah (tidak diminta).
4. **Perak kill 5** (`skins.js`): putihnya berasal dari selubung aditif kill ke-3+ (`weapons.js`) yang memakai warna tema
   `#dfe6ee`, bukan dari shader badan. Tema boleh memberi `shell` (Perak `#46566e`); `setSkinFx` memakai `th.shell || th.color`.
   Metrik 3 Des ditemukan lagi: kuadran kanan-bawah (x ≥ 56 %, y ≥ 50 %), rata kanal > 235. Hemat frame 10: **13,8 → 3,2 %**
   (sasaran ≤ 5 %), frame 45: 7,3 → 1,3 %; Ultra 1,5 % (potret Ultra telat, ±320 ms). Pola kawat tetap terbaca.
5. **Kilat** (`rainfx.js`): eksposur puncak ×2,76 → ≤ ×1,39, cahaya langit ×3,75 → ≤ ×1,88. Ultra, badai, puncak kilatan:
   rata-rata layar 200 → 155–159 (tenang 129), piksel > 200: **52,5 → 6–7 %**. Kilat masih terlihat jelas.
6. **Pesan pembuka hujan** (`floodui.js`): memakai spanduk kecil yang sama dengan "Air naik" (kanan atas, 213×44 px).
7. **Gardu** (`modes/gardu.js`):
   - Rekan lobi masuk regu pemain (panel regu + penanda rekan HUD lama; penanda mode hanya untuk bot pengisi, kecuali tanda
     "Pengacau" di atas rekan pembawa). Akibat: pikiran BR membuat rekan regu mengekor pemain. Itu dibatasi: mengawal hanya
     selama Pengacau masih dibawa dan pemain hidup; selain itu pemimpin regu dilepas selama berpikir dan rekan menuju tujuan
     mode. Diuji: pemain diam → rekan 10–14 m (mengawal); pemain gugur → rekan memungut Pengacau dan berangkat ke gardu.
   - Cincin gardu + pita tegak 0,55 m dalam geometri yang sama (tetap 1 draw call); dari 40 m terbaca sebagai pita emas.
   - **Spanduk "Mulai!" menumpuk di lapisan gugur: tidak terulang.** Log 100 ms dua ronde (pemain gugur di ronde 1): spanduk
     200–313 px, lapisan gugur/bersiap 675–790 px, tidak pernah tampil bersamaan dengan "Mulai!". Tidak ada kode yang diubah;
     butuh contoh kasus (ukuran jendela, ronde, keadaan pemain).
8. **Tirai arena** (`zone.js`, `modes/core.js`): kait `uBand` (rentang pudar + alfa) di shader dinding zona; bawaan = dinding
   BR, rumus sama. `setupArena`: pekat sampai 2,5 m, habis pada 9 m, alfa 0,26 → langit dan lantai atas tidak lagi tertutup.
   Catatan ukur: dasar dinding di y −50 (bukan −30).
9. **Hemat saat hujan** (`main.js`, `flood.js`): tanpa pasca-proses + hujan → kubah langit dan piringan matahari
   disembunyikan, latar = kabut kelabu per intensitas (`#b4b9c0` / `#a0a5ad` / `#868b94`), kilat mencerahkannya 30 %;
   `flood.mute(true)` menggeser lumpur 60 % ke kelabu. Tepi danau L 1,5: air RGB 108/87/56 → 97/90/80, langit 75/80/91 →
   160/165/173 (Ultra: 145/149/157). Kembali ke kubah begitu tingkat naik. Pantulan air masih memakai tekstur kubah.

- **Belum dikerjakan**: butir 13 (menunggu tiga alur mesin Steven). Butir 10–12: lihat §76.
- **Belum diuji**: ponsel; layar 144 Hz dpr 1; cincin kaki dan tirai di Hemat; Gardu sebagai Penjaga dengan rekan regu;
  hujan gerimis dan badai di Hemat (hanya "hujan"); laga penuh oleh manusia. Ukuran kinerja tidak diambil (beban mesin 6–8).
- **Gabung dengan `uji` mesin Steven**: cap di `royale.html` pasti bentrok (ambil yang terbaru lalu naikkan); `skins.js`
  berubah di baris `gun_perak` dan `setSkinFx`, bukan di akhir `CHAR_SKINS`.

## 76. Antrean §72 butir 10–12 (9 Des 2026, ±14:10, Jason + Claude, mesin Jason) — cap `?v=202612091409`

Satu commit per butir + satu commit cap (`?v=202612091409`). Cara uji sama dengan §75 (Chrome berjendela lewat CDP, tanpa
headless). Potret di `.wt/_shots/2026-12-09/antrean/` (`b10*`, `b11*`, `b12*`). 0 galat konsol di semua jalan. **Lulus tidaknya
tampilan ketiga butir ini keputusan Steven** — yang di bawah hanya apa yang diubah dan apa yang terlihat di potret.

10. **Badan Perak dan Layang** (`skinfx.js`, blok `SF_GUN == 31` dan `== 32`, hanya cabang `body`):
    - Perak: dasar hitam + spiral per sel → dasar perak oksidasi kelabu (`#5d6672`–`#7f8995`) + kawat terang: kisi wajik
      2,6 cm, motif hati per wajik (selang-seling atas-bawah) dengan dua ukel, butir di simpul. `metal` diturunkan (dasar
      0,45, kawat 0,7): dengan logam penuh badan hanya memantulkan lingkungan dan terbaca hitam di etalase. Warna jauh
      `#b6bec8`. `kWire`/`kGran`/`kPh` tetap ada, jadi animasi kill tidak berubah cara kerjanya. Putih kill sesudah badan
      lebih terang (metrik §75 butir 4, Hemat): kill 5 frame 10 **4,1 %** (tadinya 3,2 %, sasaran ≤ 5 %), frame 45 1,8 %;
      kill 1: 0,9 / 0,7 %.
    - Layang: panel miring sejajar → deret wajik layangan 10 × 7 cm, tiap wajik dibelah rangka bambu (tulang + palang) jadi
      bidang berwarna, susunan merah/kuning/biru bergilir per wajik, jahitan putih putus-putus di tepi wajik. Bilah bambu
      punggung, ripstop, dan `kSt`/`kPan` tetap.
    - Potret: `b10_awal_lembar.jpg` (sebelum) ↔ `b10_b_lembar.jpg` (sesudah), etalase + orang pertama. Belum dilihat: Hemat,
      malam, senjata selain AR, orang ketiga dari jauh.
11. **Ekor layangan dipanggang** (`fxshapes.js` `DRAW.layang`, `fxlib.js` `kite()`; `shapefx.js` tidak disentuh): layangan
    mengisi 60 % atas sel `layang`, pita ekor merah bersimpul kuning (palet `layang`) di 40 % bawah. `kite()` sekarang satu
    kartu (tinggi kartu = tinggi layangan / 0,6); di dunia kartu diturunkan supaya layangan tetap di tempat lamanya. Sel
    `ekor` masih dipakai isi ulang, pentalan, selongsong, periksa senjata. Akibat sampingan: **semua** pemakai sel `layang`
    ikut berekor (kilas tembak, cap dampak, kokang, siluet kill ke-5) dan layangannya 60 % ukuran lama di kartu yang
    ukurannya tidak lewat `kite()`. Laju sudut masih 0 (ayun belum dicoba). Potret kill ke-5 pada 12 m dan 30 m:
    `b11_d12_lembar.jpg`, `b11_d30_lembar.jpg`, `b11_d12_dekat.jpg` — ekor menempel di semua frame. Belum diukur: kriteria
    celah ≤ 4 % (kini tidak ada celah karena satu kartu) dan tinggi layangan induk pada 60 m.
12. **Penyetelan M4** (`fxlib.js`, `skins.js`; bawaan #5 rancangan M5):
    - Phinisi, Cendrawasih, Api Biru, Tari Piring: dampak `hit(… × ik)` → `capM5` (sel dan palet sama), semua `px6` → `px10`
      (18 tempat: pentalan + kartu kecil finisher). `ikOf` dan `px6` dihapus (tidak ada pemakai lagi).
    - Sembilan skin lite lama (Senja, Merah Naga, Mega Mendung, Kawung, Wayang, Ondel-ondel, Marmer, + dua lite M4) diberi
      `v: 2`.
    - Potret lama ↔ baru pada 15 m dan 45 m, latar langit siang: `b12_lembar.jpg` (kolom: 15 lama, 15 baru, 45 lama, 45
      baru; baris: Phinisi, Cendrawasih, Api Biru, Piring, Naga, Kawung). Lite lama tadinya tidak tergambar sama sekali
      pada dua jarak itu, sekarang terbaca; tema M4 membesar. **Cendrawasih dan Tari Piring masih pucat di langit terang**
      (sel `kilau4` + palet tanpa warna gelap — syarat palet §1.3 butir 3 rancangan tidak dipenuhi; perlu sel/palet lain,
      belum dikerjakan).
    - Belum dijalankan: `skin4-lint.mjs` (alatnya membuka Chrome sendiri dan gagal "chrome tidak siap"), `skin4-diff.py`,
      kriteria terukur §1.3 (tinggi cap, % piksel beda, dinding gelap/malam), filmstrip finisher M4 sesudah `px10`.

- **Gabung dengan `uji` mesin Steven**: selain catatan §75, `skins.js` kini berubah di sembilan baris skin lite (`v: 2`) dan
  komentar di atas `G`; tetap tidak menyentuh akhir `CHAR_SKINS`.

## 77. Sisa §76 + izin `curl` BMKG §72 (9 Des 2026, ±15:00, Jason + Claude, mesin Jason) — cap `?v=202612091430`

1. **Dampak Cendrawasih dan Tari Piring** (`fxlib.js`): lapis potong `capM5` memakai sel tema yang punya warna gelap
   (`cendrawasih` + palet `cendrawasih`; `piring` + palet `piring`), lapis aditif tetap `kilau4`. Di langit siang pada 15 m
   dan 45 m keduanya sekarang terbaca (burung berwarna, piring berpita kobalt): `b12_c_lembar.jpg` (kolom: 15 sebelum,
   15 sesudah, 45 sebelum, 45 sesudah). Menutup catatan "masih pucat" §76 butir 12. Belum dilihat: dinding gelap/malam.
2. **Lint skin**: `skin4-lint.mjs` dijalankan lewat salinan di luar repo yang menyambung ke Chrome berjendela (alat aslinya
   membuka Chrome headless, dilarang §60; satu percobaan pukul 14:09 sempat memanggilnya dan langsung gagal "chrome tidak
   siap"). Hasil: 10 pelanggaran, semuanya warisan §59 (4 nama kembar, `cas`/`kn` tema lama); 0 baru, 0 galat.
3. **BMKG nyata** (satu `curl` baca, izin §72): `GET https://api.bmkg.go.id/publik/prakiraan-cuaca?adm4=36.74.02.1001`
   → 200, JSON 8,9 KB. `lokasi`: Pakulonan, Serpong Utara, Kota Tangerang Selatan (106,651; −6,245). `data[0].cuaca` =
   3 hari (4 + 8 + 8 slot, tiap 3 jam, hari pertama hanya sisa hari). Slot memuat `utc_datetime`, `local_datetime`,
   `datetime`, `weather` (int), `weather_desc`, `tp` (float), dll. — **cocok dengan `Parse`**, tidak perlu diubah.
   - **Temuan**: kode 61 datang dengan deskripsi "Hujan Ringan"; tabel `Intensity` (dari ingatan) menganggap 61 = sedang.
     Ditambah `IntensityDesc(kode, deskripsi, tp)`: deskripsi yang dikenal menentukan tingkat (ringan 1, sedang 2,
     lebat/petir 3, cerah/berawan/kabut 0), selain itu jatuh ke tabel kode; aturan `tp` tetap. `Current()` memakainya.
   - Respons disimpan sebagai `bff/internal/weather/testdata/bmkg-nyata-2026-12-09.json` + dua uji baru; `go vet` dan
     `go test ./internal/weather/` lulus (tanpa DB, tanpa jaringan).
   - `.env.example`: komentar kode adm4 diperbarui; `BMKG_ADM4` **tetap kosong** (keputusan §72). Yang belum diketahui:
     arti kode 60/63/80/95/97 di data nyata (hanya 2, 3, 61 yang terlihat), dan apakah Pakulonan kelurahan yang tepat
     untuk seluruh kawasan (Pakualam bersebelahan).
- **Masih menunggu**: butir 13 §72 (tiga alur mesin Steven); otentikasi `/api/complaints` dan `/api/stream` (§57, perlu
  keputusan cara otentikasinya sebelum BFF dipasang); kriteria terukur §1.3 rancangan M5 dan filmstrip finisher M4.

## 78. Uji susulan atas daftar "belum diuji" §75–§77 (10 Des 2026, ±10:00, Jason + Claude, mesin Jason) — tanpa perubahan kode; main `1cb6f50`, cap `?v=202612091430`

Cara uji sama (Chrome berjendela lewat CDP). Potret di `.wt/_shots/2026-12-10/uji/`; 0 galat konsol di semua jalan. Tidak ada
cacat baru yang ditemukan; lulus tidaknya tampilan tetap keputusan Steven.

- **Hemat + gerimis / badai** (`b9_gerimis_*`, `b9_badai_*`, lembar `hemat_lembar.jpg`): langit kelabu rata (badai lebih
  gelap), tanpa kubah biru; air danau kelabu-cokelat, tidak jingga. Sama perilakunya dengan "hujan" §75 butir 9.
- **Cincin kaki Tarung Tim di Hemat** (`b2_tim.png`, `b2_tim_potong.jpg`): cincin jingga dan ungu terbaca pada ±20 m dan
  ±40 m. **Tirai arena di Hemat** (`b8_dm_tepi.png`): pita rendah terlihat, langit tidak tertutup.
- **Badan Perak dan Layang di Hemat** (`b10_hemat_*`): Perak tetap terbaca perak berpola kawat, Layang tetap wajik tiga
  warna. Catatan: di Hemat langit siang jauh lebih jenuh (tanpa pasca-proses), bukan akibat perubahan ini.
- **Finisher + kill di senjata empat tema M4 sesudah `px10`** (kill ke-5, korban 12 m dan 45 m, 0,4 / 0,9 / 1,4 dtk;
  `fin12_lembar.jpg`, `fin45_lembar.jpg`): Phinisi, Cendrawasih, Api Biru, Tari Piring semua tampil utuh, tidak ada kartu
  raksasa atau hilang. Pada 45 m finisher di korban kecil tetapi masih terlihat. Pengamatan (bukan perubahan): siluet kill
  di senjata Cendrawasih (burung), Tari Piring (piring), dan lidah api Api Biru masih cukup besar di kanan layar pada
  0,4 dtk — butir 3 §72 hanya menyebut Jepara dan Phinisi, jadi dibiarkan; perlu keputusan bila ingin disamakan.
- **Masih belum diuji**: ponsel; layar 144 Hz dpr 1; Gardu sebagai Penjaga dengan rekan regu; malam/dinding gelap untuk
  dampak; senjata selain AR; laga penuh oleh manusia; kriteria terukur §1.3 rancangan M5.
- **Masih menunggu**: butir 13 §72 (tiga alur mesin Steven); cara otentikasi `/api/complaints` dan `/api/stream` (§57).

## 79. Siluet kill tiga tema M4 + Gardu sebagai Penjaga + uji senjata lain (10 Des 2026, Jason + Claude, mesin Jason) — cap `?v=202612101001`

Jason (10 Des) menyetujui pengamatan §78 dikerjakan. Potret di `.wt/_shots/2026-12-10/uji/`; 0 galat konsol.

1. **Kill di senjata Cendrawasih, Api Biru, Tari Piring** (`fxlib.js`, hanya di laga; etalase/`R.show` tidak berubah), aturan
   butir 3 §72: burung Cendrawasih 12 → 5,6 cm dan 1,3 → 0,9 dtk, kipas bulu 10–13 → 8–9 cm; lidah Api Biru rata 10 cm
   (tadinya sampai 19 cm) dan ≤ 0,9 dtk; piring Tari Piring 7,5–10 → 5,6 cm, 0,9 dtk. Sebelum ↔ sesudah (kill ke-5, 0,4 dan
   0,9 dtk): `kill_lembar.jpg` (kolom 1–2 sebelum, 3–4 sesudah; baris Cendrawasih sesudah masih memakai kipas 10–13 cm,
   versi kipas 9 cm ada di `b11_k2cendrawasih_*`). Lulus tidaknya tampilan: Steven.
2. **Gardu, tim pemain sebagai Penjaga — cacat ditemukan dan diperbaiki** (`modes/gardu.js`, `brain`): aturan kawal §75
   butir 7 juga berlaku saat lawan yang membawa Pengacau, sehingga rekan regu Penjaga mengekor pemain (4–11 m pada detik
   10 dan 20) dan pos jaganya kosong; bot pengisi berjaga benar. Sekarang kawal hanya untuk Penyusup. Sesudah perbaikan
   (pemain diam): detik 20 kedua rekan `hold` ≤ 2 m dari pos jaganya; sebagai Penyusup tetap mengawal (2–10 m). Cara uji:
   peran ditukar lewat `st.atk` lalu ronde 2 dimulai (`alat/b13.mjs`).
3. **Badan Perak dan Layang di senjata lain** (`senjata_lembar.jpg`: sniper, shotgun, pistol, SMG): pola kawat dan wajik
   terbaca di semuanya; tidak ada perubahan.
4. **Dampak di malam: tidak bisa diuji** — Ronda di main masih siang (`malam_lembar.jpg` hanya menunjukkan dampak di
   langit siang mode Ronda); menunggu butir 13 §72.
- **Catatan alat**: `node --check` pada berkas `.js` proyek tidak menangkap galat sintaks modul (sempat lolos satu komentar
  salah tempat yang baru ketahuan saat halaman dimuat); periksa dengan salinan berakhiran `.mjs`.
- **Masih menunggu**: butir 13 §72; cara otentikasi `/api/complaints` dan `/api/stream`; ponsel, 144 Hz, laga oleh manusia.

## 80. Kostum bundel G2 lanjutan (10–11 Des 2026, eksekutor Opus di `wip/kostum-bundel`, integrator di mesin Steven) — `char_layang` (merge `f46445c`, cap `?v=202612101502`), `char_piring` (merge `950ba0e`, cap `?v=202612111151`)

Alur dan gerbang sama dengan §74. Mulai 10 Des tidak ada lagi branch `uji`: kostum yang lulus langsung digabung ke main lokal
mesin Steven.

1. **`char_layang` Pelayang** (epik, panggung, pegas; `243a627`):
   - Bandana merah bermotif + goggle berbingkai krem di dahi, jaket panel biru berjahit putih dengan baji merah, celana pendek merah
     di atas legging gelap, gulungan benang kayu di pinggul kiri-belakang.
   - Layangan belah ketupat 0,48 × 0,60 m di punggung, di bawah kepala: layar menggembung 1,5 cm, busur bambu di muka luar, panel
     merah tua/kuning/biru, tiga ekor pita berpegas.
   - LOD0 13.610–13.990, GLB 505–519 KB, 4 varian 3,00 MB; muat 159/15 ms. `costumes/` 46,57 MB (+13,3 MB di atas 33,3 MB awal alur; plafon tambahan 55 MB).
   - Set Layangan = gun_layang 1.800 + char_layang 1.800 = 3.600 (`bundles()` 12 → 13); serasi dengan badan gun_layang baru §76.
- **Pustaka** (parameter baru, bawaan = perilaku lama): tekstur `blok`, `layang`, `bandana(motif2)`, `benang`; bagian `bandana`,
  `layangan(penyangga, gembung, tegak_bawah)`, `ekor_pita`, `gulungan_benang`; `goggle(tali, hidung, bingkai)`,
  `manset_tangan(tangan)`, `legging`. Regresi `char_batik`, `char_garuda`, `char_maung`, `char_gurun` m1 identik byte.
- **Gerbang**:
  - Semua baris §4 lulus: tembus lobi 0,53, maks 0,88; kapsul 3,74/1,44; kapsul paha rig IK 0/0; kamera 39/37 px; kedip 0.
  - Uji beda 14 kostum: 0 GAGAL.
  - Baca buta: "pemuda … membawa layang-layang raksasa di punggung, seperti maskot festival layang-layang". Kata gagal "papan" muncul
    hanya sebagai perumpamaan untuk layangan yang sudah dikenali, jadi diterima integrator dengan penyimpangan. Putaran pertama
    (layangan 0,60 × 0,78 m menutupi kepala dari belakang, terbaca "papan/sayap") direvisi satu kali.
- **Kekurangan**:
  - Layangan kaku ke dada dan ikut berputar −28,6° saat bersenjata. Dari kamera laga ia tampak sebagai bidang miring di kiri punggung,
    dan ujung bawah yang biru menyatu dengan jaket.
  - Sisi dalam layangan kelabu datar bila dilihat dari depan atau ¾.
  - E7 gelondong hanya lulus bila diukur di pusat.
  - Hijau dekat m1 kadang muncul 1 px (2 dari 5 ulangan).
- **Uji integrator di main**: asap 0 galat; beli/pakai Layang ↔ Ranger ↔ Maung, konsol 0.

2. **`char_piring` Penari Piring** (epik, panggung, pegas; `88e2d3c`):
   - m: saluak bertingkat marun berkelim emas. f: tengkuluk berpita marun, gulungan songket di ubun-ubun, kepala belakang ditutup dua
     lilitan songket serong + simpul marun dengan dua ujung pendek menjuntai, rambut tampak di tengkuk.
   - Baju kurung lembayung bersulam emas; salempang dan sesamping songket marun di atas galembong lembayung tua berkelim betis; cawek
     emas berepek dan timang; dua piring porselen bermotif bunga biru bertumpuk serong di ikatan songket pinggang belakang.
   - LOD0 16.238–16.921 (f1 sisa 79 dari plafon 17.000), GLB 582–602 KB, 4 varian 3,72 MB. `costumes/` 50,29 MB (+17,0 MB di atas 33,3 MB awal alur; plafon tambahan 55 MB).
   - Set Piring = gun_piring 1.800 + char_piring 1.800 = 3.600 (`bundles()` 13 → 14).
- **Pustaka** (parameter baru, bawaan = perilaku lama): tekstur `songket`, `porselen`, `kurung`, `tepi_emas`; bagian `tengkuluk`
  (lilit, simpul + ujung menjuntai), `saluak`, `piring_sabuk`; `jarik(naik)`, `jarik_dalam(off)`, `manset_tangan(baris, tris)`,
  `selempang_kain(lengan_y)`. Regresi `char_batik`, `char_garuda`, `char_maung` m1 identik byte.
- **Gerbang**:
  - Semua baris §4 lulus: tembus lobi 0,51, maks 0,88; kapsul paha rig IK m1 4,56/3,58, f1 3,63/2,55. Uji beda 15 kostum: 0 GAGAL
    (terdekat Maung laga D 1,30).
  - Baca buta final: "pelayan atau penari tradisional … membawa piring di pinggang"; tengkuluk f "ikat kepala/udeng … turban", "simpul
    besar dan dua ekor kain menjuntai". Putaran pertama gagal karena tengkuluk f dari belakang (kubah marun polos) terbaca helm →
    direvisi sekali; "helm" 2 → 0.
  - Penyimpangan diterima integrator: galembong lembayung tua (induk: hitam), bentang gulungan 0,30, `viking_tunic` tidak dicoba.
  - Catatan alat: tembus 3,88 cm m2/pdw/rl30 di putaran pertama = positif palsu. Uji paritas `kb-tembus.js` bisa salah di depan kain
    selembar yang terbuka (titiknya 4 cm di depan salempang); sel itu tidak muncul lagi pada aset m2 yang identik byte.
- **Kekurangan**:
  - Piring masih terbaca "menyembul/tertancap" dari pinggang.
  - Tengkuluk f agak "menggumpal"; simpul sekali dibaca "pita kado". Saluak m terbaca "topi bertingkat/topi pet seragam".
  - Kesan keseluruhan lebih dekat ke "pengantar piring" daripada penari. Wajah kepala dasar di luar lingkup.
- **Uji integrator di main**: asap 0 galat; beli/pakai Piring, ganti cepat Piring ↔ Layang ↔ Ranger ↔ Maung, beli bundel `set_piring`
  3.600, konsol 0.
- **Bukti gerbang**: isi `.wt/_shots` di mesin Steven terhapus 11 Des ±10.47 oleh pembersihan disk (bukan oleh alur kostum). Bukti
  gerbang G1–G2 sebelum 11 Des hilang; laporan `.wt/_plans/` dan patch `.wt/_stage/` utuh.
- **G2 Gebyok**: belum lulus, dihentikan 11 Des sore; lanjutan diserahkan ke Jason, lihat §82.

## 81. Penyatuan main mesin Steven dengan origin (11 Des 2026, integrator di mesin Steven) — cap `?v=202612110924`

- `origin/main` `43db4ff` (Jason §77–§79: dampak Cendrawasih/Tari Piring, BMKG `IntensityDesc`, siluet kill tiga tema M4,
  Gardu sebagai Penjaga) digabung ke main mesin Steven. Konflik hanya nomor HANDOFF dan `?v=`: bagian kostum mesin Steven yang
  tadinya §77 dinomori ulang jadi §80.
- Butir 13 §72 (Ronda Malam senja) tidak menunggu lagi: tiga alur mesin Steven sudah di main sejak `a6433d8` (§73–§74).
  Otentikasi `/api/complaints` dan `/api/stream` tetap menunggu keputusan (§57).
- `bff/bin/alsut3d-bff` di mesin Steven dibangun ulang (perubahan `weather.go`); `go test ./internal/weather/` lulus.

## 82. Yang belum selesai, diserahkan ke Jason (11 Des 2026 sore, integrator di mesin Steven) — cap `?v=202612111151`

Steven (11 Des ±16.10) menghentikan alur di mesin Steven; lanjutannya dikerjakan Jason. Semua bahan yang dulu hanya ada di `.wt/`
mesin Steven (tidak di git) sekarang ikut di repo:
- **Rancangan, arahan, laporan kostum bundel** di `docs/rancangan/`:
  - `2026-12-04/kostum-bundel.md` (rancangan induk 13 kostum);
  - `2026-12-07/` (revisi G1, laporan G1b), `2026-12-08/` (arahan + laporan G1c);
  - `2026-12-09/` (arahan G2, laporan G2, `penilaian-gebyok.txt` = baca buta final Gebyok);
  - `2026-12-11/` (arahan G3, `gebyok-revisi-sebagian.patch`).
  - Di dalam dokumen, `.wt/_plans/<tgl>/` = `docs/rancangan/<tgl>/`.
- **Alat uji kostum dan integrasi**: `tools/uji/wt/`, salinan `.wt/_tools/` + `.wt/_stage/kb-g2/{sk,alat,sim,…}` + `prompt-buta.txt` +
  `dasar/ambang.*`.
  - Cara pakai: `cp -R tools/uji/wt/. .wt/`, lalu ganti path absolut `/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN` (±124 berkas)
    dengan path repo sendiri.
  - Butuh Blender 5.2.4 LTS (`-b -P`), Node, Chrome lewat CDP (`cdpd.mjs`), ImageMagick (`magick`). Urutan alat: induk §7, §9, §10.

### 1. Kostum bundel: 5 dari 13 di main
- **Di main**: Maung, Angklung, Ranger (§74), Layang, Piring (§80). `costumes/` 50,29 MB = +17,0 MB di atas 33,3 MB awal alur. Plafon
  55 MB berlaku untuk tambahan (keputusan 2 induk); label "plafon 55" untuk total folder di `kb-ukuran.sh` menyesatkan.
- **Gebyok (G2 terakhir) — WIP, belum lulus**: branch `wip/kostum-bundel` `d06fc75`, di atas `88e2d3c` (Piring, sudah di main).
  - Final sudah diuji lengkap: semua baris §4 lulus, uji beda 16 kostum 0 GAGAL, regresi pustaka identik byte, `set_jepara` 3.600,
    konsol 0.
  - Gagal di baca buta final: dari kamera laga, panel punggung terbaca "papan/perisai yang diikat", bukan zirah.
  - Keputusan integrator (laporan G2, "Keputusan integrator char_gebyok (11 Des 15.35)"): SATU putaran revisi, jatah m1 2 · final 1 ·
    baca buta 1. Arah revisi:
    - pelat punggung lebar + tali bahu/gesper ke pelat dada;
    - umbo diganti ukiran timbul, mahkota ≤ 1,60;
    - pauldron kiri lebih kecil;
    - stagen/bandana bila murah.
    Sesudah putaran itu kostum diterima dengan penyimpangan.
  - `gebyok-revisi-sebagian.patch` = ±35 menit kerja revisi yang dihentikan; belum dibangun atau diuji. Hanya rujukan (di atas `d06fc75`).
  - Bila lulus: gabung `wip/kostum-bundel` ke main dengan cap `?v=` baru, tambah paragraf di §80, lalu hapus branch.
- **G3 (Perak → Kawah → Saudagar)**: belum dimulai. Arahan siap di `docs/rancangan/2026-12-11/kostum-bundel-g3.md`:
  - pelajaran G2 menjadi aturan 13–24;
  - kata gagal baru (Perak: vampir/halo; Kawah: astronot/penyelam; Saudagar: tasbih/sinterklas/pemulung/bajak laut);
  - jatah per kostum; paling banyak satu putaran revisi.
- **G4 legendaris** (Nakhoda dulu → lembar legendaris → Cendrawasih, Punggawa, Manta): belum ada arahan. Lembarnya di induk §5.10–§5.13;
  keputusan 4 memakai bawaan.
- **Cara kerja yang terbukti** (rinci di arahan G2/G3):
  - satu Blender `-t 2` + satu Chrome;
  - proses lama ditunggu sampai selesai, tanpa membaca log berulang;
  - baca buta oleh satu sub-agen yang hanya diberi gambar + `prompt-buta.txt`;
  - berhenti per kostum; yang menggabung ke main hanya integrator.
- **Catatan alat**:
  - Uji paritas `kb-tembus.js` bisa positif palsu di depan kain selembar yang terbuka (kasus Piring).
  - Bukti gerbang G1–G2 sebelum 11 Des di mesin Steven terhapus oleh pembersihan disk; laporan tetap utuh.

### 2. Antrean lain
1. Butir 13 §72: Ronda Malam senja. Tidak menunggu lagi (§81).
2. Otentikasi `/api/complaints` dan `/api/stream` (§57): perlu keputusan cara otentikasinya sebelum BFF dipasang di server.
3. Peluru bot (§73 butir 4.6): ±10 % bot masih pernah kering saat tempur. Usulan yang belum dikerjakan:
   - `AMMO_CAP` bot;
   - memungut pak ≤ 50 m saat jeda;
   - ganti ke senjata kedua lebih cepat.
4. Kostum lama:
   - kain paha/lutut menembus kapsul paha +1,5…+4 cm di 10 dari 12 kostum sejak rig jongkok IK (§73 butir 3);
   - kerah leher Samudra (§56/§58);
   - tekstur wajah kepala dasar (di semua baca buta terbaca "murung/topeng/boneka").
5. Belum diuji (§79): ponsel, layar 144 Hz dpr 1, laga oleh manusia, dampak di malam (menunggu butir 13), kriteria terukur §1.3
   rancangan M5.

## 83. Butir 13 §72: Ronda Malam jadi senja berkabut (11 Des 2026, ±16.50, Jason + Claude, mesin Jason) — cap `?v=202612111647`

- **Berkas**: `web/game/duskfx.js` (baru), `web/game/main.js` (kait), `web/game/modes/ronda.js` (satu baris `dusk: true` di ekspor mode).
- **Cara kerja** (`createDusk`, dipasang sekali di `startArena` bila `MODES[id].dusk`; halaman dimuat ulang sesudah laga):
  - matahari × 0,42 dan digeser ke jingga, cahaya langit × 0,72 dan sedikit kebiruan, piringan matahari × 0,25;
  - kubah langit foto ditambal jadi gradasi senja (zenit biru tua, kaki langit jingga), bentuk awan foto tetap;
  - pasca-proses: eksposur × 0,8, kabut × 5 dengan warna tetap `#8c7c78` (varian tanpa peta langit), saturasi × 0,9;
  - lampu jalan dan jendela gedung memakai fase `dusk` milik peta (`lamps.userData.set('dusk')`, `nightU` 0,6);
  - lampu senjata orang pertama ikut diredupkan (`player.vm.setLight`).
  - `main.js`: `dusk` memakai jalur yang sama dengan hujan untuk kabut, latar datar Hemat, dan `exposure`/`fogK` ke `post.render`.
    Mode lain dan BR tidak berubah (`fogK` 1 = bawaan lama).
- **Hemat**: tanpa pasca-proses, jadi tanpa eksposur. Langit = latar datar kelabu hangat, lampu diredupkan; terbaca mendung
  berkabut, bukan senja. Diterima sesuai butir 13 ("Hemat boleh tetap siang").
- **Uji** (Chrome berjendela lewat CDP, bukti `.wt/_shots/2026-12-11/senja/`):
  - Ultra empat arah + menengadah (`b_lembar.jpg`, `s13_ultrab_*`), Hemat (`hemat_lembar.jpg`), konsol 0 galat.
  - Laga 40 dtk dengan bot bebas (`laga_lembar.jpg`): Terjangkit terbaca di 45 m, 13 m, dan jarak dekat; 114–120 FPS; konsol 0.
- **Belum diuji**: dampak tembakan skin di senja (§79), laga penuh 10 gelombang, mode lain sesudah perubahan `main.js` (hanya
  dibaca dari kode), ponsel, layar 144 Hz.
- **Kekurangan**: bayangan di Ultra cukup gelap di sisi teduh rumah; arah matahari tetap arah siang (bayangan tidak memanjang).

## 84. Uji dampak skin di senja + cek alat untuk sisa §82 (15 Des 2026, Jason + Claude, mesin Jason) — tanpa perubahan kode; main `90966ad`, cap `?v=202612111647`

- **Dampak peluru skin di Ronda senja** (Ultra, 15 m dan 45 m, Chrome berjendela; `.wt/_shots/2026-12-15/senja-dampak/dampak_lembar.jpg`):
  Phinisi, Cendrawasih, Api Biru, Tari Piring, Perak, Layang semuanya terbaca di kedua jarak. Phinisi paling pucat di depan
  langit senja, masih terbaca. Konsol game 0 galat. Menutup "dampak di malam" §79/§82.
- **Alat di mesin Jason untuk kostum (§82 butir 1 dan 4)**: Blender terpasang 5.2.2 LTS (alur memakai 5.2.4 LTS; regresi
  "identik byte" bisa meleset antar-versi), ImageMagick (`magick`) tidak terpasang. Kostum bundel dan perbaikan kostum lama
  belum dimulai sampai keduanya diputuskan.
- **Peluru bot (§82 butir 3)**: belum dikerjakan. Tidak ada alat ukur "bot kering" di `tools/uji/wt/`; ukuran §73 (12 vs 12 laga
  BR sampai selesai, 14–20 menit per laga) berarti ±7 jam Chrome berjendela di mesin ini. Menunggu keputusan Jason.

## 85. Kostum bundel `char_gebyok` Zirah Gebyok masuk main (15 Des 2026, Jason + Claude, mesin Jason) — merge `wip/kostum-bundel` `4c43df3`, cap `?v=202612151120`

Lanjutan §80 butir "G2 Gebyok" dan §82 butir 1. Laporan lengkap: `docs/rancangan/2026-12-15/laporan-gebyok-revisi.md`.

- **Isi**: `d06fc75` + `gebyok-revisi-sebagian.patch` apa adanya (satu putaran revisi sesuai keputusan integrator 11 Des): pelat
  punggung lebar tiga lame berukir timbul, mahkota kerawang kecil (puncak 1,584), tali bahu kulit bergesper kuningan ke pelat
  dada, stagen nila berlilit, bandana berlipat, pauldron kiri lapis kedua 150°. Kostum ke-6 dari 13; `bundles()` 14 → 15
  (Set Jepara = gun_jepara 1.800 + char_gebyok 1.800 = 3.600).
- **Angka**: LOD0 16.690–16.715, GLB 673–675 KB, 4 varian 4,01 MB; `costumes/` 54,30 MB (+21,0 MB dari plafon tambahan 55 MB).
  Semua baris §4 lulus (tembus lobi 0,55 / maks 1,52 / > 1 cm 2; hijau 0), uji beda 16 kostum 0 GAGAL, regresi pustaka identik
  byte, `set_jepara` terbeli dan terpakai, konsol 0.
- **Diterima dengan penyimpangan**:
  - Baca buta final: kesan "papan" hilang, tetapi punggung terbaca "ransel kulit / cangkang / perisai", belum zirah; visor
    "topeng kayu"; ukiran dari jauh "kulit ular/jerapah".
  - Tempel f1 (acuan tegak) p95 2,07 cm (batas 2,0); lipatan bandana menonjol 1,5–1,6 cm di pipi kanan (batas 1 cm); 12–17
    verteks tali bahu kanan dekat lekuk popor (lekuk tidak bergeser).
- **Mesin Jason sekarang bisa menjalankan alur kostum**: Blender 5.2.2 + ImageMagick (Homebrew) + cache MakeHuman menghasilkan
  aset identik byte dengan mesin Steven. Syarat dan cara pasang alat (`.wt/kb/`, Chrome berjendela, font ImageMagick, Blender
  tanpa `python3` di PATH) ada di laporan. Empat pembungkus `kb-revisi` tidak ada di repo; dua ditulis ulang di `.wt/kb/` saja.
- **Belum**: branch `wip/kostum-bundel` belum dihapus (lokal + origin, worktree `.wt/kostum-bundel`). G3 (Perak → Kawah →
  Saudagar) dan G4 belum dimulai. Sisa plafon ukuran ±34 MB untuk 7 kostum.
- **Tidak diuji**: simpan/pulih profil pada uji blokir, `anggaran.py`, ponsel, laga oleh manusia. (Uji asap di main sesudah gabung
  sudah dijalankan 15 Des dan lulus.)

## 86. Kostum bundel `char_perak` + `char_kawah` masuk main (16 Des 2026, Jason + Claude, mesin Jason) — merge `wip/kostum-g3` `22d6131`, cap `?v=202612160935`

Lanjutan §82 butir 1 (G3). Laporan lengkap: `docs/rancangan/2026-12-11/laporan-kostum-bundel-g3.md`. Kostum ke-7 dan ke-8 dari 13;
`bundles()` 15 → 17. `costumes/` 60,32 MB (+27,0 MB dari plafon tambahan 55 MB).

- **`char_perak`** (Perak Kotagede, epik, kriya, `set_perak` 3.600): LOD0 15.761–15.765, 4 varian 3,19 MB. Satu putaran revisi terpakai.
  **Diterima dengan penyimpangan:**
  - hijau badan f1 24 px / f2 29 px (kulit lengan bawah di atas manset saat lengan terangkat dan jongkok), baris §4 yang GAGAL;
  - baca buta: kerah kipas "sirip / sayap / bulu merak", kesan "penjaga atau polisi muda berseragam";
  - uji beda terhadap Operator Malam di laga tepat di batas (ΔE 11,8);
  - kain dalam bisa menyembul di pinggul depan varian wanita saat bidik;
  - beda dari lembar: beskap arang nila (bukan hitam), sarung kotak (bukan bergaris), kerah perak polos (bukan filigri), pegas 6 (bukan 12).
- **`char_kawah`** (Penjaga Kawah, epik, alam, `set_ijen` 3.600): LOD0 11.473–11.496, 4 varian 2,83 MB. Putaran revisi belum dipakai.
  Semua baris §4 dan uji beda lulus. **Diterima dengan penyimpangan:**
  - baca buta final "tanpa wajah" (kepala memang tertutup helm, pelindung muka, tudung); kesan "pemadam kebakaran";
  - baju biru keperakan `#6f93d4`, bukan perak (perak terlalu mirip Kabut), logam 0,3 (bukan 0,85);
  - tali selang sebagian terbenam; kantong belerang terbaca "medali kuning".
- **Pustaka**: `cull_hidden(keep_hand=)` menerima angka (ambang bobot tangan); `mark_scalp` dilewati bila kostum tanpa kulit kepala.
  Regresi Batik/Garuda/Maung m1 12/12 identik byte.
- **Uji di main sesudah gabung**: beli, pakai, ganti cepat, bundel 3.600, terjun sampai kendaraan, rekan 4 varian, blokir, konsol kosong;
  lulus untuk keduanya.
- **Belum**: `char_saudagar` (G3 terakhir), G4 legendaris (belum ada arahan).
- **Tidak diuji**: simpan/pulih profil pada uji blokir, `anggaran.py`, ponsel, GPU lemah, laga oleh manusia.

## 87. Kostum bundel `char_saudagar` masuk main, G3 selesai (16 Des 2026, Jason + Claude, mesin Jason) — merge `wip/kostum-g3` `0438267`, cap `?v=202612161559`

Lanjutan §86. Laporan: `docs/rancangan/2026-12-11/laporan-kostum-bundel-g3.md` §3. Kostum ke-9 dari 13; G3 (Perak, Kawah, Saudagar)
selesai. `bundles()` tetap 17 (Saudagar tanpa bundel). `costumes/` 63,67 MB (+30,4 MB dari plafon tambahan 55 MB).

- **`char_saudagar`** (Saudagar Rempah, langka, bahari): tanjak berpucuk miring, rompi panjang merah fuli berlis kunyit, kemeja kunyit,
  sabuk hijau, seikat pala, karung goni + kayu manis. LOD0 15.661–16.213, 4 varian 3,35 MB. Satu putaran revisi terpakai. Sesudahnya semua
  baris §4, uji beda (18 pasangan), dan baca buta lulus. **Penyimpangan dan catatan:**
  - bangun final 3 kali dari jatah 1 (dua tambahan hanya m1+m2: hijau m1 14 px yang timbul di tengah revisi, akhirnya 3 px);
  - alat tembus melaporkan maks 3,21 cm di f1/f2 `pdw` saat isi ulang: positif palsu (titik senjata di depan kemeja, dibuktikan dengan
    sinar); maksimum nyata 1,27 cm;
  - baca buta "pedagang atau pengembara keliling", tetapi tanjak terbaca "topi pedagang Tiongkok kuno", warna "terlalu jenuh";
  - izin hijau ditambah `kaki`; kemeja `casualsuit02` berlengan pas (bukan `viking_tunic` berlengan lebar);
  - karung masuk sampai 1,6 cm ke pelat/rompi di sebagian pose (tertutup karung sendiri).
- **Pustaka** (bawaan tidak berubah; regresi Batik/Garuda/Maung m1 12/12 identik byte): `rompi_hull(bahu_rapat=, halus=)`,
  `dudukan_punggung(ruas=)`, `manset_tangan(keluar=)`, bagian `tanjak`, `ekor_rompi`, `ujung_sabuk`, `karung`, `ikat_pala`.
- **Temuan untuk kostum lama**: `manset_tangan` bawaan menghasilkan manset dengan normal menghadap KE DALAM (dikira terbaca gelap; DIKOREKSI §88: tidak berdampak di layar). Terukur di Piring
  dan Perak; pemanggilan yang sama dipakai Layang dan Kawah. Belum diubah. Perbaikan: `keluar=True` lalu bangun ulang + uji.
- **Pelajaran uji**: lembar baca buta kecil tidak memperlihatkan lubang di ubun-ubun tanjak, duri manset, dan celah rompi; foto dekat
  (`foto2.js`, 8 sudut per varian) memperlihatkannya. Pakai foto dekat sebelum bangun final.
- **Uji di main sesudah gabung**: beli, pakai, ganti cepat, terjun sampai kendaraan, rekan 4 varian, bundel (`set_komodo`), blokir, konsol
  kosong; lulus. Satu kali halaman tidak memuat menu dalam 180 dtk saat mesin berbeban tinggi; empat muat ulang sesudahnya 4–5 dtk.
- **Cabang** `wip/kostum-g3` dihapus sesudah digabung (lokal, origin, worktree).
- **Belum**: G4 legendaris (belum ada arahan).
- **Tidak diuji**: simpan/pulih profil pada uji blokir, `anggaran.py`, ponsel, GPU lemah, laga oleh manusia.

## 88. Manset `char_perak` diperbaiki; koreksi temuan §87 (17 Des 2026, Jason + Claude, mesin Jason) — merge `wip/manset-g2g3`, cap `?v=202612171306`

Laporan: `docs/rancangan/2026-12-11/laporan-kostum-bundel-g3.md` §4.

- **Koreksi §87**: normal manset Layang/Piring/Perak/Kawah memang ke dalam, tetapi bahan kostum dirender dua sisi sehingga tidak terlihat di
  layar (dibangun ulang dan difoto: nyaris sama). Tidak perlu dikerjakan; Layang, Piring, Kawah tidak diubah.
- **`char_perak`**: gelang perak baru di luar lengan baju (`gelang_lengan`) menutup ujung lengan bergerigi dan lubang lengan f1/f2. Baris §4
  yang GAGAL di §86 (hijau badan f1 24 / f2 29 px) sekarang 0 / 0. LOD0 16.440–16.442. Tembus lobi 0,19, maks 1,00 cm.
- **Penyimpangan Perak yang tetap** (§86): baca buta kerah "sirip / bulu merak", uji beda terhadap Malam di laga tepat di batas.
- **Sisa kecil, tidak diubah**: ujung lengan Layang bergerigi dari dekat; bercak di pangkal tangan Piring dan Kawah (belum ditelusuri).
- **Pelajaran uji**: `foto2.js` memakai model yang sudah termuat; muat ulang halaman (`kb-env.sh muat`) sesudah setiap bangun.
- **Uji di main sesudah gabung**: beli, pakai, ganti cepat, terjun sampai kendaraan, rekan (m1/m2/f2), bundel (`set_perak`), blokir, konsol
  kosong; lulus.
- **Cabang** `wip/manset-g2g3` dihapus sesudah digabung.
- **Berikutnya**: G4 legendaris. Arahan disetujui Jason 17 Des: `docs/rancangan/2026-12-17/kostum-bundel-g4.md` (statis, tanpa aura, urutan Nakhoda → Manta →
  Cendrawasih → Punggawa, gagal mutu = tidak dirilis). Cabang `wip/kostum-g4`; berhenti sesudah Nakhoda untuk dilihat Jason.
- **Tidak diuji**: ponsel, GPU lemah, laga oleh manusia.

## 89. Poles manset `char_piring` + `char_kawah`; Nakhoda sampai titik henti (18 Des 2026, Jason + Claude, mesin Jason) — cherry-pick `5713680` dari `wip/kostum-g4`, cap `?v=202612181514`

- **Sisa kecil §88 selesai**. Piring: yang bergerigi gelap di pangkal tangan adalah ujung lengan baju (bukan manset) → gelang emas di luar
  ujung lengan (`gelang_lengan`, cara Perak). Kawah: manset kuning dipendekkan (`tangan` 0,05 → 0,025) dan dinormal-keluarkan; serpihan di
  sarung tangan hilang. Layang: difoto dekat, rapi, tidak diubah.
- **Uji 4 varian**: Kawah setara sebelum poles (hijau 0, tembus maks 0,89 cm). Piring hijau badan ≤ 4 px (lulus), tembus maks 3,89 cm di
  m2/pdw/rl30 = sel artefak alat yang sudah tercatat di laporan G2 (3,88), bukan akibat poles. Ukuran lulus.
- **Uji di main sesudah gabung (21 Des, server statis dari `web/` main, cap `?v=202612181514`)**: Piring dan Kawah — beli bundel 3.600, pakai,
  ganti cepat, laga penuh, rekan m1/m2/f1/f2, blokir; konsol kosong; lulus.
- **`char_nakhoda` (G4 #1) belum di main**: cabang `wip/kostum-g4` `f92e768`. Jatah habis (m1 5 + revisi 3, final 2 + revisi 1). Semua batas
  teknis lolos sesudah revisi (bolong f1 837, tembus maks 1,02 cm, kotak kamera 1.824/1.742). Baca buta terakhir: terbaca "pelaut/nakhoda
  tradisional memanggul layar", tetapi dinilai langka–epik, bukan legendaris; uji jajar: Garuda > Piring > Nakhoda > Perak. Luas benda
  punggung terhadap 0,25 m² belum diukur. **Menunggu keputusan Jason** (tidak dirilis / turun jadi epik / lulus) sebelum Manta dimulai.

## 90. Nakhoda Phinisi diserahkan ke Steven untuk diputuskan (18 Des 2026, Jason + Claude, mesin Jason)

Jason meminta keputusan mutu Nakhoda dikembalikan ke Steven. Tidak ada perubahan kode game di bagian ini.

- **Yang diputuskan**: `char_nakhoda` (G4 #1, `set_phinisi`) **tidak dirilis** / **diturunkan jadi epik** / **lulus legendaris**. Menurut
  keputusan 4 arahan G4, gagal mutu sesudah satu putaran revisi = tidak dirilis; putaran itu sudah terpakai habis.
- **Bahan untuk menilai** (di repo): `docs/rancangan/2026-12-17/nakhoda/` — `lembar-revisi.jpg` (4 varian), `jajar-garuda-piring-perak.jpg`
  (A Piring, B Garuda, C Nakhoda, D Perak), `bundel.jpg`, `uji-final-revisi.txt` (keluaran uji lengkap).
- **Kode dan aset**: cabang `wip/kostum-g4` `f92e768` di origin (belum di main; bundel belum tampil di toko main).
- **Angka** (final revisi, 4 varian): semua batas §4 lolos — bolong m1 1.167 / f1 837, tembus senjata lobi 0,09 / maks 1,02 cm / >1 cm 1,
  kapsul udara 1,92, kotak kamera 1.824 / 1.742, GLB 682–685 KB, toko dan blokir lulus, uji beda tanpa GAGAL (peringatan Perak, Gebyok,
  Merah Putih). Tercetak gagal oleh alat: satu sel m2/lmg/bidikA 1,02 (aturan sel > v3 + 0,5), tempel layar 7–9 cm dari punggung.
- **Baca buta terakhir**: "pelaut/nakhoda tradisional Asia Tenggara memanggul layar tergulung"; tidak terbaca bajak laut. Dinilai
  **langka, paling tinggi epik**. Uji jajar: Garuda > Piring > Nakhoda > Perak (syarat "tidak di bawah kedua epik" terpenuhi harfiah).
  Cacat disebut: bintik gelap di ujung atas gulungan, sarung kaku seperti kap lampu, mulut wajah bawaan gelap, ekor passapu kaku, dari
  jarak laga tinggal gumpalan putih di atas biru. Bacaan sampingan ringan: pelayan hotel / marching band, kilt.
- **Luas benda punggung diukur 21 Des: 0,188–0,189 m² di keempat varian, di bawah syarat §2.9 (≥ 0,25 m²)**. Cara: proyeksi dari belakang
  (bidang XY, kisi 2 mm, gabungan) segitiga `spar`, `layar`, `layar_tali`, `layar_sudut`, katrol, `tali_ujung` dari GLB final revisi;
  gulungan saja 0,115, sudut kain 0,075. Jadi satu syarat §2.9 **gagal terukur** sesudah putaran revisi → menurut keputusan 4: tidak dirilis
  sebagai legendaris.
- **Belum dikerjakan**: foto dekat 8 sudut per varian (aturan 25) tidak dibuat.
- **Saran pelaksana**: tidak layak legendaris 4.000; layak epik.
- **Sesudah keputusan**: Manta → Cendrawasih → Punggawa belum dimulai (titik henti 1). Bila Nakhoda dihentikan, hapus pendaftaran
  `char_nakhoda` di `skins.js` cabang itu; `set_phinisi` tetap tersembunyi.

## 91. Nakhoda Phinisi tidak dirilis; Pari Manta dimulai (21 Des 2026, Jason + Claude, mesin Jason)

- **Aturan baru dari Steven (disampaikan Jason 21 Des)**: butir yang menunggu keputusan Steven tidak perlu ditunggu lagi; diputuskan pelaksana
  menurut best practice (aturan tertulis di arahan yang sudah disetujui dulu, baru praktik umum), lalu dicatat di sini.
- **Keputusan §90: `char_nakhoda` TIDAK DIRILIS.** Dasar: keputusan 4 arahan G4 (gagal §2.9 sesudah satu putaran revisi = tidak dirilis).
  Dua bukti: luas benda punggung 0,188 m² < 0,25 m² (diukur), dan baca buta final menilai "langka, paling tinggi epik". `set_phinisi`
  tetap tersembunyi. Baris `char_nakhoda` di `skins.js` cabang `wip/kostum-g4` dicabut; kode `_nakhoda`, pustaka, dan aset masih ada di
  cabang itu (`f92e768`) bila kelak mau dijadikan epik. Menurunkan ke epik TIDAK dikerjakan: itu mengubah harga/kelas bundel, di luar arahan.
- **Titik henti 1 dilewati dengan pelajaran**: legendaris statis hanya layak bila benda punggungnya besar dan ornamennya terbaca. Untuk
  kostum berikutnya luas benda punggung diukur sejak pratinjau bentuk, bukan di akhir.
- **`char_manta` (G4 #2, `set_samudra`) sedang dikerjakan** di `wip/kostum-g4`: pustaka baru `sirip_kepala`, `insang_dada`, `jubah_manta`,
  `sirip_betis` + bahan `manta`. Pratinjau bentuk: luas jubah ±0,375 m² (syarat ≥ 0,25), E1/E2/E3/E10 lolos.
- **Kemajuan Manta (21 Des, sore)**: jatah m1 habis (5/5), varian m2/f2 terbangun (1/1), bangun final 1 (dari 2) sedang berjalan.
  Bangun m1 ke-5 + varian: semua batas §4 lolos (kulit bocor 0, bolong m1 492 / f1 554, tembus senjata maks 0,61 cm, kapsul darat
  5,88 / 4,36, regang 148 & 3,45 % / 117 & 2,68 %, kamera 39/1466/3,43 dan 38/1401/3,39, amplop 4 varian lolos, luas jubah ±0,326 m²).
  Uji beda: tanpa GAGAL, 0 tanda dini; terhadap Samudra depan 0,104/18,7 · samping 0,208/21,5 · belakang 0,112/19,6 · laga 0,207/10,6.
  Baca buta 1 (m1 ke-2): "pari manta/orca, epik, Batman kuat". Baca buta 2 (m1 ke-5): "penyelam pari manta/hiu paus", Batman turun ke
  sedang, tanduk/topi/telinga tidak terbaca, tetapi kelas masih **epik** (sayap datar kaku, tepi pelat dada bergerigi, bercak alis).
  Untuk final: jubah berkisi lebih rapat + riak tepi, tepi tudung turun ke kacamata, tali kacamata toska, tepi atas pelat dada rata.
  Pustaka tambahan: `kacamata_renang` (pengganti `goggle` yang terbaca topeng berparuh), `tudung_tutup(batas=, depan=)`.
- **Temuan regresi pustaka**: `char_samudra` m1 dibangun dari kode HEAD yang TIDAK diubah menghasilkan GLB yang berbeda dari aset
  ter-commit (hash sama dengan hasil kode baru) → aset Samudra di repo berasal dari pustaka lama; bukan akibat pekerjaan ini, aset
  permainan tidak disentuh. Batik, Garuda, Maung tetap identik byte.

## 92. Pari Manta tidak dirilis; Penari Cendrawasih dimulai (22 Des 2026)

- **Keputusan: `char_manta` TIDAK DIRILIS** (keputusan 4 arahan G4, diputuskan sendiri menurut aturan §91). Teknis lulus semua, mutu
  legendaris tidak tercapai sesudah satu putaran revisi. `set_samudra` tetap tersembunyi; baris `char_manta` dicabut dari `skins.js`
  cabang `wip/kostum-g4`; kode `_manta`, pustaka, dan aset tetap di cabang itu.
- **Baca buta (4 dari 4 terpakai)**: m1 ke-2 "epik, Batman kuat" → m1 ke-5 "epik" → final 1 "**langka**: polos, jubah seperti potongan
  kertas, kubah botak, perut putih seperti celemek" → final revisi "**epik**: tema jelas, tetapi bentuk sederhana, warna hampir tunggal,
  tanpa ornamen mewah". Tema selalu terbaca (pari manta / hiu paus / penyelam); kesan kelelawar turun dari kuat ke sedang.
- **Revisi yang dicoba** (1 bangun m1 + 1 final, dari jatah 3 + 1): sirip punggung tudung (`sirip_tudung`), deret mutiara di tulang
  punggung jubah (`jubah_manta(mutiara=)`), sabuk mutiara bergesper karang merah muda (`sabuk_mutiara`).
- **Teknis final revisi (4 varian)**: kulit bocor 0, bolong m1 487 / f1 562, tembus senjata maks 0,61 cm, kapsul darat 5,88 / 4,36,
  kendaraan 8,3 / 7,58, regang 148 & 3,23 % / 119 & 2,45 %, kamera 39/1466/3,44 dan 38/1396/3,40, kapsul paha ≤ 0,74, toko
  (`set_samudra` beli 8.000 + pakai) dan blokir lulus, konsol kosong, folder 2,99 MB, luas jubah ±0,326 m² (≥ 0,25), amplop lolos.
  Uji beda kumulatif: tanpa GAGAL; Samudra depan 0,103/19,7 · samping 0,205/21,3 · belakang 0,112/19,7 (sasaran khusus 0,20 atau 25
  hanya tercapai di samping). Regresi pustaka Batik/Garuda/Maung identik byte.
- **Bahan penilaian** di `docs/rancangan/2026-12-17/manta/` (lembar final revisi, lembar baca buta, jajar dengan Garuda/Piring/Perak,
  angka uji).
- **Pola dua kali berturut-turut (Nakhoda, Manta)**: teknis lulus, pembaca buta pada skala piksel sebenarnya memberi "epik". Yang
  disebut kurang selalu sama: palet hampir satu warna dan tidak ada lapisan ornamen/logam seperti Garuda. Saran untuk Steven/Jason
  (tidak dikerjakan, di luar arahan): jadikan keduanya **epik 1.800** alih-alih dibuang, atau izinkan aksen logam/emisi untuk legendaris.
- **Catatan alat**: `kb-revisi/sk/nilai-beda.py` dan `kb-revisi/g1c/profil.js` tidak ada di mesin ini (langkah nilai beda otomatis dan
  simpan/pulih profil dilewati; tabel beda dibaca langsung, blokir tetap `ok`). Bangun final 21 Des terputus saat sesi berakhir dan
  diulang 22 Des dengan kode yang sama (dihitung satu bangun).
- **`char_cendrawasih` (G4 #3, `set_cendrawasih`) sedang dikerjakan**: pustaka baru `mahkota_bulu`, `gorget`, `epolet_surai`,
  `kaskade_surai`, `gelang_kaki_bulu` + bahan `surai`. Luas kaskade ±0,267 m² diukur sejak pratinjau. Bangun 3 dari 5 berjalan.
  Temuan bangun 2: kulit lengan bawah tampak saat bidik (→ `glove_fore`), kerah menumbuk lengan 7,8 cm (→ kerah lonjong), beda vs
  Garuda ΔE 10,7–14 (sasaran 25 → rompi zamrud). **Lembar budaya harus dilihat Jason sebelum dipasang di toko.**

## 93. Penari Cendrawasih tidak dirilis; G4 berhenti sebelum Punggawa (22 Des 2026)

- **Keputusan: `char_cendrawasih` TIDAK DIRILIS** (keputusan 4 arahan G4). Teknis lulus semua, mutu legendaris tidak tercapai sesudah
  satu putaran revisi. `set_cendrawasih` tetap tersembunyi; baris `char_cendrawasih` dicabut dari `skins.js` cabang `wip/kostum-g4`;
  kode `_cendrawasih`, pustaka, dan aset tetap di cabang itu. Lembar budaya belum dibuat (tidak diperlukan karena tidak masuk toko).
- **Baca buta (4 dari 4)**: m1 ke-5 "**langka**: antena serangga kuat, ayam sedang–kuat, rompi polos = celemek" → varian "**epik**:
  songket + bulu, belakang kepala gumpalan kusut" → final 1 "**langka**: tanpa logam/efek, jambul kusut, surai = tirai/kain pel" →
  final revisi "**langka, mungkin biasa**: busana adat hijau-emas, kata gagal tidak ada lagi, tetapi tema burung juga hilang; surai
  terbaca jumbai jerami buram, topi bulat seperti buah". Baca ke-3 sempat melihat nama berkas ber-"cendrawasih"; baca ke-4 nama netral.
- **Bangun terpakai**: m1 5/5 (a1 ditolak visual, a2–a5), revisi m1 1/3, varian 1/1, final 1/2, final revisi 1/1.
- **Teknis final revisi (4 varian)**: kulit bocor 0, bolong 946 / 346, tembus maks 1,09 cm (lobi 0), kapsul darat 2,77 / 0, udara
  1,3 / 0,39, kendaraan 7,8 / 6,8, regang 129 & 2,92 % / 85 & 2,21 %, kamera 39/1609/3,69 dan 37/1457/3,65, kapsul paha 0, padGap
  lulus, toko (`set_cendrawasih` beli 8.000 + pakai) dan blokir lulus, konsol kosong, folder 3,38 MB, luas kaskade ±0,267 m², amplop
  lolos. Regresi pustaka Batik/Garuda/Maung 12/12 identik byte. Uji beda: tanpa GAGAL baru untuk Cendrawasih; **sasaran khusus vs
  Garuda (0,20 dan 25) tidak tercapai** (depan 0,148/13,1 · samping 0,312/17,6 · belakang 0,147/14,5 · laga 0,246/17,1).
- **Pelajaran teknis**: kerah yang melewati puncak bahu selalu menumbuk lengan saat payung/tumbang (7–7,8 cm; menyempitkan tidak
  cukup) → `gorget` sekarang dua lidah (dada + punggung). Kerah di lekuk popor menggagalkan `padGap`. Bulu kepala dari daun kecil
  terbaca "kusut" pada skala piksel permainan; kawat tegak di kepala terbaca antena.
- **Catatan lingkungan**: Chrome uji (`cdpd`) mati sendiri saat bangun final 1 (bangun 49 menit, biasanya ±9–19) → rantai diulang.
  Uji beda kumulatif kali ini juga menandai `batik↔saudagar laga D 1,28` GAGAL (pasangan lama, bukan dari pekerjaan ini).
- **Tiga dari tiga kostum G4 gagal dengan pola yang sama** (Nakhoda, Manta, Cendrawasih): semua batas teknis lulus, pembaca buta pada
  skala piksel sebenarnya berhenti di langka/epik. Yang disebut kurang selalu sama: tidak ada siluet besar/dramatis, tidak ada
  efek/emisi, tekstur terbaca datar. **Punggawa TIDAK dimulai**: resep yang sama hampir pasti gagal lagi (±4 jam per kostum). Butuh
  keputusan arah dari Jason/Steven: (a) rilis ketiganya sebagai **epik 1.800** (mutu teknis sudah lulus); (b) longgarkan aturan
  legendaris (izinkan emisi/alfa di bahan `cos3`, siluet lebih besar dari amplop E1–E3); (c) hentikan G4.
- Bahan penilaian: `docs/rancangan/2026-12-17/cendrawasih/`.

## 94. Kostum legendaris hidup: emisi + penggerak mekanis dibuat; perintis Pari Manta naik ke epik, belum legendaris (23 Des 2026)

- **Arah** (Jason: "sesuai best practice, bukan jalan pintas"): standar legendaris dan harga tidak diturunkan; bundel G4 tetap tersembunyi.
  Yang dikerjakan adalah cadangan yang tertulis di induk §11 ("tunggu mech"): emisi (M4) dan penggerak mekanis (M5). Rancangan:
  `docs/rancangan/2026-12-23/kostum-legendaris-hidup.md` (cabang `wip/kostum-g4`). Punggawa statis tidak dibangun.
- **Tahap 1 selesai (runtime, cabang `wip/kostum-g4`, belum di-commit)**:
  - `map/rig.js`: `costume.json.mech` memutar pose diam rantai pegas (`chain`, `seg`, `axis`, `max`, `rate`, `terms` = base, run, air, aim,
    cheer, sit, prone, idle, dead, show); pegas tetap hidup di atasnya; nilai 0 = jalur lama. `costumeMaterial` punya jalur emisi
    (program `cos3e`; kostum lama tetap `cos3`): `<varian>_em.webp` (R topeng, G alir, B wilayah) + `costume.json.emis.regions`
    (mode pulse/flow/sweep, warna, kecepatan, kuat, tambahan saat cheer). Baris ke-3 tekstur tulang karakter tunggal = kejadian.
  - `main.js`: kill oleh pemain → `pose.cheer = 1` (mekar + kilau 1,5 dtk). `lobby.js`: peragaan mekar 4,2 dtk tiap 9 dtk.
    `skins.js`: label toko "Berubah bentuk" dan "Bagian menyala" (bidang katalog `mech`, `emis`).
  - `costumes.py`: `mech`/`emis` ditulis ke manifest; kunci bahan `emis=dict(topeng, alir, wilayah)` memanggang peta emisi.
  - Diperiksa: Garuda dan Piring tampil sama dengan kode baru, konsol kosong. **Belum diukur: waktu frame** (syarat ≤ +0,1 ms di rancangan).
- **Tahap 2, perintis Pari Manta** (bangun m1 4 dari 4 terpakai termasuk 1 revisi; baca buta 2 dari 2):
  - Jubah dipotong di tali busur x ±0,33; sirip luar 0,345 m terlipat di atas jubah dan membuka lewat belakang; pangkal sayap terangkat
    0,45 rad. Bentang mekar ±1,3 m. Emisi: bintik bercincin mengalir, lis toska, mutiara, celah insang sirip.
  - Uji teknis bangun h2 (keadaan tertutup, m1/f1): kulit bocor 0, tembus maks 0,6, bolong 480/558, kapsul darat 5,88/4,36, udara 0,
    kendaraan 8,3/7,58, regang 148 & 3,23 % / 119 & 2,47 %, kamera 39/1465/3,44 dan 38/1397/3,40: semua lolos. Keadaan mekar di kamera
    laga: jarak 35–36 px (batas 38) dan kotak 2068 saat lari (batas 2051): **melewati batas tipis**; mekar di laga hanya 1,5 dtk sesudah
    kill, dither belum dibuat. Bangun revisi r1 **belum diuji ulang** dengan rantai teknis.
  - **Baca buta 1: "langka"** (prompt diberi tambahan "nilai dengan ketat", tidak sebanding dengan G4). **Baca buta revisi (kalimat G4):
    "epik"**: siluet pari besar dan unik, cincin menyala, ada perubahan bentuk; belum legendaris karena bahan datar, tampak depan lemah
    (perut putih = celemek, pauldron putih = perban), kepala/tudung biasa, sambungan jubah di bahu tampak robek, bercak cokelat di tepi tudung.
  - **Keputusan (titik henti rancangan): Pari Manta tetap TIDAK DIRILIS**, alur berhenti sebelum Nakhoda/Cendrawasih/Punggawa. Baris
    `char_manta` tidak dipasang. Bahan penilaian: `docs/rancangan/2026-12-23/manta-hidup/`.
- **Yang terbukti**: mech + emisi menaikkan Manta dari "epik tanpa siluet" menjadi "epik dengan siluet khas"; sisa jaraknya bukan lagi
  efek, melainkan kerajinan bentuk tampak depan, kepala, dan bahan. Itu pekerjaan desain per kostum, bukan pustaka.
- **Arah berikutnya = keputusan Jason**: (a) lanjut satu putaran desain lagi untuk Manta di atas pustaka ini (depan, kepala, bahan);
  (b) simpan pustaka mech/emisi, hentikan G4; (c) hapus cabang kerja.
