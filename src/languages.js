export const INDIAN_LANGUAGES = [
  {
    code: 'hi-IN',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    speaker: 'priya',
    samplePrompt: 'Aaj 3 set 12kg dumbbell curl kiye aur lunch mein 2 roti, dal, paneer bhurji khaya. Left shoulder thoda tight hai.'
  },
  {
    code: 'ta-IN',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    speaker: 'priya',
    samplePrompt: 'Innikku 3 set squats 40kg potten, breakfast-la 3 idli sambar sapten. Konjam knee soreness irukku.'
  },
  {
    code: 'te-IN',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    speaker: 'priya',
    samplePrompt: 'Eeroju 4 set push-ups mariyu 20 min treadmill walk chesanu. Lunch-lo rice, dal, boiled eggs thinnanu.'
  },
  {
    code: 'kn-IN',
    name: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    speaker: 'priya',
    samplePrompt: 'Ivattu bench press 3 set 30kg madide, mattu ragi mudde, sambar, curd thinde. Energy swalpa kammi ide.'
  },
  {
    code: 'ml-IN',
    name: 'Malayalam',
    nativeName: 'മലയാളം',
    speaker: 'priya',
    samplePrompt: 'Innu 3 set deadlift 50kg cheythu. Breakfast puttu kadala curry aayirunnu. Nalla fatigue thonnanu.'
  },
  {
    code: 'mr-IN',
    name: 'Marathi',
    nativeName: 'मराठी',
    speaker: 'priya',
    samplePrompt: 'Aaj gym madhye 3 set lat pulldown kele ani sakali poha ani 2 ukkadleli andi khalli. Back thodi dukhte aahe.'
  },
  {
    code: 'bn-IN',
    name: 'Bengali',
    nativeName: 'বাংলা',
    speaker: 'priya',
    samplePrompt: 'Aaj 3 set shoulder press 10kg korlam. Lunch-e bhat, dal, macher jhol kheyechi. Kal bhalo ghum hoyni.'
  },
  {
    code: 'gu-IN',
    name: 'Gujarati',
    nativeName: 'ગુજરાતી',
    speaker: 'priya',
    samplePrompt: 'Aaje 30 minute brisk walk ane 3 set lunges karya. Saware thepla ane dahi khadhu. Protein vadharvu chhe.'
  },
  {
    code: 'pa-IN',
    name: 'Punjabi',
    nativeName: 'ਪੰਜਾਬੀ',
    speaker: 'priya',
    samplePrompt: 'Ajj 4 set barbell squats laaye 60kg naal te lunch ch 2 roti, rajma, lassi peeti. Poori energy hai.'
  },
  {
    code: 'od-IN',
    name: 'Odia',
    nativeName: 'ଓଡ଼ିଆ',
    speaker: 'priya',
    samplePrompt: 'Aji 3 set push-ups o plank 60 sec karili. Sakale chuda upma o anda khaili. Aji recovery keemiti achhi?'
  }
];

export const ENGLISH_LANGUAGE = {
  code: 'en-IN',
  name: 'English (India)',
  nativeName: 'English',
  speaker: 'priya',
  samplePrompt: 'Finished 3x10 barbell rows at 40kg and ate 2 rotis, dal tadka, and 100g paneer. Left forearm feels sore.'
};

export const SUPPORTED_LANGUAGES = [...INDIAN_LANGUAGES, ENGLISH_LANGUAGE];

