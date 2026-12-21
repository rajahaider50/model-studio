# فیز 1 گائیڈ: موبائل سے GitHub پر ڈالنا اور ویب سائٹ لائیو کرنا

## ضروری باتیں
- زپ میں مکمل React پروجیکٹ ہے۔ کوڈ کی جانچ ہو چکی ہے: ٹائپ چیک، 9 ٹیسٹ اور production build پاس۔
- لیکن اصلی فون پر WebGL میں چلا کر نہیں دیکھا۔ پہلی بار چلانے پر کوئی بصری مسئلہ آ سکتا ہے۔ ایسا ہو تو اسکرین شاٹ Meta AI یا مجھے دکھائیں۔
- GitHub کے موبائل براؤزر میں فولڈر اپلوڈ نہیں ہوتے اور `.github` چھپا ہوا فولڈر ہے، اس لیے **Termux صرف git بھیجنے کے لیے** استعمال ہوگا (سرور کے لیے نہیں)۔

## مرحلہ 1: GitHub اکاؤنٹ اور خالی repo
1. github.com پر اکاؤنٹ بنائیں۔
2. New repository دبائیں۔ نام `model-studio` رکھیں، **Public** چنیں، README/gitignore **نہ** بنائیں۔
3. Settings → Developer settings → Personal access tokens → Tokens (classic) → Generate new token۔ Scopes میں `repo` اور `workflow` ٹِک کریں۔ ٹوکن کاپی کر کے محفوظ رکھیں (یہ پاس ورڈ کی جگہ استعمال ہوگا)۔

## مرحلہ 2: Termux میں کوڈ بھیجنا
زپ فائل Downloads میں رکھیں۔ Termux میں ایک ایک کمانڈ چلائیں:
```
termux-setup-storage
pkg update -y && pkg install -y git unzip
cd ~
unzip ~/storage/downloads/model-studio-phase1.zip
cd model-studio
git init -b main
git config user.name "YOUR_NAME"
git config user.email "YOUR_EMAIL"
git add .
git commit -m "Phase 1: GLB viewer"
git remote add origin https://github.com/YOUR_USERNAME/model-studio.git
git push -u origin main
```
Username مانگے تو GitHub یوزرنیم، Password کی جگہ **ٹوکن** ڈالیں۔

## مرحلہ 3: ویب سائٹ لائیو کرنا
1. repo میں Settings → Pages۔
2. Source میں **GitHub Actions** چنیں۔
3. repo کے Actions ٹیب میں "Deploy to GitHub Pages" کا سبز ہونا انتظار کریں (2 سے 4 منٹ)۔
4. لنک ہوگا: `https://YOUR_USERNAME.github.io/model-studio/`
5. لنک کھول کر **Try the demo** دبائیں۔ ایک گھومتا ہوا کیوب نظر آنا چاہیے اور Animation ٹیب میں Spin اور Bob ہونے چاہییں۔

اگر Actions سرخ ہو جائے تو سرخ رن کھول کر ایرر کا اسکرین شاٹ لیں۔

## مرحلہ 4: آگے کا کام
- ہر تبدیلی کے بعد: `git add . && git commit -m "کیا بدلا" && git push`، سائٹ خودبخود اپڈیٹ ہوگی۔
- کسی بھی AI کو نیا کام دینے سے پہلے اسے `docs/HANDOFF.md`، `docs/ROADMAP.md` اور `docs/FEATURES.md` پڑھوائیں۔

## Meta AI کو یہ پرامپٹ دیں (تصویر بنانے کے لیے)
> Full-body 3D game character reference, standing straight in an A-pose, facing the camera, arms slightly away from the body, plain white background, even soft lighting, no shadows, no props, clean sharp details, symmetrical.

پھر وہی کریکٹر الگ زاویوں (پیچھے، سائیڈ) کے لیے دوبارہ مانگیں۔ GLB بنانے کے لیے Hugging Face Space (Hunyuan3D یا TRELLIS) میں تصویر ڈالیں اور نتیجہ اپنی سائٹ میں کھولیں۔

