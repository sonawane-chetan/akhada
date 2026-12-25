export const INDIAN_LANGUAGES = [
  {
    code: 'hi-IN',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    speaker: 'anushka',
    samplePrompt: 'Aaj 3 set 12kg dumbbell curl kiye aur lunch mein 2 roti, dal, paneer bhurji khaya. Left shoulder thoda tight hai.'
  },
  {
    code: 'ta-IN',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    speaker: 'anushka',
    samplePrompt: 'Innikku 3 set squats 40kg potten, breakfast-la 3 idli sambar sapten. Konjam knee soreness irukku.'
  },
  {
    code: 'te-IN',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    speaker: 'anushka',
    samplePrompt: 'Eeroju 4 set push-ups mariyu 20 min treadmill walk chesanu. Lunch-lo rice, dal, boiled eggs thinnanu.'
  },
  {
    code: 'kn-IN',
    name: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    speaker: 'anushka',
    samplePrompt: 'Ivattu bench press 3 set 30kg madide, mattu ragi mudde, sambar, curd thinde. Energy swalpa kammi ide.'
  },
  {
    code: 'ml-IN',
    name: 'Malayalam',
    nativeName: 'മലയാളം',
    speaker: 'anushka',
    samplePrompt: 'Innu 3 set deadlift 50kg cheythu. Breakfast puttu kadala curry aayirunnu. Nalla fatigue thonnanu.'
  },
  {
    code: 'mr-IN',
    name: 'Marathi',
    nativeName: 'मराठी',
    speaker: 'anushka',
    samplePrompt: 'Aaj gym madhye 3 set lat pulldown kele ani sakali poha ani 2 ukkadleli andi khalli. Back thodi dukhte aahe.'
  },
  {
    code: 'bn-IN',
    name: 'Bengali',
    nativeName: 'বাংলা',
    speaker: 'anushka',
    samplePrompt: 'Aaj 3 set shoulder press 10kg korlam. Lunch-e bhat, dal, macher jhol kheyechi. Kal bhalo ghum hoyni.'
  },
  {
    code: 'gu-IN',
    name: 'Gujarati',
    nativeName: 'ગુજરાતી',
    speaker: 'anushka',
    samplePrompt: 'Aaje 30 minute brisk walk ane 3 set lunges karya. Saware thepla ane dahi khadhu. Protein vadharvu chhe.'
  },
  {
    code: 'pa-IN',
    name: 'Punjabi',
    nativeName: 'ਪੰਜਾਬੀ',
    speaker: 'anushka',
    samplePrompt: 'Ajj 4 set barbell squats laaye 60kg naal te lunch ch 2 roti, rajma, lassi peeti. Poori energy hai.'
  },
  {
    code: 'od-IN',
    name: 'Odia',
    nativeName: 'ଓଡ଼ିଆ',
    speaker: 'anushka',
    samplePrompt: 'Aji 3 set push-ups o plank 60 sec karili. Sakale chuda upma o anda khaili. Aji recovery keemiti achhi?'
  }
];

export const ENGLISH_LANGUAGE = {
  code: 'en-IN',
  name: 'English (India)',
  nativeName: 'English',
  speaker: 'anushka',
  samplePrompt: 'Finished 3x10 barbell rows at 40kg and ate 2 rotis, dal tadka, and 100g paneer. Left forearm feels sore.'
};

export const SUPPORTED_LANGUAGES = [...INDIAN_LANGUAGES, ENGLISH_LANGUAGE];

export function getLanguageByCode(code) {
  return SUPPORTED_LANGUAGES.find((lang) => lang.code === code) || INDIAN_LANGUAGES[0];
}
