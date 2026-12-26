@AGENTS.md

## Cara bertanya

Setiap ada pertanyaan ke pemilik proyek, gunakan tool `AskUserQuestion` (pilihan ganda / MCQ), bukan teks bebas.
- Letakkan opsi rekomendasi di urutan pertama dan beri label "(Recommended)".
- Beri deskripsi singkat tiap opsi: dampak dan trade-off-nya.
- Tulis pertanyaan agar berdiri sendiri (jangan bergantung pada teks sebelumnya).

## Commit dan push

Commit dan push secara modular dan cukup sering (diminta pemilik proyek; ini menggantikan aturan lama "jangan push").
- Satu fitur kecil yang sudah utuh dan hijau (`make verify`) = satu commit, lalu langsung `git push`.
- Pada OpenSpec: commit di akhir tiap grup tugas yang selesai, minimal satu commit per change; jangan menumpuk banyak change dalam satu commit.
- Format pesan: `type(scope): short english sentence` (imperative, lowercase, tanpa titik). Jangan tambahkan `Co-Authored-By` atau atribusi Claude.
- Jangan commit rahasia (`.env`, seed, kunci). Jangan push jika `make verify` merah.

## Goal aktif

Jalankan seluruh OpenSpec (`c01`..`c21` di `openspec/ROADMAP.md`) secara berurutan sampai semua tugas tercentang, `make verify` hijau, dan `openspec validate --all --strict` lolos.
- Kerjakan satu change per putaran: apply -> regression gate -> commit modular -> push -> change berikutnya.
- Keputusan otonom (dari pemilik proyek): jika ada instalasi atau pertanyaan lain, langsung pilih opsi rekomendasi tanpa bertanya, lalu catat pilihannya di ringkasan. Instalasi lokal (cargo/npm/brew/rustup) dan akun testnet sekali pakai boleh dilakukan.
- Tetap berhenti dan tanya (MCQ) hanya untuk hal yang tidak bisa diputuskan sendiri: butuh dana asli atau kunci mainnet, tindakan destruktif, atau spec bertentangan dengan source of truth.
- Jangan memangkas fitur karena waktu. Yang belum jalan ditulis "belum selesai" atau "mock" di README.
- Status terakhir: c01-c21 selesai kecuali siklus mainnet (c21 tugas 1.1-1.3, dilewati pemilik; butuh dana asli) (bukti testnet di docs/evidence.md; spike di docs/spikes/). Tool lokal: stellar CLI 30.0.1, spp 0.5.0 (disclaimer SPP diterima pemilik), akun testnet heirline-dev dan heirline-relayer. Berikutnya: siklus mainnet jika pemilik menyediakan akun mainnet; lalu arsipkan change.

## UI: make it simple

Untuk c16-c19 (web): UI sederhana dulu. Fungsi dan kejujuran lebih penting daripada tampilan.
- Satu halaman per peran (owner, heir, notary), HTML/CSS polos, tanpa library UI besar, tanpa animasi, tanpa desain kustom.
- Tetap wajib: label DEMO/MOCK/testnet, daftar batasan, lint kata terlarang, dan semua skenario spec.
- Polesan visual hanya jika semua change lain sudah selesai.
