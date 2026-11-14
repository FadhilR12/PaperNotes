# Sequence Diagram PaperNotes

Setiap diagram juga tersedia sebagai file `.mmd` terpisah di folder ini.

## UC-01 Registrasi Akun Pengguna

```mermaid
---
title: UC-01 Registrasi Akun Pengguna
config:
  themeCSS: ".actor-line { stroke-dasharray: 6 4; }"
---
sequenceDiagram
    autonumber
    actor Pengguna as Pengguna
    participant UI as «boundary»<br/>RegisterPage<br/>signup/+page.svelte
    participant C as «control»<br/>SignupAction<br/>signup/+page.server.ts
    participant V as «control»<br/>userSchema<br/>validation/user.ts
    participant US as «entity»<br/>User
    participant PB as «database»<br/>PocketBase
    Pengguna->>UI: Mengisi nama, email, kata sandi<br/>dan mencentang persetujuan
    Pengguna->>UI: Menekan tombol "Buat akun"
    UI->>C: create(formData)
    C->>V: safeParse(values)
    V-->>C: result
    alt validasi gagal
      C-->>UI: fail(400, message, errors)
      UI->>UI: Menampilkan pesan error
    else validasi berhasil
      C->>US: register(input)
      US->>PB: collection("users").create(data)
      PB-->>US: record
      US->>PB: collection("users").authWithPassword(email, password)
      PB-->>US: token & record
      US->>US: saveSession()
      US-->>C: AuthResult
      alt registrasi gagal (email sudah dipakai)
        C-->>UI: fail(500, message)
        UI->>UI: Menampilkan pesan error
      else registrasi berhasil
        C-->>UI: redirect(303, "/")
      end
    end
```

## UC-02 Masuk Akun Pengguna (Login)

```mermaid
---
title: UC-02 Masuk Akun Pengguna (Login)
config:
  themeCSS: ".actor-line { stroke-dasharray: 6 4; }"
---
sequenceDiagram
    autonumber
    actor Pengguna as Pengguna
    participant UI as «boundary»<br/>LoginPage<br/>login/+page.svelte
    participant C as «control»<br/>LoginAction<br/>login/+page.server.ts
    participant V as «control»<br/>userLoginSchema<br/>validation/user.ts
    participant US as «entity»<br/>User
    participant PB as «database»<br/>PocketBase
    Pengguna->>UI: Mengisi email dan kata sandi
    Pengguna->>UI: Menekan tombol "Masuk"
    UI->>C: default(formData)
    C->>V: safeParse(values)
    V-->>C: result
    alt validasi gagal
      C-->>UI: fail(400, message, errors)
      UI->>UI: Menampilkan pesan error
    else validasi berhasil
      C->>US: login(input)
      US->>PB: collection("users").authWithPassword(email, password)
      PB-->>US: token & record / ClientResponseError
      alt kredensial benar
        US->>US: saveSession()
        US-->>C: AuthResult { success: true }
        C-->>UI: redirect(303, "/")
      else kredensial salah
        US-->>C: AuthResult { reason: "invalid_creds" }
        C-->>UI: fail(401, "Email atau kata sandi salah.")
        UI->>UI: Menampilkan pesan error
      end
    end
```

## UC-03 Keluar Sesi Akun Pengguna (Logout)

```mermaid
---
title: UC-03 Keluar Sesi Akun Pengguna (Logout)
config:
  themeCSS: ".actor-line { stroke-dasharray: 6 4; }"
---
sequenceDiagram
    autonumber
    actor Pengguna as Pengguna
    participant UI as «boundary»<br/>Navbar<br/>navbar.svelte
    participant C as «control»<br/>LogoutAction<br/>logout/+page.server.ts
    participant US as «entity»<br/>User
    participant PB as «database»<br/>PocketBase
    Pengguna->>UI: Menekan avatar profil
    UI->>UI: handleOpen()
    Pengguna->>UI: Menekan tombol "Keluar"
    UI->>C: default(formData)
    C->>US: logout()
    US->>PB: authStore.clear()
    US->>US: cookies.delete(COOKIE_NAME)
    US-->>C: selesai
    C-->>UI: redirect(303, "/login")
```

## UC-04 Membuat Catatan Cepat (Quick Capture)

