"use strict";
/* Tiktok Streaks saver frontend — vanilla JS SPA (no build step).
   Guest-first: a device id in localStorage creates the guest account.
   Clearing browser data loses that guest account unless Google is linked. */

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

const state = {
  config: null,
  user: null,
  friends: [],
  templates: [],
  action: null, // { friendId, data }
  todayStatus: { done: 0, total: 0, loaded: false, completedIds: new Set() }
};

const TOKEN_KEY = "tss_token";
const GUEST_KEY = "tss_guest_id";
const INVITE_KEY = "tss_pending_invite";
const STARTED_KEY = "tss_started";
const LANG_KEY = "tss_lang";
const ONBOARDING_KEY = "tss_onboarding_v105_done";
const SENT_TODAY_KEY = "tss_sent_today";
const DEFAULTS = { reminderTime: "23:00", repeatIntervalMinutes: 2, maxRepeats: 15, snoozeMinutes: 10, timezone: "Asia/Bangkok" };

const I18N = {
  en: {
    appDescription: "A friendly reminder app for your daily TikTok streaks. Add your friends, pick a message for each of them, and get a nudge at your chosen time until you press Sent. No TikTok login, no password, no cookies — you just copy the message into TikTok yourself.",
    step1Title: "Set up profile", step1Text: "Add your display name, TikTok @username and a picture.",
    step2Title: "Add friends", step2Text: "By invite code or link, one @username, or paste many at once.",
    step3Title: "Set reminder times", step3Text: "Pick a daily time, message templates, and repeat interval.",
    start: "Start",
    startHint: "Starts instantly with a guest account on this device — no password, no TikTok login.<br/>Clearing browser data removes the guest account; link Google in your profile to sync across devices.",
    inviteBanner: "You were invited by a friend — tap Start and we'll fill in their invite code for you.",
    profile: "Profile", displayName: "Display name", yourName: "Your name", tiktokUsername: "TikTok @username",
    tapAvatar: "Tap your avatar to change your picture", changePicture: "Change profile picture",
    saveProfile: "Save profile", useCustomName: "Use my custom name again", useGoogleName: "Use my Google name",
    useCustomPicture: "Use my custom picture again", useGooglePicture: "Use my Google picture",
    syncTitle: "Sync across devices",
    syncHint: "Link Google once and your guest account (friends, templates, settings) follows you. Your manually entered TikTok @username is never overwritten by Google.",
    googleNotConfigured: "Google login isn't configured on this server yet (set GOOGLE_CLIENT_ID — see README / .env.example). Everything else works as a guest.",
    googleLinked: "Google is linked to this account.", googleLinkHint: "Guests: linking Google keeps this same account and syncs it across devices.",
    googleLinkedToast: "Google linked — this account now syncs across devices.", welcomeBack: "Welcome back!",
    loginWithGoogle: "Login with Google",
    googleProfileHintGeneric: "Your name and picture may come from Google. Your custom values are kept — use the buttons to switch between them. Tap your avatar to upload a new picture anytime. Your TikTok @username is never changed by Google.",
    yourInvite: "Your invite",
    inviteHint: "Share your code, link, or QR code — friends can use it to add you (and automatically add you back).",
    codeLabel: "Code", inviteLinkLabel: "Invite link", copyLink: "Copy link", inviteCopied: "Invite link copied.",
    friends: "Friends", addFriend: "+ Add Friend", addFriendTitle: "Add Friend",
    inviteCodeLink: "Invite Code / Link", inviteCodePh: "ABCD2345 or paste a whole invite link",
    addBack: "Automatically add them back too", addFromInvite: "Add from invite",
    manualTab: "Manual @username", addFriendBtn: "Add friend",
    forFriendsNotUsing: "For friends who don't use the app. We'll just remind you about them.",
    bulkAdd: "Bulk Add", bulkHint: "Paste many @usernames — one per line, or separated by commas/spaces.",
    manyUsernames: "Many @usernames", bulkPh: "@alice\n@bob\n@charlie", addAll: "Add all",
    noFriends: "No friends yet. Tap “+ Add Friend” to add one by invite, a single @username, or a bulk paste.",
    usesApp: "uses the app", messageTemplateLabel: "Message template", defaultOption: "Default template",
    notificationsForFriend: "Notifications for this friend", removeFriend: "Remove @{username}",
    removeFriendConfirm: "Remove this friend?", notifOn: "Notifications on for this friend.", notifOff: "Notifications muted for this friend.",
    templateAssigned: "Template assigned.", friendAdded: "Friend added.",
    friendAddedInvite: "Friend added from invite.", friendAddedBack: "Friend added — and you were added back to them.",
    bulkAdded: "Added {added} friend(s)", bulkDuplicates: ", {count} already existed",
    remindersTitle: "Reminders", defaultTemplate: "Default Template", defaultBadge: "default",
    reminderSettingsTitle: "Reminder Settings", cannotDeleteTemplate: "This template can't be deleted — make another template the default first.",
    noDefaultTemplate: "No default template yet", noDefaultTemplateHint: "Tap Edit to create your default message and set your reminder time.",
    edit: "Edit", editDefaultTemplate: "Edit Default Template", saveChanges: "Save changes",
    defaultSaved: "Default template and reminder settings saved.",
    settingsSummaryLine: "Reminder at {time} · every {every} min · up to {max} repeats/day · snooze {snooze} min · {tz}",
    templatesTitle: "Message templates",
    templatesHint: "Create as many as you like, set a default, and assign a specific template to a friend on the Friends tab.",
    addTemplate: "+ Add Template", editTemplate: "Edit Template",
    noTemplates: "No templates yet — tap “+ Add Template” to create one. Until then a friendly default message is used.",
    templateName: "Template name", templateNamePh: "e.g. Funny one", messageLabel: "Message",
    messagePh: "Hi! Just sending our daily streak", useAsDefault: "Set as default",
    createTemplate: "Create template", saveTemplate: "Save template", cancelEdit: "Cancel edit",
    makeDefault: "Make default", delete: "Delete",
    deleteTplConfirm: "Delete this template? Friends using it fall back to your default.",
    templateSaved: "Template saved.",
    dailyReminder: "Daily reminder", editReminderSettings: "Edit Reminder Settings",
    reminderTime: "Reminder time", repeatEvery: "Repeat every (minutes)", maxRepeats: "Max repeats per day",
    snoozeFor: "Snooze for (minutes)", timezone: "Timezone (IANA, e.g. Asia/Bangkok)",
    saveReminderSettings: "Save reminder settings", settingsSaved: "Reminder settings saved. Daily reminders use your timezone.",
    notificationsTitle: "Notifications on this device", enableNotifications: "Enable notifications", sendTestPush: "Send test push",
    pushUnsupported: "This browser doesn't support push notifications — open the installed app / a supporting browser to get reminders.",
    pushEnabled: "Notifications are enabled on this device.", notificationsOn: "Notifications on",
    homeScreenTitle: "How to add to Home Screen (for push notifications)",
    homeScreenIos: "iOS (Safari)",
    iosStep1: "Open this page in Safari.", iosStep2: "Tap the Share icon.",
    iosStep3: "Tap “Add to Home Screen”, then “Add”.",
    iosStep4: "Open the app from the new Home Screen icon, then come back here and tap Enable notifications.",
    homeScreenAndroid: "Android (Chrome)",
    andStep1: "Tap the three dots menu (⋮).",
    andStep2: "Tap “Add to Home screen” or “Install app”.",
    andStep3: "Open the app from your Home Screen, then tap Enable notifications.",
    pushNotEnabled: "Not enabled yet on this device. Enable it to receive reminders even when the app is closed.",
    pushBlocked: "Notifications are blocked in browser settings for this site.",
    pushNoConfig: "Push isn't configured on the server (VAPID keys missing).",
    pushDenied: "Permission denied — enable notifications in browser settings.",
    pushEnabledToast: "Notifications enabled on this device.",
    notificationsEnabledTapOff: "Notifications enabled (Tap to turn off)",
    enablingNotifications: "Enabling...", disablingNotifications: "Disabling...",
    notificationsDisabledToast: "Notifications turned off on this device.",
    pushPrompt: "Notifications aren't on yet — tap “Enable notifications” to get your daily streak reminders.",
    onboardingStepOf: "Step {current} of {total}",
    onboardingStep1Title: "Add to your Home Screen",
    onboardingStep1Body: "Install the app on your Home Screen first — on iPhone, push notifications only work after you open the app from the Home Screen icon.",
    onboardingNext: "Next", onboardingBack: "Back", onboardingInstall: "Install app",
    onboardingAlreadyInstalled: "You're already using the installed app ✓",
    onboardingStep2Title: "Turn on notifications",
    onboardingStep2Body: "Notifications are required to use this app — they're how we remind you to send your daily streaks. Please allow notifications to continue.",
    onboardingBlockedTitle: "Notifications are required to use the app",
    onboardingBlockedBody: "Notifications are blocked or not enabled yet, so you can't continue until they're turned on. Enable them in your browser/device settings (tap the lock/site-settings icon → Notifications → Allow), then tap Retry below.",
    onboardingRetry: "Retry",
    onboardingUnsupportedTitle: "Push notifications aren't supported here",
    onboardingUnsupportedBody: "This browser/device doesn't support push notifications, so reminders can't turn on here. Open the installed app (Home Screen) or a supporting browser to get reminders — you can still look around for now.",
    onboardingFallbackTitle: "We couldn't turn on notifications here",
    onboardingFallbackBody: "Notifications couldn't be set up on this browser/device right now (for example, on an unsupported desktop browser). You can continue for now and turn them on later from the Reminders page — or add the app to your Home Screen and try again there.",
    onboardingContinue: "Continue to app",
    onboardingSkippedToast: "You can turn on notifications anytime from the Reminders page.",
    todayStreakStatus: "Today's Streak Status",
    todayStreakHintNone: "Add a friend first, then tap the button below after you send their streak.",
    todayStreakHintPending: "Tap below once you've sent today's streak messages to stop today's reminders.",
    todayStreakHintDone: "All done for today — reminders are paused. This resets tomorrow.",
    todayStreakProgress: "{done} of {total} sent today",
    sentTodayBtn: "Sent today", sentTodayBtnTh: "ส่งไฟเสร็จแล้ว",
    sentTodayDone: "Sent today ✓",
    testSent: "Test push sent.", testNoSub: "No push subscription on this account yet — tap “Enable notifications” first.",
    navProfile: "Profile", navFriends: "Friends", navReminders: "Reminders",
    actionTitle: "Streak reminder", sayHiTo: "Say hi to", copyOpenTiktok: "Copy Message + Open TikTok",
    sent: "Sent", snooze: "Snooze", backToApp: "Back to app", loading: "Loading…",
    actionTemplateLabel: "Template: {name}", usingDefaultMessage: "Using your default message",
    alreadySent: "Already marked as sent for today. Nice work!",
    snoozedUntil: "Snoozed until {time}.", markedSent: "Marked as sent for today.", snoozedToast: "Snoozed.",
    copyOk: "Message copied — paste it into TikTok.",
    copyFail: "Couldn't copy automatically — long-press the message to copy it, then paste into TikTok.",
    profileSaved: "Profile saved.", profileSwitched: "Profile switched.", pictureUpdated: "Profile picture updated.",
    inviteFilled: "Invite code filled in — review it and tap “Add from invite”.",
    close: "Close", infoAbout: "About this field",
    info_displayName_title: "Display name",
    info_displayName_body: "This is the name shown in your profile and invite. It does not affect your TikTok account. Change it anytime, then tap Save profile (the button turns pink when you have unsaved changes).",
    info_tiktokUsername_title: "TikTok @username",
    info_tiktokUsername_body: "Enter your own TikTok handle — typing it with or without @ is fine. We never ask for your TikTok password, and Google login never overwrites this. Friends can use it to find and add you.",
    info_reminderTime_title: "Reminder time",
    info_reminderTime_body: "The time of day (in your timezone below) when we first remind you to send that day's streak messages. Default: 23:00.",
    info_repeatEvery_title: "Repeat every (minutes)",
    info_repeatEvery_body: "If you haven't pressed Sent, we'll remind you again after this many minutes. Default: every 2 minutes.",
    info_maxRepeats_title: "Max repeats per day",
    info_maxRepeats_body: "The maximum number of reminders per friend per day, so you aren't notified all night. Default: 15. Pressing Sent stops repeats for that day.",
    info_snooze_title: "Snooze for (minutes)",
    info_snooze_body: "How long pressing Snooze waits before reminding you again. Default: 10 minutes.",
    info_timezone_title: "Timezone",
    info_timezone_body: "Reminders use this timezone, in IANA format (e.g. Asia/Bangkok, Asia/Kolkata, UTC). Default: Asia/Bangkok. Change it if your local timezone is different or you travel.",
    info_templateName_title: "Template name",
    info_templateName_body: "A short label so you can recognise this message in lists, e.g. “Funny one”. Only you see it.",
    info_message_title: "Message",
    info_message_body: "The text shown when this reminder fires. When you tap “Copy Message + Open TikTok”, we copy it so you can paste it into TikTok yourself — we never send messages for you."
  },
  th: {
    appDescription: "แอปเตือนความจำสำหรับสตรีค TikTok รายวันของคุณ เพิ่มเพื่อน เลือกข้อความสำหรับแต่ละคน แล้วรับการเตือนในเวลาที่กำหนดจนกว่าจะกด “ส่งแล้ว” ไม่ต้องล็อกอิน TikTok ไม่ต้องใช้รหัสผ่านหรือคุกกี้ — คุณแค่คัดลอกข้อความไปวางใน TikTok เอง",
    step1Title: "ตั้งค่าโปรไฟล์", step1Text: "เพิ่มชื่อที่แสดง @username บน TikTok และรูปภาพของคุณ",
    step2Title: "เพิ่มเพื่อน", step2Text: "ด้วยรหัสเชิญหรือลิงก์ @username เดียว หรือวางหลายรายการพร้อมกัน",
    step3Title: "ตั้งเวลาเตือน", step3Text: "เลือกเวลาเตือนรายวัน เทมเพลตข้อความ และช่วงเวลาการเตือนซ้ำ",
    start: "เริ่มต้น",
    startHint: "เริ่มใช้ได้ทันทีด้วยบัญชีผู้เยี่ยมชมบนอุปกรณ์นี้ — ไม่ต้องใช้รหัสผ่าน ไม่ต้องล็อกอิน TikTok<br/>หากล้างข้อมูลเบราว์เซอร์ บัญชีผู้เยี่ยมชมจะหายไป ผูกบัญชี Google ในโปรไฟล์เพื่อซิงค์ข้ามอุปกรณ์",
    inviteBanner: "เพื่อนเชิญคุณแล้ว — แตะ เริ่มต้น แล้วเราจะกรอกรหัสเชิญให้อัตโนมัติ",
    profile: "โปรไฟล์", displayName: "ชื่อที่แสดง", yourName: "ชื่อของคุณ", tiktokUsername: "TikTok @username",
    tapAvatar: "แตะรูปโปรไฟล์เพื่อเปลี่ยนรูปภาพ", changePicture: "เปลี่ยนรูปโปรไฟล์",
    saveProfile: "บันทึกโปรไฟล์", useCustomName: "กลับไปใช้ชื่อที่กำหนดเอง", useGoogleName: "ใช้ชื่อจาก Google",
    useCustomPicture: "กลับไปใช้รูปที่กำหนดเอง", useGooglePicture: "ใช้รูปจาก Google",
    syncTitle: "ซิงค์ข้ามอุปกรณ์",
    syncHint: "ผูกบัญชี Google ครั้งเดียว บัญชีผู้เยี่ยมชม (เพื่อน เทมเพลต การตั้งค่า) จะตามคุณไปทุกอุปกรณ์ @username บน TikTok ที่คุณกรอกเองจะไม่ถูก Google เขียนทับเด็ดขาด",
    googleNotConfigured: "ยังไม่ได้ตั้งค่าเข้าสู่ระบบด้วย Google บนเซิร์ฟเวอร์นี้ (ตั้ง GOOGLE_CLIENT_ID — ดู README / .env.example) ฟีเจอร์อื่นใช้แบบผู้เยี่ยมชมได้ตามปกติ",
    googleLinked: "ผูกบัญชี Google กับบัญชีนี้แล้ว", googleLinkHint: "สำหรับผู้เยี่ยมชม: การผูก Google จะใช้บัญชีเดิมและซิงค์ข้ามอุปกรณ์",
    googleLinkedToast: "ผูกบัญชี Google แล้ว — บัญชีนี้จะซิงค์ข้ามอุปกรณ์", welcomeBack: "ยินดีต้อนรับกลับ!",
    loginWithGoogle: "เข้าสู่ระบบด้วย Google",
    googleProfileHintGeneric: "ชื่อและรูปของคุณอาจมาจาก Google ค่าที่คุณกำหนดเองจะถูกเก็บไว้ — ใช้ปุ่มด้านล่างเพื่อสลับไปมา แตะรูปโปรไฟล์เพื่ออัปโหลดรูปใหม่ได้ทุกเมื่อ @username บน TikTok ของคุณจะไม่ถูกเปลี่ยนโดย Google เด็ดขาด",
    yourInvite: "รหัสเชิญของคุณ",
    inviteHint: "แชร์รหัส ลิงก์ หรือ QR code ของคุณ เพื่อนจะใช้เพิ่มคุณได้ (และเพิ่มคุณกลับอัตโนมัติได้)",
    codeLabel: "รหัส", inviteLinkLabel: "ลิงก์เชิญ", copyLink: "คัดลอกลิงก์", inviteCopied: "คัดลอกลิงก์เชิญแล้ว",
    friends: "เพื่อน", addFriend: "+ เพิ่มเพื่อน", addFriendTitle: "เพิ่มเพื่อน",
    inviteCodeLink: "รหัส / ลิงก์เชิญ", inviteCodePh: "ABCD2345 หรือวางลิงก์เชิญทั้งลิงก์",
    addBack: "เพิ่มพวกเขากลับให้อัตโนมัติด้วย", addFromInvite: "เพิ่มจากรหัสเชิญ",
    manualTab: "กรอก @username เอง", addFriendBtn: "เพิ่มเพื่อน",
    forFriendsNotUsing: "สำหรับเพื่อนที่ไม่ได้ใช้แอป เราจะเตือนคุณแทนพวกเขา",
    bulkAdd: "เพิ่มหลายรายการ", bulkHint: "วาง @username หลายรายการ — บรรทัดละรายการ หรือคั่นด้วยเครื่องหมายจุลภาค/ช่องว่าง",
    manyUsernames: "@username หลายรายการ", bulkPh: "@alice\n@bob\n@charlie", addAll: "เพิ่มทั้งหมด",
    noFriends: "ยังไม่มีเพื่อน แตะ “+ เพิ่มเพื่อน” เพื่อเพิ่มด้วยรหัสเชิญ @username เดียว หรือวางหลายรายการ",
    usesApp: "ใช้แอปนี้อยู่", messageTemplateLabel: "เทมเพลตข้อความ", defaultOption: "เทมเพลตเริ่มต้น",
    notificationsForFriend: "การแจ้งเตือนสำหรับเพื่อนคนนี้", removeFriend: "ลบ @{username}",
    removeFriendConfirm: "ลบเพื่อนคนนี้?", notifOn: "เปิดการแจ้งเตือนให้เพื่อนคนนี้แล้ว", notifOff: "ปิดเสียงแจ้งเตือนสำหรับเพื่อนคนนี้แล้ว",
    templateAssigned: "กำหนดเทมเพลตแล้ว", friendAdded: "เพิ่มเพื่อนแล้ว",
    friendAddedInvite: "เพิ่มเพื่อนจากรหัสเชิญแล้ว", friendAddedBack: "เพิ่มเพื่อนแล้ว — และเพิ่มคุณกลับให้พวกเขาแล้ว",
    bulkAdded: "เพิ่มเพื่อนแล้ว {added} รายการ", bulkDuplicates: ", ซ้ำอยู่แล้ว {count} รายการ",
    remindersTitle: "การแจ้งเตือน", defaultTemplate: "เทมเพลตเริ่มต้น", defaultBadge: "เริ่มต้น",
    reminderSettingsTitle: "การตั้งค่าการเตือน", cannotDeleteTemplate: "ลบเทมเพลตนี้ไม่ได้ — ตั้งเทมเพลตอื่นเป็นค่าเริ่มต้นก่อน",
    noDefaultTemplate: "ยังไม่มีเทมเพลตเริ่มต้น", noDefaultTemplateHint: "แตะ แก้ไข เพื่อสร้างข้อความเริ่มต้นและตั้งเวลาเตือนของคุณ",
    edit: "แก้ไข", editDefaultTemplate: "แก้ไขเทมเพลตเริ่มต้น", saveChanges: "บันทึกการเปลี่ยนแปลง",
    defaultSaved: "บันทึกเทมเพลตเริ่มต้นและการตั้งค่าเตือนแล้ว",
    settingsSummaryLine: "เตือนเวลา {time} · ทุก {every} นาที · สูงสุด {max} ครั้ง/วัน · พักเตือน {snooze} นาที · {tz}",
    templatesTitle: "เทมเพลตข้อความ",
    templatesHint: "สร้างได้หลายแบบ ตั้งค่าเริ่มต้น และกำหนดเทมเพลตเฉพาะให้เพื่อนแต่ละคนได้ที่แท็บเพื่อน",
    addTemplate: "+ เพิ่มเทมเพลต", editTemplate: "แก้ไขเทมเพลต",
    noTemplates: "ยังไม่มีเทมเพลต — แตะ “+ เพิ่มเทมเพลต” เพื่อสร้าง ระหว่างนี้จะใช้ข้อความเริ่มต้น",
    templateName: "ชื่อเทมเพลต", templateNamePh: "เช่น แบบตลก", messageLabel: "ข้อความ",
    messagePh: "สวัสดี! ส่งสตรีครายวันของเรา", useAsDefault: "ตั้งเป็นเทมเพลตเริ่มต้น",
    createTemplate: "สร้างเทมเพลต", saveTemplate: "บันทึกเทมเพลต", cancelEdit: "ยกเลิกการแก้ไข",
    makeDefault: "ตั้งเป็นเริ่มต้น", delete: "ลบ",
    deleteTplConfirm: "ลบเทมเพลตนี้? เพื่อนที่ใช้เทมเพลตนี้จะกลับไปใช้ค่าเริ่มต้นของคุณ",
    templateSaved: "บันทึกเทมเพลตแล้ว",
    dailyReminder: "การเตือนรายวัน", editReminderSettings: "แก้ไขการตั้งค่าเตือน",
    reminderTime: "เวลาเตือน", repeatEvery: "เตือนซ้ำทุก (นาที)", maxRepeats: "จำนวนครั้งสูงสุดต่อวัน",
    snoozeFor: "พักเตือน (นาที)", timezone: "เขตเวลา (IANA เช่น Asia/Bangkok)",
    saveReminderSettings: "บันทึกการตั้งค่าเตือน", settingsSaved: "บันทึกการตั้งค่าเตือนแล้ว การเตือนรายวันใช้เขตเวลาของคุณ",
    notificationsTitle: "การแจ้งเตือนบนอุปกรณ์นี้", enableNotifications: "เปิดการแจ้งเตือน", sendTestPush: "ส่งทดสอบการแจ้งเตือน",
    pushUnsupported: "เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือนแบบพุช — เปิดแอปที่ติดตั้งหรือเบราว์เซอร์ที่รองรับเพื่อรับการเตือน",
    pushEnabled: "เปิดการแจ้งเตือนบนอุปกรณ์นี้แล้ว", notificationsOn: "เปิดการแจ้งเตือนอยู่",
    homeScreenTitle: "วิธีเพิ่มลงหน้าจอโฮม (สำหรับการแจ้งเตือนแบบพุช)",
    homeScreenIos: "iOS (Safari)",
    iosStep1: "เปิดหน้านี้ใน Safari", iosStep2: "แตะไอคอนแชร์",
    iosStep3: "แตะ “เพิ่มลงหน้าจอโฮม” แล้วแตะ “เพิ่ม”",
    iosStep4: "เปิดแอปจากไอคอนใหม่บนหน้าจอโฮม แล้วกลับมาที่นี่เพื่อเปิดการแจ้งเตือน",
    homeScreenAndroid: "Android (Chrome)",
    andStep1: "แตะเมนูจุดสามจุด (⋮)",
    andStep2: "แตะ “เพิ่มลงหน้าจอโฮม” หรือ “ติดตั้งแอป”",
    andStep3: "เปิดแอปจากหน้าจอโฮม แล้วแตะเปิดการแจ้งเตือน",
    pushNotEnabled: "ยังไม่ได้เปิดบนอุปกรณ์นี้ เปิดเพื่อรับการเตือนแม้ปิดแอปอยู่",
    pushBlocked: "การแจ้งเตือนถูกบล็อกในการตั้งค่าเบราว์เซอร์สำหรับไซต์นี้",
    pushNoConfig: "เซิร์ฟเวอร์ยังไม่ได้ตั้งค่าพุช (ไม่มี VAPID keys)",
    pushDenied: "ถูกปฏิเสธสิทธิ์ — เปิดการแจ้งเตือนในการตั้งค่าเบราว์เซอร์",
    pushEnabledToast: "เปิดการแจ้งเตือนบนอุปกรณ์นี้แล้ว",
    notificationsEnabledTapOff: "เปิดการแจ้งเตือนอยู่ (แตะเพื่อปิด)",
    enablingNotifications: "กำลังเปิด...", disablingNotifications: "กำลังปิด...",
    notificationsDisabledToast: "ปิดการแจ้งเตือนบนอุปกรณ์นี้แล้ว",
    pushPrompt: "ยังไม่ได้เปิดการแจ้งเตือน — แตะ “เปิดการแจ้งเตือน” เพื่อรับการเตือนสตรีครายวันของคุณ",
    onboardingStepOf: "ขั้นตอนที่ {current} จาก {total}",
    onboardingStep1Title: "เพิ่มลงหน้าจอโฮมของคุณ",
    onboardingStep1Body: "ติดตั้งแอปลงหน้าจอโฮมก่อน — บน iPhone การแจ้งเตือนแบบพุชจะทำงานได้หลังจากเปิดแอปจากไอคอนบนหน้าจอโฮมเท่านั้น",
    onboardingNext: "ถัดไป", onboardingBack: "กลับ", onboardingInstall: "ติดตั้งแอป",
    onboardingAlreadyInstalled: "คุณกำลังใช้แอปที่ติดตั้งแล้ว ✓",
    onboardingStep2Title: "เปิดการแจ้งเตือน",
    onboardingStep2Body: "จำเป็นต้องเปิดการแจ้งเตือนเพื่อใช้แอปนี้ — การแจ้งเตือนคือวิธีที่เราเตือนให้คุณส่งสตรีครายวัน กรุณาอนุญาตการแจ้งเตือนเพื่อดำเนินการต่อ",
    onboardingBlockedTitle: "จำเป็นต้องเปิดการแจ้งเตือนเพื่อใช้แอป",
    onboardingBlockedBody: "การแจ้งเตือนถูกบล็อกหรือยังไม่ได้เปิด คุณจึงดำเนินการต่อไม่ได้จนกว่าจะเปิดการแจ้งเตือน กรุณาเปิดในการตั้งค่าเบราว์เซอร์/อุปกรณ์ (แตะไอคอนล็อก/การตั้งค่าไซต์ → การแจ้งเตือน → อนุญาต) แล้วแตะลองอีกครั้งด้านล่าง",
    onboardingRetry: "ลองอีกครั้ง",
    onboardingUnsupportedTitle: "เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือนแบบพุช",
    onboardingUnsupportedBody: "เบราว์เซอร์/อุปกรณ์นี้ไม่รองรับการแจ้งเตือนแบบพุช จึงเปิดการเตือนที่นี่ไม่ได้ กรุณาเปิดแอปที่ติดตั้งแล้ว (หน้าจอโฮม) หรือเบราว์เซอร์ที่รองรับเพื่อรับการเตือน — ระหว่างนี้คุณยังดูรอบ ๆ ได้",
    onboardingFallbackTitle: "เราเปิดการแจ้งเตือนที่นี่ไม่ได้",
    onboardingFallbackBody: "ยังตั้งค่าการแจ้งเตือนบนเบราว์เซอร์/อุปกรณ์นี้ไม่ได้ในขณะนี้ (เช่น บนเบราว์เซอร์เดสก์ท็อปที่ไม่รองรับ) คุณดำเนินการต่อได้ก่อน แล้วเปิดทีหลังได้จากหน้า “การแจ้งเตือน” — หรือเพิ่มแอปลงหน้าจอโฮมแล้วลองอีกครั้งที่นั่น",
    onboardingContinue: "เข้าแอปเลย",
    onboardingSkippedToast: "คุณเปิดการแจ้งเตือนได้ทุกเมื่อจากหน้า “การแจ้งเตือน”",
    todayStreakStatus: "สถานะสตรีควันนี้",
    todayStreakHintNone: "เพิ่มเพื่อนก่อน แล้วแตะปุ่มด้านล่างหลังจากส่งสตรีคให้พวกเขาแล้ว",
    todayStreakHintPending: "แตะด้านล่างเมื่อคุณส่งข้อความสตรีควันนี้แล้ว เพื่อหยุดการเตือนของวันนี้",
    todayStreakHintDone: "เรียบร้อยครบวันนี้แล้ว — การเตือนหยุดชั่วคราว และจะรีเซ็ตในวันพรุ่งนี้",
    todayStreakProgress: "ส่งไปแล้ววันนี้ {done} จาก {total} คน",
    sentTodayBtn: "ส่งไฟเสร็จแล้ว", sentTodayBtnTh: "ส่งไฟเสร็จแล้ว",
    sentTodayDone: "ส่งไฟวันนี้แล้ว ✓",
    testSent: "ส่งทดสอบการแจ้งเตือนแล้ว", testNoSub: "ยังไม่มีการสมัครพุชในบัญชีนี้ — แตะ “เปิดการแจ้งเตือน” ก่อน",
    navProfile: "โปรไฟล์", navFriends: "เพื่อน", navReminders: "การเตือน",
    actionTitle: "การเตือนสตรีค", sayHiTo: "ทักทาย", copyOpenTiktok: "คัดลอกข้อความ + เปิด TikTok",
    sent: "ส่งแล้ว", snooze: "พักเตือน", backToApp: "กลับไปแอป", loading: "กำลังโหลด…",
    actionTemplateLabel: "เทมเพลต: {name}", usingDefaultMessage: "ใช้ข้อความเริ่มต้นของคุณ",
    alreadySent: "ทำเครื่องหมายว่าส่งแล้ววันนี้เรียบร้อย!",
    snoozedUntil: "พักเตือนจนถึง {time}", markedSent: "ทำเครื่องหมายว่าส่งแล้ววันนี้", snoozedToast: "พักเตือนแล้ว",
    copyOk: "คัดลอกข้อความแล้ว — นำไปวางใน TikTok",
    copyFail: "คัดลอกอัตโนมัติไม่ได้ — กดข้อความค้างเพื่อคัดลอก แล้วนำไปวางใน TikTok",
    profileSaved: "บันทึกโปรไฟล์แล้ว", profileSwitched: "สลับโปรไฟล์แล้ว", pictureUpdated: "อัปเดตรูปโปรไฟล์แล้ว",
    inviteFilled: "กรอกรหัสเชิญให้แล้ว — ตรวจสอบแล้วแตะ “เพิ่มจากรหัสเชิญ”",
    close: "ปิด", infoAbout: "เกี่ยวกับช่องนี้",
    info_displayName_title: "ชื่อที่แสดง",
    info_displayName_body: "ชื่อนี้จะแสดงในโปรไฟล์และรหัสเชิญของคุณ ไม่กระทบกับบัญชี TikTok เปลี่ยนได้ตลอดเวลา แล้วแตะบันทึกโปรไฟล์ (ปุ่มจะกลายเป็นสีชมพูเมื่อมีการแก้ไขที่ยังไม่บันทึก)",
    info_tiktokUsername_title: "TikTok @username",
    info_tiktokUsername_body: "กรอกชื่อผู้ใช้ TikTok ของคุณ ใส่หรือไม่ใส่ @ ก็ได้ เราไม่เคยขอรหัสผ่าน TikTok และการเข้าสู่ระบบด้วย Google จะไม่เขียนทับค่านี้ เพื่อนจะใช้ค่านี้ค้นหาและเพิ่มคุณได้",
    info_reminderTime_title: "เวลาเตือน",
    info_reminderTime_body: "เวลาในแต่ละวัน (ตามเขตเวลาด้านล่าง) ที่เราเริ่มเตือนให้ส่งข้อความสตรีคของวันนั้น ค่าเริ่มต้น: 23:00",
    info_repeatEvery_title: "เตือนซ้ำทุก (นาที)",
    info_repeatEvery_body: "หากยังไม่ได้กด “ส่งแล้ว” เราจะเตือนอีกครั้งหลังผ่านจำนวนนาทีนี้ ค่าเริ่มต้น: ทุก 2 นาที",
    info_maxRepeats_title: "จำนวนครั้งสูงสุดต่อวัน",
    info_maxRepeats_body: "จำนวนการเตือนสูงสุดต่อเพื่อนต่อวัน เพื่อไม่ให้แจ้งเตือนรบกวนทั้งคืน ค่าเริ่มต้น: 15 ครั้ง การกด “ส่งแล้ว” จะหยุดการเตือนซ้ำของวันนั้น",
    info_snooze_title: "พักเตือน (นาที)",
    info_snooze_body: "ระยะเวลารอก่อนเตือนอีกครั้งเมื่อกดพักเตือน ค่าเริ่มต้น: 10 นาที",
    info_timezone_title: "เขตเวลา",
    info_timezone_body: "การเตือนใช้เขตเวลานี้ในรูปแบบ IANA (เช่น Asia/Bangkok, Asia/Kolkata, UTC) ค่าเริ่มต้น: Asia/Bangkok เปลี่ยนได้หากเขตเวลาของคุณต่างออกไปหรือเดินทาง",
    info_templateName_title: "ชื่อเทมเพลต",
    info_templateName_body: "ป้ายสั้น ๆ เพื่อให้จำข้อความนี้ในรายการได้ เช่น “แบบตลก” เห็นเฉพาะคุณ",
    info_message_title: "ข้อความ",
    info_message_body: "ข้อความที่จะแสดงเมื่อการเตือนนี้ทำงาน เมื่อแตะ “คัดลอกข้อความ + เปิด TikTok” เราจะคัดลอกให้คุณนำไปวางใน TikTok เอง — เราไม่เคยส่งข้อความแทนคุณ"
  }
};