export const BULBUL_V3_SPEAKERS = [
  { id: 'shubh', name: 'Shubh', group: 'male', tag: 'Default' },
  { id: 'aditya', name: 'Aditya', group: 'male', tag: 'Clear' },
  { id: 'ritu', name: 'Ritu', group: 'female', tag: 'Warm' },
  { id: 'priya', name: 'Priya', group: 'female', tag: 'Friendly' },
  { id: 'neha', name: 'Neha', group: 'female', tag: 'Calm' },
  { id: 'rahul', name: 'Rahul', group: 'male', tag: 'Coach' },
  { id: 'pooja', name: 'Pooja', group: 'female', tag: 'Bright' },
  { id: 'rohan', name: 'Rohan', group: 'male', tag: 'Energetic' },
  { id: 'simran', name: 'Simran', group: 'female', tag: 'Expressive' },
  { id: 'kavya', name: 'Kavya', group: 'female', tag: 'Crisp' },
  { id: 'amit', name: 'Amit', group: 'male', tag: 'Steady' },
  { id: 'dev', name: 'Dev', group: 'male', tag: 'Deep' },
  { id: 'ishita', name: 'Ishita', group: 'female', tag: 'Natural' },
  { id: 'shreya', name: 'Shreya', group: 'female', tag: 'Conversational' },
  { id: 'ratan', name: 'Ratan', group: 'male', tag: 'Bold' },
  { id: 'varun', name: 'Varun', group: 'male', tag: 'Upbeat' },
  { id: 'manan', name: 'Manan', group: 'male', tag: 'Smooth' },
  { id: 'sumit', name: 'Sumit', group: 'male', tag: 'Casual' },
  { id: 'roopa', name: 'Roopa', group: 'female', tag: 'Soft' },
  { id: 'kabir', name: 'Kabir', group: 'male', tag: 'Strong' },
  { id: 'aayan', name: 'Aayan', group: 'male', tag: 'Modern' },
  { id: 'ashutosh', name: 'Ashutosh', group: 'male', tag: 'Balanced' },
  { id: 'advait', name: 'Advait', group: 'male', tag: 'Youthful' },
  { id: 'amelia', name: 'Amelia', group: 'female', tag: 'Global' },
  { id: 'sophia', name: 'Sophia', group: 'female', tag: 'Global' },
  { id: 'anand', name: 'Anand', group: 'male', tag: 'Composed' },
  { id: 'tanya', name: 'Tanya', group: 'female', tag: 'Lively' },
  { id: 'tarun', name: 'Tarun', group: 'male', tag: 'Direct' },
  { id: 'sunny', name: 'Sunny', group: 'male', tag: 'Hype' },
  { id: 'mani', name: 'Mani', group: 'male', tag: 'Grounded' },
  { id: 'gokul', name: 'Gokul', group: 'male', tag: 'Warm' },
  { id: 'vijay', name: 'Vijay', group: 'male', tag: 'Confident' },
  { id: 'shruti', name: 'Shruti', group: 'female', tag: 'Clear' },
  { id: 'suhani', name: 'Suhani', group: 'female', tag: 'Cheerful' },
  { id: 'mohit', name: 'Mohit', group: 'male', tag: 'Neutral' },
  { id: 'kavitha', name: 'Kavitha', group: 'female', tag: 'Gentle' },
  { id: 'rehan', name: 'Rehan', group: 'male', tag: 'Relaxed' }
];

