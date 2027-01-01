// Arabic for the supplier's services: what the supplier writes in English is shown in Arabic; names of tools, games and brands stay English.
// svcTr(label, note) -> {t, n}   svcTr.en(text) -> the English side without stray Arabic   svcTr.f -> names of the data fields
// Only what is shown: orders keep the supplier's own words (plan.raw in app.js).
// To add one: write "the supplier's words => the Arabic" in WORDS (one part of a label, between the dots) or in NOTES (the small line under it).
// Nothing after => : the part is dropped. Anything that is not known stays as the supplier wrote it.
(function(){
const WORDS=`
Model + Brand + Manufacturer (by IMEI) => الموديل والماركة والشركة المصنّعة
Replacement Status (Active Device) => حالة الاستبدال · جهاز متفعّل
Replaced Status (Original Device) => حالة الاستبدال · الجهاز الأصلي
Model + eSIM + pSIM Compatibility => الموديل ودعم eSIM وpSIM
iCloud Clean/Lost Status (WiFi Only) => حالة iCloud نضيف ولا مفقود · أجهزة WiFi بس
Apple IMEI/Serial Validator => التأكد من صحة IMEI أو سيريال Apple
SIM-Lock Status => حالة قفل الشبكة
Purchase Country Check => بلد الشراء
Purchase Date Check => تاريخ الشراء
Model + Color + Storage + FMI => الموديل واللون والمساحة وFMI
Model/Product Description => وصف الموديل أو المنتج
EID Pro Check (Apple/Samsung/Google) => فحص EID Pro · Apple / Samsung / Google
All-in-one (iFreeCheck Mini) => فحص شامل · iFreeCheck Mini
All-in-one (iFreeCheck Pro) => فحص شامل · iFreeCheck Pro
All-in-one (iFreeCheck Pro) [No Carrier ❌] => فحص شامل · iFreeCheck Pro · من غير الشبكة
All-in-one (iFreeCheck Ultimate) => فحص شامل · iFreeCheck Ultimate
All-in-one (Basic Info) => فحص شامل · بيانات أساسية
XIAOMI FULL INFO =› IMEI/SN/CODE ( NEW CODE ) => بيانات Xiaomi كاملة · بالـ IMEI أو السيريال أو الكود الجديد
Carrier + SIM-Lock Only => الشبكة وقفل الشبكة بس
Samsung Carrier + Warranty Checker Only IMEI => شبكة وضمان Samsung · بالـ IMEI بس
Carrier + SIM-Lock S4 (+ Blacklist Pro) => الشبكة وقفل الشبكة والبلاك ليست Pro · مصدر 4
Samsung Knox Status => حالة Knox لأجهزة Samsung
Samsung Manufacturer & Network Check => الشركة المصنّعة والشبكة لأجهزة Samsung
Mac specifications for standard models => مواصفات Mac · الموديلات العادية
Mac specifications FMI + MDM => مواصفات Mac مع FMI وMDM
iPHONE CARRIER => شبكة iPhone
iPHONE CARRIER & FMI => شبكة iPhone وFMI
iPHONE MODEL COLOR & CAPACITY => موديل iPhone واللون والمساحة
IMEI ⇄ SN CONVERT => تحويل من IMEI لسيريال والعكس
APPLE SERIAL INFO => بيانات سيريال Apple
iCLOUD ON/OFF => حالة iCloud شغال ولا مقفول
APPLE ACTIVATION STATUS => حالة تفعيل Apple
APPLE ACTIVATION STATUS - PRO => حالة تفعيل Apple · Pro
iPHONE CARRIER & FMI & BLACKLIST => شبكة iPhone وFMI والبلاك ليست
iPHONE CARRIER & FMI & BLACKLIST - S2 => شبكة iPhone وFMI والبلاك ليست · مصدر 2
iPHONE CARRIER & CHIMAERA DETECT => شبكة iPhone وكشف Chimaera
APPLE GSX REPAIR ELIGIBILITY => أهلية الصيانة · Apple GSX
APPLE PART NUMBER - MPN => رقم القطعة MPN · Apple
MACBOOK & iMAC iCLOUD ON/OFF STATUS => حالة iCloud لأجهزة MacBook وiMac
iPHONE & MAC iCLOUD CLEAN/LOST STATUS => حالة iCloud نضيف ولا مفقود · iPhone وMac
APPLE MDM STATUS => حالة MDM لأجهزة Apple
APPLE MDM & iCLOUD STATUS => حالة MDM وiCloud لأجهزة Apple
APPLE CARRIER + MDM & iCLOUD & GSX STATUS => الشبكة وMDM وiCloud وGSX لأجهزة Apple
APPLE iCLOUD ID HINT => تلميح حساب iCloud
APPLE GSX PREMIUM - PROMO => Apple GSX Premium · عرض
APPLE REPLACEMENTS HISTORY => سجل الاستبدال · Apple
APPLE GSX CASES & REPAIRS => سجل الـ Cases والصيانة · Apple GSX
APPLE SOLD BY & COUNTRY INFO => مباع من فين وبلد الجهاز · Apple
APPLE GSX PREMIUM DETAILS => تفاصيل Apple GSX Premium
AT&T USA STATUS & UNLOCK => حالة وفك شبكة AT&T أمريكا
Basic Apple Details - [ Basic Info ] => بيانات Apple الأساسية
Apple FMI - Case - MDM - Replacement check => فحص FMI والـ Case وMDM والاستبدال
Apple GSX Check Case History & FULL Sold By info & Replacement [ Text… => فحص Apple GSX · سجل الـ Cases ومباع من فين والاستبدال
Apple iCloud ID Hint information => معلومات تلميح حساب iCloud
HONOR IMEI/SN CHECK INFO => بيانات HONOR · بالـ IMEI أو السيريال
Huawei | Honor | Sim Network Unlock Code | NCK only => كود فك شبكة Huawei وHonor · NCK بس
Honor Worldwide FRP Reset Key Remove BY ( S/N ) 100% Success #2 => مفتاح إزالة FRP لأجهزة Honor · عالمي بالسيريال · نسبة نجاح 100% · مصدر 2
TECNO | INFINIX | ITEL MDM Remove 100% Success Direct To Source [Monday… => إزالة MDM لأجهزة TECNO / INFINIX / ITEL · نسبة نجاح 100% · مصدر مباشر
TECNO | INFINIX | ITEL MDM Remove 100% Success Direct To Source Monday To… => إزالة MDM لأجهزة TECNO / INFINIX / ITEL · نسبة نجاح 100% · مصدر مباشر
Realme 172 Region Unlock Code [India] (Without video) => كود فك المنطقة Realme 172 · الهند · من غير فيديو
Realme 172 Region Unlock Code [China] Without video => كود فك المنطقة Realme 172 · الصين · من غير فيديو
Realme 172 Digit Network Unlock Code New Models [ China - not support ]… => كود فك الشبكة Realme 172 رقم · الموديلات الجديدة · الصين مش مدعومة
OPPO NETWORK All Country & Any Models NCK CODE 100% => كود فك شبكة OPPO (NCK) · كل البلاد وكل الموديلات · 100%
Xiaomi Fastboot Token To Get information (IMEI 1/2 + serial No + mi cloud… => بيانات جهاز Xiaomi من Fastboot Token
Xiaomi Find check full information Activation time, country Clean Lost… => فحص Xiaomi كامل · وقت التفعيل والبلد ونضيف ولا مفقود
Xiaomi Check (Find Device Country - Lost or Clean) All Code Supported Few… => فحص Xiaomi · بلد الجهاز ومفقود ولا نضيف · كل الأكواد
Xiaomi Code Convert To Imei Text with check device Clean/lost => تحويل كود Xiaomi لـ IMEI مع فحص نضيف ولا مفقود
Samsung FRP Worldwide (VIP) – IMEI/SN Service | Android 11–14 | Support… => إزالة FRP لأجهزة Samsung · VIP · عالمي بالـ IMEI أو السيريال · Android 11-14
HMAX-Iphone Data Extractor [ 3 Months ] => استخراج بيانات iPhone · 3 شهور
HMAX-Iphone Data Extractor [ 6 Months ] => استخراج بيانات iPhone · 6 شهور
HMAX-Iphone Data Extractor [ 12 Months ] => استخراج بيانات iPhone · 12 شهر
IPAD MAC A5/A5X/A6X Code - 24h warranty [ SERIAL + WIFI + BT ] [ iPad 2 3… => كود iPad MAC لمعالج A5 / A5X / A6X · سيريال وWiFi وبلوتوث · ضمان 24 ساعة
iPad BT, Wifi, SN - iPad Air 2, iPad Pro 10.5-inch, iPad Pro 12.9-inch… => سيريال وWiFi وبلوتوث · iPad Air 2 / Pro 10.5 / Pro 12.9 الجيل التاني
IPAD MAC - 24h warranty SERIAL + WIFI + BT iPad 10.5 /iPad 9.7/iPad 12.9… => سيريال وWiFi وبلوتوث · iPad 10.5 / 9.7 / 12.9 · ضمان 24 ساعة
IPAD MAC A8 A8,A9,A10,A8X,A9X,A10X - 24h warranty [ SERIAL + WIFI + BT ]… => سيريال وWiFi وبلوتوث · iPad بمعالج A8 / A9 / A10 / A8X / A9X / A10X · ضمان 24 ساعة
IPAD A7 A7X DUAL MAC 24h No warranty SERIAL + WIFI + BT iPad Mini 2 /… => سيريال وWiFi وبلوتوث (DUAL MAC) · iPad بمعالج A7 / A7X · من غير ضمان
ACTIVE BY TOOL iPad BT, Wifi, SN - iPad Mini4, iPad 6, iPad 7, iPad 5,… => تفعيل بالأداة · سيريال وWiFi وبلوتوث · iPad Mini 4 / 5 / 6 / 7 / Air 2 / Pro
Advanced Form Builder and Manager Script => سكريبت إنشاء وإدارة النماذج
Academy Learning Management System Script => سكريبت إدارة أكاديمية تعليمية
School Management System Script => سكريبت إدارة مدرسة
Multiple Restaurant System Script => سكريبت إدارة أكتر من مطعم
Questions & Answers Social Network Platform… => سكريبت منصة أسئلة وإجابات
Hospital Management System Script => سكريبت إدارة مستشفى
Gym Management System Script => سكريبت إدارة جيم
eCommerce CMS Script => سكريبت متجر إلكتروني
Powerful Open Source CRM Script => سكريبت CRM لإدارة العملاء · مفتوح المصدر
Email Marketing Application Script => سكريبت تسويق بالإيميل
he Ultimate HRM Script => سكريبت HRM لإدارة الموظفين
Food delivery Multiple Restaurants Script => سكريبت توصيل أكل لأكتر من مطعم
WhatsApp Food SaaS WhatsApp Ordering Script => سكريبت طلب الأكل بالواتساب · SaaS
Social Network Platform Script => سكريبت شبكة اجتماعية
PayMoney Secure Online Payment Gateway Script => سكريبت بوابة دفع أونلاين · PayMoney
Live Chat Connect all your chate in one place… => سكريبت محادثات يجمع كل شاتاتك في مكان واحد
Office 2016 Pro Plus Activate Online Warrany… => Office 2016 Pro Plus · تفعيل أونلاين · ضمان 12 ساعة بس
Office 2019 Pro Plus Activate Online Warrany… => Office 2019 Pro Plus · تفعيل أونلاين · ضمان 12 ساعة بس
Office 2021 Pro Plus Activate Online Warrany… => Office 2021 Pro Plus · تفعيل أونلاين · ضمان 12 ساعة بس
Office 2019 Pro Plus ONLINE => Office 2019 Pro Plus · تفعيل أونلاين
Office 2021 Pro Plus 32/64 Bits ONLINE => Office 2021 Pro Plus · 32/64 بت · تفعيل أونلاين
Office 2019 Pro Plus 32/64 Bits BIND => Office 2019 Pro Plus · 32/64 بت · مربوط بالحساب
Office 2021 Pro Plus 32/64 Bits BIND => Office 2021 Pro Plus · 32/64 بت · مربوط بالحساب
Office 365 Office 2024 Pro Plus Ready Account… => Office 365 / Office 2024 Pro Plus · حساب جاهز أونلاين
Office 2024 Pro Plus Home Or Business Key => Office 2024 Pro Plus · مفتاح Home أو Business
Office 2016 HB Bind Mac => Office 2016 Home & Business · Mac · مربوط بالحساب
Office 2019 HB Bind Mac => Office 2019 Home & Business · Mac · مربوط بالحساب
Office 2021 HB Bind Mac => Office 2021 Home & Business · Mac · مربوط بالحساب
Office 365 = PC ANDROID MAC IPHONE => Office 365 · كمبيوتر وأندرويد وMac وiPhone
Office 365 And Gift Onedrive Outlook… => Office 365 · ومعاه OneDrive وOutlook وبرامج تانية هدية
Windows 11 Pro or Enterprise 32/64 Bits Offer… => Windows 11 Pro أو Enterprise · 32/64 بت · عرض
Windows 10 11 Convert From Home To Pro => Windows 10/11 · تحويل من Home لـ Pro
Windows 11 Pro & Office 365 => Windows 11 Pro مع Office 365
Windows 11 Pro & Office 2021 => Windows 11 Pro مع Office 2021
Windows 11 Home Edition => Windows 11 Home
Windows 10/11 Professional 1 Key ONLY => Windows 10/11 Pro · مفتاح واحد
Windows 10/11 Professional 20 1 Key ONLY => Windows 10/11 Pro · مفتاح واحد
Windows 10 Pro or Enterprise => Windows 10 Pro أو Enterprise
Windows 10/11 Professional OEM Key => Windows 10/11 Pro · مفتاح OEM
Windows 10/11 Pro or Enterprise Office… => Windows 10/11 Pro أو Enterprise مع Office 2021-2022 Pro Plus
Windows 10 Office 365 1 PC => Windows 10 مع Office 365
Microsoft Windows Server 2016 Standard Key => مفتاح Windows Server 2016 Standard
Microsoft Windows Server 2019 Standard Key => مفتاح Windows Server 2019 Standard
Microsoft Windows Server 2022 Standard Key => مفتاح Windows Server 2022 Standard
Microsoft Windows server 2012 with R2… => مفتاح Windows Server 2012 R2 Standard
Windows Server 2025/2022/2019/2016/2012… => Windows Server 2025 / 2022 / 2019 / 2016 / 2012 · Standard أو Datacenter
Kaspersky Internet Security & Promo => Kaspersky Internet Security · عرض
Kaspersky Internet Security MAC & 1 Deivce => Kaspersky Internet Security · Mac · جهاز واحد
NordVPN PREMIUM UNLIMITED => NordVPN Premium · غير محدود
Surfshark VPN Global => Surfshark VPN · عالمي
Wireguard VPN USA Unlimited => Wireguard VPN أمريكا · غير محدود
Avast Secureline Vpn Code => كود Avast Secureline VPN
CapCut Pro Random Account/Email, Private All… => CapCut Pro · حساب عشوائي خاص بيك · كل البلاد
CapCut pro Ready Account => CapCut Pro · حساب جاهز
Internet Download Manager IDM => Internet Download Manager
Internet Download Manger IDM Acitvation => تفعيل Internet Download Manager
Adobe Creative Cloud Subscription NO WARRNATY… => اشتراك Adobe Creative Cloud · من غير ضمان
ChatGPT Subscription Plus => اشتراك ChatGPT Plus
Gemini Plus AI Subscription 400 TB Mail => اشتراك Gemini Plus AI · مساحة 400 TB على الإيميل
Telegram Premium => Telegram Premium
Full Private Account No Sharing 4K => حساب كامل خاص بيك · من غير مشاركة · 4K
disney plus 1 Months 1 Device => Disney+ · شهر · جهاز واحد
Yango 1 Months 1 Device => Yango · شهر · جهاز واحد
Premium 1 User => Premium · مستخدم واحد
TOD HD 1 User => TOD HD · مستخدم واحد
Vip 1Mounth All Country VIP account => حساب VIP · شهر · كل البلاد
Vip 3 Mounth All Country VIP account => حساب VIP · 3 شهور · كل البلاد
Vip 12 Mounth All Country VIP account => حساب VIP · 12 شهر · كل البلاد
PREMIUM 4K 1 MOUTH => Premium 4K · شهر
PREMIUM 4K 3 MOUNTH => Premium 4K · 3 شهور
HalabTech Support Only => HalabTech · دعم فني بس
Support HALABTECH Team => دعم فريق HALABTECH
HALABTECH Copper SUPPORT => HALABTECH Copper · دعم فني
HALABTECH Bronze SUPPORT => HALABTECH Bronze · دعم فني
HALABTECH Sliver BLOG SUPPORT FACEBOOK GROUP => HALABTECH Silver · المدونة والدعم وجروب فيسبوك
HALABTECH Gold BLOG SUPPORT FACEBOOK GROUP => HALABTECH Gold · المدونة والدعم وجروب فيسبوك
HALABTECH Platinum BLOG SUPPORT FACEBOOK GROUP => HALABTECH Platinum · المدونة والدعم وجروب فيسبوك
HALABTECH Super Platinum BLOG SUPPORT… => HALABTECH Super Platinum · المدونة والدعم وجروب فيسبوك
HALABTECH Ultra Platinum BLOG SUPPORT… => HALABTECH Ultra Platinum · المدونة والدعم وجروب فيسبوك
HALABTECH Upgrade From Gold To 12 Months… => HALABTECH · ترقية من Gold 6 شهور لـ Platinum سنة
HALABTECH Upgrade From Sliver To 12 Months… => HALABTECH · ترقية من Silver 3 شهور لـ Platinum سنة
Smart ArabUnlock Download Files Only => ArabUnlock Smart · تحميل ملفات بس
Gold ArabUnlock Download Files Only => ArabUnlock Gold · تحميل ملفات بس
Pro ArabUnlock Articles Solutions => ArabUnlock Pro · مقالات وحلول
Ultra ArabUnlock 2 Months Gift Articles… => ArabUnlock Ultra · مقالات وحلول · شهرين هدية
Filewale.com Filewale Firmware Request => طلب فيرموير من Filewale.com
All Firmware Site File Password Only => باسورد ملف الفيرموير بس · كل المواقع
Unblock Infinity/CM2/Best Dongle |case of network|remote|usb sharing => فك حظر دونجل Infinity / CM2 / Best · بسبب الشبكة أو الريموت أو مشاركة USB
Unblock Infinity/CM2/Best Dongle |case of other usage rules violation => فك حظر دونجل Infinity / CM2 / Best · بسبب مخالفة شروط الاستخدام
Samsung SM software Infinity CDMA => برنامج Samsung SM لدونجل Infinity CDMA
Language Pack Editor software… => برنامج Language Pack Editor لـ Infinity-Box/Dongle
Data Explorer software Infinity any dongle… => برنامج Data Explorer لأي دونجل Infinity
Active BEST Infinity BB5 Easy Toolsoftware… => تفعيل برنامج BB5 Easy Service من دونجل CM2
Content Extractor software Infinity-Box/Dongle => برنامج Content Extractor لـ Infinity-Box/Dongle
Content Extractor software Infinity BEST => برنامج Content Extractor لـ Infinity BEST
BB5 Easy BEST software Infinity CDMA => برنامج BB5 Easy BEST لـ Infinity CDMA
BB5 Easy BEST software Infinity-Box/Dongle => برنامج BB5 Easy BEST لـ Infinity-Box/Dongle
CM2 software Infinity BEST or Infinity CDMA… => برنامج CM2 لدونجل Infinity BEST أو Infinity CDMA
UMTv2 Online - No Need Dongle => UMTv2 أونلاين · من غير دونجل
Emmc ISP HST Ultimate Without Hardware need… => Emmc ISP / HST Ultimate · من غير هاردوير
MI Xiaomi Pack 1 Pack = => باقة MI Xiaomi
Ultimate NCK Huawei unlimited NCK AVB UMT => Ultimate NCK Huawei · NCK / AVB غير محدود
Add To Dongle => إضافة على الدونجل
unlimited => استخدام غير محدود
Unlocker HCU dongle => دونجل HCU Unlocker
Active HCU Dc Phoenix On CM2 Infinity Box… => تفعيل HCU وDC Phoenix على CM2 / Infinity Box / Infinity Dongle
Active HCU Dc Phoenix On Dc-unlocker Dc… => تفعيل HCU وDC Phoenix على DC-Unlocker
Active HCU Dc Phoenix On Infinity Box/Dongle => تفعيل HCU وDC Phoenix على Infinity Box/Dongle
Premium Account => حساب Premium
Extend Renew Without Extra Package Pro => تمديد من غير باقة Pro الإضافية
Extend Renew => تمديد
Dongle Users => لأصحاب الدونجل
Dongle => دونجل
Dongle New Version => الدونجل · النسخة الجديدة
Box/Dongle => للبوكس أو الدونجل
Box Medusa FRP => بوكس Medusa · FRP
Box Medusa LG => بوكس Medusa · LG
Box Medusa Huawei => بوكس Medusa · Huawei
Box Huawei Dongle => بوكس أو دونجل Huawei
Box Samsung => بوكس Samsung
Samsung Medusa PRO Medusa Box => بوكس Medusa PRO · Samsung
New Samsung Dongle => دونجل Samsung جديد
Octoplus FRP Tool 1 Year Activation Renew for Box / Dongle => تجديد تفعيل Octoplus FRP Tool سنة · للبوكس أو الدونجل
with 100 Octoplus Server => مع 100 كريديت Octoplus Server
Samsung Code Reader MIN => قراءة أكواد Samsung
Samsung Code Reader transfer to MIN => قراءة أكواد Samsung
TMO SPR Special MTK Account => حساب خاص TMO / SPR · MTK
TMO SPR Special Account => حساب خاص TMO / SPR
Black Screen Security Plugin & Bootloader => الشاشة السودا وSecurity Plugin وBootloader
Black Screen Remote => الشاشة السودا عن بُعد
USB Port Sharing — Without VPN => مشاركة منفذ USB · من غير VPN
Alcatel Micro Box => Micro-Box · Alcatel
HTC Micro Box => Micro-Box · HTC
BlackBerry MEP0 Unlimited => BlackBerry MEP0 · غير محدود
year support renew Infinity/Magma => تجديد الدعم سنة · Infinity / Magma
years support renew => تجديد الدعم سنتين
software Infinity Box Dongle => برنامج Micro-Box لـ Infinity Box / Dongle
Convert SL-BOX to Micro-Box Basic Pack => تحويل SL-BOX لـ Micro-Box · باقة Basic
Convert SL-BOX to Micro-Box Full Pack => تحويل SL-BOX لـ Micro-Box · الباقة الكاملة
VIVO XIAOMI TECNO INFINIX ITEL REALME OPPO… => VIVO / XIAOMI / TECNO / INFINIX / ITEL / REALME / OPPO
iPro Auth Bypass iCloud MDM FMI OFF Repair CFG => iPro Auth · تخطي iCloud وMDM وFMI OFF وإصلاح CFG
BMT-USB Redirector Technician Edition => BMT-USB Redirector · نسخة الفنيين
Btmmultitool BMT PRO Unlimited Operation => BMT PRO · عمليات غير محدودة
LG Module => موديول LG
Package => باقة كاملة
Pack => باقة
Renew Users => تجديد للمستخدم الحالي
Renew => تجديد
Renewel => تجديد
UAT Renew => تجديد UAT
UAT Renewel => تجديد UAT
New => جديد
Transfer to =>
Use =>
By =>
Too => Phoenix Service Tool
Moto infinix techno => Moto / Infinix / Tecno
Wallet => محفظة
Add-on Messenger Notification telegram => إضافة إشعارات تليجرام
Professional Package Monthly => باقة Professional شهرية
New Unlock Web Script => سكريبت موقع أنلوك جديد
Wholesale Server انشاء سيرفر خاص بك => سيرفر جملة خاص بيك
Online JCID Intelligent Drawing => JCID أونلاين · رسومات ذكية
JCID Intelligent Maintenance Diagram => JCID · مخططات صيانة ذكية
JCID WatchTools Software 200 points one card => JCID WatchTools · كارت 200 نقطة
Schematics By ESTECH => مخططات ESTECH
Schematics 1 User By ESTECH => مخططات ESTECH · مستخدم واحد
Schematics 2 Users By ESTECH => مخططات ESTECH · مستخدمين
OTP Auth Xiaomi Qc Auth Key => OTP Auth · مفتاح Xiaomi QC
OTP Auth Realme Realme O+ Supported => OTP Auth Realme · بيدعم Realme O+
Otp Realme O+ support auto 24x7 Online => OTP Realme O+ · أوتوماتيك 24 ساعة
Samsung Pro Update => تحديث Samsung Pro
Active LG Z3X Easy Jtag Easy Jtag Plus Box => تفعيل LG لـ Z3X / Easy Jtag / Easy Jtag Plus
Emmc file manager Easy jtag Plus Users EFM => Emmc File Manager (EFM) لأصحاب Easy Jtag Plus
Active Z3X SAMSUNG Pro Easy Jtag Easy Jtag… => تفعيل Z3X Samsung Pro لـ Easy Jtag / Easy Jtag Plus
Beta Versions Easy jtag Plus Users => النسخ التجريبية لأصحاب Easy Jtag Plus
Hardware => هاردوير
Hardware Renew Only => هاردوير · تجديد بس
II Artemis2.vip => Artemis II · Artemis2.vip
Reset PC Count => تصفير عدد الأجهزة
BETA => نسخة تجريبية
Solutions Business Whatsapp Support => حلول Business · دعم واتساب
Mobile Sea MST 10 CR => Mobile Sea MST · 10 كريديت
Standard Edition => نسخة Standard
Standard => نسخة Standard
Package RootMagisk.com Root Site => باقة موقع RootMagisk.com
EMMC-UFS https // .emmc-ufs.com => EMMC-UFS · emmc-ufs.com
MultiTool Moto FRP-UBL-PayJoy No Need Fix… => MultiTool · Moto FRP / UBL / PayJoy من غير كريديت
MultiTool Fix Yape, Bypass, KG Lock DNS… => MultiTool · إصلاح Yape والتخطي وقفل KG وDNS
CPT Pro Xiaomi Auto CPID => CPT Pro Xiaomi · CPID أوتوماتيك
CPT Pro Xiaomi Package Unlimited Operation => CPT Pro · باقة Xiaomi · عمليات غير محدودة
Unlock => رخصة Unlock
V.6 MI FRP FDL 1 PHONE => V.6 MI FRP / FDL · موبايل واحد
V.7 FLASH FRP FDL UBL Registration AUTO => V.7 FLASH / FRP / FDL / UBL · تسجيل أوتوماتيك
Function => الوظائف
24-7 FRP ACCOUNT => حساب FRP 24-7
bitmap and schematic support => دعم Bitmap ومخططات
Bahubali Power Realme & Xiaomi Frp & Flash => Bahubali Power · Realme وXiaomi · FRP وفلاش
Jobs Your Server DHRU 10 Seconds Speed => Cron Jobs لسيرفر DHRU · كل 10 ثواني
SUBSCRIBE => اشتراك
KG MDM IT Admin UltraViewer => KG / MDM / IT Admin · عن طريق UltraViewer
KG MDM IT Admin => KG / MDM / IT Admin
Only Activated => للأداة المتفعّلة بس
DT PRO TOOL ACTIVATION => تفعيل DT Pro Tool
FFT REALME OTP 1 Click FRP Unlock & MTK+QC… => FFT Realme OTP · فك FRP بضغطة واحدة · MTK وQC
Samsung LG Alcatel TINNO ...etc => Samsung / LG / Alcatel / TINNO وغيرهم
Samsung LG+ Motorola Alcatel TINNO Google => Samsung / LG / Motorola / Alcatel / TINNO / Google
Samsung LG Alcatel TINNO Google Moto unlock… => Samsung / LG / Alcatel / TINNO / Google / Moto
Samsung LG XIAOMI Alcatel TINNO Google Vivo… => Samsung / LG / XIAOMI / Alcatel / TINNO / Google / Vivo
Coolpad,LG,Motorola,OnePlus,Samsung,ZTE… => Coolpad / LG / Motorola / OnePlus / Samsung / ZTE
GCPro Black Screen ultra viewer => GCPro · الشاشة السودا عن طريق UltraViewer
The GuerraTool Motorola Factory Enable, MDM… => Motorola · Factory Enable / MDM / FRP
Support Samsung LG & Kyocera => بيدعم Samsung وLG وKyocera
KingUnlock.Net Transfer to => KingUnlock.Net
iNfinity Laelo Samsung Unlock => Infinity Laelo · فك Samsung
Assistant Software Code => كود برنامج MaAnt Assistant
MI-Byass MI Byass XIAOMI & LG & MOTO & Oppo &… => XIAOMI / LG / MOTO / Oppo / Realme / Vivo
Any XIAOMI & LG & MOTO & Oppo & Realme & Vivo… => XIAOMI / LG / MOTO / Oppo / Realme / Vivo
Activatoin => تفعيل
PandaX MDM Maker Pro Renew => تجديد PandaX MDM Maker Pro
Panda MDM Maker Pro PROMO 3 Months FREE!!! => Panda MDM Maker Pro · عرض: 3 شهور هدية
Code 1 User => كود لمستخدم واحد
New Code => كود جديد
Re-new Code => كود تجديد
Xiaomi Enter EDL 9008 Fastboot to EDL Token => دخول Xiaomi على EDL 9008 من Fastboot · Token
Pro Xiaomi Enter EDL 9008 Fastboot to EDL… => دخول Xiaomi على EDL 9008 من Fastboot · Token
Xiaomi FRP Reset FRP Token => إزالة FRP لأجهزة Xiaomi · Token
Pro Xiaomi FRP Reset FRP Token => إزالة FRP لأجهزة Xiaomi · Token
Sim-Unlocker Pro The Cheapest Samsung Unlock => Sim-Unlocker Pro · أرخص فك لأجهزة Samsung
MDM Facotry Enable MDM, Frp, Unlock => MDM / Factory Enable / FRP / Unlock
Unlock LG and Samsung => فك LG وSamsung
Xiaomi/OnePlus/Realme => Xiaomi / OnePlus / Realme
Anonymouse Anynymouse Anonymous… => AUTH / FRP / FLASH
Google Play USA حساب آمريكي لمتجر جوجل بلاي => حساب Google Play أمريكي
1 Account => حساب واحد
Qualcomm And Mediatek v5 v6 All Operation… => Qualcomm وMediaTek v5 / v6 · كل العمليات
ERT OTP => ERT OTP
Active 1-3-12 => تفعيل رخصة 1-3-12
WUXİNJİ FCL ACTİVATİON Global => تفعيل WUXINJI FCL · عالمي
Flash EFS Mi Cloud FDL FRP Only => Flash / EFS / Mi Cloud / FDL / FRP بس
Flash EFS RESET FRP FDL Only => Flash / EFS / FRP / FDL بس
Xiaomi Repair QC/ MTK/ FDL FRP EFS => إصلاح Xiaomi · QC / MTK / FDL / FRP / EFS
OPPO Realme OnePlus Support => بيدعم OPPO وRealme وOnePlus
Auth Qualcomm And Mediatek v5 v6 Fastboot To… => Auth · Qualcomm وMediaTek v5 / v6 · من Fastboot لـ EDL
Qualcomm and MediaTek v5/v6 Fastboot to EDL,… => Qualcomm وMediaTek v5 / v6 · من Fastboot لـ EDL
Bypass KG Samsung APP Code ANY ORDER => كود تخطي KG لأجهزة Samsung · من غير استرجاع
PRO OTP CODE => كود PRO OTP
ACTIVE MD-NEXT V2.0.3 => تفعيل MD-NEXT V2.0.3
ACTIVE UFED V7.71 => تفعيل UFED V7.71
Flashing Reset Frp Format Auth Account… => فلاش وإزالة FRP وفورمات · حساب Auth ليك
Meow Realme Flashing Reset Frp Format Auth… => فلاش وإزالة FRP وفورمات · حساب Auth ليك
مسلة 1 Mobile => مسلة · موبايل واحد
Code kg.mgunlocker.com => كود · kg.mgunlocker.com
MWorker- Unlock FRP => MWorker · فك FRP
Moto-Key MWorker- Unlock FRP INSANT => Moto-Key MWorker · فك FRP فوري
All FRP EDL FLASH => كل عمليات FRP / EDL / FLASH
accounts => حساب
Transfer Xiaomi FRP => تحويل لحساب · Xiaomi FRP
Unlock Sim Need Subscription => فك الشبكة · لازم يكون عندك اشتراك
MTK QC OTP FRP Reset Pin => MTK / QC · OTP / FRP / Reset Pin
flashing => فلاش
Mobile => موبايل
Sampro SamFirmTool A.i.O LiftTime => SamFirmTool A.i.O · مدى الحياة
Xiaomi Flash and FRP => فلاش وFRP لأجهزة Xiaomi
Tunlock Samsung LG Kyocera Direct unlock => فك مباشر · Samsung / LG / Kyocera
QC/ MTK/ FDL FRP EFS Reset All Operation… => QC / MTK / FDL / FRP / EFS · كل العمليات
2 USB devices YOU NEED Static IP Address… => جهازين USB · لازم يكون عندك Static IP
FRP FLASH EDL OFFER => FRP / FLASH / EDL · عرض
XFP XIAOMI FLASHER PRO AUTH, FRP, FASTBOOT TO… => XFP · AUTH / FRP / FASTBOOT TO EDL
intelligent Drawing Schematic Bitmap => رسومات ذكية ومخططات Bitmap
Online Account => حساب أونلاين
PUBG Vietnam 280+ 28 UC Or 280+120 First Promo => 280+28 شدة · أو 280+120 في عرض أول شحن
520+52 Free Fire Diamond [ Redeem Code ] => 520+52 جوهرة · كود شحن
Free Fire 583 Diamonds (530 + 52 Bonus) – [By ID] => 583 جوهرة (منهم 52 هدية) · شحن بالـ ID
Minecraft Java Edition PC CD Key => مفتاح Minecraft Java Edition للكمبيوتر
Minecraft (PC/Mac) - Java Edition => Minecraft Java Edition · كمبيوتر وMac
Google play (DE Euro) Rang 1-500 Euro => كارت Google Play ألمانيا · من 1 لـ 500 يورو
Google play US - United States - USD - From: 5$ - To: 200$ => كارت Google Play أمريكا · من 5 لـ 200 دولار
iTunes 2 GBP => كارت Google Play / iTunes بريطانيا · 2 إسترليني
Playstation Store 50 => كارت PlayStation أمريكا · 50 دولار
`;
const NOTES=`
Questions & Answers Social Network Platform [Script] =>
Live Chat Connect all your chate in one place (WhatsApp, Messenger, Telegram, WeChat And Others) [Script] => واتساب وماسنجر وتليجرام وWeChat وغيرهم
Office 2016 Pro Plus Activate Online 5PCS (Warrany 12 Hours only) (ONLINE) =>
Office 2019 Pro Plus Activate Online 5PCS (Warrany 12 Hours only) (ONLINE) =>
Office 2021 Pro Plus Activate Online 5PCS (Warrany 12 Hours only) (ONLINE) =>
Office 365 Office 2024 Pro Plus [Ready Account] Online =>
HALABTECH (Upgrade From 6 Months Gold To 12 Months Platinum) [BLOG + SUPPORT + FACEBOOK GROUP] => المدونة والدعم وجروب فيسبوك
HALABTECH (Upgrade From 3 Months Sliver To 12 Months Platinum) [BLOG + SUPPORT + FACEBOOK GROUP] => المدونة والدعم وجروب فيسبوك
HALABTECH (Super Platinum 12 Months) [BLOG + SUPPORT + FACEBOOK GROUP] =>
HALABTECH (Ultra Platinum 12 Months) [BLOG + SUPPORT + FACEBOOK GROUP] =>
Infinity Language Pack Editor software activation for Infinity-Box/Dongle =>
Infinity Data Explorer software activation for Infinity (any dongle type) =>
Active [BEST] Infinity BB5 Easy Service Toolsoftware activation From (CM2 Dongle) =>
Infinity [CM2] software activation for Infinity BEST or Infinity CDMA Dongle {1 year Infinity [CM2] support included} => معاه دعم Infinity CM2 سنة
UMT Emmc ISP Tool Activation / HST Ultimate Activation - Without Hardware (need umt 1 year actiavtion working) => لازم يكون عندك تفعيل UMT سنة شغال
(Active HCU + Dc Phoenix) 15 Years On CM2 / Infinity Box / Infinity Dongle =>
(Active HCU + Dc Phoenix) 15 Years On Dc-unlocker Dc Unlocker =>
Windows 11 Pro or Enterprise 32/64 Bits (Offer عرض) =>
AMT Android Multi Tool (VIVO - XIAOMI - TECNO - INFINIX - ITEL - REALME - OPPO - KARBONN) [FRP - DEMO - FLASH - FDL - FACTORY RESET] => وKARBONN كمان · FRP / DEMO / FLASH / FDL وفورمات المصنع
IPAD MAC A5/A5X/A6X Code - 24h warranty [ SERIAL + WIFI + BT ] [ iPad 2 3 4, iPad Mini 1 A1395 A1396 A1397 A1432 A1454 A1455 A1403 A1416 A1430 A1458 A1460 A1484 1459 ONLY] => iPad 2 / 3 / 4 وiPad Mini 1 بس · A1395 / A1396 / A1397 / A1432 / A1454 / A1455 / A1403 / A1416 / A1430 / A1458 / A1460 / A1484 / 1459
iPad BT, Wifi, SN - iPad Air 2, iPad Pro 10.5-inch, iPad Pro 12.9-inch 2nd gen | 24 Hours Warranty | (100% ACTIVE ) ( Reply TEXT ) SUPPORT ALL IOS ( NOT SUPPORT IPAD 7, IPAD 6 ) => ضمان 24 ساعة · تفعيل 100% · كل إصدارات iOS · iPad 6 وiPad 7 مش مدعومين
IPAD MAC - 24h warranty SERIAL + WIFI + BT iPad 10.5 /iPad 9.7/iPad 12.9 1 Gen 2 Gen/Air 2/iPad Pro 10.5/iPad Pro 12.9/ Supported iPad 6, 7 Not supported => iPad 12.9 الجيل الأول والتاني وAir 2 وPro 10.5 · iPad 6 وiPad 7 مش مدعومين
IPAD MAC A8 A8,A9,A10,A8X,A9X,A10X - 24h warranty [ SERIAL + WIFI + BT ] [ A1701, A1709, A1566, A1567] [ iPad gen 5 (2017) and iPad mini 4 and ipad 6 and ipad 7 Not supported ] => A1701 / A1709 / A1566 / A1567 · iPad 5 (2017) وMini 4 وiPad 6 وiPad 7 مش مدعومين
IPAD A7 A7X DUAL MAC 24h No warranty SERIAL + WIFI + BT iPad Mini 2 / Mini 3 / Air 1 / Air 2 / Pro 12.9 Gen 1 ONLY SUPPORTED IPAD 6 AND 7 AND 5 NOT SUPPORTED => iPad Mini 2 / Mini 3 / Air 1 / Air 2 / Pro 12.9 الجيل الأول بس · iPad 5 و6 و7 مش مدعومين
ACTIVE BY TOOL iPad BT, Wifi, SN - iPad Mini4, iPad 6, iPad 7, iPad 5, iPad Air 2, iPad Pro 10.5-inch, iPad Pro 12.9-inch 2nd gen, Mini 4 | (100% ACTIVE By Tool ) => iPad Pro 10.5 وPro 12.9 الجيل التاني · تفعيل 100% بالأداة
Microsoft Windows server 2012 with R2 Standard License Key – 1 PC Life Time => كمبيوتر واحد · مدى الحياة
Ultra ArabUnlock 1 Year + 2 Months Gift Articles + Solutions =>
Windows 10/11 Pro or Enterprise + Office 2021-2022 Pro Plus 32/64 Bits (Warranty 12 Hours Only) => 32/64 بت · ضمان 12 ساعة بس
Active Z3X SAMSUNG Pro For Easy Jtag / Easy Jtag Plus Box =>
Office 365 [1 PC] And Gift (Onedrive + Outlook + Meet/Teams + Onedrive + Azure + Keep + Apps Script + Cloud Search + Jamboard/Yammer + Send Email with SMTP) => OneDrive / Outlook / Meet / Teams / Azure / Keep / Apps Script / Cloud Search / Jamboard / Yammer وإرسال إيميلات بـ SMTP
Realme 172 Digit Network Unlock Code New Models [ China - not support ] No Video Needed [ Saturday & Sunday OFF ] Fast => مش محتاج فيديو · سريع · السبت والحد إجازة
Windows Server 2025/2022/2019/2016/2012 Standard/Datacener =>
Xiaomi Fastboot Token To Get information (IMEI 1/2 + serial No + mi cloud on/off status + Product) => IMEI 1/2 والسيريال وحالة Mi Cloud والموديل
Xiaomi Find check full information Activation time, country Clean Lost [NEW LOCK CODE SUPPORTED ] - LOST, WRONG SLOW => بيدعم كود القفل الجديد · الرد بطيء لو الجهاز مفقود أو الكود غلط
Xiaomi Check (Find Device Country - Lost or Clean) All Code Supported Few minute to hours => من دقايق لساعات
Apple GSX Check Case History & FULL Sold By info & Replacement [ Text Check ] IMEI / Serial No [Promo] => الرد نص · بالـ IMEI أو السيريال · عرض
ArepaTool MultiTool Moto FRP-UBL-PayJoy (No Need Credits), Fix Yape, Bypass, KG Lock , DNS Unlimited And More (3 Months) => إصلاح Yape والتخطي وقفل KG وDNS غير محدود وأكتر
ArepaTool MultiTool Moto FRP-UBL-PayJoy (No Need Credits), Fix Yape, Bypass, KG Lock , DNS Unlimited And More (6 Months) => إصلاح Yape والتخطي وقفل KG وDNS غير محدود وأكتر
ArepaTool MultiTool Fix Yape, Bypass, KG Lock , DNS Unlimited And More (1 Years) => غير محدود وأكتر
CapCut Pro 1 Months - Random Account/Email, Private All Countries =>
CapCut Pro 12 Months - Random Account/Email, Private All Countries =>
Rd Power Tool Activation [RD Power LG] + [Stool] (Support for LG, Stool cell phones) + Gift 10 Credits => بيدعم موبايلات LG وStool · معاه 10 كريديت هدية
Rd Power Tool Activation [RDPowerPlus] + [Stool] (Support for ZTE, Coolpad, Kyocera, Samsung, Pixel, Stool cell phones) + Gift 10 Credits => بيدعم ZTE / Coolpad / Kyocera / Samsung / Pixel / Stool · معاه 10 كريديت هدية
FFT REALME OTP (1 Click FRP Unlock & MTK+QC / Support ) =>
General Unlocker Pro [ Samsung + LG + Alcatel + TINNO + Google + Moto ] unlock / repair / Frp / change css /bypass T-token - Credits for new user => فك شبكة وإصلاح وFRP وتغيير CSC وتخطي T-Token
General Unlocker Pro [ Samsung + LG + Alcatel + TINNO + Google + Moto] unlock / repair / frp - Credits for Existing user => فك شبكة وإصلاح وFRP
The GuerraTool Motorola [ Factory Enable, MDM ,FRP , UNLOCK, READ NCK ] - NEW USER => وفك الشبكة وقراءة NCK
The GuerraTool Motorola [Factory Enable, MDM ,FRP , UNLOCK, READ NCK ] - EXISTING USER => وفك الشبكة وقراءة NCK
TECNO | INFINIX | ITEL MDM Remove 100% Success Direct To Source [Monday To Friday] ❎ [12 to 24 Hours] => من الاتنين للجمعة · من 12 لـ 24 ساعة
TECNO | INFINIX | ITEL MDM Remove 100% Success Direct To Source Monday To Friday - TO FEW HOUR => من الاتنين للجمعة · خلال ساعات
MEGA-Unlocker [ Samsung + LG + Alcatel + TINNO + Google + Moto ] unlock / repair / Frp / change css /bypass T-token - Credits for old user => Samsung / LG / Alcatel / TINNO / Google / Moto · فك شبكة وإصلاح وFRP وتغيير CSC وتخطي T-Token
MEGA-Unlocker [ Samsung + LG + Alcatel + TINNO + Google + Moto ] unlock / repair / Frp / change css /bypass T-token - Credits for new user => Samsung / LG / Alcatel / TINNO / Google / Moto · فك شبكة وإصلاح وFRP وتغيير CSC وتخطي T-Token
MI-Byass MI Byass Tool Credit [XIAOMI & LG & MOTO & Oppo & Realme & Vivo] (New User) =>
Mi-Bypass MI Bypass Tool Any Credit [XIAOMI & LG & MOTO & Oppo & Realme & Vivo] (Old and existing User) =>
S-Tool Pro (Xiaomi Enter EDL 9008) - Fastboot to EDL (Token) =>
Tira unlocker [ Samsung + LG + XIAOMI + Alcatel + TINNO + Google + Vivo + Realme + MOTO ] unlock / repair / Frp / change css /bypass T-token Credits for Existing use => وRealme / MOTO كمان · فك شبكة وإصلاح وFRP وتغيير CSC وتخطي T-Token
Tira unlocker [ Samsung + LG + XIAOMI + Alcatel + TINNO + Google + Vivo + Realme + MOTO ] unlock / repair / Frp / change css /bypass T-token Credits for new user => وRealme / MOTO كمان · فك شبكة وإصلاح وFRP وتغيير CSC وتخطي T-Token
Adobe Creative Cloud Subscription (1 Months NO WARRNATY) - Includes Photoshop, Illustrator, InDesign, Premiere Pro, After Effects, Lightroom, XD, Acrobat Pro, Dreamweaver, Animate, Audition, Character Animator, and More => فيه Photoshop / Illustrator / InDesign / Premiere Pro / After Effects / Lightroom / XD / Acrobat Pro / Dreamweaver / Animate / Audition / Character Animator وأكتر
Anonymouse Anynymouse Anonymous xiaomiauth.org Tool EXISTING USER (AUTH - FRP - FLASH) => xiaomiauth.org
Demir Auth Tool Qualcomm And Mediatek v5 v6 All Operation Support [Existing User] =>
HXRU Auth Tool Qualcomm And Mediatek v5 v6 Fastboot To EDL , FRP , EFS Reset All Operation Support [Old User] SOURC #1 => وFRP وEFS Reset وكل العمليات · مصدر 1
KEY-Tool [ Coolpad,LG,Motorola,OnePlus,Samsung,ZTE ] Direct UnLock/Read Code/Change CSC - Credits for Existing user => فك مباشر وقراءة الكود وتغيير CSC
Meow Tool Realme (Flashing + Reset Frp + Format) Auth Account Account For You [RealMe Login Tool OTP (Realme Rcsm Flashing)] ( any issue) => RealMe Login Tool OTP · Realme Rcsm Flashing
Samsung FRP Worldwide (VIP) – IMEI/SN Service | Android 11–14 | Support A04s, A06, A11, A12, A13, A14, A15, A22, A23, A24, A32, A33, A34, A52, A52s, A53, S20, S21, Note10, Note10 Plus, Note20, Note20 Ultra => بيدعم A04s, A06, A11, A12, A13, A14, A15, A22, A23, A24, A32, A33, A34, A52, A52s, A53, S20, S21, Note10, Note10 Plus, Note20, Note20 Ultra
TONI PRO TOOL QC/ MTK/ FDL / FRP / EFS Reset All Operation Support [Existing User] =>
UnLocker-Pro [ Coolpad,LG,Motorola,OnePlus,Samsung,ZTE ] Direct UnLock/Read Code/EmToken/FRP - Credits for Existing user => Coolpad / LG / Motorola / OnePlus / Samsung / ZTE · فك مباشر وقراءة الكود وEmToken وFRP
USB Redirector Activation [1 Year 2 USB devices] (YOU NEED Static IP Address) Version 1.9.7 => الإصدار 1.9.7
Xiaomi Best Tool Qualcomm and MediaTek v5/v6 Fastboot to EDL, FRP, EFS Reset, and Full Operation Support [Existing User] => وFRP وEFS Reset وكل العمليات
XFP XIAOMI FLASHER PRO Tool Credit Any Qty (AUTH, FRP, FASTBOOT TO EDL) [Existing Account] => أي كمية
`;
const FIELDS={'CASE ID':'رقم الـ Case','APPLE HINT':'تلميح حساب Apple','AnyDesk ID':'AnyDesk ID','TEAM VIEWER ID':'TeamViewer ID','Check Case & Sold':'نتيجة فحص الـ Case ومباع من فين','Check GSX Case & Sold':'نتيجة فحص GSX (الـ Case ومباع من فين)','CHECK FULL GSX ( SOLD BY +CASE )':'نتيجة فحص GSX كامل (مباع من فين والـ Case)','Customer Email':'إيميل العميل',EMAIL:'الإيميل',FingerPrint:'بصمة الجهاز (Fingerprint)','Full Name':'الاسم بالكامل',HWID:'رقم الكمبيوتر (HWID)','PC HWID':'رقم الكمبيوتر (HWID)',ID:'الـ ID','License Key':'مفتاح الترخيص',Model:'الموديل',NAME:'الاسم',Name:'الاسم','Nami Device':'اسم الجهاز',Number:'الرقم','Operating System':'نظام التشغيل',Plan:'الباقة','Player ID':'الـ ID بتاعك في اللعبة',player_id:'الـ ID بتاعك في اللعبة','Serial No':'السيريال (SN)',Token:'التوكن (Token)',Types:'النوع',USERTYPE:'نوع المستخدم',Username:'اسم المستخدم (Username)','Windows Type':'نوع Windows','Windows Version':'إصدار Windows',card:'الكارت','cpu type':'نوع المعالج','name file':'اسم الملف','2.Box Serial (16 Digit )':'سيريال البوكس (16 رقم)'};
for(let i=1;i<9;i++)FIELDS[i+' CASE ID']=FIELDS[i+'CASE ID']='رقم الـ Case '+i;
const LAND={austria:'النمسا',ireland:'أيرلندا',spain:'إسبانيا',belgium:'بلجيكا',finland:'فنلندا',italy:'إيطاليا',netherlands:'هولندا',france:'فرنسا',germany:'ألمانيا',canada:'كندا','saudi arabia':'السعودية',saudi:'السعودية',turkey:'تركيا',nigeria:'نيجيريا',nigerian:'نيجيريا',rwanda:'رواندا',zambia:'زامبيا',malawi:'مالاوي',kenya:'كينيا',europe:'أوروبا',philippines:'الفلبين',yemen:'اليمن',mozambique:'موزمبيق',indonesia:'إندونيسيا',qatar:'قطر',guatemala:'جواتيمالا',russia:'روسيا',kazakhstan:'كازاخستان',malaysia:'ماليزيا',iraq:'العراق',peru:'بيرو','costa rica':'كوستاريكا',myanmar:'ميانمار',argentina:'الأرجنتين',colombia:'كولومبيا',uae:'الإمارات',bangladesh:'بنجلاديش',india:'الهند',nepal:'نيبال',srilanka:'سريلانكا',bhutan:'بوتان',egypt:'مصر',cambodia:'كمبوديا',chile:'تشيلي',brazil:'البرازيل',ecuador:'الإكوادور',bolivia:'بوليفيا','el salvador':'السلفادور','dominican republic':'الدومينيكان',cuba:'كوبا',haiti:'هايتي',paraguay:'باراجواي','puerto rico':'بورتوريكو',hondurasa:'هندوراس',honduras:'هندوراس',venezuela:'فنزويلا','south africa':'جنوب أفريقيا',mexico:'المكسيك',oman:'عُمان',korea:'كوريا',japan:'اليابان',australia:'أستراليا',usa:'أمريكا',ww:'عالمي'};
const LANDS=new RegExp('\\b('+Object.keys(LAND).sort((a,b)=>b.length-a.length).join('|')+')\\b','gi');
const lands=s=>[...new Set((s.match(LANDS)||[]).map(x=>LAND[x.toLowerCase()]))];
const MONEY={'$':'دولار',usd:'دولار','£':'إسترليني',gbp:'إسترليني','€':'يورو','€ur':'يورو',eur:'يورو',sar:'ريال سعودي',aed:'درهم إماراتي',tl:'ليرة تركي','cad$':'دولار كندي',ngn:'نايرا',rwf:'فرنك رواندي',zmw:'كواشا زامبي',mwk:'كواشا مالاوي',kes:'شلن كيني',php:'بيزو فلبيني',mzn:'متيكال'};
const many=(n,one,two,few,lot)=>n===1?one:n===2?two:n<11?n+' '+few:n+' '+lot;
const big=(n,u)=>u.toLowerCase()==='m'?(n==='1'?'مليون':n+' مليون'):n+(Number(n)<=10?' آلاف':' ألف');
// gift cards: the brand, its country and the amount
function gift(s){
  const m=s.match(/^(i?tunes|play ?station|google play|roblox|razer gold|steam|twitch)\b(.*)$/i);if(!m)return;
  const name={it:'iTunes',tu:'iTunes',pl:'PlayStation',go:'Google Play',ro:'Roblox',ra:'Razer Gold',st:'Steam',tw:'Twitch'}[m[1].slice(0,2).toLowerCase()],r=m[2];
  let a=r.match(/(CAD ?\$|EUR|[$€£]) ?(\d[\d,.]*)/i),n,c;
  if(a){c=a[1];n=a[2];}else{a=r.match(/(\d[\d,.]*) ?(€|[$£]|(?:tl|gbp|aed|sar|usd|eur)\b)/i);if(!a)return;n=a[1];c=a[2];}
  const land=/\bglobal\b/i.test(r)?'عالمي':lands(r)[0]||(/\bUS\b/.test(r)?'أمريكا':/\(FR\)/.test(r)?'فرنسا':/\bDE\b/.test(r)?'ألمانيا':/CAD/i.test(c)?'كندا':'');
  return (name==='Razer Gold'?'':'كارت ')+name+(land?' '+land:'')+' · '+n+' '+MONEY[c.toLowerCase().replace(' ','')]+(/\boffer\b/i.test(r)?' · عرض':'');
}
// games: how much is bought
function game(s){
  let m;
  if(m=s.match(/^pubg (?:mobile |vietnam )?(\d[\d+ ]*?)(?: uc)?(?: or \[?(\d[\d+ ]*?)(?: uc)? (?:first|1st) promo\]?)?( \[ ?direct top-up ?\])?$/i))return m[1].replace(/ /g,'')+' شدة'+(m[2]?' · أو '+m[2].replace(/ /g,'')+' في عرض أول شحن':'')+(m[3]?' · شحن مباشر':'');
  if(m=s.match(/^(?:free fire|yalla ludo|ludo club) (\d+(?: ?\+ ?\d+)?) (?:diamonds?|gems?)( \[ ?redeem code ?\])?$/i))return m[1].replace(/ /g,'')+' جوهرة'+(m[2]?' · كود شحن':'');
  if(m=s.match(/^(?:yalla ludo|clash of empires?) (\d+) gold$/i))return m[1]+' ذهب';
  if(m=s.match(/^ludo club ([\d.]+)([km]) coins$/i))return big(m[1],m[2])+' كوينز';
  if(m=s.match(/^jawaker (\d+) gift card \[digital\]$/i))return 'كارت هدية رقمي · '+m[1];
  if(m=s.match(/^telegram (\d+) stars\b/i))return m[1]+' نجمة تليجرام';
  if(m=s.match(/^tiktok (\d+) coins( account)?$/i))return m[1]+' كوينز'+(m[2]?' · لحساب TikTok':' TikTok');
  if(m=s.match(/^minecraft (?:minecoin pack )?(\d+) (?:minecoins|coins)$/i))return m[1]+' Minecoins';
  if(m=s.match(/^(\d+)k fs credits$/i))return big(m[1],'k')+' كريديت FS';
}
const SRC=s=>{const m=s.match(/\b(?:source|s) ?(\d)\b/i);return m?' · مصدر '+m[1]:'';};
function account(s){ // Xiaomi accounts: what, where and for which devices
  if(!/^xiaomi\b.*\b(mi ?cloud|mi account)\b.*\b(remove|unlock)\b|^xiaomi remove micloud/i.test(s))return;
  const where=/worldwide/i.test(s)?['كل البلاد']:lands(s),ok=s.match(/(\d+)% success/i),days=s.match(/(\d+)-(\d+) working days/i);
  return (/official unlock/i.test(s)?'فك رسمي لحساب Mi':/remove official/i.test(s)?'إزالة رسمية لحساب Mi':'إزالة حساب Mi')+(where.length?' · '+where.join('، '):'')
    +(/all countries/i.test(s)&&!/worldwide/i.test(s)?' · كل الدول':'')+(/clean/i.test(s)?' · للأجهزة النضيفة بس':'')+(ok?' · نسبة نجاح '+ok[1]+'%':'')+(days?' · من '+days[1]+' لـ '+days[2]+' أيام عمل':'')
    +(/few min\/hours/i.test(s)?' · من دقايق لساعات':'')+(/\/ ?fast/i.test(s)?' · سريع':'')+(/slow service/i.test(s)?' · بطيء':'')+(/direct (source|access)/i.test(s)?' · مصدر مباشر':'')+(/auto source/i.test(s)?' · أوتوماتيك':'')+SRC(s);
}
function icloud(s){ // iCloud removal: which devices, where they were sold
  let m;
  if(m=s.match(/^icloud bad case remove service .* (\d) case only$/i))return 'إزالة Bad Case (مش فك iCloud) · iPhone / iPad / Mac · '+many(+m[1],'حالة واحدة بس','حالتين بس','حالات بس','حالة بس');
  if(m=s.match(/^fmi off apple watch series (.+)$/i))return 'إيقاف FMI · Apple Watch Series '+m[1].replace(/ *\/ */g,' / ');
  if(m=s.match(/^remove icloud fmi off macbook (\d+) - (\d+)/i))return 'فك iCloud (FMI OFF) · MacBook من '+m[1]+' لـ '+m[2]+' · كل البلاد';
  if(!/^icloud remove\b/i.test(s))return;
  let what='';
  if(/ipad \/ ipod/i.test(s))what='كل موديلات iPad وiPod '+((m=s.match(/(\d{4}) to (\d{4})/i))?'من '+m[1]+' لـ '+m[2]:(m=s.match(/(before?|after) (\d{4})/i))?(/^a/i.test(m[1])?'بعد ':'قبل ')+m[2]:'');
  else if(/all ipad/i.test(s))what='كل أجهزة iPad';
  else if(m=s.match(/iwatch series ([^|[]+)/i))what='Apple Watch Series '+m[1].trim().replace(/\//g,' / ');
  else if(m=s.match(/iphone se (\d{4}) to (\d{4})/i))what='iPhone SE من '+m[1]+' لـ '+m[2];
  else if(m=s.match(/iphone (\d+) to (\d+) series/i))what='سلسلة iPhone '+m[1]+' لحد '+m[2];
  else if(m=s.match(/iphone (\d+) series/i))what='سلسلة iPhone '+m[1];
  else if(m=s.match(/iphone (\d+) to ?(\d+) pro max/i))what='iPhone '+m[1]+' لحد '+m[2]+' Pro Max';
  else if(/iphone xr - xs - xs max/i.test(s))what='iPhone XR / XS / XS Max';
  else return;
  const mid=/middle east/i.test(s),uk=/united kingdom/i.test(s),from=mid?'الشرق الأوسط'+(uk?' وبريطانيا':''):/europe/i.test(s)?'أوروبا':/usa/i.test(s)?'أمريكا':'';
  return 'فك iCloud · '+what+(from?' · مباع في '+from:'')+' · نضيف بس';
}
function network(s){
  let m;
  if(m=s.match(/^(.+) blacklist status( - pro)?$/i))return 'حالة البلاك ليست · '+(LAND[m[1].toLowerCase()]||m[1])+(m[2]?' · Pro':'');
  if(m=s.match(/^(.+) usa status( - pro)?$/i))return 'حالة شبكة '+m[1]+' أمريكا'+(m[2]?' · Pro':'');
}
function drfone(s,cut){
  if(!/^dr\.fone\b/i.test(s))return;
  const jobs=[['whatsapp transfer','نقل واتساب'],['data eraser','مسح البيانات'],['system repair','إصلاح النظام'],['password manager','مدير الباسوردات'],['phone transfer','نقل بيانات الموبايل'],['phone manager','مدير الموبايل'],['data recovery','استرجاع البيانات'],['screen unlock','فتح قفل الشاشة'],['full toolkit','الباقة الكاملة'],['phone backup','نسخة احتياطية للموبايل']],l=s.toLowerCase(),j=jobs.find(x=>l.includes(x[0]));if(!j)return;
  const ios=/\bios\b/i.test(s),an=/android/i.test(s),m=l.match(/(1-5|10) (?:mobile|phones)/);
  return j[1]+(ios&&an?' · iOS وAndroid':ios?' · iOS':an?' · Android':/itune/i.test(s)?' · iTunes':'')+(!cut&&/1 year license/i.test(s)?' · سنة':'')+(m?m[1]==='10'?' · 10 موبايلات':' · من 1 لـ 5 موبايلات':/unlimited/i.test(s)?' · موبايلات غير محدودة':'')
    +(/business/i.test(s)?' · رخصة تجارية':'')+(/windows/i.test(s)?' · نسخة Windows':/mac version/i.test(s)?' · نسخة Mac':'')+(/ready account/i.test(s)?' · حساب جاهز':'');
}
function plain(s){ // short parts that keep coming back
  let m;
  if(m=s.match(/^(.*) info(?: s(\d))?$/i))return 'بيانات '+m[1]+(m[2]?' · مصدر '+m[2]:'');
  if(m=s.match(/^(\w+) laptop model check$/i))return 'موديل لابتوب '+m[1];
  if(m=s.match(/^(\d+) users?$/i))return many(+m[1],'مستخدم واحد','مستخدمين','مستخدمين','مستخدم');
  if(m=s.match(/^(\d+)[- ]months?$/i))return many(+m[1],'شهر','شهرين','شهور','شهر');
  if(m=s.match(/^(\d+)[- ]years?$/i))return many(+m[1],'سنة','سنتين','سنين','سنة');
  if(m=s.match(/^(.+?) (?:(€|[$£])?(\d[\d,]*) ?(\$|€ur|[a-z]{3}) )?(renew|new)$/i)){const w=LAND[m[1].toLowerCase()];if(w)return (/^r/i.test(m[5])?'تجديد ':'اشتراك جديد في ')+w+(m[3]?' · '+m[3]+' '+(MONEY[(m[4]||m[2]).toLowerCase()]||m[4]):'');}
  if(m=s.match(/^(lite|full) (.+)$/i))return (/^l/i.test(m[1])?'نسخة Lite لـ ':'النسخة الكاملة لـ ')+m[2].replace(' & ',' و');
  if(m=s.match(/^(.+) (basic|gold|professional|ultimate) package$/i))return m[1]+' · باقة '+m[2];
  if(m=s.match(/^solutions (\w+)$/i))return 'حلول '+m[1];
  if(m=s.match(/^rdp$|^([\d.]+) windows vps remote desktop server remote/i))return 'سيرفر Windows VPS للشغل عن بُعد · RDP '+(m[1]||'');
  if(m=s.match(/^(rd ?power(?: lg|plus)?) stool support/i))return m[1]+' + Stool';
}
// the same words however they are written: capitals, spaces, and the look-alike quotes app.js puts
const key=s=>String(s).toLowerCase().replace(/[‹›″’'"`<>\\]/g,'').replace(/\s+/g,' ').trim();
const book=t=>{const m=new Map();t.split('\n').forEach(l=>{const i=l.lastIndexOf('=> ')>=0?l.lastIndexOf('=> '):l.endsWith('=>')?l.length-2:-1;if(i>0)m.set(key(l.slice(0,i)),l.slice(i+2).trim());});return m;};
let W=null,N=null;const AR=/[\u0600-\u06ff]/,LAT=/[A-Za-z]/;
// English words and ranges inside Arabic are fenced (U+2066..2069), so "iPhone 14" and "15-40" do not turn around
function fence(s){
  s=s.replace(/ـ /g,'ـ\u00a0');   // "بالـ IMEI" stays on one line
  if(!AR.test(s))return LAT.test(s)?'\u2066'+s+'\u2069':s;
  return s.replace(/[A-Za-z0-9$€£#](?:[^\u0600-\u06ff·،\u2066-\u2069]*[A-Za-z0-9+%$€£)\]])?/g,x=>{
    let tail='';while(/[)\]]$/.test(x)&&(x.match(/[)\]]/g).length>(x.match(/[([]/g)||[]).length)){tail=x.slice(-1)+tail;x=x.slice(0,-1);}
    while(/[([]/.test(x)&&(x.match(/[([]/g).length>(x.match(/[)\]]/g)||[]).length)){const i=Math.max(x.lastIndexOf('('),x.lastIndexOf('['));tail=x.slice(i)+tail;x=x.slice(0,i);}
    const end=x.match(/\s*$/)[0];x=x.slice(0,x.length-end.length);
    return (/^\d[\d,]*$/.test(x)?x:'\u2066'+x+'\u2069')+end+tail;});
}
function part(s,note){
  if(!LAT.test(s))return [s,false];
  let k=key(s);if(W.has(k))return [W.get(k),false];
  const cut=/…$/.test(s)&&!!note,full=cut?note:s;
  for(const f of [icloud,account,drfone]){const r=f(full,cut);if(r)return [r,cut];}
  // "[IMEI]" and "[IMEI/SN]" at the end: what the check is done with
  const by=s.match(/^(.*?) \[(IMEI(?:\/SN)?)\]$/),b=by?by[1]:s;k=key(b);
  const r=(by&&W.has(k)?W.get(k):0)||gift(b)||game(b)||network(b)||plain(b);
  if(r)return [r+(by?by[2]==='IMEI'?' · بالـ IMEI':' · بالـ IMEI أو السيريال':''),/windows vps/i.test(b)];
  return [s,false];
}
const kept=new Map();
window.svcTr=function(label,note){
  const id=label+'\n'+(note||'');let o=kept.get(id);if(o)return o;
  if(!W){W=book(WORDS);N=book(NOTES);}
  let used=false;
  const t=label.split(' · ').map(s=>{const r=part(s,note);used=used||r[1];return r[0];}).filter(Boolean).join(' · ').split(' · ')
    .filter((x,i,a)=>a.indexOf(x)===i&&!a.includes('ضمان '+x)&&!a.includes('ضمان '+x+' بس'))   // once is enough; "12 hours" that is the warranty is not the length
    .map(fence).join(' · ');
  const n=!note||used?'':N.has(key(note))?N.get(key(note)):note;
  o={t:t||label,n:n.split(' · ').map(fence).join(' · ')};kept.set(id,o);return o;
};
window.svcTr.en=s=>{if(!s||!AR.test(s))return s;
  const r=s.replace('مسلة','Mesallah').replace(/حساب آمريكي لمتجر جوجل بلاي/,'account').replace(/[\u0600-\u06ff]+/g,'').replace(/\s+/g,' ').replace(/ \)/g,')').trim();return LAT.test(r)?r:s;};
window.svcTr.f=FIELDS;
})();
