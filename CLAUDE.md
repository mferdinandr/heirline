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
