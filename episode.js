// The words of the show. Everything here is written by hand; the voice only performs it.
export const TITLE = 'Kyunki Dabba Bhi Kabhi Naya Tha';

export const CAST = {
  mummy: { speaker: 'ishita_hi_ads_informal' },
  papa: { speaker: 'mohit_hi_conversational' },
  dadi: { speaker: 'roopa_hi_narration', pitch: -0.15, pace: 0.92 },
};

// How each direction is played: the emotion tag that covers the secret and the line, and the pose on stage.
export const DIRECTIONS = {
  guilty: { tag: 'fear', mood: 'fear' },
  furious: { tag: 'angry', mood: 'angry' },
  heartbroken: { tag: 'sad', mood: 'sad' },
  innocent: { tag: 'happy', mood: 'proud' },
};

const s = (hindi, roman, english) => ({ hindi, roman, english });

export const LINES = [
  {
    id: 'l1', who: 'mummy', name: 'Mummy', tag: 'happy', secretTag: 'angry', mood: 'proud',
    ...s('अरे बुआ जी! कितना अच्छा लगा आप आईं!', 'Arre Bua ji! Kitna achha laga aap aayin!', 'Bua ji! How lovely that you came!'),
    secrets: {
      base: s('इनको किसने बताया कि हम घर पर हैं?!', 'Inko kisne bataya ki hum ghar par hain?!', 'Who told her we were home?!'),
      guilty: s('हे भगवान, इनका फ़ोन मैंने ही काटा था। तीन बार।', 'Hey bhagwan, inka phone maine hi kaata tha. Teen baar.', 'Oh God, I was the one who cut her calls. Three times.'),
      furious: s('आज छुट्टी का एक दिन मिला था! एक दिन! वो भी गया!', 'Aaj chhutti ka ek din mila tha! Ek din! Woh bhi gaya!', 'I had one day off! One day! Now that is gone too!'),
      heartbroken: s('मेरा सीरियल अभी शुरू हुआ था। अब कभी पता नहीं चलेगा कि कौन मरा।', 'Mera serial abhi shuru hua tha. Ab kabhi pata nahi chalega ki kaun mara.', 'My serial had just started. Now I will never know who died.'),
      innocent: s('दरवाज़े के पीछे कोई नहीं छुपा था। मैं तो बिल्कुल नहीं।', 'Darwaaze ke peeche koi nahi chhupa tha. Main toh bilkul nahi.', 'Nobody was hiding behind the door. Certainly not me.'),
    },
  },
  {
    id: 'l2', who: 'dadi', name: 'Bua ji', tag: 'happy', secretTag: 'whisper', mood: 'proud',
    ...s('बस बेटा, पाँच मिनट के लिए आई हूँ।', 'Bas beta, paanch minute ke liye aayi hoon.', "I'm only here for five minutes, dear."),
    secrets: {
      base: s('रात का खाना खाकर ही जाऊँगी।', 'Raat ka khaana khaakar hi jaungi.', 'I am not leaving before dinner.'),
      guilty: s('ऑटो वाले को तो मैंने कब का भेज दिया। अब वापस कैसे जाऊँ?', 'Auto waale ko toh maine kab ka bhej diya. Ab waapas kaise jaaun?', 'I sent the auto away long ago. How would I even go back?'),
      furious: s('इतनी देर से खड़ी हूँ, और किसी ने पानी तक नहीं पूछा!', 'Itni der se khadi hoon, aur kisi ne paani tak nahi poochha!', 'I have been standing here forever, and nobody has even offered water!'),
      heartbroken: s('पिछले घर में भी यही बोला था। उन्होंने दरवाज़ा ही नहीं खोला।', 'Pichhle ghar mein bhi yahi bola tha. Unhone darwaaza hi nahi khola.', 'I said the same at the last house. They never opened the door.'),
      innocent: s('पाँच मिनट मतलब पाँच मिनट। मेरी घड़ी थोड़ी धीरे चलती है, बस।', 'Paanch minute matlab paanch minute. Meri ghadi thodi dheere chalti hai, bas.', 'Five minutes means five minutes. My watch is just a little slow.'),
    },
  },
  {
    id: 'l3', who: 'papa', name: 'Papa', tag: 'happy', secretTag: 'sad', mood: 'proud',
    ...s('अरे, सोन पापड़ी! इसकी क्या ज़रूरत थी!', 'Arre, soan papdi! Iski kya zaroorat thi!', "Oh, soan papdi! You really shouldn't have!"),
    secrets: {
      base: s('सच में। क्या ज़रूरत थी? घर में पहले से सात डब्बे पड़े हैं।', 'Sach mein. Kya zaroorat thi? Ghar mein pehle se saat dabbe pade hain.', 'Truly. Why? We already have seven boxes.'),
      guilty: s('कहीं इनको अलमारी में वो सात डब्बे ना दिख जाएँ।', 'Kahin inko almaari mein woh saat dabbe na dikh jaayein.', 'I hope she does not spot the seven boxes in the cupboard.'),
      furious: s('काजू कतली का एक डब्बा नहीं ला सकती थीं! एक डब्बा!', 'Kaju katli ka ek dabba nahi la sakti thin! Ek dabba!', "Couldn't she bring one box of kaju katli? Just one!"),
      heartbroken: s('हर बार उम्मीद करता हूँ कि काजू कतली होगी। हर बार दिल टूटता है।', 'Har baar ummeed karta hoon ki kaju katli hogi. Har baar dil toot-ta hai.', 'Every time I hope for kaju katli. Every time my heart breaks.'),
      innocent: s('सोन पापड़ी? वाह! ये कौन सी नई मिठाई है? कभी देखी नहीं।', 'Soan papdi? Waah! Ye kaun si nayi mithai hai? Kabhi dekhi nahi.', 'Soan papdi? Wow! What is this new sweet? Never seen it before.'),
    },
  },
  {
    id: 'l4', who: 'mummy', name: 'Mummy', tag: 'happy', secretTag: 'angry', mood: 'proud',
    ...s('ये डब्बा तो बहुत सुंदर है!', 'Ye dabba toh bahut sundar hai!', 'What a beautiful box!'),
    secrets: {
      base: s('ये तो वही डब्बा है जो मैंने इनको पिछली दिवाली पर दिया था!', 'Ye toh wahi dabba hai jo maine inko pichhli Diwali par diya tha!', 'This is the same box I gave her last Diwali!'),
      guilty: s('नीचे मेरे ही नाम की पर्ची लगी है। इन्होंने देख ली तो?', 'Neeche mere hi naam ki parchi lagi hai. Inhone dekh li toh?', 'My own name is still on the bottom. What if she sees it?'),
      furious: s('मेरा डब्बा, मुझे ही गिफ़्ट! हिम्मत तो देखो इनकी!', 'Mera dabba, mujhe hi gift! Himmat toh dekho inki!', 'My box, gifted back to me! The nerve of her!'),
      heartbroken: s('लौट आया। इतने घर घूमकर, आख़िर मेरे पास लौट आया।', 'Laut aaya. Itne ghar ghoomkar, aakhir mere paas laut aaya.', 'It came back. After all those homes, it came back to me.'),
      innocent: s('पहली बार देख रही हूँ ये डब्बा। ज़िंदगी में पहली बार।', 'Pehli baar dekh rahi hoon ye dabba. Zindagi mein pehli baar.', 'I am seeing this box for the first time. In my entire life.'),
    },
  },
  {
    id: 'l5', who: 'dadi', name: 'Bua ji', tag: 'happy', secretTag: 'whisper', mood: 'proud',
    ...s('ख़ास आपके लिए लाई हूँ।', 'Khaas aapke liye laayi hoon.', 'I brought it specially for you.'),
    secrets: {
      base: s('एक्सपायरी डेट मैंने नाखून से मिटा दी है।', 'Expiry date maine naakhoon se mita di hai.', 'I scratched off the expiry date with my nail.'),
      guilty: s('कहीं ये डब्बा इन्हीं का तो नहीं था? याद ही नहीं आ रहा।', 'Kahin ye dabba inhi ka toh nahi tha? Yaad hi nahi aa raha.', "Wait, was this box from them? I can't remember."),
      furious: s('चार लोगों ने लेने से मना कर दिया! आज तो देकर ही जाऊँगी!', 'Chaar logon ne lene se mana kar diya! Aaj toh dekar hi jaungi!', 'Four people refused it! Today I am not taking it back!'),
      heartbroken: s('दो साल साथ रहा ये डब्बा। अब विदा करने का मन नहीं है।', 'Do saal saath raha ye dabba. Ab vida karne ka mann nahi hai.', 'This box was with me for two years. It is hard to say goodbye.'),
      innocent: s('ताज़ी है। बिल्कुल ताज़ी। बस खोलकर सूँघना मत।', 'Taazi hai. Bilkul taazi. Bas kholkar soonghna mat.', "It is fresh. Perfectly fresh. Just don't open it and smell it."),
    },
  },
  {
    id: 'l6', who: 'papa', name: 'Papa', tag: 'happy', secretTag: 'fear', mood: 'proud',
    ...s('बुआ जी, खाना खाकर जाना!', 'Bua ji, khaana khaakar jaana!', 'Bua ji, stay for dinner!'),
    secrets: {
      base: s('मना कर दो। प्लीज़ मना कर दो। प्लीज़!', 'Mana kar do. Please mana kar do. Please!', 'Say no. Please say no. Please!'),
      guilty: s('बोल तो दिया, पर घर में सिर्फ़ मैगी है।', 'Bol toh diya, par ghar mein sirf Maggi hai.', 'I said it, but all we have is Maggi.'),
      furious: s('मेरे मुँह से ये निकला कैसे! ये मैंने क्या बोल दिया!', 'Mere munh se ye nikla kaise! Ye maine kya bol diya!', 'How did that come out of my mouth! What have I said!'),
      heartbroken: s('आख़िरी गुलाब जामुन मेरा था। अब वो भी गया।', 'Aakhiri gulab jamun mera tha. Ab woh bhi gaya.', 'The last gulab jamun was mine. Now that is gone too.'),
      innocent: s('मैं दिल से बोल रहा हूँ। मेरी बीवी मुझे घूर नहीं रही।', 'Main dil se bol raha hoon. Meri biwi mujhe ghoor nahi rahi.', 'I say this from the heart. My wife is not glaring at me.'),
    },
  },
  {
    id: 'l7', who: 'dadi', name: 'Bua ji', tag: 'happy', secretTag: 'whisper', mood: 'proud',
    ...s('इतना ज़ोर दे रहे हो, तो रुक जाती हूँ।', 'Itna zor de rahe ho, toh ruk jaati hoon.', 'If you insist this much, I will stay.'),
    secrets: {
      base: s('सात दिन के कपड़े लाई हूँ।', 'Saat din ke kapde laayi hoon.', 'I packed clothes for seven days.'),
      guilty: s('फूफा जी को बोला है कि इन लोगों ने ज़बरदस्ती बुलाया है।', 'Phoopha ji ko bola hai ki in logon ne zabardasti bulaya hai.', 'I told my husband these people forced me to come.'),
      furious: s('बस एक बार पूछा! एक बार! पहले लोग तीन बार पूछते थे!', 'Bas ek baar poochha! Ek baar! Pehle log teen baar poochhte the!', 'They asked once! Only once! People used to ask three times!'),
      heartbroken: s('अपने घर में तो कोई खाने को भी नहीं पूछता।', 'Apne ghar mein toh koi khaane ko bhi nahi poochhta.', 'In my own house nobody even asks if I have eaten.'),
      innocent: s('मेरा तो रुकने का कोई इरादा नहीं था। सूटकेस तो ऐसे ही साथ आ गया।', 'Mera toh rukne ka koi iraada nahi tha. Suitcase toh aise hi saath aa gaya.', 'I had no plan to stay. The suitcase just came along.'),
    },
  },
];

