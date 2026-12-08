# JISMO: latihan Matematika dan IPA untuk SD

JISMO adalah aplikasi web untuk membantu anak SD kelas 1 sampai 6 berlatih
Matematika dan IPA dengan soal-soal dari kompetisi JISMO. Anak berlatih dan
mencoba ujian simulasi, orang tua bisa melihat perkembangan anaknya, dan tim
pengelola menyiapkan soal-soalnya.

Aplikasi ini dipasang di server sendiri. Data keluarga tidak dititipkan ke
layanan pihak lain.

> **Status:** siap untuk uji coba (pilot) dengan keluarga yang diundang.
> Tampilan aplikasi masih dalam bahasa Inggris.

---

## Untuk siapa, dan apa manfaatnya

**Anak (siswa)**
- Berlatih soal sesuai kelasnya, dengan petunjuk, pembahasan, dan langkah
  penyelesaian bila mereka kesulitan.
- Soal yang pernah salah muncul lagi beberapa hari kemudian, sehingga materi
  yang lemah terus diulang sampai dikuasai.
- Mencoba ujian simulasi dengan waktu, seperti kompetisi sungguhan.
- Melihat sendiri kemajuan mereka minggu ini dan per topik.

**Orang tua**
- Membuat akun keluarga dan menambahkan anak. Anak tidak bisa mendaftar
  sendiri, jadi orang tua selalu tahu siapa yang memakai aplikasi.
- Melihat apa yang dikerjakan setiap anak dan topik mana yang sudah atau belum
  dikuasai, dalam bahasa yang mudah dipahami.

**Tim pengelola (admin)**
- Mengelola bank soal: memeriksa jawaban, memberi topik dan tingkat kesulitan,
  lalu menerbitkan soal setelah diperiksa.
- Memasukkan soal JISMO yang sudah diubah dari PDF oleh alat terpisah
  (`jismo-paper-importer`).
- Mencatat izin penggunaan tiap kertas soal. Siswa hanya melihat soal yang
  izinnya sudah tercatat.
- Membuat ujian simulasi, membuat kode pendaftaran untuk keluarga yang
  diundang, dan membantu pengguna yang lupa kata sandi.

---

## Fitur yang sudah ada

**Akun dan keluarga**
- Orang tua mendaftar dengan kode undangan dari admin (selama pilot).
- Orang tua menambahkan anak dan mendapat link untuk anak; anak membuat kata
  sandinya sendiri.
- Pilihan "tetap masuk selama 30 hari" di perangkat pribadi.
- Lupa kata sandi: selama pilot, admin membuat link untuk mengganti kata sandi.
- Aplikasi bisa berjalan tanpa email sama sekali. Email bisa dinyalakan nanti.

**Latihan**
- Pilih cara berlatih: per mata pelajaran, per topik, acak, atau "soal yang
  pernah saya salah".
- Pilih jumlah soal (5, 10, 20, atau 30) dan tingkat kesulitan (mudah,
  sedang, sulit, atau menyesuaikan kemampuan anak).
- Jawaban dinilai langsung atau di akhir sesi.
- Petunjuk, pembahasan, dan penyelesaian langkah demi langkah.

**Ujian simulasi**
- Waktu berjalan terus walau halaman ditutup, dengan aturan jeda yang bisa
  diatur.
- Tandai soal untuk dicek lagi; jawaban tersimpan otomatis.
- Setelah selesai, anak melihat nilai, jawaban, atau pembahasan sesuai
  pengaturan ujian. Hasil ujian ikut dihitung dalam pengulangan soal dan
  penguasaan topik.

**Perkembangan**
- Halaman kemajuan untuk anak.
- Halaman kemajuan setiap anak untuk orang tua.

**Admin**
- Bank soal dengan alur periksa, setujui, terbitkan, dan riwayat perubahan.
- Impor soal JISMO beserta gambarnya, dan alat untuk melengkapinya satu per
  satu.
- Data kertas soal dan izin penggunaannya.
- Pembuat ujian simulasi.
- Kode pendaftaran keluarga dan pencarian akun untuk membuat link ganti kata
  sandi. Setiap tindakan admin tercatat.

**Isi soal**
- Matematika kelas 1 sampai 6, IPA kelas 2 sampai 6.
- Saat ini berisi soal contoh buatan sendiri untuk mencoba aplikasi, ditambah
  satu kertas JISMO (Spring 2026 Math P2) yang sudah diimpor tetapi jawabannya
  belum dilengkapi.

---

## Yang belum selesai (todo)

**Sebelum pilot dimulai**
- [ ] Memasang dan mencoba aplikasi di server sungguhan. Panduannya sudah ada,
      tetapi pemasangan dengan Docker belum pernah dicoba.
- [ ] Tim konten melengkapi soal JISMO yang diimpor (jawaban, topik, tingkat
      kesulitan, keterangan gambar), menerbitkannya, dan mencatat izinnya.
- [ ] Meninjau teks kebijakan privasi dan persetujuan orang tua. Keduanya
      masih draf dan belum diperiksa ahli hukum.
- [ ] Mengikuti daftar periksa peluncuran pilot:
      [docs/PILOT_LAUNCH.md](docs/PILOT_LAUNCH.md).

**Nanti**
- [ ] Orang tua bisa menarik persetujuan dan menghapus data keluarganya.
      Untuk sementara, permintaan seperti ini ditangani langsung di server.
- [ ] Ujian simulasi dari kertas JISMO asli (perlu izin penggunaan kertasnya).
- [ ] Latihan per tahun kompetisi.
- [ ] Verifikasi dua langkah untuk akun admin.
- [ ] Mengirim email (konfirmasi pendaftaran, lupa kata sandi, undangan anak).
- [ ] Tampilan dalam Bahasa Indonesia.
- [ ] Pembayaran atau langganan. Belum ada, tetapi sudah disiapkan tempatnya.