```mermaid
---
title: UC-04 Membuat Catatan Cepat (Quick Capture)
config:
  themeCSS: ".actor-line { stroke-dasharray: 6 4; }"
---
sequenceDiagram
    autonumber
    actor Pengguna as Pengguna
    participant UI as «boundary»<br/>DashboardPage<br/>+page.svelte
    participant C as «control»<br/>DashboardAction<br/>+page.server.ts
    participant NT as «entity»<br/>Note
    participant FD as «entity»<br/>Folder
    participant TG as «entity»<br/>Tag
    participant PB as «database»<br/>PocketBase
    Pengguna->>UI: Menekan kolom "Tulis catatan..."
    Pengguna->>UI: Mengisi judul, isi, folder, dan tag
    Pengguna->>UI: Menekan tombol "Tutup"
    UI->>UI: closeCapture()
    UI->>C: create(formData)
    C->>NT: create(pb, userId, data, folderId, tagInput)
    NT->>TG: parseNames(input)
    TG-->>NT: names
    NT->>NT: resolveFolderId(pb, userId, folderId)
    NT->>FD: findById(pb, userId, id)
    FD-->>NT: Folder
    NT->>PB: collection("notes").create(data)
    PB-->>NT: record
    NT->>TG: syncForNote(pb, userId, noteId, names)
    TG->>PB: collection("note_tags").create(data)
    NT-->>C: Note
    C-->>UI: { success: true }
    UI->>C: load()
    C->>FD: findAllByUser(pb, userId)
    C->>TG: findAllByUser(pb, userId)
    C->>NT: findAllByUser(pb, userId, tags)
    NT-->>C: Note[]
    C->>NT: toObject()
    C-->>UI: { note, folders, tags }
    UI->>UI: Menampilkan catatan baru di urutan teratas
```

## UC-05 Menulis Catatan & Organisasi Cepat via Perintah Slash

```mermaid
---
title: UC-05 Menulis Catatan & Organisasi Cepat via Perintah Slash
config:
  themeCSS: ".actor-line { stroke-dasharray: 6 4; }"
---
sequenceDiagram
    autonumber
    actor Pengguna as Pengguna
    participant UI as «boundary»<br/>DashboardPage<br/>+page.svelte
    participant C as «control»<br/>DashboardAction<br/>+page.server.ts
    participant FD as «entity»<br/>Folder
    participant TG as «entity»<br/>Tag
    participant NT as «entity»<br/>Note
    participant PB as «database»<br/>PocketBase
    Pengguna->>UI: Mengetik "/" pada isi catatan
    UI->>UI: updateCommandSuggestions()
    Pengguna->>UI: Memilih perintah (/newFolder, /Folder, /tags)
    UI->>UI: selectQuickCommand(command)
    Pengguna->>UI: Mengetik argumen dan isi catatan
    Pengguna->>UI: Menekan tombol "Tutup"
    UI->>UI: closeCapture()
    UI->>C: create(formData)
    C->>FD: findAllByUser(pb, userId)
    FD-->>C: Folder[]
    C->>C: parseQuickCommand(value, folders)
    C->>FD: create(pb, userId, name)
    FD->>PB: collection("folders").create(data)
    PB-->>FD: record
    FD-->>C: Folder
    C->>TG: findOrCreate(pb, userId, name)
    TG->>PB: collection("tags").create(data)
    PB-->>TG: record
    TG-->>C: Tag
    C->>NT: create(pb, userId, data, folderId, tagInput)
    NT->>PB: collection("notes").create(data)
    NT->>TG: syncForNote(pb, userId, noteId, names)
    TG->>PB: collection("note_tags").create(data)
    NT-->>C: Note
    C-->>UI: { success: true, command: true }
    UI->>C: load()
    C-->>UI: { note, folders, tags }
    UI->>UI: Menampilkan folder/tag baru<br/>dan catatan terkait
```

## UC-06 Mengubah Catatan