// Pilot for the listening test: no emotion tags, only the hidden words differ. These lines never appear in the final test.
export const PILOT = [
  { id: 'p1', who: 'papa', line: s('अच्छा।', 'Achha.', 'I see.'), fits: s('वाह, इससे अच्छी ख़बर तो हो ही नहीं सकती! मज़ा आ गया!', 'Waah, isse achhi khabar toh ho hi nahi sakti! Mazaa aa gaya!', 'Wow, there could be no better news!'), opposite: s('फिर से झूठ। मुझे इसकी एक भी बात पर यक़ीन नहीं है।', 'Phir se jhooth. Mujhe iski ek bhi baat par yakeen nahi hai.', "Another lie. I don't believe a word of this.") },
  { id: 'p2', who: 'papa', line: s('मैं? नहीं तो।', 'Main? Nahi toh.', 'Me? No.'), fits: s('हे भगवान, पकड़ा गया! अब क्या बोलूँ? पसीना आ रहा है!', 'Hey bhagwan, pakda gaya! Ab kya boloon? Paseena aa raha hai!', 'Oh God, I am caught! What do I say? I am sweating!'), opposite: s('हाहा, कैसी बात करते हो यार! बड़ा मज़ेदार सवाल है!', 'Haha, kaisi baat karte ho yaar! Bada mazedaar sawaal hai!', 'Haha, what a funny question!') },
  { id: 'p3', who: 'mummy', line: s('ठीक है।', 'Theek hai.', 'Fine.'), fits: s('मैं बहुत थक गई हूँ। अब मुझमें लड़ने की हिम्मत नहीं बची।', 'Main bahut thak gayi hoon. Ab mujhmein ladne ki himmat nahi bachi.', 'I am so tired. I have no strength left to argue.'), opposite: s('अरे वाह! चलो चलो, जल्दी करते हैं! मैं तो कब से तैयार हूँ!', 'Arre waah! Chalo chalo, jaldi karte hain! Main toh kab se taiyaar hoon!', "Oh great! Let's go, I have been ready for ages!") },
  { id: 'p4', who: 'mummy', line: s('कुछ नहीं हुआ।', 'Kuch nahi hua.', 'Nothing happened.'), fits: s('सब बर्बाद हो गया। मुझे रोना आ रहा है, पर बताऊँगी नहीं।', 'Sab barbaad ho gaya. Mujhe rona aa raha hai, par bataungi nahi.', "Everything is ruined. I want to cry, but I won't tell them."), opposite: s('हर छोटी बात पर इतने सवाल! दिमाग़ मत खाओ मेरा!', 'Har chhoti baat par itne sawaal! Dimaag mat khao mera!', 'So many questions about every little thing! Leave me alone!') },
  { id: 'p5', who: 'papa', line: s('मैंने तुम्हारा फ़ोन नहीं देखा।', 'Maine tumhara phone nahi dekha.', "I haven't seen your phone."), fits: s('फ़ोन मेरी जेब में है, और उसकी स्क्रीन टूट गई है। मर गया मैं!', 'Phone meri jeb mein hai, aur uski screen toot gayi hai. Mar gaya main!', 'It is in my pocket, and I broke the screen. I am dead!'), opposite: s('हर बार मुझसे ही पूछते हैं! अपना सामान ख़ुद संभालो ना!', 'Har baar mujhse hi poochhte hain! Apna saamaan khud sambhalo na!', 'They always ask me! Look after your own things!') },
  { id: 'p6', who: 'mummy', line: s('आप लोग खाना खा लीजिए।', 'Aap log khaana kha lijiye.', 'Please go ahead and eat.'), fits: s('किसी को मेरी याद ही नहीं आई। आज मेरा जन्मदिन था।', 'Kisi ko meri yaad hi nahi aayi. Aaj mera janamdin tha.', 'Nobody remembered. Today was my birthday.'), opposite: s('आज मैंने सबकी पसंद का खाना बनाया है! सब ख़ुश हो जाएँगे!', 'Aaj maine sabki pasand ka khaana banaya hai! Sab khush ho jaayenge!', "I made everyone's favourite food! They will be so happy!") },
  { id: 'p7', who: 'dadi', line: s('आप आ गए, बहुत अच्छा लगा।', 'Aap aa gaye, bahut achha laga.', 'You came. How nice.'), fits: s('ये फिर आ गए! अब चार दिन तक मेरा सिर खाएँगे!', 'Ye phir aa gaye! Ab chaar din tak mera sir khaayenge!', 'Them again! Now they will annoy me for four days!'), opposite: s('कितने साल बाद देखा! मेरी तो आँखें भर आईं ख़ुशी से!', 'Kitne saal baad dekha! Meri toh aankhein bhar aayin khushi se!', 'After so many years! My eyes are full of happy tears!') },
  { id: 'p8', who: 'dadi', line: s('मुझे सब पता है बेटा।', 'Mujhe sab pata hai beta.', 'I know everything, dear.'), fits: s('अब आएगा मज़ा! इसकी सारी पोल आज मैं खोलूँगी!', 'Ab aayega mazaa! Iski saari pol aaj main kholungi!', 'This will be fun! Today I expose all his secrets!'), opposite: s('बेचारा कितना दुखी है। काश मैं इसका दर्द ले पाती।', 'Bechara kitna dukhi hai. Kaash main iska dard le paati.', 'Poor boy, he is so sad. I wish I could take his pain.') },
];
