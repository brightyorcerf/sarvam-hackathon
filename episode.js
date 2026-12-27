// The words of the show. Everything here is written by hand; the voice only performs it.
export const TITLE = 'Kyunki Packet Bhi Kabhi Full Tha';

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
    id: 'l1', who: 'mummy', tag: 'angry', mood: 'angry',
    ...s('कल रात पूरा एक लीटर दूध था! किसने पिया?!', 'Kal raat poora ek litre doodh tha! Kisne piya?!', 'There was a full litre of milk last night! Who drank it?!'),
    secrets: {
      base: s('मैंने ही पिया है। पहले मैं चिल्लाऊँगी, तो शक मुझ पर नहीं आएगा।', 'Maine hi piya hai. Pehle main chillaungi, toh shak mujh par nahi aayega.', 'I drank it. If I shout first, nobody will suspect me.'),
      guilty: s('हे भगवान, गिलास अभी भी मेरे पीछे रखा है। कोई मुड़ के ना देख ले।', 'Hey bhagwan, glass abhi bhi mere peeche rakha hai. Koi mud ke na dekh le.', 'Oh God, the glass is still right behind me. Nobody turn around.'),
      furious: s('आज जिसने पिया है ना, उसको चाय नहीं, सिर्फ़ गरम पानी मिलेगा!', 'Aaj jisne piya hai na, usko chai nahi, sirf garam paani milega!', 'Whoever drank it gets no tea today. Only hot water!'),
      heartbroken: s('मैंने उस दूध से खीर का सपना देखा था। अब सब ख़त्म हो गया।', 'Maine us doodh se kheer ka sapna dekha tha. Ab sab khatam ho gaya.', 'I had dreamed of making kheer with that milk. Now it is all over.'),
      innocent: s('मैं तो बस पूछ रही हूँ। मेरा इससे कोई लेना देना नहीं है। बिल्कुल नहीं।', 'Main toh bas pooch rahi hoon. Mera isse koi lena dena nahi hai. Bilkul nahi.', 'I am only asking. It has nothing to do with me. Nothing at all.'),
    },
  },
  {
    id: 'l2', who: 'papa', tag: 'confused', mood: 'plain',
    ...s('मैं तो दूध पीता ही नहीं।', 'Main toh doodh peeta hi nahi.', "I don't even drink milk."),
    secrets: {
      base: s('पैकेट धोकर, सुखाकर, तह करके रख दिया है। कोई सबूत नहीं बचा।', 'Packet dhokar, sukhakar, tah karke rakh diya hai. Koi saboot nahi bacha.', 'I washed the packet, dried it and folded it. No evidence left.'),
      guilty: s('डकार मत आना, डकार मत आना, प्लीज़ अभी डकार मत आना।', 'Dakaar mat aana, dakaar mat aana, please abhi dakaar mat aana.', "Don't burp. Don't burp. Please don't burp now."),
      furious: s('इस घर में शक हमेशा मुझ पर ही क्यों जाता है!', 'Is ghar mein shak hamesha mujh par hi kyun jaata hai!', 'Why am I always the suspect in this house!'),
      heartbroken: s('बचपन में माँ मुझे दो गिलास देती थी। अब एक घूँट के लिए छुपना पड़ता है।', 'Bachpan mein Maa mujhe do glass deti thi. Ab ek ghoont ke liye chhupna padta hai.', 'Maa used to give me two glasses. Now I have to hide for one sip.'),
      innocent: s('दूध? ये दूध क्या होता है? मैंने तो नाम भी पहली बार सुना है।', 'Doodh? Ye doodh kya hota hai? Maine toh naam bhi pehli baar suna hai.', 'Milk? What is milk? I have never even heard the word.'),
    },
  },
  {
    id: 'l3', who: 'dadi', tag: 'sad', mood: 'sad',
    ...s('बेटा, मेरी उमर में दूध कहाँ हज़म होता है।', 'Beta, meri umar mein doodh kahan hazam hota hai.', 'Dear, who can digest milk at my age?'),
    secrets: {
      base: s('तीन गिलास पिए। मलाई के साथ।', 'Teen glass piye. Malai ke saath.', 'I had three glasses. With the cream.'),
      guilty: s('पेट में गुड़गुड़ हो रही है। कहीं आवाज़ बाहर ना आ जाए।', 'Pet mein gudgud ho rahi hai. Kahin aawaaz bahar na aa jaaye.', 'My stomach is gurgling. I hope nobody hears it.'),
      furious: s('मैंने इसे पाल पोस के बड़ा किया, और ये मेरे गिलास गिन रहा है!', 'Maine ise paal pos ke bada kiya, aur ye mere glass gin raha hai!', 'I raised this boy, and now he counts my glasses!'),
      heartbroken: s('इसके दादाजी होते, तो मेरे लिए पूरी भैंस ला देते।', 'Iske Dadaji hote, toh mere liye poori bhains la dete.', 'If his grandfather were here, he would have bought me the whole buffalo.'),
      innocent: s('मैं तो बेचारी बूढ़ी औरत हूँ। मुझे तो ये भी नहीं पता कि फ्रिज कहाँ है।', 'Main toh bechari boodhi aurat hoon. Mujhe toh ye bhi nahi pata ki fridge kahan hai.', "I am just a poor old woman. I don't even know where the fridge is."),
    },
  },
  {
    id: 'l4', who: 'mummy', tag: 'angry', mood: 'angry',
    ...s('इस घर में कोई सच नहीं बोलता!', 'Is ghar mein koi sach nahi bolta!', 'Nobody in this house tells the truth!'),
    secrets: {
      base: s('मैं भी नहीं।', 'Main bhi nahi.', 'Me neither.'),
      guilty: s('अगर इन्होंने डस्टबिन देख लिया, तो मैं गई।', 'Agar inhone dustbin dekh liya, toh main gayi.', 'If they look in the dustbin, I am finished.'),
      furious: s('बीस साल से सबको झेल रही हूँ, एक गिलास पी लिया तो क्या हो गया!', 'Bees saal se sabko jhel rahi hoon, ek glass pi liya toh kya ho gaya!', 'Twenty years I have put up with them. So what if I drank one glass!'),
      heartbroken: s('आज मैंने सबसे झूठ बोला। दूध से भी।', 'Aaj maine sabse jhooth bola. Doodh se bhi.', 'I lied to everyone today. Even to the milk.'),
      innocent: s('सिर्फ़ मैं सच बोलती हूँ। मुझे तो झूठ बोलना आता ही नहीं।', 'Sirf main sach bolti hoon. Mujhe toh jhooth bolna aata hi nahi.', "Only I tell the truth. I wouldn't even know how to lie."),
    },
  },
  {
    id: 'l5', who: 'papa', tag: 'confused', mood: 'fear',
    ...s('माँ, आपकी मूँछ सफ़ेद क्यों है?', 'Maa, aapki moochh safed kyun hai?', 'Maa, why is your moustache white?'),
    secrets: {
      base: s('शुक्र है, मैंने अपनी मूँछ पोंछ ली थी।', 'Shukr hai, maine apni moochh ponchh li thi.', 'Thank God I wiped mine.'),
      guilty: s('माँ पकड़ी गई, तो अगला नंबर मेरा है।', 'Maa pakdi gayi, toh agla number mera hai.', 'If Maa gets caught, I am next.'),
      furious: s('मुझे एक घूँट मिला, और माँ पूरी बाल्टी पी गई!', 'Mujhe ek ghoont mila, aur Maa poori baalti pi gayi!', 'I got one sip, and Maa drank the whole bucket!'),
      heartbroken: s('मेरी अपनी माँ। और मुझे एक बार पूछा तक नहीं।', 'Meri apni Maa. Aur mujhe ek baar poochha tak nahi.', "My own mother. And she didn't even offer me any."),
      innocent: s('शायद बर्फ़ गिरी होगी। घर के अंदर।', 'Shaayad barf giri hogi. Ghar ke andar.', 'Maybe it snowed. Inside the house.'),
    },
  },
  {
    id: 'l6', who: 'dadi', tag: 'angry', mood: 'proud',
    ...s('बेटा, ये मूँछ मैंने धूप में सफ़ेद नहीं की!', 'Beta, ye moochh maine dhoop mein safed nahi ki!', "Dear, I didn't get this white moustache by sitting in the sun!"),
    secrets: {
      base: s('कल सारा इल्ज़ाम बिल्ली पर डाल दूँगी।', 'Kal saara ilzaam billi par daal dungi.', 'Tomorrow I will blame it all on the cat.'),
      guilty: s('पोंछना भूल गई। इतनी सी ग़लती, और सारा खेल ख़त्म।', 'Ponchhna bhool gayi. Itni si galti, aur saara khel khatam.', 'I forgot to wipe it. One tiny mistake, and the game is over.'),
      furious: s('अपनी माँ से सवाल? आज से इसका दूध, चाय, लस्सी, सब बंद!', 'Apni Maa se sawaal? Aaj se iska doodh, chai, lassi, sab band!', 'He questions his own mother? No more milk, tea or lassi for him!'),
      heartbroken: s('आज मूँछ पर सवाल उठा है। कल मेरे लड्डुओं पर उठेगा।', 'Aaj moochh par sawaal utha hai. Kal mere ladduon par uthega.', 'Today they question my moustache. Tomorrow it will be my laddus.'),
      innocent: s('मूँछ? कौन सी मूँछ? ये तो बस उमर का असर है।', 'Moochh? Kaun si moochh? Ye toh bas umar ka asar hai.', 'Moustache? What moustache? This is just old age.'),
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