---

# فیز 2 اپڈیٹ: کیا نیا ہے اور کیسے لگانا ہے

## نیا کیا ہے
- **ZIP یا بڑی فائل:** اب Open سے `.glb`، `.gltf`، یا پوری `.zip` کھلتی ہے۔ ZIP کے اندر ماڈل اور ٹیکسچر خودبخود ملتے ہیں۔ حد: ماڈل 600 MB، ZIP 1 GB۔
- **فل اسکرین:** ماڈل ویور کے اوپر دائیں کونے میں فل اسکرین بٹن ہے۔ اس سے کروم کی URL بار اور باقی سب چھپ جاتا ہے۔ اندر زوم +/−، ری سیٹ، آٹو روٹیٹ، اسکرین شاٹ اور لینڈ اسکیپ لاک کے بٹن ہیں۔ فل اسکرین میں اسکرین بند نہیں ہوتی۔
- **Effects ٹیب:** Bloom (چمک)، Wireframe، پارٹیکلز (Sparkles، Aura، Embers، Snow)، اور "Save look / Load look"۔
- **Materials ٹیب:** ہر میٹریل کا رنگ، emissive رنگ اور طاقت، roughness، metalness، opacity، اور ٹیکسچر تبدیل کرنا۔

## چمک (Glow) کیسے لگائیں
1. Effects میں Bloom آن کریں۔
2. Materials میں میٹریل چنیں، Emissive رنگ چنیں اور Glow power کو 1 سے اوپر کریں۔ صرف روشن حصے چمکتے ہیں۔

## ٹیکسچر الگ ہوں تو
ZIP میں ٹیکسچر نام سے پہچانے جاتے ہیں: `BaseColor/Albedo/Diffuse`، `Normal`، `Roughness`، `Metallic`، `Emissive`، `AO`، `ORM`۔ اگر خودبخود نہ لگیں تو Materials ٹیب میں ہر سلاٹ کے نیچے سے تصویر چنیں، یا "Add image" سے فون کی تصویر شامل کریں۔

## اپڈیٹ لگانا
زپ کو پرانے فولڈر کے اوپر کھولیں، پھر Termux میں:
```
cd ~/model-studio
git add .
git commit -m "Phase 2"
git push
```
2 سے 4 منٹ بعد لنک اپڈیٹ ہو جائے گا۔ Actions سرخ ہو تو ایرر کا اسکرین شاٹ دکھائیں۔

---

# فیز 3 اپڈیٹ: 100MB+ فائلیں سموتھ، آؤٹ فٹ سسٹم اور ری ٹارگٹنگ

## نیا کیا ہے
- **بڑی فائلوں اور فل اسکرین کا لیگ فکس:** `ContactShadows` اب ہر فریم دوبارہ رینڈر نہیں ہوتا (ایک بار بیک ہوتا ہے)، فل اسکرین بٹنز سے بھاری `backdrop-filter: blur` ہٹا دیا گیا، اور 50MB/100MB+ فائلوں پر **Auto Smooth Mode** خودبخود DPR اور bloom کو متوازن کرتا ہے۔ ماڈل بدلنے پر GPU میموری (`disposeObject3D`) بھی صاف ہوتی ہے۔
- **Quality کنٹرول (Scene ٹیب):** `Auto`، `Smooth (best FPS)` یا `High quality` خود چن سکتے ہیں۔
- **Outfits ٹیب (فیز 3):**
  1. بیس کریکٹر GLB کھولنے کے بعد **Add outfit** سے الگ `.glb`، `.gltf` یا `.zip` کپڑے/آؤٹ فٹ شامل کریں۔
  2. سیم بون نام (exact، Mixamo، Armature| اور Blender `.L`/`.R` نام) خودبخود بیس سکیلٹن سے بائنڈ ہوتے ہیں اور ہنیسٹ میچ سٹیٹس دکھائی دیتا ہے۔
  3. ہر آؤٹ فٹ کو آنکھ والے بٹن سے چھپائیں/دکھائیں یا ہٹائیں۔
  4. **Body parts** چپس سے Head، Hair، Torso، Arms، Hands، Legs، Feet، Accessories یا انفرادی میش چھپا کر کلپنگ روکیں۔
  5. اگر آؤٹ فٹ میں اینیمیشن کلپ ہو تو وہ خودبخود بیس سکیلٹن پر **retarget** ہو کر Animation ٹیب میں آ جاتا ہے۔

