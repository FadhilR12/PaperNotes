# PaperNotes

## Menjalankan secara lokal

Pastikan Node.js dan npm sudah terpasang. Buka dua terminal di folder project.

1. Di terminal pertama, jalankan PocketBase:

   ```powershell
   cd pb
   .\pocketbase.exe serve (windows)
   .\pocketbase serve (mac)
   ```

2. Di terminal kedua, install dependency (cukup sekali), lalu jalankan aplikasi:

   ```powershell
   npm install
   npm run dev
   ```

3. Buka aplikasi di [http://localhost:5173](http://localhost:5173). Biarkan kedua terminal tetap berjalan.

4. email tester: test@example.com, pass tester: test12345678

5. email pocketbase: admin@example.com, pass tester: admin123
