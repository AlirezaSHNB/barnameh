# فهرست کامل کامندهای «برنامه» (Barnameh Commands Cheat Sheet)

همه دستورها را از داخل پوشه پروژه اجرا کن:
```bash
cd /home/alireza-algo/Personal/Routine/app
```

---

## ۱. اجرا و بیلد نسخه وب (Docker)

```bash
# بیلد مجدد + اجرای تست‌ها + بالا آوردن روی پورت 8088
docker compose up -d --build routine-app

# مشاهده لاگ کانتینر وب
docker compose logs -f routine-app

# متوقف کردن کانتینر وب
docker compose down

# اجرای حالت توسعه (Hot Reload روی http://localhost:5173)
docker compose --profile dev up routine-dev
```

---

## ۲. اجرای تست‌های واحد (بدون نصب Node روی سیستم)

```bash
docker compose --profile dev run --rm routine-dev npm run test
```

---

## ۳. ساخت فایل APK اندروید (تک‌دستوری داخل Docker)

```bash
# ساخت APK جدید (تست + بیلد وب + Capacitor Sync + Gradle)
./build-apk.sh

# خروجی همیشه اینجاست:
ls -lh dist-apk/barnameh-debug.apk
```

اگر خواستی APK را مستقیم با کابل USB روی گوشی نصب کنی (در صورت نصب بودن `adb`):
```bash
adb install -r dist-apk/barnameh-debug.apk
```

---

## ۴. کار با Git و GitHub (پوش و ساخت ریلیز خودکار APK)

### اتصال اولیه به مخزن GitHub (یک بار)
```bash
git remote add origin https://github.com/<USERNAME>/barnameh.git
git branch -M main
git push -u origin main
```

### ارسال تغییرات جدید به GitHub
```bash
git add .
git commit -m "توضیح کوتاه تغییر"
git push
```
> بعد از هر `git push` به `main`، در صفحه GitHub وارد تب **Actions** شو، روی آخرین اجرا کلیک کن و از پایین صفحه فایل **`barnameh-android-apk`** را دانلود کن.

### ساخت نسخه جدید (Release) با لینک دانلود مستقیم APK
```bash
git tag v1.0.1
git push origin v1.0.1
```
> حدود ۳–۴ دقیقه بعد در بخش **Releases** گیت‌هاب، نسخه `v1.0.1` همراه با فایل آماده نصب `barnameh-debug.apk` منتشر می‌شود!

---

## ۵. فعال‌سازی APK امضاشده (Signed Release APK — اختیاری)

اگر خواستی GitHub Actions نسخه امضاشده (`barnameh-release.apk`) هم بسازد:
1. یک بار این دستور را روی سیستم بزن تا کلید امضا ساخته شود:
   ```bash
   keytool -genkey -v -keystore barnameh-release.keystore -alias barnameh -keyalg RSA -keysize 2048 -validity 10000
   base64 -w 0 barnameh-release.keystore > keystore.b64
   ```
2. در گیت‌هاب برو به **Settings -> Secrets and variables -> Actions -> New repository secret** و این ۴ مورد را اضافه کن:
   - `ANDROID_KEYSTORE_BASE64` (محتوای فایل `keystore.b64`)
   - `ANDROID_KEYSTORE_PASSWORD` (رمزی که موقع ساخت گذاشتی)
   - `ANDROID_KEY_ALIAS` (`barnameh`)
   - `ANDROID_KEY_PASSWORD` (رمز کلید)
3. فایل `barnameh-release.keystore` را جای امنی نگه دار و هیچ‌وقت در Git کامیت نکن! از push بعدی فایل `barnameh-release.apk` هم خودکار ساخته می‌شود.