## اپڈیٹ لگانا
زپ کو پرانے فولڈر کے اوپر کھولیں، پھر Termux میں:
```
cd ~/model-studio
git add .
git commit -m "Phase 3: smooth large files and character outfits"
git push
```

---

# فیز 4 اور 5 اپڈیٹ: ایکسپورٹ اور فری Image-to-3D

## فیز 4 — Export ٹیب
- **Export GLB:** آپ کے تبدیل شدہ رنگ/میٹریل، ٹیکسچر، دکھنے والے آؤٹ فٹ اور اینیمیشن کے ساتھ `.glb` فائل بناتا ہے۔
- **Export OBJ (Mixamo):** Mixamo آٹو رگنگ کے لیے صاف `.obj` فائل ایکسپورٹ کرتا ہے (چھپے ہوئے body parts شامل نہیں ہوتے)۔
- **PNG Turntable (ZIP):** 4 سے 24 فریم (360°) مختلف زاویوں سے رینڈر کر کے ایک `.zip` فائل میں ڈاؤن لوڈ کرتا ہے۔

## فیز 5 — 3D Gen ٹیب (صرف فری پرووائیڈرز)
- ریفرنس تصویر (`.png`, `.jpg`, `.webp`) چنیں اور **Generate 3D** دبائیں۔
- ترتیب وار فال بیک: **Hunyuan3D-2 → TRELLIS → TripoSR → InstantMesh** (کوئی ملٹی اکاؤنٹ روٹیشن نہیں)۔
- اگر کسی Space پر CORS یا ZeroGPU quota ایرر آئے تو:
  1. براہِ راست لنک بٹن سے وہ Space الگ ٹیب میں کھول کر `.glb` بنا لیں۔
  2. یا فری Hugging Face read token کو **Advanced → HF token** میں ڈالیں (صرف memory میں رہتا ہے، کہیں save نہیں ہوتا)۔
  3. یا فری Cloudflare Worker CORS proxy کا طریقہ **`docs/PHASE4_5_GUIDE.md`** میں دیکھ لیں۔

## GitHub اپڈیٹ
```
cd ~/model-studio
git add .
git commit -m "Phase 4 & 5: export and free Image-to-3D"
git push
```

---

# فیز 6 اور 7 اپڈیٹ: کلاؤڈ بیک اینڈ، Blender، PWA اور اردو/انگلش

## فیز 6 — Cloud ٹیب (مکمل اختیاری، مفت ٹئیر)
اگر تمام خانے خالی رہیں تو ایپ 100٪ لوکل چلتی ہے۔ کنیکٹ کرنے کے لیے ہر سروس کی تفصیل اور ایڈٹ کرنے والی فائلیں **`docs/PHASE6_7_GUIDE.md`** میں درج ہیں:
- **ڈیفالٹ لنکس کی فائل:** `src/config/services.ts` اور `.env.example` (صرف `VITE_*` پبلک لنکس؛ کوئی پرائیویٹ کی نہیں)
- **Supabase (اکاؤنٹ اور ڈیٹابیس):** `supabase/schema.sql` کو SQL Editor میں چلائیں
- **Cloudflare R2 (فائل اسٹوریج):** پرائیویٹ کیز صرف Railway Variables (`backend/.env.example`) میں ڈالیں
- **Railway FastAPI بیک اینڈ:** `backend/app.py`, `backend/config.py`, `backend/Dockerfile`, `backend/railway.json`
- **Hugging Face Blender Docker Space:** `blender-space/process_model.py`, `blender-space/server.py`, `blender-space/Dockerfile` (ماڈل کلین اپ، ورٹیسز مرج، نارملز، ڈیسیمیٹ، گراؤنڈ)

