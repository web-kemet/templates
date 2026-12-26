// Merchant UI only. Required language parity is checked by TypeScript and locale tests.
export const merchantMessages = {
  contentGuideIntro: {
    en: "Choose a section, then edit the fields beside its illustration. All sections save together; illustrations explain placement, not your live draft.",
    ar: "اختر قسمًا ثم عدّل الحقول بجوار رسمه التوضيحي. تُحفظ جميع الأقسام معًا؛ الرسوم توضح المواضع وليست معاينة حية لمسودتك.",
    tr: "Bir bölüm seçin, ardından çizimin yanındaki alanları düzenleyin. Tüm bölümler birlikte kaydedilir; çizimler yerleşimi açıklar, canlı taslağınızı göstermez.",
  },
  contentGuideAlt: {
    en: "Anatomy guide for {title}; matching editable fields follow.",
    ar: "دليل توضيحي لقسم {title}؛ تليه حقول التعديل المطابقة.",
    tr: "{title} bölümünün açıklamalı görseli; ilgili düzenleme alanları ardından gelir.",
  },
  contentGuideCaption: {
    en: "Illustrated guide, not a live preview. Labels inside the artwork are in English; use the translated field labels alongside it.",
    ar: "دليل مرسوم وليس معاينة حية. التسميات داخل الرسم بالإنجليزية؛ استخدم تسميات الحقول المترجمة بجواره.",
    tr: "Açıklayıcı çizimdir, canlı önizleme değildir. Çizimdeki etiketler İngilizcedir; yanındaki çevrilmiş alan etiketlerini kullanın.",
  },
  contentGuideEnlarge: {
    en: "Enlarge illustration",
    ar: "تكبير الرسم",
    tr: "Çizimi büyüt",
  },
  contentGuideClose: {
    en: "Close illustration",
    ar: "إغلاق الرسم",
    tr: "Çizimi kapat",
  },
  contentGuideBannerImages: {
    en: "Edit the product image and slide background in Slideshow & banner images below.",
    ar: "عدّل صورة المنتج وخلفية الشريحة في قسم صور الشرائح والواجهة أدناه.",
    tr: "Ürün görselini ve slayt arka planını aşağıdaki Slayt gösterisi ve afiş görselleri bölümünde düzenleyin.",
  },
  sampleImageNotice: {
    en: "Starter image — choose your own from the library to replace it.",
    ar: "صورة أولية — اختر صورتك من المكتبة لاستبدالها.",
    tr: "Başlangıç görseli — değiştirmek için kitaplıktan kendi görselinizi seçin.",
  },
  contentMapTitle: {
    en: "What are you editing?",
    ar: "ما الذي تعدّله؟",
    tr: "Neyi düzenliyorsunuz?",
  },
  contentMapHelp: {
    en: "Choose an area below to jump to its fields. The illustrations explain placement. Use Preview current edits below to inspect the store layout without saving or publishing.",
    ar: "اختر منطقة للانتقال إلى حقولها. الرسوم تشرح الموضع. استخدم معاينة التعديلات الحالية أدناه لرؤية تصميم المتجر دون حفظ أو نشر.",
    tr: "Alanlarına gitmek için aşağıdan bir bölüm seçin. Görseller yerleşimi açıklar. Kaydetmeden veya yayımlamadan mağaza düzenini görmek için aşağıdaki Geçerli düzenlemeleri önizle düğmesini kullanın.",
  },
  chooseLibraryImage: {
    en: "Choose from your image library",
    ar: "اختر من مكتبة صورك",
    tr: "Görsel kitaplığınızdan seçin",
  },
  uploadLibraryImage: {
    en: "Upload images to your library (opens a new tab); save your draft before leaving this page.",
    ar: "ارفع صورًا إلى المكتبة (يفتح تبويبًا جديدًا)؛ احفظ مسودتك قبل مغادرة الصفحة.",
    tr: "Kitaplığınıza görsel yükleyin (yeni sekmede açılır); bu sayfadan ayrılmadan önce taslağınızı kaydedin.",
  },
  searchCountries: {
    en: "Search countries",
    ar: "ابحث عن بلد",
    tr: "Ülke ara",
  },
  countryAlreadyAssigned: {
    en: "Already in another market",
    ar: "مضاف إلى سوق آخر",
    tr: "Başka bir pazara atanmış",
  },
  createProductImage: {
    en: "Product photo (optional)",
    ar: "صورة المنتج (اختيارية)",
    tr: "Ürün fotoğrafı (isteğe bağlı)",
  },
  uploadPolicyText: {
    en: "Import TXT (UTF-8, up to 80 KiB), PDF or Word DOCX (up to 2 MiB). Maximum 20 PDF pages and 20,000 characters. Legacy .doc files and scanned/image-only PDFs are not supported. Files are sent privately for text extraction, not added to the public media library.",
    ar: "استورد TXT بترميز UTF-8 حتى 80 كيبيبايت، أو PDF أو Word DOCX حتى 2 ميبيبايت. الحد 20 صفحة PDF و20000 حرف. لا تُدعم ملفات .doc القديمة أو ملفات PDF المصورة فقط. تُرسل الملفات بشكل خاص لاستخراج النص ولا تُضاف لمكتبة الوسائط العامة.",
    tr: "TXT (UTF-8, en fazla 80 KiB), PDF veya Word DOCX (en fazla 2 MiB) aktarın. En fazla 20 PDF sayfası ve 20.000 karakter. Eski .doc dosyaları ve yalnızca taranmış/görsel PDF'ler desteklenmez. Dosyalar metin çıkarımı için özel olarak gönderilir; herkese açık medya kitaplığına eklenmez.",
  },
  policyImportError: {
    en: "Could not extract this document. Use a valid TXT, text-based PDF or DOCX file. Your current field has not changed.",
    ar: "تعذر استخراج المستند. استخدم TXT أو PDF نصياً أو DOCX صالحاً. لم يتغير الحقل الحالي.",
    tr: "Belgeden metin çıkarılamadı. Geçerli TXT, metin içeren PDF veya DOCX kullanın. Mevcut alan değişmedi.",
  },
  policyDocSession: {
    en: "Your session expired. Sign in again before importing.",
    ar: "انتهت الجلسة. سجّل الدخول مجدداً قبل الاستيراد.",
    tr: "Oturumunuz sona erdi. Aktarmadan önce tekrar giriş yapın.",
  },
  policyDocProtected: {
    en: "Password-protected PDFs are not supported. No text was imported.",
    ar: "ملفات PDF المحمية بكلمة مرور غير مدعومة. لم يُستورد أي نص.",
    tr: "Parola korumalı PDF desteklenmez. Metin aktarılmadı.",
  },
  policyDocNoText: {
    en: "No readable text found. Scanned PDFs need OCR outside this tool; you can paste reviewed text instead.",
    ar: "لم يُعثر على نص مقروء. تحتاج الملفات المصورة إلى OCR خارج الأداة؛ يمكنك لصق النص بعد مراجعته.",
    tr: "Okunabilir metin bulunamadı. Taranmış PDF için bu araç dışında OCR gerekir; incelenmiş metni yapıştırabilirsiniz.",
  },
  policyDocBusy: {
    en: "Document reader is busy or its limit was reached (10 attempts per minute). Wait a minute before retrying.",
    ar: "قارئ المستندات مشغول أو بلغ حد 10 محاولات في الدقيقة. انتظر دقيقة قبل إعادة المحاولة.",
    tr: "Belge okuyucu meşgul veya dakikada 10 deneme sınırına ulaşıldı. Bir dakika sonra tekrar deneyin.",
  },
  policyDocPages: {
    en: "This PDF exceeds 20 pages. Import a shorter document or paste reviewed text.",
    ar: "يتجاوز PDF حد 20 صفحة. استورد مستنداً أقصر أو الصق النص المراجع.",
    tr: "PDF 20 sayfayı aşıyor. Daha kısa belge aktarın veya incelenmiş metni yapıştırın.",
  },
  policyDocTextLimit: {
    en: "Extracted text exceeds 20,000 characters or contains unsupported control characters. Nothing was truncated or applied.",
    ar: "يتجاوز النص 20000 حرف أو يتضمن محارف تحكم غير مدعومة. لم يُقتطع أو يُطبق شيء.",
    tr: "Çıkarılan metin 20.000 karakteri aşıyor veya desteklenmeyen denetim karakterleri içeriyor. Metin kesilmedi veya uygulanmadı.",
  },
  policyDocFileLimit: {
    en: "Choose a non-empty file: TXT up to 80 KiB; PDF/DOCX up to 2 MiB.",
    ar: "اختر ملفاً غير فارغ: TXT حتى 80 كيبيبايت أو PDF/DOCX حتى 2 ميبيبايت.",
    tr: "Boş olmayan dosya seçin: TXT en fazla 80 KiB, PDF/DOCX en fazla 2 MiB.",
  },
  policyDocTimeout: {
    en: "Reading took too long. Try a simpler or shorter document; your current text is unchanged.",
    ar: "استغرقت القراءة وقتاً طويلاً. جرّب مستنداً أبسط أو أقصر؛ لم يتغير النص الحالي.",
    tr: "Okuma çok uzun sürdü. Daha basit veya kısa belge deneyin; mevcut metin değişmedi.",
  },
  policyDocReading: {
    en: "Reading document…",
    ar: "جارٍ قراءة المستند…",
    tr: "Belge okunuyor…",
  },
  policyDocReview: {
    en: "Review all extracted text. Formatting, tables, lists, headers, footers, images and reading order may be lost or changed. Check completeness and language; no translation is performed. Applying replaces only this field. Nothing is saved or published yet.",
    ar: "راجع النص كاملاً؛ قد يتغير أو يُفقد التنسيق والجداول والقوائم والرؤوس والتذييلات والصور وترتيب القراءة. تحقق من الاكتمال واللغة؛ لا تُجرى ترجمة. يستبدل التطبيق هذا الحقل فقط. لم يُحفظ أو يُنشر شيء بعد.",
    tr: "Çıkarılan metnin tamamını inceleyin. Biçim, tablo, liste, üst/alt bilgi, görsel ve okuma sırası kaybolabilir veya değişebilir. Tamlığı ve dili kontrol edin; çeviri yapılmaz. Uygulama yalnızca bu alanı değiştirir. Henüz kaydedilmez veya yayımlanmaz.",
  },
  policyDocPreview: {
    en: "Extracted text to review",
    ar: "النص المستخرج للمراجعة",
    tr: "İncelenecek çıkarılmış metin",
  },
  policyDocConfirm: {
    en: "I reviewed this text and want to replace this field.",
    ar: "راجعت النص وأريد استبدال هذا الحقل.",
    tr: "Metni inceledim ve bu alanı değiştirmek istiyorum.",
  },
  policyDocApply: {
    en: "Use reviewed text in this field",
    ar: "استخدام النص المراجع في هذا الحقل",
    tr: "İncelenen metni bu alanda kullan",
  },
  policyDocCancel: {
    en: "Cancel document import",
    ar: "إلغاء استيراد المستند",
    tr: "Belge aktarımını iptal et",
  },

  returnTitle: {
    en: "Physical returns",
    tr: "Fiziksel iadeler",
    ar: "المرتجعات الفعلية",
  },
  returnPassword: { en: "Password", tr: "Parola", ar: "كلمة المرور" },
  m0001: {
    en: "Overview",
    ar: "نظرة عامة",
    tr: "Genel bakış",
  },
  m0002: {
    en: "Manage products, pricing, images, stock and offers.",
    ar: "إدارة المنتجات والأسعار والصور والمخزون والعروض.",
    tr: "Ürünleri, fiyatları, görselleri, stokları ve teklifleri yönetin.",
  },
  m0003: {
    en: "Products",
    ar: "المنتجات",
    tr: "Ürünler",
  },
  m0004: {
    en: "Edit scent names and descriptions, variant prices, product images and stock, and control publication.",
    ar: "عدّل أسماء الروائح ووصفها، وأسعار الخيارات وصورها ومخزونها، وتحكّم بالنشر.",
    tr: "Ürün adlarını ve açıklamalarını, varyant fiyatlarını, görselleri, stokları ve yayını yönetin.",
  },
  m0005: {
    en: "Product count could not be loaded.",
    ar: "تعذّر تحميل عدد المنتجات.",
    tr: "Ürün sayısı yüklenemedi.",
  },
  m0006: {
    en: "Manage products",
    ar: "إدارة المنتجات",
    tr: "Ürünleri yönet",
  },
  m0007: {
    en: "Add product",
    ar: "إضافة منتج",
    tr: "Ürün ekle",
  },
  m0008: {
    en: "Discounts & offers",
    ar: "الخصومات والعروض",
    tr: "İndirimler ve teklifler",
  },
  m0009: {
    en: "Create code-based or automatic percentage offers. Save a draft and review it before activation.",
    ar: "أنشئ عروض نسبة مئوية برمز أو تلقائية. احفظ مسودة وراجعها قبل التفعيل.",
    tr: "Kodlu veya otomatik yüzdelik teklifler oluşturun. Etkinleştirmeden önce taslağı kaydedip inceleyin.",
  },
  m0010: {
    en: "Offer count could not be loaded.",
    ar: "تعذّر تحميل عدد العروض.",
    tr: "Teklif sayısı yüklenemedi.",
  },
  m0011: {
    en: "Manage offers",
    ar: "إدارة العروض",
    tr: "Teklifleri yönet",
  },
  m0012: {
    en: "Products — recently updated",
    ar: "المنتجات — آخر التحديثات",
    tr: "Ürünler — son güncellenenler",
  },
  m0013: {
    en: "Published",
    ar: "منشور",
    tr: "Yayında",
  },
  m0014: {
    en: "Draft",
    ar: "مسودة",
    tr: "Taslak",
  },
  m0015: {
    en: "No products yet.",
    ar: "لا توجد منتجات بعد.",
    tr: "Henüz ürün yok.",
  },
  m0016: {
    en: "Products could not be loaded.",
    ar: "تعذّر تحميل المنتجات.",
    tr: "Ürünler yüklenemedi.",
  },
  m0017: {
    en: "View all products",
    ar: "عرض جميع المنتجات",
    tr: "Tüm ürünleri görüntüle",
  },
  m0018: {
    en: "Updating a product",
    ar: "تحديث منتج",
    tr: "Ürün güncelleme",
  },
  m0019: {
    en: "Open a product from the list to edit its information, images, prices and stock by location. Unpublish before adding or removing variants. Image, price and stock changes can affect the live store immediately.",
    ar: "افتح المنتج من القائمة لتعديل معلوماته وصوره وأسعاره ومخزونه حسب الموقع. لإضافة خيار أو إزالته، ألغِ نشر المنتج أولًا. تغييرات الصور والأسعار والمخزون قد تظهر مباشرة في المتجر.",
    tr: "Bilgileri, görselleri, fiyatları ve konuma göre stokları düzenlemek için ürünü açın. Varyant eklemeden veya kaldırmadan önce yayından kaldırın. Görsel, fiyat ve stok değişiklikleri mağazayı hemen etkileyebilir.",
  },
  m0020: {
    en: "Operations not yet available",
    ar: "عمليات غير متاحة بعد",
    tr: "Henüz kullanılamayan işlemler",
  },
  m0021: {
    en: "Scoped order, payment and account-security paths exist but are not production accepted. Customer lookup is read-only; account editing, returns, legal invoices and full analytics remain unfinished. No placeholder revenue or order totals are presented.",
    ar: "توجد مسارات محددة للطلبات والمدفوعات وأمان الحساب، لكنها ليست قبولًا للإنتاج. دليل العملاء للقراءة فقط؛ لم تكتمل عمليات تعديل الحسابات والإرجاع والفواتير الضريبية والتقارير الشاملة. لا تُعرض أرقام وهمية.",
    tr: "Sınırlı sipariş, ödeme ve hesap güvenliği işlemleri mevcuttur ancak üretim ortamında kabul edilmemiştir. Müşteri görünümü salt okunurdur; hesap düzenleme, iadeler, yasal faturalar ve kapsamlı analizler tamamlanmamıştır. Örnek ciro veya sipariş toplamı gösterilmez.",
  },
  m0022: {
    en: "Image or descriptions saved.",
    ar: "حُفظت الصورة أو أوصافها.",
    tr: "Görsel veya açıklamalar kaydedildi.",
  },
  m0023: {
    en: "Not saved. Check image and descriptions; reload if the library changed. Re-select the file before retrying.",
    ar: "لم يتم الحفظ. راجع الصورة والأوصاف؛ أعد التحميل إذا تغيّرت المكتبة.",
    tr: "Kaydedilemedi. Görseli ve açıklamaları kontrol edin; kütüphane değiştiyse yenileyin. Tekrar denemeden önce dosyayı yeniden seçin.",
  },
  m0024: {
    en: "Image",
    ar: "الصورة",
    tr: "Görsel",
  },
  m0025: {
    en: "Alternative text — English",
    ar: "الوصف البديل — الإنجليزية",
    tr: "Alternatif metin — İngilizce",
  },
  m0026: {
    en: "Alternative text — Arabic",
    ar: "الوصف البديل — العربية",
    tr: "Alternatif metin — Arapça",
  },
  m0027: {
    en: "Saving…",
    ar: "جارٍ الحفظ…",
    tr: "Kaydediliyor…",
  },
  m0028: {
    en: "Save descriptions",
    ar: "حفظ الأوصاف",
    tr: "Açıklamaları kaydet",
  },
  m0029: {
    en: "Upload image",
    ar: "رفع الصورة",
    tr: "Görsel yükle",
  },
  m0030: {
    en: "Draft — not public",
    ar: "مسودة — غير منشورة",
    tr: "Taslak — herkese açık değil",
  },
  m0031: {
    en: " · Unsaved edits",
    ar: " · تعديلات غير محفوظة",
    tr: " · Kaydedilmemiş değişiklikler",
  },
  m0032: {
    en: "Save draft keeps the public article unchanged. Publish replaces its public snapshot. Changing a published slug changes its URL; old URLs will return not found. Unpublish keeps the saved draft; unsaved edits remain in this form.",
    ar: "حفظ المسودة لا يغيّر المقال المنشور. النشر يستبدل نسخته العامة. تغيير الرابط المنشور يغيّر عنوان المقال؛ وتصبح الروابط القديمة غير موجودة. إلغاء النشر يبقي المسودة المحفوظة والتعديلات غير المحفوظة في النموذج.",
    tr: "Taslağı kaydetmek yayımlanan makaleyi değiştirmez. Yayımlama, herkese açık kopyayı değiştirir. Yayımdaki kısa adı değiştirmek URL'yi değiştirir; eski URL bulunamaz. Yayından kaldırma kaydedilmiş taslağı korur; kaydedilmemiş değişiklikler formda kalır.",
  },
  m0033: {
    en: "Article changed or slug already published. Your edits are preserved. Copy your work before reloading.",
    ar: "تغيّر المقال أو الرابط منشور بالفعل. تعديلاتك محفوظة في النموذج. انسخ عملك قبل إعادة التحميل.",
    tr: "Makale değişti veya kısa ad zaten kullanımda. Değişiklikleriniz korundu. Yenilemeden önce çalışmanızı kopyalayın.",
  },
  m0034: {
    en: "Could not save. Check values, confirmation and slug uniqueness. If another editor saved, copy your work then reload.",
    ar: "تعذّر الحفظ. تحقق من القيم والتأكيد وعدم تكرار الرابط. إذا عدّل مستخدم آخر المقال، انسخ عملك ثم أعد التحميل.",
    tr: "Kaydedilemedi. Değerleri, onayı ve kısa adın benzersizliğini kontrol edin. Başka bir düzenleyici kaydettiyse çalışmanızı kopyalayıp yenileyin.",
  },
  m0035: {
    en: "Article published.",
    ar: "تم نشر المقال.",
    tr: "Makale yayımlandı.",
  },
  m0036: {
    en: "Article removed from public view; draft preserved.",
    ar: "أُخفي المقال عن الجمهور مع حفظ المسودة.",
    tr: "Makale yayından kaldırıldı; taslak korundu.",
  },
  m0037: {
    en: "Draft saved.",
    ar: "تم حفظ المسودة.",
    tr: "Taslak kaydedildi.",
  },
  m0038: {
    en: "URL slug",
    ar: "اسم الرابط",
    tr: "URL kısa adı",
  },
  m0039: {
    en: "Lowercase English letters, numbers and hyphens. Required to publish.",
    ar: "حروف إنجليزية صغيرة وأرقام وشرطات. مطلوب للنشر.",
    tr: "Küçük İngilizce harfler, rakamlar ve kısa çizgiler. Yayımlamak için gereklidir.",
  },
  m0040: {
    en: "Title",
    ar: "العنوان",
    tr: "Başlık",
  },
  m0041: {
    en: "Summary",
    ar: "الملخص",
    tr: "Özet",
  },
  m0042: {
    en: "Author (optional)",
    ar: "الكاتب (اختياري)",
    tr: "Yazar (isteğe bağlı)",
  },
  m0043: {
    en: "SEO description (optional)",
    ar: "وصف محركات البحث (اختياري)",
    tr: "SEO açıklaması (isteğe bağlı)",
  },
  m0044: {
    en: "Article body — plain-text paragraphs",
    ar: "نص المقال — فقرات نصية",
    tr: "Makale metni — düz metin paragrafları",
  },
  m0045: {
    en: "Cover image URL",
    ar: "رابط صورة الغلاف",
    tr: "Kapak görseli URL'si",
  },
  m0046: {
    en: "Copy a URL from the media library. Optional; both alt texts are required when a cover is used.",
    ar: "انسخ الرابط من مكتبة الصور. الصورة اختيارية؛ وعند استخدامها يلزم وصفها باللغتين.",
    tr: "Medya kütüphanesinden URL kopyalayın. İsteğe bağlıdır; kapak kullanıldığında iki alternatif metin de gereklidir.",
  },
  m0047: {
    en: "Open media library",
    ar: "فتح مكتبة الصور",
    tr: "Medya kütüphanesini aç",
  },
  m0048: {
    en: "Cover alternative text",
    ar: "وصف صورة الغلاف",
    tr: "Kapak alternatif metni",
  },
  m0049: {
    en: "Toggle current text preview",
    ar: "عرض/إخفاء معاينة النص الحالي",
    tr: "Geçerli metin önizlemesini aç/kapat",
  },
  m0050: {
    en: "Untitled draft",
    ar: "مسودة دون عنوان",
    tr: "Başlıksız taslak",
  },
  m0051: {
    en: "Current form text — not saved or published by previewing. Not a full storefront preview.",
    ar: "نص النموذج الحالي — المعاينة لا تحفظ ولا تنشر. ليست معاينة كاملة للمتجر.",
    tr: "Geçerli form metni — önizleme kaydetmez veya yayımlamaz. Tam mağaza önizlemesi değildir.",
  },
  m0052: {
    en: "Save draft",
    ar: "حفظ المسودة",
    tr: "Taslağı kaydet",
  },
  m0053: {
    en: "I confirm publishing or unpublishing this article.",
    ar: "أؤكد نشر هذا المقال أو إلغاء نشره.",
    tr: "Bu makaleyi yayımlamayı veya yayından kaldırmayı onaylıyorum.",
  },
  m0054: {
    en: "Publish article",
    ar: "نشر المقال",
    tr: "Makaleyi yayımla",
  },
  m0055: {
    en: "Unpublish (keep draft)",
    ar: "إلغاء النشر (مع حفظ المسودة)",
    tr: "Yayından kaldır (taslağı koru)",
  },
  m0056: {
    en: "Public store settings. Use HTTPS image URLs or local asset paths. Never enter passwords or payment keys.",
    ar: "إعدادات عامة لكل المتجر. استخدم روابط HTTPS أو مسارات صور محلية. لا تدخل كلمات مرور أو مفاتيح دفع.",
    tr: "Herkese açık mağaza ayarları. HTTPS görsel URL'leri veya yerel dosya yolları kullanın. Parola veya ödeme anahtarı girmeyin.",
  },
  m0057: {
    en: "Settings saved.",
    ar: "حُفظت الإعدادات.",
    tr: "Ayarlar kaydedildi.",
  },
  m0058: {
    en: "Not saved. Check fields and URLs. If another tab changed settings, reload before retrying.",
    ar: "لم يتم الحفظ. راجع الحقول والروابط ثم حاول مجدداً.",
    tr: "Kaydedilemedi. Alanları ve URL'leri kontrol edin. Başka sekme ayarları değiştirdiyse tekrar denemeden önce yenileyin.",
  },
  m0059: {
    en: "Warning: these color pairs are below 4.5:1 contrast for normal text: ",
    ar: "تحذير: أزواج الألوان التالية أقل من تباين 4.5:1 للنصوص العادية: ",
    tr: "Uyarı: şu renk çiftleri normal metin için 4,5:1 kontrastın altında: ",
  },
  m0060: {
    en: "Enabled languages apply to storefront routes; dashboard language is independent.",
    ar: "تؤثر اللغات المفعّلة في مسارات واجهة المتجر فقط؛ لغة لوحة الإدارة مستقلة.",
    tr: "Etkin diller mağaza rotalarına uygulanır; yönetim panelinin dili bağımsızdır.",
  },
  m0061: {
    en: "Save store branding",
    ar: "حفظ هوية المتجر",
    tr: "Mağaza markasını kaydet",
  },
  m0062: {
    en: "I confirm this live commercial configuration change.",
    ar: "أؤكد هذا التغيير في الإعدادات التجارية الحية.",
    tr: "Bu canlı ticari yapılandırma değişikliğini onaylıyorum.",
  },
  m0063: {
    en: "Calculate taxes automatically using configured tax regions",
    ar: "حساب الضرائب تلقائياً باستخدام مناطق الضرائب المعدّة",
    tr: "Vergileri yapılandırılmış vergi bölgeleriyle otomatik hesapla",
  },
  m0064: {
    en: "Region-specific prices include tax (base prices use the currency setting below)",
    ar: "الأسعار الخاصة بالمنطقة شاملة الضريبة (الأسعار الأساسية تتبع إعداد العملة أدناه)",
    tr: "Bölgeye özel fiyatlara vergi dahildir (temel fiyatlar aşağıdaki para birimi ayarını kullanır)",
  },
  m0065: {
    en: "Tax configuration is not tax advice, VAT registration, an exemption decision or ZATCA e-invoicing compliance. Verify obligations with your accountant. Existing carts keep their original market and currency; new carts use the current default.",
    ar: "إعداد الضريبة ليس استشارة ضريبية أو تسجيل ضريبة قيمة مضافة أو قرار إعفاء أو امتثالاً للفوترة الإلكترونية لدى هيئة الزكاة والضريبة والجمارك. راجع محاسبك. تحتفظ السلال الحالية بسوقها وعملتها؛ وتستخدم السلال الجديدة السوق الافتراضي الحالي.",
    tr: "Vergi yapılandırması vergi danışmanlığı, KDV kaydı, muafiyet kararı veya ZATCA e-fatura uyumluluğu değildir. Yükümlülüklerinizi muhasebecinizle doğrulayın. Mevcut sepetler ilk pazarını ve para birimini korur; yeni sepetler güncel varsayılanı kullanır.",
  },
  m0066: {
    en: "Commerce configuration saved.",
    ar: "تم حفظ الإعدادات التجارية.",
    tr: "Ticaret yapılandırması kaydedildi.",
  },
  m0067: {
    en: "Could not save. Check values and reload to avoid stale changes. Advanced tax configurations must use native administration.",
    ar: "تعذّر الحفظ. تحقق من القيم وأعد التحميل لتجنب تغييرات قديمة. تُدار إعدادات الضرائب المتقدمة من لوحة الإدارة الأصلية.",
    tr: "Kaydedilemedi. Değerleri kontrol edin ve eski değişiklikleri önlemek için yenileyin. Gelişmiş vergi ayarları yerel yönetim arayüzünden yapılmalıdır.",
  },
  m0068: {
    en: "Default storefront market",
    ar: "سوق المتجر الافتراضي",
    tr: "Varsayılan mağaza pazarı",
  },
  m0069: {
    en: "Current currency:",
    ar: "العملة الحالية:",
    tr: "Geçerli para birimi:",
  },
  m0070: {
    en: "Changing market does not convert product prices, add inventory or create shipping rates. Configure a base price and shipping rate in the new currency before switching. Other supported currencies are preserved.",
    ar: "تغيير السوق لا يحوّل أسعار المنتجات ولا يضيف مخزوناً أو أسعار شحن. جهّز أسعار المنتجات والشحن بالعملة الجديدة قبل التبديل. تُحفظ العملات المدعومة الأخرى.",
    tr: "Pazarı değiştirmek fiyatları dönüştürmez, stok eklemez veya kargo ücreti oluşturmaz. Değiştirmeden önce yeni para biriminde temel fiyat ve kargo ücreti ayarlayın. Diğer desteklenen para birimleri korunur.",
  },
  m0071: {
    en: "Default market and currency",
    ar: "السوق والعملة الافتراضيان",
    tr: "Varsayılan pazar ve para birimi",
  },
  m0072: {
    en: "Choose market",
    ar: "اختر السوق",
    tr: "Pazar seçin",
  },
  m0073: {
    en: "Set default market",
    ar: "تعيين السوق الافتراضي",
    tr: "Varsayılan pazarı ayarla",
  },
  m0074: {
    en: "Markets & price tax treatment",
    ar: "الأسواق ومعالجة ضريبة الأسعار",
    tr: "Pazarlar ve fiyatların vergi durumu",
  },
  m0075: {
    en: "Tax changes affect live calculations, not stored product amounts. Review carts after any change.",
    ar: "تؤثر تغييرات الضريبة على الحسابات الحية، لا على مبالغ المنتجات المحفوظة. راجع السلال بعد أي تغيير.",
    tr: "Vergi değişiklikleri kayıtlı tutarları değil, canlı hesaplamaları etkiler. Değişiklikten sonra sepetleri kontrol edin.",
  },
  m0076: {
    en: "Save tax treatment",
    ar: "حفظ المعالجة الضريبية",
    tr: "Vergi uygulamasını kaydet",
  },
  m0077: {
    en: "Missing native price preference — repair in native administration.",
    ar: "تفضيل السعر الأصلي مفقود — أصلحه من لوحة الإدارة الأصلية.",
    tr: "Yerel fiyat tercihi eksik — yerel yönetim arayüzünden düzeltin.",
  },
  m0078: {
    en: "Create market",
    ar: "إنشاء سوق",
    tr: "Pazar oluştur",
  },
  m0079: {
    en: "Market name",
    ar: "اسم السوق",
    tr: "Pazar adı",
  },
  m0080: {
    en: "Currency",
    ar: "العملة",
    tr: "Para birimi",
  },
  m0081: {
    en: "Choose currency",
    ar: "اختر العملة",
    tr: "Para birimi seçin",
  },
  m0082: {
    en: "Countries you sell to",
    ar: "البلدان التي تبيع إليها",
    tr: "Satış yaptığınız ülkeler",
  },
  m0083: {
    en: "Available countries",
    ar: "البلدان المتاحة",
    tr: "Kullanılabilir ülkeler",
  },
  m0084: {
    en: "Create market (not default)",
    ar: "إنشاء السوق (ليس افتراضياً)",
    tr: "Pazar oluştur (varsayılan değil)",
  },
  m0085: {
    en: "Base-price tax inclusion by currency",
    ar: "شمول ضريبة السعر الأساسي حسب العملة",
    tr: "Para birimine göre temel fiyatlarda vergi dahil olma durumu",
  },
  m0086: {
    en: "This applies to all ordinary product and shipping base prices in the chosen currency, across every market using it. Region-specific prices use their region preference instead. Changing this flag does not rewrite stored amounts or existing cart line-item flags. Review fresh carts and any open carts after changes.",
    ar: "ينطبق هذا على أسعار المنتجات والشحن الأساسية بتلك العملة في جميع الأسواق التي تستخدمها. تتبع الأسعار الخاصة بمنطقة إعداد منطقتها بدلاً منه. لا يغيّر هذا المبالغ المحفوظة أو علامات الضريبة في بنود السلال الحالية. راجع السلال الجديدة والمفتوحة بعد التغيير.",
    tr: "Bu ayar, seçili para birimindeki tüm normal ürün ve kargo temel fiyatlarına, bu para birimini kullanan tüm pazarlarda uygulanır. Bölgeye özel fiyatlar kendi bölge tercihini kullanır. Ayarı değiştirmek kayıtlı tutarları veya mevcut sepet kalemlerinin işaretlerini değiştirmez. Yeni ve açık sepetleri kontrol edin.",
  },
  m0087: {
    en: "Tax included",
    ar: "شامل الضريبة",
    tr: "Vergi dahil",
  },
  m0088: {
    en: "Tax added to price",
    ar: "تُضاف الضريبة إلى السعر",
    tr: "Vergi fiyata eklenir",
  },
  m0089: {
    en: "Base prices in this currency include tax",
    ar: "الأسعار الأساسية بهذه العملة شاملة الضريبة",
    tr: "Bu para birimindeki temel fiyatlara vergi dahildir",
  },
  m0090: {
    en: "Save currency tax inclusion",
    ar: "حفظ شمول ضريبة العملة",
    tr: "Para birimi vergi dahil ayarını kaydet",
  },
  m0091: {
    en: "Country default tax / VAT",
    ar: "الضريبة الافتراضية للبلد / القيمة المضافة",
    tr: "Ülke varsayılan vergisi / KDV",
  },
  m0092: {
    en: "Saudi 15% VAT is optional: enter country SA and rate 15 only when applicable. Enter 0 for a 0% default rate; this does not establish a legal exemption. No tax settings change until you confirm and save. Province overrides, tax rules, combined rates and third-party providers are read-only here.",
    ar: "ضريبة السعودية 15٪ اختيارية: اختر SA وأدخل 15 فقط عند انطباقها. أدخل 0 لسعر ضريبة افتراضي 0٪؛ هذا لا يُثبت إعفاءً قانونياً. لا تتغير الإعدادات حتى تؤكد وتحفظ. إعدادات المقاطعات والقواعد والضرائب المركّبة والمزوّدين الخارجيين للقراءة فقط هنا.",
    tr: "Suudi Arabistan %15 KDV isteğe bağlıdır: yalnızca geçerliyse SA ve 15 girin. %0 varsayılan oran için 0 girin; bu yasal muafiyet oluşturmaz. Onaylayıp kaydetmeden vergi ayarları değişmez. İl bazlı istisnalar, vergi kuralları, birleşik oranlar ve üçüncü taraf sağlayıcılar burada salt okunurdur.",
  },
  m0093: {
    en: "No rates",
    ar: "لا توجد نسب",
    tr: "Oran yok",
  },
  m0094: {
    en: "Country",
    ar: "البلد",
    tr: "Ülke",
  },
  m0095: {
    en: "Choose country",
    ar: "اختر البلد",
    tr: "Ülke seçin",
  },
  m0096: {
    en: "Tax label",
    ar: "اسم الضريبة",
    tr: "Vergi etiketi",
  },
  m0097: {
    en: "Tax code",
    ar: "رمز الضريبة",
    tr: "Vergi kodu",
  },
  m0098: {
    en: "Default rate (%) — e.g. 15 or 0",
    ar: "النسبة الافتراضية (٪) — مثلاً 15 أو 0",
    tr: "Varsayılan oran (%) — ör. 15 veya 0",
  },
  m0099: {
    en: "I have verified the applicable tax obligations and understand this replaces the simple country default rate.",
    ar: "تحققت من الالتزامات الضريبية وأفهم أن هذا يستبدل النسبة الافتراضية البسيطة للبلد.",
    tr: "Geçerli vergi yükümlülüklerini doğruladım; bunun basit ülke varsayılan oranını değiştirdiğini anlıyorum.",
  },
  m0100: {
    en: "Save country default tax",
    ar: "حفظ الضريبة الافتراضية للبلد",
    tr: "Ülke varsayılan vergisini kaydet",
  },
  m0101: {
    en: "Drafts remain private until published. Content is plain text, not executable HTML. Empty policies are hidden.",
    ar: "المسودات خاصة حتى النشر. المحتوى نص عادي؛ لا يُنفّذ HTML. السياسات الفارغة لا تظهر.",
    tr: "Taslaklar yayımlanana kadar gizlidir. İçerik çalıştırılabilir HTML değil, düz metindir. Boş politikalar gizlenir.",
  },
  m0102: {
    en: "Not saved. Check values or reload if another tab changed content.",
    ar: "لم يتم الحفظ. راجع القيم أو أعد التحميل إذا تغيّر المحتوى في تبويب آخر.",
    tr: "Kaydedilemedi. Değerleri kontrol edin veya başka sekme içeriği değiştirdiyse yenileyin.",
  },
  m0103: {
    en: "Content published.",
    ar: "نُشر المحتوى.",
    tr: "İçerik yayımlandı.",
  },
  m0104: {
    en: "Draft saved without publishing.",
    ar: "حُفظت المسودة دون نشر.",
    tr: "Taslak yayımlanmadan kaydedildi.",
  },
  m0105: {
    en: "Navigation order",
    ar: "ترتيب روابط التنقّل",
    tr: "Gezinme sırası",
  },
  m0106: {
    en: "Comma-separated keys: home,shop,about,blog,contact. shop is required.",
    ar: "مفاتيح مفصولة بفواصل: home,shop,about,blog,contact. رابط shop مطلوب.",
    tr: "Virgülle ayrılmış anahtarlar: home,shop,about,blog,contact. shop zorunludur.",
  },
  m0107: {
    en: "Homepage sections and footer",
    ar: "أقسام الصفحة والتذييل",
    tr: "Ana sayfa bölümleri ve alt bilgi",
  },
  m0108: {
    en: "Home section keys: products,why,help,popular,showcase,journal. This controls visibility; theme order stays fixed. Empty featured handles retain the default selection.",
    ar: "أقسام الرئيسية المتاحة: products,why,help,popular,showcase,journal. هذا يتحكّم بالإظهار فقط؛ ترتيب القالب ثابت. اختيار منتجات فارغ يبقي الاختيار الافتراضي.",
    tr: "Ana sayfa anahtarları: products,why,help,popular,showcase,journal. Görünürlüğü kontrol eder; tema sırası sabit kalır. Öne çıkan ürün kısa adları boşsa varsayılan seçim korunur.",
  },
  m0109: {
    en: "Visible homepage sections",
    ar: "أقسام الرئيسية الظاهرة",
    tr: "Görünür ana sayfa bölümleri",
  },
  m0110: {
    en: "Featured products — choose up to three",
    ar: "المنتجات المميزة — اختر حتى ثلاثة",
    tr: "Öne çıkan ürünler — en fazla üç seçin",
  },
  m0111: {
    en: "Footer column links",
    ar: "روابط عمود التذييل",
    tr: "Alt bilgi sütun bağlantıları",
  },
  m0112: {
    en: "Choose the pages shown in each footer column. Leave a column empty to hide it.",
    ar: "اختر الصفحات التي تظهر في كل عمود بالتذييل. اترك العمود فارغًا لإخفائه.",
    tr: "Her alt bilgi sütununda gösterilecek sayfaları seçin. Sütunu gizlemek için boş bırakın.",
  },
  m0113: {
    en: "Hero and product showcase images",
    ar: "صور الواجهة وعرض المنتجات",
    tr: "Ana vitrin ve ürün tanıtım görselleri",
  },
  m0114: {
    en: "Paste URLs from the media library. Backgrounds are decorative; image descriptions are required in both languages. The first slides are used according to the count.",
    ar: "الصق روابط من مكتبة الصور. الخلفيات زخرفية؛ أوصاف الصور مطلوبة باللغتين. تستخدم الشرائح الأولى بحسب العدد المحدد.",
    tr: "Medya kütüphanesinden URL yapıştırın. Arka planlar dekoratiftir; görsel açıklamaları iki dilde de gereklidir. Seçilen sayıya göre ilk slaytlar kullanılır.",
  },
  m0115: {
    en: "Slide count",
    ar: "عدد الشرائح",
    tr: "Slayt sayısı",
  },
  m0116: {
    en: "Slide",
    ar: "شريحة",
    tr: "Slayt",
  },
  m0117: {
    en: "Published product handle — optional",
    ar: "معرّف منتج منشور — اختياري",
    tr: "Yayımlanmış ürün kısa adı — isteğe bağlı",
  },
  m0118: {
    en: "Name — English",
    ar: "الاسم — الإنجليزية",
    tr: "Ad — İngilizce",
  },
  m0119: {
    en: "Name — Arabic",
    ar: "الاسم — العربية",
    tr: "Ad — Arapça",
  },
  m0120: {
    en: "Showcase image URL",
    ar: "رابط صورة عرض المنتج",
    tr: "Vitrin görseli URL'si",
  },
  m0121: {
    en: "Hero product image URL",
    ar: "رابط صورة الواجهة",
    tr: "Ana ürün görseli URL'si",
  },
  m0122: {
    en: "Background image URL",
    ar: "رابط صورة الخلفية",
    tr: "Arka plan görseli URL'si",
  },
  m0123: {
    en: "Section images",
    ar: "صور الأقسام",
    tr: "Bölüm görselleri",
  },
  m0124: {
    en: "Why image URL",
    ar: "صورة المزايا",
    tr: "Neden biz görseli URL'si",
  },
  m0125: {
    en: "Lifestyle main image URL",
    ar: "صورة الاستخدام الرئيسية",
    tr: "Yaşam tarzı ana görseli URL'si",
  },
  m0126: {
    en: "Decorative image 2 URL",
    ar: "صورة زخرفية ثانية",
    tr: "Dekoratif görsel 2 URL'si",
  },
  m0127: {
    en: "Decorative image 3 URL",
    ar: "صورة زخرفية ثالثة",
    tr: "Dekoratif görsel 3 URL'si",
  },
  m0128: {
    en: "Product targets can be drafted before the products are ready. Publishing requires published products in the store default sales channel. An empty slide target keeps the search link.",
    ar: "يمكن حفظ أهداف منتجات كمسودة قبل نشرها. للنشر، يجب أن تكون المنتجات منشورة ومرتبطة بقناة المتجر الافتراضية. ترك هدف الشريحة فارغاً يبقي رابط البحث.",
    tr: "Ürün hedefleri ürünler hazır olmadan taslaklaştırılabilir. Yayımlamak için mağazanın varsayılan satış kanalında yayındaki ürünler gerekir. Boş slayt hedefi arama bağlantısını korur.",
  },
  m0129: {
    en: "Hero buttons link to Shop and About. Hiding a navigation link does not delete the page.",
    ar: "زرا الواجهة يقودان للتسوّق ومن نحن. إخفاء رابط من القائمة لا يحذف الصفحة.",
    tr: "Ana vitrin düğmeleri Mağaza ve Hakkımızda sayfalarına gider. Gezinme bağlantısını gizlemek sayfayı silmez.",
  },
  m0130: {
    en: "Publish content",
    ar: "نشر المحتوى",
    tr: "İçeriği yayımla",
  },
  m0131: {
    en: "Preview current edits",
    ar: "معاينة التعديلات الحالية",
    tr: "Geçerli düzenlemeleri önizle",
  },
  m0132: {
    en: "Read-only storefront preview",
    ar: "معاينة المتجر للقراءة فقط",
    tr: "Salt okunur mağaza önizlemesi",
  },
  m0133: {
    en: "Preview diagnostic",
    ar: "فحص المعاينة",
    tr: "Önizleme tanısı",
  },
  m0134: {
    en: "Temporary disposable-cookie test; no passwords or session tokens.",
    ar: "اختبار مؤقّت بلا كلمات مرور أو رموز جلسة.",
    tr: "Geçici, tek kullanımlık çerez testi; parola veya oturum belirteci içermez.",
  },
  m0135: {
    en: "Unnamed customer",
    ar: "عميل بلا اسم",
    tr: "Adsız müşteri",
  },
  m0136: {
    en: "Some display fields were shortened or cleaned; original records were not changed.",
    ar: "تم اختصار أو تنقية بعض حقول العرض؛ لم تتغير البيانات الأصلية.",
    tr: "Bazı görüntüleme alanları kısaltıldı veya temizlendi; özgün kayıtlar değiştirilmedi.",
  },
  m0137: {
    en: "Customers",
    ar: "العملاء",
    tr: "Müşteriler",
  },
  m0138: {
    en: "View and search registered customers. Account details, passwords and marketing consent cannot be changed here. Guest orders without a customer account are not listed.",
    ar: "اعرض العملاء المسجلين وابحث عنهم. لا يمكن تغيير بيانات الحساب أو كلمات المرور أو الموافقة التسويقية هنا. طلبات الضيوف بلا حساب عميل غير مدرجة.",
    tr: "Kayıtlı müşterileri görüntüleyin ve arayın. Hesap bilgileri, parolalar ve pazarlama izni burada değiştirilemez. Müşteri hesabı olmayan misafir siparişleri listelenmez.",
  },
  m0139: {
    en: "Search name, company or email",
    ar: "بحث بالاسم أو الشركة أو البريد",
    tr: "Ad, şirket veya e-posta ara",
  },
  m0140: {
    en: "Native record type",
    ar: "نوع السجل الأصلي",
    tr: "Yerel kayıt türü",
  },
  m0141: {
    en: "All",
    ar: "الكل",
    tr: "Tümü",
  },
  m0142: {
    en: "Account record",
    ar: "سجل حساب",
    tr: "Hesap kaydı",
  },
  m0143: {
    en: "Guest record",
    ar: "سجل ضيف",
    tr: "Misafir kaydı",
  },
  m0144: {
    en: "Search",
    ar: "بحث",
    tr: "Ara",
  },
  m0145: {
    en: "Customers unavailable. Check filters and try again.",
    ar: "تعذر تحميل العملاء. تحقق من المرشحات ثم أعد المحاولة.",
    tr: "Müşteriler kullanılamıyor. Filtreleri kontrol edip tekrar deneyin.",
  },
  m0146: {
    en: "Matching records:",
    ar: "السجلات المطابقة:",
    tr: "Eşleşen kayıtlar:",
  },
  m0147: {
    en: "No matching records.",
    ar: "لا توجد سجلات مطابقة.",
    tr: "Eşleşen kayıt yok.",
  },
  m0148: {
    en: "Customer records — account verification is not shown",
    ar: "سجلات العملاء — لا تعرض حالات التحقق من الحساب",
    tr: "Müşteri kayıtları — hesap doğrulaması gösterilmez",
  },
  m0149: {
    en: "Customer",
    ar: "العميل",
    tr: "Müşteri",
  },
  m0150: {
    en: "Email and phone",
    ar: "البريد والهاتف",
    tr: "E-posta ve telefon",
  },
  m0151: {
    en: "Record type",
    ar: "نوع السجل",
    tr: "Kayıt türü",
  },
  m0152: {
    en: "Created (UTC)",
    ar: "تاريخ الإنشاء (UTC)",
    tr: "Oluşturulma (UTC)",
  },
  m0153: {
    en: "Customer pages",
    ar: "صفحات العملاء",
    tr: "Müşteri sayfaları",
  },
  m0154: {
    en: "Previous",
    ar: "السابق",
    tr: "Önceki",
  },
  m0155: {
    en: "Next",
    ar: "التالي",
    tr: "Sonraki",
  },
  m0156: {
    en: "Page offsets are capped at 10,000; narrow the search for older records.",
    ar: "إزاحات الصفحات محدودة بـ ١٠٠٠٠؛ ضيّق البحث للوصول إلى سجلات أقدم.",
    tr: "Sayfa başlangıçları 10.000 ile sınırlıdır; eski kayıtlar için aramayı daraltın.",
  },
  m0157: {
    en: "Customer record",
    ar: "سجل العميل",
    tr: "Müşteri kaydı",
  },
  m0158: {
    en: "Back to customers",
    ar: "العودة إلى العملاء",
    tr: "Müşterilere dön",
  },
  m0159: {
    en: "Customer record unavailable.",
    ar: "سجل العميل غير متاح.",
    tr: "Müşteri kaydı kullanılamıyor.",
  },
  m0160: {
    en: "Read-only view. Record type does not prove email/identity verification or marketing consent.",
    ar: "عرض للقراءة فقط. نوع السجل لا يثبت التحقق من البريد أو الهوية ولا الموافقة التسويقية.",
    tr: "Salt okunur görünüm. Kayıt türü e-posta/kimlik doğrulamasını veya pazarlama iznini kanıtlamaz.",
  },
  m0161: {
    en: "ID",
    ar: "المعرّف",
    tr: "Kimlik",
  },
  m0162: {
    en: "Company",
    ar: "الشركة",
    tr: "Şirket",
  },
  m0163: {
    en: "Email",
    ar: "البريد",
    tr: "E-posta",
  },
  m0164: {
    en: "Phone",
    ar: "الهاتف",
    tr: "Telefon",
  },
  m0165: {
    en: "Updated (UTC)",
    ar: "آخر تحديث (UTC)",
    tr: "Güncellenme (UTC)",
  },
  m0166: {
    en: "Saved addresses",
    ar: "العناوين المحفوظة",
    tr: "Kayıtlı adresler",
  },
  m0167: {
    en: "These are current saved addresses, not changes to historical order addresses.",
    ar: "هذه عناوين السجل الحالية، وليست تعديلًا لعناوين الطلبات السابقة.",
    tr: "Bunlar güncel kayıtlı adreslerdir; geçmiş sipariş adreslerini değiştirmez.",
  },
  m0168: {
    en: "No addresses on this page.",
    ar: "لا توجد عناوين في هذه الصفحة.",
    tr: "Bu sayfada adres yok.",
  },
  m0169: {
    en: "Saved address",
    ar: "عنوان محفوظ",
    tr: "Kayıtlı adres",
  },
  m0170: {
    en: "Default shipping address",
    ar: "عنوان الشحن الافتراضي",
    tr: "Varsayılan teslimat adresi",
  },
  m0171: {
    en: "Default billing address",
    ar: "عنوان الفوترة الافتراضي",
    tr: "Varsayılan fatura adresi",
  },
  m0172: {
    en: "Address pages",
    ar: "صفحات العناوين",
    tr: "Adres sayfaları",
  },
  m0173: {
    en: "Orders linked to this customer",
    ar: "الطلبات المرتبطة بالعميل",
    tr: "Bu müşteriye bağlı siparişler",
  },
  m0174: {
    en: "Linked by customer ID only, never by email matching. Draft/deleted orders are excluded. Amounts are current accounting per currency; unlike currencies are not combined. Order status is not payment or shipping status.",
    ar: "الربط بمعرّف العميل فقط، وليس بتطابق البريد. تُستبعد المسودات والطلبات المحذوفة. المبالغ من المحاسبة الحالية لكل عملة دون جمع عملات مختلفة. لا تعني حالة الطلب حالة الدفع أو الشحن.",
    tr: "Yalnızca müşteri kimliğiyle bağlanır, e-postayla eşleştirilmez. Taslak/silinmiş siparişler hariçtir. Tutarlar para birimi başına güncel muhasebedir; farklı para birimleri birleştirilmez. Sipariş durumu, ödeme veya kargo durumu değildir.",
  },
  m0175: {
    en: "No orders on this page.",
    ar: "لا توجد طلبات في هذه الصفحة.",
    tr: "Bu sayfada sipariş yok.",
  },
  m0176: {
    en: "Customer orders and current accounting",
    ar: "طلبات العميل والمحاسبة الحالية",
    tr: "Müşteri siparişleri ve güncel muhasebe",
  },
  m0177: {
    en: "Order",
    ar: "الطلب",
    tr: "Sipariş",
  },
  m0178: {
    en: "Native status",
    ar: "الحالة الأصلية",
    tr: "Yerel durum",
  },
  m0179: {
    en: "Current accounting",
    ar: "المحاسبة الحالية",
    tr: "Güncel muhasebe",
  },
  m0180: {
    en: "Accounting unavailable; not zero.",
    ar: "المحاسبة غير متاحة؛ ليست صفرًا.",
    tr: "Muhasebe kullanılamıyor; sıfır değildir.",
  },
  m0181: {
    en: "Current total",
    ar: "الإجمالي الحالي",
    tr: "Güncel toplam",
  },
  m0182: {
    en: "Paid",
    ar: "المدفوع",
    tr: "Ödenen",
  },
  m0183: {
    en: "Refunded",
    ar: "المسترد",
    tr: "İade edilen",
  },
  m0184: {
    en: "Customer order pages",
    ar: "صفحات طلبات العميل",
    tr: "Müşteri sipariş sayfaları",
  },
  m0185: {
    en: "Merchant sandbox checkout",
    ar: "الدفع التجريبي بحساب التاجر",
    tr: "Satıcı test ödemesi",
  },
  m0186: {
    en: "Selected gateway:",
    ar: "البوابة المحددة:",
    tr: "Seçili ağ geçidi:",
  },
  m0187: {
    en: "None — new checkouts disabled",
    ar: "لا توجد — الدفع الجديد معطل",
    tr: "Yok — yeni ödemeler devre dışı",
  },
  m0188: {
    en: "Account read check:",
    ar: "فحص قراءة الحساب:",
    tr: "Hesap okuma kontrolü:",
  },
  m0189: {
    en: "Verify saved test credentials, then explicitly enable this gateway for NEW test checkouts. Saving/replacing a draft alone never switches the active account. Disabling stops new sessions, not existing payments/refunds. No merchant key edits or redeploy are needed after installation.",
    ar: "تحقق من بيانات الاختبار المحفوظة ثم فعّل البوابة صراحة لعمليات الدفع التجريبية الجديدة. حفظ المسودة أو استبدالها لا يبدل الحساب النشط. التعطيل يمنع الجلسات الجديدة ولا يلغي الدفعات والاستردادات السابقة. لا يلزم تعديل مفاتيح النشر أو إعادة النشر بعد التثبيت.",
    tr: "Kayıtlı test bilgilerini doğrulayın, ardından bu ağ geçidini YENİ test ödemeleri için açıkça etkinleştirin. Taslak kaydetmek/değiştirmek etkin hesabı değiştirmez. Devre dışı bırakmak yeni oturumları durdurur; mevcut ödeme/iadeleri değil. Kurulumdan sonra anahtar düzenleme veya yeniden dağıtım gerekmez.",
  },
  m0190: {
    en: "Read access is not proof of payment readiness, matching publishable keys, domain/webhook setup or wallet approval. These remain separate merchant/provider checks. Live conventional checkout remains blocked. NOWPayments has separate isolated-staging controls when installed.",
    ar: "صلاحية القراءة لا تثبت جاهزية الدفع أو تطابق المفاتيح العامة أو إعداد النطاق والإشعارات أو اعتماد المحافظ. تظل هذه فحوصاً منفصلة. الدفع الفعلي للبوابات التقليدية محظور. تتوفر أدوات منفصلة لاختبار NOWPayments المعزول عند تثبيتها.",
    tr: "Okuma erişimi; ödemeye hazır olma, eşleşen açık anahtarlar, alan adı/webhook ayarı veya cüzdan onayı kanıtı değildir. Bunlar ayrı satıcı/sağlayıcı kontrolleridir. Canlı geleneksel ödeme engellidir. Kuruluysa NOWPayments ayrı yalıtılmış test kontrollerini kullanır.",
  },
  m0191: {
    en: "No change confirmed. Reload current revisions and verify owner/password/MFA, saved test credentials and fresh account read. Never repeat an uncertain payment.",
    ar: "لم يُؤكد التغيير. أعد تحميل الإصدارات وتحقق من المالك وكلمة المرور والمصادقة وبيانات الاختبار وفحص القراءة الحديث. لا تكرر دفعة مجهولة النتيجة.",
    tr: "Değişiklik doğrulanmadı. Güncel sürümleri yenileyin; sahip/parola/MFA, kayıtlı test bilgileri ve yeni hesap okumasını doğrulayın. Belirsiz ödemeyi tekrarlamayın.",
  },
  m0192: {
    en: "Account read confirmed. Review gateway prerequisites before enabling sandbox checkout.",
    ar: "تم تأكيد قراءة الحساب. راجع متطلبات البوابة قبل تفعيل الدفع التجريبي.",
    tr: "Hesap okuması doğrulandı. Test ödemesini açmadan önce ağ geçidi ön koşullarını inceleyin.",
  },
  m0193: {
    en: "Sandbox gateway selected. Existing sessions retain their original account.",
    ar: "تم اختيار البوابة التجريبية. تحتفظ الجلسات السابقة بحسابها الأصلي.",
    tr: "Test ağ geçidi seçildi. Mevcut oturumlar ilk hesabını korur.",
  },
  m0194: {
    en: "New merchant checkouts disabled. Existing obligations remain recoverable.",
    ar: "تم تعطيل الدفعات الجديدة. تبقى التزامات الدفع السابقة قابلة للمتابعة.",
    tr: "Yeni satıcı ödemeleri kapatıldı. Mevcut yükümlülükler kurtarılabilir durumda kalır.",
  },
  m0195: {
    en: "Your staff password",
    ar: "كلمة مرور الموظف",
    tr: "Hesap parolanız",
  },
  m0196: {
    en: "Authenticator code if enabled",
    ar: "رمز المصادقة إن كانت مفعلة",
    tr: "Etkinse kimlik doğrulama kodu",
  },
  m0197: {
    en: "I understand this changes NEW sandbox checkouts only and does not cancel existing payment obligations.",
    ar: "أفهم أن هذا يغير الدفعات التجريبية الجديدة فقط ولا يلغي التزامات الدفع السابقة.",
    tr: "Bunun yalnızca YENİ test ödemelerini değiştirdiğini ve mevcut ödeme yükümlülüklerini iptal etmediğini anlıyorum.",
  },
  m0198: {
    en: "1. Verify account read",
    ar: "١. التحقق من قراءة الحساب",
    tr: "1. Hesap okumasını doğrula",
  },
  m0199: {
    en: "2. Enable this sandbox gateway",
    ar: "٢. تفعيل البوابة التجريبية",
    tr: "2. Bu test ağ geçidini etkinleştir",
  },
  m0200: {
    en: "Disable NEW merchant checkouts",
    ar: "تعطيل الدفعات الجديدة",
    tr: "YENİ satıcı ödemelerini kapat",
  },
  m0201: {
    en: "API key",
    ar: "مفتاح API",
    tr: "API anahtarı",
  },
  m0202: {
    en: "Secret API key",
    ar: "مفتاح API السري",
    tr: "Gizli API anahtarı",
  },
  m0203: {
    en: "Publishable key",
    ar: "المفتاح القابل للنشر",
    tr: "Yayımlanabilir anahtar",
  },
  m0204: {
    en: "Webhook secret",
    ar: "سر إشعارات الويب",
    tr: "Webhook sırrı",
  },
  m0205: {
    en: "Save encrypted account credentials",
    ar: "حفظ بيانات الحساب المشفّرة",
    tr: "Hesap bilgilerini şifreleyerek kaydet",
  },
  m0206: {
    en: "Saving only creates a credential draft. It does not verify the account, register webhooks, enable checkout or replace a selected account. Use the separate sandbox activation controls when installed. Existing sessions keep their original account.",
    ar: "الحفظ ينشئ مسودة بيانات فقط ولا يتحقق من الحساب أو يسجل إشعارات الويب أو يفعّل الدفع أو يستبدل الحساب المحدد. استخدم أدوات تفعيل الاختبار المنفصلة إن كانت مثبتة. تحتفظ الجلسات السابقة بحسابها الأصلي.",
    tr: "Kaydetmek yalnızca kimlik bilgisi taslağı oluşturur. Hesabı doğrulamaz, webhook kaydetmez, ödemeyi açmaz veya seçili hesabı değiştirmez. Kuruluysa ayrı test etkinleştirme kontrollerini kullanın. Mevcut oturumlar ilk hesabını korur.",
  },
  m0207: {
    en: "Environment:",
    ar: "البيئة:",
    tr: "Ortam:",
  },
  m0208: {
    en: "Test / sandbox",
    ar: "اختبار / بيئة تجريبية",
    tr: "Test / deneme ortamı",
  },
  m0209: {
    en: "Live credentials — not activated",
    ar: "بيانات فعلية — غير مفعّلة",
    tr: "Canlı kimlik bilgileri — etkin değil",
  },
  m0210: {
    en: "Draft status:",
    ar: "حالة المسودة:",
    tr: "Taslak durumu:",
  },
  m0211: {
    en: "Saved, not verified",
    ar: "محفوظة، غير متحقق منها",
    tr: "Kaydedildi, doğrulanmadı",
  },
  m0212: {
    en: "Disabled",
    ar: "معطلة",
    tr: "Devre dışı",
  },
  m0213: {
    en: "Encrypted draft saved. Keys have been cleared from this form. Next: checkout integration and verification are still required before activation.",
    ar: "حُفظت المسودة المشفّرة وأُزيلت المفاتيح من النموذج. التالي: يلزم استكمال التكامل والتحقق قبل التفعيل.",
    tr: "Şifreli taslak kaydedildi. Anahtarlar formdan temizlendi. Sonraki adım: etkinleştirmeden önce ödeme entegrasyonu ve doğrulama gereklidir.",
  },
  m0214: {
    en: "Draft disabled. Historical credentials are retained securely for audit; this does not disable an existing deployment-configured gateway.",
    ar: "عُطّلت المسودة. يحتفظ السجل بالبيانات بأمان للتدقيق؛ هذا لا يعطّل بوابة مُعدّة بإعدادات النشر.",
    tr: "Taslak devre dışı. Geçmiş bilgiler denetim için güvenle korunur; bu işlem dağıtımda yapılandırılmış mevcut ağ geçidini kapatmaz.",
  },
  m0215: {
    en: "Could not change the draft. Reload for the current revision, verify owner access/password/MFA and retry later. No secret values are returned.",
    ar: "تعذر تغيير المسودة. أعد تحميل أحدث إصدار وتحقق من صلاحية المالك وكلمة المرور والمصادقة ثم حاول لاحقاً. لا تُعاد قيم الأسرار.",
    tr: "Taslak değiştirilemedi. Güncel sürüm için yenileyin; sahip erişimini/parolayı/MFA'yı kontrol edip sonra deneyin. Gizli değerler döndürülmez.",
  },
  m0216: {
    en: "Enter every credential to save or replace a draft. Leave gateway fields blank when disabling. Saved keys are never prefilled. Do not use your provider account password.",
    ar: "أدخل جميع بيانات الربط لحفظ المسودة أو استبدالها. اترك حقول البوابة فارغة عند التعطيل. لا نعيد ملء المفاتيح المحفوظة. لا تستخدم كلمة مرور حساب المزود.",
    tr: "Taslak kaydetmek veya değiştirmek için tüm bilgileri girin. Devre dışı bırakırken ağ geçidi alanlarını boş bırakın. Kayıtlı anahtarlar önceden doldurulmaz. Sağlayıcı hesabınızın parolasını kullanmayın.",
  },
  m0217: {
    en: "Your staff account password to confirm",
    ar: "كلمة مرور حساب الموظف للتأكيد",
    tr: "Onaylamak için hesap parolanız",
  },
  m0218: {
    en: "Authenticator code, if MFA is enabled",
    ar: "رمز المصادقة إذا كانت مفعّلة",
    tr: "MFA etkinse kimlik doğrulama kodu",
  },
  m0219: {
    en: "I am saving live account credentials as an inactive draft, not enabling live checkout.",
    ar: "أحفظ بيانات حساب فعلية كمسودة غير نشطة ولا أفعّل الدفع الفعلي.",
    tr: "Canlı hesap bilgilerini etkin olmayan taslak olarak kaydediyorum; canlı ödemeyi açmıyorum.",
  },
  m0220: {
    en: "Save encrypted draft — no activation",
    ar: "حفظ مسودة مشفّرة — دون تفعيل",
    tr: "Şifreli taslağı kaydet — etkinleştirme yok",
  },
  m0221: {
    en: "I confirm disabling this stored draft only.",
    ar: "أؤكد تعطيل هذه المسودة المحفوظة فقط.",
    tr: "Yalnızca bu kayıtlı taslağı kapatmayı onaylıyorum.",
  },
  m0222: {
    en: "Disable draft",
    ar: "تعطيل المسودة",
    tr: "Taslağı kapat",
  },
  m0223: {
    en: "Ready for confirmation",
    ar: "جاهز للتأكيد",
    tr: "Onaya hazır",
  },
  m0224: {
    en: "Invalid — not imported",
    ar: "غير صالح — لم يُستورد",
    tr: "Geçersiz — içe aktarılmadı",
  },
  m0225: {
    en: "Queued",
    ar: "في قائمة الانتظار",
    tr: "Kuyrukta",
  },
  m0226: {
    en: "Processing / in-flight result may be uncertain",
    ar: "قيد المعالجة / قد تكون النتيجة غير مؤكدة",
    tr: "İşleniyor / devam eden işlemin sonucu belirsiz olabilir",
  },
  m0227: {
    en: "Complete — drafts only",
    ar: "مكتمل — مسودات فقط",
    tr: "Tamamlandı — yalnızca taslaklar",
  },
  m0228: {
    en: "Partial or uncertain — review required; do not blindly retry",
    ar: "جزئي أو غير مؤكد — يلزم المراجعة؛ لا تُعد المحاولة دون فحص",
    tr: "Kısmi veya belirsiz — inceleme gerekli; körlemesine tekrar denemeyin",
  },
  m0229: {
    en: "Stopped — an in-flight item may still finish",
    ar: "أُوقف — قد يكتمل عنصر قيد التنفيذ",
    tr: "Durduruldu — devam eden bir öğe yine de tamamlanabilir",
  },
  m0230: {
    en: "Preview expired",
    ar: "انتهت صلاحية المعاينة",
    tr: "Önizlemenin süresi doldu",
  },
  m0231: {
    en: "Pending",
    ar: "قيد الانتظار",
    tr: "Bekliyor",
  },
  m0232: {
    en: "Draft and initial stock created",
    ar: "أُنشئت المسودة والمخزون الأولي",
    tr: "Taslak ve başlangıç stoku oluşturuldu",
  },
  m0233: {
    en: "Not started / rejected",
    ar: "لم يبدأ / مرفوض",
    tr: "Başlatılmadı / reddedildi",
  },
  m0234: {
    en: "Bulk product upload",
    ar: "رفع المنتجات بالجملة",
    tr: "Toplu ürün yükleme",
  },
  m0235: {
    en: "Back to products",
    ar: "العودة للمنتجات",
    tr: "Ürünlere dön",
  },
  m0236: {
    en: "1. Download and fill the template",
    ar: "١. تنزيل النموذج وتعبئته",
    tr: "1. Şablonu indirip doldurun",
  },
  m0237: {
    en: "Download enabled currencies, shipping point and category/collection reference IDs (CSV; first 250 each)",
    ar: "تنزيل العملات المفعلة ونقطة الشحن ومعرّفات التصنيفات والمجموعات (CSV؛ أول ٢٥٠ لكل نوع)",
    tr: "Etkin para birimleri, kargo noktası ve kategori/koleksiyon kimliklerini indir (CSV; her biri ilk 250)",
  },
  m0238: {
    en: "Create-only: existing handles/SKUs are rejected. Every new product stays a draft with tracked stock and no backorders. Nothing is published or overwritten. One row per variant, grouped by handle; repeat identical product fields. One price/currency per variant. Up to 200 rows, 50 products, 20 variants/product and 256 KiB.",
    ar: "إنشاء فقط: تُرفض معرّفات المنتجات ووحدات SKU الموجودة. تبقى المنتجات مسودات مع تتبع المخزون ودون طلب مؤجل. لا نشر ولا استبدال. صف لكل متغير، مجمّع حسب handle مع تكرار بيانات المنتج نفسها. سعر وعملة واحدة لكل متغير. الحد ٢٠٠ صف و٥٠ منتجاً و٢٠ متغيراً للمنتج و٢٥٦ كيلوبايت.",
    tr: "Yalnızca oluşturma: mevcut kısa adlar/SKU'lar reddedilir. Her yeni ürün stok takibi açık, ön sipariş kapalı taslak olarak kalır. Hiçbir şey yayımlanmaz veya üzerine yazılmaz. Kısa ada göre gruplanmış, varyant başına bir satır; ürün alanlarını aynı tekrarlayın. Varyant başına bir fiyat/para birimi. En fazla 200 satır, 50 ürün, ürün başına 20 varyant ve 256 KiB.",
  },
  taxProfileSaudi: {
    en: "Saudi Arabia: VAT setup. Review registration, the suggested standard rate and any product or shipping exceptions before saving. ZATCA e-invoicing is a separate requirement where applicable.",
    ar: "السعودية: إعداد ضريبة القيمة المضافة. راجع التسجيل والمعدل القياسي المقترح واستثناءات المنتجات أو الشحن قبل الحفظ. الفوترة الإلكترونية لدى هيئة الزكاة والضريبة والجمارك متطلب مستقل عند انطباقه.",
    tr: "Suudi Arabistan: KDV kurulumu. Kaydetmeden önce kaydı, önerilen standart oranı ve ürün veya kargo istisnalarını inceleyin. Gerektiğinde ZATCA e-fatura ayrı bir yükümlülüktür.",
  },
  taxProfileTurkey: {
    en: "Türkiye: KDV setup. Review registration and the applicable product rates; a standard-rate suggestion does not replace reduced-rate or exemption rules. Turkish invoicing obligations are separate from ZATCA.",
    ar: "تركيا: إعداد ضريبة KDV. راجع التسجيل ومعدلات المنتجات المطبقة؛ اقتراح المعدل القياسي لا يحل محل قواعد المعدلات المخفضة أو الإعفاءات. متطلبات الفوترة التركية مستقلة عن ZATCA.",
    tr: "Türkiye: KDV kurulumu. Vergi kaydını ve geçerli ürün oranlarını inceleyin; standart oran önerisi indirimli oran veya istisna kurallarının yerine geçmez. Türkiye'deki faturalama yükümlülükleri ZATCA'dan ayrıdır.",
  },
  taxProfileUS: {
    en: "United States: state and local sales-tax setup is required. There is no single country-wide VAT rate to apply. Review registration obligations, destination jurisdictions and product exemptions. This simple country-rate form cannot configure those rules; existing settings remain unchanged.",
    ar: "الولايات المتحدة: يلزم إعداد ضريبة المبيعات حسب الولاية والمنطقة. لا يوجد معدل واحد لضريبة القيمة المضافة للبلد كله. راجع التسجيل وجهة البيع وإعفاءات المنتجات. هذا النموذج البسيط لا يضبط تلك القواعد؛ تبقى الإعدادات الحالية دون تغيير.",
    tr: "Amerika Birleşik Devletleri: eyalet ve yerel satış vergisi kurulumu gerekir. Ülke genelinde uygulanacak tek bir KDV oranı yoktur. Kayıt yükümlülüklerini, teslimat bölgelerini ve ürün istisnalarını inceleyin. Bu basit ülke oranı formu bu kuralları yapılandıramaz; mevcut ayarlar değişmez.",
  },
  taxProfileOther: {
    en: "Review this country's registration, tax rates and invoicing obligations before enabling collection. No fiscal integration is selected automatically for an unsupported country.",
    ar: "راجع التسجيل والمعدلات ومتطلبات الفوترة لهذا البلد قبل تفعيل التحصيل. لا يتم اختيار تكامل مالي تلقائياً لبلد غير مدعوم.",
    tr: "Tahsilatı etkinleştirmeden önce bu ülkenin kayıt, vergi oranı ve faturalama yükümlülüklerini inceleyin. Desteklenmeyen bir ülke için mali entegrasyon otomatik seçilmez.",
  },
  taxProfileZatcaPending: {
    en: "ZATCA invoice issuance is not available in this release. Saving VAT settings does not activate signed invoices, QR codes or authority submission. The internal sandbox preparation ledger is not legal invoicing.",
    ar: "إصدار فواتير ZATCA غير متاح في هذا الإصدار. حفظ إعدادات الضريبة لا يفعّل الفواتير الموقعة أو رموز QR أو الإرسال للهيئة. سجل التحضير الداخلي للاختبار ليس فوترة قانونية.",
    tr: "Bu sürümde ZATCA fatura düzenleme kullanılamaz. KDV ayarlarını kaydetmek imzalı fatura, QR kod veya kuruma gönderimi etkinleştirmez. Dahili test hazırlık kaydı yasal faturalama değildir.",
  },
  taxSetupDefaultName: { en: "Tax", ar: "ضريبة", tr: "Vergi" },
  taxSetupTitle: {
    en: "Set up automatic tax for a market",
    ar: "إعداد الضريبة التلقائية لسوق",
    tr: "Pazar için otomatik vergi ayarla",
  },
  taxSetupIntro: {
    en: "Choose a single-country market. Saved settings or a reference suggestion fill the fields; nothing is applied until you review and save. Country alone does not determine your tax obligations.",
    ar: "اختر سوقاً لبلد واحد. تُملأ الحقول بالإعدادات المحفوظة أو باقتراح مرجعي؛ لا يُطبق شيء قبل المراجعة والحفظ. البلد وحده لا يحدد التزاماتك الضريبية.",
    tr: "Tek ülkeli bir pazar seçin. Alanlar kayıtlı ayarlarla veya referans önerisiyle dolar; inceleyip kaydetmeden hiçbir şey uygulanmaz. Ülke tek başına vergi yükümlülüğünüzü belirlemez.",
  },
  taxSetupAdvanced: {
    en: "This guide needs one country and a simple system tax setup. For multi-country markets, provincial/product-specific rules or another tax provider, review each country's configuration below; this guide will not replace it.",
    ar: "يتطلب هذا الدليل بلداً واحداً وإعداد ضريبة بسيطاً. للأسواق متعددة البلدان أو قواعد المناطق والمنتجات أو مزود آخر، راجع إعدادات البلدان أدناه؛ لن يستبدلها الدليل.",
    tr: "Bu rehber tek ülke ve basit sistem vergi ayarı gerektirir. Çok ülkeli pazarlar, il/ürün kuralları veya başka sağlayıcı için aşağıdaki ülke ayarlarını inceleyin; rehber bunların üzerine yazmaz.",
  },
  taxSetupSaved: {
    en: "Your saved country rate is shown, including a saved 0%. It takes priority over suggestions.",
    ar: "يظهر معدل البلد المحفوظ، بما فيه 0٪. له الأولوية على الاقتراحات.",
    tr: "Kayıtlı %0 dahil ülke oranınız gösterilir. Kayıtlı değer öneriden önceliklidir.",
  },
  taxSetupReference: {
    en: "Reference suggestion only, not a live or independently verified current rate. Check the tax authority and your registration, product category and exemptions before confirming. Edit the rate if needed.",
    ar: "اقتراح مرجعي فقط، وليس معدلاً محدثاً أو متحققاً منه حالياً. راجع الجهة الضريبية وتسجيلك وفئة المنتج والإعفاءات قبل التأكيد، وعدّل المعدل عند الحاجة.",
    tr: "Yalnızca referans önerisidir; canlı veya güncelliği bağımsız doğrulanmış oran değildir. Onaylamadan önce vergi idaresini, kaydınızı, ürün sınıfını ve istisnaları kontrol edin. Gerekiyorsa oranı değiştirin.",
  },
  taxSetupMissing: {
    en: "No rate suggestion is available. Enter a verified applicable rate; blank never means tax-free.",
    ar: "لا يوجد اقتراح للمعدل. أدخل المعدل المناسب بعد التحقق؛ الفراغ لا يعني الإعفاء.",
    tr: "Oran önerisi yok. Doğruladığınız geçerli oranı girin; boş alan vergisiz anlamına gelmez.",
  },
  taxSetupAuthority: {
    en: "Open tax authority website to verify",
    ar: "افتح موقع الجهة الضريبية للتحقق",
    tr: "Doğrulamak için vergi idaresi sitesini aç",
  },
  taxSetupAutomatic: {
    en: "Enable automatic calculation using the reviewed rate",
    ar: "تفعيل الحساب التلقائي بالمعدل المراجع",
    tr: "İncelenen oranla otomatik hesaplamayı etkinleştir",
  },
  taxSetupResponsibility: {
    en: "I reviewed my tax registration, applicable rate and product/shipping treatment. I understand this sets a country-wide default, not product-specific exemptions.",
    ar: "راجعت تسجيلي والمعدل المطبق ومعاملة المنتجات والشحن. أفهم أن هذا يحدد معدلاً افتراضياً للبلد وليس إعفاءات خاصة بالمنتجات.",
    tr: "Vergi kaydımı, geçerli oranı, ürün ve kargo uygulamasını inceledim. Bunun ürüne özel istisna değil ülke genelinde varsayılan oran olduğunu anlıyorum.",
  },
  taxSetupScope: {
    en: "This saves the country's default rate and enables native automatic tax calculation for this market. Country rates also affect other markets using that country. It does not register you for tax, file returns or determine exemptions. After an error, reload and check both the saved rate and market mode before retrying.",
    ar: "يحفظ هذا معدل البلد الافتراضي ويفعّل الحساب التلقائي للسوق. تؤثر معدلات البلد في الأسواق الأخرى التي تستخدمه أيضاً. لا يسجلك ضريبياً ولا يقدم إقرارات أو يحدد الإعفاءات. بعد الخطأ، أعد التحميل وتحقق من المعدل ووضع السوق قبل المحاولة مجدداً.",
    tr: "Ülkenin varsayılan oranını kaydeder ve bu pazar için yerel otomatik vergi hesabını açar. Ülke oranı aynı ülkeyi kullanan diğer pazarları da etkiler. Vergi kaydı, beyanname veya istisna tespiti yapmaz. Hata sonrası tekrar denemeden önce sayfayı yenileyip kayıtlı oranı ve pazar modunu kontrol edin.",
  },
  taxSetupSave: {
    en: "Save reviewed tax setup",
    ar: "حفظ إعداد الضريبة بعد المراجعة",
    tr: "İncelenen vergi ayarını kaydet",
  },
  catalogExportDetails: {
    en: "What is included and how to open the file",
    ar: "محتويات الملف وطريقة فتحه",
    tr: "Dosyanın içeriği ve nasıl açılacağı",
  },
  catalogExportWarning: {
    en: "Read-only report for the whole catalog, not an import template or backup. Maximum 50 products / 200 variants. Store data will not change.",
    ar: "تقرير للقراءة فقط للكتالوج كله وليس نموذج استيراد أو نسخة احتياطية. الحد ٥٠ منتجاً و٢٠٠ متغير. لن تتغير بيانات المتجر.",
    tr: "Tüm katalog için salt okunur rapordur; içe aktarma şablonu veya yedek değildir. En fazla 50 ürün / 200 varyant. Mağaza verileri değişmez.",
  },
  catalogExportTitle: {
    en: "Export product catalog",
    ar: "تصدير كتالوج المنتجات",
    tr: "Ürün kataloğunu dışa aktar",
  },
  catalogExportDownload: {
    en: "Download catalog CSV report",
    ar: "تنزيل تقرير الكتالوج CSV",
    tr: "Katalog CSV raporunu indir",
  },
  catalogExportHelp: {
    en: "Exports the whole catalog, not just this page or search: up to 50 products and 200 variants, maximum 4 MiB. One row per variant; products without variants are included. Includes supplied translations, options, all stored prices (with conditions), image links, categories and stock levels. Prices are full currency amounts; stocked and reserved quantities are separate, not available-to-sell totals. Lists use multiple lines inside a cell. Open as UTF-8 in your spreadsheet app. This read-only report is not an import template or a full backup; it cannot update or restore products. Use the import template to create new drafts. Other catalog metadata, files and store configuration are not included. Generate while catalog changes are paused; this is not a transactionally frozen backup.",
    ar: "يصدّر الكتالوج كله وليس الصفحة أو نتائج البحث فقط: حتى ٥٠ منتجاً و٢٠٠ متغير وبحد ٤ ميبيبايت. صف لكل متغير، مع تضمين المنتجات دون متغيرات. يشمل الترجمات المدخلة والخيارات والأسعار المخزنة وشروطها وروابط الصور والتصنيفات والمخزون. الأسعار بوحدات العملة الكاملة؛ المخزون المحجوز منفصل ولا يمثل التقرير إجمالي المتاح للبيع. القوائم متعددة الأسطر داخل الخلية. افتحه بترميز UTF-8. هذا تقرير للقراءة فقط وليس نموذج استيراد أو نسخة احتياطية كاملة، ولا يحدّث المنتجات أو يستعيدها. استخدم نموذج الاستيراد لإنشاء مسودات جديدة. لا يشمل بقية البيانات الوصفية أو الملفات أو إعدادات المتجر. أنشئه أثناء توقف تعديلات الكتالوج؛ ليس نسخة مجمدة ضمن معاملة واحدة.",
    tr: "Yalnızca bu sayfayı veya aramayı değil tüm kataloğu aktarır: en fazla 50 ürün, 200 varyant ve 4 MiB. Varyant başına bir satır; varyantsız ürünler de dahildir. Girilen çeviriler, seçenekler, koşullarıyla tüm kayıtlı fiyatlar, görsel bağlantıları, kategoriler ve stok seviyeleri bulunur. Fiyatlar tam para birimidir; stok ve rezerve miktarlar ayrıdır, satılabilir stok toplamı değildir. Hücre içindeki listeler çok satırlıdır. Elektronik tablo uygulamasında UTF-8 olarak açın. Bu salt okunur rapor içe aktarma şablonu veya tam yedek değildir; ürünleri güncelleyemez veya geri yükleyemez. Yeni taslaklar için içe aktarma şablonunu kullanın. Diğer katalog meta verileri, dosyalar ve mağaza ayarları dahil değildir. Katalog değişiklikleri duraklatılmışken oluşturun; tek işlemde dondurulmuş bir yedek değildir.",
  },
  importTemplateHelp: {
    en: "Both templates use your store's default currency. The sample is not your catalog: replace it with your own products, or delete it before adding rows. Keep the header row. Required: SKU, currency, price and stock, plus English and Arabic titles (or a Turkish source title). The English/Arabic format also requires a handle and option name/value. Descriptions, categories and collection are optional. Images are not imported: add them in the product editor after import. Prices are full currency amounts, for example 7.50 means seven and a half, not 750. Stock 0 creates an out-of-stock draft.",
    ar: "يستخدم النموذجان عملة متجرك الافتراضية. المثال ليس كتالوجك: استبدله بمنتجاتك أو احذفه قبل إضافة الصفوف، مع إبقاء صف العناوين. المطلوب: SKU والعملة والسعر والمخزون، وعنوانان بالإنجليزية والعربية (أو عنوان مصدر تركي). يتطلب النموذج الإنجليزي/العربي أيضاً معرّف رابط واسم الخيار وقيمته. الأوصاف والتصنيفات والمجموعة اختيارية. لا تُستورد الصور؛ أضفها في محرر المنتج بعد الاستيراد. الأسعار بوحدات العملة الكاملة؛ 7.50 تعني سبعة ونصف وليس 750. المخزون 0 ينشئ مسودة غير متوفرة.",
    tr: "Her iki şablon mağazanızın varsayılan para birimini kullanır. Örnek sizin kataloğunuz değildir: kendi ürünlerinizle değiştirin veya satır eklemeden önce silin. Başlık satırını koruyun. Zorunlu alanlar: SKU, para birimi, fiyat ve stok ile İngilizce ve Arapça adlar (veya Türkçe kaynak adı). İngilizce/Arapça biçimi ayrıca kısa ad ve seçenek adı/değeri gerektirir. Açıklamalar, kategoriler ve koleksiyon isteğe bağlıdır. Görseller içe aktarılmaz; işlemden sonra ürün düzenleyicide ekleyin. Fiyatlar tam para birimidir: 7.50 yedi buçuk demektir, 750 değil. Stok 0, tükenmiş bir taslak oluşturur.",
  },
  m0239: {
    en: "Download XLSX template",
    ar: "تنزيل نموذج XLSX",
    tr: "XLSX şablonunu indir",
  },
  m0240: {
    en: "Download UTF-8 CSV template",
    ar: "تنزيل نموذج CSV بترميز UTF-8",
    tr: "UTF-8 CSV şablonunu indir",
  },
  m0241: {
    en: "Use recognized English/Turkish headers in any order and one worksheet with any name. Turkish-only titles/descriptions stay Turkish; they are not automatically translated into English or Arabic. Use enabled lowercase currency codes and decimal prices (not minor units). Stock is an absolute INITIAL quantity at the store's single linked shipping point, never an adjustment to existing stock. Use existing category IDs separated by | and an optional collection ID; leave both blank if unused.",
    ar: "استخدم عناوين أعمدة إنجليزية أو تركية معروفة بأي ترتيب وورقة واحدة بأي اسم. تبقى النصوص التركية تركية ولا تُترجم تلقائياً إلى الإنجليزية أو العربية. استخدم رموز العملات المفعّلة بأحرف صغيرة والأسعار العشرية. كمية المخزون أولية مطلقة في نقطة الشحن الوحيدة وليست تعديلاً لمخزون موجود. استخدم معرّفات تصنيفات موجودة تفصلها | ومعرّف مجموعة اختياري، أو اتركهما فارغين.",
    tr: "Tanınan İngilizce/Türkçe başlıkları istediğiniz sırada, tek çalışma sayfasında kullanın. Yalnızca Türkçe başlık/açıklamalar Türkçe kalır; İngilizce veya Arapçaya otomatik çevrilmez. Etkin küçük harfli para birimi kodları ve ondalık fiyatlar kullanın (alt birimler değil). Stok, mağazanın tek bağlı kargo noktasındaki mutlak BAŞLANGIÇ miktarıdır; mevcut stok düzeltmesi değildir. Kategori kimliklerini | ile ayırın, isteğe bağlı koleksiyon kimliği girin; kullanılmıyorsa boş bırakın.",
  },
  m0242: {
    en: "Plain values only: no formulas, macros, hyperlinks, embedded media, external workbook links or remote image downloads. CSV uses commas or semicolons and UTF-8; quote fields containing commas/newlines. Maximum 10 uploads per day, including rejected files. Previews expire in 24 hours.",
    ar: "قيم بسيطة فقط: دون صيغ أو ماكرو أو روابط أو وسائط مضمنة أو مصنفات خارجية أو تنزيل صور. CSV بفواصل وترميز UTF-8؛ ضع الحقول التي تتضمن فاصلة أو سطراً جديداً بين علامتي اقتباس. الحد ١٠ عمليات رفع يومياً بما فيها المرفوضة. تنتهي المعاينة بعد ٢٤ ساعة.",
    tr: "Yalnızca düz değerler: formül, makro, köprü, gömülü medya, dış çalışma kitabı bağlantısı veya uzak görsel indirme yok. CSV virgül/noktalı virgül ve UTF-8 kullanır; virgül/satır sonu içeren alanları tırnaklayın. Reddedilenler dahil günde en fazla 10 yükleme. Önizlemeler 24 saatte sona erer.",
  },
  m0243: {
    en: "Turkish item lists",
    ar: "قوائم المنتجات التركية",
    tr: "Türkçe ürün listeleri",
  },
  m0244: {
    en: "Recognized headers include Ürün Adı, Açıklama, Stok Kodu / Ürün Kodu, Para Birimi, Fiyat and Stok Miktarı / Adet. Column order and the single worksheet's name may vary. Unknown or duplicate/ambiguous columns are rejected, not guessed. Prices may use 7,50 or 1.234,50; CSV with decimal commas should use semicolons or quoted values. Ambiguous text prices such as 1.234 are rejected—use 1234 or 1234,00. Currency is required: TL/₺ explicitly means TRY, which must be enabled; Turkish text does not select a currency.",
    ar: "من العناوين المعروفة: Ürün Adı وAçıklama وStok Kodu / Ürün Kodu وPara Birimi وFiyat وStok Miktarı / Adet. يمكن تغيير ترتيب الأعمدة واسم الورقة الوحيدة. تُرفض الأعمدة المجهولة أو المتكررة دون تخمين. تُقبل أسعار مثل 7,50 أو 1.234,50؛ استخدم فاصلة منقوطة أو اقتباسات في CSV. تُرفض القيمة النصية الملتبسة 1.234؛ استخدم 1234 أو 1234,00. العملة مطلوبة: TL/₺ تعني TRY ويجب تفعيلها؛ لا تختار اللغة العملة تلقائياً.",
    tr: "Tanınan başlıklar Ürün Adı, Açıklama, Stok Kodu / Ürün Kodu, Para Birimi, Fiyat ve Stok Miktarı / Adet içerir. Sütun sırası ve tek çalışma sayfasının adı değişebilir. Bilinmeyen veya yinelenen/belirsiz sütunlar tahmin edilmez, reddedilir. Fiyatlar 7,50 veya 1.234,50 olabilir; ondalık virgüllü CSV'de noktalı virgül veya tırnaklı değer kullanın. 1.234 gibi belirsiz metin fiyatları reddedilir — 1234 veya 1234,00 kullanın. Para birimi zorunludur: TL/₺ açıkça TRY demektir ve etkin olmalıdır; Türkçe metin para birimi seçmez.",
  },
  m0245: {
    en: "If no handle is supplied, a stable technical handle is derived from the SKU and shown in preview; titles are never used to merge products. If option columns are absent, one Seçenek / Standart variant is created. To group variants, provide the same handle plus distinct option values. Turkish SKU letters are preserved. Turkish text is stored in title_tr/description_tr; English/Arabic translations remain blank until you supply them. Review the source text and supply storefront translations in the product editor before using the dashboard Publish action. This does not add a Turkish storefront.",
    ar: "عند غياب handle يُشتق معرّف تقني ثابت من SKU ويظهر في المعاينة؛ لا تُدمج المنتجات حسب العنوان. عند غياب الخيارات يُنشأ متغير Seçenek / Standart واحد. لتجميع المتغيرات أدخل handle نفسه وقيماً مختلفة للخيار. تُحفظ أحرف SKU التركية والنصوص في title_tr/description_tr دون ملء الترجمات تلقائياً. راجع النص وأضف ترجمات المتجر في محرر المنتج قبل النشر من لوحة التحكم. لا يضيف ذلك واجهة متجر أو لوحة باللغة التركية.",
    tr: "Kısa ad yoksa SKU'dan sabit teknik kısa ad üretilip önizlenir; başlıklar ürün birleştirmek için kullanılmaz. Seçenek sütunları yoksa Seçenek / Standart varyantı oluşturulur. Varyant gruplamak için aynı kısa adı ve farklı seçenek değerlerini kullanın. Türkçe SKU harfleri korunur. Türkçe metin title_tr/description_tr içinde tutulur; İngilizce/Arapça çeviriler siz sağlayana kadar boş kalır. Yayımla işleminden önce kaynak metni inceleyip ürün düzenleyicide mağaza çevirilerini girin. Bu işlem Türkçe mağaza dili eklemez.",
  },
  m0246: {
    en: "Could not complete the request. Check file limits, store currencies/shipping setup and row errors. A preview may have expired, the catalog may have changed, or another job may be active. Refresh before any follow-up; never automatically retry an uncertain import.",
    ar: "تعذّر إكمال الطلب. راجع حدود الملف والعملات وإعداد الشحن وأخطاء الصفوف. قد تكون المعاينة منتهية أو تغير الكتالوج أو توجد مهمة نشطة. حدّث الصفحة قبل المتابعة؛ لا تُعد عملية غير مؤكدة تلقائياً.",
    tr: "İstek tamamlanamadı. Dosya sınırlarını, para birimlerini/kargo ayarlarını ve satır hatalarını kontrol edin. Önizleme sona ermiş, katalog değişmiş veya başka iş etkin olabilir. Devam etmeden yenileyin; belirsiz aktarımı otomatik tekrarlamayın.",
  },
  m0247: {
    en: "2. Upload for validation — no products created",
    ar: "٢. الرفع للتحقق — دون إنشاء منتجات",
    tr: "2. Doğrulamak için yükleyin — ürün oluşturulmaz",
  },
  m0248: {
    en: "Spreadsheet (.xlsx or .csv)",
    ar: "جدول البيانات (.xlsx أو .csv)",
    tr: "Hesap tablosu (.xlsx veya .csv)",
  },
  m0249: {
    en: "Validate and preview",
    ar: "التحقق والمعاينة",
    tr: "Doğrula ve önizle",
  },
  m0250: {
    en: "3. Review preview and results",
    ar: "٣. مراجعة المعاينة والنتائج",
    tr: "3. Önizlemeyi ve sonuçları inceleyin",
  },
  m0251: {
    en: "Products / variant rows:",
    ar: "المنتجات / صفوف المتغيرات:",
    tr: "Ürünler / varyant satırları:",
  },
  m0252: {
    en: "Shipping point:",
    ar: "نقطة الشحن:",
    tr: "Kargo noktası:",
  },
  m0253: {
    en: "Preview expires (UTC):",
    ar: "انتهاء المعاينة (UTC):",
    tr: "Önizleme sonu (UTC):",
  },
  m0254: {
    en: "Updates: 0 · Rows with errors:",
    ar: "التحديثات: ٠ · الصفوف ذات الأخطاء:",
    tr: "Güncellemeler: 0 · Hatalı satırlar:",
  },
  m0255: {
    en: "Drafts completed:",
    ar: "المسودات المكتملة:",
    tr: "Tamamlanan taslaklar:",
  },
  m0256: {
    en: "Refresh status",
    ar: "تحديث الحالة",
    tr: "Durumu yenile",
  },
  m0257: {
    en: "Download validation / result CSV",
    ar: "تنزيل نتائج التحقق / الاستيراد CSV",
    tr: "Doğrulama / sonuç CSV'sini indir",
  },
  m0258: {
    en: "Preview rows",
    ar: "صفوف المعاينة",
    tr: "Önizleme satırları",
  },
  m0259: {
    en: "Review every field; error codes are also included in the download.",
    ar: "راجع كل حقل؛ رموز الأخطاء مدرجة أيضاً في الملف القابل للتنزيل.",
    tr: "Her alanı inceleyin; hata kodları indirmeye de dahildir.",
  },
  m0260: {
    en: "I reviewed all rows, prices and INITIAL stock at this shipping point. Create these new drafts only.",
    ar: "راجعت جميع الصفوف والأسعار والمخزون الأولي في نقطة الشحن. إنشاء هذه المسودات الجديدة فقط.",
    tr: "Bu kargo noktasındaki tüm satırları, fiyatları ve BAŞLANGIÇ stoklarını inceledim. Yalnızca bu yeni taslakları oluşturun.",
  },
  m0261: {
    en: "Confirm and queue import",
    ar: "تأكيد وإضافة الاستيراد لقائمة الانتظار",
    tr: "Onayla ve aktarımı kuyruğa al",
  },
  m0262: {
    en: "Stop skips unstarted products. It does not delete created drafts or roll back an in-flight operation.",
    ar: "الإيقاف يتجاوز المنتجات التي لم تبدأ. لا يحذف مسودات أُنشئت ولا يتراجع عن عملية قيد التنفيذ.",
    tr: "Durdurmak başlamamış ürünleri atlar. Oluşturulan taslakları silmez veya devam eden işlemi geri almaz.",
  },
  m0263: {
    en: "Stop unstarted items",
    ar: "إيقاف العناصر التي لم تبدأ",
    tr: "Başlamamış öğeleri durdur",
  },
  m0264: {
    en: "Review draft",
    ar: "مراجعة المسودة",
    tr: "Taslağı incele",
  },
  m0265: {
    en: "The worker handles up to five products per minute. Products are independent, not one atomic workbook transaction. If a product is partial/uncertain or remains in-flight after a restart, inspect its native records before any new upload. Created drafts must be reviewed and published separately.",
    ar: "يعالج العامل حتى خمسة منتجات في الدقيقة. المنتجات مستقلة وليست معاملة ذرية للمصنف كله. إن كان منتج جزئياً أو غير مؤكد أو بقي قيد التنفيذ بعد إعادة التشغيل، افحص سجلاته قبل أي رفع جديد. تُراجع المسودات وتُنشر بشكل منفصل.",
    tr: "İşleyici dakikada en fazla beş ürün işler. Ürünler bağımsızdır; çalışma kitabı tek atomik işlem değildir. Ürün kısmi/belirsizse veya yeniden başlatma sonrası işlemde kalırsa yeni yüklemeden önce yerel kayıtları inceleyin. Oluşturulan taslaklar ayrı incelenip yayımlanmalıdır.",
  },
  m0266: {
    en: "Recent uploads",
    ar: "عمليات الرفع الأخيرة",
    tr: "Son yüklemeler",
  },
  m0267: {
    en: "Product images",
    ar: "صور المنتج",
    tr: "Ürün görselleri",
  },
  m0268: {
    en: "Up to 12 images. Static JPEG, PNG or WebP, maximum 5 MB and 20 megapixels each. Converted to WebP and resized to fit 2000 × 2000. Changes affect the live store. Removal detaches the image; it does not delete the stored file.",
    ar: "حتى 12 صورة. JPEG أو PNG أو WebP ثابتة، بحد أقصى 5 ميجابايت و20 مليون بكسل للصورة. تُحوّل إلى WebP وتُصغّر لتناسب 2000 × 2000. التغييرات تظهر مباشرة في المتجر. الإزالة تفصل الصورة عن المنتج ولا تحذف الملف من التخزين.",
    tr: "En fazla 12 görsel. Statik JPEG, PNG veya WebP, dosya başına en fazla 5 MB ve 20 megapiksel. WebP biçimine dönüştürülür ve 2000 × 2000 içine sığacak şekilde küçültülür. Değişiklikler canlı mağazayı etkiler. Kaldırmak görsel bağlantısını ayırır; kayıtlı dosyayı silmez.",
  },
  m0269: {
    en: "· Thumbnail",
    ar: "· الصورة الرئيسية",
    tr: "· Küçük resim",
  },
  m0270: {
    en: "Move up",
    ar: "للأعلى",
    tr: "Yukarı taşı",
  },
  m0271: {
    en: "Move down",
    ar: "للأسفل",
    tr: "Aşağı taşı",
  },
  m0272: {
    en: "Set thumbnail",
    ar: "تعيين الرئيسية",
    tr: "Küçük resim yap",
  },
  m0273: {
    en: "Confirm detach image",
    ar: "تأكيد فصل الصورة",
    tr: "Görsel bağlantısını kaldırmayı onayla",
  },
  m0274: {
    en: "Remove image",
    ar: "إزالة الصورة",
    tr: "Görseli kaldır",
  },
  m0275: {
    en: "No images yet.",
    ar: "لا توجد صور بعد.",
    tr: "Henüz görsel yok.",
  },
  m0276: {
    en: "Upload & attach",
    ar: "رفع وإضافة",
    tr: "Yükle ve iliştir",
  },
  m0277: {
    en: "I confirm this change",
    ar: "أؤكّد هذا التغيير",
    tr: "Bu değişikliği onaylıyorum",
  },
  m0278: {
    en: "Active",
    ar: "نشط",
    tr: "Etkin",
  },
  m0279: {
    en: "Inactive",
    ar: "غير نشط",
    tr: "Etkin değil",
  },
  m0280: {
    en: "Saving was not confirmed. Reload and check saved discounts before retrying; a change may already have been applied. Check the unique code, percentage and confirmation. Deactivate an offer before editing.",
    ar: "لم يتم تأكيد الحفظ. أعد التحميل وتحقق من الخصومات المحفوظة قبل إعادة المحاولة؛ ربما طُبق التغيير بالفعل. تحقق من الرمز الفريد والنسبة والتأكيد. عطّل العرض قبل تعديله.",
    tr: "Kaydetme onaylanamadı. Yeniden denemeden önce yenileyip kayıtlı indirimleri kontrol edin; değişiklik zaten uygulanmış olabilir. Benzersiz kodu, yüzdeyi ve onayı kontrol edin. Düzenlemeden önce teklifi kapatın.",
  },
  m0281: {
    en: "Offer saved.",
    ar: "حُفظ العرض.",
    tr: "Teklif kaydedildi.",
  },
  m0282: {
    en: "Supported offers",
    ar: "نطاق هذه الأدوات",
    tr: "Desteklenen teklifler",
  },
  m0283: {
    en: "Order-wide percentage offers, code-based or automatic, with optional start and end dates. Usage limits, minimum spend and product targeting are not supported here. Automatic offers may combine with other offers. Review cart behavior before activating for customers.",
    ar: "عروض نسبة مئوية على الطلب بالكامل، برمز أو تلقائية، مع تاريخ بداية ونهاية اختياريين. حدود الاستخدام والحد الأدنى للشراء واستهداف المنتجات غير مدعومة هنا. قد تتراكم العروض التلقائية مع عروض أخرى. راجع السلة قبل التفعيل للعملاء.",
    tr: "İsteğe bağlı başlangıç ve bitiş tarihleriyle sipariş genelinde kodlu veya otomatik yüzdelik teklifler. Kullanım sınırı, asgari harcama ve ürün hedefleme burada desteklenmez. Otomatik teklifler diğer tekliflerle birleşebilir. Müşterilere açmadan sepet davranışını inceleyin.",
  },
  m0284: {
    en: "Create a draft offer",
    ar: "إنشاء عرض كمسودة",
    tr: "Taslak teklif oluştur",
  },
  m0285: {
    en: "Code / identifier",
    ar: "الرمز / المعرّف",
    tr: "Kod / tanımlayıcı",
  },
  m0286: {
    en: "Percentage",
    ar: "النسبة المئوية",
    tr: "Yüzde",
  },
  m0287: {
    en: "Application",
    ar: "نوع التطبيق",
    tr: "Uygulama",
  },
  m0288: {
    en: "Customer enters a code",
    ar: "رمز يدخله العميل",
    tr: "Müşteri kod girer",
  },
  m0289: {
    en: "Automatic, no code entry",
    ar: "تلقائي دون رمز",
    tr: "Otomatik, kod gerekmez",
  },
  m0290: {
    en: "Codes are normalized to uppercase. Automatic offers also require an identifier. Drafts do not discount until activated.",
    ar: "يُحوّل الرمز إلى أحرف كبيرة. المعرّف مطلوب أيضًا للعروض التلقائية. المسودة لا تخصم حتى التفعيل.",
    tr: "Kodlar büyük harfe dönüştürülür. Otomatik teklifler de tanımlayıcı gerektirir. Taslaklar etkinleştirilene kadar indirim uygulamaz.",
  },
  m0291: {
    en: "Create draft",
    ar: "إنشاء مسودة",
    tr: "Taslak oluştur",
  },
  m0292: {
    en: "Existing offers",
    ar: "العروض الحالية",
    tr: "Mevcut teklifler",
  },
  m0293: {
    en: "Automatic",
    ar: "تلقائي",
    tr: "Otomatik",
  },
  m0294: {
    en: "Code",
    ar: "رمز",
    tr: "Kod",
  },
  m0295: {
    en: "Value",
    ar: "القيمة",
    tr: "Değer",
  },
  m0296: {
    en: "Uses",
    ar: "الاستخدامات",
    tr: "Kullanım",
  },
  m0297: {
    en: "Save offer",
    ar: "حفظ العرض",
    tr: "Teklifi kaydet",
  },
  m0298: {
    en: "Deactivate before editing the code or percentage.",
    ar: "عطّل العرض قبل تعديل الرمز أو النسبة.",
    tr: "Kodu veya yüzdeyi değiştirmeden önce kapatın.",
  },
  m0299: {
    en: "Type the code to confirm the status change",
    ar: "اكتب الرمز لتأكيد تغيير الحالة",
    tr: "Durum değişikliğini onaylamak için kodu yazın",
  },
  m0300: {
    en: "Deactivate offer",
    ar: "تعطيل العرض",
    tr: "Teklifi devre dışı bırak",
  },
  m0301: {
    en: "Activate offer",
    ar: "تفعيل العرض",
    tr: "Teklifi etkinleştir",
  },
  m0302: {
    en: "This offer uses advanced or conditional settings. Read-only here to preserve its existing rules.",
    ar: "هذا العرض متقدّم أو مشروط. العرض للقراءة فقط للحفاظ على قواعده الحالية.",
    tr: "Bu teklif gelişmiş veya koşullu ayarlar kullanır. Kurallarını korumak için burada salt okunurdur.",
  },
  m0303: {
    en: "No offers yet.",
    ar: "لا توجد عروض بعد.",
    tr: "Henüz teklif yok.",
  },
  m0304: {
    en: "Offer pages",
    ar: "صفحات العروض",
    tr: "Teklif sayfaları",
  },
  m0305: {
    en: "Save a NOWPayments connection draft",
    ar: "حفظ بيانات ربط NOWPayments كمسودة",
    tr: "NOWPayments bağlantı taslağı kaydet",
  },
  m0306: {
    en: "Credentials are encrypted server-side and never displayed after saving. Saving does not validate the account or enable payments. Do not rotate provider-side secrets while invoices are outstanding.",
    ar: "تُشفّر البيانات على الخادم ولا تُعرض بعد حفظها. الحفظ لا يتحقق من الحساب ولا يفعّل الدفع. لا تغيّر أسرار حساب البوابة إذا كانت هناك فواتير قائمة.",
    tr: "Kimlik bilgileri sunucuda şifrelenir, kayıttan sonra gösterilmez. Kaydetmek hesabı doğrulamaz veya ödemeyi açmaz. Açık faturalar varken sağlayıcı sırlarını döndürmeyin.",
  },
  m0307: {
    en: "Your account API key",
    ar: "مفتاح API الخاص بحسابك",
    tr: "Hesap API anahtarınız",
  },
  m0308: {
    en: "IPN signing secret",
    ar: "سر توقيع IPN",
    tr: "IPN imzalama sırrı",
  },
  m0309: {
    en: "Staff account password to confirm",
    ar: "كلمة مرور حساب الموظف للتأكيد",
    tr: "Onay için hesap parolası",
  },
  m0310: {
    en: "Authenticator code — if MFA is enabled",
    ar: "رمز تطبيق المصادقة — إذا كان MFA مفعّلاً",
    tr: "Kimlik doğrulama kodu — MFA etkinse",
  },
  m0311: {
    en: "Save encrypted draft — do not activate",
    ar: "حفظ مسودة مشفّرة — دون تفعيل",
    tr: "Şifreli taslağı kaydet — etkinleştirme",
  },
  m0312: {
    en: "Read-only NOWPayments check using the stored API key. Does not verify the IPN secret, payment-write permissions or eligibility, and does not activate payments.",
    ar: "فحص وصول قراءة فقط إلى NOWPayments باستخدام مفتاح API المحفوظ. لا يتحقق من سر IPN أو صلاحيات إنشاء الدفع أو أهلية الحساب ولا يفعّل الدفع.",
    tr: "Kayıtlı API anahtarıyla salt okunur NOWPayments kontrolü. IPN sırrını, ödeme yazma izinlerini veya uygunluğu doğrulamaz; ödemeyi açmaz.",
  },
  m0313: {
    en: "Check read access — no payment creation",
    ar: "فحص وصول القراءة — دون إنشاء دفع",
    tr: "Okuma erişimini kontrol et — ödeme oluşturulmaz",
  },
  m0314: {
    en: "Disable draft only: retains encrypted credential history. This does not stop an active gateway or outstanding invoices. Re-enter your password and MFA code; gateway secrets are not needed.",
    ar: "إيقاف المسودة فقط: يحتفظ بسجل البيانات المشفّرة ولا يوقف بوابة دفع نشطة أو فواتير قائمة. كلمة المرور ورمز MFA مطلوبان مجدداً؛ لا حاجة لإدخال أسرار البوابة.",
    tr: "Yalnızca taslağı kapat: şifreli geçmiş korunur. Etkin ağ geçidini veya açık faturaları durdurmaz. Parola ve MFA kodunu tekrar girin; ağ geçidi sırları gerekmez.",
  },
  m0315: {
    en: "I confirm disabling the draft while retaining its history.",
    ar: "أؤكد إيقاف المسودة مع الاحتفاظ بالسجل.",
    tr: "Geçmişini koruyarak taslağı kapatmayı onaylıyorum.",
  },
  m0316: {
    en: "Disable draft — retain credentials",
    ar: "إيقاف المسودة — دون حذف البيانات",
    tr: "Taslağı kapat — bilgileri koru",
  },
  m0317: {
    en: "Encrypted draft saved. Payments remain disabled and credentials are not verified.",
    ar: "تم حفظ المسودة المشفّرة. لم يُفعّل الدفع ولم يتم التحقق من بيانات الربط.",
    tr: "Şifreli taslak kaydedildi. Ödemeler kapalı; bilgiler doğrulanmadı.",
  },
  m0318: {
    en: "Merchant read access confirmed only. Payments remain inactive; IPN and write permissions are unverified.",
    ar: "تم تأكيد وصول القراءة فقط. لم يُفعّل الدفع؛ IPN وصلاحيات الإنشاء غير متحقق منها.",
    tr: "Yalnızca satıcı okuma erişimi doğrulandı. Ödemeler etkin değil; IPN ve yazma izinleri doğrulanmadı.",
  },
  m0319: {
    en: "Merchant read access was not confirmed. Review setup or retry later. Payments remain inactive.",
    ar: "لم يتم تأكيد وصول القراءة. راجع الإعدادات أو أعد المحاولة لاحقاً. لم يُفعّل الدفع.",
    tr: "Satıcı okuma erişimi doğrulanmadı. Ayarları inceleyin veya sonra deneyin. Ödemeler etkin değil.",
  },
  m0320: {
    en: "Draft disabled. Encrypted history retained; no live payment was changed.",
    ar: "تم إيقاف المسودة. احتُفظ بالسجل المشفّر؛ لم يتغير أي دفع نشط.",
    tr: "Taslak kapatıldı. Şifreli geçmiş korundu; canlı ödeme değiştirilmedi.",
  },
  m0321: {
    en: "Could not change draft. Reload and check owner access/password, or wait before retrying. Do not send secrets to support.",
    ar: "تعذّر تغيير المسودة. أعد تحميل الصفحة وتحقق من الصلاحية وكلمة المرور، أو انتظر قبل إعادة المحاولة. لا ترسل الأسرار للدعم.",
    tr: "Taslak değiştirilemedi. Yenileyip sahip erişimini/parolayı kontrol edin veya bekleyin. Destek ekibine sır göndermeyin.",
  },
  m0322: {
    en: "If MFA is enabled, enter a fresh authenticator-app code with your password for each attempt. Recovery codes and other methods are not supported here.",
    ar: "إذا كان MFA مفعّلاً، أدخل رمزاً حديثاً من تطبيق المصادقة مع كلمة المرور في كل محاولة. رموز الاسترداد والطرق الأخرى غير مدعومة هنا.",
    tr: "MFA etkinse her denemede parolanızla yeni uygulama kodunu girin. Kurtarma kodları ve diğer yöntemler burada desteklenmez.",
  },
  m0323: {
    en: "Configure a default market before adding product prices.",
    ar: "جهّز السوق الافتراضي قبل إضافة أسعار المنتجات.",
    tr: "Ürün fiyatı eklemeden önce varsayılan pazar yapılandırın.",
  },
  m0324: {
    en: "Market settings",
    ar: "إعداد الأسواق",
    tr: "Pazar ayarları",
  },
  m0325: {
    en: "Product information",
    ar: "معلومات المنتج",
    tr: "Ürün bilgileri",
  },
  m0326: {
    en: "Original Turkish text — not translated",
    ar: "النص التركي الأصلي — غير مترجم",
    tr: "Özgün Türkçe metin — çevrilmemiş",
  },
  m0327: {
    en: "Supply English and Arabic titles before publishing. The original Turkish source is retained without relabeling it.",
    ar: "أدخل العنوانين بالإنجليزية والعربية قبل النشر. تُحفظ النصوص التركية الأصلية دون استبدال.",
    tr: "Yayımlamadan önce İngilizce ve Arapça başlıkları girin. Özgün Türkçe kaynak başka dil olarak etiketlenmeden korunur.",
  },
  m0328: {
    en: "Arabic title",
    ar: "الاسم بالعربية",
    tr: "Arapça başlık",
  },
  m0329: {
    en: "English title",
    ar: "الاسم بالإنجليزية",
    tr: "İngilizce başlık",
  },
  m0330: {
    en: "Product handle",
    ar: "رابط المنتج",
    tr: "Ürün kısa adı",
  },
  m0331: {
    en: "Lowercase letters, numbers and hyphens only. Changing this changes the product URL.",
    ar: "أحرف إنجليزية صغيرة وأرقام وشرطات فقط. تغييره يغيّر رابط المنتج.",
    tr: "Yalnızca küçük harfler, rakamlar ve kısa çizgiler. Değiştirmek ürün URL'sini değiştirir.",
  },
  m0332: {
    en: "Arabic description",
    ar: "الوصف بالعربية",
    tr: "Arapça açıklama",
  },
  m0333: {
    en: "English description",
    ar: "الوصف بالإنجليزية",
    tr: "İngilizce açıklama",
  },
  m0334: {
    en: "SKU",
    ar: "رمز المنتج",
    tr: "SKU",
  },
  m0335: {
    en: "Created as a draft with one variant, inventory tracking enabled and no stock. Add stock from the variant section after creation; publishing alone does not make it purchasable. The draft uses the default sales channel and shipping profile.",
    ar: "يُنشأ المنتج مسودة بخيار واحد وتتبع مخزون مفعّل دون رصيد. أضف المخزون من صفحة الخيار بعد إنشاء المسودة؛ النشر وحده لا يجعله قابلاً للشراء. تُربط المسودة بقناة المبيعات الافتراضية وملف الشحن الافتراضي.",
    tr: "Tek varyantlı, stok takibi açık ve stoksuz taslak oluşturulur. Oluşturduktan sonra varyant bölümünden stok ekleyin; yayımlamak tek başına satın alınabilir yapmaz. Taslak varsayılan satış kanalı ve kargo profilini kullanır.",
  },
  m0336: {
    en: "Save information",
    ar: "حفظ المعلومات",
    tr: "Bilgileri kaydet",
  },
  m0337: {
    en: "Publication",
    ar: "حالة النشر",
    tr: "Yayın",
  },
  m0338: {
    en: "Publishing exposes the product in the storefront catalog. Check content, price and stock first.",
    ar: "النشر يُظهر المنتج في كتالوج المتجر. تحقّق من المحتوى والسعر والمخزون قبل النشر.",
    tr: "Yayımlamak ürünü mağaza kataloğuna açar. Önce içerik, fiyat ve stokları kontrol edin.",
  },
  m0339: {
    en: "Add and save English and Arabic titles before publishing.",
    ar: "أضف واحفظ العنوانين بالإنجليزية والعربية قبل النشر.",
    tr: "Yayımlamadan önce İngilizce ve Arapça başlıkları ekleyip kaydedin.",
  },
  m0340: {
    en: "I confirm this publication change",
    ar: "أؤكّد تغيير حالة النشر",
    tr: "Bu yayın değişikliğini onaylıyorum",
  },
  m0341: {
    en: "Unpublish",
    ar: "إلغاء النشر",
    tr: "Yayından kaldır",
  },
  m0342: {
    en: "Publish product",
    ar: "نشر المنتج",
    tr: "Ürünü yayımla",
  },
  m0343: {
    en: "Remove product",
    ar: "إزالة المنتج",
    tr: "Ürünü kaldır",
  },
  m0344: {
    en: "This removes the product from the catalog. There is no restore control here. Type its handle to confirm:",
    ar: "تزيل هذه العملية المنتج من الكتالوج. لا توجد استعادة في هذه الواجهة. اكتب رابط المنتج للتأكيد:",
    tr: "Bu işlem ürünü katalogdan kaldırır. Burada geri yükleme yoktur. Onaylamak için kısa adını yazın:",
  },
  m0345: {
    en: "Confirm product handle",
    ar: "تأكيد رابط المنتج",
    tr: "Ürün kısa adını onayla",
  },
  m0346: {
    en: "Remove from catalog",
    ar: "إزالة المنتج نهائيًا من الكتالوج",
    tr: "Katalogdan kaldır",
  },
  m0347: {
    en: "The operation could not be saved. Reload and check fields, confirmation and permissions. Duplicate option combinations, stock below reservations, stale forms and structural changes to published products are blocked.",
    ar: "تعذّر حفظ العملية. أعد تحميل الصفحة وتحقّق من الحقول والتأكيد والصلاحيات. لا يمكن تكرار توليفة خيار، أو خفض المخزون دون المحجوز، أو تغيير البنية بعد النشر.",
    tr: "İşlem kaydedilemedi. Yenileyip alanları, onayı ve izinleri kontrol edin. Yinelenen seçenek birleşimleri, ayrılmış miktarın altındaki stok, eski formlar ve yayımdaki ürünün yapısal değişiklikleri engellenir.",
  },
  m0348: {
    en: "Change saved.",
    ar: "حُفظ التغيير.",
    tr: "Değişiklik kaydedildi.",
  },
  m0349: {
    en: "Manage your product catalog.",
    ar: "أدر كتالوج منتجاتك.",
    tr: "Ürün kataloğunuzu yönetin.",
  },
  m0350: {
    en: "Bulk upload",
    ar: "رفع بالجملة",
    tr: "Toplu yükleme",
  },
  m0351: {
    en: "Search catalog titles",
    ar: "بحث في عنوان الكتالوج",
    tr: "Katalog başlıklarında ara",
  },
  m0352: {
    en: "Status",
    ar: "الحالة",
    tr: "Durum",
  },
  m0353: {
    en: "All statuses",
    ar: "جميع الحالات",
    tr: "Tüm durumlar",
  },
  m0354: {
    en: "Apply",
    ar: "تطبيق",
    tr: "Uygula",
  },
  m0355: {
    en: "Reset",
    ar: "إعادة ضبط",
    tr: "Sıfırla",
  },
  m0356: {
    en: "Search uses the main product title; translated titles are not searchable here.",
    ar: "البحث يستخدم عنوان المنتج الأساسي؛ العناوين المترجمة غير مشمولة في البحث هنا.",
    tr: "Arama ana ürün başlığını kullanır; çevrilmiş başlıklar burada aranamaz.",
  },
  m0357: {
    en: "Products could not be loaded, or you do not have read permission.",
    ar: "تعذّر تحميل المنتجات أو لا تملك صلاحية القراءة.",
    tr: "Ürünler yüklenemedi veya okuma izniniz yok.",
  },
  m0358: {
    en: "products",
    ar: "منتج",
    tr: "ürün",
  },
  m0359: {
    en: "Product table",
    ar: "جدول المنتجات",
    tr: "Ürün tablosu",
  },
  m0360: {
    en: "Withdrawn demo",
    ar: "منتج تجريبي مسحوب",
    tr: "Kaldırılmış demo",
  },
  m0361: {
    en: "Edit",
    ar: "تعديل",
    tr: "Düzenle",
  },
  m0362: {
    en: "No products match this search or page.",
    ar: "لا توجد منتجات تطابق البحث أو الصفحة.",
    tr: "Bu arama veya sayfayla eşleşen ürün yok.",
  },
  m0363: {
    en: "Product pages",
    ar: "صفحات المنتجات",
    tr: "Ürün sayfaları",
  },
  m0364: {
    en: "Proposed",
    ar: "مقترح",
    tr: "Önerildi",
  },
  m0365: {
    en: "Rejected",
    ar: "مرفوض",
    tr: "Reddedildi",
  },
  m0366: {
    en: "Other",
    ar: "حالة أخرى",
    tr: "Diğer",
  },
  m0367: {
    en: "Edit product",
    ar: "تعديل المنتج",
    tr: "Ürünü düzenle",
  },
  m0368: {
    en: "Product unavailable or permission denied.",
    ar: "تعذّر تحميل المنتج أو لا تملك الصلاحية.",
    tr: "Ürün kullanılamıyor veya erişim reddedildi.",
  },
  m0369: {
    en: "Current status:",
    ar: "الحالة الحالية:",
    tr: "Geçerli durum:",
  },
  m0370: {
    en: "Send reset link",
    ar: "إرسال رابط الاستعادة",
    tr: "Sıfırlama bağlantısı gönder",
  },
  m0371: {
    en: "Set new password",
    ar: "تعيين كلمة المرور",
    tr: "Yeni parola belirle",
  },
  m0372: {
    en: "Send verification link",
    ar: "إرسال رابط التأكيد",
    tr: "Doğrulama bağlantısı gönder",
  },
  m0373: {
    en: "Verify email address",
    ar: "تأكيد البريد الإلكتروني",
    tr: "E-posta adresini doğrula",
  },
  m0374: {
    en: "Email delivery is not configured yet. Contact your administrator.",
    ar: "إرسال البريد غير مفعّل بعد. تواصل مع مسؤول النظام.",
    tr: "E-posta gönderimi henüz yapılandırılmadı. Yöneticinizle iletişime geçin.",
  },
  m0375: {
    en: "Staff account email",
    ar: "البريد الإلكتروني لحساب الموظف",
    tr: "Hesap e-posta adresi",
  },
  m0376: {
    en: "Use a unique password of 16–128 characters.",
    ar: "استخدم كلمة مرور فريدة من ١٦ إلى ١٢٨ حرفًا.",
    tr: "16–128 karakterlik benzersiz bir parola kullanın.",
  },
  m0377: {
    en: "New password",
    ar: "كلمة المرور الجديدة",
    tr: "Yeni parola",
  },
  m0378: {
    en: "Confirm password",
    ar: "تأكيد كلمة المرور",
    tr: "Parolayı onayla",
  },
  m0379: {
    en: "Open the link from your latest email. If it has expired, request a new link.",
    ar: "افتح الرابط من أحدث رسالة. إذا انتهت صلاحيته، فاطلب رابطًا جديدًا.",
    tr: "Son e-postanızdaki bağlantıyı açın. Süresi dolmuşsa yeni bağlantı isteyin.",
  },
  m0380: {
    en: "Working…",
    ar: "جارٍ المعالجة…",
    tr: "İşleniyor…",
  },
  m0381: {
    en: "If the account is eligible, an email will arrive. Check spam and wait a minute before trying again.",
    ar: "إذا كان الحساب مؤهلاً، فستصلك رسالة. تحقّق من البريد غير المرغوب فيه وانتظر دقيقة قبل إعادة المحاولة.",
    tr: "Hesap uygunsa e-posta gelecektir. Gereksiz postayı kontrol edin ve tekrar denemeden önce bir dakika bekleyin.",
  },
  m0382: {
    en: "Request accepted. Check your email, unless it is already verified.",
    ar: "تم قبول الطلب. تحقّق من بريدك، ما لم يكن مؤكداً بالفعل.",
    tr: "İstek kabul edildi. Adres zaten doğrulanmadıysa e-postanızı kontrol edin.",
  },
  m0383: {
    en: "Password changed. Sign in again.",
    ar: "تم تغيير كلمة المرور. سجّل الدخول من جديد.",
    tr: "Parola değişti. Yeniden giriş yapın.",
  },
  m0384: {
    en: "Email verified. Return to security settings to refresh the status.",
    ar: "تم تأكيد البريد الإلكتروني. ارجع إلى إعدادات الأمان لتحديث الحالة.",
    tr: "E-posta doğrulandı. Durumu yenilemek için güvenlik ayarlarına dönün.",
  },
  m0385: {
    en: "Could not complete the request. Check matching passwords, request a new link, or try again later.",
    ar: "تعذّرت العملية. تحقّق من تطابق كلمتي المرور، أو اطلب رابطًا جديدًا، أو حاول لاحقًا.",
    tr: "İstek tamamlanamadı. Parolaların eşleştiğini kontrol edin, yeni bağlantı isteyin veya sonra deneyin.",
  },
  m0386: {
    en: "Order reports",
    ar: "تقارير الطلبات",
    tr: "Sipariş raporları",
  },
  m0387: {
    en: "Order review",
    ar: "مراجعة الطلبات",
    tr: "Sipariş inceleme",
  },
  m0388: {
    en: "Payments & invoicing",
    ar: "المدفوعات والفوترة",
    tr: "Ödemeler ve faturalama",
  },
  m0389: {
    en: "Journal & articles",
    ar: "المجلّة والمقالات",
    tr: "Dergi ve makaleler",
  },
  m0390: {
    en: "Markets & tax",
    ar: "الأسواق والضرائب",
    tr: "Pazarlar ve vergi",
  },
  m0391: {
    en: "Shipping & delivery",
    ar: "الشحن والتوصيل",
    tr: "Kargo ve teslimat",
  },
  m0392: {
    en: "Media library",
    ar: "مكتبة الصور",
    tr: "Medya kütüphanesi",
  },
  m0393: {
    en: "Storefront content",
    ar: "محتوى المتجر",
    tr: "Mağaza içeriği",
  },
  m0394: {
    en: "Store branding",
    ar: "هوية المتجر",
    tr: "Mağaza markası",
  },
  m0395: {
    en: "Skip to content",
    ar: "انتقل إلى المحتوى",
    tr: "İçeriğe atla",
  },
  m0396: {
    en: "Workspace menu",
    ar: "قائمة الإدارة",
    tr: "Yönetim menüsü",
  },
  m0397: {
    en: "Orders",
    ar: "الطلبات",
    tr: "Siparişler",
  },
  m0398: {
    en: "Not implemented yet",
    ar: "لم تُنفّذ بعد",
    tr: "Henüz uygulanmadı",
  },
  m0399: {
    en: "Planned",
    ar: "لاحقًا",
    tr: "Planlandı",
  },
  m0400: {
    en: "Products, media, stock and offers are connected. Supported order operations remain staging-only; customer lookup is read-only.",
    ar: "المنتجات والصور والمخزون والعروض متصلة. عمليات الطلبات المدعومة للاختبار فقط؛ دليل العملاء للقراءة فقط.",
    tr: "Ürünler, medya, stok ve teklifler bağlıdır. Desteklenen sipariş işlemleri yalnızca test içindir; müşteri görünümü salt okunurdur.",
  },
  m0401: {
    en: "Sign out",
    ar: "خروج",
    tr: "Çıkış yap",
  },
  m0402: {
    en: "Close",
    ar: "إغلاق",
    tr: "Kapat",
  },
  m0403: {
    en: "Authenticated merchant session",
    ar: "جلسة تاجر موثّقة",
    tr: "Doğrulanmış satıcı oturumu",
  },
  m0404: {
    en: "Backend permissions apply. Payments and invoicing remain incomplete.",
    ar: "صلاحيات الخادم سارية. الدفع والفوترة غير مكتملين.",
    tr: "Sunucu izinleri geçerlidir. Ödeme ve faturalama tamamlanmamıştır.",
  },
  m0405: {
    en: "Developer components",
    ar: "مكوّنات المطوّرين",
    tr: "Geliştirici bileşenleri",
  },
  m0406: {
    en: "I confirm this shipping configuration change.",
    ar: "أؤكد هذا التغيير في إعدادات الشحن.",
    tr: "Bu kargo yapılandırması değişikliğini onaylıyorum.",
  },
  m0407: {
    en: "Name",
    ar: "الاسم",
    tr: "Ad",
  },
  m0408: {
    en: "Flat amounts — blank means unavailable in that currency",
    ar: "الأسعار الثابتة — اترك العملة فارغة لعدم إتاحتها",
    tr: "Sabit tutarlar — boş bırakılan para birimi kullanılamaz",
  },
  m0409: {
    en: "Shipping amount",
    ar: "مبلغ الشحن",
    tr: "Kargo tutarı",
  },
  m0410: {
    en: "Only manual flat shipping is supported here. No live carrier connection or delivery-time promise. Checkout still checks address, currency, profile and cart; mixed-profile carts remain blocked.",
    ar: "تدعم هذه الصفحة الشحن اليدوي بسعر ثابت فقط، دون اتصال بشركة شحن أو وعد بموعد تسليم. يتحقق الدفع من العنوان والعملة والملف والسلة؛ وتبقى السلال متعددة ملفات الشحن محظورة.",
    tr: "Yalnızca manuel sabit kargo desteklenir. Canlı taşıyıcı bağlantısı veya teslimat süresi taahhüdü yoktur. Ödeme hâlâ adresi, para birimini, profili ve sepeti kontrol eder; karma profilli sepetler engellidir.",
  },
  m0411: {
    en: "Shipping configuration saved.",
    ar: "تم حفظ إعدادات الشحن.",
    tr: "Kargo yapılandırması kaydedildi.",
  },
  m0412: {
    en: "Could not save. Nothing is automatically retried. Check the values and reload if another editor made changes.",
    ar: "تعذّر الحفظ. لا تتم إعادة المحاولة تلقائياً. تحقق من القيم وأعد التحميل إذا عدّل مستخدم آخر الإعدادات.",
    tr: "Kaydedilemedi. Otomatik tekrar denenmez. Değerleri kontrol edin; başka düzenleyici değişiklik yaptıysa yenileyin.",
  },
  m0413: {
    en: "1. Shipping profiles",
    ar: "١. ملفات الشحن",
    tr: "1. Kargo profilleri",
  },
  m0414: {
    en: "Assign profiles from each product’s edit page. Creating a profile does not change any product.",
    ar: "عيّن الملف من صفحة تعديل كل منتج. إنشاء ملف لا يغيّر المنتجات.",
    tr: "Profilleri ürün düzenleme sayfasından atayın. Profil oluşturmak ürünleri değiştirmez.",
  },
  m0415: {
    en: "Create shipping profile",
    ar: "إنشاء ملف شحن",
    tr: "Kargo profili oluştur",
  },
  m0416: {
    en: "Create profile",
    ar: "إنشاء الملف",
    tr: "Profil oluştur",
  },
  m0417: {
    en: "2. Locations & country zones",
    ar: "٢. المواقع ومناطق البلدان",
    tr: "2. Konumlar ve ülke bölgeleri",
  },
  m0418: {
    en: "Default sales channel linked",
    ar: "مرتبط بقناة البيع الافتراضية",
    tr: "Varsayılan satış kanalı bağlı",
  },
  m0419: {
    en: "Needs default sales-channel link in stock-location administration",
    ar: "يحتاج إلى ربط قناة البيع الافتراضية من إدارة مواقع المخزون",
    tr: "Stok konumu yönetiminden varsayılan satış kanalı bağlanmalı",
  },
  m0420: {
    en: "Manual fulfillment linked",
    ar: "الشحن اليدوي مرتبط",
    tr: "Manuel sipariş karşılama bağlı",
  },
  m0421: {
    en: "Manual fulfillment not linked",
    ar: "الشحن اليدوي غير مرتبط",
    tr: "Manuel sipariş karşılama bağlı değil",
  },
  m0422: {
    en: "Add the default sales channel and manual fulfillment links without removing any existing links.",
    ar: "إضافة روابط قناة البيع الافتراضية والشحن اليدوي دون إزالة الروابط الحالية.",
    tr: "Mevcut bağlantıları kaldırmadan varsayılan satış kanalı ve manuel karşılama bağlantılarını ekleyin.",
  },
  m0423: {
    en: "Enable location for storefront shipping",
    ar: "تمكين الموقع لشحن المتجر",
    tr: "Konumu mağaza kargosuna aç",
  },
  m0424: {
    en: "Advanced coverage",
    ar: "تغطية متقدمة",
    tr: "Gelişmiş kapsam",
  },
  m0425: {
    en: "Edit country coverage",
    ar: "تعديل تغطية البلدان",
    tr: "Ülke kapsamını düzenle",
  },
  m0426: {
    en: "Countries served by this zone",
    ar: "البلدان التي تخدمها هذه المنطقة",
    tr: "Bu bölgenin hizmet verdiği ülkeler",
  },
  m0427: {
    en: "This changes coverage for every shipping rate in this zone.",
    ar: "يغيّر هذا التغطية لجميع أسعار الشحن في هذه المنطقة.",
    tr: "Bu, bölgedeki tüm kargo ücretlerinin kapsamını değiştirir.",
  },
  m0428: {
    en: "Save coverage",
    ar: "حفظ التغطية",
    tr: "Kapsamı kaydet",
  },
  m0429: {
    en: "Add shipping fulfillment set",
    ar: "إضافة مجموعة تنفيذ شحن",
    tr: "Kargo karşılama kümesi ekle",
  },
  m0430: {
    en: "Stock location",
    ar: "موقع المخزون",
    tr: "Stok konumu",
  },
  m0431: {
    en: "Choose location",
    ar: "اختر الموقع",
    tr: "Konum seçin",
  },
  m0432: {
    en: "Add set",
    ar: "إضافة المجموعة",
    tr: "Küme ekle",
  },
  m0433: {
    en: "Add country zone",
    ar: "إضافة منطقة بلدان",
    tr: "Ülke bölgesi ekle",
  },
  m0434: {
    en: "Fulfillment set",
    ar: "مجموعة التنفيذ",
    tr: "Karşılama kümesi",
  },
  m0435: {
    en: "Choose set",
    ar: "اختر المجموعة",
    tr: "Küme seçin",
  },
  m0436: {
    en: "Countries served by this zone",
    ar: "البلدان التي تخدمها هذه المنطقة",
    tr: "Bu bölgenin hizmet verdiği ülkeler",
  },
  m0437: {
    en: "Country code reference",
    ar: "مرجع رموز البلدان",
    tr: "Ülke kodu referansı",
  },
  m0438: {
    en: "Add zone",
    ar: "إضافة المنطقة",
    tr: "Bölge ekle",
  },
  m0439: {
    en: "3. Flat shipping rates",
    ar: "٣. أسعار الشحن الثابتة",
    tr: "3. Sabit kargo ücretleri",
  },
  m0440: {
    en: "Amounts use major currency units (15 means 15.00). Zero means free shipping. Existing advanced or carrier-calculated options are read-only here.",
    ar: "تُدخل المبالغ بوحدة العملة الرئيسية (15 تعني 15.00). الصفر يعني شحناً مجانياً. الخيارات المتقدمة أو المحسوبة عبر شركة شحن للقراءة فقط هنا.",
    tr: "Tutarlar ana para birimindedir (15, 15,00 demektir). Sıfır ücretsiz kargodur. Gelişmiş veya taşıyıcı hesaplamalı seçenekler burada salt okunurdur.",
  },
  m0441: {
    en: "Available in storefront",
    ar: "متاح في المتجر",
    tr: "Mağazada kullanılabilir",
  },
  m0442: {
    en: "Save rate",
    ar: "حفظ السعر",
    tr: "Ücreti kaydet",
  },
  m0443: {
    en: "Advanced option — manage through native administration.",
    ar: "خيار متقدم — يُدار من لوحة الإدارة الأصلية.",
    tr: "Gelişmiş seçenek — yerel yönetimden düzenleyin.",
  },
  m0444: {
    en: "Create flat rate",
    ar: "إنشاء سعر ثابت",
    tr: "Sabit ücret oluştur",
  },
  m0445: {
    en: "Shipping profile",
    ar: "ملف الشحن",
    tr: "Kargo profili",
  },
  m0446: {
    en: "Choose profile",
    ar: "اختر الملف",
    tr: "Profil seçin",
  },
  m0447: {
    en: "Country zone",
    ar: "منطقة البلدان",
    tr: "Ülke bölgesi",
  },
  m0448: {
    en: "Choose eligible zone",
    ar: "اختر منطقة مؤهلة",
    tr: "Uygun bölge seçin",
  },
  m0449: {
    en: "Link a stock location to the default channel and manual fulfillment first.",
    ar: "اربط موقع المخزون بقناة البيع الافتراضية والشحن اليدوي أولاً.",
    tr: "Önce stok konumunu varsayılan kanala ve manuel karşılamaya bağlayın.",
  },
  m0450: {
    en: "Create rate",
    ar: "إنشاء السعر",
    tr: "Ücret oluştur",
  },
  m0451: {
    en: "Stock editing for untracked or multi-item/bundle variants is not supported here.",
    ar: "تعديل مخزون الخيارات غير المتتبّعة أو المركّبة غير مدعوم هنا.",
    tr: "Takipsiz veya çok öğeli/paket varyantların stok düzenlemesi burada desteklenmez.",
  },
  m0452: {
    en: "Stock by location",
    ar: "المخزون حسب الموقع",
    tr: "Konuma göre stok",
  },
  m0453: {
    en: "Set the actual on-hand count, not a delta. It cannot be lower than reservations. Inventory may be shared; storefront availability depends on sales-channel/location links.",
    ar: "أدخل الرصيد الفعلي، وليس مقدار الزيادة. لا يمكن خفضه دون المحجوز. المخزون قد يكون مشتركًا؛ يُحسب المتاح للمتجر وفق ارتباط قناة المبيعات بالموقع.",
    tr: "Farkı değil, gerçek eldeki sayıyı girin. Ayrılmış miktardan az olamaz. Stok paylaşılabilir; mağaza kullanılabilirliği satış kanalı/konum bağlantılarına bağlıdır.",
  },
  m0454: {
    en: "Stock locations could not be loaded.",
    ar: "تعذّر تحميل مواقع المخزون.",
    tr: "Stok konumları yüklenemedi.",
  },
  m0455: {
    en: "No stock locations available.",
    ar: "لا توجد مواقع مخزون.",
    tr: "Kullanılabilir stok konumu yok.",
  },
  m0456: {
    en: "Variant stock",
    ar: "مخزون الخيار",
    tr: "Varyant stoku",
  },
  m0457: {
    en: "New on-hand count",
    ar: "الرصيد الجديد",
    tr: "Yeni eldeki miktar",
  },
  m0458: {
    en: "Confirm count",
    ar: "تأكيد الرصيد",
    tr: "Miktarı onayla",
  },
  m0459: {
    en: "Save stock",
    ar: "حفظ المخزون",
    tr: "Stoku kaydet",
  },
  m0460: {
    en: "Prices & stock",
    ar: "الأسعار والمخزون",
    tr: "Fiyatlar ve stok",
  },
  m0461: {
    en: "Configure a default market first.",
    ar: "جهّز السوق الافتراضي أولاً.",
    tr: "Önce varsayılan pazar yapılandırın.",
  },
  m0462: {
    en: "Variants, prices & stock",
    ar: "الخيارات والأسعار والمخزون",
    tr: "Varyantlar, fiyatlar ve stok",
  },
  m0463: {
    en: "Price and stock changes affect the live store. Adding/removing variants or option values requires a draft; unpublish first.",
    ar: "تعديلات الأسعار والمخزون تؤثّر مباشرة في المتجر. الإضافة والإزالة وتوسيع قيم الخيارات متاحة للمسودات فقط؛ ألغِ النشر أولًا.",
    tr: "Fiyat ve stok değişiklikleri canlı mağazayı etkiler. Varyant veya seçenek değeri eklemek/kaldırmak taslak gerektirir; önce yayından kaldırın.",
  },
  m0464: {
    en: "This interface edits simple base prices in existing currencies. Conditional/tiered pricing and new option dimensions are not supported here. Draft variants can receive a base price in the current default currency.",
    ar: "تدعم هذه الواجهة الأسعار الأساسية البسيطة بكل العملات الموجودة. الأسعار المشروطة أو المتدرجة وأبعاد الخيارات الجديدة غير مدعومة هنا. يمكن إضافة سعر بالعملة الافتراضية إلى خيارات المسودة.",
    tr: "Bu arayüz mevcut para birimlerinde basit temel fiyatları düzenler. Koşullu/kademeli fiyatlar ve yeni seçenek boyutları desteklenmez. Taslak varyantlara güncel varsayılan para biriminde temel fiyat eklenebilir.",
  },
  m0465: {
    en: "Variant title",
    ar: "عنوان الخيار",
    tr: "Varyant başlığı",
  },
  m0466: {
    en: "Price",
    ar: "السعر",
    tr: "Fiyat",
  },
  m0467: {
    en: "Leave the checkbox unchecked to save title/SKU only. This does not add stock or publish the product.",
    ar: "اترك المربع دون تحديد لحفظ العنوان والرمز فقط. لا يُضاف مخزون أو يُنشر المنتج تلقائياً.",
    tr: "Yalnızca başlık/SKU kaydetmek için kutuyu işaretlemeyin. Bu işlem stok eklemez veya ürünü yayımlamaz.",
  },
  m0468: {
    en: "Pricing is not editable here: advanced pricing or a published variant without a price. You may still edit title and SKU.",
    ar: "السعر غير قابل للتعديل هنا: تسعير غير بسيط أو خيار منشور دون سعر. عنوان الخيار والرمز قابلان للتعديل.",
    tr: "Fiyat burada düzenlenemez: gelişmiş fiyatlandırma veya fiyatsız yayımlanmış varyant. Başlık ve SKU yine düzenlenebilir.",
  },
  m0469: {
    en: "Add a base price in another market currency",
    ar: "إضافة سعر بعملة سوق أخرى",
    tr: "Başka pazar para biriminde temel fiyat ekle",
  },
  m0470: {
    en: "New price currency",
    ar: "عملة السعر الجديد",
    tr: "Yeni fiyat para birimi",
  },
  m0471: {
    en: "New currency price",
    ar: "السعر الجديد",
    tr: "Yeni para birimi fiyatı",
  },
  m0472: {
    en: "I confirm this variant and price change",
    ar: "أؤكّد تعديل هذا الخيار وأسعاره",
    tr: "Bu varyant ve fiyat değişikliğini onaylıyorum",
  },
  m0473: {
    en: "Save variant & prices",
    ar: "حفظ الخيار والأسعار",
    tr: "Varyantı ve fiyatları kaydet",
  },
  m0474: {
    en: "Remove this variant",
    ar: "إزالة هذا الخيار",
    tr: "Bu varyantı kaldır",
  },
  m0475: {
    en: "Type its SKU to confirm. The last variant or a variant with reservations cannot be removed.",
    ar: "اكتب رمز الخيار للتأكيد. لا يمكن إزالة آخر خيار أو خيار عليه حجز.",
    tr: "Onay için SKU'sunu yazın. Son varyant veya rezervasyonu olan varyant kaldırılamaz.",
  },
  m0476: {
    en: "Confirm SKU",
    ar: "تأكيد الرمز",
    tr: "SKU'yu onayla",
  },
  m0477: {
    en: "Remove variant",
    ar: "إزالة الخيار",
    tr: "Varyantı kaldır",
  },
  m0478: {
    en: "Add an option value",
    ar: "إضافة قيمة خيار",
    tr: "Seçenek değeri ekle",
  },
  m0479: {
    en: "Add a value (such as 200 g) to an existing dimension, then select it when creating a variant. Unused values are not deleted automatically.",
    ar: "أضف قيمة (مثل 200 g) لبُعد موجود، ثم اخترها عند إنشاء الخيار. القيم غير المستخدمة لا تُحذف تلقائيًا.",
    tr: "Mevcut boyuta değer (ör. 200 g) ekleyin, sonra varyant oluştururken seçin. Kullanılmayan değerler otomatik silinmez.",
  },
  m0480: {
    en: "Dimension",
    ar: "البُعد",
    tr: "Boyut",
  },
  m0481: {
    en: "New value",
    ar: "القيمة الجديدة",
    tr: "Yeni değer",
  },
  m0482: {
    en: "Add value",
    ar: "إضافة القيمة",
    tr: "Değer ekle",
  },
  m0483: {
    en: "Add a product variant",
    ar: "إضافة خيار منتج",
    tr: "Ürün varyantı ekle",
  },
  m0484: {
    en: "Create variant",
    ar: "إنشاء الخيار",
    tr: "Varyant oluştur",
  },
  m0485: {
    en: "NOWPayments — isolated staging activation",
    ar: "NOWPayments — تفعيل الاختبار المعزول",
    tr: "NOWPayments — yalıtılmış test etkinleştirmesi",
  },
  m0486: {
    en: "Connection state:",
    ar: "حالة الربط:",
    tr: "Bağlantı durumu:",
  },
  m0487: {
    en: "This uses the external provider's real API, not a sandbox. Use only an isolated approved staging account. Merchant read access is not legal, asset/network or IPN approval. Crypto checkout is unavailable for shipping to Türkiye.",
    ar: "يستخدم هذا واجهة المزود الفعلية وليس بيئة وهمية. استخدم حساب اختبار معزولاً ومعتمداً فقط. قراءة الحساب ليست اعتماداً قانونياً أو اعتماداً للشبكة أو IPN. الدفع بالعملات المشفرة غير متاح للشحن إلى تركيا.",
    tr: "Bu işlem sağlayıcının gerçek API'sini kullanır, test ortamını değil. Yalnızca onaylı, yalıtılmış hazırlık hesabı kullanın. Satıcı okuma erişimi yasal, varlık/ağ veya IPN onayı değildir. Türkiye'ye teslimatta kripto ödeme kullanılamaz.",
  },
  m0488: {
    en: "Save and verify your account above, disable any conventional gateway, then enable. Stop new invoices to drain existing obligations before switching accounts. Uncertain/expired invoices require operator review; they are never automatically replaced. Existing invoices can still settle while draining.",
    ar: "احفظ حسابك وتحقق منه أعلاه وعطّل البوابة التقليدية ثم فعّل. أوقف الفواتير الجديدة لتصفية الالتزامات قبل تبديل الحساب. الفواتير المجهولة أو المنتهية تتطلب مراجعة ولا تُستبدل تلقائياً. يمكن تسوية الفواتير السابقة أثناء التصفية.",
    tr: "Yukarıda hesabı kaydedip doğrulayın, geleneksel ağ geçidini kapatıp etkinleştirin. Hesap değiştirmeden önce yeni faturaları durdurup mevcut yükümlülükleri tamamlayın. Belirsiz/süresi dolan faturalar operatör incelemesi gerektirir; otomatik yenilenmez. Mevcut faturalar boşaltma sırasında hâlâ ödenebilir.",
  },
  m0489: {
    en: "Connection change confirmed. Existing payment obligations are preserved.",
    ar: "تم تأكيد التغيير مع الحفاظ على التزامات الدفع السابقة.",
    tr: "Bağlantı değişikliği doğrulandı. Mevcut ödeme yükümlülükleri korundu.",
  },
  m0490: {
    en: "No change confirmed. Reload and check owner verification, revisions and outstanding obligations.",
    ar: "لم يُؤكد التغيير. أعد التحميل وتحقق من المالك والإصدارات والالتزامات المعلقة.",
    tr: "Değişiklik doğrulanmadı. Yenileyip sahip doğrulamasını, sürümleri ve açık yükümlülükleri kontrol edin.",
  },
  m0491: {
    en: "Staff password",
    ar: "كلمة مرور الموظف",
    tr: "Hesap parolası",
  },
  m0492: {
    en: "MFA code if enabled",
    ar: "رمز المصادقة إن كانت مفعلة",
    tr: "Etkinse MFA kodu",
  },
  m0493: {
    en: "I confirm isolated staging use and understand that stopping new invoices does not cancel existing payments.",
    ar: "أؤكد الاستخدام المعزول وأفهم أن إيقاف الفواتير الجديدة لا يلغي الدفعات السابقة.",
    tr: "Yalıtılmış test kullanımını onaylıyorum; yeni faturaları durdurmanın mevcut ödemeleri iptal etmediğini anlıyorum.",
  },
  m0494: {
    en: "Enable saved crypto account",
    ar: "تفعيل حساب الدفع المشفّر",
    tr: "Kayıtlı kripto hesabını etkinleştir",
  },
  m0495: {
    en: "Stop NEW invoices / start drain",
    ar: "إيقاف الفواتير الجديدة وبدء التصفية",
    tr: "YENİ faturaları durdur / boşaltmayı başlat",
  },
  m0496: {
    en: "Finish drain after obligations cleared",
    ar: "إنهاء التصفية بعد إغلاق الالتزامات",
    tr: "Yükümlülükler bitince boşaltmayı tamamla",
  },
  m0497: {
    en: "Order email status",
    ar: "حالة رسائل الطلبات",
    tr: "Sipariş e-posta durumu",
  },
  m0498: {
    en: "Staging paid-admission, captured-card and committed manual-shipment receipts. Provider acceptance is not inbox delivery. Unknown outcomes are not automatically resent; check the configured provider before any manual follow-up. Confirmed full-refund/cancellation notices require separate staging opt-in.",
    ar: "إيصالات الطلبات المسجّلة محاسبياً ودفعات البطاقات المحصّلة وتأكيدات الشحن اليدوي المثبّتة في الاختبار. قبول مزود البريد لا يؤكد وصول الرسالة. لا تُعاد المحاولات غير المؤكدة تلقائياً؛ راجع مزود البريد قبل أي متابعة يدوية. تتطلب إشعارات الإلغاء والاسترداد الكامل المؤكد تفعيل الاختبار بشكل مستقل.",
    tr: "Test ortamı ödeme kabulü, kart tahsilatı ve kaydedilmiş manuel kargo bildirimleri. Sağlayıcı kabulü gelen kutusuna teslim değildir. Belirsiz sonuçlar otomatik yeniden gönderilmez; manuel işlemden önce sağlayıcıyı kontrol edin. Doğrulanmış tam iade/iptal bildirimleri ayrı test izni gerektirir.",
  },
  m0499: {
    en: "Email delivery options: Brevo or SendGrid, selected during installation. No automatic provider failover.",
    ar: "خيارات إرسال البريد: بريفو أو سندغريد، تُختار عند التثبيت. لا يوجد تبديل تلقائي بين المزودين.",
    tr: "E-posta seçenekleri: kurulumda seçilen Brevo veya SendGrid. Otomatik sağlayıcı geçişi yoktur.",
  },
  m0500: {
    en: "Shipment emails are disabled.",
    ar: "رسائل الشحن معطّلة.",
    tr: "Kargo e-postaları kapalı.",
  },
  m0501: {
    en: "Native captured-card receipts are disabled.",
    ar: "إيصالات البطاقات المحصّلة معطّلة.",
    tr: "Yerel kart tahsilatı bildirimleri kapalı.",
  },
  m0502: {
    en: "Refund/cancellation notices are disabled.",
    ar: "إشعارات الاسترداد والإلغاء معطّلة.",
    tr: "İade/iptal bildirimleri kapalı.",
  },
  m0503: {
    en: "Email status unavailable.",
    ar: "حالة الرسائل غير متاحة.",
    tr: "E-posta durumu kullanılamıyor.",
  },
  m0504: {
    en: "Order emails are disabled.",
    ar: "رسائل الطلبات معطّلة.",
    tr: "Sipariş e-postaları kapalı.",
  },
  m0505: {
    en: "No email dispatches recorded yet.",
    ar: "لا توجد محاولات إرسال مسجّلة بعد.",
    tr: "Henüz e-posta gönderim kaydı yok.",
  },
  m0506: {
    en: "Marked as sent",
    ar: "سُجّل الإرسال",
    tr: "Gönderildi olarak işaretlendi",
  },
  m0507: {
    en: "Refund / cancellation recorded",
    ar: "سُجّل الاسترداد / الإلغاء",
    tr: "İade / iptal kaydedildi",
  },
  m0508: {
    en: "Payment recorded",
    ar: "سُجّلت الدفعة",
    tr: "Ödeme kaydedildi",
  },
  m0509: {
    en: "Accepted by email provider — delivery unverified",
    ar: "قُبلت لدى مزود البريد — الوصول غير مؤكد",
    tr: "E-posta sağlayıcısı kabul etti — teslim doğrulanmadı",
  },
  m0510: {
    en: "Source requires review — not sent",
    ar: "المصدر يحتاج مراجعة — لم تُرسل",
    tr: "Kaynak inceleme gerektiriyor — gönderilmedi",
  },
  m0511: {
    en: "Outcome unknown — do not resend",
    ar: "النتيجة غير مؤكدة — لا تُعد الإرسال",
    tr: "Sonuç belirsiz — tekrar göndermeyin",
  },
  m0512: {
    en: "Current password",
    ar: "كلمة المرور الحالية",
    tr: "Geçerli parola",
  },
  m0513: {
    en: "MFA code, if enabled",
    ar: "رمز التحقق إن كان مفعّلاً",
    tr: "Etkinse MFA kodu",
  },
  m0514: {
    en: "Refunded — accounting recorded",
    ar: "مسترد — سُجّلت المحاسبة",
    tr: "İade edildi — muhasebeye işlendi",
  },
  m0515: {
    en: "Canceled and refunded",
    ar: "ملغى ومسترد",
    tr: "İptal ve iade edildi",
  },
  m0516: {
    en: "Refund pending — do not resubmit",
    ar: "الاسترداد قيد المطابقة — لا تُعد الإرسال",
    tr: "İade bekliyor — tekrar göndermeyin",
  },
  m0517: {
    en: "Provider review required — no new refund",
    ar: "يلزم مراجعة المزوّد — لا تنشئ استرداداً جديداً",
    tr: "Sağlayıcı incelemesi gerekli — yeni iade yok",
  },
  m0518: {
    en: "Unknown — review required",
    ar: "غير معروف — يلزم المراجعة",
    tr: "Bilinmiyor — inceleme gerekli",
  },
  m0519: {
    en: "Original-account refunds",
    ar: "الاسترداد عبر الحساب الأصلي",
    tr: "Özgün hesaptan iadeler",
  },
  m0520: {
    en: "Card / gateway refunds and cancellations",
    ar: "استرداد وإلغاء مدفوعات البوابات",
    tr: "Kart / ağ geçidi iadeleri ve iptaller",
  },
  m0521: {
    en: "Isolated staging only. Full captured amount only, through the original signed gateway account and credential version. Unshipped cancellation refunds first, then releases reservations without reducing stock. Fully shipped refunds never restock items. Partial shipments, partial refunds and returns require separate review. Crypto automatic refunds remain unsupported.",
    ar: "بيئة اختبار معزولة فقط. يُسترد المبلغ المحصّل كاملاً عبر بوابة الدفع وحسابها وإصدار بيانات الاعتماد الأصلي. إلغاء غير المشحون يرد الأموال أولاً ثم يحرّر الحجوزات دون خصم المخزون. استرداد المشحون كاملاً لا يعيد الأصناف للمخزون. الشحن الجزئي والاسترداد الجزئي والمرتجعات تتطلب مراجعة منفصلة. الاسترداد الآلي للعملات المشفّرة غير مدعوم.",
    tr: "Yalnızca yalıtılmış test. Yalnızca tam tahsilat tutarı, özgün imzalı ağ geçidi hesabı ve kimlik bilgisi sürümü üzerinden. Gönderilmemiş iptal önce iade eder, sonra stoku azaltmadan rezervasyonu bırakır. Tam gönderilmiş siparişin iadesi stok eklemez. Kısmi gönderim/iade ve ürün iadeleri ayrı inceleme gerektirir. Otomatik kripto iadesi desteklenmez.",
  },
  m0522: {
    en: "A timeout is not a failed refund. Reload this page and use Check original provider; this only reads status and retries local accounting, never sends another refund. If no refund is found, operator review is required. iyzico uncertain outcomes without a saved verified receipt remain provider-review cases.",
    ar: "انتهاء المهلة لا يعني فشل الاسترداد. أعد تحميل الصفحة واستخدم التحقق من المزوّد الأصلي؛ فهو يقرأ الحالة ويعيد محاولة المحاسبة المحلية فقط، ولا يرسل استرداداً آخر. إن لم يُعثر على استرداد، تلزم مراجعة المشغّل. نتائج iyzico غير المؤكدة دون إيصال موثّق محفوظ تبقى للمراجعة لدى المزوّد.",
    tr: "Zaman aşımı başarısız iade demek değildir. Sayfayı yenileyip Özgün sağlayıcıyı kontrol et işlemini kullanın; yalnızca durumu okur ve yerel muhasebeyi tekrar dener, yeni iade göndermez. İade bulunmazsa operatör incelemesi gerekir. Doğrulanmış makbuzu kaydedilmemiş belirsiz iyzico sonuçları sağlayıcı incelemesinde kalır.",
  },
  m0523: {
    en: "Refund execution is not enabled or unavailable. No refund status can be inferred.",
    ar: "تنفيذ الاسترداد غير مفعّل أو غير متاح. لا يمكن استنتاج حالة الاسترداد.",
    tr: "İade yürütmesi etkin değil veya kullanılamıyor. İade durumu çıkarılamaz.",
  },
  m0524: {
    en: "No captured merchant-gateway orders.",
    ar: "لا توجد طلبات محصّلة عبر حساب بوابة التاجر.",
    tr: "Tahsil edilmiş satıcı ağ geçidi siparişi yok.",
  },
  m0525: {
    en: "Provider outcome unknown. Funds may already have moved. Do not refund from a different account or create a replacement command.",
    ar: "نتيجة المزوّد غير معروفة. قد تكون الأموال قد حُوّلت بالفعل. لا تردّها من حساب آخر ولا تنشئ أمراً بديلاً.",
    tr: "Sağlayıcı sonucu belirsiz. Para zaten hareket etmiş olabilir. Başka hesaptan iade etmeyin veya yeni komut oluşturmayın.",
  },
  m0526: {
    en: "Read original provider only; no new money movement.",
    ar: "قراءة المزوّد الأصلي فقط؛ دون تحويل أموال جديد.",
    tr: "Yalnızca özgün sağlayıcıyı oku; yeni para hareketi yok.",
  },
  m0527: {
    en: "Check original provider",
    ar: "التحقق من المزوّد الأصلي",
    tr: "Özgün sağlayıcıyı kontrol et",
  },
  m0528: {
    en: "Confirm refund of the full captured amount through the original account. This can move funds and cannot be undone here.",
    ar: "أؤكد استرداد كامل المبلغ المحصّل عبر الحساب الأصلي. قد يحوّل هذا الأموال ولا يمكن التراجع عنه هنا.",
    tr: "Özgün hesap üzerinden tam tahsilat iadesini onaylayın. Para hareketine yol açabilir ve burada geri alınamaz.",
  },
  m0529: {
    en: "Refund full amount — no restock",
    ar: "استرداد كامل المبلغ — دون إعادة للمخزون",
    tr: "Tam tutarı iade et — stok ekleme",
  },
  m0530: {
    en: "Cancel unshipped order & refund",
    ar: "إلغاء غير المشحون واسترداد المبلغ",
    tr: "Gönderilmemiş siparişi iptal et ve iade et",
  },
  m0531: {
    en: "Order is not eligible for a new refund command.",
    ar: "الطلب غير مؤهّل لأمر استرداد جديد.",
    tr: "Sipariş yeni iade komutuna uygun değil.",
  },
  m0532: {
    en: "Choose your payment gateway",
    ar: "اختر بوابة الدفع",
    tr: "Ödeme ağ geçidinizi seçin",
  },
  m0533: {
    en: "Connect the account your business already uses. You do not need to open an account with every provider. Selecting a guide does not connect an account or enable checkout.",
    ar: "اربط الحساب الذي يستخدمه نشاطك بالفعل. لا تحتاج إلى فتح حساب لدى كل مزود. اختيار الدليل لا يربط حساباً ولا يفعّل الدفع.",
    tr: "İşletmenizin kullandığı hesabı bağlayın. Her sağlayıcıda hesap açmanız gerekmez. Kılavuz seçmek hesap bağlamaz veya ödemeyi açmaz.",
  },
  m0534: {
    en: "Gateway setup guides",
    ar: "أدلة إعداد البوابات",
    tr: "Ağ geçidi kurulum kılavuzları",
  },
  m0535: {
    en: " — selected guide",
    ar: " — الدليل المحدد",
    tr: " — seçili kılavuz",
  },
  m0536: {
    en: "Unknown gateway. Choose one of the supported guides above.",
    ar: "بوابة غير معروفة. اختر أحد الأدلة أعلاه.",
    tr: "Bilinmeyen ağ geçidi. Yukarıdaki desteklenen kılavuzlardan birini seçin.",
  },
  m0537: {
    en: "your setup checklist",
    ar: "قائمة الإعداد الخاصة بك",
    tr: "kurulum kontrol listeniz",
  },
  m0538: {
    en: "Current release: setup guidance only. Live activation is not available yet. You can prepare your provider account and use the separate encrypted draft form where available; no keys are entered on this guide.",
    ar: "الإصدار الحالي: إرشادات إعداد فقط. التفعيل الفعلي غير متاح بعد. يمكنك تجهيز حساب المزود واستخدام نموذج المسودة المشفّرة المنفصل عند توفره؛ لا تُدخل مفاتيح في هذا الدليل.",
    tr: "Geçerli sürüm: yalnızca kurulum rehberi. Canlı etkinleştirme henüz yok. Sağlayıcı hesabınızı hazırlayıp varsa ayrı şifreli taslak formunu kullanabilirsiniz; bu kılavuza anahtar girilmez.",
  },
  m0539: {
    en: "Open secure credential draft",
    ar: "فتح مسودة بيانات الربط الآمنة",
    tr: "Güvenli kimlik bilgisi taslağını aç",
  },
  m0540: {
    en: "1. Prepare your merchant account",
    ar: "١. جهّز حساب التاجر",
    tr: "1. Satıcı hesabınızı hazırlayın",
  },
  m0541: {
    en: "Next: finish any identity or business approval requested there, then return to this guide.",
    ar: "التالي: أكمل اعتماد الهوية أو النشاط المطلوب هناك، ثم عد إلى هذا الدليل.",
    tr: "Sonraki adım: istenen kimlik/işletme onayını tamamlayıp kılavuza dönün.",
  },
  m0542: {
    en: "2. Prepare credentials securely",
    ar: "٢. جهّز بيانات الربط بأمان",
    tr: "2. Kimlik bilgilerini güvenle hazırlayın",
  },
  m0543: {
    en: "Keep credentials in your password manager; enter them only in the separate secure credential draft form. Do not send secrets in chat, screenshots, support tickets or URLs. Provider keys are not entered into this read-only guide.",
    ar: "احتفظ بالبيانات في مدير كلمات المرور وأدخلها فقط في نموذج المسودة الآمن المنفصل. لا ترسل الأسرار في المحادثات أو الصور أو تذاكر الدعم أو الروابط. هذا الدليل للقراءة فقط ولا يستقبل مفاتيح المزود.",
    tr: "Bilgileri parola yöneticinizde tutun; yalnızca ayrı güvenli taslak formuna girin. Sohbet, ekran görüntüsü, destek talebi veya URL üzerinden sır göndermeyin. Sağlayıcı anahtarları bu salt okunur kılavuza girilmez.",
  },
  m0544: {
    en: "3. Enable eligible methods with your provider",
    ar: "٣. فعّل الطرق المؤهلة لدى المزود",
    tr: "3. Sağlayıcıda uygun yöntemleri etkinleştirin",
  },
  m0545: {
    en: "Your responsibility: account approval and any requested domain verification. Our responsibility: the supported checkout integration and clear configuration instructions. If a method is missing, check provider approval, currency and domain settings first; availability can also depend on the shopper's device/browser.",
    ar: "مسؤوليتك: اعتماد الحساب وتوثيق النطاق المطلوب. مسؤوليتنا: تكامل الدفع المدعوم وإرشادات الإعداد الواضحة. إذا غابت طريقة دفع فتحقق أولاً من اعتماد المزود والعملة والنطاق؛ وقد يعتمد ظهورها على جهاز المشتري ومتصفحه.",
    tr: "Sizin sorumluluğunuz: hesap onayı ve istenen alan adı doğrulaması. Bizim sorumluluğumuz: desteklenen ödeme entegrasyonu ve açık kurulum talimatları. Eksik yöntem için önce sağlayıcı onayını, para birimini ve alan adını kontrol edin; kullanılabilirlik alıcının cihazına/tarayıcısına da bağlı olabilir.",
  },
  m0546: {
    en: "4. Configure callbacks and verify a test checkout",
    ar: "٤. اضبط الإشعارات وتحقق من عملية دفع تجريبية",
    tr: "4. Geri bildirimleri yapılandırıp test ödemesini doğrulayın",
  },
  m0547: {
    en: "This installation must provide its exact callback/webhook URL before you register it with the provider. Do not guess a URL. Saving keys alone will not mean checkout or webhook delivery has been verified.",
    ar: "يجب أن يوفر هذا المتجر رابط العودة وإشعارات الويب الدقيق قبل تسجيله لدى المزود. لا تخمّن الرابط. حفظ المفاتيح وحده لا يعني التحقق من الدفع أو وصول الإشعارات.",
    tr: "Sağlayıcıya kaydetmeden önce bu kurulum tam callback/webhook URL'sini sağlamalıdır. URL tahmin etmeyin. Anahtar kaydetmek, ödeme veya webhook tesliminin doğrulandığı anlamına gelmez.",
  },
  m0548: {
    en: "Open provider developer guide (new tab)",
    ar: "افتح دليل المطور لدى المزود (علامة تبويب جديدة)",
    tr: "Sağlayıcı geliştirici kılavuzunu aç (yeni sekme)",
  },
  m0549: {
    en: "5. Enable only after verification",
    ar: "٥. فعّل بعد التحقق فقط",
    tr: "5. Yalnızca doğrulamadan sonra etkinleştirin",
  },
  m0550: {
    en: "Live activation is currently unavailable in this release. When supported, activation must follow successful integration checks and selection of supported store regions/currencies. Opening a provider account does not activate this store. Your funds remain with your own provider account.",
    ar: "التفعيل الفعلي غير متاح في هذا الإصدار. عند دعمه، يتطلب نجاح فحوص التكامل واختيار مناطق المتجر وعملاته المدعومة. فتح حساب لدى المزود لا يفعّل الدفع في المتجر. تبقى أموالك لدى حسابك الخاص بالمزود.",
    tr: "Bu sürümde canlı etkinleştirme yoktur. Desteklendiğinde başarılı entegrasyon kontrolleri ve mağaza bölge/para birimi seçimi gereklidir. Sağlayıcı hesabı açmak mağazayı etkinleştirmez. Paranız kendi sağlayıcı hesabınızda kalır.",
  },
  m0551: {
    en: "Enable checkout — not available yet",
    ar: "تفعيل الدفع — غير متاح بعد",
    tr: "Ödemeyi aç — henüz kullanılamıyor",
  },
  m0552: {
    en: "No payment settings have been changed by choosing this guide.",
    ar: "اختيار هذا الدليل لم يغيّر أي إعدادات للدفع.",
    tr: "Kılavuz seçilerek ödeme ayarları değiştirilmedi.",
  },
  m0553: {
    en: "Back to gateway selection",
    ar: "العودة إلى اختيار البوابة",
    tr: "Ağ geçidi seçimine dön",
  },
  m0554: {
    en: "Next step: choose a gateway above to see the account requirements, secure credential checklist and provider links.",
    ar: "الخطوة التالية: اختر بوابة أعلاه لعرض متطلبات الحساب وقائمة بيانات الربط الآمن وروابط المزود.",
    tr: "Sonraki adım: hesap gereksinimlerini, güvenli bilgi listesini ve sağlayıcı bağlantılarını görmek için yukarıdan ağ geçidi seçin.",
  },
  m0555: {
    en: "Product setup check unavailable. Reload to retry.",
    ar: "تعذّر فحص إعداد المنتج. أعد تحميل الصفحة.",
    tr: "Ürün kurulum kontrolü kullanılamıyor. Tekrar denemek için yenileyin.",
  },
  m0556: {
    en: "Sales & shipping setup",
    ar: "إعداد البيع والشحن",
    tr: "Satış ve kargo kurulumu",
  },
  m0557: {
    en: "Advisory only. Actual eligibility depends on currency, taxes, address and cart. Untracked inventory and backorders do not confirm physical stock.",
    ar: "فحص إرشادي فقط. الأهلية الفعلية تعتمد على العملة والضرائب والعنوان والسلة. المخزون غير المتتبّع والطلب المسبق لا يثبتان وجود مخزون فعلي.",
    tr: "Yalnızca tavsiye niteliğinde. Gerçek uygunluk para birimine, vergilere, adrese ve sepete bağlıdır. Takipsiz stok ve ön sipariş fiziksel stoku doğrulamaz.",
  },
  m0558: {
    en: "Shipping profile saved.",
    ar: "تم حفظ ملف الشحن.",
    tr: "Kargo profili kaydedildi.",
  },
  m0559: {
    en: "Could not save. Reload and try again.",
    ar: "تعذّر الحفظ. أعد التحميل وحاول مجدداً.",
    tr: "Kaydedilemedi. Yenileyip tekrar deneyin.",
  },
  m0560: {
    en: "Pass",
    ar: "مكتمل",
    tr: "Uygun",
  },
  m0561: {
    en: "Review",
    ar: "يحتاج مراجعة",
    tr: "İncele",
  },
  m0562: {
    en: "Default currency:",
    ar: "العملة الافتراضية:",
    tr: "Varsayılan para birimi:",
  },
  m0563: {
    en: "Choose a profile",
    ar: "اختر ملفاً",
    tr: "Profil seçin",
  },
  m0564: {
    en: "I confirm changing the shipping profile of this product only.",
    ar: "أؤكد تغيير ملف شحن هذا المنتج فقط.",
    tr: "Yalnızca bu ürünün kargo profilini değiştirmeyi onaylıyorum.",
  },
  m0565: {
    en: "Save shipping profile",
    ar: "حفظ ملف الشحن",
    tr: "Kargo profilini kaydet",
  },
  m0566: {
    en: "Back to articles",
    ar: "العودة للمقالات",
    tr: "Makalelere dön",
  },
  m0567: {
    en: "Edit article",
    ar: "تحرير المقال",
    tr: "Makaleyi düzenle",
  },
  m0568: {
    en: "Article unavailable. Reload to retry.",
    ar: "تعذّر تحميل المقال.",
    tr: "Makale kullanılamıyor. Tekrar denemek için yenileyin.",
  },
  m0569: {
    en: "New draft",
    ar: "مسودة جديدة",
    tr: "Yeni taslak",
  },
  m0570: {
    en: "Draft creation was not confirmed. Check the article list before trying again; a draft may already exist.",
    ar: "لم يتم تأكيد إنشاء المسودة. تحقق من قائمة المقالات قبل المحاولة مجددًا؛ ربما أُنشئت المسودة بالفعل.",
    tr: "Taslak oluşturma onaylanamadı. Yeniden denemeden önce makale listesini kontrol edin; taslak zaten oluşturulmuş olabilir.",
  },
  m0571: {
    en: "Articles unavailable. Ensure the blog database migration is applied.",
    ar: "تعذّر تحميل المقالات. تحقق من تطبيق ترحيل قاعدة البيانات.",
    tr: "Makaleler kullanılamıyor. Blog veritabanı geçişinin uygulandığını kontrol edin.",
  },
  m0572: {
    en: "Drafts are never shown in the storefront.",
    ar: "لا تُعرض المسودات في المتجر.",
    tr: "Taslaklar mağazada asla gösterilmez.",
  },
  m0573: {
    en: "No articles yet. Start with a draft.",
    ar: "لا توجد مقالات بعد. ابدأ بمسودة.",
    tr: "Henüz makale yok. Taslakla başlayın.",
  },
  m0574: {
    en: "Article pages",
    ar: "صفحات المقالات",
    tr: "Makale sayfaları",
  },
  m0575: {
    en: "Markets, currency & tax",
    ar: "الأسواق والعملات والضرائب",
    tr: "Pazarlar, para birimi ve vergi",
  },
  m0576: {
    en: "Explicit commercial settings — no automatic currency conversion or implicit tax activation.",
    ar: "إعدادات تجارية صريحة — لا تحويل تلقائي للعملة ولا تفعيل ضرائب ضمني.",
    tr: "Açık ticari ayarlar — otomatik döviz dönüşümü veya örtük vergi etkinleştirmesi yok.",
  },
  m0577: {
    en: "Commerce settings unavailable. Reload to retry.",
    ar: "تعذّر تحميل الإعدادات.",
    tr: "Ticaret ayarları kullanılamıyor. Tekrar denemek için yenileyin.",
  },
  m0578: {
    en: "Service unavailable",
    ar: "الخدمة غير متاحة",
    tr: "Hizmet kullanılamıyor",
  },
  m0579: {
    en: "The merchant service is unavailable or access was denied. You have not been automatically signed out. Retry or contact the store administrator.",
    ar: "خدمة الإدارة غير متاحة أو لا تملك صلاحية هذا الطلب. لم يتم تسجيل خروجك تلقائيًا. أعد المحاولة أو راجع مسؤول المتجر.",
    tr: "Satıcı hizmeti kullanılamıyor veya erişim reddedildi. Oturumunuz otomatik kapatılmadı. Tekrar deneyin veya mağaza yöneticisine başvurun.",
  },
  m0580: {
    en: "Try again",
    ar: "إعادة المحاولة",
    tr: "Tekrar dene",
  },
  m0581: {
    en: "Reset your password",
    ar: "استعادة كلمة المرور",
    tr: "Parolanızı sıfırlayın",
  },
  m0582: {
    en: "Back to sign in",
    ar: "تسجيل الدخول",
    tr: "Girişe dön",
  },
  m0583: {
    en: "Request a new link",
    ar: "طلب رابط جديد",
    tr: "Yeni bağlantı iste",
  },
  m0584: {
    en: "bubbles — Design room",
    ar: "bubbles — مساحة التصميم",
    tr: "bubbles — Tasarım odası",
  },
  m0585: {
    en: "bubbles — Merchant overview",
    ar: "bubbles — إدارة المتجر",
    tr: "bubbles — Satıcı genel bakışı",
  },
  m0586: {
    en: "Manage your store from your merchant workspace.",
    ar: "أدر متجرك من لوحة التاجر.",
    tr: "Mağazanızı satıcı panelinizden yönetin.",
  },
  m0587: {
    en: "Merchant sign in",
    ar: "دخول التاجر",
    tr: "Satıcı girişi",
  },
  m0588: {
    en: "Sign in with your merchant account. Customer accounts cannot access store management.",
    ar: "سجّل الدخول بحساب التاجر. حسابات العملاء لا تمنح صلاحية إدارة المتجر.",
    tr: "Satıcı hesabınızla giriş yapın. Müşteri hesapları mağaza yönetimine erişemez.",
  },
  m0589: {
    en: "Sign in to continue. If the session-cookie diagnostic below fails, this preview cannot retain sign-in. You do not need to recreate your account.",
    ar: "سجّل الدخول للمتابعة. إذا فشل فحص ملفات الجلسة أدناه، فلن تتمكن هذه المعاينة من الاحتفاظ بتسجيل الدخول. لا حاجة لإعادة إنشاء الحساب.",
    tr: "Devam etmek için giriş yapın. Aşağıdaki oturum çerezi tanısı başarısızsa bu önizleme oturumu koruyamaz. Hesabınızı yeniden oluşturmanız gerekmez.",
  },
  m0590: {
    en: "Your account was verified, but the next browser request did not return the session cookie. The dashboard was not opened. A cookie-preserving preview or deployment is required; changing your password will not fix this transport failure.",
    ar: "نجح التحقق من الحساب، لكن ملف الجلسة لم يصل في الطلب التالي. لم تُفتح لوحة الإدارة. يلزم مسار وصول يدعم ملفات الجلسة، وليس تغيير كلمة المرور.",
    tr: "Hesabınız doğrulandı ancak sonraki tarayıcı isteği oturum çerezini döndürmedi. Panel açılmadı. Çerezi koruyan önizleme veya dağıtım gerekir; parola değiştirmek bu aktarım sorununu çözmez.",
  },
  m0591: {
    en: "Could not sign in. Check your details or try again later.",
    ar: "تعذّر تسجيل الدخول. تحقّق من التفاصيل أو حاول لاحقًا.",
    tr: "Giriş yapılamadı. Bilgilerinizi kontrol edin veya sonra deneyin.",
  },
  m0592: {
    en: "You have signed out.",
    ar: "تم تسجيل الخروج.",
    tr: "Çıkış yaptınız.",
  },
  m0593: {
    en: "Email address",
    ar: "البريد الإلكتروني",
    tr: "E-posta adresi",
  },
  m0594: {
    en: "Password",
    ar: "كلمة المرور",
    tr: "Parola",
  },
  m0595: {
    en: "Leave the code blank if MFA is not enabled. Recovery-code login is not supported in this interface yet.",
    ar: "اترك الرمز فارغاً إذا لم تفعّل MFA. رموز الاسترداد غير مدعومة في هذه الواجهة بعد.",
    tr: "MFA etkin değilse kodu boş bırakın. Kurtarma koduyla giriş bu arayüzde henüz desteklenmiyor.",
  },
  m0596: {
    en: "Sign in",
    ar: "تسجيل الدخول",
    tr: "Giriş yap",
  },
  m0597: {
    en: "Forgot your password?",
    ar: "نسيت كلمة المرور؟",
    tr: "Parolanızı mı unuttunuz?",
  },
  m0598: {
    en: "Add image",
    ar: "إضافة صورة",
    tr: "Görsel ekle",
  },
  m0599: {
    en: "Static JPEG, PNG or WebP, up to 5 MB and 20 megapixels. Images are resized to fit 2000 × 2000 and re-encoded to WebP with metadata removed. Up to 100 library images; files are public.",
    ar: "صور JPEG أو PNG أو WebP ثابتة، حتى 5 ميجابايت و20 مليون بكسل. تُصغّر لتناسب 2000 × 2000 ويُعاد ترميزها إلى WebP وإزالة بياناتها الوصفية. حتى 100 صورة؛ الملفات عامة.",
    tr: "Statik JPEG, PNG veya WebP, en fazla 5 MB ve 20 megapiksel. Görseller 2000 × 2000 içine sığacak şekilde küçültülür ve meta veriler temizlenerek WebP'ye dönüştürülür. En fazla 100 kütüphane görseli; dosyalar herkese açıktır.",
  },
  m0600: {
    en: "Copy an image URL into branding or content fields. File deletion is intentionally unavailable to avoid breaking references.",
    ar: "انسخ رابط الصورة إلى حقول الشعار أو المحتوى. لا يوجد حذف ملفات لتجنّب كسر الصور المستخدمة.",
    tr: "Görsel URL'sini marka veya içerik alanlarına kopyalayın. Bağlantıları bozmamak için dosya silme bilinçli olarak sunulmaz.",
  },
  m0601: {
    en: "Image URL",
    ar: "رابط الصورة",
    tr: "Görsel URL'si",
  },
  m0602: {
    en: "No library images yet.",
    ar: "لم تُضف صور بعد.",
    tr: "Henüz kütüphane görseli yok.",
  },
  m0603: {
    en: "Fulfillment",
    ar: "التجهيز والشحن",
    tr: "Sipariş karşılama",
  },
  m0604: {
    en: "Cancellation",
    ar: "الإلغاء",
    tr: "İptal",
  },
  m0605: {
    en: "Refund",
    ar: "الاسترداد",
    tr: "İade",
  },
  m0606: {
    en: "Paid order operations",
    ar: "إجراءات الطلبات المدفوعة",
    tr: "Ödenmiş sipariş işlemleri",
  },
  m0607: {
    en: "Admission-accounted orders",
    ar: "الطلبات المسجّلة بدفتر الاعتماد",
    tr: "Kabul muhasebesi işlenmiş siparişler",
  },
  m0608: {
    en: "Isolated staging. Review requests never execute an action. The separate manual dispatch control records an already manually shipped full order and updates stock. It does not buy a carrier label. Shipment email runs separately only when enabled. Crypto cancellation/refund requests below are review-only. Conventional gateway execution is in the separate section above.",
    ar: "بيئة اختبار معزولة. طلبات المراجعة لا تنفّذ أي إجراء. زر تأكيد الشحن اليدوي المنفصل يسجّل شحن الطلب كاملاً ويحدّث المخزون. لا يشتري بوليصة نقل. تُرسل رسالة الشحن بشكل منفصل فقط عند تفعيلها. طلبات إلغاء واسترداد العملات المشفّرة أدناه للمراجعة فقط. تنفيذ بوابات الدفع في القسم المنفصل أعلاه.",
    tr: "Yalıtılmış test. İnceleme istekleri işlem yürütmez. Ayrı manuel gönderim kontrolü, önceden elle gönderilmiş tam siparişi kaydeder ve stoku günceller. Taşıyıcı etiketi satın almaz. Kargo e-postası yalnızca etkinse ayrı çalışır. Aşağıdaki kripto iptal/iade istekleri yalnızca incelemedir. Geleneksel ağ geçidi yürütmesi yukarıdaki ayrı bölümdedir.",
  },
  m0609: {
    en: "Only admission-accounted orders are listed (latest 100). Pending means no lifecycle action is recorded, not that payment is pending. Refunds must use the original gateway and merchant account; crypto refunds require separate operator reconciliation.",
    ar: "تظهر أحدث ١٠٠ طلب مسجّل محاسبياً فقط. الانتظار يعني عدم تسجيل إجراء للطلب، وليس انتظار الدفع. يجب أن يتم الاسترداد عبر بوابة وحساب التاجر الأصليين؛ واسترداد العملات المشفّرة يحتاج مطابقة منفصلة من المشغّل.",
    tr: "Yalnızca kabul muhasebesi işlenmiş son 100 sipariş listelenir. Bekliyor, yaşam döngüsü işlemi kaydedilmedi demektir; ödeme bekliyor değildir. İadeler özgün ağ geçidi ve satıcı hesabını kullanmalıdır; kripto iadeleri ayrı operatör mutabakatı gerektirir.",
  },
  m0610: {
    en: "Refund confirmed and native accounting recorded.",
    ar: "تأكد الاسترداد وسُجّلت المحاسبة.",
    tr: "İade doğrulandı ve yerel muhasebeye işlendi.",
  },
  m0611: {
    en: "Refund not yet fully accounted. Check its status; do not resubmit.",
    ar: "لم تكتمل مطابقة الاسترداد بعد. تحقّق من حالته ولا تُعد الإرسال.",
    tr: "İade henüz tam işlenmedi. Durumunu kontrol edin; tekrar göndermeyin.",
  },
  m0612: {
    en: "Response not confirmed. Reload existing refund status before any action.",
    ar: "الاستجابة غير مؤكدة. أعد تحميل حالة الاسترداد المسجّل قبل أي إجراء.",
    tr: "Yanıt doğrulanmadı. İşlemden önce mevcut iade durumunu yenileyin.",
  },
  m0613: {
    en: "Manual shipment and stock update recorded.",
    ar: "سُجّل الشحن اليدوي وتحديث المخزون.",
    tr: "Manuel gönderim ve stok güncellemesi kaydedildi.",
  },
  m0614: {
    en: "Review request recorded. Nothing was executed.",
    ar: "سُجّل طلب المراجعة. لم يتم تنفيذ أي إجراء.",
    tr: "İnceleme isteği kaydedildi. İşlem yürütülmedi.",
  },
  m0615: {
    en: "Request not confirmed. Reload and review existing requests before trying again.",
    ar: "لم يتم تأكيد الطلب. أعد التحميل وراجع الطلبات المسجّلة قبل المحاولة مجدداً.",
    tr: "İstek doğrulanmadı. Tekrar denemeden mevcut istekleri yenileyip inceleyin.",
  },
  m0616: {
    en: "Order review unavailable or not enabled. No order status can be inferred.",
    ar: "مراجعة الطلبات غير متاحة أو غير مفعّلة. لا يمكن استنتاج حالة الطلب.",
    tr: "Sipariş inceleme kullanılamıyor veya etkin değil. Sipariş durumu çıkarılamaz.",
  },
  m0617: {
    en: "No accounted orders.",
    ar: "لا توجد طلبات مسجّلة محاسبياً.",
    tr: "Muhasebeleştirilmiş sipariş yok.",
  },
  m0618: {
    en: "Payment recorded: paid",
    ar: "الدفع المسجّل: مدفوع",
    tr: "Ödeme kaydı: ödendi",
  },
  m0619: {
    en: "Shipped manually",
    ar: "تم الشحن يدوياً",
    tr: "Manuel gönderildi",
  },
  m0620: {
    en: "Review required",
    ar: "يتطلب مراجعة",
    tr: "İnceleme gerekli",
  },
  m0621: {
    en: "Lifecycle: pending",
    ar: "إجراءات الطلب: قيد الانتظار",
    tr: "Yaşam döngüsü: bekliyor",
  },
  m0622: {
    en: "review required, not executed",
    ar: "يتطلب مراجعة، لم يُنفّذ",
    tr: "inceleme gerekli, yürütülmedi",
  },
  m0623: {
    en: "Confirm full manual dispatch",
    ar: "تأكيد الشحن اليدوي الكامل",
    tr: "Tam manuel gönderimi onayla",
  },
  m0624: {
    en: "Only use this after handing every order item to your manually arranged delivery service. The original reserved warehouse is used. No partial shipments, tracking labels or carrier purchases.",
    ar: "استخدم هذا بعد تسليم جميع أصناف الطلب لخدمة التوصيل المرتّبة يدوياً. يُستخدم المستودع المحجوز الأصلي. لا يدعم الشحن الجزئي أو بوالص التتبع أو شراء خدمة النقل.",
    tr: "Yalnızca tüm sipariş kalemlerini ayarladığınız teslimat hizmetine verdikten sonra kullanın. İlk ayrılmış depo kullanılır. Kısmi gönderim, takip etiketi veya taşıyıcı satın alımı yoktur.",
  },
  m0625: {
    en: "Every item has been manually shipped. Record shipment and decrement reserved stock once.",
    ar: "تم شحن جميع الأصناف يدوياً. سجّل الشحن واخصم المخزون المحجوز مرة واحدة.",
    tr: "Her kalem manuel gönderildi. Gönderimi kaydet ve ayrılmış stoku bir kez azalt.",
  },
  m0626: {
    en: "Record manual shipment & update stock",
    ar: "تسجيل الشحن اليدوي وتحديث المخزون",
    tr: "Manuel gönderimi kaydet ve stoku güncelle",
  },
  m0627: {
    en: "Request type",
    ar: "نوع الطلب",
    tr: "İstek türü",
  },
  m0628: {
    en: "I am requesting review only. No shipment or money movement will occur.",
    ar: "أطلب المراجعة فقط. لن يحدث شحن أو تحويل أموال.",
    tr: "Yalnızca inceleme istiyorum. Gönderim veya para hareketi olmayacak.",
  },
  m0629: {
    en: "Request review",
    ar: "طلب مراجعة",
    tr: "İnceleme iste",
  },
  m0630: {
    en: "Creation reserved",
    ar: "إنشاء محجوز",
    tr: "Oluşturma ayrıldı",
  },
  m0631: {
    en: "Invoice recorded",
    ar: "الفاتورة مسجلة",
    tr: "Fatura kaydedildi",
  },
  m0632: {
    en: "Needs review",
    ar: "يتطلب مراجعة",
    tr: "İnceleme gerekiyor",
  },
  m0633: {
    en: "Awaiting reconciliation",
    ar: "بانتظار المطابقة",
    tr: "Mutabakat bekliyor",
  },
  m0634: {
    en: "Binding checked — not order-paid",
    ar: "تم فحص الربط — ليس تأكيد دفع الطلب",
    tr: "Bağlantı kontrol edildi — sipariş ödenmiş değil",
  },
  m0635: {
    en: "Waiting",
    ar: "بانتظار الدفع",
    tr: "Bekliyor",
  },
  m0636: {
    en: "Confirming",
    ar: "قيد التأكيد",
    tr: "Doğrulanıyor",
  },
  m0637: {
    en: "Confirmed",
    ar: "مؤكد",
    tr: "Doğrulandı",
  },
  m0638: {
    en: "Sending",
    ar: "قيد الإرسال",
    tr: "Gönderiliyor",
  },
  m0639: {
    en: "Partially paid",
    ar: "مدفوع جزئيًا",
    tr: "Kısmen ödendi",
  },
  m0640: {
    en: "Finished",
    ar: "مكتمل لدى المزود",
    tr: "Tamamlandı",
  },
  m0641: {
    en: "Failed",
    ar: "فشل",
    tr: "Başarısız",
  },
  m0642: {
    en: "Expired",
    ar: "منتهي",
    tr: "Süresi doldu",
  },
  m0643: {
    en: "Unknown",
    ar: "غير معروف",
    tr: "Bilinmiyor",
  },
  m0644: {
    en: "Provider check in progress",
    ar: "فحص المزود جارٍ",
    tr: "Sağlayıcı kontrol ediliyor",
  },
  m0645: {
    en: "Invoice/payment binding matched",
    ar: "تمت مطابقة ربط الفاتورة والدفع",
    tr: "Fatura/ödeme bağlantısı eşleşti",
  },
  m0646: {
    en: "Retry limit reached",
    ar: "تم بلوغ حد المحاولات",
    tr: "Tekrar deneme sınırına ulaşıldı",
  },
  m0647: {
    en: "Account configuration mismatch",
    ar: "عدم تطابق إعداد الحساب",
    tr: "Hesap yapılandırması uyuşmuyor",
  },
  m0648: {
    en: "Payment binding mismatch",
    ar: "عدم تطابق ربط الدفع",
    tr: "Ödeme bağlantısı uyuşmuyor",
  },
  m0649: {
    en: "Provider temporarily unavailable",
    ar: "المزود غير متاح مؤقتًا",
    tr: "Sağlayıcı geçici olarak kullanılamıyor",
  },
  m0650: {
    en: "Reconciliation requires review",
    ar: "المطابقة تتطلب مراجعة",
    tr: "Mutabakat inceleme gerektiriyor",
  },
  m0651: {
    en: "No diagnostic recorded",
    ar: "لا يوجد تشخيص مسجل",
    tr: "Tanı kaydı yok",
  },
  m0652: {
    en: "Settlement pending",
    ar: "التسوية معلقة",
    tr: "Mutabakat bekliyor",
  },
  m0653: {
    en: "Settlement candidate only — order not completed",
    ar: "مرشح للتسوية فقط — لم يكتمل الطلب",
    tr: "Yalnızca mutabakat adayı — sipariş tamamlanmadı",
  },
  m0654: {
    en: "Not eligible for settlement",
    ar: "غير مؤهل للتسوية",
    tr: "Mutabakata uygun değil",
  },
  m0655: {
    en: "Settlement needs review",
    ar: "التسوية تتطلب مراجعة",
    tr: "Mutabakat inceleme gerektiriyor",
  },
  m0656: {
    en: "Settlement not assessed",
    ar: "لم تُقيّم التسوية",
    tr: "Mutabakat değerlendirilmedi",
  },
  m0657: {
    en: "Provider reports refund",
    ar: "المزود يبلغ عن استرداد",
    tr: "Sağlayıcı iade bildiriyor",
  },
  m0658: {
    en: "Provider reports failure",
    ar: "المزود يبلغ عن فشل",
    tr: "Sağlayıcı başarısızlık bildiriyor",
  },
  m0659: {
    en: "Provider reports expiry",
    ar: "المزود يبلغ عن انتهاء المهلة",
    tr: "Sağlayıcı süre sonu bildiriyor",
  },
  m0660: {
    en: "Partial payment requires review",
    ar: "الدفعة الجزئية تتطلب مراجعة",
    tr: "Kısmi ödeme inceleme gerektiriyor",
  },
  m0661: {
    en: "Awaiting provider finished status",
    ar: "بانتظار اكتمال الدفع لدى المزود",
    tr: "Sağlayıcının tamamlandı durumu bekleniyor",
  },
  m0662: {
    en: "Unknown provider status",
    ar: "حالة مزود غير معروفة",
    tr: "Bilinmeyen sağlayıcı durumu",
  },
  m0663: {
    en: "Missing or invalid exact amounts",
    ar: "مبالغ دقيقة مفقودة أو غير صالحة",
    tr: "Kesin tutarlar eksik veya geçersiz",
  },
  m0664: {
    en: "Received amount below quote",
    ar: "المبلغ المستلم أقل من المبلغ المطلوب",
    tr: "Alınan tutar teklifin altında",
  },
  m0665: {
    en: "Overpayment requires review",
    ar: "المبلغ الزائد يتطلب مراجعة",
    tr: "Fazla ödeme inceleme gerektiriyor",
  },
  m0666: {
    en: "Exact amount matches; provider reports finished",
    ar: "المبلغ مطابق تمامًا؛ المزود يبلغ عن الاكتمال",
    tr: "Kesin tutar eşleşiyor; sağlayıcı tamamlandı bildiriyor",
  },
  m0667: {
    en: "No settlement decision recorded",
    ar: "لا يوجد قرار تسوية مسجل",
    tr: "Mutabakat kararı kaydedilmedi",
  },
  m0668: {
    en: "Payment activity",
    ar: "نشاط المدفوعات",
    tr: "Ödeme hareketleri",
  },
  m0669: {
    en: "Read-only integration records · timestamps in UTC",
    ar: "سجلات التكامل للقراءة فقط · الأوقات بتوقيت UTC",
    tr: "Salt okunur entegrasyon kayıtları · zamanlar UTC",
  },
  m0670: {
    en: "Payment setup",
    ar: "إعداد الدفع",
    tr: "Ödeme kurulumu",
  },
  m0671: {
    en: "Records are not completed orders",
    ar: "السجلات ليست طلبات مكتملة",
    tr: "Kayıtlar tamamlanmış sipariş değildir",
  },
  m0672: {
    en: "This view currently covers NOWPayments development records only. Invoice recorded means creation was saved. Binding checked means a provider response matched the recorded identity and price; it does not authorize, capture, fulfill or complete an order. Crypto remains disabled until deployment acceptance.",
    ar: "تعرض هذه الصفحة حاليًا سجلات تطوير NOWPayments فقط. تسجيل الفاتورة يعني حفظ نتيجة إنشائها. فحص الربط يعني تطابق رد المزود مع الهوية والسعر المسجلين؛ ولا يعني تفويض الدفع أو تحصيله أو تنفيذ الطلب أو إكماله. يظل الدفع المشفر معطلًا حتى قبول النشر.",
    tr: "Bu görünüm yalnızca NOWPayments geliştirme kayıtlarını kapsar. Fatura kaydedildi, oluşturmanın kaydedildiği anlamına gelir. Bağlantı kontrolü, sağlayıcı yanıtının kayıtlı kimlik/fiyatla eşleşmesidir; siparişi yetkilendirmez, tahsil etmez, göndermez veya tamamlamaz. Kripto dağıtım kabulüne kadar kapalıdır.",
  },
  m0673: {
    en: "Invoice identity recovered. No order was marked paid. Reload before any further action.",
    ar: "تم استرداد هوية الفاتورة. لم يُؤكد دفع أي طلب. أعد التحميل قبل أي إجراء آخر.",
    tr: "Fatura kimliği kurtarıldı. Hiçbir sipariş ödendi işaretlenmedi. Başka işlemden önce yenileyin.",
  },
  m0674: {
    en: "Recovery was not completed. Reload and verify the payment ID, invoice reference, minimum ten-minute age and deployment configuration. Do not create a replacement invoice.",
    ar: "لم يكتمل الاسترداد. أعد التحميل وتحقق من معرف الدفع ومرجع الفاتورة ومرور عشر دقائق على الأقل وإعدادات النشر. لا تنشئ فاتورة بديلة.",
    tr: "Kurtarma tamamlanmadı. Yenileyip ödeme kimliğini, fatura referansını, en az on dakikalık süreyi ve dağıtım ayarlarını doğrulayın. Yeni fatura oluşturmayın.",
  },
  m0675: {
    en: "Activity unavailable. The agency must apply the pending payment-ledger migrations and check backend availability. This is not an empty activity result.",
    ar: "النشاط غير متاح. يجب على الوكالة تطبيق ترحيلات سجل الدفع المعلقة وفحص اتصال الخادم. هذه ليست نتيجة نشاط فارغة.",
    tr: "Hareketler kullanılamıyor. Bekleyen ödeme defteri geçişleri uygulanmalı ve arka uç kontrol edilmelidir. Bu boş sonuç değildir.",
  },
  m0676: {
    en: "Only the latest 100 notifications and 100 observations for this page are shown; this is not a full audit export.",
    ar: "تُعرض أحدث 100 إشعار و100 ملاحظة لهذه الصفحة فقط؛ وليست هذه نسخة تدقيق كاملة.",
    tr: "Bu sayfada yalnızca son 100 bildirim ve 100 gözlem gösterilir; tam denetim dışa aktarımı değildir.",
  },
  m0677: {
    en: "No invoice attempts on this page. No demo payment records are inserted.",
    ar: "لا توجد محاولات فواتير في هذه الصفحة. لا تُضاف سجلات دفع تجريبية.",
    tr: "Bu sayfada fatura denemesi yok. Demo ödeme kayıtları eklenmez.",
  },
  m0678: {
    en: "Reference",
    ar: "المرجع",
    tr: "Referans",
  },
  m0679: {
    en: "Price in fiat minor units",
    ar: "السعر بأصغر وحدة للعملة التقليدية",
    tr: "İtibari para alt biriminde fiyat",
  },
  m0680: {
    en: "Requested asset/network ticker",
    ar: "رمز العملة والشبكة المطلوب",
    tr: "İstenen varlık/ağ kodu",
  },
  m0681: {
    en: "Invoice identity recovered at",
    ar: "تم استرداد هوية الفاتورة في",
    tr: "Fatura kimliğinin kurtarılma zamanı",
  },
  m0682: {
    en: "Recover an existing provider invoice",
    ar: "استرداد فاتورة موجودة لدى المزود",
    tr: "Mevcut sağlayıcı faturasını kurtar",
  },
  m0683: {
    en: "For an uncertain creation, wait ten minutes after the last update. For a missed callback, locate the existing payment in your own NOWPayments dashboard. Check its order reference. This verifies the payment server-side; it does not create a replacement, refund money or mark an order paid. Uncertain native sessions still require operator reconciliation.",
    ar: "لإنشاء غير مؤكد فقط: انتظر عشر دقائق بعد آخر تحديث، وابحث عن الدفعة في لوحة NOWPayments الخاصة بك وتحقق من مرجع طلبها. يتحقق هذا الإجراء من الدفعة على الخادم؛ ولا ينشئ فاتورة بديلة أو يعيد أموالًا أو يؤكد دفع طلب.",
    tr: "Belirsiz oluşturmada son güncellemeden sonra on dakika bekleyin. Kaçırılmış callback için kendi NOWPayments panelinizde mevcut ödemeyi bulun, sipariş referansını kontrol edin. Bu, ödemeyi sunucuda doğrular; yeni fatura oluşturmaz, para iade etmez veya siparişi ödendi işaretlemez. Belirsiz yerel oturumlar operatör mutabakatı gerektirir.",
  },
  m0684: {
    en: "Recovery is disabled until the agency configures and verifies the deployment integration.",
    ar: "الاسترداد معطل حتى تضبط الوكالة تكامل النشر وتتحقق منه.",
    tr: "Dağıtım entegrasyonu yapılandırılıp doğrulanana kadar kurtarma kapalıdır.",
  },
  m0685: {
    en: "NOWPayments payment ID (not invoice ID)",
    ar: "معرف دفعة NOWPayments (وليس معرف الفاتورة)",
    tr: "NOWPayments ödeme kimliği (fatura kimliği değil)",
  },
  m0686: {
    en: "I checked the provider reference and confirm recovery of this existing invoice only.",
    ar: "تحققت من مرجع المزود وأؤكد استرداد هذه الفاتورة الموجودة فقط.",
    tr: "Sağlayıcı referansını kontrol ettim ve yalnızca mevcut faturanın kurtarılmasını onaylıyorum.",
  },
  m0687: {
    en: "Verify and recover invoice",
    ar: "التحقق من الفاتورة واستردادها",
    tr: "Faturayı doğrula ve kurtar",
  },
  m0688: {
    en: "No notifications in this page's bounded result. This does not establish that payment was not sent.",
    ar: "لا توجد إشعارات ضمن النتيجة المحدودة لهذه الصفحة. لا يثبت ذلك عدم إرسال دفعة.",
    tr: "Sayfanın sınırlı sonucunda bildirim yok. Bu, ödeme gönderilmediğini kanıtlamaz.",
  },
  m0689: {
    en: "Invoice notification activity",
    ar: "نشاط إشعارات الفاتورة",
    tr: "Fatura bildirim hareketleri",
  },
  m0690: {
    en: "Received",
    ar: "وقت الاستلام",
    tr: "Alınma",
  },
  m0691: {
    en: "IPN status",
    ar: "حالة الإشعار",
    tr: "IPN durumu",
  },
  m0692: {
    en: "Reconciliation",
    ar: "المطابقة",
    tr: "Mutabakat",
  },
  m0693: {
    en: "Provider re-fetch",
    ar: "إعادة الفحص من المزود",
    tr: "Sağlayıcıdan yeniden okuma",
  },
  m0694: {
    en: "Attempts",
    ar: "المحاولات",
    tr: "Denemeler",
  },
  m0695: {
    en: "Next eligible check",
    ar: "موعد الفحص المتاح التالي",
    tr: "Sonraki uygun kontrol",
  },
  m0696: {
    en: "No fetched observation shown",
    ar: "لا توجد ملاحظة فحص معروضة",
    tr: "Getirilmiş gözlem gösterilmiyor",
  },
  m0697: {
    en: "Payment activity pages",
    ar: "صفحات نشاط الدفع",
    tr: "Ödeme hareketi sayfaları",
  },
  m0698: {
    en: "Dispatch recorded — outcome not confirmed",
    ar: "سُجّل بدء التنفيذ — النتيجة غير مؤكدة",
    tr: "Gönderim kaydedildi — sonuç doğrulanmadı",
  },
  m0699: {
    en: "Completion recorded",
    ar: "إتمام الطلب مسجّل",
    tr: "Tamamlama kaydedildi",
  },
  m0700: {
    en: "Reconciliation required",
    ar: "تتطلب مطابقة",
    tr: "Mutabakat gerekli",
  },
  m0701: {
    en: "Payments",
    ar: "المدفوعات",
    tr: "Ödemeler",
  },
  m0702: {
    en: "Checkout completion diagnostics",
    ar: "تشخيص إتمام الطلبات",
    tr: "Ödeme tamamlama tanıları",
  },
  m0703: {
    en: "Read-only local records. Occupied does not mean orphaned; recorded completion is not a fresh settlement or fulfillment check.",
    ar: "سجلات محلية للقراءة فقط. الحاجز المشغول لا يعني توقف صاحبه، وتسجيل الإتمام ليس فحصاً حديثاً للتسوية أو التنفيذ.",
    tr: "Salt okunur yerel kayıtlar. Meşgul olmak sahipsiz olmak değildir; kayıtlı tamamlama güncel mutabakat veya gönderim kontrolü değildir.",
  },
  m0704: {
    en: "Cart ID (optional)",
    ar: "معرّف السلّة (اختياري)",
    tr: "Sepet kimliği (isteğe bağlı)",
  },
  m0705: {
    en: "Filter",
    ar: "تصفية",
    tr: "Filtrele",
  },
  m0706: {
    en: "Enter a valid cart ID.",
    ar: "أدخل معرّف سلّة صالحاً.",
    tr: "Geçerli sepet kimliği girin.",
  },
  m0707: {
    en: "Diagnostics unavailable. Do not infer success or retry an uncertain completion.",
    ar: "التشخيص غير متاح. لا تفترض النجاح ولا تكرر عملية إتمام غير مؤكدة.",
    tr: "Tanılar kullanılamıyor. Başarı varsaymayın veya belirsiz tamamlamayı tekrarlamayın.",
  },
  m0708: {
    en: "Checkout coordination is disabled. No pending tables were queried.",
    ar: "تنسيق الدفع معطّل. لم تُقرأ الجداول التي تنتظر الترحيل.",
    tr: "Ödeme koordinasyonu kapalı. Bekleyen tablolar sorgulanmadı.",
  },
  m0709: {
    en: "Cart / completion",
    ar: "السلّة / الإتمام",
    tr: "Sepet / tamamlama",
  },
  m0710: {
    en: "State",
    ar: "الحالة",
    tr: "Durum",
  },
  m0711: {
    en: "Local evidence",
    ar: "الأدلة المحلية",
    tr: "Yerel kanıt",
  },
  m0712: {
    en: "Updated",
    ar: "آخر تحديث",
    tr: "Güncellenme",
  },
  m0713: {
    en: "Soft-deleted record — review",
    ar: "سجل محذوف منطقياً — يتطلب مراجعة",
    tr: "Yazılımsal silinmiş kayıt — inceleyin",
  },
  m0714: {
    en: "Cart barrier occupied",
    ar: "حاجز السلّة مشغول",
    tr: "Sepet bariyeri meşgul",
  },
  m0715: {
    en: "No occupied cart barrier found",
    ar: "لم يُعثر على حاجز سلّة مشغول",
    tr: "Meşgul sepet bariyeri bulunmadı",
  },
  m0716: {
    en: "Order identity recorded locally",
    ar: "هوية الطلب مسجّلة محلياً",
    tr: "Sipariş kimliği yerelde kayıtlı",
  },
  m0717: {
    en: "No order identity recorded",
    ar: "لم تُسجّل هوية طلب",
    tr: "Sipariş kimliği kaydedilmedi",
  },
  m0718: {
    en: "No completion records in this view.",
    ar: "لا توجد سجلات إتمام في هذا العرض.",
    tr: "Bu görünümde tamamlama kaydı yok.",
  },
  m0719: {
    en: "Before any recovery",
    ar: "قبل أي استرداد تشغيلي",
    tr: "Kurtarma işleminden önce",
  },
  m0720: {
    en: "Stop and identify all original writers and workflow continuations.",
    ar: "أوقف وحدد جميع عمليات الكتابة الأصلية واستمرارات سير العمل.",
    tr: "Durun ve tüm özgün yazıcıları ve iş akışı devamlarını belirleyin.",
  },
  m0721: {
    en: "Reconcile the provider payment, cart snapshot, native order links and inventory effects.",
    ar: "طابق دفعة المزوّد ولقطة السلّة وروابط الطلب وآثار المخزون.",
    tr: "Sağlayıcı ödemesini, sepet kopyasını, yerel sipariş bağlantılarını ve stok etkilerini mutabık hale getirin.",
  },
  m0722: {
    en: "Use the approved audited deployment recovery procedure. Do not clear barriers, adopt partial orders or retry from this page.",
    ar: "استخدم إجراء الاسترداد التشغيلي المعتمد والمدقّق. لا تفرّغ الحواجز ولا تعتمد طلبات جزئية ولا تكرر التنفيذ من هذه الصفحة.",
    tr: "Onaylı denetimli dağıtım kurtarma prosedürünü kullanın. Bu sayfadan bariyer temizlemeyin, kısmi sipariş sahiplenmeyin veya tekrar denemeyin.",
  },
  m0723: {
    en: "Payment account connection — draft",
    ar: "ربط حساب الدفع — مسودة",
    tr: "Ödeme hesabı bağlantısı — taslak",
  },
  m0724: {
    en: "Draft setup unavailable. The vault and explicit owner access must be configured; do not enter credentials here now.",
    ar: "حفظ المسودات غير متاح. يتطلب إعداد مخزن الأسرار وصلاحية المالك؛ لا حاجة لإدخال بيانات هنا الآن.",
    tr: "Taslak kurulumu kullanılamıyor. Şifreli kasa ve açık sahip erişimi yapılandırılmalıdır; şimdi bilgi girmeyin.",
  },
  m0725: {
    en: "An encrypted, unverified credential version is stored.",
    ar: "توجد بيانات ربط مشفّرة محفوظة، لم يتم التحقق منها.",
    tr: "Şifreli, doğrulanmamış kimlik bilgisi sürümü kayıtlı.",
  },
  m0726: {
    en: "No credential version saved yet.",
    ar: "لم تُحفظ بيانات ربط بعد.",
    tr: "Henüz kimlik bilgisi sürümü kaydedilmedi.",
  },
  m0727: {
    en: "Recent merchant read access confirmed only; this is not IPN verification or activation approval.",
    ar: "تم تأكيد وصول القراءة مؤخراً فقط؛ لا يُعد تحققاً من IPN أو إذناً بالتفعيل.",
    tr: "Yalnızca yakın tarihli satıcı okuma erişimi doğrulandı; IPN doğrulaması veya etkinleştirme onayı değildir.",
  },
  m0728: {
    en: "No current confirmed API-key merchant read check.",
    ar: "لا يوجد تأكيد حديث لوصول القراءة باستخدام المفتاح.",
    tr: "Güncel doğrulanmış API anahtarı okuma kontrolü yok.",
  },
  m0729: {
    en: "Credential replacement is blocked for an active or draining connection.",
    ar: "لا يمكن استبدال البيانات في حالة اتصال نشط أو قيد الإيقاف.",
    tr: "Etkin veya boşaltılan bağlantıda kimlik bilgisi değiştirmek engellidir.",
  },
  m0730: {
    en: "Back to payments",
    ar: "العودة للمدفوعات",
    tr: "Ödemelere dön",
  },
  m0731: {
    en: "Merchant connection draft",
    ar: "مسودة ربط حساب التاجر",
    tr: "Satıcı bağlantı taslağı",
  },
  m0732: {
    en: "Completion diagnostics",
    ar: "تشخيص إتمام الطلبات",
    tr: "Tamamlama tanıları",
  },
  m0733: {
    en: "View payment activity",
    ar: "عرض نشاط المدفوعات",
    tr: "Ödeme hareketlerini görüntüle",
  },
  m0734: {
    en: "Choose your gateway below for clear account requirements and next steps. Payment activation is not available in this release; preparing your provider account does not enable checkout.",
    ar: "اختر بوابتك أدناه لعرض متطلبات الحساب والخطوات التالية. تفعيل الدفع غير متاح في هذا الإصدار؛ تجهيز حساب المزود لا يفعّل الدفع في المتجر.",
    tr: "Hesap gereksinimleri ve sonraki adımlar için ağ geçidinizi seçin. Bu sürümde canlı ödeme etkinleştirmesi yoktur; sağlayıcı hesabını hazırlamak ödemeyi açmaz.",
  },
  m0735: {
    en: "Technical integration inventory",
    ar: "الجرد التقني للتكاملات",
    tr: "Teknik entegrasyon envanteri",
  },
  m0736: {
    en: "Implementation checkpoint",
    ar: "مرحلة التنفيذ",
    tr: "Uygulama kontrol noktası",
  },
  m0737: {
    en: "This inventory does not enable checkout methods. It describes legacy deployment configuration; the separate encrypted merchant draft is not consumed by checkout yet. Neither presence nor saving proves validity, account approval, webhook delivery or region assignment.",
    ar: "هذا الجرد لا يفعّل طرق الدفع ويعرض إعداد النشر الحالي. مسودة التاجر المشفّرة منفصلة ولا يستخدمها إتمام الدفع بعد؛ وجود البيانات أو حفظها لا يثبت صحتها أو اعتماد الحساب أو وصول الإشعارات أو ربط المناطق.",
    tr: "Bu envanter ödeme yöntemlerini açmaz. Eski dağıtım yapılandırmasını açıklar; ayrı şifreli satıcı taslağı henüz ödeme tarafından kullanılmaz. Mevcut veya kayıtlı olması geçerlilik, hesap onayı, webhook teslimi veya bölge atamasını kanıtlamaz.",
  },
  m0738: {
    en: "Payment setup could not be loaded. Reload to retry.",
    ar: "تعذّر تحميل إعدادات الدفع. أعد المحاولة.",
    tr: "Ödeme kurulumu yüklenemedi. Tekrar denemek için yenileyin.",
  },
  m0739: {
    en: "NOWPayments configuration audit",
    ar: "تدقيق إعداد NOWPayments",
    tr: "NOWPayments yapılandırma denetimi",
  },
  m0740: {
    en: "Read-only syntax/presence checks, not launch approval. Blank optional configuration is expected while payments are disabled. No keys are needed now.",
    ar: "فحص صياغة ووجود للقراءة فقط، وليس موافقة تشغيل. يُتوقع ترك الإعداد الاختياري فارغاً ما دام الدفع معطلاً. لا نحتاج مفاتيح الآن.",
    tr: "Salt okunur sözdizimi/varlık kontrolleri; açılış onayı değildir. Ödemeler kapalıyken isteğe bağlı ayarların boş olması beklenir. Şimdi anahtar gerekmez.",
  },
  m0741: {
    en: "Activation blocked by this release; runtime verification pending.",
    ar: "التفعيل محظور في هذا الإصدار؛ التحقق التشغيلي معلّق.",
    tr: "Bu sürüm etkinleştirmeyi engelliyor; çalışma zamanı doğrulaması bekliyor.",
  },
  m0742: {
    en: "Present (unverified)",
    ar: "موجود (غير متحقق منه)",
    tr: "Mevcut (doğrulanmadı)",
  },
  m0743: {
    en: "Not configured",
    ar: "غير مُعدّ",
    tr: "Yapılandırılmadı",
  },
  m0744: {
    en: "Configuration findings",
    ar: "ملاحظات الإعداد",
    tr: "Yapılandırma bulguları",
  },
  m0745: {
    en: "Invalid boolean flag",
    ar: "قيمة تفعيل غير صالحة",
    tr: "Geçersiz mantıksal bayrak",
  },
  m0746: {
    en: "Secrets must be independent",
    ar: "يجب فصل الأسرار",
    tr: "Sırlar birbirinden bağımsız olmalı",
  },
  m0747: {
    en: "Secret length insufficient",
    ar: "طول السر غير كافٍ",
    tr: "Sır uzunluğu yetersiz",
  },
  m0748: {
    en: "Blocked shipping country",
    ar: "بلد شحن محظور",
    tr: "Engellenen teslimat ülkesi",
  },
  m0749: {
    en: "Invalid fixed HTTPS destination",
    ar: "وجهة HTTPS الثابتة غير صالحة",
    tr: "Geçersiz sabit HTTPS hedefi",
  },
  m0750: {
    en: "Source release gate closed",
    ar: "بوابة الإصدار البرمجية مغلقة",
    tr: "Kaynak sürüm kapısı kapalı",
  },
  m0751: {
    en: "Unsupported fiat precision",
    ar: "دقة العملة غير مدعومة",
    tr: "Desteklenmeyen para hassasiyeti",
  },
  m0752: {
    en: "Public payment configuration prohibited",
    ar: "إعداد الدفع العام محظور",
    tr: "Herkese açık ödeme yapılandırması yasak",
  },
  m0753: {
    en: "Invalid configuration — deployment review required",
    ar: "إعداد غير صالح — مراجعة النشر مطلوبة",
    tr: "Geçersiz yapılandırma — dağıtım incelemesi gerekli",
  },
  m0754: {
    en: "Payment setup is incomplete. Checkout remains unavailable until setup and verification are complete.",
    ar: "إعداد الدفع غير مكتمل. يظل الدفع غير متاح حتى اكتمال الإعداد والتحقق.",
    tr: "Ödeme kurulumu tamamlanmadı. Kurulum ve doğrulama tamamlanana kadar ödeme kullanılamaz.",
  },
  m0755: {
    en: "Development adapter — not registered; checkout remains disabled pending deployment acceptance.",
    ar: "محوّل قيد التطوير — غير مسجل؛ الدفع معطل بانتظار قبول النشر.",
    tr: "Geliştirme bağdaştırıcısı — kayıtlı değil; ödeme dağıtım kabulüne kadar kapalı.",
  },
  m0756: {
    en: "API groundwork only — crypto is disabled; checkout and verification pending.",
    ar: "تهيئة أولية لواجهة API فقط — الدفع بالعملات المشفرة معطل؛ إتمام الشراء والتحقق قيد التنفيذ.",
    tr: "Yalnızca API altyapısı — kripto kapalı; ödeme ve doğrulama bekliyor.",
  },
  m0757: {
    en: "Adapter planned — not implemented or activated.",
    ar: "المحوّل مخطط له — غير منفذ وغير مفعّل.",
    tr: "Bağdaştırıcı planlandı — uygulanmadı veya etkin değil.",
  },
  m0758: {
    en: "Present in server environment; unverified",
    ar: "موجود في بيئة الخادم؛ غير متحقق منه",
    tr: "Sunucu ortamında mevcut; doğrulanmadı",
  },
  m0759: {
    en: "Initial environment checklist only; provider-specific onboarding may require additional settings. No live requests made.",
    ar: "قائمة أولية للبيئة فقط؛ قد يتطلب إعداد المزود بيانات إضافية. لم تُرسل طلبات فعلية.",
    tr: "Yalnızca başlangıç ortam kontrol listesi; sağlayıcıya özel ek ayarlar gerekebilir. Canlı istek yapılmadı.",
  },
  m0760: {
    en: "Payment methods",
    ar: "طرق الدفع",
    tr: "Ödeme yöntemleri",
  },
  m0761: {
    en: "Provider mapping and merchant eligibility are pending. Apple Pay may require domain verification. No method is promised for every provider, country or currency.",
    ar: "ربط الطرق بالمزودين وأهلية التاجر قيد التحقق. قد تتطلب Apple Pay توثيق النطاق. لا نضمن كل طريقة لدى جميع المزودين أو البلدان أو العملات.",
    tr: "Sağlayıcı eşlemesi ve satıcı uygunluğu bekliyor. Apple Pay alan adı doğrulaması gerektirebilir. Her sağlayıcı, ülke veya para biriminde yöntem garantisi verilmez.",
  },
  m0762: {
    en: "Crypto with NOWPayments",
    ar: "العملات المشفرة عبر NOWPayments",
    tr: "NOWPayments ile kripto",
  },
  m0763: {
    en: "Optional and disabled by default. Connect your own merchant account and payout settings; funds do not pass through an agency account. No local blockchain node or wallet operator is required.",
    ar: "اختياري ومعطل افتراضيًا. استخدم حساب التاجر وإعدادات الاستلام الخاصة بك؛ لا تمر الأموال عبر حساب الوكالة. لا يلزم تشغيل عقدة بلوكتشين أو مشغّل محفظة محليًا.",
    tr: "İsteğe bağlı ve varsayılan kapalı. Kendi satıcı hesabınızı ve ödeme alma ayarlarınızı bağlayın; para ajans hesabından geçmez. Yerel blokzincir düğümü veya cüzdan işletimi gerekmez.",
  },
  m0764: {
    en: "Confirm that your business country, activity and requested payment networks are permitted by the provider and applicable law. No launch country is pre-approved here.",
    ar: "تحقق من سماح المزود والقانون ببلد تسجيل النشاط ونوعه وشبكات الدفع المطلوبة. لا تعني قائمة أسواق الإطلاق اعتماد أي بلد.",
    tr: "İşletme ülkenizin, faaliyetinizin ve istenen ödeme ağlarının sağlayıcı ve hukukça izinli olduğunu doğrulayın. Burada önceden onaylı ülke yoktur.",
  },
  m0765: {
    en: "Create a NOWPayments account (referral link)",
    ar: "إنشاء حساب NOWPayments (رابط إحالة)",
    tr: "NOWPayments hesabı oluştur (yönlendirme bağlantısı)",
  },
  m0766: {
    en: "Our agency may receive a referral benefit. Already have an account? Use that account; a new signup is not required.",
    ar: "قد تحصل وكالتنا على منفعة إحالة. لديك حساب بالفعل؟ استخدمه؛ لا يلزم إنشاء حساب جديد.",
    tr: "Ajansımız yönlendirme avantajı alabilir. Hesabınız varsa onu kullanın; yeni kayıt gerekmez.",
  },
  m0767: {
    en: "Complete provider onboarding and verify your own payout configuration. Do not share wallet seed phrases, private keys, passwords or API keys in chat.",
    ar: "أكمل إجراءات المزود وتحقق من إعدادات الاستلام الخاصة بك. لا تشارك عبارات استرداد المحفظة أو مفاتيحها الخاصة أو كلمات المرور أو مفاتيح API في المحادثة.",
    tr: "Sağlayıcı katılımını tamamlayıp kendi ödeme alma ayarlarınızı doğrulayın. Kurtarma kelimelerini, özel anahtarları, parolaları veya API anahtarlarını sohbette paylaşmayın.",
  },
  m0768: {
    en: "When deployment integration is ready, configure API and IPN secrets securely server-side, verify the exact asset/network pairs and finish payment testing before activation. Credential editing and connection are not available on this screen yet.",
    ar: "عند جاهزية التكامل للنشر، اضبط أسرار API وIPN بأمان على الخادم وتحقق من كل عملة وشبكتها وأكمل الاختبارات قبل التفعيل. تعديل بيانات الربط والاتصال غير متاحين في هذه الشاشة بعد.",
    tr: "Dağıtım entegrasyonu hazır olduğunda API/IPN sırlarını sunucuda güvenle yapılandırın, kesin varlık/ağ çiftlerini doğrulayın ve etkinleştirmeden önce ödeme testini bitirin. Bu ekranda bilgi düzenleme/bağlantı henüz yoktur.",
  },
  m0769: {
    en: "Bitcoin/Lightning and USDC/USDT are requested options, not a verified capability list. Availability, custody, settlement and refund terms require confirmation. Türkiye crypto activation remains blocked pending qualified legal confirmation.",
    ar: "بيتكوين وLightning وUSDC وUSDT خيارات مطلوبة وليست قائمة إمكانات متحققًا منها. يلزم تأكيد التوافر والحفظ والتسوية والاسترداد. يظل تفعيل الدفع المشفر في تركيا محظورًا لحين تأكيد قانوني مؤهل.",
    tr: "Bitcoin/Lightning ve USDC/USDT istenen seçeneklerdir, doğrulanmış yetenek listesi değildir. Kullanılabilirlik, saklama, mutabakat ve iade koşulları doğrulanmalıdır. Türkiye kripto etkinleştirmesi yetkili hukuki onaya kadar engellidir.",
  },
  m0770: {
    en: "ZATCA & VAT",
    ar: "الزكاة والضريبة والجمارك وضريبة القيمة المضافة",
    tr: "ZATCA ve KDV",
  },
  m0771: {
    en: "ZATCA currently has draft-record storage only. Compliant XML, signing, QR, reporting/clearance and credit notes are not implemented. Do not issue legal invoices from it.",
    ar: "المتاح حاليًا تخزين مسودات فقط. لم تُنفذ ملفات XML المتوافقة أو التوقيع أو رمز QR أو الإبلاغ والتخليص أو الإشعارات الدائنة. لا تستخدمه لإصدار فواتير قانونية.",
    tr: "ZATCA şu an yalnızca taslak kayıt saklar. Uyumlu XML, imza, QR, bildirim/onay ve alacak notları uygulanmamıştır. Buradan yasal fatura düzenlemeyin.",
  },
  m0772: {
    en: "Manage optional VAT in Markets & tax",
    ar: "إدارة الضريبة الاختيارية في الأسواق والضرائب",
    tr: "İsteğe bağlı KDV'yi Pazarlar ve vergi bölümünde yönet",
  },
  m0773: {
    en: "Tax calculation is separate from ZATCA compliance and requires merchant/accountant approval.",
    ar: "احتساب الضريبة منفصل عن الامتثال للفوترة الإلكترونية ويتطلب موافقة التاجر أو المحاسب.",
    tr: "Vergi hesaplama ZATCA uyumluluğundan ayrıdır; satıcı/muhasebeci onayı gerektirir.",
  },
  m0774: {
    en: "secure account draft",
    ar: "مسودة حساب آمنة",
    tr: "güvenli hesap taslağı",
  },
  m0775: {
    en: "Credential environment",
    ar: "بيئة بيانات الربط",
    tr: "Kimlik bilgisi ortamı",
  },
  m0776: {
    en: "Live credentials",
    ar: "بيانات فعلية",
    tr: "Canlı kimlik bilgileri",
  },
  m0777: {
    en: "Secure setup unavailable. An installation owner must sign in, and the deployment must enable encrypted draft storage and apply its migration. No empty draft is assumed when loading fails.",
    ar: "الإعداد الآمن غير متاح. يجب تسجيل دخول مالك المتجر وتفعيل تخزين المسودات المشفّرة وتطبيق الترحيل في النشر. لا نفترض وجود مسودة فارغة عند فشل التحميل.",
    tr: "Güvenli kurulum kullanılamıyor. Kurulum sahibi giriş yapmalı; dağıtım şifreli taslak saklamayı açıp geçişini uygulamalıdır. Yükleme hatası boş taslak sayılmaz.",
  },
  m0778: {
    en: "Open provider dashboard (new tab)",
    ar: "افتح لوحة المزود (علامة تبويب جديدة)",
    tr: "Sağlayıcı panelini aç (yeni sekme)",
  },
  m0779: {
    en: "Back to setup checklist",
    ar: "العودة إلى قائمة الإعداد",
    tr: "Kurulum kontrol listesine dön",
  },
  m0780: {
    en: "Private report files",
    ar: "ملفات التقارير الخاصة",
    tr: "Özel rapor dosyaları",
  },
  m0781: {
    en: "Prepare report",
    ar: "إعداد تقرير",
    tr: "Rapor hazırla",
  },
  m0782: {
    en: "Background limit: 20,000 orders or movement events / 8 MiB. One active job and 10 requests per rolling 24 hours per installation. Files expire 24 hours after request. Accounting is read when generation starts; abandoned attempts are not automatically retried.",
    ar: "حد التقارير الخلفية ٢٠٠٠٠ طلب أو حركة و٨ ميغابايت. طلب واحد نشط و١٠ طلبات خلال ٢٤ ساعة لكل تثبيت. تنتهي الملفات بعد ٢٤ ساعة من الطلب. تُقرأ المحاسبة عند بدء الإنشاء؛ لا تُستأنف المحاولات المتوقفة تلقائيًا.",
    tr: "Arka plan sınırı: 20.000 sipariş veya hareket / 8 MiB. Kurulum başına bir etkin iş ve kayan 24 saatte 10 istek. Dosyalar istekten 24 saat sonra sona erer. Muhasebe üretim başında okunur; terk edilmiş denemeler otomatik tekrarlanmaz.",
  },
  m0783: {
    en: "Request unavailable. Check filters, limits and active jobs, then refresh status.",
    ar: "تعذر تنفيذ الطلب. تحقق من الفترة والحدود والطلب النشط، ثم حدّث الحالة.",
    tr: "İstek kullanılamıyor. Filtreleri, sınırları ve etkin işleri kontrol edip durumu yenileyin.",
  },
  m0784: {
    en: "Reports unavailable.",
    ar: "تعذر تحميل التقارير.",
    tr: "Raporlar kullanılamıyor.",
  },
  m0785: {
    en: "No reports yet.",
    ar: "لا توجد تقارير بعد.",
    tr: "Henüz rapor yok.",
  },
  m0786: {
    en: "Requested report",
    ar: "التقرير المطلوب",
    tr: "İstenen rapor",
  },
  m0787: {
    en: "Report dataset",
    ar: "نوع التقرير",
    tr: "Rapor veri kümesi",
  },
  m0788: {
    en: "Capture/refund movements",
    ar: "حركات القبض والاسترداد",
    tr: "Tahsilat/iade hareketleri",
  },
  m0789: {
    en: "Order accounting",
    ar: "محاسبة الطلبات",
    tr: "Sipariş muhasebesi",
  },
  m0790: {
    en: "Timezone",
    ar: "المنطقة الزمنية",
    tr: "Saat dilimi",
  },
  m0791: {
    en: "Local days (inclusive)",
    ar: "الأيام المحلية (شاملة)",
    tr: "Yerel günler (dahil)",
  },
  m0792: {
    en: "All retained history",
    ar: "كل السجل المحتفظ به",
    tr: "Tüm saklanan geçmiş",
  },
  m0793: {
    en: "File expiry (UTC)",
    ar: "انتهاء الملف (UTC)",
    tr: "Dosya son kullanımı (UTC)",
  },
  m0794: {
    en: "Snapshot (UTC)",
    ar: "وقت اللقطة (UTC)",
    tr: "Anlık görüntü (UTC)",
  },
  m0795: {
    en: "Movement events",
    ar: "عدد الحركات",
    tr: "Hareketler",
  },
  m0796: {
    en: "Download private file",
    ar: "تنزيل الملف الخاص",
    tr: "Özel dosyayı indir",
  },
  m0797: {
    en: "Cancel queued report",
    ar: "إلغاء التقرير المنتظر",
    tr: "Kuyruktaki raporu iptal et",
  },
  m0798: {
    en: "Order and payment reports",
    ar: "تقارير الطلبات والمدفوعات",
    tr: "Sipariş ve ödeme raporları",
  },
  m0799: {
    en: "Prepare report range",
    ar: "إعداد فترة التقرير",
    tr: "Rapor aralığı hazırla",
  },
  m0800: {
    en: "Choose a timezone and period, then review the exact boundaries before downloading. Maximum 5,000 orders or movement events: larger results reject, never truncate. Currencies stay separate; no conversion.",
    ar: "اختر المنطقة الزمنية والفترة، ثم راجع الحدود الدقيقة قبل التنزيل. الحد ٥٠٠٠ طلب أو حركة؛ تُرفض النتائج الأكبر ولا تُقتطع. العملات منفصلة ولا تحويل بينها.",
    tr: "Saat dilimi ve dönemi seçip indirmeden önce kesin sınırları inceleyin. En fazla 5.000 sipariş veya hareket: büyük sonuçlar kesilmez, reddedilir. Para birimleri ayrı kalır; dönüşüm yoktur.",
  },
  m0801: {
    en: "The order-accounting dataset reports current accounting for orders created in the range—not payment movements during the range, profit, or a tax invoice. Draft and deleted orders are excluded. Amounts are exact decimal text.",
    ar: "يعرض نوع محاسبة الطلبات المحاسبة الحالية للطلبات المنشأة خلال الفترة، وليس حركة المدفوعات خلال الفترة أو الربح أو فاتورة ضريبية. تُستبعد المسودات والطلبات المحذوفة. المبالغ نص عشري دقيق.",
    tr: "Sipariş muhasebesi, aralıkta oluşturulmuş siparişlerin güncel muhasebesidir; aralıktaki ödeme hareketleri, kâr veya vergi faturası değildir. Taslak/silinmiş siparişler hariçtir. Tutarlar kesin ondalık metindir.",
  },
  m0802: {
    en: "Movement reports select native capture/refund records by movement creation time, regardless of order creation date. Counts are events, not orders. They do not prove bank settlement or represent profit/net sales.",
    ar: "تقرير الحركات يختار سجلات القبض والاسترداد الأصلية حسب وقت تسجيل الحركة، بغض النظر عن تاريخ إنشاء الطلب. الأعداد للحركات وليست للطلبات. لا يثبت تسوية البنك ولا يمثل الربح أو المبيعات الصافية.",
    tr: "Hareket raporları, sipariş tarihinden bağımsız olarak yerel tahsilat/iade kayıtlarını hareketin oluşturulma zamanına göre seçer. Sayılar sipariş değil olay sayısıdır. Banka mutabakatı kanıtı, kâr veya net satış değildir.",
  },
  m0803: {
    en: "Order accounting by order creation date",
    ar: "محاسبة الطلبات حسب تاريخ إنشاء الطلب",
    tr: "Sipariş oluşturulma tarihine göre muhasebe",
  },
  m0804: {
    en: "Capture/refund movements by recorded time",
    ar: "حركات القبض والاسترداد حسب وقت التسجيل",
    tr: "Kayıt zamanına göre tahsilat/iade hareketleri",
  },
  m0805: {
    en: "Timezone (IANA)",
    ar: "المنطقة الزمنية (IANA)",
    tr: "Saat dilimi (IANA)",
  },
  m0806: {
    en: "Period",
    ar: "الفترة",
    tr: "Dönem",
  },
  m0807: {
    en: "Fill both dates only for Custom dates; leave them blank for presets.",
    ar: "املأ التاريخين للفترة المخصصة فقط؛ اتركهما فارغين للفترات الجاهزة.",
    tr: "İki tarihi yalnızca Özel tarihler için doldurun; hazır dönemlerde boş bırakın.",
  },
  m0808: {
    en: "From (local day, inclusive)",
    ar: "من (يوم محلي شامل)",
    tr: "Başlangıç (yerel gün, dahil)",
  },
  m0809: {
    en: "Through (local day, inclusive)",
    ar: "إلى (يوم محلي شامل)",
    tr: "Bitiş (yerel gün, dahil)",
  },
  m0810: {
    en: "Review range",
    ar: "مراجعة الفترة",
    tr: "Aralığı incele",
  },
  m0811: {
    en: "Check timezone, preset and dates. Invalid or skipped local dates are not accepted.",
    ar: "تحقق من المنطقة الزمنية والفترة والتاريخين. لا يمكن استخدام يوم غير موجود في المنطقة المحددة.",
    tr: "Saat dilimini, dönemi ve tarihleri kontrol edin. Geçersiz veya atlanan yerel tarihler kabul edilmez.",
  },
  m0812: {
    en: "Selected range",
    ar: "الفترة المختارة",
    tr: "Seçili aralık",
  },
  m0813: {
    en: "UTC start (inclusive)",
    ar: "البداية UTC (شاملة)",
    tr: "UTC başlangıcı (dahil)",
  },
  m0814: {
    en: "No lower bound",
    ar: "بلا حد بداية",
    tr: "Alt sınır yok",
  },
  m0815: {
    en: "UTC end (exclusive)",
    ar: "النهاية UTC (غير شاملة)",
    tr: "UTC bitişi (hariç)",
  },
  m0816: {
    en: "Report snapshot cutoff",
    ar: "وقت إنشاء التقرير",
    tr: "Rapor anlık görüntü kesimi",
  },
  m0817: {
    en: "Download links pin these selected calendar days. Current accounting is read when the file is generated, not at this range preview.",
    ar: "تُثبّت أيام الفترة المختارة في روابط التنزيل. تُقرأ المحاسبة الحالية عند إنشاء الملف، وليس عند المعاينة.",
    tr: "İndirme bağlantıları seçili takvim günlerini sabitler. Güncel muhasebe aralık önizlemesinde değil, dosya üretilirken okunur.",
  },
  m0818: {
    en: "Background file format",
    ar: "تنسيق الملف الخلفي",
    tr: "Arka plan dosya biçimi",
  },
  m0819: {
    en: "Up to 20,000 orders or movement events; private file expires after 24 hours. Larger results reject without truncation.",
    ar: "حتى ٢٠٠٠٠ طلب أو حركة، ملف خاص لمدة ٢٤ ساعة. تُرفض النتائج الأكبر دون اقتطاع.",
    tr: "En fazla 20.000 sipariş veya hareket; özel dosya 24 saatte sona erer. Büyük sonuçlar kesilmeden reddedilir.",
  },
  m0820: {
    en: "Generate background report",
    ar: "إنشاء تقرير في الخلفية",
    tr: "Arka plan raporu oluştur",
  },
  m0821: {
    en: "Direct download up to 5,000 orders or movement events:",
    ar: "تنزيل مباشر حتى ٥٠٠٠ طلب:",
    tr: "5.000 sipariş veya harekete kadar doğrudan indirme:",
  },
  m0822: {
    en: "Download XLSX",
    ar: "تنزيل XLSX",
    tr: "XLSX indir",
  },
  m0823: {
    en: "Download CSV",
    ar: "تنزيل CSV",
    tr: "CSV indir",
  },
  m0824: {
    en: "Choose a new password",
    ar: "تعيين كلمة مرور جديدة",
    tr: "Yeni parola seçin",
  },
  m0825: {
    en: "Account security",
    ar: "أمان الحساب",
    tr: "Hesap güvenliği",
  },
  m0826: {
    en: "Email verification",
    ar: "تأكيد البريد الإلكتروني",
    tr: "E-posta doğrulama",
  },
  m0827: {
    en: "Status unavailable.",
    ar: "الحالة غير متاحة.",
    tr: "Durum kullanılamıyor.",
  },
  m0828: {
    en: "Email address verified.",
    ar: "تم تأكيد البريد الإلكتروني.",
    tr: "E-posta adresi doğrulandı.",
  },
  m0829: {
    en: "This email has not been verified yet.",
    ar: "لم يتم تأكيد هذا البريد بعد.",
    tr: "Bu e-posta henüz doğrulanmadı.",
  },
  m0830: {
    en: "Verification proves mailbox ownership only; it does not change staff permissions or prevent password recovery.",
    ar: "التأكيد يثبت ملكية البريد فقط ولا يغيّر صلاحيات الموظف. لا يمنع استعادة كلمة المرور.",
    tr: "Doğrulama yalnızca posta kutusu sahipliğini kanıtlar; yönetim izinlerini değiştirmez veya parola kurtarmayı engellemez.",
  },
  m0831: {
    en: "Reset password",
    ar: "استعادة كلمة المرور",
    tr: "Parolayı sıfırla",
  },
  m0832: {
    en: "Account security & email verification",
    ar: "أمان الحساب وتأكيد البريد",
    tr: "Hesap güvenliği ve e-posta doğrulama",
  },
  m0833: {
    en: "Shipping profiles, country coverage and flat rates.",
    ar: "ملفات الشحن ومناطق الخدمة والأسعار الثابتة.",
    tr: "Kargo profilleri, ülke kapsamı ve sabit ücretler.",
  },
  m0834: {
    en: "Shipping setup unavailable. Reload to retry.",
    ar: "تعذّر تحميل إعدادات الشحن. أعد المحاولة.",
    tr: "Kargo kurulumu kullanılamıyor. Tekrar denemek için yenileyin.",
  },
  m0835: {
    en: "Verify your email address",
    ar: "تأكيد البريد الإلكتروني",
    tr: "E-posta adresinizi doğrulayın",
  },
  m0836: {
    en: "Security settings",
    ar: "إعدادات الأمان",
    tr: "Güvenlik ayarları",
  },
  m0837: {
    en: "Store name — English",
    ar: "اسم المتجر — الإنجليزية",
    tr: "Mağaza adı — İngilizce",
  },
  m0838: {
    en: "Store name — Arabic",
    ar: "اسم المتجر — العربية",
    tr: "Mağaza adı — Arapça",
  },
  m0839: {
    en: "Description — English",
    ar: "الوصف — الإنجليزية",
    tr: "Açıklama — İngilizce",
  },
  m0840: {
    en: "Description — Arabic",
    ar: "الوصف — العربية",
    tr: "Açıklama — Arapça",
  },
  m0841: {
    en: "Dark logo URL",
    ar: "رابط الشعار الداكن",
    tr: "Koyu logo URL'si",
  },
  m0842: {
    en: "Light logo URL",
    ar: "رابط الشعار الفاتح",
    tr: "Açık logo URL'si",
  },
  m0843: {
    en: "Favicon URL",
    ar: "رابط أيقونة الموقع",
    tr: "Site simgesi URL'si",
  },
  m0844: {
    en: "Contact email",
    ar: "البريد الإلكتروني",
    tr: "İletişim e-postası",
  },
  m0845: {
    en: "Address — English",
    ar: "العنوان — الإنجليزية",
    tr: "Adres — İngilizce",
  },
  m0846: {
    en: "Address — Arabic",
    ar: "العنوان — العربية",
    tr: "Adres — Arapça",
  },
  m0847: {
    en: "Instagram URL",
    ar: "رابط إنستغرام",
    tr: "Instagram URL'si",
  },
  m0848: {
    en: "Default language",
    ar: "اللغة الافتراضية",
    tr: "Varsayılan dil",
  },
  m0849: {
    en: "Enabled languages",
    ar: "اللغات المفعّلة",
    tr: "Etkin diller",
  },
  m0850: {
    en: "Background",
    ar: "الخلفية",
    tr: "Arka plan",
  },
  m0851: {
    en: "Soft surface",
    ar: "السطح الفاتح",
    tr: "Açık yüzey",
  },
  m0852: {
    en: "Primary",
    ar: "اللون الأساسي",
    tr: "Birincil",
  },
  m0853: {
    en: "Secondary",
    ar: "اللون الثانوي",
    tr: "İkincil",
  },
  m0854: {
    en: "Accent",
    ar: "لون التمييز",
    tr: "Vurgu",
  },
  m0855: {
    en: "Text",
    ar: "النص",
    tr: "Metin",
  },
  m0856: {
    en: "Home heading",
    ar: "عنوان الرئيسية",
    tr: "Ana sayfa başlığı",
  },
  m0857: {
    en: "Hero description",
    ar: "وصف الواجهة",
    tr: "Ana vitrin açıklaması",
  },
  m0858: {
    en: "Shop button label",
    ar: "نص زر التسوّق",
    tr: "Mağaza düğmesi metni",
  },
  m0859: {
    en: "About button label",
    ar: "نص زر الاستكشاف",
    tr: "Hakkımızda düğmesi metni",
  },
  m0860: {
    en: "Privacy policy",
    ar: "سياسة الخصوصية",
    tr: "Gizlilik politikası",
  },
  m0861: {
    en: "Terms",
    ar: "الشروط",
    tr: "Koşullar",
  },
  m0862: {
    en: "Shipping policy",
    ar: "سياسة الشحن",
    tr: "Kargo politikası",
  },
  m0863: {
    en: "Returns policy",
    ar: "سياسة الإرجاع",
    tr: "İade politikası",
  },
  m0864: {
    en: "SEO description",
    ar: "وصف محركات البحث",
    tr: "SEO açıklaması",
  },
  m0865: {
    en: "Featured products heading",
    ar: "عنوان المنتجات المختارة",
    tr: "Öne çıkan ürünler başlığı",
  },
  m0866: {
    en: "Featured products description",
    ar: "وصف المنتجات المختارة",
    tr: "Öne çıkan ürünler açıklaması",
  },
  m0867: {
    en: "Why section heading",
    ar: "عنوان قسم المزايا",
    tr: "Neden biz bölümü başlığı",
  },
  m0868: {
    en: "Why section description",
    ar: "وصف قسم المزايا",
    tr: "Neden biz bölümü açıklaması",
  },
  m0869: {
    en: "Why image alternative text",
    ar: "وصف صورة المزايا",
    tr: "Neden biz görseli alternatif metni",
  },
  m0870: {
    en: "Lifestyle heading",
    ar: "عنوان قسم الاستخدام",
    tr: "Yaşam tarzı başlığı",
  },
  m0871: {
    en: "Lifestyle description",
    ar: "وصف قسم الاستخدام",
    tr: "Yaşam tarzı açıklaması",
  },
  m0872: {
    en: "Lifestyle image alternative text",
    ar: "وصف صورة الاستخدام",
    tr: "Yaşam tarzı görseli alternatif metni",
  },
  m0873: {
    en: "Lifestyle bullet points (one per line)",
    ar: "نقاط قسم الاستخدام — نقطة لكل سطر",
    tr: "Yaşam tarzı maddeleri (satır başına bir)",
  },
  m0874: {
    en: "About heading",
    ar: "عنوان من نحن",
    tr: "Hakkımızda başlığı",
  },
  m0875: {
    en: "About story",
    ar: "قصة العلامة",
    tr: "Marka hikâyesi",
  },
  m0876: {
    en: "Footer note",
    ar: "ملاحظة التذييل",
    tr: "Alt bilgi notu",
  },
  m0877: {
    en: "Checking embedded session storage…",
    ar: "جارٍ فحص تخزين الجلسة…",
    tr: "Gömülü oturum depolaması kontrol ediliyor…",
  },
  m0878: {
    en: "Session-cookie round trip passed.",
    ar: "نجح اختبار حفظ ملف الجلسة وإعادته.",
    tr: "Oturum çerezi gidiş-dönüş testi başarılı.",
  },
  m0879: {
    en: "Chrome did not make the disposable test cookie readable in this preview.",
    ar: "لم يُتح Chrome قراءة ملف الاختبار في هذه المعاينة.",
    tr: "Chrome bu önizlemede tek kullanımlık test çerezini okunabilir yapmadı.",
  },
  m0880: {
    en: "The test cookie is readable in the browser but did not reach the server. The preview request path is losing it. Sign-in cannot persist through this path; Arena preview support or a cookie-preserving deployment is needed.",
    ar: "ملف الاختبار مقروء في المتصفح لكنه لم يصل إلى الخادم عبر المعاينة. يلزم دعم Arena لمسار المعاينة أو نشر يدعم ملفات الجلسة؛ لا حاجة لتغيير الحساب.",
    tr: "Test çerezi tarayıcıda okunuyor ama sunucuya ulaşmadı. Önizleme istek yolu çerezi kaybediyor. Bu yolda giriş korunamaz; Arena önizleme desteği veya çerez koruyan dağıtım gerekir.",
  },
  m0881: {
    en: "A browser-created cookie reached the server, but the server-set test cookie did not return. The response-cookie path needs investigation.",
    ar: "وصل ملف المتصفح لكن ملف الاختبار الصادر من الخادم لم يُعد. يلزم فحص مسار الاستجابة.",
    tr: "Tarayıcı çerezi sunucuya ulaştı ama sunucunun test çerezi dönmedi. Yanıt çerezi yolu incelenmeli.",
  },
  m0882: {
    en: "The embedded cookie test could not complete.",
    ar: "تعذّر إكمال اختبار ملفات الجلسة.",
    tr: "Gömülü çerez testi tamamlanamadı.",
  },
  m0883: {
    en: "Use plain text without control characters or formula prefixes",
    ar: "استخدم نصاً بسيطاً دون محارف تحكم أو بادئات صيغ",
    tr: "Kontrol karakteri veya formül öneki olmayan düz metin kullanın",
  },
  m0884: {
    en: "Use a lowercase handle with letters, numbers and hyphens (max 100)",
    ar: "استخدم handle بأحرف لاتينية صغيرة وأرقام وواصلات (١٠٠ كحد أقصى)",
    tr: "Küçük harf, rakam ve kısa çizgili kısa ad kullanın (en fazla 100)",
  },
  m0885: {
    en: "Provide a Turkish title OR both English and Arabic titles (max 200 each)",
    ar: "أدخل عنواناً تركياً أو عنوانين بالإنجليزية والعربية (٢٠٠ محرف لكل منها)",
    tr: "Türkçe başlık VEYA hem İngilizce hem Arapça başlık girin (her biri en fazla 200)",
  },
  m0886: {
    en: "Description exceeds 4,000 characters",
    ar: "الوصف يتجاوز ٤٠٠٠ محرف",
    tr: "Açıklama 4.000 karakteri aşıyor",
  },
  m0887: {
    en: "Provide option name/value (max 80/100 characters)",
    ar: "أدخل اسم الخيار وقيمته (٨٠ / ١٠٠ محرف كحد أقصى)",
    tr: "Seçenek adı/değeri girin (en fazla 80/100 karakter)",
  },
  m0888: {
    en: "SKU: English/Turkish letters, numbers, underscores or hyphens (max 100)",
    ar: "SKU: أحرف إنجليزية أو تركية وأرقام وشرطات (١٠٠ كحد أقصى)",
    tr: "SKU: İngilizce/Türkçe harf, rakam, alt çizgi veya kısa çizgi (en fazla 100)",
  },
  m0889: {
    en: "Use a supported currency and decimal price from 0 to 1,000,000 with valid currency precision",
    ar: "استخدم عملة مدعومة وسعراً عشرياً من ٠ إلى ١٠٠٠٠٠٠ بدقة العملة الصحيحة",
    tr: "Desteklenen para birimi ve geçerli hassasiyetle 0–1.000.000 arası ondalık fiyat kullanın",
  },
  m0890: {
    en: "Initial stock must be a whole number from 0 to 1,000,000",
    ar: "المخزون الأولي عدد صحيح من ٠ إلى ١٠٠٠٠٠٠",
    tr: "Başlangıç stoku 0–1.000.000 arası tam sayı olmalıdır",
  },
  m0891: {
    en: "Invalid collection ID",
    ar: "معرّف مجموعة غير صالح",
    tr: "Geçersiz koleksiyon kimliği",
  },
  m0892: {
    en: "Use up to 10 distinct category IDs separated by |",
    ar: "استخدم حتى ١٠ معرّفات تصنيف مختلفة تفصلها |",
    tr: "| ile ayrılmış en fazla 10 farklı kategori kimliği kullanın",
  },
  m0893: {
    en: "Duplicate SKU in this file",
    ar: "SKU مكرر في الملف",
    tr: "Dosyada yinelenen SKU",
  },
  m0894: {
    en: "Repeat the same product-level fields for every variant",
    ar: "كرّر بيانات المنتج نفسها لكل متغير",
    tr: "Her varyant için ürün düzeyi alanları aynı tekrarlayın",
  },
  m0895: {
    en: "Option value is repeated for this product",
    ar: "قيمة الخيار مكررة لهذا المنتج",
    tr: "Bu üründe seçenek değeri yinelenmiş",
  },
  m0896: {
    en: "Maximum 20 variants per product",
    ar: "الحد ٢٠ متغيراً للمنتج",
    tr: "Ürün başına en fazla 20 varyant",
  },
  m0897: {
    en: "Handle already exists; existing products cannot be updated here",
    ar: "handle موجود؛ لا يمكن تحديث منتجات موجودة هنا",
    tr: "Kısa ad zaten var; mevcut ürünler burada güncellenemez",
  },
  m0898: {
    en: "SKU already exists in the catalog/inventory",
    ar: "SKU موجود في الكتالوج أو المخزون",
    tr: "SKU katalogda/stokta zaten var",
  },
  m0899: {
    en: "Enable this currency in store settings first",
    ar: "فعّل هذه العملة في إعدادات المتجر أولاً",
    tr: "Önce bu para birimini mağaza ayarlarında etkinleştirin",
  },
  m0900: {
    en: "Collection ID not found",
    ar: "معرّف المجموعة غير موجود",
    tr: "Koleksiyon kimliği bulunamadı",
  },
  m0901: {
    en: "Category ID not found",
    ar: "معرّف التصنيف غير موجود",
    tr: "Kategori kimliği bulunamadı",
  },
  m0902: {
    en: "Default market configured",
    ar: "السوق الافتراضي معدّ",
    tr: "Varsayılan pazar yapılandırıldı",
  },
  m0903: {
    en: "Title and description",
    ar: "العنوان والوصف",
    tr: "Başlık ve açıklama",
  },
  m0904: {
    en: "Product image",
    ar: "صورة المنتج",
    tr: "Ürün görseli",
  },
  m0905: {
    en: "Default sales channel",
    ar: "قناة البيع الافتراضية",
    tr: "Varsayılan satış kanalı",
  },
  m0906: {
    en: "Variants exist",
    ar: "خيارات المنتج",
    tr: "Varyantlar mevcut",
  },
  m0907: {
    en: "A variant has a base price and available stock",
    ar: "خيار بسعر أساسي ومخزون متاح",
    tr: "Bir varyantın temel fiyatı ve kullanılabilir stoku var",
  },
  m0908: {
    en: "Shipping profile assigned",
    ar: "ملف الشحن معيّن",
    tr: "Kargo profili atandı",
  },
  m0909: {
    en: "Shipping option configured (address not checked)",
    ar: "خيار شحن معدّ (لم يُفحص العنوان)",
    tr: "Kargo seçeneği yapılandırıldı (adres kontrol edilmedi)",
  },
  m0910: {
    en: "Generating",
    ar: "قيد الإنشاء",
    tr: "Oluşturuluyor",
  },
  m0911: {
    en: "Ready",
    ar: "جاهز",
    tr: "Hazır",
  },
  m0912: {
    en: "Failed — request a new report after checking limits",
    ar: "فشل — تحقق من الحدود ثم اطلب تقريرًا جديدًا",
    tr: "Başarısız — sınırları kontrol edip yeni rapor isteyin",
  },
  m0913: {
    en: "Canceled",
    ar: "ملغى",
    tr: "İptal edildi",
  },
  m0914: {
    en: "Unavailable",
    ar: "غير متاح",
    tr: "Kullanılamıyor",
  },
  m0915: {
    en: "Today",
    ar: "اليوم",
    tr: "Bugün",
  },
  m0916: {
    en: "Yesterday",
    ar: "أمس",
    tr: "Dün",
  },
  m0917: {
    en: "Last 7 days (including today)",
    ar: "آخر ٧ أيام بما فيها اليوم",
    tr: "Son 7 gün (bugün dahil)",
  },
  m0918: {
    en: "Last 30 days (including today)",
    ar: "آخر ٣٠ يومًا بما فيها اليوم",
    tr: "Son 30 gün (bugün dahil)",
  },
  m0919: {
    en: "This month",
    ar: "هذا الشهر",
    tr: "Bu ay",
  },
  m0920: {
    en: "Previous month",
    ar: "الشهر السابق",
    tr: "Önceki ay",
  },
  m0921: {
    en: "Year to date",
    ar: "من بداية السنة",
    tr: "Yıl başından bugüne",
  },
  m0922: {
    en: "Custom dates",
    ar: "تواريخ مخصصة",
    tr: "Özel tarihler",
  },
  dynamic1: {
    en: "Product image {v0}",
    ar: "صورة المنتج {v0}",
    tr: "Ürün görseli {v0}",
  },
  dynamic2: {
    en: "Initial price ({v0})",
    ar: "السعر الأولي ({v0})",
    tr: "Başlangıç fiyatı ({v0})",
  },
  dynamic3: {
    en: "{v0} merchant",
    ar: "إدارة {v0}",
    tr: "{v0} yönetimi",
  },
  dynamic4: {
    en: "{v0} merchant",
    ar: "إدارة {v0}",
    tr: "{v0} yönetimi",
  },
  dynamic5: {
    en: "Set the first {v0} price for this variant",
    ar: "تعيين أول سعر بعملة {v0} لهذا الخيار",
    tr: "Bu varyantın ilk {v0} fiyatını ayarla",
  },
  dynamic6: {
    en: "Initial price ({v0})",
    ar: "السعر الأولي ({v0})",
    tr: "Başlangıç fiyatı ({v0})",
  },
  dynamic7: {
    en: "Managed inventory, no initial stock, {v0} price. Duplicate option combinations are blocked. Renaming a variant does not change its option values.",
    ar: "خيار متتبّع المخزون، دون رصيد أولي، بسعر {v0}. لا يمكن تكرار نفس توليفة القيم. تغيير العنوان وحده لا يغيّر قيم الخيارات.",
    tr: "Stok takibi açık, başlangıç stoku yok, {v0} fiyatı. Yinelenen seçenek birleşimleri engellenir. Yalnızca başlığı değiştirmek seçenek değerlerini değiştirmez.",
  },
  dynamic8: {
    en: "Price ({v0})",
    ar: "السعر ({v0})",
    tr: "Fiyat ({v0})",
  },
  providerDashboard: {
    en: "Open {name} dashboard (new tab)",
    ar: "افتح لوحة {name} (علامة تبويب جديدة)",
    tr: "{name} panelini aç (yeni sekme)",
  },
  recoveryUnavailable: {
    en: "Password recovery becomes available when email delivery is configured.",
    ar: "استعادة كلمة المرور متاحة بعد إعداد إرسال البريد.",
    tr: "E-posta gönderimi yapılandırıldığında parola kurtarma kullanılabilir.",
  },
  stagingControls: {
    en: "Staging account controls are available below. This is not production payment approval.",
    ar: "تتوفر أدوات الحساب للاختبار أدناه. هذا ليس اعتماداً للدفع الفعلي.",
    tr: "Test hesabı kontrolleri aşağıdadır. Bu, üretim ödemesi onayı değildir.",
  },
  paymentsNotActive: {
    en: "Payments are not activated. Checkout safeguards and account validation must be accepted before activation.",
    ar: "الدفع غير مفعّل. يتطلب الإصدار قبول ضوابط إتمام الطلب والتحقق من الحساب قبل التفعيل.",
    tr: "Ödemeler etkin değil. Etkinleştirmeden önce ödeme korumaları ve hesap doğrulaması kabul edilmelidir.",
  },
  column0: {
    en: "Product",
    ar: "المنتج",
    tr: "Ürün",
  },
  column1: {
    en: "Handle",
    ar: "الرابط",
    tr: "Kısa ad",
  },
  column2: {
    en: "Status",
    ar: "الحالة",
    tr: "Durum",
  },
  column3: {
    en: "Variants",
    ar: "الخيارات",
    tr: "Varyantlar",
  },
  column4: {
    en: "Action",
    ar: "الإجراء",
    tr: "İşlem",
  },
  column5: {
    en: "Location",
    ar: "الموقع",
    tr: "Konum",
  },
  column6: {
    en: "On hand",
    ar: "الرصيد",
    tr: "Eldeki",
  },
  column7: {
    en: "Reserved",
    ar: "المحجوز",
    tr: "Ayrılmış",
  },
  column8: {
    en: "Available",
    ar: "المتاح",
    tr: "Kullanılabilir",
  },
  column9: {
    en: "Set on hand",
    ar: "تعيين الرصيد",
    tr: "Eldeki miktarı ayarla",
  },
  tracked: {
    en: "Tracked",
    ar: "متتبّع",
    tr: "Takipli",
  },
  untracked: {
    en: "Untracked",
    ar: "غير متتبّع",
    tr: "Takipsiz",
  },
  backorder: {
    en: "Backorder",
    ar: "طلب مسبق",
    tr: "Ön sipariş",
  },
  orderPending: {
    en: "Pending",
    ar: "قيد الانتظار",
    tr: "Bekliyor",
  },
  orderCompleted: {
    en: "Completed",
    ar: "مكتمل",
    tr: "Tamamlandı",
  },
  orderCanceled: {
    en: "Canceled",
    ar: "ملغى",
    tr: "İptal edildi",
  },
  orderArchived: {
    en: "Archived",
    ar: "مؤرشف",
    tr: "Arşivlendi",
  },
  orderRequiresAction: {
    en: "Requires action",
    ar: "يتطلب إجراء",
    tr: "İşlem gerekli",
  },
  orderUnknown: {
    en: "Unknown native status",
    ar: "حالة أصلية غير معروفة",
    tr: "Bilinmeyen yerel durum",
  },
  notFound: {
    en: "Page not found",
    ar: "الصفحة غير موجودة",
    tr: "Sayfa bulunamadı",
  },
  returnDashboard: {
    en: "Return to dashboard",
    ar: "العودة إلى لوحة الإدارة",
    tr: "Yönetim paneline dön",
  },
  taxonomyTitle: {
    en: "Collections & categories",
    ar: "المجموعات والتصنيفات",
    tr: "Koleksiyonlar ve kategoriler",
  },
  taxonomyIntro: {
    en: "Organize native catalog records. Names are merchant content, not automatic translations. Handle, membership and category visibility changes can affect live storefront links and browsing.",
    ar: "نظّم سجلات الكتالوج الأصلية. الأسماء محتوى التاجر وليست ترجمات آلية. قد تؤثر تغييرات الروابط والعضوية وظهور التصنيفات في المتجر مباشرة.",
    tr: "Yerel katalog kayıtlarını düzenleyin. Adlar satıcı içeriğidir, otomatik çeviri değildir. Kısa ad, üyelik ve kategori görünürlüğü değişiklikleri canlı mağaza bağlantılarını ve gezinmeyi etkileyebilir.",
  },
  taxonomyCollections: {
    en: "Collections",
    ar: "المجموعات",
    tr: "Koleksiyonlar",
  },
  taxonomyCategories: {
    en: "Categories",
    ar: "التصنيفات",
    tr: "Kategoriler",
  },
  taxonomyCreateCollection: {
    en: "Create collection",
    ar: "إنشاء مجموعة",
    tr: "Koleksiyon oluştur",
  },
  taxonomyCreateCategory: {
    en: "Create category",
    ar: "إنشاء تصنيف",
    tr: "Kategori oluştur",
  },
  taxonomyName: {
    en: "Native name / title",
    ar: "الاسم / العنوان الأصلي",
    tr: "Yerel ad / başlık",
  },
  taxonomyHandle: {
    en: "URL handle",
    ar: "معرّف الرابط",
    tr: "URL kısa adı",
  },
  taxonomyDescription: {
    en: "Category description",
    ar: "وصف التصنيف",
    tr: "Kategori açıklaması",
  },
  taxonomyParent: {
    en: "Parent category",
    ar: "التصنيف الأب",
    tr: "Üst kategori",
  },
  taxonomyRoot: {
    en: "No parent (root)",
    ar: "بلا تصنيف أب (جذر)",
    tr: "Üst kategori yok (kök)",
  },
  taxonomyRank: {
    en: "Sibling display rank",
    ar: "ترتيب العرض بين الأشقاء",
    tr: "Aynı düzeydeki gösterim sırası",
  },
  taxonomyActive: {
    en: "Active category",
    ar: "تصنيف نشط",
    tr: "Etkin kategori",
  },
  taxonomyInternal: {
    en: "Internal category (not public)",
    ar: "تصنيف داخلي (غير عام)",
    tr: "Dahili kategori (herkese açık değil)",
  },
  taxonomyConfirm: {
    en: "I confirm this catalog organization change.",
    ar: "أؤكد تغيير تنظيم الكتالوج هذا.",
    tr: "Bu katalog düzenleme değişikliğini onaylıyorum.",
  },
  taxonomySave: {
    en: "Save organization",
    ar: "حفظ التنظيم",
    tr: "Düzenlemeyi kaydet",
  },
  taxonomySaved: {
    en: "Catalog organization saved.",
    ar: "تم حفظ تنظيم الكتالوج.",
    tr: "Katalog düzenlemesi kaydedildi.",
  },
  taxonomyError: {
    en: "Change not confirmed. Refresh and check fields, handle uniqueness, parent hierarchy and existing references before retrying. An uncertain creation must be checked in the list first.",
    ar: "لم يُؤكد التغيير. حدّث وافحص الحقول وفرادة الرابط والتسلسل الهرمي والارتباطات قبل المحاولة. تحقق من القائمة أولاً إذا كانت نتيجة الإنشاء غير مؤكدة.",
    tr: "Değişiklik doğrulanmadı. Tekrar denemeden önce yenileyip alanları, kısa adın benzersizliğini, üst kategori ağacını ve mevcut bağlantıları kontrol edin. Belirsiz oluşturmada önce listeyi kontrol edin.",
  },
  taxonomyUnavailable: {
    en: "Catalog organization unavailable. The bounded editor supports up to 500 collections and 500 categories; unsupported or broken native records require native administration review. No records were changed.",
    ar: "تنظيم الكتالوج غير متاح. يدعم المحرر حتى ٥٠٠ مجموعة و٥٠٠ تصنيف؛ تحتاج السجلات الأصلية غير المدعومة أو المعيبة إلى مراجعة الإدارة الأصلية. لم تتغير سجلات.",
    tr: "Katalog düzenlemesi kullanılamıyor. Sınırlı düzenleyici en fazla 500 koleksiyon ve 500 kategori destekler; desteklenmeyen veya bozuk yerel kayıtlar yerel yönetim incelemesi gerektirir. Kayıtlar değiştirilmedi.",
  },
  taxonomyEmpty: {
    en: "No records on this page.",
    ar: "لا توجد سجلات في هذه الصفحة.",
    tr: "Bu sayfada kayıt yok.",
  },
  taxonomyEdit: {
    en: "Edit native record",
    ar: "تحرير السجل الأصلي",
    tr: "Yerel kaydı düzenle",
  },
  taxonomyDelete: {
    en: "Delete empty record",
    ar: "حذف السجل الفارغ",
    tr: "Boş kaydı sil",
  },
  taxonomyDeleteHint: {
    en: "Deletion requires no product references and no live child categories. Type the exact handle and confirm. Products are never deleted or silently detached. There is no restore control here.",
    ar: "يتطلب الحذف عدم وجود ارتباطات منتجات أو تصنيفات فرعية حية. اكتب الرابط بدقة وأكّد. لا تُحذف المنتجات ولا تُفصل بصمت. لا يوجد استرجاع هنا.",
    tr: "Silmek için ürün bağlantısı ve etkin alt kategori bulunmamalıdır. Kısa adı aynen yazıp onaylayın. Ürünler silinmez veya sessizce ayrılmaz. Burada geri yükleme yoktur.",
  },
  taxonomyConfirmHandle: {
    en: "Exact handle to confirm deletion",
    ar: "الرابط الدقيق لتأكيد الحذف",
    tr: "Silmeyi onaylamak için tam kısa ad",
  },
  taxonomyReferences: {
    en: "Product references (including archived products)",
    ar: "ارتباطات المنتجات (بما فيها المؤرشفة)",
    tr: "Ürün bağlantıları (arşivlenmiş ürünler dahil)",
  },
  taxonomyChildren: {
    en: "Direct child categories",
    ar: "التصنيفات الفرعية المباشرة",
    tr: "Doğrudan alt kategoriler",
  },
  taxonomyPages: {
    en: "Catalog organization pages",
    ar: "صفحات تنظيم الكتالوج",
    tr: "Katalog düzenleme sayfaları",
  },
  taxonomyAssignment: {
    en: "Product collections & categories",
    ar: "مجموعات المنتج وتصنيفاته",
    tr: "Ürün koleksiyonu ve kategorileri",
  },
  taxonomyAssignmentHint: {
    en: "Choose one collection and up to 100 categories. Saving replaces only this product’s memberships, not its content, prices, stock or publication status. Internal/inactive categories remain native assignments, not a promise of storefront visibility.",
    ar: "اختر مجموعة واحدة وحتى ١٠٠ تصنيف. يستبدل الحفظ عضويات هذا المنتج فقط دون المحتوى والأسعار والمخزون وحالة النشر. التصنيفات الداخلية أو غير النشطة ارتباطات أصلية وليست ضماناً للظهور.",
    tr: "Bir koleksiyon ve en fazla 100 kategori seçin. Kaydetmek yalnızca bu ürünün üyeliklerini değiştirir; içerik, fiyat, stok veya yayın durumunu değiştirmez. Dahili/etkin olmayan kategoriler yerel atamalardır; mağazada görünürlük taahhüdü değildir.",
  },
  taxonomyNone: {
    en: "No collection",
    ar: "بلا مجموعة",
    tr: "Koleksiyon yok",
  },
  taxonomyAssignSave: {
    en: "Save product memberships",
    ar: "حفظ عضويات المنتج",
    tr: "Ürün üyeliklerini kaydet",
  },
  taxonomyManage: {
    en: "Manage collections & categories",
    ar: "إدارة المجموعات والتصنيفات",
    tr: "Koleksiyonları ve kategorileri yönet",
  },
  taxonomyPage: {
    en: "Page",
    ar: "الصفحة",
    tr: "Sayfa",
  },
  customerEditorTitle: {
    en: "Edit customer",
    ar: "تعديل العميل",
    tr: "Müşteriyi düzenle",
  },
  customerEditorBack: {
    en: "Back to customer",
    ar: "العودة إلى العميل",
    tr: "Müşteriye dön",
  },
  customerEditorNote: {
    en: "Email, account identity, passwords, consent and default-address settings cannot be changed here. Existing orders keep their original addresses. Deleting a default address does not select a replacement.",
    ar: "لا يمكن تغيير البريد الإلكتروني أو هوية الحساب أو كلمة المرور أو الموافقات أو إعدادات العنوان الافتراضي هنا. تحتفظ الطلبات السابقة بعناوينها الأصلية. حذف العنوان الافتراضي لا يحدد بديلاً.",
    tr: "E-posta, hesap kimliği, parola, izinler ve varsayılan adres ayarları burada değiştirilemez. Mevcut siparişlerin adresleri korunur. Varsayılan adres silindiğinde yerine başka adres seçilmez.",
  },
  customerEditorProfile: { en: "Profile", ar: "الملف الشخصي", tr: "Profil" },
  customerEditorCreate: {
    en: "Add saved address",
    ar: "إضافة عنوان محفوظ",
    tr: "Kayıtlı adres ekle",
  },
  customerEditorEdit: {
    en: "Edit saved address",
    ar: "تعديل العنوان المحفوظ",
    tr: "Kayıtlı adresi düzenle",
  },
  customerEditorRemove: {
    en: "Delete address",
    ar: "حذف العنوان",
    tr: "Adresi sil",
  },
  customerEditorConfirm: {
    en: "I confirm this change",
    ar: "أؤكد هذا التغيير",
    tr: "Bu değişikliği onaylıyorum",
  },
  customerEditorSave: { en: "Save", ar: "حفظ", tr: "Kaydet" },
  customerEditorDeleteConfirm: {
    en: "Type the address ID to confirm deletion",
    ar: "اكتب معرّف العنوان لتأكيد الحذف",
    tr: "Silmeyi onaylamak için adres kimliğini yazın",
  },
  customerEditorSaved: {
    en: "Change saved.",
    ar: "تم حفظ التغيير.",
    tr: "Değişiklik kaydedildi.",
  },
  customerEditorError: {
    en: "Unable to save. Reload the latest data and check the fields before retrying.",
    ar: "تعذر الحفظ. أعد تحميل البيانات الأحدث وتحقق من الحقول قبل المحاولة مجددًا.",
    tr: "Kaydedilemedi. Yeniden denemeden önce güncel verileri yükleyip alanları kontrol edin.",
  },
  customerEditorUnavailable: {
    en: "Editing unavailable. The record may exceed safe editing limits.",
    ar: "التعديل غير متاح. قد يتجاوز السجل حدود التعديل الآمن.",
    tr: "Düzenleme kullanılamıyor. Kayıt güvenli düzenleme sınırlarını aşmış olabilir.",
  },
  customerEditorField0: { en: "First name", ar: "الاسم الأول", tr: "Ad" },
  customerEditorField1: { en: "Last name", ar: "اسم العائلة", tr: "Soyad" },
  customerEditorField2: { en: "Company", ar: "الشركة", tr: "Şirket" },
  customerEditorField3: { en: "Phone", ar: "الهاتف", tr: "Telefon" },
  customerEditorField4: {
    en: "Address name",
    ar: "اسم العنوان",
    tr: "Adres adı",
  },
  customerEditorField5: {
    en: "Street address",
    ar: "عنوان الشارع",
    tr: "Açık adres",
  },
  customerEditorField6: {
    en: "Address line 2",
    ar: "سطر العنوان الثاني",
    tr: "Adres satırı 2",
  },
  customerEditorField7: { en: "City", ar: "المدينة", tr: "Şehir" },
  customerEditorField8: { en: "Province", ar: "المنطقة", tr: "İl / bölge" },
  customerEditorField9: {
    en: "Postal code",
    ar: "الرمز البريدي",
    tr: "Posta kodu",
  },
  customerEditorField10: {
    en: "Country code",
    ar: "رمز الدولة",
    tr: "Ülke kodu",
  },
  deliveryTitle: {
    en: "Delivery confirmation",
    ar: "تأكيد التسليم",
    tr: "Teslimat onayı",
  },
  deliveryBack: {
    en: "Back to orders",
    ar: "العودة إلى الطلبات",
    tr: "Siparişlere dön",
  },
  deliveryScope: {
    en: "Record receipt only when the customer has received every shipment for this order. This is a manual attestation, not carrier tracking, a refund, a return or a stock change. Financial obligations are not closed by this action.",
    ar: "سجّل الاستلام فقط بعد استلام العميل جميع شحنات هذا الطلب فعليًا. هذا إقرار يدوي وليس تتبعًا للناقل أو استردادًا أو إرجاعًا أو تغييرًا للمخزون. لا يُغلق هذا الإجراء الالتزامات المالية.",
    tr: "Teslimatı yalnızca müşteri bu siparişin bütün gönderilerini gerçekten teslim aldığında kaydedin. Bu manuel bir beyandır; kargo takibi, para iadesi, ürün iadesi veya stok değişikliği değildir. Bu işlem mali yükümlülükleri kapatmaz.",
  },
  deliveryLimit: {
    en: "Latest 100 shipped or delivery-recorded orders are considered. Unsupported, partially shipped, canceled, returned or refund-in-progress orders are not eligible.",
    ar: "يتم فحص أحدث 100 طلب مشحون أو مسجل التسليم. الطلبات غير المدعومة أو المشحونة جزئيًا أو الملغاة أو المرتجعة أو قيد الاسترداد غير مؤهلة.",
    tr: "En son 100 gönderilmiş veya teslimatı kaydedilmiş sipariş değerlendirilir. Desteklenmeyen, kısmen gönderilmiş, iptal edilmiş, iade edilmiş veya para iadesi süren siparişler uygun değildir.",
  },
  deliveryEmpty: {
    en: "No eligible shipments in this window.",
    ar: "لا توجد شحنات مؤهلة ضمن هذه القائمة.",
    tr: "Bu aralıkta uygun gönderi yok.",
  },
  deliveryUnavailable: {
    en: "Delivery confirmation unavailable. No order has been changed.",
    ar: "تأكيد التسليم غير متاح. لم يتم تغيير أي طلب.",
    tr: "Teslimat onayı kullanılamıyor. Hiçbir sipariş değiştirilmedi.",
  },
  deliveryConfirm: {
    en: "I confirm that the customer has received every item in every shipment for this order.",
    ar: "أؤكد أن العميل استلم جميع العناصر في جميع شحنات هذا الطلب.",
    tr: "Müşterinin bu siparişin bütün gönderilerindeki tüm ürünleri teslim aldığını onaylıyorum.",
  },
  deliverySubmit: {
    en: "Confirm delivery",
    ar: "تأكيد التسليم",
    tr: "Teslimatı onayla",
  },
  deliveryRecorded: {
    en: "Delivery recorded at (UTC):",
    ar: "تم تسجيل التسليم في (UTC):",
    tr: "Teslimat kayıt zamanı (UTC):",
  },
  deliverySaved: {
    en: "Delivery recorded. No payment or stock change was made.",
    ar: "تم تسجيل التسليم. لم يتم تغيير الدفع أو المخزون.",
    tr: "Teslimat kaydedildi. Ödeme veya stok değiştirilmedi.",
  },
  deliveryError: {
    en: "Delivery outcome not confirmed. Reload and check the current order before another action; delivery may already have been recorded.",
    ar: "نتيجة التسليم غير مؤكدة. أعد التحميل وراجع الطلب الحالي قبل أي إجراء آخر؛ ربما سُجّل التسليم بالفعل.",
    tr: "Teslimat sonucu doğrulanmadı. Başka işlemden önce güncel siparişi yenileyip kontrol edin; teslimat zaten kaydedilmiş olabilir.",
  },
  deliveryState: { en: "Delivered", ar: "تم التسليم", tr: "Teslim edildi" },
  partialTitle: {
    en: "Selected-item shipments",
    ar: "شحنات العناصر المحددة",
    tr: "Seçili ürün gönderileri",
  },
  partialScope: {
    en: "Record only selected quantities already handed to the delivery service from the original single shipping point. Unshipped quantities remain reserved. This does not buy carrier labels, contact a carrier or change payments.",
    ar: "سجّل فقط الكميات المحددة التي سُلّمت فعليًا لخدمة التوصيل من نقطة الشحن الأصلية الواحدة. تبقى الكميات غير المشحونة محجوزة. لا يشتري هذا الإجراء ملصقات شحن ولا يتصل بالناقل ولا يغيّر المدفوعات.",
    tr: "Yalnızca asıl tek gönderim noktasından kargo hizmetine gerçekten teslim edilmiş seçili miktarları kaydedin. Gönderilmeyen miktarlar rezerve kalır. Bu işlem kargo etiketi satın almaz, taşıyıcıyla iletişime geçmez veya ödemeleri değiştirmez.",
  },
  partialBounds: {
    en: "Latest 100 supported captured orders, including enrolled conventional merchant payments; at most 100 lines and 100 shipments per order. Whole quantities only, with one original 1:1 tracked inventory component per line. Legacy full dispatches, edited/returned orders, bundles and refund/cancellation reviews are excluded.",
    ar: "أحدث 100 طلب مدعوم ومقبوض الدفع، بما فيها مدفوعات التجار التقليدية المسجّلة؛ بحد أقصى 100 بند و100 شحنة لكل طلب. كميات صحيحة فقط مع مكوّن مخزون أصلي متتبّع واحد بنسبة 1:1 لكل بند. تُستبعد الشحنات الكاملة السابقة والطلبات المعدّلة أو المرتجعة والحزم ومراجعات الاسترداد أو الإلغاء.",
    tr: "Kaydedilmiş geleneksel satıcı ödemeleri dahil en son 100 desteklenen tahsil edilmiş sipariş; sipariş başına en fazla 100 kalem ve 100 gönderi. Her kalemde asıl 1:1 takipli stok bileşeniyle yalnızca tam adetler desteklenir. Eski tam gönderimler, düzenlenmiş/iade edilmiş siparişler, paket ürünler ve para iadesi/iptal incelemeleri kapsam dışıdır.",
  },
  partialOrdered: { en: "Ordered", ar: "المطلوب", tr: "Sipariş edilen" },
  partialAlreadyShipped: {
    en: "Already shipped",
    ar: "تم شحنه",
    tr: "Gönderilen",
  },
  partialQuantity: {
    en: "Ship now (zero leaves this line reserved):",
    ar: "الشحن الآن (الصفر يُبقي هذا البند محجوزًا):",
    tr: "Şimdi gönder (sıfır, bu kalemin rezervasyonunu korur):",
  },
  partialConfirm: {
    en: "I confirm that exactly the selected quantities have been manually handed to the delivery service.",
    ar: "أؤكد أن الكميات المحددة بالضبط سُلّمت يدويًا لخدمة التوصيل.",
    tr: "Tam olarak seçili miktarların kargo hizmetine elden teslim edildiğini onaylıyorum.",
  },
  partialSubmit: {
    en: "Record selected shipment",
    ar: "تسجيل الشحنة المحددة",
    tr: "Seçili gönderiyi kaydet",
  },
  partialSaved: {
    en: "Shipment recorded; only the selected quantities were deducted from stock and reservations.",
    ar: "تم تسجيل الشحنة؛ خُصمت الكميات المحددة فقط من المخزون والحجوزات.",
    tr: "Gönderi kaydedildi; yalnızca seçili miktarlar stoktan ve rezervasyonlardan düşüldü.",
  },
  partialError: {
    en: "Unable to record shipment. Reload the latest quantities and verify your credentials; do not assume failure means nothing was shipped.",
    ar: "تعذر تسجيل الشحنة. أعد تحميل أحدث الكميات وتحقق من بيانات الدخول؛ لا تفترض أن تعذر التأكيد يعني عدم تسجيل الشحن.",
    tr: "Gönderi kaydedilemedi. Güncel miktarları yeniden yükleyip kimlik bilgilerinizi kontrol edin; onay alınamamasını gönderinin kaydedilmediğinin kanıtı saymayın.",
  },
  partialUnavailable: {
    en: "Selected-item shipping unavailable. No action was submitted.",
    ar: "شحن العناصر المحددة غير متاح. لم يتم إرسال أي إجراء.",
    tr: "Seçili ürün gönderimi kullanılamıyor. Hiçbir işlem gönderilmedi.",
  },
  partialEmpty: {
    en: "No supported orders in this window.",
    ar: "لا توجد طلبات مدعومة ضمن هذه القائمة.",
    tr: "Bu aralıkta desteklenen sipariş yok.",
  },
  partialFullyShipped: {
    en: "All quantities shipped. Confirm delivery only when the customer has received every shipment.",
    ar: "تم شحن جميع الكميات. أكّد التسليم فقط بعد استلام العميل جميع الشحنات.",
    tr: "Tüm miktarlar gönderildi. Teslimatı yalnızca müşteri bütün gönderileri teslim aldığında onaylayın.",
  },
  partialBlocked: {
    en: "Further shipping requires review or has reached a safety limit. Existing shipments remain recorded.",
    ar: "يتطلب الشحن الإضافي مراجعة أو بلغ حد الأمان. تبقى الشحنات السابقة مسجلة.",
    tr: "Ek gönderim inceleme gerektiriyor veya güvenlik sınırına ulaşıldı. Mevcut gönderiler kayıtlı kalır.",
  },
  partialHistory: {
    en: "Recorded shipments (UTC)",
    ar: "الشحنات المسجلة (UTC)",
    tr: "Kayıtlı gönderiler (UTC)",
  },
  partialNoHistory: {
    en: "No shipment recorded through this path.",
    ar: "لم يتم تسجيل شحنة عبر هذا المسار.",
    tr: "Bu akışta kayıtlı gönderi yok.",
  },
  partialState: {
    en: "Partially shipped",
    ar: "مشحون جزئيًا",
    tr: "Kısmen gönderildi",
  },
  reviewTitle: {
    en: "Order review decisions",
    ar: "قرارات مراجعة الطلبات",
    tr: "Sipariş inceleme kararları",
  },
  reviewScope: {
    en: "Withdraw only a review request that is no longer wanted. Withdrawal is not evidence of a refund, return or completed delivery, and never executes those actions. Escalation keeps the review active and records external follow-up needed; it does not contact the provider or carrier.",
    ar: "اسحب فقط طلب مراجعة لم يعد مطلوبًا. السحب ليس دليلًا على استرداد مبلغ أو إرجاع أو اكتمال تسليم، ولا ينفذ أيًا منها. يُبقي التصعيد المراجعة نشطة ويسجّل الحاجة إلى متابعة خارجية؛ ولا يتصل بمزود الدفع أو الناقل.",
    tr: "Yalnızca artık istenmeyen inceleme talebini geri çekin. Geri çekme; para iadesi, ürün iadesi veya tamamlanmış teslimat kanıtı değildir ve bunları gerçekleştirmez. Takibe alma incelemeyi açık tutar ve harici takip ihtiyacını kaydeder; ödeme sağlayıcısı veya taşıyıcıyla iletişime geçmez.",
  },
  reviewLimits: {
    en: "Latest 100 accounted admission orders, up to 100 review requests per order. History is retained; a withdrawn request cannot be reopened, but a new request can be submitted from Orders.",
    ar: "أحدث 100 طلب قبول مثبت محاسبيًا، وبحد أقصى 100 طلب مراجعة لكل طلب. يُحفظ السجل؛ لا يمكن إعادة فتح الطلب المسحوب، ولكن يمكن إرسال طلب جديد من صفحة الطلبات.",
    tr: "En son 100 muhasebeleştirilmiş kabul siparişi, sipariş başına en fazla 100 inceleme talebi. Geçmiş korunur; geri çekilen talep yeniden açılamaz, ancak Siparişler sayfasından yeni talep gönderilebilir.",
  },
  reviewFinancialBlock: {
    en: "A financial command exists. Withdrawal is forbidden: reconcile the original financial command; never treat closing a review as permission to resubmit a payment action.",
    ar: "يوجد أمر مالي. السحب ممنوع: سوِّ الأمر المالي الأصلي؛ لا تعتبر إغلاق المراجعة إذنًا لإعادة إرسال إجراء دفع.",
    tr: "Bir mali işlem komutu mevcut. Geri çekme yasaktır: asıl mali işlemi mutabakata bağlayın; incelemeyi kapatmayı ödeme işlemini yeniden gönderme izni olarak değerlendirmeyin.",
  },
  reviewWithdrawn: {
    en: "Request withdrawn — history retained",
    ar: "تم سحب الطلب — السجل محفوظ",
    tr: "Talep geri çekildi — geçmiş korundu",
  },
  reviewEscalated: {
    en: "External follow-up required — review remains active",
    ar: "متابعة خارجية مطلوبة — المراجعة ما زالت نشطة",
    tr: "Harici takip gerekli — inceleme açık",
  },
  reviewOpen: {
    en: "Review required",
    ar: "المراجعة مطلوبة",
    tr: "İnceleme gerekli",
  },
  reviewDecision: {
    en: "Record decision",
    ar: "تسجيل القرار",
    tr: "Kararı kaydet",
  },
  reviewReasonWithdraw: {
    en: "Withdraw request — no longer wanted",
    ar: "سحب الطلب — لم يعد مطلوبًا",
    tr: "Talebi geri çek — artık istenmiyor",
  },
  reviewReasonDuplicate: {
    en: "Withdraw duplicate review request",
    ar: "سحب طلب مراجعة مكرر",
    tr: "Yinelenen inceleme talebini geri çek",
  },
  reviewReasonProvider: {
    en: "Record need for provider follow-up",
    ar: "تسجيل الحاجة إلى متابعة مزود الدفع",
    tr: "Ödeme sağlayıcısı takip ihtiyacını kaydet",
  },
  reviewReasonLogistics: {
    en: "Record need for delivery-service follow-up",
    ar: "تسجيل الحاجة إلى متابعة خدمة التوصيل",
    tr: "Kargo hizmeti takip ihtiyacını kaydet",
  },
  reviewRequested: {
    en: "Requested at (UTC):",
    ar: "وقت الطلب (UTC):",
    tr: "Talep zamanı (UTC):",
  },
  reviewNoDecisions: {
    en: "No decision recorded.",
    ar: "لم يتم تسجيل قرار.",
    tr: "Henüz karar kaydedilmedi.",
  },
  reviewConfirm: {
    en: "I confirm this review decision only. It does not execute or verify any payment, shipment or return.",
    ar: "أؤكد قرار المراجعة هذا فقط. لا ينفذ أو يتحقق من أي دفع أو شحن أو إرجاع.",
    tr: "Yalnızca bu inceleme kararını onaylıyorum. Bu işlem herhangi bir ödeme, gönderim veya ürün iadesini gerçekleştirmez ya da doğrulamaz.",
  },
  reviewSubmit: {
    en: "Record review decision",
    ar: "تسجيل قرار المراجعة",
    tr: "İnceleme kararını kaydet",
  },
  reviewSaved: {
    en: "Decision recorded. No payment or stock action was executed. Reload the order before any further action.",
    ar: "تم تسجيل القرار. لم يتم تنفيذ إجراء دفع أو مخزون. أعد تحميل الطلب قبل أي إجراء آخر.",
    tr: "Karar kaydedildi. Ödeme veya stok işlemi yapılmadı. Başka bir işlemden önce siparişi yeniden yükleyin.",
  },
  reviewError: {
    en: "Unable to record the decision. Reload and verify credentials and review state; financial commands require reconciliation, not withdrawal.",
    ar: "تعذر تسجيل القرار. أعد التحميل وتحقق من بيانات الدخول وحالة المراجعة؛ الأوامر المالية تتطلب تسوية لا سحبًا.",
    tr: "Karar kaydedilemedi. Yeniden yükleyip kimlik bilgilerini ve inceleme durumunu kontrol edin; mali işlemler geri çekme değil, mutabakat gerektirir.",
  },
  reviewUnavailable: {
    en: "Review decisions unavailable. No action was submitted.",
    ar: "قرارات المراجعة غير متاحة. لم يتم إرسال إجراء.",
    tr: "İnceleme kararları kullanılamıyor. Hiçbir işlem gönderilmedi.",
  },
  reviewEmpty: {
    en: "No review requests in this window.",
    ar: "لا توجد طلبات مراجعة ضمن هذه القائمة.",
    tr: "Bu aralıkta inceleme talebi yok.",
  },
} as const satisfies Record<string, { en: string; ar: string; tr: string }>;
export type MerchantMessageKey = keyof typeof merchantMessages;
export function message(
  locale: string,
  key: MerchantMessageKey,
  values: Record<string, string | number> = {},
): string {
  if (locale !== "ar" && locale !== "en" && locale !== "tr")
    throw Error("Invalid merchant locale");
  return merchantMessages[key][locale].replace(
    /\{(\w+)\}/g,
    (_, name: string) => {
      if (!(name in values)) throw Error("Missing message value");
      return String(values[name]);
    },
  );
}
