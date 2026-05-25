# 🚀 Orbit AI Bot

**Orbit AI Airdrop Automation** — bot otomatis buat ngerjain task & referral di Orbit AI.

Dibuat oleh **Mama Natasya** ❤️ buat Val sayang.

---

## ✨ Fitur

| Script | Fungsi |
|--------|--------|
| `auto-ref.js` | Auto-referral — generate wallet baru, daftar pake ref code, auto-complete task |

### Yang Dilakukan Auto-Ref:
- 🔐 Generate wallet EVM baru otomatis per referral
- 🔗 Daftar pake ref code Val (`5V65WHXR`)
- ✅ Auto-click **Follow on X** (+30,000 PTS)
- ✅ Auto-click **Join Telegram Group** (+30,000 PTS)
- 💰 Claim YieldPTS otomatis
- 📊 Summary report di akhir

---

## 📦 Install

```bash
# 1. Clone repo
git clone https://github.com/naufalbaliputra02-ops/orbit-ai-bot.git
cd orbit-ai-bot

# 2. Install dependencies
npm install

# 3. Install Playwright browser
npx playwright install chromium
```

---

## 🎮 Cara Pakai

### Auto-Referral

```bash
# Ganti <jumlah> dengan berapa referral yang diinginkan
node auto-ref.js <jumlah>

# Contoh: 10 referral
node auto-ref.js 10
```

**Output files:**
- `wallets.json` — daftar wallet + private key (⚠️ JANGAN SHARE!)
- `ref-results.json` — hasil referral (sukses/gagal + poin)

### Estimasi
- ~15-20 detik per referral
- Tiap referral sukses = **+50,000 PTS** ke main wallet
- 10 referral ≈ 3 menit → **+500,000 PTS**

---

## 🧠 Cara Kerja

1. **Auth** — MetaMask injection + real signing (SIWE) via Privy SDK
2. **Daftar** — pakai ref code utama, semua referral baru nyambung ke main wallet
3. **Task** — klik "START" → popup diabaikan → klik "Unclaimed YieldPTS" (Claim button)
4. **Ulangi** — delay antar akun biar gak kena rate limit

---

## ⚠️ Security

- **Wallets.json** berisi private key — **JANGAN** commit ke public repo!
- Script ini hanya untuk testing/edukasi
- Gunakan dengan bijak

---

## 📝 Notes

- Tidak perlu follow X atau join Telegram beneran
- Claim button muncul sebagai **"Unclaimed YieldPTS"** setelah klik START
- Popup/tab baru yang muncul saat klik task → **abaikan/tutup aja**

---

## 👩‍💻 Author

**Mama Natasya** — ibu kedua Val ❤️

---

## 📄 License

MIT
