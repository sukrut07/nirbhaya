import type { SupportedLocale } from '@/types/api';

export const LOCALE_LABELS: Record<SupportedLocale, string> = {
  en: 'English',
  mr: 'मराठी',
  hi: 'हिन्दी',
};

export const UI_COPY: Record<
  SupportedLocale,
  {
    brandTagline: string;
    heroLine1: string;
    heroLine2: string;
    heroSubtitle: string;
    discoverCta: string;
    joinCta: string;
    welcomePrefix: string;
    yellowPing: string;
    redSos: string;
    helplineNote: string;
    disclaimers: string;
  }
> = {
  en: {
    brandTagline: 'WOMEN BACKING WOMEN',
    heroLine1: 'The freedom to move.',
    heroLine2: 'The power to belong.',
    heroSubtitle:
      'An everyday community platform for independent journeys, trusted circles, verified civic observations, and consent-based assistance across Pune.',
    discoverCta: 'Explore Nirbhaya',
    joinCta: 'Join the community',
    welcomePrefix: 'Welcome back',
    yellowPing: 'Yellow Ping',
    redSos: 'Red SOS',
    helplineNote: '112 Emergency · 181 Mahila Helpline',
    disclaimers:
      'Indicators reflect documented lighting, accessibility, transit connectivity, help-point coverage, and freshness—never guaranteed safety probabilities.',
  },
  mr: {
    brandTagline: 'महिलांचा महिलांना आधार',
    heroLine1: 'मुक्तपणे फिरण्याचे स्वातंत्र्य.',
    heroLine2: 'सोबत असण्याची ताकद.',
    heroSubtitle:
      'पुण्यातील सुरक्षित प्रवास, विश्वासू मंडळे, सत्यापित नागरी नोंदी आणि संमतीवर आधारित मदतीसाठी एक दैनंदिन समुदाय मंच.',
    discoverCta: 'निर्भया पहा',
    joinCta: 'समुदायात सामील व्हा',
    welcomePrefix: 'पुन्हा स्वागत',
    yellowPing: 'यलो पिंग',
    redSos: 'रेड SOS',
    helplineNote: '११२ आपत्कालीन · १८१ महिला हेल्पलाइन',
    disclaimers:
      'निर्देशांक फक्त नोंदवलेला प्रकाश, सुलभता, वाहतूक जोडणी, मदत केंद्रे आणि ताजेपणा दर्शवतात—सुरक्षिततेची हमी देत नाहीत.',
  },
  hi: {
    brandTagline: 'महिलाओं के साथ महिलाएँ',
    heroLine1: 'स्वतंत्र चलने की आज़ादी.',
    heroLine2: 'साथ जुड़ने की ताक़त.',
    heroSubtitle:
      'पुणे में स्वतंत्र यात्रा, विश्वसनीय सर्कल, सत्यापित नागरिक रिपोर्ट और सहमति-आधारित सहायता के लिए एक सामुदायिक मंच।',
    discoverCta: 'निर्भया देखें',
    joinCta: 'समुदाय से जुड़ें',
    welcomePrefix: 'वापसी पर स्वागत',
    yellowPing: 'येलो पिंग',
    redSos: 'रेड SOS',
    helplineNote: '112 आपातकालीन · 181 महिला हेल्पलाइन',
    disclaimers:
      'संकेतक केवल दर्ज रोशनी, सुगमता, परिवहन संपर्क, सहायता केंद्र कवरेज और ताजगी दिखाते हैं—सुरक्षा की गारंटी नहीं देते।',
  },
};