## فیز 7 — پالش اور انسٹال
- **PWA انسٹال:** اوپر **Install** بٹن سے فون/ڈیسک ٹاپ پر ایپ کی طرح انسٹال کریں۔ iPhone پر گائیڈ کھلتا ہے (`Add to Home Screen`)۔
- **آف لائن بینر:** انٹرنیٹ بند ہو تو اوپر بینر آتا ہے لیکن لوکل 3D ویور اور ایکسپورٹ چلتے رہتے ہیں۔
- **اردو / انگلش:** اوپر **اردو / EN** بٹن سے پورا انٹرفیس RTL اردو یا LTR انگلش میں بدلیں۔ تراجم **`src/lib/i18n.ts`** میں ایڈٹ کریں۔
- **تیز لوڈنگ اور ایکسیسبیلیٹی:** بھاری ٹیبز (`Export`, `3D Gen`, `Cloud`) الگ چنکس میں لوڈ ہوتے ہیں، کی بورڈ ایرو نیویگیشن اور اسکرین ریڈر لیبلز شامل ہیں۔

## GitHub اپڈیٹ
```
cd ~/model-studio
git add .
git commit -m "Phase 6 & 7: cloud stack, Blender Space, PWA, i18n, a11y"
git push
```

---

# آٹو رِگ اپڈیٹ (`model-studio-rig.zip` انضمام)
- اب نیا **Rig / ہڈیاں** ٹیب موجود ہے (تمام پرانے فیچرز بشمول `3D Gen` اور `Cloud` محفوظ ہیں)۔
- سیدھا کھڑا، سامنے رخ، A-pose ماڈل کھولیں، سلائیڈرز سے کندھوں/کلائی/کولہے/ٹانگوں کی جگہ سیٹ کریں اور **Add bones / ہڈیاں لگائیں** دبائیں۔
- یہ براہِ راست براؤزر میں 16 ہڈیاں اور 4 اینیمیشن (**Idle، Wave، Explain، Walk**) شامل کر کے `rigged.glb` ڈاؤن لوڈ اور لوڈ کر دیتا ہے۔ (انگلیوں کی ہڈیاں شامل نہیں۔)

---

# Kaggle فری GPU (Hunyuan3D 2.1 — T4 ×2)
اب `Gaurav-Kumar98/hunyuan3d-2.1-kaggle` (MIT license) کی نوٹ بکس **`kaggle-hunyuan3d/`** فولڈر میں اور مکمل ورک فلو **`3D Gen`** ٹیب کے اندر شامل ہے:
1. Kaggle اکاؤنٹ بنا کر فون نمبر verify کریں (T4 ×2 کے لیے)۔
2. `hunyuan3d_2_1_weights_builder.ipynb` ایک دفعہ چلائیں (GPU کے بغیر، Internet آن) تاکہ 17.8 GB ماڈل فائلیں آپ کے پرائیویٹ Kaggle dataset میں محفوظ رہیں۔
3. `hunyuan3d_2_1_kaggle_dual_t4.ipynb` کھول کر **GPU T4 ×2** اور **Internet: On** کریں۔ **3D Gen** ٹیب کے **Kaggle SETTINGS کوڈ جنریٹر** سے اپنی مرضی کی سیٹنگز کاپی کر کے Cell 5 میں پیسٹ کر سکتے ہیں۔
4. تیار شدہ `textured_mesh.glb` یا `hy3d_results.zip` ڈاؤن لوڈ کر کے **3D Gen → GLB / ZIP کھولیں** بٹن سے لوڈ کریں، پھر **Rig / ہڈیاں** ٹیب یا Mixamo سے رِگ اور ایکسپورٹ کریں۔