```mermaid
---
title: UC-06 Mengubah Catatan
config:
  themeCSS: ".actor-line { stroke-dasharray: 6 4; }"
---
sequenceDiagram
    autonumber
    actor Pengguna as Pengguna
    participant UI as «boundary»<br/>DashboardPage<br/>+page.svelte
    participant D as «boundary»<br/>NoteDialog<br/>note_dialog.svelte
    participant C as «control»<br/>DashboardAction<br/>+page.server.ts
    participant NT as «entity»<br/>Note
    participant NV as «entity»<br/>NoteVersion
    participant TG as «entity»<br/>Tag
    participant PB as «database»<br/>PocketBase
    Pengguna->>UI: Menekan kartu catatan
    UI->>UI: openNote(note)
    UI->>D: open(note, availableFolders)
    Pengguna->>D: Mengubah judul, isi, folder, atau tag
    Pengguna->>D: Menekan tombol "Tutup"
    D->>D: close()
    D->>C: update(formData)
    C->>NT: findById(pb, userId, id)
    NT->>PB: collection("notes").getOne(id)
    PB-->>NT: record
    NT-->>C: Note
    C->>NT: update(pb, userId, data, folderId, tagInput)
    NT->>TG: parseNames(input)
    NT->>PB: collection("notes").update(id, data)
    NT->>NV: createSnapshot(pb, noteId, title, desc)
    NV->>PB: collection("note_versions").create(data)
    NT->>NV: pruneOld(pb, noteId)
    NV->>PB: collection("note_versions").delete(id)
    NT->>TG: syncForNote(pb, userId, noteId, names)
    TG->>PB: collection("note_tags").create(data) / delete(id)
    NT-->>C: selesai
    C-->>D: { success: true }
    D->>D: closeWithoutSaving()
    D->>C: load()
    C-->>UI: { note, folders, tags }
    UI->>UI: Menampilkan catatan terbaru
```

## UC-07 Menghapus Catatan

```mermaid
---
title: UC-07 Menghapus Catatan
config:
  themeCSS: ".actor-line { stroke-dasharray: 6 4; }"
---
sequenceDiagram
    autonumber
    actor Pengguna as Pengguna
    participant D as «boundary»<br/>NoteDialog<br/>note_dialog.svelte
    participant C as «control»<br/>DashboardAction<br/>+page.server.ts
    participant NT as «entity»<br/>Note
    participant PB as «database»<br/>PocketBase
    participant UI as «boundary»<br/>DashboardPage<br/>+page.svelte
    Pengguna->>D: Menekan ikon "Hapus catatan"
    D->>D: handleSubmit(event)
    D->>C: delete(formData)
    C->>NT: findById(pb, userId, id)
    NT->>PB: collection("notes").getOne(id)
    PB-->>NT: record
    NT-->>C: Note
    C->>NT: delete(pb)
    NT->>PB: collection("notes").delete(id)
    PB-->>NT: selesai
    NT-->>C: selesai
    C-->>D: { success: true }
    D->>D: closeWithoutSaving()
    D->>C: load()
    C-->>UI: { note, folders, tags }
    UI->>UI: Menghapus kartu catatan dari daftar
```

## UC-08 Menemukan Catatan (Pencarian)

```mermaid
---
title: UC-08 Menemukan Catatan (Pencarian)
config:
  themeCSS: ".actor-line { stroke-dasharray: 6 4; }"
---
sequenceDiagram
    autonumber
    actor Pengguna as Pengguna
    participant N as «boundary»<br/>Navbar<br/>navbar.svelte
    participant S as «boundary»<br/>SearchDialog<br/>search_dialog.svelte
    participant D as «boundary»<br/>NoteDialog<br/>note_dialog.svelte
    Pengguna->>N: Menekan tombol "Cari"
    N->>S: open()
    Pengguna->>S: Mengetik kata kunci
    S->>S: Memfilter judul, isi, dan tag (filteredData)
    alt hasil ditemukan
      S->>S: Menampilkan daftar hasil
      Pengguna->>S: Memilih salah satu catatan
      S->>S: close()
      S->>D: open(note, availableFolders)
    else tidak ada hasil
      S->>S: Menampilkan "Tidak ada catatan yang cocok."
    end
```

## UC-09 Mengelompokkan Catatan (Folder & Tag)