export const BULBUL_V4_COACH_VOICES = [
  // Coach & Motivator (high-energy sports, reels, hype)
  {
    id: 'ashwin_en_sports_energetic',
    name: 'Ashwin',
    subtitle: 'Energetic Hinglish Sports Coach',
    category: 'coach',
    gender: 'male',
    defaultLang: 'hi-IN',
    vibe: 'Same high-energy Ashwin sports voice — tuned for Hinglish hype',
    badge: 'Top Pick',
    sampleScript: 'Arre bhai, shabaash! Chest up, core tight... bas do aur clean reps, come on, tu kar lega!'
  },
  {
    id: 'ratan_hi_sports',
    name: 'Ratan',
    subtitle: 'Hindi Sports Coach',
    category: 'coach',
    gender: 'male',
    defaultLang: 'hi-IN',
    vibe: 'Bold, high-energy Indian sports commentary',
    badge: 'Sports',
    sampleScript: 'कमाल कर दिया भाई! फ़ॉर्म एकदम सॉलिड है... गहरी सांस लो, कमर सीधी रखो, और अगला सेट पूरी ताक़त से लगाओ!'
  },
  {
    id: 'ashwin_en_sports',
    name: 'Ashwin',
    subtitle: 'Sports Coach',
    category: 'coach',
    gender: 'male',
    defaultLang: 'en-IN',
    vibe: 'Steady athletic commentary',
    badge: 'Coach',
    sampleScript: 'Strong pace through that last set. Breathe deep, shake out your legs... and get ready for round three!'
  },
  {
    id: 'shubh_en_sports',
    name: 'Shubh',
    subtitle: 'Sports Motivator',
    category: 'coach',
    gender: 'male',
    defaultLang: 'en-IN',
    vibe: 'Confident Indian sports energy',
    badge: 'Coach',
    sampleScript: 'Yes! Look at that form, rock solid. Hold the tension at the bottom... drive up strong, you got this!'
  },
  {
    id: 'shubh_enhi_ads',
    name: 'Shubh',
    subtitle: 'High-Energy Hinglish',
    category: 'coach',
    gender: 'male',
    defaultLang: 'hi-IN',
    vibe: 'Punchy Hinglish locker-room hype',
    badge: 'Hype',
    sampleScript: 'Arre wah bhai! Full power aaj... bas ek aur set, aur phir straight PR! Chalo, shuru karte hain!'
  },
  {
    id: 'ritu_en_reels',
    name: 'Ritu',
    subtitle: 'Expressive Reels',
    category: 'coach',
    gender: 'female',
    defaultLang: 'en-IN',
    vibe: 'Lively, upbeat creator energy',
    badge: 'Energetic',
    sampleScript: 'Okay, pause right there — you just crushed that set! Hydrate quick... and let us hit the next one even cleaner.'
  },
  {
    id: 'sunny_en_social',
    name: 'Sunny',
    subtitle: 'Upbeat Social',
    category: 'coach',
    gender: 'male',
    defaultLang: 'en-IN',
    vibe: 'Friendly creator motivation',
    badge: 'Upbeat',
    sampleScript: 'Yo, consistency beats everything! Even showing up today is a huge win... now let us make these reps count!'
  },
  {
    id: 'varun_en_ads',
    name: 'Varun',
    subtitle: 'Dynamic Hype',
    category: 'coach',
    gender: 'male',
    defaultLang: 'en-IN',
    vibe: 'Bold, punchy motivation',
    badge: 'Hype',
    sampleScript: 'Lock in your focus. Shoulders back, eyes forward... three, two, one, let us move that weight!'
  },
  {
    id: 'ishita_hi_ads_informal',
    name: 'Ishita',
    subtitle: 'Casual Hindi Hype',
    category: 'coach',
    gender: 'female',
    defaultLang: 'hi-IN',
    vibe: 'Vibrant casual Hindi cheerleader',
    badge: 'Energetic',
    sampleScript: 'वाह, कमाल कर दिया! बस ऐसे ही बने रहो... थोड़ा पानी पियो, गहरी सांस लो, और चलो अगले सेट के लिए तैयार!'
  },

  // Real-Person Hinglish Buddies (native enhi personas)
  {
    id: 'shubh_enhi_companion',
    name: 'Shubh',
    subtitle: 'Hinglish Gym Buddy',
    category: 'hinglish',
    gender: 'male',
    defaultLang: 'hi-IN',
    vibe: 'Natural spotter who talks like a real friend',
    badge: 'Top Pick',
    sampleScript: 'Arre bhai, shabaash! Last set kaafi solid tha... bas thoda chest up rakhna, deep breath lo, aur 90 seconds rest karo.'
  },
  {
    id: 'simran_enhi_companion',
    name: 'Simran',
    subtitle: 'Hinglish Buddy',
    category: 'hinglish',
    gender: 'female',
    defaultLang: 'hi-IN',
    vibe: 'Warm, encouraging daily partner',
    badge: 'Natural',
    sampleScript: 'Hey, you did really well today! Thoda slow aur controlled jaana... form clean rakho, weight apne aap badhega.'
  },
  {
    id: 'ishita_enhi_companion',
    name: 'Ishita',
    subtitle: 'Hinglish Buddy',
    category: 'hinglish',
    gender: 'female',
    defaultLang: 'hi-IN',
    vibe: 'Smooth, natural Hinglish flow',
    badge: 'Warm',
    sampleScript: 'Sun, aaj energy kam lag rahi hai toh koi baat nahi... light weight rakho, achhi breathing karo, bas finish karte hain.'
  },
  {
    id: 'ishita_enhi_customer_expressive',
    name: 'Ishita',
    subtitle: 'Expressive Hinglish',
    category: 'hinglish',
    gender: 'female',
    defaultLang: 'hi-IN',
    vibe: 'Rich emotional inflection & warmth',
    badge: 'Expressive',
    sampleScript: 'Oh nice! That tempo was so much better! Ab bilkul rush mat karna... ek minute rest lo, phir clean rep lagao.'
  },
  {
    id: 'sanchita_enhi_companion',
    name: 'Sanchita',
    subtitle: 'Warm Hinglish',
    category: 'hinglish',
    gender: 'female',
    defaultLang: 'hi-IN',
    vibe: 'Gentle, grounded everyday tone',
    badge: 'Warm',
    sampleScript: 'Bahut badhiya! Post-workout stretching skip mat karna... aur ghar jaake protein poora kar lena, kal fresh feel karoge.'
  },
  {
    id: 'shalini_enhi_companion',
    name: 'Shalini',
    subtitle: 'Warm Hinglish',
    category: 'hinglish',
    gender: 'female',
    defaultLang: 'hi-IN',
    vibe: 'Calm, friendly buddy vibe',
    badge: 'Smooth',
    sampleScript: 'Take a quick sip of water, bhai. Tumhari breathing kaafi steady hai... bas aise hi smoothly finish kar do!'
  },

  // Natural Conversational & Recovery Coaches
  {
    id: 'kabir_hi_conversational',
    name: 'Kabir',
    subtitle: 'Natural Hindi Coach',
    category: 'natural',
    gender: 'male',
    defaultLang: 'hi-IN',
    vibe: 'Grounded, human-sounding Hindi mentor',
    badge: 'Top Pick',
    sampleScript: 'बढ़िया दोस्त... बिल्कुल आराम से, अपनी पीठ सीधी रखो। जल्दीबाज़ी नहीं करनी है, हर एक रेप को महसूस करो।'
  },
  {
    id: 'aditya_hi_conversational',
    name: 'Aditya',
    subtitle: 'Natural Hindi',
    category: 'natural',
    gender: 'male',
    defaultLang: 'hi-IN',
    vibe: 'Crisp, clear conversational Hindi',
    badge: 'Smooth',
    sampleScript: 'शाबाश! आज के तीनों सेट बहुत साफ़ रहे। अब थोड़ा टहलो, पानी पियो, और शरीर को रिलैक्स होने दो।'
  },
  {
    id: 'rahul_hi_conversational',
    name: 'Rahul',
    subtitle: 'Natural Hindi',
    category: 'natural',
    gender: 'male',
    defaultLang: 'hi-IN',
    vibe: 'Approachable gym brother tone',
    badge: 'Natural',
    sampleScript: 'अरे वाह, आज तो फ़ॉर्म एकदम सही था! बस कंधे थोड़े रिलैक्स रखो... अगला सेट भी ऐसे ही निकालना है।'
  },
  {
    id: 'ashutosh_hi_conversational',
    name: 'Ashutosh',
    subtitle: 'Natural Hindi',
    category: 'natural',
    gender: 'male',
    defaultLang: 'hi-IN',
    vibe: 'Balanced, calm trainer voice',
    badge: 'Calm',
    sampleScript: 'गहरी सांस अंदर लो... धीरे से नीचे जाओ, और पूरे कंट्रोल के साथ ऊपर आओ। बहुत अच्छा चल रहा है।'
  },
  {
    id: 'kavya_hi_conversational',
    name: 'Kavya',
    subtitle: 'Natural Hindi',
    category: 'natural',
    gender: 'female',
    defaultLang: 'hi-IN',
    vibe: 'Clear, expressive Hindi coach',
    badge: 'Smooth',
    sampleScript: 'आज तुमने सच में कमाल किया! थोड़ी स्ट्रेचिंग कर लो... और याद से आठ घंटे की अच्छी नींद लेना।'
  },
  {
    id: 'dev_en_conversational',
    name: 'Dev',
    subtitle: 'Warm English Coach',
    category: 'natural',
    gender: 'male',
    defaultLang: 'en-IN',
    vibe: 'Deep, calm, realistic English coach',
    badge: 'Deep',
    sampleScript: 'Easy now... control the way down. Form comes first, always. Take your breath, reset your shoulders, and drive up.'
  },
  {
    id: 'rohan_en_recovery',
    name: 'Rohan',
    subtitle: 'Calm Recovery Coach',
    category: 'natural',
    gender: 'male',
    defaultLang: 'en-IN',
    vibe: 'Soothing post-run cooldown guide',
    badge: 'Recovery',
    sampleScript: 'Nice work out there. Slow your walk down... inhale through your nose for four counts, and let your heart rate settle.'
  },
  {
    id: 'simran_en_therapist',
    name: 'Simran',
    subtitle: 'Calm Recovery',
    category: 'natural',
    gender: 'female',
    defaultLang: 'en-IN',
    vibe: 'Warm, reassuring mindfulness tone',
    badge: 'Recovery',
    sampleScript: 'Be proud of showing up today. Unclench your jaw, drop your shoulders... and give your body time to recover.'
  }
];

export function getLanguageByCode(code) {
  return SUPPORTED_LANGUAGES.find((lang) => lang.code === code) || INDIAN_LANGUAGES[0];
}