---

## Mencoba aplikasi di komputer sendiri

Langkah ini untuk menjalankan aplikasi di laptop, misalnya untuk mencoba atau
mengembangkan. Untuk memasang di server agar bisa dipakai keluarga, lihat
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

### Yang perlu disiapkan

- **Node.js** versi 20 atau lebih baru: <https://nodejs.org>
- **PostgreSQL** versi 16, yaitu database tempat aplikasi menyimpan data.
  Pilih salah satu:
  - Di Mac: pasang [Postgres.app](https://postgresapp.com), buka, lalu klik
    "Initialize".
  - Dengan Docker, jalankan:

    ```bash
    docker run -d --name jismo-db -e POSTGRES_USER=jismo -e POSTGRES_PASSWORD=jismo -e POSTGRES_DB=jismo -p 5432:5432 postgres:16
    ```

### Langkah 1: ambil kode dan pasang bahan-bahannya

Buka Terminal di folder proyek ini, lalu jalankan:

```bash
npm install
```

### Langkah 2: buat database

Kalau memakai Docker seperti contoh di atas, database `jismo` sudah dibuat;
lanjut ke langkah 3.

Kalau memakai Postgres.app, buat database bernama `jismo`:

```bash
/Applications/Postgres.app/Contents/Versions/latest/bin/createdb jismo
```

### Langkah 3: isi pengaturan

Salin contoh pengaturan:

```bash
cp .env.example .env
```

Buka file `.env` dengan editor teks. Hanya dua baris yang perlu diisi:

| Baris | Isi dengan |
|---|---|
| `DATABASE_URL` | Alamat database. Kalau memakai Docker seperti contoh di atas, biarkan saja. Kalau memakai Postgres.app: `postgresql://NAMA_USER_MAC@localhost:5432/jismo` (nama user Mac Anda, tanpa kata sandi). |
| `SESSION_SECRET` | Teks acak yang panjang (minimal 32 karakter). Buat dengan perintah di bawah, lalu tempel hasilnya. |

Membuat teks acak:

```bash
openssl rand -base64 32
```

Baris lain boleh dibiarkan. Email sudah dimatikan (`MAIL_TRANSPORT=off`), jadi
link untuk anak langsung tampil di layar.

### Langkah 4: siapkan isi database

Buat tabel-tabelnya:

```bash
npm run db:migrate
```

Isi data awal (mata pelajaran, kelas, dan soal contoh untuk mencoba):

```bash
npm run db:seed
```

### Langkah 5: buat akun admin

Ganti email dan nama dengan milik Anda. Anda akan diminta mengetik kata sandi
(tidak terlihat saat diketik).

```bash
npm run admin:create -- --email admin@contoh.com --first Nama --last Admin
```

Kata sandi minimal 8 karakter, dengan huruf besar, huruf kecil, dan angka.

### Langkah 6: jalankan aplikasi

```bash
npm run dev
```

Buka <http://localhost:3000> di browser. Untuk menghentikan, tekan `Ctrl+C` di
Terminal.

### Langkah 7: coba sebagai keluarga

1. Masuk dengan akun admin Anda (menu **Sign in**).
2. Buka **Sign-up codes**, klik **Make a sign-up code**, lalu salin link
   pendaftaran yang muncul.
3. Klik **Sign out**, buka link tadi, dan daftarkan akun orang tua. Anda
   langsung masuk.
4. Isi formulir **Invite a child**. Link untuk anak tampil di layar; buka di
   jendela browser pribadi (incognito) dan buat kata sandi anak.
5. Sebagai anak, coba **Practise Mathematics** dan **See mock exams**.
6. Kembali sebagai orang tua untuk melihat kemajuan anak.

### Kalau ada masalah

- **`npm run db:migrate` gagal tersambung**: pastikan PostgreSQL sedang
  berjalan (Postgres.app terbuka, atau kontainer Docker `jismo-db` menyala) dan
  `DATABASE_URL` di `.env` benar.
- **Muncul pesan tentang `SESSION_SECRET`**: isi baris itu di `.env` dengan
  teks acak minimal 32 karakter, lalu jalankan `npm run dev` lagi.
- **Lupa kata sandi admin**:

  ```bash
  npm run admin:reset-password -- --email admin@contoh.com
  ```

---

## Untuk pengembang

- Cara kerja tim dan aturan untuk siapa pun yang mengubah kode, termasuk AI:
  [AGENTS.md](AGENTS.md)
- Kondisi terkini yang sudah diperiksa:
  [project-management/CURRENT_STATUS.md](project-management/CURRENT_STATUS.md)
- Daftar tugas dan rencana: [project-management/TASKS.md](project-management/TASKS.md),
  [project-management/NEXT_STEPS.md](project-management/NEXT_STEPS.md)
- Menjalankan tes dan pemeriksaan lain:
  [docs/DEVELOPMENT_WORKFLOW.md](docs/DEVELOPMENT_WORKFLOW.md)
- Keputusan yang sudah diambil: [docs/DECISIONS/](docs/DECISIONS/README.md)
- Arah tampilan: [DESIGN.md](DESIGN.md)
- Keamanan dan privasi: [docs/SECURITY_AND_PRIVACY.md](docs/SECURITY_AND_PRIVACY.md)

Dibangun dengan Next.js, PostgreSQL, dan Docker Compose.

## Lisensi

Proyek pribadi. Semua hak dilindungi.