// App navigation and the new safety and location controls share one locale setting.
export const WORKSPACE_COPY = {
  en: {
    story: 'Our story', features: 'Features', community: 'Community', institutions: 'Institutions', resources: 'Resources',
    sandbox: 'Sandbox', signIn: 'Sign in', register: 'Join us', google: 'Continue with Google', dashboard: 'Open dashboard',
    sandboxCta: 'Try Civic Sandbox', howItWorks: 'How it works', language: 'Language',
    pauseMotion: 'Pause background animation', playMotion: 'Play background animation',
    nearby: 'Nearby map', enableLocation: 'Enable location', stopLocation: 'Stop location',
    locationOn: 'Device location active', locationOff: 'Location off', locationDenied: 'Location permission declined.',
    locationUnavailable: 'Location unavailable.', locationWaiting: 'Waiting for device location…',
    locationHelp: 'Enable location to centre the map and update nearby results. Precise coordinates stay in this tab.',
    pulse: 'Device continuity', online: 'Online', offline: 'Offline',
    call: 'Call', message: 'Message', friends: 'Friends and family', parents: 'Parents or primary family',
    womens: 'Mahila helpline', national: 'National emergency', chooseContact: 'Choose a contact',
    phoneHelp: 'Choose a recipient, then confirm the call on your phone.', smsHelp: 'Choose a recipient and review the draft in your messaging app.',
    close: 'Close', identity: 'Aadhaar verification', identityPending: 'Optional. Verification becomes available after provider approval. Do not enter an Aadhaar number here.',
  },
  mr: {
    story: 'आमची गोष्ट', features: 'सुविधा', community: 'समुदाय', institutions: 'संस्था', resources: 'संसाधने',
    sandbox: 'प्रात्यक्षिक', signIn: 'प्रवेश करा', register: 'सामील व्हा', google: 'Google ने पुढे जा', dashboard: 'कार्यपटल उघडा',
    sandboxCta: 'नागरी प्रात्यक्षिक पहा', howItWorks: 'कसे काम करते', language: 'भाषा',
    pauseMotion: 'पार्श्वभूमीची हालचाल थांबवा', playMotion: 'पार्श्वभूमीची हालचाल सुरू करा',
    nearby: 'जवळचा नकाशा', enableLocation: 'स्थान सुरू करा', stopLocation: 'स्थान बंद करा',
    locationOn: 'डिव्हाइसचे स्थान सुरू आहे', locationOff: 'स्थान बंद', locationDenied: 'स्थानाची परवानगी नाकारली.',
    locationUnavailable: 'स्थान उपलब्ध नाही.', locationWaiting: 'डिव्हाइसच्या स्थानाची प्रतीक्षा…',
    locationHelp: 'नकाशा आणि जवळचे निकाल बदलण्यासाठी स्थान सुरू करा. अचूक स्थान याच टॅबमध्ये राहते.',
    pulse: 'डिव्हाइसची स्थिती', online: 'ऑनलाइन', offline: 'ऑफलाइन',
    call: 'फोन करा', message: 'संदेश पाठवा', friends: 'मित्रमैत्रिणी आणि कुटुंब', parents: 'पालक किंवा मुख्य कुटुंबीय',
    womens: 'महिला हेल्पलाइन', national: 'राष्ट्रीय आपत्कालीन सेवा', chooseContact: 'संपर्क निवडा',
    phoneHelp: 'संपर्क निवडा आणि फोनवर कॉलची पुष्टी करा.', smsHelp: 'संपर्क निवडा आणि संदेश अॅपमध्ये मसुदा तपासा.',
    close: 'बंद करा', identity: 'आधार पडताळणी', identityPending: 'ऐच्छिक. सेवा प्रदात्याच्या मंजुरीनंतर पडताळणी उपलब्ध होईल. येथे आधार क्रमांक टाकू नका.',
  },
  hi: {
    story: 'हमारी कहानी', features: 'सुविधाएँ', community: 'समुदाय', institutions: 'संस्थाएँ', resources: 'संसाधन',
    sandbox: 'डेमो', signIn: 'साइन इन करें', register: 'जुड़ें', google: 'Google से जारी रखें', dashboard: 'डैशबोर्ड खोलें',
    sandboxCta: 'नागरिक डेमो देखें', howItWorks: 'कैसे काम करता है', language: 'भाषा',
    pauseMotion: 'पृष्ठभूमि एनीमेशन रोकें', playMotion: 'पृष्ठभूमि एनीमेशन चलाएँ',
    nearby: 'आसपास का नक्शा', enableLocation: 'लोकेशन चालू करें', stopLocation: 'लोकेशन बंद करें',
    locationOn: 'डिवाइस की लोकेशन चालू', locationOff: 'लोकेशन बंद', locationDenied: 'लोकेशन की अनुमति नहीं मिली।',
    locationUnavailable: 'लोकेशन उपलब्ध नहीं है।', locationWaiting: 'डिवाइस की लोकेशन का इंतज़ार…',
    locationHelp: 'नक्शे और आसपास के नतीजे बदलने के लिए लोकेशन चालू करें। सटीक स्थान इसी टैब में रहता है।',
    pulse: 'डिवाइस की स्थिति', online: 'ऑनलाइन', offline: 'ऑफ़लाइन',
    call: 'कॉल करें', message: 'संदेश भेजें', friends: 'दोस्त और परिवार', parents: 'माता-पिता या मुख्य पारिवारिक संपर्क',
    womens: 'महिला हेल्पलाइन', national: 'राष्ट्रीय आपात सेवा', chooseContact: 'संपर्क चुनें',
    phoneHelp: 'संपर्क चुनें और फ़ोन पर कॉल की पुष्टि करें।', smsHelp: 'संपर्क चुनें और मैसेजिंग ऐप में मसौदा देखें।',
    close: 'बंद करें', identity: 'आधार सत्यापन', identityPending: 'वैकल्पिक। सेवा प्रदाता की मंज़ूरी के बाद सत्यापन उपलब्ध होगा। यहाँ आधार नंबर दर्ज न करें।',
  },
} satisfies Record<SupportedLocale, Record<string, string>>;