let currentLang = localStorage.getItem(LANG_KEY) === "th" ? "th" : "en";

function t(key, vars = {}) {
  let s = (I18N[currentLang] && I18N[currentLang][key]) || I18N.en[key] || key;
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

function applyI18n() {
  document.documentElement.lang = currentLang;
  $$("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  $$("[data-i18n-html]").forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
  $$("[data-i18n-ph]").forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
  $$("[data-i18n-aria]").forEach((el) => { el.setAttribute("aria-label", t(el.dataset.i18nAria)); });
  $$(".lang-btn").forEach((b) => b.classList.toggle("active", b.dataset.setlang === currentLang));
}

function setLang(lang) {
  if (!["en", "th"].includes(lang)) return;
  currentLang = lang;
  localStorage.setItem(LANG_KEY, lang);
  applyI18n();
  renderSteps();
  renderProfile();
  renderFriends();
  renderTemplates();
  renderTodayStreak();
  refreshPushStatus();
  updateOnboardingStepOf();
  renderOnboardingStep2State();
  updateGoogleStatusText();
  updateTemplateSaveLabel();
  refreshAllDirty();
}

function renderSteps() {
  const list = $("#stepsList");
  if (!list) return;
  const cfg = state.config || {};
  const steps = currentLang === "th" || !cfg.steps?.length
    ? [1, 2, 3].map((i) => ({ title: t(`step${i}Title`), text: t(`step${i}Text`) }))
    : cfg.steps;
  list.innerHTML = steps.map((s) => `<li><strong>${escapeHtml(s.title)}</strong><span>${escapeHtml(s.text)}</span></li>`).join("");
  const desc = $("#landingDescription");
  if (desc) desc.textContent = currentLang === "th" ? t("appDescription") : (cfg.description || t("appDescription"));
}

function updateGoogleStatusText() {
  const s = $("#googleStatus");
  if (!s) return;
  if (!state.config?.googleClientId) s.textContent = t("googleNotConfigured");
  else s.textContent = state.user?.hasGoogle ? t("googleLinked") : t("googleLinkHint");
}

function renderSummary() {
  const u = state.user;
  if (!u) return;
  const line = t("settingsSummaryLine", {
    time: u.reminderTime || DEFAULTS.reminderTime,
    every: u.repeatIntervalMinutes ?? DEFAULTS.repeatIntervalMinutes,
    max: u.maxRepeats ?? DEFAULTS.maxRepeats,
    snooze: u.snoozeMinutes ?? DEFAULTS.snoozeMinutes,
    tz: u.timezone || DEFAULTS.timezone
  });
  const b = $("#settingsSummary"); if (b) b.textContent = line;
}

/* ---------- Dirty-state save buttons ---------- */
const dirtyBaselines = { profile: null, settings: null, template: null };

function setSaveEnabled(btn, enabled) {
  if (!btn) return;
  btn.disabled = !enabled;
  btn.classList.toggle("is-clean", !enabled);
}
function sameValues(a, b) {
  return !!a && !!b && Object.keys(b).every((k) => String(a[k] ?? "") === String(b[k] ?? ""));
}
function validSettings(v) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(v.reminderTime || "")
    && Number(v.repeatIntervalMinutes) >= 1 && Number(v.maxRepeats) >= 1
    && Number(v.snoozeMinutes) >= 1 && String(v.timezone || "").trim() !== "";
}
function profileValues() {
  return { displayName: $("#pfDisplayName").value || "", tiktokUsername: $("#pfTiktok").value || "" };
}
function refreshProfileDirty() {
  const b = dirtyBaselines.profile;
  setSaveEnabled($("#saveProfileBtn"), !!b && !sameValues(profileValues(), b));
}
function settingsValues() {
  return {
    reminderTime: $("#setReminderTime").value || "",
    repeatIntervalMinutes: $("#setInterval").value || "",
    maxRepeats: $("#setMaxRepeats").value || "",
    snoozeMinutes: $("#setSnooze").value || "",
    timezone: $("#setTimezone").value || ""
  };
}
function fillSettingsInputs(u) {
  if (!u) return;
  $("#setReminderTime").value = u.reminderTime || DEFAULTS.reminderTime;
  $("#setInterval").value = u.repeatIntervalMinutes ?? DEFAULTS.repeatIntervalMinutes;
  $("#setMaxRepeats").value = u.maxRepeats ?? DEFAULTS.maxRepeats;
  $("#setSnooze").value = u.snoozeMinutes ?? DEFAULTS.snoozeMinutes;
  $("#setTimezone").value = u.timezone || DEFAULTS.timezone;
  dirtyBaselines.settings = settingsValues();
  refreshSettingsDirty();
}
function refreshSettingsDirty() {
  const b = dirtyBaselines.settings;
  const c = settingsValues();
  setSaveEnabled($("#saveSettingsBtn"), !!b && validSettings(c) && !sameValues(c, b));
}
function templateValues() {
  return {
    editId: $("#templateEditId").value || "",
    name: $("#templateName").value || "",
    body: $("#templateBody").value || "",
    isDefault: $("#templateDefault").checked
  };
}
function refreshTemplateDirty() {
  const c = templateValues();
  const b = dirtyBaselines.template;
  const valid = c.name.trim() !== "" && c.body.trim() !== "";
  const dirty = c.editId ? !sameValues(c, b) : true;
  setSaveEnabled($("#templateSaveBtn"), valid && !!b && dirty);
}
function updateTemplateSaveLabel() {
  const editing = !!$("#templateEditId")?.value;
  const btn = $("#templateSaveBtn");
  if (btn) btn.textContent = editing ? t("saveTemplate") : t("createTemplate");
  const title = $("#templateModalTitle");
  if (title) title.textContent = editing ? t("editTemplate") : t("addTemplate");
}
function resetTemplateForm() {
  const f = $("#templateForm");
  if (!f) return;
  f.reset();
  $("#templateEditId").value = "";
  $("#templateCancelEditBtn").hidden = true;
  dirtyBaselines.template = templateValues();
  updateTemplateSaveLabel();
  refreshTemplateDirty();
}
function refreshAddFriendDirty() {
  setSaveEnabled($("#inviteAddBtn"), !!$("#inviteInput").value.trim());
  setSaveEnabled($("#manualAddBtn"), !!$("#manualUsername").value.trim());
  setSaveEnabled($("#bulkAddBtn"), !!$("#bulkText").value.trim());
}
function refreshAllDirty() {
  refreshProfileDirty();
  refreshSettingsDirty();
  refreshTemplateDirty();
  refreshAddFriendDirty();
}

/* ---------- Generic modals + info popover ---------- */
function openModal(sel) {
  const m = $(sel);
  if (!m) return;
  m.hidden = false;
  document.body.classList.add("modal-open");
  m.querySelector("input, textarea")?.focus();
}
function closeModal(sel) {
  const m = $(sel);
  if (m) m.hidden = true;
  if (!$$(".modal-backdrop").some((x) => !x.hidden)) document.body.classList.remove("modal-open");
}
function openInfo(key) {
  const title = $("#infoTitle");
  const body = $("#infoBody");
  if (title) title.textContent = t(`info_${key}_title`);
  if (body) body.textContent = t(`info_${key}_body`);
  openModal("#infoModal");
}

function toast(msg, ms = 3200) {
  const el = $("#toast");
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { el.hidden = true; }, ms);
}

