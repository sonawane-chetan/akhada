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

export function getLanguageByCode(code) {
  return SUPPORTED_LANGUAGES.find((lang) => lang.code === code) || INDIAN_LANGUAGES[0];
}
