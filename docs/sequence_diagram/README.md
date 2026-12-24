# Sequence Diagram PaperNotes

Sequence diagram classic: participant hanya `+page.server.ts` dan class model (`User`, `Note`, `Folder`, `Tag`, `NoteVersion`). Setiap label garis adalah nama fungsi yang ada di kode. PocketBase tidak digambar karena akses databasenya sudah berada di dalam method class. Setiap diagram juga tersedia sebagai file `.mmd` dan `.png` di folder ini.

## Legenda garis

| Garis | Arti | Dipakai untuk |
|---|---|---|
| Garis penuh, panah penuh | Pesan synchronous | Semua pemanggilan method. Setiap method model di-`await`, jadi pemanggil selalu menunggu hasilnya. |
| Garis putus-putus | Pesan balik (return) | Nilai yang dikembalikan method (`AuthResult`, `Note`, `Folder[]`, `NoteData[]`, …). |
| Panah ke diri sendiri | Self-call | Method di participant yang sama (action `+page.server.ts`, `resolveFolderId`, `saveSession`, …). |
| Blok `par` | Pemanggilan paralel | `Promise.all` di `load()`: `Folder.findAllByUser` dan `Tag.findAllByUser` berjalan bersamaan, tetapi tetap ditunggu. |

Pesan asynchronous (panah terbuka) tidak dipakai karena tidak ada pemanggilan yang dijalankan tanpa ditunggu hasilnya.

## UC-01 Registrasi Akun Pengguna

![UC-01 Registrasi Akun Pengguna](uc01_registrasi.png)

```mermaid
---
title: UC-01 Registrasi Akun Pengguna
config:
  themeCSS: ".actor-line { stroke-dasharray: 6 4; }"
---
sequenceDiagram
    autonumber
    participant PS as +page.server.ts
    participant US as User
    PS->>PS: create(request)
    PS->>US: register(input)
    alt data akun valid dan email belum dipakai
      US->>US: saveSession()
      US-->>PS: AuthResult { success: true }
    else email sudah dipakai / gagal
      US-->>PS: AuthResult { success: false, message }
    end
```

## UC-02 Masuk Akun Pengguna (Login)

![UC-02 Masuk Akun Pengguna (Login)](uc02_login.png)

```mermaid
---
title: UC-02 Masuk Akun Pengguna (Login)
config:
  themeCSS: ".actor-line { stroke-dasharray: 6 4; }"
---
sequenceDiagram
    autonumber
    participant PS as +page.server.ts
    participant US as User
    PS->>PS: default(request)
    PS->>US: login(input)
    alt email dan kata sandi benar
      US->>US: saveSession()
      US-->>PS: AuthResult { success: true }
    else kredensial salah
      US-->>PS: AuthResult { reason: "invalid_creds" }
    end
```

## UC-03 Keluar Sesi Akun Pengguna (Logout)

![UC-03 Keluar Sesi Akun Pengguna (Logout)](uc03_logout.png)

```mermaid
---
title: UC-03 Keluar Sesi Akun Pengguna (Logout)
config:
  themeCSS: ".actor-line { stroke-dasharray: 6 4; }"
---
sequenceDiagram
    autonumber
    participant PS as +page.server.ts
    participant US as User
    PS->>PS: default(request)
    PS->>US: logout()
    US-->>PS: void (sesi dihapus)
```

## UC-04 Membuat Catatan Cepat (Quick Capture)

![UC-04 Membuat Catatan Cepat (Quick Capture)](uc04_catatan_cepat.png)

