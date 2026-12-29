EVERMEMORY — AUTHENTICATION UPDATE

Isi ZIP ini adalah paket pembaruan (patch), bukan salinan penuh repository.

CARA MEMASANG
1. Extract ZIP ini ke root repository photoboothvirtual.
2. Izinkan file dengan nama sama untuk ditimpa.
3. Pastikan struktur folder src/... tetap sama.
4. Commit dan push semua file ke branch main.
5. Tunggu deployment Vercel selesai.

FILE YANG DITAMBAHKAN:
- src/components/password-input.tsx
- src/app/check-email/page.tsx
- src/app/forgot-password/page.tsx
- src/app/update-password/page.tsx

FILE YANG DITIMPA:
- src/app/login/page.tsx
- src/app/register/page.tsx
- src/app/auth-actions.ts
- src/app/auth/callback/route.ts

PENGATURAN SUPABASE
Authentication > URL Configuration:
- Site URL: https://photoboothvirtual-phi.vercel.app
- Redirect URL: https://photoboothvirtual-phi.vercel.app/auth/callback

Jika memakai domain lain, tambahkan domain tersebut ke daftar Redirect URLs.
Pastikan NEXT_PUBLIC_APP_URL di Vercel sama dengan URL aplikasi.

CATATAN
- Tidak ada migration SQL.
- Paket ini memakai struktur komponen Brand dan class CSS auth yang sudah ada di project.
- Setelah deploy, uji register, konfirmasi email, login, forgot password, dan reset password.
- Ini belum dianggap production-ready sampai seluruh alur diuji pada deployment Supabase/Vercel.
