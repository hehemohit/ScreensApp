// @ts-nocheck -- the organiser's own PA tool's templates, copied as they are (23 Oct)
// from ~/Downloads/DevFest/Sound/Announcements/devfest-pa-control-center.html:
// its attention calls, its time words in Hindi and Gujarati, its kinds of
// session and its fifteen templates, each giving the announcement in all
// three languages from a few fields. Not retyped: copied, so the words are the
// ones the 26 recordings were made from. Only scriptsFor is new.
const OPENINGS={
  plain:{label:"Your kind attention please · कृपया ध्यान दें · કૃપા કરીને ધ્યાન આપો",en:"Your kind attention please.",hi:"कृपया ध्यान दें।",gu:"કૃપા કરીને ધ્યાન આપો."},
  railway:{label:"Railway style: Passengers · यात्रीगण · મુસાફરો",en:"Passengers, your kind attention please.",hi:"यात्रीगण कृपया ध्यान दें।",gu:"મુસાફરો કૃપયા ધ્યાન આપે."}
};
const OLD_OPENINGS=[{en:"Your kind attention please.",hi:"प्रतिभागीगण कृपया ध्यान दें।",gu:"સહભાગીઓ કૃપયા ધ્યાન આપે."}];
const OP=OPENINGS.railway;
function clock(t){ const m=String(t||"").match(/^\s*(\d{1,2})(?:[:.](\d{2}))?\s*([AaPp])\.?\s*[Mm]?\.?\s*$/); if(!m) return null;
  const h=+m[1], mm=m[2]&&m[2]!=="00"?":"+m[2]:"", pm=/p/i.test(m[3]), h24=(h%12)+(pm?12:0);
  const part=h24<12?0:h24<16?1:h24<19?2:3; return {txt:h+mm,part}; }