```mermaid
---
title: UC-04 Membuat Catatan Cepat (Quick Capture)
config:
  themeCSS: ".actor-line { stroke-dasharray: 6 4; }"
---
sequenceDiagram
    autonumber
    participant PS as +page.server.ts
    participant NT as Note
    participant TG as Tag
    participant FD as Folder
    Note over PS: Prasyarat: pengguna sudah login
    PS->>PS: create(request)
    PS->>NT: create(pb, userId, data, folderId, tagInput)
    NT->>TG: parseNames(input)
    TG-->>NT: string[]
    NT->>NT: resolveFolderId(pb, userId, folderId)
    opt folder dipilih
      NT->>FD: findById(pb, userId, id)
      FD-->>NT: Folder
    end
    NT->>TG: syncForNote(pb, userId, noteId, names)
    TG-->>NT: void
    NT-->>PS: Note
    PS->>PS: load()
    par
      PS->>FD: findAllByUser(pb, userId)
      FD-->>PS: Folder[]
    and
      PS->>TG: findAllByUser(pb, userId)
      TG-->>PS: Tag[]
    end
    PS->>NT: findAllByUser(pb, userId, tags)
    NT->>TG: findByUserGroupedByNote(pb, userId, tags)
    TG-->>NT: Map
    NT-->>PS: Note[]
    PS->>NT: toObject()
    NT-->>PS: NoteData[]
    PS->>FD: toObject()
    FD-->>PS: FolderData[]
    PS->>TG: toObject()
    TG-->>PS: TagData[]
```

## UC-05 Menulis Catatan & Organisasi Cepat via Perintah Slash

![UC-05 Menulis Catatan & Organisasi Cepat via Perintah Slash](uc05_perintah_slash.png)

```mermaid
---
title: UC-05 Menulis Catatan & Organisasi Cepat via Perintah Slash
config:
  themeCSS: ".actor-line { stroke-dasharray: 6 4; }"
---
sequenceDiagram
    autonumber
    participant PS as +page.server.ts
    participant FD as Folder
    participant TG as Tag
    participant NT as Note
    Note over PS: Prasyarat: pengguna sudah login
    PS->>PS: create(request)
    opt perintah /Folder
      PS->>FD: findAllByUser(pb, userId)
      FD-->>PS: Folder[]
    end
    PS->>PS: parseQuickCommand(value, folders)
    opt perintah /newFolder
      PS->>FD: create(pb, userId, name)
      FD-->>PS: Folder
    end
    opt perintah /tags
      PS->>TG: findOrCreate(pb, userId, name)
      TG-->>PS: Tag
    end
    opt ada isi catatan setelah perintah
      PS->>NT: create(pb, userId, data, folderId, tagInput)
      NT->>TG: parseNames(input)
      TG-->>NT: string[]
      NT->>NT: resolveFolderId(pb, userId, folderId)
      NT->>TG: syncForNote(pb, userId, noteId, names)
    TG-->>NT: void
      NT-->>PS: Note
    end
    PS->>PS: load()
    par
      PS->>FD: findAllByUser(pb, userId)
      FD-->>PS: Folder[]
    and
      PS->>TG: findAllByUser(pb, userId)
      TG-->>PS: Tag[]
    end
    PS->>NT: findAllByUser(pb, userId, tags)
    NT->>TG: findByUserGroupedByNote(pb, userId, tags)
    TG-->>NT: Map
    NT-->>PS: Note[]
    PS->>NT: toObject()
    NT-->>PS: NoteData[]
    PS->>FD: toObject()
    FD-->>PS: FolderData[]
    PS->>TG: toObject()
    TG-->>PS: TagData[]
```

## UC-06 Mengubah Catatan

![UC-06 Mengubah Catatan](uc06_ubah_catatan.png)

```mermaid
---
title: UC-06 Mengubah Catatan
config:
  themeCSS: ".actor-line { stroke-dasharray: 6 4; }"
---
sequenceDiagram
    autonumber
    participant PS as +page.server.ts
    participant NT as Note
    participant NV as NoteVersion
    participant TG as Tag
    participant FD as Folder
    Note over PS: Prasyarat: pengguna sudah login
    PS->>PS: update(request)
    PS->>NT: findById(pb, userId, id)
    NT-->>PS: Note
    PS->>NT: update(pb, userId, data, folderId, tagInput)
    NT->>TG: parseNames(input)
    TG-->>NT: string[]
    NT->>NT: resolveFolderId(pb, userId, folderId)
    opt folder dipilih
      NT->>FD: findById(pb, userId, id)
      FD-->>NT: Folder
    end
    opt judul atau isi berubah
      NT->>NV: createSnapshot(pb, noteId, title, desc)
      NV-->>NT: NoteVersion
      NT->>NV: pruneOld(pb, noteId)
      NV-->>NT: void
    end
    NT->>TG: syncForNote(pb, userId, noteId, names)
    opt ada tag yang dilepas
      TG->>TG: deleteIfUnused(pb)
    end
    TG-->>NT: void
    NT-->>PS: void
    PS->>PS: load()
    par
      PS->>FD: findAllByUser(pb, userId)
      FD-->>PS: Folder[]
    and
      PS->>TG: findAllByUser(pb, userId)
      TG-->>PS: Tag[]
    end
    PS->>NT: findAllByUser(pb, userId, tags)
    NT->>TG: findByUserGroupedByNote(pb, userId, tags)
    TG-->>NT: Map
    NT-->>PS: Note[]
    PS->>NT: toObject()
    NT-->>PS: NoteData[]
    PS->>FD: toObject()
    FD-->>PS: FolderData[]
    PS->>TG: toObject()
    TG-->>PS: TagData[]
```

