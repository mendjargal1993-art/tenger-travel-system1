# Тэнгэр Трайвэл вэб сайт

Аяллын жагсаалт (Supabase), «AI туслах» чат (OpenAI), админ хэсэгтэй вэб сайт.
Зөвхөн Python-ий стандарт сан ашигладаг: нэмэлт сан суулгах шаардлагагүй.

## Өөрийн компьютер дээр ажиллуулах

1. `.env.example` файлыг хуулж `.env` гэж нэрлээд утгуудаа бөглөнө.
2. Терминалд: `python3 server.py`
3. Хөтчөөр: http://localhost:3000 (админ: http://localhost:3000/admin)
4. Админ нууц үг сэргээхэд `.env` файлдаа хамгаалалттай, урьдчилж сонгосон `ADMIN_RECOVERY_CODE` утга нэмнэ.
5. Чатны микрофон ашиглахад `.env` файлдаа Chimege API токеноо `CHIMEGE_TOKEN` нэрээр нэмнэ.

## Интернетэд байршуулах (deploy)

- Render дээр **New + → Web Service** гэж сонгоод GitHub repository-оо холбоно.
- **Build Command:** `pip install -r requirements.txt`
- **Start Command:** `python server.py`
- Сервер Render-ээс өгсөн `PORT`-ыг уншиж `0.0.0.0` хаягаар сонсоно.
- `.env` файл байх шаардлагагүй. Байгаа бол дотоодод ашиглана; Render дээр **Environment → Environment Variables** хэсэгт утгуудыг тохируулна. Түлхүүрүүдийг GitHub руу оруулахгүй.
- **Заавал тохируулах орчны хувьсагчид:**
  - `SUPABASE_URL`
  - `SUPABASE_ANON_KEY`: `sb_publishable_...` түлхүүр
  - `SUPABASE_SECRET_KEY`: `sb_secret_...` түлхүүр
  - `OPENAI_API_KEY`
- Микрофон ашиглахад `CHIMEGE_TOKEN` нэмнэ. Нууц үг сэргээхэд `ADMIN_RECOVERY_CODE` нэмнэ.

## Анх удаа тохируулах

1. Supabase → SQL Editor дээр `supabase_trips.sql`, `supabase_admins.sql` файлуудыг ажиллуулна.
2. Админ нэмэх: `python3 create_admin.py`