function token() { return localStorage.getItem(TOKEN_KEY) || ""; }
function setToken(t) { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); }

/* Returning users skip the landing page: once Start was clicked (or a
   session exists) we remember it and go straight into the app. */
function hasStarted() {
  try { return localStorage.getItem(STARTED_KEY) === "1"; } catch { return false; }
}
function markStarted() {
  try { localStorage.setItem(STARTED_KEY, "1"); } catch { /* private mode — landing will show again, harmless */ }
}

async function api(path, opts = {}) {
  const headers = { ...(opts.body instanceof FormData ? {} : { "Content-Type": "application/json" }), ...(opts.headers || {}) };
  if (token()) headers.Authorization = `Bearer ${token()}`;
  const res = await fetch(path, { ...opts, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

/* ---------- Views / routing ---------- */
function showView(name) {
  $("#view-landing").hidden = name !== "landing";
  $("#view-app").hidden = name !== "app";
  $("#view-action").hidden = name !== "action";
  window.scrollTo({ top: 0 });
}
function showTab(tab) {
  ["profile", "friends", "messages"].forEach((t) => { $(`#tab-${t}`).hidden = t !== tab; });
  $$(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
}

/* ---------- Auth ---------- */
function getGuestId() {
  let id = localStorage.getItem(GUEST_KEY);
  if (!id) {
    id = (crypto.randomUUID ? crypto.randomUUID() : `guest-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    localStorage.setItem(GUEST_KEY, id);
  }
  return id;
}

async function ensureSession() {
  if (token()) {
    try {
      const { user } = await api("/api/me");
      state.user = user;
      markStarted();
      return user;
    } catch { setToken(""); }
  }
  const data = await api("/api/auth/guest", {
    method: "POST",
    body: JSON.stringify({ guestId: getGuestId(), timezone: DEFAULTS.timezone })
  });
  setToken(data.token);
  state.user = data.user;
  markStarted();
  return data.user;
}

async function handleGoogleCredential(response) {
  try {
    const data = await api("/api/auth/google", {
      method: "POST",
      body: JSON.stringify({ credential: response.credential, timezone: DEFAULTS.timezone })
    });
    setToken(data.token);
    state.user = data.user;
    toast(data.linked ? t("googleLinkedToast") : t("welcomeBack"));
    await refreshAll();
  } catch (err) { toast(err.message); }
}

function initGoogle() {
  const box = $("#googleBtn");
  const status = $("#googleStatus");
  if (!state.config?.googleClientId) {
    box.innerHTML = `<button class="btn btn-ghost" type="button" disabled>${escapeHtml(t("loginWithGoogle"))}</button>`;
    status.textContent = t("googleNotConfigured");
    return;
  }
  const render = () => {
    if (!window.google?.accounts?.id) return false;
    google.accounts.id.initialize({ client_id: state.config.googleClientId, callback: handleGoogleCredential });
    google.accounts.id.renderButton(box, { theme: "outline", size: "large", text: "continue_with" });
    updateGoogleStatusText();
    return true;
  };
  if (!render()) {
    let tries = 0;
    const iv = setInterval(() => { if (render() || ++tries > 20) clearInterval(iv); }, 250);
  }
}

/* ---------- Profile ---------- */
function renderProfile() {
  const u = state.user;
  if (!u) return;
  $("#pfDisplayName").value = u.displayNameSource === "custom" ? u.customDisplayName : u.googleDisplayName;
  $("#pfDisplayName").placeholder = u.googleDisplayName && u.displayNameSource === "google"
    ? u.googleDisplayName
    : t("yourName");
  $("#pfTiktok").value = u.tiktokUsername || "";
  const img = $("#profileAvatar");
  if (u.profilePictureUrl) {
    img.src = u.profilePictureUrl;
    img.hidden = false;
    $("#avatarFallback").hidden = true;
  } else {
    img.hidden = true;
    $("#avatarFallback").hidden = false;
    $("#avatarFallback").textContent = (u.displayName || "?").trim().charAt(0).toUpperCase() || "?";
  }
  const box = $("#googleProfileBox");
  // Toggle buttons: either layer can become effective again, whichever is
  // not currently in use (custom <-> Google), as long as both exist.
  const canToggleName = u.hasGoogle && u.googleDisplayName && u.customDisplayName;
  const canTogglePic = u.hasGoogle && u.googleProfilePictureUrl && u.customProfilePictureUrl;
  const showGoogleInfo = u.hasGoogle && (u.googleDisplayName || u.googleProfilePictureUrl);
  box.hidden = !showGoogleInfo;
  const nameBtn = $("#revertNameBtn");
  nameBtn.hidden = !canToggleName;
  nameBtn.textContent = u.displayNameSource === "google" ? t("useCustomName") : t("useGoogleName");
  const picBtn = $("#revertPictureBtn");
  picBtn.hidden = !canTogglePic;
  picBtn.textContent = u.profilePictureSource === "google" ? t("useCustomPicture") : t("useGooglePicture");
  if (showGoogleInfo) {
    $("#googleProfileHint").textContent = t("googleProfileHintGeneric");
  }
  dirtyBaselines.profile = profileValues();
  refreshProfileDirty();
  fillSettingsInputs(u);
  renderSummary();
}

/* Avatar upload: clicking the avatar/badge opens the picker; selecting a
   file uploads immediately (no Save step) with a live preview first. The
   file input is reset on every selection so the same file can be picked
   again, and pictures can be replaced/switched any number of times. */
async function uploadProfilePicture(file) {
  if (!file) return;
  const previewUrl = URL.createObjectURL(file);
  const img = $("#profileAvatar");
  img.src = previewUrl;
  img.hidden = false;
  $("#avatarFallback").hidden = true;
  try {
    const fd = new FormData();
    fd.append("picture", file);
    const data = await api("/api/me/profile-picture", { method: "POST", body: fd });
    state.user = data.user;
    renderProfile();
    toast(t("pictureUpdated"));
  } catch (err) {
    toast(err.message);
    renderProfile(); // fall back to the server's current picture
  } finally {
    URL.revokeObjectURL(previewUrl);
  }
}

async function loadInvite() {
  try {
    // Ask the server to render the QR for THIS origin (window.location.origin
    // is https://…vercel.app in production, http://localhost:PORT locally),
    // so the QR code encodes exactly the link built below.
    const originParam = encodeURIComponent(window.location.origin);
    const inv = await api(`/api/me/invite?origin=${originParam}`);
    const code = inv.inviteCode;
    let link = `${window.location.origin}/?invite=${code}`;
    if (!window.location.origin || window.location.origin === "null") link = inv.inviteLink;
    $("#inviteCode").textContent = code;
    $("#inviteLink").value = link;
    const qr = $("#inviteQr");
    // Server QR is generated from the validated same origin; if it somehow
    // differs from the link above, prefer showing the server's QR+link pair
    // only when our local build is unavailable (handled by fallback above).
    qr.src = inv.qrDataUrl;
    qr.hidden = false;
  } catch { /* invite loads after session */ }
}

/* ---------- Friends ---------- */
function templateOptions(selectedId) {
  // Only real templates from GET /api/templates (the seeded default is a
  // real document sorted first) — no synthetic empty "Default template"
  // option, which would duplicate it. De-duplicated by id.
  const sorted = [...new Map(state.templates.map((tpl) => [tpl.id, tpl])).values()]
    .sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || new Date(a.createdAt) - new Date(b.createdAt));
  // Null/unknown (deleted) assignment falls back to the current default.
  const defaultTpl = sorted.find((tpl) => tpl.isDefault) || sorted[0] || null;
  const effectiveId = selectedId && sorted.some((tpl) => tpl.id === selectedId)
    ? selectedId
    : (defaultTpl?.id || "");
  return sorted
    .map((tpl) => `<option value="${tpl.id}" ${tpl.id === effectiveId ? "selected" : ""}>${escapeHtml(tpl.name)}</option>`)
    .join("");
}

function renderFriends() {
  const wrap = $("#friendsList");
  if (!state.friends.length) {
    wrap.innerHTML = `<div class="empty">${escapeHtml(t("noFriends"))}</div>`;
    return;
  }
  wrap.innerHTML = "";
  for (const f of state.friends) {
    const el = document.createElement("div");
    el.className = "card friend-item";
    const avatarUrl = f.avatarUrl || f.picture || "";
    const initial = String(f.displayName || f.tiktokUsername || "?").trim().charAt(0).toUpperCase() || "?";
    const avatarHtml = avatarUrl
      ? `<img class="friend-avatar" src="${escapeHtml(avatarUrl)}" alt="" loading="lazy" onerror="this.onerror=null;this.hidden=true;this.nextElementSibling.hidden=false;" /><span class="friend-avatar friend-avatar-fallback" hidden aria-hidden="true">${escapeHtml(initial)}</span>`
      : `<span class="friend-avatar friend-avatar-fallback" aria-hidden="true">${escapeHtml(initial)}</span>`;
    const showName = f.displayName && f.displayName.toLowerCase() !== String(f.tiktokUsername || "").toLowerCase();
    el.innerHTML = `
      <div class="friend-main">
        <div class="friend-head">
          ${avatarHtml}
          <div class="friend-id">
            ${showName ? `<div class="friend-name">${escapeHtml(f.displayName)}</div>` : ""}
            <div><strong>@${escapeHtml(f.tiktokUsername)}</strong>
            <span class="badge">${f.source}</span>
            ${f.linkedUser ? `<span class="badge">${escapeHtml(t("usesApp"))}</span>` : ""}</div>
          </div>
        </div>
        <label style="margin:4px 0 0">${escapeHtml(t("messageTemplateLabel"))}
          <select data-template-for="${f.id}">${templateOptions(f.messageTemplate)}</select>
        </label>
      </div>
      <label class="switch" title="${escapeHtml(t("notificationsForFriend"))}">
        <input type="checkbox" data-notify-for="${f.id}" ${f.notificationsEnabled ? "checked" : ""} />
        <span></span>
      </label>
      <button class="icon-btn" data-delete-friend="${f.id}" type="button" aria-label="${escapeHtml(t("removeFriend", { username: f.tiktokUsername }))}">✕</button>`;
    wrap.appendChild(el);
  }
  wrap.querySelectorAll("[data-notify-for]").forEach((input) => {
    input.addEventListener("change", async () => {
      try {
        await api(`/api/friends/${input.dataset.notifyFor}`, {
          method: "PATCH", body: JSON.stringify({ notificationsEnabled: input.checked })
        });
        toast(input.checked ? t("notifOn") : t("notifOff"));
      } catch (e) { toast(e.message); input.checked = !input.checked; }
    });
  });
  wrap.querySelectorAll("[data-template-for]").forEach((sel) => {
    sel.addEventListener("change", async () => {
      try {
        await api(`/api/friends/${sel.dataset.templateFor}`, {
          method: "PATCH", body: JSON.stringify({ messageTemplate: sel.value || null })
        });
        toast(t("templateAssigned"));
      } catch (e) { toast(e.message); }
    });
  });
  wrap.querySelectorAll("[data-delete-friend]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!confirm(t("removeFriendConfirm"))) return;
      try { await api(`/api/friends/${btn.dataset.deleteFriend}`, { method: "DELETE" }); await loadFriends(); }
      catch (e) { toast(e.message); }
    });
  });
}

async function loadFriends() {
  const data = await api("/api/friends");
  state.friends = data.friends;
  renderFriends();
  renderTodayStreak();
  void loadTodayStreakStatus();
}

/* ---------- Add Friend modal ---------- */
function showAddTab(tab) {
  $$("[data-add-tab]").forEach((b) => {
    const active = b.dataset.addTab === tab;
    b.classList.toggle("active", active);
    b.setAttribute("aria-selected", String(active));
  });
  $$("[data-add-panel]").forEach((p) => { p.hidden = p.dataset.addPanel !== tab; });
}

function openAddFriendModal(tab = "invite") {
  showAddTab(tab);
  openModal("#addFriendModal");
  const firstInput = $("#addFriendModal").querySelector(`[data-add-panel="${tab}"] input, [data-add-panel="${tab}"] textarea`);
  firstInput?.focus();
}

function closeAddFriendModal() {
  closeModal("#addFriendModal");
}

/* ---------- Templates ---------- */
function renderTemplates() {
  const wrap = $("#templatesList");
  if (!wrap) return;
  // Default template first, then oldest first — same list style as Friends.
  const sorted = [...state.templates].sort((a, b) =>
    Number(b.isDefault) - Number(a.isDefault) || new Date(a.createdAt) - new Date(b.createdAt));
  if (!sorted.length) {
    wrap.innerHTML = `<div class="empty">${escapeHtml(t("noTemplates"))}</div>`;
    return;
  }
  const onlyOne = sorted.length === 1;
  wrap.innerHTML = sorted.map((tpl) => {
    // The sole default (or the only remaining template) cannot be deleted
    // until another template is made the default via its Edit modal.
    const protectedTpl = onlyOne || tpl.isDefault;
    return `
    <div class="card template-item">
      <div style="flex:1">
        <strong>${escapeHtml(tpl.name)}</strong>${tpl.isDefault ? `<span class="badge">${escapeHtml(t("defaultBadge"))}</span>` : ""}
        <p style="white-space:pre-wrap;margin:6px 0 0">${escapeHtml(tpl.body)}</p>
      </div>
      <div class="tpl-actions">
        <button class="icon-btn" data-edit-template="${tpl.id}" type="button">${escapeHtml(t("edit"))}</button>
        <button class="icon-btn" data-delete-template="${tpl.id}" type="button" ${protectedTpl ? "disabled" : ""} ${protectedTpl ? `title="${escapeHtml(t("cannotDeleteTemplate"))}"` : ""}>${escapeHtml(t("delete"))}</button>
      </div>
    </div>`;
  }).join("");
  wrap.querySelectorAll("[data-edit-template]").forEach((b) => b.addEventListener("click", () => {
    const tpl = state.templates.find((x) => x.id === b.dataset.editTemplate);
    if (!tpl) return;
    $("#templateEditId").value = tpl.id;
    $("#templateName").value = tpl.name;
    $("#templateBody").value = tpl.body;
    $("#templateDefault").checked = tpl.isDefault;
    $("#templateCancelEditBtn").hidden = false;
    dirtyBaselines.template = templateValues();
    updateTemplateSaveLabel();
    refreshTemplateDirty();
    openModal("#templateModal");
  }));
  wrap.querySelectorAll("[data-delete-template]").forEach((b) => b.addEventListener("click", async () => {
    if (!confirm(t("deleteTplConfirm"))) return;
    try { await api(`/api/templates/${b.dataset.deleteTemplate}`, { method: "DELETE" }); await loadTemplates(); }
    catch (e) { toast(e.message); }
  }));
}

async function loadTemplates() {
  const data = await api("/api/templates");
  state.templates = data.templates;
  renderTemplates();
  renderSummary();
  renderFriends();
}

/* ---------- Push ---------- */
function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

function pushSupported() {
  return typeof window !== "undefined"
    && "Notification" in window
    && "PushManager" in window
    && "serviceWorker" in navigator;
}

/* Button states for the Notifications card (toggle):
   prompt (v1.0.5 default intent: supported but permission undecided / not
   subscribed) -> prominent pink "Enable notifications", Send test push
   disabled-gray. on -> pink "Notifications enabled (Tap to turn off)",
   Send test push active pink. off/denied -> gray "Enable notifications".
   unsupported -> gray disabled. aria-pressed always reflects the real
   subscribed+granted state. */
function renderPushButtons(mode) {
  const enableBtn = $("#enablePushBtn");
  const testBtn = $("#testPushBtn");
  if (!enableBtn || !testBtn) return;
  enableBtn.classList.remove("btn-push-off", "btn-push-tint", "btn-push-on", "btn-push-prompt", "is-clean", "btn-secondary", "btn-primary");
  testBtn.classList.remove("btn-push-off", "btn-push-tint", "btn-push-on", "btn-push-prompt", "is-clean", "btn-ghost", "btn-secondary", "btn-primary");
  enableBtn.setAttribute("aria-pressed", String(mode === "on"));
  if (mode === "on") {
    enableBtn.classList.add("btn-push-on");
    enableBtn.disabled = false;
    enableBtn.textContent = t("notificationsEnabledTapOff");
    testBtn.classList.add("btn-primary");
    testBtn.disabled = false;
  } else if (mode === "prompt") {
    enableBtn.classList.add("btn-push-prompt");
    enableBtn.disabled = false;
    enableBtn.textContent = t("enableNotifications");
    testBtn.classList.add("is-clean");
    testBtn.disabled = true;
  } else {
    enableBtn.classList.add("btn-push-off");
    enableBtn.disabled = mode === "unsupported";
    enableBtn.textContent = t("enableNotifications");
    testBtn.classList.add("is-clean");
    testBtn.disabled = true;
  }
}

function setPushLoading(btn, labelKey) {
  btn.disabled = true;
  btn.innerHTML = `<span class="push-spinner" aria-hidden="true"></span>${escapeHtml(t(labelKey))}`;
}

/* Prefer the already-registered active service worker; only wait for
   `ready` (or register) when there is none — avoids a slow .ready wait
   on every status check / toggle. */
async function getPushRegistration() {
  const existing = await navigator.serviceWorker.getRegistration().catch(() => null);
  if (existing?.active) return existing;
  const ready = await navigator.serviceWorker.ready.catch(() => null);
  return ready || existing;
}

async function refreshPushStatus() {
  const el = $("#pushStatus");
  if (!el) return;
  if (!pushSupported()) {
    el.textContent = t("pushUnsupported");
    renderPushButtons("unsupported");
    return;
  }
  try {
    const reg = await getPushRegistration();
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    if (sub && Notification.permission === "granted") {
      el.textContent = t("pushEnabled");
      renderPushButtons("on");
    } else if (Notification.permission === "denied") {
      el.textContent = t("pushBlocked");
      renderPushButtons("off");
    } else {
      // Default (v1.0.5): undecided permission or granted-but-unsubscribed is
      // rendered as the prominent ON/prompted state, ready to tap.
      el.textContent = t("pushPrompt");
      renderPushButtons("prompt");
    }
  } catch {
    renderPushButtons("prompt");
  }
}

/* Subscribe this device to push (permission prompt + PushManager + backend
   row). Shared by the Reminders toggle and the onboarding gate; callers must
   have a session (token) before calling. Returns a result object instead of
   toasting so onboarding can keep its blocking modal up on failure:
   { ok:true } | { ok:false, reason: unsupported|no-config|denied|dismissed|error, error? } */
async function subscribeToPush() {
  if (!pushSupported()) return { ok: false, reason: "unsupported" };
  if (!state.config?.vapidPublicKey) return { ok: false, reason: "no-config" };
  try {
    const reg = await getPushRegistration();
    let sub = reg ? await reg.pushManager.getSubscription().catch(() => null) : null;
    if (sub && Notification.permission === "granted") {
      await api("/api/push/subscribe", { method: "POST", body: JSON.stringify({ subscription: sub.toJSON() }) });
      return { ok: true, subscription: sub };
    }
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      return { ok: false, reason: permission === "denied" ? "denied" : "dismissed" };
    }
    const reg2 = reg || await navigator.serviceWorker.register("/sw.js");
    sub = await reg2.pushManager.getSubscription().catch(() => null);
    if (!sub) {
      // Some browsers (headless/desktop without a push service) never settle
      // subscribe(); race a timeout so callers surface the fallback instead
      // of spinning forever.
      const subscribePromise = reg2.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(state.config.vapidPublicKey)
      });
      sub = await Promise.race([
        subscribePromise,
        new Promise((_, reject) => setTimeout(() => reject(new Error("Push subscription timed out")), 15000))
      ]);
    }
    await api("/api/push/subscribe", { method: "POST", body: JSON.stringify({ subscription: sub.toJSON() }) });
    return { ok: true, subscription: sub };
  } catch (e) {
    return { ok: false, reason: "error", error: e };
  }
}

async function togglePushNotifications() {
  const enableBtn = $("#enablePushBtn");
  if (!enableBtn || enableBtn.disabled) return;
  try {
    const reg = await getPushRegistration();
    const existingSub = reg ? await reg.pushManager.getSubscription().catch(() => null) : null;
    const isOn = !!(existingSub && Notification.permission === "granted");

    if (isOn) {
      // ON -> OFF: instant loading feedback, remove backend row, unsubscribe.
      setPushLoading(enableBtn, "disablingNotifications");
      try {
        await api("/api/push/unsubscribe", { method: "POST", body: JSON.stringify({ endpoint: existingSub.endpoint }) });
      } catch { /* backend cleanup is best-effort; local unsubscribe still runs */ }
      await existingSub.unsubscribe();
      toast(t("notificationsDisabledToast"));
      await refreshPushStatus();
      return;
    }

    // OFF -> ON: instant loading feedback before any async work.
    if (!state.config?.vapidPublicKey) return toast(t("pushNoConfig"));
    setPushLoading(enableBtn, "enablingNotifications");
    const result = await subscribeToPush();
    if (result.ok) {
      toast(t("pushEnabledToast"));
    } else if (result.reason === "unsupported") {
      toast(t("pushUnsupported"));
    } else if (result.reason === "no-config") {
      toast(t("pushNoConfig"));
    } else if (result.reason === "error") {
      toast(result.error?.message ? String(result.error.message) : t("pushDenied"));
    } else {
      toast(t("pushDenied"));
    }
    await refreshPushStatus();
  } catch (e) { toast(e.message); refreshPushStatus(); }
}

/* ---------- Onboarding (v1.0.5): Add to Home Screen -> mandatory notifications ---------- */
let onboardingStep = 1;
let onboardingBusy = false;
let onboardingDismissed = false; // permission prompt was dismissed (not denied) in onboarding
let onboardingFallback = false; // unsupported/failing browser: let the user continue with a warning
let deferredInstallPrompt = null;

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  const btn = $("#onboardingInstallBtn");
  if (btn && onboardingStep === 1) btn.hidden = false;
});

function onboardingDone() {
  try { return localStorage.getItem(ONBOARDING_KEY) === "1"; } catch { return false; }
}
function markOnboardingDone() {
  try { localStorage.setItem(ONBOARDING_KEY, "1"); } catch { /* private mode — popup will show again, harmless */ }
}
function isStandalone() {
  return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches)
    || window.navigator.standalone === true;
}
function updateOnboardingStepOf() {
  const el = $("#onboardingStepOf");
  if (el) el.textContent = t("onboardingStepOf", { current: onboardingStep, total: 2 });
}
function showOnboardingStep(n) {
  onboardingStep = n === 2 ? 2 : 1;
  const s1 = $("#onboardingStep1");
  const s2 = $("#onboardingStep2");
  if (s1) s1.hidden = onboardingStep !== 1;
  if (s2) s2.hidden = onboardingStep !== 2;
  updateOnboardingStepOf();
  if (onboardingStep === 1) {
    const note = $("#onboardingInstalledNote");
    if (note) {
      note.hidden = !isStandalone();
      if (!note.hidden) note.textContent = t("onboardingAlreadyInstalled");
    }
    const installBtn = $("#onboardingInstallBtn");
    if (installBtn) installBtn.hidden = !deferredInstallPrompt;
  } else {
    renderOnboardingStep2State();
  }
}
function renderOnboardingStep2State() {
  const modal = $("#onboardingModal");
  if (!modal || modal.hidden) return;
  const unsupported = !pushSupported();
  const denied = typeof Notification !== "undefined" && Notification.permission === "denied";
  const blocked = $("#onboardingBlocked");
  const unsup = $("#onboardingUnsupported");
  const fallback = $("#onboardingFallback");
  const enableBtn = $("#onboardingEnableBtn");
  const continueBtn = $("#onboardingContinueBtn");
  const showFallback = !unsupported && onboardingFallback;
  if (blocked) blocked.hidden = !(denied || onboardingDismissed);
  if (unsup) unsup.hidden = !unsupported;
  if (fallback) fallback.hidden = !showFallback;
  if (enableBtn) enableBtn.hidden = unsupported;
  if (continueBtn) continueBtn.hidden = !(unsupported || showFallback);
}
function maybeShowOnboarding() {
  if (onboardingDone()) return false;
  onboardingFallback = false;
  onboardingDismissed = false;
  showOnboardingStep(1);
  openModal("#onboardingModal");
  return true;
}
async function completeOnboarding(viaFallback) {
  markOnboardingDone();
  closeModal("#onboardingModal");
  toast(viaFallback ? t("onboardingSkippedToast") : t("pushEnabledToast"));
  await refreshPushStatus();
  // Landing case: the user hadn't entered the app yet, so take them in now.
  if ($("#view-app")?.hidden && $("#view-action")?.hidden) {
    try { await enterApp(); } catch (e) { toast(e.message); }
  }
}
async function handleOnboardingEnable() {
  const enableBtn = $("#onboardingEnableBtn");
  const retryBtn = $("#onboardingRetryBtn");
  if (onboardingBusy) return;
  onboardingBusy = true;
  onboardingFallback = false;
  if (enableBtn) setPushLoading(enableBtn, "enablingNotifications");
  if (retryBtn) retryBtn.disabled = true;
  try {
    if (!token()) await ensureSession();
    const result = await subscribeToPush();
    if (result.ok) {
      onboardingBusy = false;
      await completeOnboarding(false);
      return;
    }
    if (result.reason === "denied" || result.reason === "dismissed") {
      // Blocking state: stay in the modal until notifications are actually on.
      onboardingDismissed = result.reason === "dismissed";
    } else {
      // Unsupported desktop/testing browsers and other setup failures get a
      // clear warning plus a Continue option instead of a dead end.
      onboardingFallback = true;
      onboardingDismissed = false;
    }
  } catch (e) {
    onboardingFallback = true;
    onboardingDismissed = false;
  } finally {
    onboardingBusy = false;
    if (enableBtn) {
      enableBtn.disabled = false;
      enableBtn.textContent = t("enableNotifications");
    }
    if (retryBtn) retryBtn.disabled = false;
    renderOnboardingStep2State();
  }
}
// If the user enables notifications in browser/device settings and comes back,
// finish onboarding automatically instead of forcing another tap.
async function tryAutoCompleteOnboarding() {
  const modal = $("#onboardingModal");
  if (!modal || modal.hidden || onboardingStep !== 2 || onboardingBusy) return;
  if (!pushSupported() || Notification.permission !== "granted") return;
  onboardingBusy = true;
  try {
    if (!token()) await ensureSession();
    const result = await subscribeToPush();
    if (result.ok) {
      onboardingBusy = false;
      await completeOnboarding(false);
    }
  } catch { /* stay on the blocking modal; Retry remains available */ }
  onboardingBusy = false;
}

/* ---------- Today's Streak Status (Reminders page "Sent today" button) ---------- */
let todaySentBusy = false;
function todayDateKey() {
  const tz = state.user?.timezone || DEFAULTS.timezone;
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(new Date());
    const get = (p) => parts.find((x) => x.type === p)?.value || "";
    return `${get("year")}-${get("month")}-${get("day")}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}
function localSentFlagDate() {
  try { return localStorage.getItem(SENT_TODAY_KEY) || ""; } catch { return ""; }
}
function setLocalSentFlag(dateKey) {
  try { localStorage.setItem(SENT_TODAY_KEY, dateKey); } catch { /* private mode — server status still wins */ }
}
function renderTodayStreak() {
  const btn = $("#todaySentBtn");
  const hint = $("#todayStreakHint");
  const badge = $("#todayStreakBadge");
  const card = $("#todayStreakCard");
  if (!btn || !hint) return;
  const total = state.friends.length;
  let done = state.todayStatus.done;
  // Before the server status loads, trust today's local flag for instant paint;
  // a mismatched flag (next day) resets to not-sent automatically.
  if (!state.todayStatus.loaded && localSentFlagDate() === todayDateKey() && total > 0) done = total;
  const allDone = total > 0 && done >= total;
  btn.classList.toggle("is-done", allDone);
  btn.classList.toggle("btn-success", !allDone);
  if (card) card.classList.toggle("done", allDone);
  if (badge) {
    badge.hidden = !(total > 0 && state.todayStatus.loaded);
    if (!badge.hidden) badge.textContent = t("todayStreakProgress", { done, total });
  }
  if (total === 0) {
    btn.disabled = true;
    btn.textContent = t("sentTodayBtn");
    hint.textContent = t("todayStreakHintNone");
  } else if (allDone) {
    btn.disabled = true; // prevents spamming for the rest of today
    btn.textContent = t("sentTodayDone");
    hint.textContent = t("todayStreakHintDone");
  } else {
    btn.disabled = todaySentBusy;
    btn.textContent = t("sentTodayBtn");
    hint.textContent = t("todayStreakHintPending");
  }
}
async function loadTodayStreakStatus() {
  if (!token() || !state.friends.length) {
    state.todayStatus = { done: 0, total: state.friends.length, loaded: false, completedIds: new Set() };
    renderTodayStreak();
    return;
  }
  const friends = [...state.friends];
  renderTodayStreak(); // instant paint (local flag if already sent today)
  try {
    const results = await Promise.allSettled(
      friends.map((f) => api(`/api/reminders/by-friend/${f.id}/today`))
    );
    const completedIds = new Set();
    let allFulfilled = true;
    results.forEach((r, i) => {
      if (r.status === "fulfilled") { if (r.value?.completed) completedIds.add(friends[i].id); }
      else allFulfilled = false;
    });
    let done = completedIds.size;
    if (!allFulfilled && localSentFlagDate() === todayDateKey()) done = friends.length;
    state.todayStatus = { done, total: friends.length, loaded: allFulfilled, completedIds };
    if (done >= friends.length) setLocalSentFlag(todayDateKey());
  } catch {
    state.todayStatus = { done: 0, total: friends.length, loaded: false, completedIds: new Set() };
  }
  renderTodayStreak();
}
async function markAllStreaksSentToday() {
  const btn = $("#todaySentBtn");
  if (todaySentBusy || !state.friends.length) return;
  if (state.todayStatus.loaded && state.todayStatus.done >= state.friends.length) return;
  const pending = state.todayStatus.loaded
    ? state.friends.filter((f) => !state.todayStatus.completedIds.has(f.id))
    : [...state.friends];
  if (!pending.length) return;
  todaySentBusy = true;
  if (btn) { btn.disabled = true; btn.textContent = t("loading"); }
  try {
    // Existing mark-sent route (same one the notification action page uses),
    // once per pending friend: marks today's run complete so repeats stop.
    const results = await Promise.allSettled(
      pending.map((f) => api(`/api/reminders/by-friend/${f.id}/complete`, { method: "POST", body: JSON.stringify({}) }))
    );
    const failed = results.filter((r) => r.status === "rejected");
    if (failed.length) {
      toast(failed[0].reason?.message || t("markedSent"));
      todaySentBusy = false;
      await loadTodayStreakStatus();
      return;
    }
    setLocalSentFlag(todayDateKey());
    state.todayStatus = {
      done: state.friends.length,
      total: state.friends.length,
      loaded: true,
      completedIds: new Set(state.friends.map((f) => f.id))
    };
    todaySentBusy = false;
    renderTodayStreak(); // button flips to the green/pink "Sent today ✓" state
    toast(t("markedSent"));
    // Keep the notification action page in sync if it's open for a friend.
    if (state.action?.friendId) {
      $("#sentBtn").disabled = true;
      $("#actionStatus").textContent = t("alreadySent");
    }
  } catch (e) {
    todaySentBusy = false;
    renderTodayStreak();
    toast(e.message);
  }
}

/* ---------- Action page ---------- */
async function openAction(friendId) {
  showView("action");
  $("#actionStatus").textContent = t("loading");
  try {
    if (!token()) await ensureSession();
    const data = await api(`/api/reminders/by-friend/${friendId}/today`);
    state.action = { friendId, data };
    $("#actionUsername").textContent = `@${data.friend.tiktokUsername}`;
    $("#actionMessage").textContent = data.message;
    $("#actionTemplateName").textContent = data.templateName ? t("actionTemplateLabel", { name: data.templateName }) : t("usingDefaultMessage");
    $("#actionStatus").textContent = data.completed
      ? t("alreadySent")
      : data.snoozedUntil ? t("snoozedUntil", { time: new Date(data.snoozedUntil).toLocaleTimeString(currentLang === "th" ? "th-TH" : "en-US") }) : "";
    $("#sentBtn").disabled = data.completed;
  } catch (e) {
    $("#actionStatus").textContent = e.message;
  }
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
  }
  const ta = document.createElement("textarea");
  ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
  document.body.appendChild(ta); ta.select();
  let ok = false;
  try { ok = document.execCommand("copy"); } catch { /* noop */ }
  ta.remove();
  return ok;
}

/* ---------- Boot ---------- */
function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

async function refreshAll() {
  renderProfile();
  initGoogle();
  await Promise.allSettled([loadInvite(), loadFriends(), loadTemplates(), refreshPushStatus()]);
}

async function enterApp() {
  await ensureSession();
  showView("app");
  showTab("profile");
  await refreshAll();
  const pending = sessionStorage.getItem(INVITE_KEY);
  if (pending) {
    sessionStorage.removeItem(INVITE_KEY);
    $("#inviteInput").value = pending;
    showTab("friends");
    openAddFriendModal("invite");
    toast(t("inviteFilled"));
  }
}

function bindEvents() {
  $("#startBtn").addEventListener("click", async () => {
    $("#startBtn").disabled = true;
    try {
      await enterApp();
      maybeShowOnboarding();
    } catch (e) { toast(e.message); } finally { $("#startBtn").disabled = false; }
  });

  $$(".nav-btn").forEach((b) => b.addEventListener("click", () => {
    showTab(b.dataset.tab);
    if (b.dataset.tab === "messages") void loadTodayStreakStatus();
  }));

  /* Onboarding (v1.0.5) */
  $("#onboardingNextBtn")?.addEventListener("click", () => showOnboardingStep(2));
  $("#onboardingBackBtn")?.addEventListener("click", () => showOnboardingStep(1));
  $("#onboardingEnableBtn")?.addEventListener("click", handleOnboardingEnable);
  $("#onboardingRetryBtn")?.addEventListener("click", handleOnboardingEnable);
  $("#onboardingContinueBtn")?.addEventListener("click", async () => { await completeOnboarding(true); });
  $("#onboardingInstallBtn")?.addEventListener("click", async () => {
    const prompt = deferredInstallPrompt;
    if (!prompt) return;
    deferredInstallPrompt = null;
    $("#onboardingInstallBtn").hidden = true;
    prompt.prompt();
    await prompt.userChoice.catch(() => null);
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) void tryAutoCompleteOnboarding();
  });
  window.addEventListener("focus", () => void tryAutoCompleteOnboarding());

  /* Today's Streak Status */
  $("#todaySentBtn")?.addEventListener("click", markAllStreaksSentToday);

  /* Language toggle + info popovers + generic modal closing */
  $$(".lang-btn").forEach((b) => b.addEventListener("click", () => setLang(b.dataset.setlang)));
  $$(".info-btn").forEach((b) => b.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    openInfo(b.dataset.info);
  }));
  $$(".modal-backdrop").forEach((m) => m.addEventListener("click", (e) => {
    if (m.id === "onboardingModal") return; // non-dismissible (v1.0.5 onboarding gate)
    if (e.target === m) closeModal(`#${m.id}`); // backdrop click
  }));
  $$("[data-close-modal]").forEach((b) => b.addEventListener("click", () => closeModal(`#${b.dataset.closeModal}`)));
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    $$(".modal-backdrop").forEach((m) => {
      if (m.id === "onboardingModal") return; // non-dismissible (v1.0.5 onboarding gate)
      if (!m.hidden) closeModal(`#${m.id}`);
    });
  });
  // Dirty tracking: any edit in a tracked form re-evaluates its save button.
  ["profileForm", "settingsForm", "templateForm", "inviteForm", "manualForm", "bulkForm"].forEach((id) => {
    const f = document.getElementById(id);
    f?.addEventListener("input", refreshAllDirty);
    f?.addEventListener("change", refreshAllDirty);
  });
  resetTemplateForm();

  /* Profile */
  $("#profileForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const body = { displayName: $("#pfDisplayName").value, tiktokUsername: $("#pfTiktok").value };
      const data = await api("/api/me", { method: "PATCH", body: JSON.stringify(body) });
      state.user = data.user;
      renderProfile();
      toast(t("profileSaved"));
    } catch (err) { toast(err.message); }
  });
  // Avatar (image, fallback initial, or camera badge) opens the picker.
  $("#avatarPickerBtn").addEventListener("click", () => $("#pfPicture").click());
  $("#pfPicture").addEventListener("change", (e) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = ''; // reset so picking the same/new file again always fires "change"
    if (file) uploadProfilePicture(file);
  });
  const revert = async (field, target) => {
    try {
      const data = await api("/api/me/revert-profile", { method: "POST", body: JSON.stringify({ field, target }) });
      state.user = data.user; renderProfile(); toast(t("profileSwitched"));
    } catch (e) { toast(e.message); }
  };
  $("#revertNameBtn").addEventListener("click", () =>
    revert("name", state.user?.displayNameSource === "google" ? "custom" : "google"));
  $("#revertPictureBtn").addEventListener("click", () =>
    revert("picture", state.user?.profilePictureSource === "google" ? "custom" : "google"));
  $("#copyInviteBtn").addEventListener("click", async () => {
    await copyText($("#inviteLink").value);
    toast(t("inviteCopied"));
  });

  /* Friends */
  $("#openAddFriendBtn").addEventListener("click", () => openAddFriendModal("invite"));
  $("#closeAddFriendBtn").addEventListener("click", closeAddFriendModal);
  $$("[data-add-tab]").forEach((b) => b.addEventListener("click", () => showAddTab(b.dataset.addTab)));

  $("#inviteForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const data = await api("/api/friends/by-invite", {
        method: "POST",
        body: JSON.stringify({ codeOrLink: $("#inviteInput").value, addBack: $("#addBackCheckbox").checked })
      });
      $("#inviteInput").value = "";
      await loadFriends();
      closeAddFriendModal();
      refreshAddFriendDirty();
      toast(data.addedBack ? t("friendAddedBack") : t("friendAddedInvite"));
    } catch (err) { toast(err.message); }
  });
  $("#manualForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await api("/api/friends", { method: "POST", body: JSON.stringify({ tiktokUsername: $("#manualUsername").value }) });
      $("#manualUsername").value = "";
      await loadFriends();
      closeAddFriendModal();
      refreshAddFriendDirty();
      toast(t("friendAdded"));
    } catch (err) { toast(err.message); }
  });
  $("#bulkForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const data = await api("/api/friends/bulk", { method: "POST", body: JSON.stringify({ text: $("#bulkText").value }) });
      $("#bulkText").value = "";
      await loadFriends();
      closeAddFriendModal();
      refreshAddFriendDirty();
      toast(t("bulkAdded", { added: data.added?.length ?? 0 }) + (data.duplicates?.length ? t("bulkDuplicates", { count: data.duplicates.length }) : ""));
    } catch (err) { toast(err.message); }
  });

  /* Templates + settings (compact page, forms live in modals) */
  $("#openTemplateModalBtn").addEventListener("click", () => {
    resetTemplateForm();
    openModal("#templateModal");
  });
  $("#openSettingsModalBtn").addEventListener("click", () => {
    fillSettingsInputs(state.user); // reopening resets to saved values
    openModal("#settingsModal");
  });
  $("#templateForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = $("#templateEditId").value;
    const payload = { name: $("#templateName").value.trim(), body: $("#templateBody").value.trim(), isDefault: $("#templateDefault").checked };
    try {
      if (id) await api(`/api/templates/${id}`, { method: "PATCH", body: JSON.stringify(payload) });
      else await api("/api/templates", { method: "POST", body: JSON.stringify(payload) });
      resetTemplateForm(); // baseline reset -> save button gray again
      closeModal("#templateModal");
      await loadTemplates();
      toast(t("templateSaved"));
    } catch (err) { toast(err.message); }
  });
  $("#templateCancelEditBtn").addEventListener("click", () => {
    resetTemplateForm();
    closeModal("#templateModal");
  });
  $("#settingsForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const data = await api("/api/me", {
        method: "PATCH",
        body: JSON.stringify({
          reminderTime: $("#setReminderTime").value,
          repeatIntervalMinutes: Number($("#setInterval").value),
          maxRepeats: Number($("#setMaxRepeats").value),
          snoozeMinutes: Number($("#setSnooze").value),
          timezone: $("#setTimezone").value.trim() || DEFAULTS.timezone
        })
      });
      state.user = data.user;
      renderProfile(); // resets settings baseline -> gray again
      closeModal("#settingsModal");
      toast(t("settingsSaved"));
    } catch (err) { toast(err.message); }
  });
  /* Push */
  $("#enablePushBtn").addEventListener("click", togglePushNotifications);
  $("#testPushBtn").addEventListener("click", async () => {
    try {
      const data = await api("/api/push/test", { method: "POST", body: JSON.stringify({}) });
      toast(data.delivered ? t("testSent") : t("testNoSub"));
    } catch (e) { toast(e.message); }
  });

  /* Action page */
  $("#copyOpenBtn").addEventListener("click", async () => {
    if (!state.action) return;
    const copied = await copyText(state.action.data.message);
    window.open(state.action.data.tiktokUrl, "_blank", "noopener");
    toast(copied ? t("copyOk") : t("copyFail"));
  });
  $("#sentBtn").addEventListener("click", async () => {
    if (!state.action) return;
    try {
      await api(`/api/reminders/by-friend/${state.action.friendId}/complete`, { method: "POST", body: JSON.stringify({}) });
      $("#sentBtn").disabled = true;
      $("#actionStatus").textContent = t("alreadySent");
      toast(t("markedSent"));
    } catch (e) { toast(e.message); }
  });
  $("#snoozeBtn").addEventListener("click", async () => {
    if (!state.action) return;
    try {
      const data = await api(`/api/reminders/by-friend/${state.action.friendId}/snooze`, { method: "POST", body: JSON.stringify({}) });
      $("#actionStatus").textContent = t("snoozedUntil", { time: new Date(data.snoozedUntil).toLocaleTimeString(currentLang === "th" ? "th-TH" : "en-US") });
      toast(t("snoozedToast"));
    } catch (e) { toast(e.message); }
  });
  $("#actionBackBtn").addEventListener("click", async () => {
    history.replaceState(null, "", "/");
    if (token()) { showView("app"); showTab("friends"); await refreshAll(); }
    else showView("landing");
  });
}