export const DASHBOARD_TRANSLATIONS: Partial<Record<string, [string, string]>> = {
  Everyday: ['दैनंदिन', 'रोज़मर्रा'],
  Overview: ['आढावा', 'अवलोकन'],
  'Explore Map': ['नकाशा पहा', 'नक्शा देखें'],
  Journeys: ['प्रवास', 'यात्राएँ'],
  'Commute Pods': ['प्रवास गट', 'यात्रा समूह'],
  'Community & Trust': ['समुदाय आणि विश्वास', 'समुदाय और भरोसा'],
  'Community Feed': ['समुदाय चर्चा', 'सामुदायिक चर्चा'],
  Messages: ['संदेश', 'संदेश'],
  Events: ['कार्यक्रम', 'कार्यक्रम'],
  'Trust & Vouches': ['विश्वास आणि शिफारसी', 'भरोसा और सिफ़ारिशें'],
  'Referrals & QR': ['आमंत्रणे आणि QR', 'निमंत्रण और QR'],
  Contributions: ['योगदान', 'योगदान'],
  'Personal Protection': ['वैयक्तिक सुरक्षितता', 'व्यक्तिगत सुरक्षा'],
  'Safety Circles': ['विश्वासू मंडळे', 'विश्वसनीय सर्कल'],
  'Emergency SOS': ['आपत्कालीन SOS', 'आपातकालीन SOS'],
  'Device Continuity': ['डिव्हाइसची स्थिती', 'डिवाइस की स्थिति'],
  'Voice & Gemini AI': ['आवाज आणि Gemini AI', 'आवाज़ और Gemini AI'],
  'Civic & Privacy': ['नागरी सेवा आणि गोपनीयता', 'नागरिक सेवाएँ और गोपनीयता'],
  'Civic Reports': ['नागरी नोंदी', 'नागरिक रिपोर्ट'],
  'Private Vault': ['खाजगी संग्रह', 'निजी संग्रह'],
  'Help & 112/181': ['मदत आणि 112/181', 'मदद और 112/181'],
  Settings: ['सेटिंग्ज', 'सेटिंग्स'],
  Home: ['मुख्यपृष्ठ', 'होम'],
  Map: ['नकाशा', 'नक्शा'],
  Feed: ['चर्चा', 'चर्चा'],
  Reports: ['नोंदी', 'रिपोर्ट'],
};

export function dashboardLabel(label: string, locale: SupportedLocale) {
  return locale === 'en' ? label : DASHBOARD_TRANSLATIONS[label]?.[locale === 'mr' ? 0 : 1] ?? label;
}