const tHi=t=>{ const c=clock(t); return c?`${["सुबह","दोपहर","शाम","रात"][c.part]} ${c.txt} बजे`:t; };
const tGu=(t,until)=>{ const c=clock(t); return c?`${["સવારે","બપોરે","સાંજે","રાત્રે"][c.part]} ${c.txt} ${until?"વાગ્યા":"વાગ્યે"}`:t; };
const KIND={
  session:{label:"Session",en:"session",hi:"सत्र",gu:"સત્ર",hg:"m",gg:"n"},
  keynote:{label:"Keynote",en:"keynote session",hi:"कीनोट सत्र",gu:"કીનોટ સત્ર",hg:"m",gg:"n"},
  lightning:{label:"Lightning talk",en:"lightning talk",hi:"लाइटनिंग टॉक",gu:"લાઇટનિંગ ટૉક",hg:"f",gg:"f"},
  opening:{label:"Opening note",en:"opening note",hi:"उद्घाटन संबोधन",gu:"ઉદ્ઘાટન સંબોધન",hg:"m",gg:"n"},
  closing:{label:"Closing note",en:"closing note",hi:"समापन संबोधन",gu:"સમાપન સંબોધન",hg:"m",gg:"n"},
  panel:{label:"Panel discussion",en:"panel discussion",hi:"पैनल चर्चा",gu:"પેનલ ચર્ચા",hg:"f",gg:"f"},
  jam:{label:"Jamming session",en:"jamming session",hi:"जैमिंग सत्र",gu:"જામિંગ સત્ર",hg:"m",gg:"n"}
};
const KIND_OPTS=Object.entries(KIND).map(([k,v])=>[k,v.label]);
const TPL={
  welcome:{name:"Welcome and opening",cat:"general",fields:[["room","Hall or room","Main Hall"]],
    title:f=>"Welcome and opening",
    gen:(f,E)=>({hi:`${E} में आप सभी का हार्दिक स्वागत है। उद्घाटन सत्र कुछ ही समय में ${f.room} में शुरू होगा। कृपया अपना स्थान ग्रहण करें।`,
      en:`A very warm welcome to everyone at ${E}. The opening session will begin shortly in ${f.room}. Please take your seats.`,
      gu:`${E}માં આપ સૌનું હાર્દિક સ્વાગત છે. ઉદ્ઘાટન સત્ર થોડી જ વારમાં ${f.room} ખાતે શરૂ થશે. કૃપા કરી આપનું સ્થાન ગ્રહણ કરો.`})},
  seats:{name:"Please take your seats",cat:"general",fields:[["room","Hall or room","Main Hall"]],
    title:f=>`Take your seats · ${f.room}`,
    gen:f=>({hi:`अगला सत्र ${f.room} में शुरू होने वाला है। कृपया अपना स्थान ग्रहण करें और अपने फ़ोन साइलेंट मोड पर रखें।`,
      en:`The next session is about to begin in ${f.room}. Please take your seats and keep your phones on silent.`,
      gu:`આગામી સત્ર ${f.room} ખાતે શરૂ થવાનું છે. કૃપા કરી આપનું સ્થાન ગ્રહણ કરો અને આપના ફોન સાઇલન્ટ મોડ પર રાખો.`})},
  session:{name:"Talk or session",cat:"speakers",fields:[["kind","Type of talk","session",KIND_OPTS],["speaker","Speaker (leave empty if not announced)",""],["title","Talk title (optional)",""],["room","Hall or room","Main Hall"],["mins","Starts in","5",[["now","Starting now"],["2","2 minutes"],["5","5 minutes"],["10","10 minutes"],["15","15 minutes"],["30","30 minutes"]]]],
    title:f=>{ const k=KIND[f.kind]||KIND.session; return f.speaker?`${f.speaker} · ${k.label}`:(f.title||k.label); },
    gen:f=>{ const k=KIND[f.kind]||KIND.session, R=f.room, now=f.mins==="now", T=f.title?`"${f.title}" `:"";
      const en=`The ${k.en}${f.title?` "${f.title}"`:""}${f.speaker?` by ${f.speaker}`:""}`;
      const hi=`${f.speaker?`${f.speaker} द्वारा `:""}${T}${k.hi}`, gu=`${f.speaker?`${f.speaker} દ્વારા `:""}${T}${k.gu}`;
      return now ? {
        en:`${en} is starting now in ${R}. Please make your way to ${R}.`,
        hi:`${hi} अब ${R} में शुरू हो ${k.hg==="f"?"रही":"रहा"} है। कृपया ${R} में पहुँचें।`,
        gu:`${gu} હવે ${R} ખાતે શરૂ થઈ ${k.gg==="f"?"રહી":"રહ્યું"} છે. કૃપા કરી ${R} ખાતે પહોંચો.`} : {
        en:`${en} will begin in ${f.mins} minutes in ${R}. Please make your way to ${R}.`,
        hi:`${hi} ${f.mins} मिनट में ${R} में शुरू ${k.hg==="f"?"होगी":"होगा"}। कृपया समय पर ${R} में पहुँचें।`,
        gu:`${gu} ${f.mins} મિનિટમાં ${R} ખાતે શરૂ થશે. કૃપા કરી સમયસર ${R} ખાતે પહોંચો.`}; }},
  registration:{name:"Registration open",cat:"general",fields:[["desk","Registration at","Registration Desk"],["until","Open until","10:00 AM"]],
    title:f=>"Registration open",
    gen:(f,E)=>({en:`Welcome to ${E}! Registration is now open at the ${f.desk} and will continue until ${f.until}. Please collect your badge and wear it throughout the day.`,
      hi:`${E} में आपका स्वागत है! पंजीकरण अब ${f.desk} पर शुरू हो गया है और ${tHi(f.until)} तक चलेगा। कृपया अपना बैज लें और पूरे दिन इसे पहनकर रखें।`,
      gu:`${E}માં આપનું સ્વાગત છે! નોંધણી હવે ${f.desk} પર શરૂ થઈ ગઈ છે અને ${tGu(f.until,1)} સુધી ચાલશે. કૃપા કરી આપનો બેજ મેળવો અને આખો દિવસ તે પહેરી રાખો.`})},
  breakfast:{name:"Breakfast and networking",cat:"food",fields:[["place","Place","Dining Area"],["until","Served until","9:30 AM"]],
    title:f=>"Breakfast and networking",
    gen:f=>({en:`Breakfast is now being served at the ${f.place} until ${f.until}. Enjoy your breakfast and take this time to meet fellow attendees.`,
      hi:`नाश्ता अब ${f.place} में परोसा जा रहा है और ${tHi(f.until)} तक उपलब्ध रहेगा। नाश्ते का आनंद लें और इस समय में दूसरे लोगों से मिलें।`,
      gu:`નાસ્તો હવે ${f.place} ખાતે પીરસવામાં આવી રહ્યો છે અને ${tGu(f.until,1)} સુધી ઉપલબ્ધ રહેશે. નાસ્તાનો આનંદ માણો અને આ સમયમાં અન્ય લોકોને મળો.`})},
  breakfastEnd:{name:"Breakfast closing soon",cat:"food",fields:[["mins","Closes in (minutes)","15"],["at","Briefing starts at","10:00 AM"],["room","Briefing hall","Main Hall"]],
    title:f=>`Breakfast closes in ${f.mins} min`,
    gen:f=>({en:`Breakfast will close in ${f.mins} minutes. The security briefing and welcome note begins at ${f.at} in ${f.room}.`,
      hi:`नाश्ता ${f.mins} मिनट में बंद हो जाएगा। सुरक्षा ब्रीफ़िंग और स्वागत संबोधन ${tHi(f.at)} ${f.room} में शुरू होगा।`,
      gu:`નાસ્તો ${f.mins} મિનિટમાં બંધ થઈ જશે. સુરક્ષા બ્રીફિંગ અને સ્વાગત સંબોધન ${tGu(f.at)} ${f.room} ખાતે શરૂ થશે.`})},
  briefing:{name:"Security briefing and welcome",cat:"general",fields:[["mins","Starts in (minutes)","5"],["room","Hall or room","Main Hall"]],
    title:f=>"Security briefing & welcome",
    gen:f=>({en:`The security briefing and welcome note will begin in ${f.mins} minutes in ${f.room}. Please take your seats in ${f.room}.`,
      hi:`सुरक्षा ब्रीफ़िंग और स्वागत संबोधन ${f.mins} मिनट में ${f.room} में शुरू होगा। कृपया ${f.room} में अपना स्थान ग्रहण करें।`,
      gu:`સુરક્ષા બ્રીફિંગ અને સ્વાગત સંબોધન ${f.mins} મિનિટમાં ${f.room} ખાતે શરૂ થશે. કૃપા કરી ${f.room} ખાતે આપનું સ્થાન ગ્રહણ કરો.`})},
  lunch:{name:"Lunch",cat:"food",fields:[["place","Place","Dining Area"],["until","Served until","2:00 PM"]],
    title:f=>"Lunch is served",
    gen:f=>({hi:`दोपहर का भोजन अब ${f.place} में परोसा जा रहा है। भोजन ${tHi(f.until)} तक उपलब्ध रहेगा। कृपया काउंटर पर अपना बैज दिखाएँ।`,
      en:`Lunch is now being served at the ${f.place} and will be available until ${f.until}. Please show your badge at the counter.`,
      gu:`બપોરનું ભોજન હવે ${f.place} ખાતે પીરસવામાં આવી રહ્યું છે. ભોજન ${tGu(f.until,1)} સુધી ઉપલબ્ધ રહેશે. કૃપા કરી કાઉન્ટર પર આપનો બેજ બતાવો.`})},
  lunchEnd:{name:"Lunch closing soon",cat:"food",fields:[["mins","Closes in (minutes)","10"],["room","Next session hall","Main Hall"]],
    title:f=>`Lunch closes in ${f.mins} min`,
    gen:f=>({hi:`भोजन काउंटर ${f.mins} मिनट में बंद हो जाएगा। भोजन के बाद कृपया ${f.room} में पहुँचें।`,
      en:`The lunch counter will close in ${f.mins} minutes. After lunch, please make your way to ${f.room}.`,
      gu:`ભોજન કાઉન્ટર ${f.mins} મિનિટમાં બંધ થઈ જશે. ભોજન પછી કૃપા કરી ${f.room} ખાતે પહોંચો.`})},
  tea:{name:"Tea break",cat:"food",fields:[["mins","Break length (minutes)","15"],["place","Place","Foyer"],["resume","Sessions resume at","4:00 PM"]],
    title:f=>`Tea break · ${f.mins} min`,
    gen:f=>({hi:`अब ${f.mins} मिनट का चाय विराम है। चाय और नाश्ता ${f.place} में उपलब्ध है। सत्र ${f.resume} से फिर से शुरू होंगे।`,
      en:`We are now taking a ${f.mins}-minute tea break. Tea and snacks are available at the ${f.place}. Sessions resume at ${f.resume}.`,
      gu:`હવે ${f.mins} મિનિટનો ચા વિરામ છે. ચા અને નાસ્તો ${f.place} ખાતે ઉપલબ્ધ છે. સત્રો ${f.resume} થી ફરી શરૂ થશે.`})},
  activity:{name:"Activity",cat:"activities",fields:[["activity","Activity","The tech quiz"],["time","Time","3:30 PM"],["place","Place","Community Booth"]],
    title:f=>`${f.activity} · ${f.time}`,
    gen:f=>({hi:`${f.activity} ${f.time} पर ${f.place} में शुरू होगा। आप सभी का इसमें स्वागत है।`,
      en:`${f.activity} will begin at ${f.time} at the ${f.place}. Everyone is welcome to join.`,
      gu:`${f.activity} ${f.time} થી ${f.place} ખાતે શરૂ થશે. આપ સૌનું તેમાં સ્વાગત છે.`})},
  photo:{name:"Group photo",cat:"activities",fields:[["mins","In (minutes)","10"],["place","Place","Main Stage"]],
    title:f=>`Group photo · ${f.mins} min`,
    gen:f=>({hi:`${f.mins} मिनट में ${f.place} पर सामूहिक फ़ोटो लिया जाएगा। कृपया सभी लोग समय पर वहाँ पहुँचें।`,
      en:`The group photo will be taken in ${f.mins} minutes at the ${f.place}. Everyone, please gather there on time.`,
      gu:`${f.mins} મિનિટમાં ${f.place} ખાતે ગ્રુપ ફોટો લેવામાં આવશે. કૃપા કરી સૌ સમયસર પહોંચો.`})},
  lost:{name:"Lost and found",cat:"general",fields:[["item","Item found","black backpack"],["desk","Collect from","Registration Desk"]],
    title:f=>`Found: ${f.item}`,
    gen:f=>({hi:`एक ${f.item} मिला है। यदि यह आपका है, तो कृपया इसे ${f.desk} से ले लें।`,
      en:`A ${f.item} has been found. If it belongs to you, please collect it from the ${f.desk}.`,
      gu:`એક ${f.item} મળ્યું છે. જો આ આપનું હોય, તો કૃપા કરી ${f.desk} પરથી મેળવી લો.`})},
  closing:{name:"Closing and thank you",cat:"general",fields:[],
    title:f=>"Closing and thank you",
    gen:(f,E)=>({hi:`${E} में शामिल होने के लिए आप सभी का धन्यवाद। कृपया जाते समय अपना सामान साथ ले जाएँ। फिर मिलेंगे!`,
      en:`Thank you all for being part of ${E}. Please take your belongings with you as you leave. See you next time!`,
      gu:`${E}માં જોડાવા બદલ આપ સૌનો આભાર. જતી વખતે કૃપા કરી આપનો સામાન સાથે લઈ જજો. ફરી મળીશું!`})},
  custom:{name:"Your own text",cat:"general",fields:[],title:f=>"New announcement",gen:null}
};

/** A template's announcement in all three languages, with the railway attention call first (the tool's genScripts). */
export function scriptsFor(tpl, fields, event = 'DevFest Gandhinagar') {
  const t = TPL[tpl];
  if (!t || !t.gen) return null;
  const f = {};
  t.fields.forEach(([k, , d]) => { f[k] = d; });
  Object.assign(f, fields || {});
  const out = t.gen(f, event);
  return { hi: `${OP.hi} ${out.hi}`, en: `${OP.en} ${out.en}`, gu: `${OP.gu} ${out.gu}`, title: t.title(f) };
}

export { TPL, KIND, KIND_OPTS, OPENINGS, OP };