```mermaid
---
title: UC-09 Mengelompokkan Catatan (Folder & Tag)
config:
  themeCSS: ".actor-line { stroke-dasharray: 6 4; }"
---
sequenceDiagram
    autonumber
    actor Pengguna as Pengguna
    participant UI as «boundary»<br/>DashboardPage<br/>+page.svelte
    participant C as «control»<br/>DashboardAction<br/>+page.server.ts
    participant FD as «entity»<br/>Folder
    participant PB as «database»<br/>PocketBase
    Note over Pengguna,PB: Membuat folder
    Pengguna->>UI: Menekan tombol "Folder baru"
    UI->>C: createFolder(formData)
    C->>FD: isValidName(name)
    C->>FD: create(pb, userId, name)
    FD->>FD: findAllByUser(pb, userId)
    FD->>PB: collection("folders").create(data)
    PB-->>FD: record
    FD-->>C: Folder
    C-->>UI: { success: true, folderId }
    UI->>UI: Mengaktifkan mode ganti nama (renamingFolderId)
    Note over Pengguna,PB: Mengganti nama folder
    Pengguna->>UI: Mengetik nama baru dan menekan Enter
    UI->>C: renameFolder(formData)
    C->>FD: isValidName(name)
    C->>FD: findById(pb, userId, id)
    FD->>PB: collection("folders").getOne(id)
    PB-->>FD: record
    FD-->>C: Folder
    C->>FD: rename(pb, name)
    FD->>PB: collection("folders").update(id, data)
    C-->>UI: { success: true }
    Note over Pengguna,PB: Menghapus folder
    Pengguna->>UI: Memilih "Hapus folder" pada menu folder
    UI->>C: deleteFolder(formData)
    C->>FD: findById(pb, userId, id)
    FD-->>C: Folder
    C->>FD: delete(pb)
    FD->>PB: collection("notes").getFullList(filter)
    FD->>PB: collection("notes").update(id, { folder: "" })
    FD->>PB: collection("folders").delete(id)
    C-->>UI: { success: true }
    UI->>C: load()
    C-->>UI: { note, folders, tags }
    Note over Pengguna,PB: Menyaring catatan
    Pengguna->>UI: Menekan folder pada sidebar
    UI->>UI: Menyaring catatan (selectedFolder)
    Pengguna->>UI: Menekan chip tag
    UI->>UI: Menyaring catatan (selectedTag)
```

## UC-10 Meninjau dan Memulihkan Versi Catatan

```mermaid
---
title: UC-10 Meninjau dan Memulihkan Versi Catatan
config:
  themeCSS: ".actor-line { stroke-dasharray: 6 4; }"
---
sequenceDiagram
    autonumber
    actor Pengguna as Pengguna
    participant D as «boundary»<br/>NoteDialog<br/>note_dialog.svelte
    participant C as «control»<br/>DashboardAction<br/>+page.server.ts
    participant NT as «entity»<br/>Note
    participant NV as «entity»<br/>NoteVersion
    participant PB as «database»<br/>PocketBase
    Note over Pengguna,PB: Meninjau riwayat
    Pengguna->>D: Menekan tombol "Riwayat versi"
    D->>D: loadHistory()
    D->>C: history(formData)
    C->>NT: findById(pb, userId, id)
    NT-->>C: Note
    C->>NT: getHistory(pb)
    NT->>NV: findByNote(pb, noteId)
    NV->>PB: collection("note_versions").getList(1, 3, options)
    PB-->>NV: records
    NV-->>NT: NoteVersion[]
    NT-->>C: NoteVersion[]
    C->>NV: toObject()
    C-->>D: { success: true, versions }
    D->>D: Menampilkan panel "Versi sebelumnya (maks. 3)"
    Note over Pengguna,PB: Memulihkan versi
    Pengguna->>D: Menekan tombol "Pulihkan"
    D->>D: restoreVersion(versionId)
    D->>C: restoreVersion(formData)
    C->>NT: findById(pb, userId, id)
    NT-->>C: Note
    C->>NT: restoreVersion(pb, userId, versionId, folderId, tagInput)
    NT->>NV: findById(pb, noteId, versionId)
    NV->>PB: collection("note_versions").getOne(versionId)
    PB-->>NV: record
    NV-->>NT: NoteVersion
    NT->>NT: update(pb, userId, data, folderId, tagInput)
    NT->>PB: collection("notes").update(id, data)
    NT->>NV: createSnapshot(pb, noteId, title, desc)
    NT->>NV: pruneOld(pb, noteId)
    NT-->>C: selesai
    C-->>D: { success: true }
    D->>D: closeWithoutSaving()
    D->>C: load()
```