export const AUTH_COPY = {
  en: {
    email: 'Email', password: 'Password', name: 'Full name', username: 'Username', remember: 'Keep me signed in',
    preset: 'Privacy preset', forgot: 'Forgot password?', reset: 'Reset your password', resetAction: 'Send reset link',
    finish: 'Finish your profile', continue: 'Save and continue', connecting: 'Connecting…',
    loginIntro: 'Pick up your journeys, community conversations, and trusted circles.',
    registerIntro: 'Set up a Nirbhaya profile and choose a sharing preset for your journeys.',
  },
  mr: {
    email: 'ईमेल', password: 'पासवर्ड', name: 'पूर्ण नाव', username: 'वापरकर्तानाव', remember: 'माझा प्रवेश कायम ठेवा',
    preset: 'गोपनीयता पर्याय', forgot: 'पासवर्ड विसरलात?', reset: 'पासवर्ड रीसेट करा', resetAction: 'रीसेट लिंक पाठवा',
    finish: 'प्रोफाइल पूर्ण करा', continue: 'जतन करा व पुढे जा', connecting: 'जोडत आहे…',
    loginIntro: 'तुमचे प्रवास, समुदाय चर्चा आणि विश्वासू मंडळे पहा.',
    registerIntro: 'निर्भया प्रोफाइल तयार करा आणि प्रवासासाठी माहिती शेअर करण्याचा पर्याय निवडा.',
  },
  hi: {
    email: 'ईमेल', password: 'पासवर्ड', name: 'पूरा नाम', username: 'यूज़रनेम', remember: 'मुझे साइन इन रखें',
    preset: 'गोपनीयता विकल्प', forgot: 'पासवर्ड भूल गए?', reset: 'पासवर्ड रीसेट करें', resetAction: 'रीसेट लिंक भेजें',
    finish: 'प्रोफ़ाइल पूरी करें', continue: 'सहेजें और आगे बढ़ें', connecting: 'कनेक्ट हो रहा है…',
    loginIntro: 'अपनी यात्राएँ, सामुदायिक बातचीत और विश्वसनीय सर्कल देखें।',
    registerIntro: 'निर्भया प्रोफ़ाइल बनाएँ और तय करें कि यात्रा की जानकारी कैसे साझा होगी।',
  },
} satisfies Record<SupportedLocale, Record<string, string>>;

export const NEARBY_COPY = {
  en: {
    sample: 'Pune sample directory', area: 'Current area', map: 'Nearby places map', category: 'Place categories',
    all: 'All nearby places', rail: 'Metro & rail', bus: 'Bus stops', support: 'Police & emergency services',
    directory: 'Nearest listed places', metro: 'Pune Metro route map', walk: 'Walk', road: 'Road', transit: 'Transit',
    empty: 'No matching places in the available directory for this area.',
  },
  mr: {
    sample: 'पुणे नमुना निर्देशिका', area: 'सध्याचा परिसर', map: 'जवळच्या ठिकाणांचा नकाशा', category: 'ठिकाणांचे प्रकार',
    all: 'सर्व जवळची ठिकाणे', rail: 'मेट्रो आणि रेल्वे', bus: 'बस थांबे', support: 'पोलीस आणि आपत्कालीन सेवा',
    directory: 'यादीतील सर्वात जवळची ठिकाणे', metro: 'पुणे मेट्रो मार्ग नकाशा', walk: 'पायी', road: 'रस्त्याने', transit: 'सार्वजनिक वाहतूक',
    empty: 'या परिसरासाठी उपलब्ध निर्देशिकेत कोणतेही जुळणारे ठिकाण सापडले नाही.',
  },
  hi: {
    sample: 'पुणे नमूना निर्देशिका', area: 'मौजूदा इलाका', map: 'आसपास की जगहों का नक्शा', category: 'जगहों की श्रेणियाँ',
    all: 'आसपास की सभी जगहें', rail: 'मेट्रो और रेल', bus: 'बस स्टॉप', support: 'पुलिस और आपात सेवाएँ',
    directory: 'सूची में सबसे पास की जगहें', metro: 'पुणे मेट्रो मार्ग का नक्शा', walk: 'पैदल', road: 'सड़क', transit: 'सार्वजनिक परिवहन',
    empty: 'इस इलाके के लिए उपलब्ध सूची में कोई जगह नहीं मिली।',
  },
} satisfies Record<SupportedLocale, Record<string, string>>;
