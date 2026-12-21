/**
 * Lightweight i18n helper (Phase 7) — English (LTR) & Urdu (RTL).
 * Zero external runtime dependencies. Only the selected language code ('en' | 'ur')
 * is persisted in localStorage; no personal data or tokens are stored.
 */

export type Lang = 'en' | 'ur'
export const LANG_STORAGE_KEY = 'model-studio-lang'

const EN = {
  // Brand & Header
  appName: 'Model Studio',
  open: 'Open',
  openFile: 'Open file',
  tryDemo: 'Try the demo',
  skipToControls: 'Skip to controls',
  langToggleAria: 'Switch language to Urdu',
  langToggleLabel: 'اردو',
  installApp: 'Install',
  installAppAria: 'Install Model Studio app',
  installIosTitle: 'Install on iPhone or iPad',
  installIosStep1: 'Tap the Share button in Safari.',
  installIosStep2: 'Scroll down and tap "Add to Home Screen".',
  installIosStep3: 'Tap "Add" to launch Model Studio like a native app.',
  close: 'Close',
  dismiss: 'Dismiss',
  offlineMessage: 'You are offline. Local 3D viewing and export still work.',

  // Empty / Loading / Drop
  emptyHeading: 'Preview any 3D character or object',
  emptyBody: 'Open a .glb, a .gltf with its files, or a .zip. Textures inside a ZIP are found automatically.',
  loadingModel: 'Loading model…',
  loadingTab: 'Loading…',
  dropHint: 'Drop a .glb, .gltf or .zip to open it',
  largeFileHint: 'Large file detected — Smooth mode active.',

  // Tabs
  controlsAria: 'Controls',
  tabAnimation: 'Animation',
  tabScene: 'Scene',
  tabEffects: 'Effects',
  tabMaterials: 'Materials',
  tabOutfits: 'Outfits',
  tabExport: 'Export',
  tabRig: 'Rig',
  tabGenerate: '3D Gen',
  tabCloud: 'Cloud',
  tabInfo: 'Details',
  resetCamera: 'Reset camera',
  saveScreenshot: 'Save screenshot',

  // Animation Tab
  animNeedModel: 'Load a model to see its animations.',
  animNone: 'This model has no animations. You can still rotate and light it.',
  animClip: 'Clip',
  animSpeed: 'Speed',
  pause: 'Pause',
  play: 'Play',

  // Scene Tab
  lighting: 'Lighting',
  exposure: 'Exposure',
  quality: 'Quality',
  qualityAuto: 'Auto (recommended)',
  qualitySmooth: 'Smooth (best FPS)',
  qualityHigh: 'High quality',
  autoSmoothNote: 'Large model detected — Smooth mode active automatically to reduce lag.',
  display: 'Display',
  shadow: 'Shadow',
  grid: 'Grid',
  autoRotate: 'Auto-rotate',
  backdrop: 'Backdrop',

  // Effects Tab
  glow: 'Glow',
  bloom: 'Bloom',
  wireframe: 'Wireframe',
  strength: 'Strength',
  radius: 'Radius',
  threshold: 'Threshold',
  bloomHint: 'Only bright areas glow. Raise a material\'s emissive intensity in Materials to make parts shine.',
  particles: 'Particles',
  amount: 'Amount',
  size: 'Size',
  look: 'Look',
  saveLook: 'Save look',
  loadLook: 'Load look',
  lookHint: 'A look stores lighting, glow, particles and colour edits. Images are not saved.',
  lookLoaded: 'Look loaded. Material edits apply to materials with the same names.',
  lookTooLarge: 'This look file is too large.',

  // Materials Tab
  matNeedModel: 'Load a model to edit its materials.',
  matReading: 'Reading materials…',
  material: 'Material',
  colour: 'Colour',
  emissive: 'Emissive',
  glowPower: 'Glow power',
  roughness: 'Roughness',
  metalness: 'Metalness',
  opacity: 'Opacity',
  images: 'Images',
  modelOwn: 'Model’s own',
  none: 'None',
  addImage: 'Add image',
  resetMaterial: 'Reset material',

  // Outfits Tab
  outfitsNeedModel: 'Load a base character model first to add outfits or hide body parts.',
  outfits: 'Outfits',
  addOutfit: 'Add outfit',
  opening: 'Opening…',
  clearAll: 'Clear all',
  outfitsHint: 'Add a .glb, .gltf or .zip outfit exported with matching bone names. Outfit animations retarget automatically.',
  bodyPartsTitle: 'Body parts (hide to stop clipping)',
  readingParts: 'Reading character parts…',
  showAll: 'Show all',
  individualMeshes: 'Individual meshes',

  // Info Tab
  infoNeedModel: 'Load a model to see its details.',
  infoReading: 'Reading model…',
  statFileSize: 'File size',
  statTriangles: 'Triangles',
  statVertices: 'Vertices',
  statMeshes: 'Meshes',
  statMaterials: 'Materials',
  statTextures: 'Textures',
  statBones: 'Bones',
  statSize: 'Size (m)',

  // Cloud Tab (Phase 6)
  cloudTitle: 'Cloud & Accounts',
  cloudIntro: 'Optional free-tier services (Supabase, Cloudflare R2, Railway FastAPI, Hugging Face Blender Space). Blank fields run 100% locally.',
  cloudEditHint: 'Permanent defaults live in src/config/services.ts and .env.',
  cloudConnection: 'Connections',
  cloudBackendUrl: 'Backend URL',
  cloudSupabaseUrl: 'Supabase URL',
  cloudAnonKey: 'Anon key',
  cloudBlenderUrl: 'Blender Space',
  cloudCheckHealth: 'Check backend',
  cloudChecking: 'Checking…',
  cloudOnline: 'Backend connected',
  cloudConfigured: 'Configured',
  cloudLocal: 'Local mode',
  cloudAccount: 'Account',
  cloudEmail: 'Email',
  cloudPassword: 'Password',
  cloudSignIn: 'Sign in',
  cloudSignUp: 'Sign up',
  cloudSignOut: 'Sign out',
  cloudSignedInAs: 'Signed in as',
  cloudTokenNote: 'Session token stays in memory only and clears when you close this tab.',
  cloudProjects: 'Saved projects',
  cloudRefresh: 'Refresh',
  cloudSaveCurrent: 'Save current model',
  cloudSaving: 'Uploading…',
  cloudLoad: 'Load',
  cloudDelete: 'Delete',
  cloudNoProjects: 'No saved cloud projects yet.',
  cloudNeedAuth: 'Sign in with Supabase and configure Backend URL to sync projects.',
  cloudNeedModel: 'Load a 3D model first to save or clean it.',
  cloudBlenderTitle: 'Blender Cleanup (Docker Space)',
  cloudBlenderHint: 'Optimizes mesh in headless Blender: merge vertices, recalculate normals, decimate, and center on ground.',
  cloudDecimate: 'Keep ratio',
  cloudMergeVerts: 'Merge vertices',
  cloudGroundModel: 'Ground model',
  cloudRecalcNormals: 'Fix normals',
  cloudRunCleanup: 'Clean with Blender',
  cloudCleaning: 'Cleaning…',
  cloudNeedBlender: 'Enter your Hugging Face Blender Docker Space HTTPS URL above.',
  cloudConfirmEmail: 'Account created. Check your email to confirm before signing in.',
  cloudSavedNotice: 'Saved model to Cloudflare R2 and Supabase.',
  cloudLoadedNotice: 'Loaded project from cloud storage.',
  cloudLoadedWithLookNotice: 'Loaded project and saved look from cloud storage.',
  cloudDeletedNotice: 'Project deleted.',
  cloudCleanedNotice: 'Blender cleanup complete — loaded optimized model.',

  // Auto-Rig Tab
  rigNeedModel: 'Load an unrigged, upright, front-facing A-pose model to add bones.',
  rigHint: 'Use an upright, front-facing A-pose model. Adds 16 humanoid bones and 4 starter animations (Idle, Wave, Explain, Walk). No finger bones.',
  rigShoulderY: 'Shoulder height',
  rigShoulderX: 'Shoulder width',
  rigHandY: 'Wrist height',
  rigHandX: 'Wrist distance',
  rigHipY: 'Hip height',
  rigHipX: 'Leg distance',
  rigAddBones: 'Add bones',
  rigAddingBones: 'Adding bones…',
  rigResetDefaults: 'Reset sliders',
  rigDownloadGlb: 'Download rigged GLB',
  rigDoneNotice: 'Auto-rig complete — added 16 bones and 4 animations (Idle, Wave, Explain, Walk).',

  // Kaggle Free GPU (Hunyuan3D 2.1)
  kaggleTitle: 'Kaggle Free GPU — Hunyuan3D 2.1 (T4 ×2)',
  kaggleHonestNote: 'GitHub Pages / Vercel have no GPU. Run Hunyuan3D 2.1 free on Kaggle dual T4 GPUs, then open the textured GLB or hy3d_results.zip right here to view, rig, animate, and export.',
  kaggleStep1: 'Verify your Kaggle account with a phone number (unlocks T4 ×2).',
  kaggleStep2: 'Run Weights Builder once (no GPU, Internet On) to save 17.8 GB weights privately in Kaggle.',
  kaggleStep3: 'Open Main Notebook with Accelerator: GPU T4 ×2 and Internet: On, upload your A-pose image, and Run All.',
  kaggleStep4: 'Download textured_mesh.glb or hy3d_results.zip, then open it below (or rig it in the Rig tab).',
  kaggleOpenMain: 'Open in Kaggle',
  kaggleOpenWeights: 'Weights Builder',
  kaggleOpenRepo: 'GitHub Repo',
  kaggleOpenResult: 'Open GLB / ZIP',
  kaggleSettingsTitle: 'Kaggle SETTINGS cell generator',
  kaggleOctree: 'Octree res',
  kaggleMaxFaces: 'Max faces',
  kaggleViews: 'Texture views',
  kaggleTexRes: 'Texture res',
  kaggleSteps: 'Steps',
  kaggleSeed: 'Seed',
  kaggleCopySettings: 'Copy SETTINGS',
  kaggleCopiedNotice: 'Copied Kaggle SETTINGS block. Paste it into Cell 5 of the notebook.',
  kaggleCopyFailed: 'Clipboard unavailable — select and copy the SETTINGS box below.',
} as const

