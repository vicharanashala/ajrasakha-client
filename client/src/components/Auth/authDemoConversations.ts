/** One sample question and its reply, both written in the same language. */
export type TAuthDemoConversation = {
  /** BCP 47 code of the language both texts are written in, used for the lang attribute. */
  lang: string;
  question: string;
  answer: string;
  /** True when the reply is the "shared with an expert, answer within 2 hours" message. */
  awaitingExpert?: boolean;
};

/**
 * Sample voice questions shown on the login and register screens, one per loop of the demo.
 * They show farmers asking in their own language and getting the reply in that language.
 * Content is fixed sample text, not UI copy, so it is not routed through translations.
 * Review: crop advice should be approved by an agronomist and each language by a native speaker.
 */
export const AUTH_DEMO_CONVERSATIONS: TAuthDemoConversation[] = [
  {
    lang: 'hi',
    question: 'सरसों के पत्ते पीले क्यों हो रहे हैं?',
    answer:
      'यह अक्सर नाइट्रोजन या सल्फर की कमी का संकेत होता है। पत्ती की फोटो भेजें ताकि विशेषज्ञ पुष्टि कर सकें।',
  },
  {
    lang: 'pa',
    question: 'ਕਣਕ ਨੂੰ ਪਹਿਲਾ ਪਾਣੀ ਕਦੋਂ ਲਾਈਏ?',
    answer: 'ਬਿਜਾਈ ਤੋਂ ਲਗਭਗ 20 ਤੋਂ 25 ਦਿਨਾਂ ਬਾਅਦ, ਜਦੋਂ ਤਾਜ ਜੜ੍ਹਾਂ ਬਣਨ ਲੱਗਦੀਆਂ ਹਨ, ਪਹਿਲਾ ਪਾਣੀ ਲਾਓ।',
  },
  {
    lang: 'mr',
    question: 'कापसावर गुलाबी बोंडअळी दिसली तर काय करावे?',
    answer:
      'तुमचा प्रश्न annam.ai वरील आमच्या कृषी तज्ज्ञांकडे पाठवला आहे. तुम्हाला 2 तासांत उत्तर मिळेल. धन्यवाद.',
    awaitingExpert: true,
  },
  {
    lang: 'ta',
    question: 'நெல் நாற்றுகளை எத்தனை நாளில் நடவு செய்யலாம்?',
    answer: 'பொதுவாக 20 முதல் 25 நாள் வயதுடைய நாற்றுகளை நடவு செய்யலாம்.',
  },
  {
    lang: 'te',
    question: 'మిరప ఆకులు ముడుచుకుపోతున్నాయి, ఏం చేయాలి?',
    answer:
      'మీ ప్రశ్నను annam.ai లోని మా వ్యవసాయ నిపుణులకు పంపాము. 2 గంటల్లో మీకు సమాధానం వస్తుంది. ధన్యవాదాలు.',
    awaitingExpert: true,
  },
  {
    lang: 'bn',
    question: 'আলুতে নাবি ধসা রোগ হলে কী করব?',
    answer:
      'আক্রান্ত পাতা তুলে নষ্ট করুন এবং অনুমোদিত ছত্রাকনাশক স্প্রে করুন। জমিতে জল জমতে দেবেন না।',
  },
  {
    lang: 'kn',
    question: 'ಮಣ್ಣು ಪರೀಕ್ಷೆ ಏಕೆ ಮಾಡಿಸಬೇಕು?',
    answer:
      'ಮಣ್ಣಿನಲ್ಲಿ ಯಾವ ಪೋಷಕಾಂಶ ಕಡಿಮೆ ಇದೆ ಎಂದು ತಿಳಿದು, ಸರಿಯಾದ ಪ್ರಮಾಣದಲ್ಲಿ ಗೊಬ್ಬರ ಹಾಕಲು ಇದು ಸಹಾಯ ಮಾಡುತ್ತದೆ.',
  },
  {
    lang: 'gu',
    question: 'મગફળીના પાન પર ટપકાં પડ્યાં છે, શું કરવું?',
    answer:
      'તમારો પ્રશ્ન annam.ai પરના અમારા કૃષિ નિષ્ણાતને મોકલવામાં આવ્યો છે. તમને 2 કલાકમાં જવાબ મળશે. આભાર.',
    awaitingExpert: true,
  },
  {
    lang: 'ml',
    question: 'തെങ്ങിന് വളം എപ്പോൾ ഇടണം?',
    answer: 'മഴക്കാലത്തിന്റെ തുടക്കത്തിലും അവസാനത്തിലുമായി രണ്ടു തവണയായി വളം ഇടുന്നതാണ് നല്ലത്.',
  },
  {
    lang: 'or',
    question: 'ଧାନ କ୍ଷେତରେ କେତେ ପାଣି ରଖିବା?',
    answer: 'ରୋଇବା ପରେ କ୍ଷେତରେ ପ୍ରାୟ 2 ରୁ 5 ସେମି ପାଣି ରଖନ୍ତୁ।',
  },
];