## UC-07 Menghapus Catatan

![UC-07 Menghapus Catatan](uc07_hapus_catatan.png)

```mermaid
---
title: UC-07 Menghapus Catatan
config:
  themeCSS: ".actor-line { stroke-dasharray: 6 4; }"
---
sequenceDiagram
    autonumber
    participant PS as +page.server.ts
    participant NT as Note
    participant FD as Folder
    participant TG as Tag
    Note over PS: Prasyarat: pengguna sudah login
    PS->>PS: delete(request)
    PS->>NT: findById(pb, userId, id)
    NT-->>PS: Note
    PS->>NT: delete(pb)
    NT-->>PS: void
    PS->>PS: load()
    par
      PS->>FD: findAllByUser(pb, userId)
      FD-->>PS: Folder[]
    and
      PS->>TG: findAllByUser(pb, userId)
      TG-->>PS: Tag[]
    end
    PS->>NT: findAllByUser(pb, userId, tags)
    NT->>TG: findByUserGroupedByNote(pb, userId, tags)
    TG-->>NT: Map
    NT-->>PS: Note[]
    PS->>NT: toObject()
    NT-->>PS: NoteData[]
    PS->>FD: toObject()
    FD-->>PS: FolderData[]
    PS->>TG: toObject()
    TG-->>PS: TagData[]
```

## UC-08 Menemukan Catatan (Pencarian)

![UC-08 Menemukan Catatan (Pencarian)](uc08_cari_catatan.png)

```mermaid
---
title: UC-08 Menemukan Catatan (Pencarian)
config:
  themeCSS: ".actor-line { stroke-dasharray: 6 4; }"
---
sequenceDiagram
    autonumber
    participant PS as +page.server.ts
    participant FD as Folder
    participant TG as Tag
    participant NT as Note
    Note over PS: Prasyarat: pengguna sudah login
    PS->>PS: load()
    par
      PS->>FD: findAllByUser(pb, userId)
      FD-->>PS: Folder[]
    and
      PS->>TG: findAllByUser(pb, userId)
      TG-->>PS: Tag[]
    end
    PS->>NT: findAllByUser(pb, userId, tags)
    NT->>TG: findByUserGroupedByNote(pb, userId, tags)
    TG-->>NT: Map
    NT-->>PS: Note[]
    PS->>NT: toObject()
    NT-->>PS: NoteData[]
    PS->>FD: toObject()
    FD-->>PS: FolderData[]
    PS->>TG: toObject()
    TG-->>PS: TagData[]
    Note over PS,NT: Kata kunci dicocokkan dengan judul, isi, dan tag<br/>dari NoteData[] di atas (penyaringan di sisi klien)
```

## UC-09 Mengelompokkan Catatan (Folder & Tag)

![UC-09 Mengelompokkan Catatan (Folder & Tag)](uc09_kelompokkan_catatan.png)

