// texts.js - every string the trainee sees, in Hebrew and English. Clinical content: DRAFT for review.
const cm = (m) => (m * 100).toFixed(1);

export const T = {
  he: {
    rtl: true,
    asis: 'ASIS', umb: 'טבור', mcb: 'נקודת מקברני',
    begin: 'להתחיל', next: 'המשך', retry: 'לחתוך שוב', restart: 'מההתחלה', lang: 'English', marks: 'סימני עזר',
    up: 'שולחן ▲', down: 'שולחן ▼',
    stepOf: (i) => `שלב ${i} מתוך 3`,
    steps: ['חתך עור', 'אפונורוזיס', 'כריתה'],
    dn: { umb: 'טבור', mcb: 'מקברני', fibres: 'כיוון הסיבים', tie: 'קשירה', clamp: 'מלקחיים', zone: 'כאן חותכים', caecum: 'המעי העיוור', appendix: 'תוספתן', fascia: 'אפונורוזיס' },
    lens: 'עדשה אנטומית', lensHint: 'העדשה האנטומית פתוחה: הזיזו אותה על העור כדי לראות את השכבה שמתחת ואת מיקום התוספתן.',
    scoreLabel: 'ציון', tipHead: 'פנינה קלינית',
    quizTitle: 'שאלה לפני החתך', right: '✓ נכון.', wrongAns: '✗ לא בדיוק.', quizRow: 'שאלות הבנה', demo: 'הדגמה',
    quiz: [
      { q: 'איפה נמצאת נקודת מקברני?', opts: ['באמצע הקו שבין ה-ASIS לטבור', 'בשליש הקו, קרוב ל-ASIS', 'בשליש הקו, קרוב לטבור'], correct: 1,
        why: 'נקודת מקברני נמצאת בשליש המרחק מה-ASIS לטבור, כלומר קרוב יותר ל-ASIS.' },
      { q: 'באיזה כיוון רצים הסיבים של האפונורוזיס של השריר האלכסוני החיצוני?', opts: ['כלפי מעלה ומדיאלית', 'אופקית, לרוחב הגוף', 'כלפי מטה ומדיאלית'], correct: 2,
        why: 'הסיבים רצים כלפי מטה ומדיאלית, כמו ידיים בכיסים. פותחים לאורכם ולא חותכים אותם.' },
      { q: 'איפה חותכים את התוספתן?', opts: ['בין הקשירה למלקחיים', 'מתחת לקשירה, צמוד למעי העיוור', 'מעל המלקחיים'], correct: 0,
        why: 'בין הקשירה למלקחיים: הגדם נשאר סגור, והחלק המזוהם יוצא סגור במלקחיים.' },
    ],
    tips: [
      'מששו את ה-ASIS ואת הטבור. נקודת מקברני נמצאת בשליש הדרך מה-ASIS לטבור, על הקו שמחבר ביניהם.',
      'פותחים לאורך הסיבים, כלפי מטה ומדיאלית ("ידיים בכיסים"). כך השרירים מתפצלים ולא נחתכים, והדופן נשארת חזקה.',
      'הבסיס נמצא היכן שהטניות של המעי העיוור מתכנסות. החלק המזוהם יוצא סגור בתוך המלקחיים, והגדם נשאר קשור.',
    ],
    intro: {
      title: 'כריתת תוספתן פתוחה',
      body: 'גבר בן 24, 30 שעות של כאב בבטן הימנית התחתונה, חום 37.9 ורגישות בנקודת מקברני. הוחלט על כריתה פתוחה.\nהמטופל בהרדמה כללית, העור חוטא ומכוסה. מישוש ה-ASIS והטבור סומן.\nלפניכם שלושה חתכים. אתם בוחרים בדיוק איפה לחתוך ומקבלים ציון על הדיוק.',
      foot: 'במחשב: גרירה עם העכבר על הרקמה = חתך. גרירה מחוץ לרקמה = סיבוב המבט, גלגלת = זום. בקסדה: כוונו את הבקר ולחצו על ההדק לאורך כל החתך.',
    },
    cut1: { title: 'חתך בעור', body: 'בצעו חתך עור מעל נקודת מקברני: גרידאיירון (אלכסוני) או לנץ (רוחבי, בקפל העור).\nגררו את הסקלפל בקו אחד רציף.' },
    cut2: { title: 'האפונורוזיס של השריר האלכסוני החיצוני', body: 'השומן התת-עורי נחתך בדיאתרמיה עד לאפונורוזיס הלבן. פתחו אותו בחתך אחד לכל אורך הפצע.\nשימו לב לכיוון הסיבים.' },
    cut3: { title: 'כריתת התוספתן', body: 'השרירים פוצלו לאורך הסיבים, הצפק נפתח והמעי העיוור הוצא. המזו-אפנדיקס נקשר.\nבסיס התוספתן נמחץ ונקשר (חוט סגול), ומלקחיים הונחו מעליו.\nחתכו את התוספתן במקום הנכון.' },
    deepen: 'דיאתרמיה דרך השומן התת-עורי...',
    deliver: 'פיצול שרירים, פתיחת הצפק, הוצאת המעי העיוור...',
    tooShort: 'זה היה קצר מדי לחתך. נסו שוב בקו רציף.',
    missed: 'החתך לא חצה את התוספתן. גררו לרוחבו, מצד לצד.',
    total: 'ציון',
    r1: (s) => {
      const where = { caudal: 'נמוך מדי (קאודלי)', cranial: 'גבוה מדי (קרניאלי)', lateral: 'לטרלי מדי', medial: 'מדיאלי מדי' }[s.where];
      return [
        { label: 'מיקום', value: `${cm(s.dist)} ס"מ מנקודת מקברני`, ok: s.parts.pos >= 70, note: where ? `מרכז החתך ${where}. נקודת מקברני: שליש המרחק מה-ASIS לטבור.` : 'מרכז החתך על נקודת מקברני.' },
        { label: 'כיוון', value: `${s.style === 'gridiron' ? 'גרידאיירון' : 'לנץ'}, סטייה ${s.ang.toFixed(0)}°`, ok: s.parts.ang >= 70, note: s.style === 'gridiron' ? 'גרידאיירון: ניצב לקו שבין ה-ASIS לטבור.' : 'לנץ: רוחבי, בקפל העור. תוצאה קוסמטית טובה יותר.' },
        { label: 'אורך', value: `${cm(s.len)} ס"מ`, ok: s.parts.len >= 70, note: 'לרוב 4 עד 7 ס"מ במבוגר רזה.' + (s.wobbly ? ' החתך לא ישר: קו אחד, בטוח ורציף.' : '') },
      ];
    },
    r2: (s) => [
      { label: 'כיוון', value: `סטייה ${s.ang.toFixed(0)}° מכיוון הסיבים`, ok: s.parts.ang >= 70, note: 'הסיבים רצים כלפי מטה ומדיאלית ("ידיים בכיסים"). פותחים לאורכם, בלי לחתוך אותם.' },
      { label: 'אורך', value: s.short ? 'קצר מדי' : 'לכל אורך הפצע', ok: !s.short, note: 'פתח קצר מקשה על פיצול השרירים שמתחת.' },
    ],
    r3: (s) => {
      const z = {
        belowTie: ['מתחת לקשירה', 'הגדם לא סגור: סכנת דליפה ודימום.'],
        nearTie: ['צמוד מדי לקשירה', 'הקשירה עלולה להחליק מהגדם.'],
        good: ['בין הקשירה למלקחיים', 'נכון. נשאר גדם קצר וסגור, והחלק המזוהם יוצא סגור במלקחיים.'],
        nearClamp: ['צמוד מדי למלקחיים', 'נשאר גדם ארוך מהנדרש.'],
        clamp: ['דרך המלקחיים', 'חותכים בין הקשירה למלקחיים, לא דרכם.'],
        distal: ['מעל המלקחיים', 'נשאר גדם ארוך ופתוח, עם תוכן מזוהם.'],
      }[s.zone];
      return [{ label: 'מיקום', value: `${s.mm.toFixed(0)} מ"מ מהבסיס · ${z[0]}`, ok: s.zone === 'good', note: z[1] }];
    },
    endTitle: 'סיכום',
    grade: (t) => `ציון כולל, לפי הניסיון הראשון בכל שלב. ${t >= 85 ? 'מצוין: שלושת החתכים במקום.' : t >= 70 ? 'טוב. כדאי לחזור על השלב המסומן בכתום.' : 'כדאי לתרגל שוב, ובמיוחד את השלבים המסומנים בכתום.'}`,
    endRows: ['חתך עור', 'אפונורוזיס', 'כריתת התוספתן'],
    first: 'ניסיון ראשון', best: 'אחרון',
    endFoot: 'אחרי הכריתה: חיטוי הגדם, החזרת המעי, סגירה בשכבות. זו סימולציה לימודית, לא תחליף לאימון בהדרכה. התוכן טיוטה לאישור קליני.',
  },
  en: {
    rtl: false,
    asis: 'ASIS', umb: 'Umbilicus', mcb: "McBurney's point",
    begin: 'Begin', next: 'Continue', retry: 'Cut again', restart: 'Start over', lang: 'עברית', marks: 'Landmarks',
    up: 'Table ▲', down: 'Table ▼',
    stepOf: (i) => `Step ${i} of 3`,
    steps: ['Skin', 'Aponeurosis', 'Division'],
    dn: { umb: 'Umbilicus', mcb: 'McBurney', fibres: 'fibre direction', tie: 'tie', clamp: 'clamp', zone: 'cut here', caecum: 'caecum', appendix: 'appendix', fascia: 'aponeurosis' },
    lens: 'Anatomy lens', lensHint: 'The anatomy lens is on: move it over the skin to see the layer beneath and where the appendix lies.',
    scoreLabel: 'score', tipHead: 'Clinical pearl',
    quizTitle: 'A question before the cut', right: '✓ Correct.', wrongAns: '✗ Not quite.', quizRow: 'Questions', demo: 'Demo',
    quiz: [
      { q: "Where is McBurney's point?", opts: ['Halfway between the ASIS and the umbilicus', 'One third along the line, near the ASIS', 'One third along the line, near the umbilicus'], correct: 1,
        why: "McBurney's point lies one third of the way from the ASIS to the umbilicus, i.e. nearer the ASIS." },
      { q: 'Which way do the fibres of the external oblique aponeurosis run?', opts: ['Upwards and medially', 'Horizontally, across the body', 'Downwards and medially'], correct: 2,
        why: 'They run downwards and medially, like hands in pockets. Open along them, never across.' },
      { q: 'Where do you divide the appendix?', opts: ['Between the tie and the clamp', 'Below the tie, against the caecum', 'Above the clamp'], correct: 0,
        why: 'Between the tie and the clamp: the stump stays closed and the contaminated part leaves closed in the clamp.' },
    ],
    tips: [
      "Palpate the ASIS and the umbilicus. McBurney's point lies one third of the way from the ASIS to the umbilicus, on the line between them.",
      'Open along the fibres, downwards and medially ("hands in pockets"). The muscles are then split, not cut, and the wall stays strong.',
      'The base is where the taeniae of the caecum converge. The contaminated part leaves closed in the clamp; the stump stays tied.',
    ],
    intro: {
      title: 'Open appendectomy',
      body: 'A 24-year-old man with 30 hours of right lower quadrant pain, temperature 37.9 and tenderness at McBurney\'s point. Open appendectomy is planned.\nHe is under general anaesthesia, prepped and draped. The ASIS and umbilicus are palpated and marked.\nYou make three cuts. You choose exactly where to cut and are scored on accuracy.',
      foot: 'Desktop: drag on tissue = cut. Drag elsewhere = look around, wheel = zoom. Headset: aim the controller and hold the trigger along the whole cut.',
    },
    cut1: { title: 'Skin incision', body: 'Make a skin incision over McBurney\'s point: gridiron (oblique) or Lanz (transverse, in the skin crease).\nDraw the scalpel in one continuous line.' },
    cut2: { title: 'External oblique aponeurosis', body: 'The subcutaneous fat has been divided with diathermy down to the white aponeurosis. Open it with one cut along the length of the wound.\nMind the direction of the fibres.' },
    cut3: { title: 'Dividing the appendix', body: 'The muscles were split along their fibres, the peritoneum opened and the caecum delivered. The mesoappendix is ligated.\nThe base was crushed and tied (violet tie), and a clamp placed above it.\nDivide the appendix in the right place.' },
    deepen: 'Diathermy through the subcutaneous fat...',
    deliver: 'Muscle split, peritoneum opened, caecum delivered...',
    tooShort: 'That was too short for an incision. Try again in one continuous line.',
    missed: 'The cut did not cross the appendix. Drag across it, side to side.',
    total: 'Score',
    r1: (s) => {
      const where = { caudal: 'too caudal', cranial: 'too cranial', lateral: 'too lateral', medial: 'too medial' }[s.where];
      return [
        { label: 'Position', value: `${cm(s.dist)} cm from McBurney`, ok: s.parts.pos >= 70, note: where ? `The centre of the incision is ${where}. McBurney's point: one third of the way from the ASIS to the umbilicus.` : 'The centre of the incision is on McBurney\'s point.' },
        { label: 'Direction', value: `${s.style === 'gridiron' ? 'Gridiron' : 'Lanz'}, ${s.ang.toFixed(0)}° off`, ok: s.parts.ang >= 70, note: s.style === 'gridiron' ? 'Gridiron: perpendicular to the line from the ASIS to the umbilicus.' : 'Lanz: transverse, in the skin crease. Better cosmetic result.' },
        { label: 'Length', value: `${cm(s.len)} cm`, ok: s.parts.len >= 70, note: 'Usually 4 to 7 cm in a slim adult.' + (s.wobbly ? ' The line was not straight: one confident, continuous stroke.' : '') },
      ];
    },
    r2: (s) => [
      { label: 'Direction', value: `${s.ang.toFixed(0)}° off the fibres`, ok: s.parts.ang >= 70, note: 'The fibres run downwards and medially ("hands in pockets"). Open along them, do not cut across them.' },
      { label: 'Length', value: s.short ? 'Too short' : 'Full length of the wound', ok: !s.short, note: 'A short opening makes the muscle split beneath it harder.' },
    ],
    r3: (s) => {
      const z = {
        belowTie: ['Below the tie', 'The stump is open: risk of leak and bleeding.'],
        nearTie: ['Too close to the tie', 'The tie may slip off the stump.'],
        good: ['Between tie and clamp', 'Correct. A short, closed stump; the contaminated part leaves closed in the clamp.'],
        nearClamp: ['Too close to the clamp', 'The stump is longer than needed.'],
        clamp: ['Through the clamp', 'Cut between the tie and the clamp, not through it.'],
        distal: ['Above the clamp', 'A long, open stump with contaminated contents.'],
      }[s.zone];
      return [{ label: 'Position', value: `${s.mm.toFixed(0)} mm from base · ${z[0]}`, ok: s.zone === 'good', note: z[1] }];
    },
    endTitle: 'Summary',
    grade: (t) => `Overall score, from the first try at each step. ${t >= 85 ? 'Excellent: all three cuts in place.' : t >= 70 ? 'Good. Repeat the step marked in orange.' : 'Practise again, especially the steps marked in orange.'}`,
    endRows: ['Skin incision', 'Aponeurosis', 'Dividing the appendix'],
    first: 'first try', best: 'last',
    endFoot: 'After division: treat the stump, return the caecum, close in layers. An educational simulation, not a substitute for supervised training. Content is a draft for clinical review.',
  },
};