export type TranslationKey = keyof typeof EN

const UR: Record<TranslationKey, string> = {
  // Brand & Header
  appName: 'ماڈل اسٹوڈیو',
  open: 'کھولیں',
  openFile: 'فائل کھولیں',
  tryDemo: 'ڈیمو دیکھیں',
  skipToControls: 'کنٹرولز پر جائیں',
  langToggleAria: 'Switch language to English',
  langToggleLabel: 'EN',
  installApp: 'انسٹال',
  installAppAria: 'ماڈل اسٹوڈیو ایپ انسٹال کریں',
  installIosTitle: 'آئی فون یا آئی پیڈ پر انسٹال کریں',
  installIosStep1: 'Safari میں شیئر (Share) بٹن دبائیں۔',
  installIosStep2: 'نیچے جا کر "Add to Home Screen" منتخب کریں۔',
  installIosStep3: '"Add" دبائیں اور ایپ کی طرح استعمال کریں۔',
  close: 'بند کریں',
  dismiss: 'ختم کریں',
  offlineMessage: 'آپ آف لائن ہیں۔ لوکل 3D ویو اور ایکسپورٹ کام کرتے رہیں گے۔',

  // Empty / Loading / Drop
  emptyHeading: 'کسی بھی 3D کریکٹر یا ماڈل کا پیش نظارہ کریں',
  emptyBody: '.glb، .gltf یا .zip فائل کھولیں۔ ZIP کے اندر موجود ٹیکسچر خودکار طور پر مل جاتے ہیں۔',
  loadingModel: 'ماڈل لوڈ ہو رہا ہے…',
  loadingTab: 'لوڈ ہو رہا ہے…',
  dropHint: 'کھولنے کے لیے .glb، .gltf یا .zip یہاں چھوڑیں',
  largeFileHint: 'بڑی فائل ہے — سموتھ موڈ خودکار طور پر فعال کر دیا گیا ہے۔',

  // Tabs
  controlsAria: 'کنٹرولز',
  tabAnimation: 'اینیمیشن',
  tabScene: 'سین',
  tabEffects: 'ایفیکٹس',
  tabMaterials: 'میٹیریلز',
  tabOutfits: 'کپڑے',
  tabExport: 'ایکسپورٹ',
  tabRig: 'ہڈیاں',
  tabGenerate: '3D جنریٹ',
  tabCloud: 'کلاؤڈ',
  tabInfo: 'تفصیلات',
  resetCamera: 'کیمرہ ری سیٹ کریں',
  saveScreenshot: 'اسکرین شاٹ محفوظ کریں',

  // Animation Tab
  animNeedModel: 'اینیمیشن دیکھنے کے لیے پہلے ماڈل لوڈ کریں۔',
  animNone: 'اس ماڈل میں کوئی اینیمیشن نہیں ہے، آپ اسے گھما اور لائٹ کر سکتے ہیں۔',
  animClip: 'کلپ',
  animSpeed: 'رفتار',
  pause: 'روکیں',
  play: 'چلائیں',

  // Scene Tab
  lighting: 'روشنی',
  exposure: 'ایکسپوژر',
  quality: 'کوالٹی',
  qualityAuto: 'آٹو (تجویز کردہ)',
  qualitySmooth: 'سموتھ (بہترین FPS)',
  qualityHigh: 'ہائی کوالٹی',
  autoSmoothNote: 'بڑا ماڈل ہے — لیگ کم کرنے کے لیے سموتھ موڈ فعال ہے۔',
  display: 'ڈسپلے',
  shadow: 'سایہ',
  grid: 'گرڈ',
  autoRotate: 'خودکار گھوماؤ',
  backdrop: 'پس منظر',

  // Effects Tab
  glow: 'چمک',
  bloom: 'بلوم',
  wireframe: 'وائر فریم',
  strength: 'طاقت',
  radius: 'دائرہ',
  threshold: 'حد',
  bloomHint: 'صرف روشن حصے چمکتے ہیں۔ مزید چمک کے لیے میٹیریلز میں امیسیو طاقت بڑھائیں۔',
  particles: 'پارٹیکلز',
  amount: 'تعداد',
  size: 'سائز',
  look: 'لُک',
  saveLook: 'لُک محفوظ کریں',
  loadLook: 'لُک لوڈ کریں',
  lookHint: 'لُک فائل روشنی، بلوم، پارٹیکلز اور رنگ محفوظ کرتی ہے۔ تصاویر محفوظ نہیں ہوتیں۔',
  lookLoaded: 'لُک لوڈ ہو گئی۔ یکساں نام والے میٹیریلز پر تبدیلیاں لاگو ہو جائیں گی۔',
  lookTooLarge: 'یہ لُک فائل بہت بڑی ہے۔',

  // Materials Tab
  matNeedModel: 'میٹیریل تبدیل کرنے کے لیے ماڈل لوڈ کریں۔',
  matReading: 'میٹیریلز پڑھے جا رہے ہیں…',
  material: 'میٹیریل',
  colour: 'رنگ',
  emissive: 'امیسیو رنگ',
  glowPower: 'چمک طاقت',
  roughness: 'کھردرا پن',
  metalness: 'دھاتی پن',
  opacity: 'شفافیت',
  images: 'تصاویر',
  modelOwn: 'ماڈل کی اپنی',
  none: 'کوئی نہیں',
  addImage: 'تصویر شامل کریں',
  resetMaterial: 'میٹیریل ری سیٹ',

  // Outfits Tab
  outfitsNeedModel: 'کپڑے شامل کرنے یا حصے چھپانے کے لیے پہلے بنیادی ماڈل لوڈ کریں۔',
  outfits: 'کپڑے',
  addOutfit: 'کپڑا شامل کریں',
  opening: 'کھل رہا ہے…',
  clearAll: 'سب ہٹائیں',
  outfitsHint: 'ملتی جلتی ہڈیوں کے نام والی .glb، .gltf یا .zip فائل شامل کریں۔ اینیمیشن خودکار طور پر لگ جاتی ہے۔',
  bodyPartsTitle: 'جسم کے حصے (اوور لیپ روکنے کے لیے چھپائیں)',
  readingParts: 'کریکٹر کے حصے پڑھے جا رہے ہیں…',
  showAll: 'سب دکھائیں',
  individualMeshes: 'الگ میشز',

  // Info Tab
  infoNeedModel: 'تفصیلات دیکھنے کے لیے ماڈل لوڈ کریں۔',
  infoReading: 'ماڈل پڑھا جا رہا ہے…',
  statFileSize: 'فائل سائز',
  statTriangles: 'مثلث (Triangles)',
  statVertices: 'ورٹیسز',
  statMeshes: 'میشز',
  statMaterials: 'میٹیریلز',
  statTextures: 'ٹیکسچرز',
  statBones: 'ہڈیاں (Bones)',
  statSize: 'سائز (میٹر)',

  // Cloud Tab (Phase 6)
  cloudTitle: 'کلاؤڈ اور اکاؤنٹس',
  cloudIntro: 'اختیاری مفت سروسز (Supabase، Cloudflare R2، Railway FastAPI، Hugging Face Blender Space)۔ خالی خانوں کے ساتھ ایپ مکمل لوکل چلتی ہے۔',
  cloudEditHint: 'مستقل ڈیفالٹس src/config/services.ts اور .env میں ہیں۔',
  cloudConnection: 'کنکشنز',
  cloudBackendUrl: 'بیک اینڈ URL',
  cloudSupabaseUrl: 'Supabase URL',
  cloudAnonKey: 'Anon key',
  cloudBlenderUrl: 'Blender Space',
  cloudCheckHealth: 'بیک اینڈ چیک کریں',
  cloudChecking: 'چیک ہو رہا ہے…',
  cloudOnline: 'بیک اینڈ جڑا ہوا ہے',
  cloudConfigured: 'کنفیگر شدہ',
  cloudLocal: 'لوکل موڈ',
  cloudAccount: 'اکاؤنٹ',
  cloudEmail: 'ای میل',
  cloudPassword: 'پاس ورڈ',
  cloudSignIn: 'سائن ان',
  cloudSignUp: 'سائن اپ',
  cloudSignOut: 'سائن آؤٹ',
  cloudSignedInAs: 'سائن ان بطور',
  cloudTokenNote: 'سیشن ٹوکن صرف میموری میں رہتا ہے اور ٹیب بند کرنے پر ختم ہو جاتا ہے۔',
  cloudProjects: 'محفوظ پروجیکٹس',
  cloudRefresh: 'ریفریش',
  cloudSaveCurrent: 'موجودہ ماڈل محفوظ کریں',
  cloudSaving: 'اپ لوڈ ہو رہا ہے…',
  cloudLoad: 'لوڈ کریں',
  cloudDelete: 'حذف کریں',
  cloudNoProjects: 'ابھی کوئی محفوظ کلاؤڈ پروجیکٹ نہیں ہے۔',
  cloudNeedAuth: 'پروجیکٹس سنک کرنے کے لیے Supabase میں سائن ان کریں اور بیک اینڈ URL درج کریں۔',
  cloudNeedModel: 'محفوظ یا کلین کرنے کے لیے پہلے 3D ماڈل لوڈ کریں۔',
  cloudBlenderTitle: 'Blender کلین اپ (Docker Space)',
  cloudBlenderHint: 'ہیڈ لیس Blender سے میش بہتر کریں: ورٹیسز مرج کریں، نارملز درست کریں، ڈیسیمیٹ اور زمین پر سیدھا کریں۔',
  cloudDecimate: 'کوالٹی تناسب',
  cloudMergeVerts: 'ورٹیسز مرج کریں',
  cloudGroundModel: 'زمین پر سیدھا کریں',
  cloudRecalcNormals: 'نارملز درست کریں',
  cloudRunCleanup: 'Blender سے کلین کریں',
  cloudCleaning: 'کلین ہو رہا ہے…',
  cloudNeedBlender: 'اوپر Hugging Face Blender Docker Space کا HTTPS URL درج کریں۔',
  cloudConfirmEmail: 'اکاؤنٹ بن گیا۔ سائن ان سے پہلے ای میل کی تصدیق کریں۔',
  cloudSavedNotice: 'ماڈل Cloudflare R2 اور Supabase میں محفوظ ہو گیا۔',
  cloudLoadedNotice: 'پروجیکٹ کلاؤڈ سے لوڈ ہو گیا۔',
  cloudLoadedWithLookNotice: 'پروجیکٹ اور محفوظ لُک کلاؤڈ سے لوڈ ہو گئے۔',
  cloudDeletedNotice: 'پروجیکٹ حذف ہو گیا۔',
  cloudCleanedNotice: 'Blender کلین اپ مکمل — بہتر ماڈل لوڈ ہو گیا۔',

  // Auto-Rig Tab
  rigNeedModel: 'ہڈیاں لگانے کے لیے سیدھا کھڑا، سامنے رخ، A-pose ماڈل کھولیں۔',
  rigHint: 'سیدھا کھڑا، سامنے رخ، A-pose والا ماڈل کھولیں۔ یہ 16 ہڈیاں اور 4 اینیمیشن (Idle، Wave، Explain، Walk) لگاتا ہے۔ انگلیوں کی ہڈیاں شامل نہیں۔',
  rigShoulderY: 'کندھے کی اونچائی',
  rigShoulderX: 'کندھوں کی چوڑائی',
  rigHandY: 'کلائی کی اونچائی',
  rigHandX: 'کلائی کا فاصلہ',
  rigHipY: 'کولہے کی اونچائی',
  rigHipX: 'ٹانگوں کا فاصلہ',
  rigAddBones: 'ہڈیاں لگائیں',
  rigAddingBones: 'ہڈیاں بن رہی ہیں…',
  rigResetDefaults: 'ری سیٹ',
  rigDownloadGlb: 'GLB ڈاؤن لوڈ کریں',
  rigDoneNotice: 'آٹو رِگ مکمل — 16 ہڈیاں اور 4 اینیمیشن شامل ہو گئیں۔',

  // Kaggle Free GPU (Hunyuan3D 2.1)
  kaggleTitle: 'Kaggle فری GPU — Hunyuan3D 2.1 (T4 ×2)',
  kaggleHonestNote: 'GitHub Pages / Vercel پر GPU نہیں ہوتا۔ Hunyuan3D 2.1 کو Kaggle کے فری T4 ×2 پر چلائیں اور تیار شدہ GLB یا hy3d_results.zip یہیں کھول کر دیکھیں، رِگ کریں، چلائیں اور ایکسپورٹ کریں۔',
  kaggleStep1: 'Kaggle اکاؤنٹ بنا کر فون نمبر verify کریں (T4 ×2 کے لیے)۔',
  kaggleStep2: 'Weights Builder نوٹ بک ایک بار چلائیں (GPU بغیر، Internet آن) تاکہ 17.8 GB ماڈل فائلیں آپ کے Kaggle میں محفوظ ہو جائیں۔',
  kaggleStep3: 'مین نوٹ بک میں GPU T4 ×2 اور Internet آن کریں، A-pose تصویر اپ لوڈ کریں اور Run All دبائیں۔',
  kaggleStep4: 'textured_mesh.glb یا hy3d_results.zip ڈاؤن لوڈ کر کے نیچے کھولیں (اور پھر Rig ٹیب میں ہڈیاں لگائیں)۔',
  kaggleOpenMain: 'Kaggle میں کھولیں',
  kaggleOpenWeights: 'Weights Builder',
  kaggleOpenRepo: 'GitHub ریپو',
  kaggleOpenResult: 'GLB / ZIP کھولیں',
  kaggleSettingsTitle: 'Kaggle SETTINGS کوڈ جنریٹر',
  kaggleOctree: 'Octree کوالٹی',
  kaggleMaxFaces: 'زیادہ سے زیادہ faces',
  kaggleViews: 'ٹیکسچر views',
  kaggleTexRes: 'ٹیکسچر ریزولوشن',
  kaggleSteps: 'Steps',
  kaggleSeed: 'Seed',
  kaggleCopySettings: 'SETTINGS کاپی کریں',
  kaggleCopiedNotice: 'Kaggle SETTINGS کاپی ہو گیا۔ نوٹ بک کے Cell 5 میں پیسٹ کریں۔',
  kaggleCopyFailed: 'کلپ بورڈ دستیاب نہیں — نیچے سے کوڈ منتخب کر کے کاپی کریں۔',
}

export const DICTIONARIES: Record<Lang, Record<TranslationKey, string>> = { en: EN, ur: UR }

export function t(lang: Lang, key: TranslationKey): string {
  return DICTIONARIES[lang][key] ?? EN[key]
}

export function getDirection(lang: Lang): 'ltr' | 'rtl' {
  return lang === 'ur' ? 'rtl' : 'ltr'
}

export function loadSavedLang(): Lang {
  try {
    const val = typeof localStorage !== 'undefined' ? localStorage.getItem(LANG_STORAGE_KEY) : null
    return val === 'ur' ? 'ur' : 'en'
  } catch {
    return 'en'
  }
}

export function saveLang(lang: Lang): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(LANG_STORAGE_KEY, lang)
  } catch {
    // Storage unavailable (private mode / restricted iframe)
  }
}

export function applyDocumentLocale(lang: Lang): void {
  if (typeof document === 'undefined') return
  document.documentElement.lang = lang
  document.documentElement.dir = getDirection(lang)
}