```mermaid
---
title: UC-09 Mengelompokkan Catatan (Folder & Tag)
config:
  themeCSS: ".actor-line { stroke-dasharray: 6 4; }"
---
sequenceDiagram
    autonumber
    participant PS as +page.server.ts
    participant FD as Folder
    participant TG as Tag
    participant NT as Note
    Note over PS: Prasyarat: pengguna sudah login
    rect rgb(245, 245, 245)
    Note over PS,NT: Membuat folder
    PS->>PS: createFolder(request)
    PS->>FD: isValidName(name)
    FD-->>PS: boolean
    PS->>FD: create(pb, userId, name)
    FD->>FD: findAllByUser(pb, userId)
    FD-->>PS: Folder
    end
    rect rgb(245, 245, 245)
    Note over PS,NT: Mengganti nama folder
    PS->>PS: renameFolder(request)
    PS->>FD: isValidName(name)
    FD-->>PS: boolean
    PS->>FD: findById(pb, userId, id)
    FD-->>PS: Folder
    PS->>FD: rename(pb, name)
    FD-->>PS: void
    end
    rect rgb(245, 245, 245)
    Note over PS,NT: Menghapus folder (catatan di dalamnya dilepas dari folder)
    PS->>PS: deleteFolder(request)
    PS->>FD: findById(pb, userId, id)
    FD-->>PS: Folder
    PS->>FD: delete(pb)
    FD-->>PS: void
    end
    Note over PS,NT: Memuat data untuk menyaring catatan per folder dan tag
    PS->>PS: load()
    par
      PS->>FD: findAllByUser(pb, userId)
      FD-->>PS: Folder[]
    and
      PS->>TG: findAllByUser(pb, userId)
      TG-->>PS: Tag[]
    end
    PS->>NT: findAllByUser(pb, userId, tags)
    NT->>TG: findByUserGroupedByNote(pb, userId, tags)
    TG-->>NT: Map
    NT-->>PS: Note[]
    PS->>NT: toObject()
    NT-->>PS: NoteData[]
    PS->>FD: toObject()
    FD-->>PS: FolderData[]
    PS->>TG: toObject()
    TG-->>PS: TagData[]
```

## UC-10 Meninjau dan Memulihkan Versi Catatan

![UC-10 Meninjau dan Memulihkan Versi Catatan](uc10_riwayat_versi.png)

```mermaid
---
title: UC-10 Meninjau dan Memulihkan Versi Catatan
config:
  themeCSS: ".actor-line { stroke-dasharray: 6 4; }"
---
sequenceDiagram
    autonumber
    participant PS as +page.server.ts
    participant NT as Note
    participant NV as NoteVersion
    participant TG as Tag
    participant FD as Folder
    Note over PS: Prasyarat: pengguna sudah login
    rect rgb(245, 245, 245)
    Note over PS,FD: Meninjau riwayat versi
    PS->>PS: history(request)
    PS->>NT: findById(pb, userId, id)
    NT-->>PS: Note
    PS->>NT: getHistory(pb)
    NT->>NV: findByNote(pb, noteId)
    NV-->>NT: NoteVersion[] (maks. 3)
    NT-->>PS: NoteVersion[]
    PS->>NV: toObject()
    NV-->>PS: NoteVersionData[]
    end
    rect rgb(245, 245, 245)
    Note over PS,FD: Memulihkan versi
    PS->>PS: restoreVersion(request)
    PS->>NT: findById(pb, userId, id)
    NT-->>PS: Note
    PS->>NT: restoreVersion(pb, userId, versionId, folderId, tagInput)
    NT->>NV: findById(pb, noteId, versionId)
    NV-->>NT: NoteVersion
    NT->>NT: update(pb, userId, data, folderId, tagInput)
    NT->>TG: parseNames(input)
    TG-->>NT: string[]
    NT->>NT: resolveFolderId(pb, userId, folderId)
    opt judul atau isi berbeda dari versi saat ini
      NT->>NV: createSnapshot(pb, noteId, title, desc)
      NV-->>NT: NoteVersion
      NT->>NV: pruneOld(pb, noteId)
      NV-->>NT: void
    end
    NT->>TG: syncForNote(pb, userId, noteId, names)
    TG-->>NT: void
    NT-->>PS: void
    end
    PS->>PS: load()
    par
      PS->>FD: findAllByUser(pb, userId)
      FD-->>PS: Folder[]
    and
      PS->>TG: findAllByUser(pb, userId)
      TG-->>PS: Tag[]
    end
    PS->>NT: findAllByUser(pb, userId, tags)
    NT->>TG: findByUserGroupedByNote(pb, userId, tags)
    TG-->>NT: Map
    NT-->>PS: Note[]
    PS->>NT: toObject()
    NT-->>PS: NoteData[]
    PS->>FD: toObject()
    FD-->>PS: FolderData[]
    PS->>TG: toObject()
    TG-->>PS: TagData[]
```