async function init() {
  try {
    const res = await fetch("/api/config");
    state.config = await res.json();
  } catch { state.config = {}; }
  const cfg = state.config || {};
  document.title = cfg.appName || document.title;
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (cfg.themeColor && themeMeta) themeMeta.setAttribute("content", cfg.themeColor);
  $$("[data-app-name]").forEach((el) => { el.textContent = cfg.appName || el.textContent; });
  if (cfg.version) $$(".app-version").forEach((el) => { el.textContent = `v${cfg.version}`; });
  if (cfg.tagline) document.querySelector('meta[name="description"]')?.setAttribute("content", cfg.tagline);
  applyI18n();
  renderSteps();

  const params = new URLSearchParams(location.search);
  const invite = params.get("invite");
  if (invite) {
    sessionStorage.setItem(INVITE_KEY, invite.toUpperCase());
    const banner = $("#inviteBanner");
    banner.hidden = false;
    banner.textContent = t("inviteBanner");
  }

  bindEvents();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }

  // "Sent today" resets automatically at local midnight (user's timezone).
  let lastTodayKey = todayDateKey();
  setInterval(() => {
    const nowKey = todayDateKey();
    if (nowKey !== lastTodayKey) {
      lastTodayKey = nowKey;
      state.todayStatus = { done: 0, total: state.friends.length, loaded: false, completedIds: new Set() };
      renderTodayStreak();
      if (token()) void loadTodayStreakStatus();
    }
  }, 30 * 1000);

  // Deep links first: a notification action URL opens the action page,
  // and an invite link is handled by enterApp() below.
  const actionMatch = location.hash.match(/^#\/action\/([\w-]+)/);
  if (actionMatch) {
    openAction(actionMatch[1]);
    return;
  }

  // Returning user (clicked Start before, or has a session): skip the
  // landing page and go straight into the app (Profile tab, or the
  // invite flow inside enterApp when ?invite= is present).
  if (hasStarted() || token()) {
    enterApp()
      .then(() => maybeShowOnboarding())
      .catch((err) => {
        toast(err.message);
        showView("landing");
        maybeShowOnboarding();
      });
    return;
  }

  showView("landing");
  // New users get the v1.0.5 onboarding gate right away (Add to Home Screen
  // -> mandatory notifications) over the landing page. Notification action
  // deep links above are exempt so a tap from a push always lands.
  maybeShowOnboarding();
  void refreshPushStatus(); // Reminders toggle defaults to ON/prompted
}

document.addEventListener("DOMContentLoaded", init);
