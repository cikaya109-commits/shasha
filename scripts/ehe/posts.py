# Texte für Buffer (TikTok, Instagram, YouTube Shorts) zu den Ehe-Videos.
# Aufruf: python3 posts.py  -> erstellt pakete/{deutsch,english,arabic}/ mit Videos, Titelbildern und Texte-Datei
import os, shutil, json
HERE = os.path.dirname(os.path.abspath(__file__))
APP = {'ios': 'https://apps.apple.com/app/shayra/id6845102005',
       'android': 'https://play.google.com/store/apps/details?id=ch.unickat.shayra'}

P = {}
P['de'] = {
 'folder': 'deutsch',
 'head': '# Ehe-Videos – Texte für Buffer (Deutsch)',
 'how': """## So geht's
1. In Buffer «Neuer Post», Video hochladen, Kanäle **TikTok, Instagram, YouTube** wählen.
2. **Text** unten kopieren und einfügen (passt für alle drei).
3. Bei **YouTube**: Titel ins Feld «Titel», Tags ins Feld «Tags».
4. **Titelbild**: bei TikTok und Instagram das passende Bild aus diesem Ordner wählen.
5. Schalter **«KI-generierter Inhalt»** bei jedem Kanal einschalten (Pflicht, die Personen sind KI).
6. Nach dem Posten den **ersten Kommentar** schreiben und anheften.
7. Gute Zeit: 18–20 Uhr. Abwechselnd Frau- und Mann-Video posten.

Links für Bio und YouTube-Beschreibung:
- App Store: {ios}
- Google Play: {android}
""",
 'L': {'video': 'Video', 'cover': 'Titelbild', 'yt': 'YouTube-Titel', 'text': 'Text', 'tags': 'YouTube-Tags', 'first': 'Erster Kommentar'},
 'foot': 'Die Person im Video ist KI-generiert.\nshayra. – ernsthaft und halal kennenlernen. Jetzt kostenlos im App Store und bei Google Play – Link in der Bio.',
 'tagsbase': 'muslim, ehe, nikah, halal, islam, muslimische ehe, shayra',
 'posts': {
  'frau1': ('Welchen Mann solltest du nicht heiraten? 4 Warnzeichen #shorts',
            'Welchen Mann solltest du besser nicht heiraten? 🤍\n4 Warnzeichen, auf die du beim Kennenlernen achten solltest.\n\nWelches Warnzeichen fehlt noch? Schreib es in die Kommentare.',
            '#muslim #nikah #ehe #halal #muslima #shayra',
            'warnzeichen, kennenlernen, heiraten, ehemann, muslima',
            'Welches Warnzeichen ist für dich am wichtigsten? 👇'),
  'frau2': ('Wie machst du deinen Mann glücklich? 4 Tipps #shorts',
            'Wie machst du als Ehefrau deinen Mann glücklich? 🤍\n4 einfache Tipps für mehr Nähe in der Ehe.\n\nWas ist dein Tipp? Schreib es in die Kommentare.',
            '#muslim #nikah #ehe #ehefrau #muslima #shayra',
            'glückliche ehe, ehefrau, ehemann, tipps ehe, muslima',
            'Was macht dich in der Ehe glücklich? 👇'),
  'frau3': ('Kinder mit Liebe und Werten erziehen – 4 Gedanken #shorts',
            'Wie erziehen wir unsere Kinder mit Liebe und guten Werten? 🤍\n4 Gedanken für muslimische Eltern.\n\nWas ist dir bei der Erziehung wichtig? Schreib es in die Kommentare.',
            '#muslim #erziehung #muslimischefamilie #eltern #ehe #shayra',
            'kindererziehung, erziehung islam, eltern, muslimische familie, kinder',
            'Welcher Gedanke hilft dir am meisten? 👇'),
  'frau4': ('Kind und Karriere – wie geht das zusammen? 4 Tipps #shorts',
            'Kind und Karriere: Wie bringt man das heute unter einen Hut? 🤍\n4 Tipps für Paare, die beides wollen.\n\nWie macht ihr das? Schreib es in die Kommentare.',
            '#muslim #ehe #karriere #muslima #familie #shayra',
            'kind und karriere, vereinbarkeit, berufstätige mutter, familie, muslima',
            'Wie teilt ihr euch die Arbeit zu Hause auf? 👇'),
  'frau5': ('Gut mit der Familie deines Mannes auskommen – 4 Tipps #shorts',
            'Wie kommst du gut mit der Familie deines Mannes aus? 🤍\n4 Tipps für ein gutes Miteinander.\n\nWas hat dir geholfen? Schreib es in die Kommentare.',
            '#muslim #ehe #schwiegereltern #familie #muslima #shayra',
            'schwiegereltern, schwiegerfamilie, familie des mannes, ehe tipps, muslima',
            'Was ist dein bester Tipp für die Schwiegerfamilie? 👇'),
  'mann1': ('Welche Frau solltest du heiraten? Darauf kommt es an #shorts',
            'Welche Frau solltest du heiraten? 🤍\n4 Fragen, die dir bei der Wahl helfen.\n\nWas ist dir am wichtigsten? Schreib es in die Kommentare.',
            '#muslim #nikah #ehe #halal #heiraten #shayra',
            'ehefrau finden, heiraten, kennenlernen, charakter, nikah',
            'Welche Frage ist für dich die wichtigste? 👇'),
  'mann2': ('Wie unterstützt du deine Frau, wenn sie emotional ist? #shorts',
            'Wie unterstützt du deine Frau, wenn sie emotional ist? 🤍\n4 Tipps für mehr Verständnis in der Ehe.\n\nWas hilft bei euch? Schreib es in die Kommentare.',
            '#muslim #ehe #ehemann #nikah #liebe #shayra',
            'ehefrau unterstützen, gefühle, zuhören, ehemann, ehe tipps',
            'Was brauchst du, wenn es dir nicht gut geht? 👇'),
  'mann3': ('Wie hilfst du deiner Frau im Haushalt? 4 Tipps #shorts',
            'Wie unterstützt du deine Frau im Haushalt? 🤍\n4 Tipps – auch der Prophet ﷺ half seiner Familie zu Hause.\n\nWas übernimmst du zu Hause? Schreib es in die Kommentare.',
            '#muslim #ehe #ehemann #haushalt #sunnah #shayra',
            'haushalt, ehemann hilft, sunnah, ehe tipps, familie',
            'Welche Aufgabe übernimmst du gerne? 👇'),
  'mann4': ('Die Familie mit Liebe und Verständnis führen #shorts',
            'Wie führst du als Familienoberhaupt deine Familie mit Liebe und Verständnis? 🤍\n4 Gedanken: Führen heisst dienen.\n\nWas denkst du? Schreib es in die Kommentare.',
            '#muslim #ehe #ehemann #familie #shura #shayra',
            'familienoberhaupt, führung, ehemann, schura, familie',
            'Was macht für dich einen guten Ehemann aus? 👇'),
  'mann5': ('Die Rechte deiner Frau schützen – auch vor deiner Familie #shorts',
            'Wie schützt du die Rechte deiner Frau, auch gegenüber deiner Familie? 🤍\n4 Tipps für eine faire Ehe.\n\nWas denkst du? Schreib es in die Kommentare.',
            '#muslim #ehe #ehemann #rechtederfrau #familie #shayra',
            'rechte der ehefrau, schwiegereltern, ehemann, gerechtigkeit, ehe',
            'Wie findest du den richtigen Weg zwischen Frau und Eltern? 👇'),
 }}
P['en'] = {
 'folder': 'english',
 'head': '# Marriage videos – texts for Buffer (English)',
 'how': P['de']['how'],
 'L': P['de']['L'],
 'foot': 'The person in this video is AI-generated.\nshayra. – serious and halal introductions. Download free on the App Store and Google Play – link in bio.',
 'tagsbase': 'muslim, marriage, nikah, halal, islam, muslim marriage, shayra',
 'posts': {
  'frau1': ('Which man should you not marry? 4 red flags #shorts',
            'Which man should you not marry? 🤍\n4 red flags to watch for while getting to know someone.\n\nWhich red flag is missing? Tell us in the comments.',
            '#muslim #nikah #marriage #halal #muslimah #shayra',
            'red flags, getting to know, marriage advice, husband, muslimah',
            'Which red flag matters most to you? 👇'),
  'frau2': ('How to make your husband happy – 4 tips #shorts',
            'How can you make your husband happy as a wife? 🤍\n4 simple tips for more closeness in marriage.\n\nWhat is your tip? Tell us in the comments.',
            '#muslim #nikah #marriage #wife #muslimah #shayra',
            'happy marriage, wife, husband, marriage tips, muslimah',
            'What makes you happy in a marriage? 👇'),
  'frau3': ('Raising children with love and values – 4 thoughts #shorts',
            'How do we raise our children with love and good values? 🤍\n4 thoughts for Muslim parents.\n\nWhat matters most to you in parenting? Tell us in the comments.',
            '#muslim #parenting #muslimfamily #islamicparenting #marriage #shayra',
            'parenting, islamic parenting, muslim family, raising children, parents',
            'Which thought helps you most? 👇'),
  'frau4': ('Kids and career – can you have both? 4 tips #shorts',
            'Kids and career: how do you balance both today? 🤍\n4 tips for couples who want both.\n\nHow do you manage it? Tell us in the comments.',
            '#muslim #marriage #career #muslimah #family #shayra',
            'kids and career, work life balance, working mom, family, muslimah',
            'How do you share the work at home? 👇'),
  'frau5': ("Getting along with your husband's family – 4 tips #shorts",
            "How do you get along well with your husband's family? 🤍\n4 tips for a good relationship with your in-laws.\n\nWhat helped you? Tell us in the comments.",
            '#muslim #marriage #inlaws #family #muslimah #shayra',
            'in-laws, husband family, marriage tips, family, muslimah',
            'What is your best tip for in-laws? 👇'),
  'mann1': ('Which woman should you marry? What really matters #shorts',
            'Which woman should you marry? 🤍\n4 questions to help you choose.\n\nWhat matters most to you? Tell us in the comments.',
            '#muslim #nikah #marriage #halal #muslimmarriage #shayra',
            'choosing a wife, marriage, getting to know, character, nikah',
            'Which question is most important to you? 👇'),
  'mann2': ('How to support your wife when she is emotional #shorts',
            'How do you support your wife when she is emotional? 🤍\n4 tips for more understanding in marriage.\n\nWhat works for you? Tell us in the comments.',
            '#muslim #marriage #husband #nikah #love #shayra',
            'support your wife, emotions, listening, husband, marriage tips',
            'What do you need when you are not feeling well? 👇'),
  'mann3': ('How to help your wife at home – 4 tips #shorts',
            'How do you help your wife at home? 🤍\n4 tips – the Prophet ﷺ helped his family at home too.\n\nWhat do you take care of at home? Tell us in the comments.',
            '#muslim #marriage #husband #sunnah #family #shayra',
            'helping at home, housework, sunnah, husband, marriage tips',
            'Which task do you like to take on? 👇'),
  'mann4': ('Leading your family with love and understanding #shorts',
            'How do you lead your family with love and understanding? 🤍\n4 thoughts: leading means serving.\n\nWhat do you think? Tell us in the comments.',
            '#muslim #marriage #husband #family #shura #shayra',
            'head of the family, leadership, husband, shura, family',
            'What makes a good husband for you? 👇'),
  'mann5': ("Protecting your wife's rights – even with your family #shorts",
            "How do you protect your wife's rights, even towards your own family? 🤍\n4 tips for a fair marriage.\n\nWhat do you think? Tell us in the comments.",
            '#muslim #marriage #husband #wiferights #family #shayra',
            "wife's rights, in-laws, husband, fairness, marriage",
            'How do you find the balance between wife and parents? 👇'),
 }}
P['ar'] = {
 'folder': 'arabic',
 'head': '# فيديوهات الزواج – نصوص لـ Buffer (العربية)',
 'how': P['de']['how'],
 'L': P['de']['L'],
 'foot_frau': 'الشخصية في الفيديو مُنشأة بالذكاء الاصطناعي.\nshayra – تعارف جادّ وحلال. حمّله مجاناً الآن من App Store وGoogle Play – الرابط في البايو.',
 'foot_mann': 'الشخصية في الفيديو مُنشأة بالذكاء الاصطناعي.\nshayra – تعارف جادّ وحلال. حمّله مجاناً الآن من App Store وGoogle Play – الرابط في البايو.',
 'tagsbase': 'زواج, نكاح, حلال, إسلام, مسلم, الزواج في الإسلام, shayra',
 'posts': {
  'frau1': ('أي رجل يجب ألّا تتزوجيه؟ ٤ علامات تحذيرية #shorts',
            'أي رجل يجب ألّا تتزوجيه؟ 🤍\nأربع علامات تحذيرية انتبهي لها في مرحلة التعارف.\n\nما العلامة التي تنقص؟ اكتبي لنا في التعليقات.',
            '#زواج #نكاح #حلال #مسلمة #نصائح_زواج #shayra',
            'علامات تحذيرية, التعارف, اختيار الزوج, نصائح زواج, مسلمة',
            'ما أهم علامة بالنسبة لكِ؟ 👇'),
  'frau2': ('كيف تُسعدين زوجكِ؟ ٤ نصائح #shorts',
            'كيف تُسعدين زوجكِ كزوجة؟ 🤍\nأربع نصائح بسيطة لمزيد من القرب في الزواج.\n\nما نصيحتكِ؟ اكتبي لنا في التعليقات.',
            '#زواج #نكاح #الزوجة #سعادة_زوجية #مسلمة #shayra',
            'سعادة زوجية, الزوجة, الزوج, نصائح زواج, مسلمة',
            'ما الذي يُسعدكِ في الزواج؟ 👇'),
  'frau3': ('تربية الأطفال بالحب والقيم – ٤ أفكار #shorts',
            'كيف نربّي أطفالنا بالحب والقيم الطيبة؟ 🤍\nأربع أفكار للآباء والأمهات المسلمين.\n\nما الأهم لكِ في التربية؟ اكتبي لنا في التعليقات.',
            '#تربية #تربية_الأطفال #الأسرة_المسلمة #زواج #أمومة #shayra',
            'تربية الأطفال, التربية الإسلامية, الأسرة المسلمة, الأمومة, الأطفال',
            'أي فكرة تساعدكِ أكثر؟ 👇'),
  'frau4': ('الأطفال والعمل – كيف نوفّق بينهما؟ ٤ نصائح #shorts',
            'الأطفال والعمل: كيف نوفّق بينهما اليوم؟ 🤍\nأربع نصائح للزوجين اللذين يريدان الاثنين.\n\nكيف تفعلون ذلك؟ اكتبي لنا في التعليقات.',
            '#زواج #الأم_العاملة #الأسرة #مسلمة #نصائح_زواج #shayra',
            'الأم العاملة, التوفيق بين العمل والأسرة, الأسرة, نصائح زواج, مسلمة',
            'كيف تتقاسمون أعمال البيت؟ 👇'),
  'frau5': ('كيف تتعاملين جيداً مع أهل زوجكِ؟ ٤ نصائح #shorts',
            'كيف تتعاملين جيداً مع أهل زوجكِ؟ 🤍\nأربع نصائح لعلاقة طيبة مع أهل الزوج.\n\nما الذي ساعدكِ؟ اكتبي لنا في التعليقات.',
            '#زواج #أهل_الزوج #الأسرة #مسلمة #نصائح_زواج #shayra',
            'أهل الزوج, الحماة, العلاقات الأسرية, نصائح زواج, مسلمة',
            'ما أفضل نصيحة لديكِ للتعامل مع أهل الزوج؟ 👇'),
  'mann1': ('أي امرأة يجب أن تتزوج؟ هذا ما يهم #shorts',
            'أي امرأة يجب أن تتزوج؟ 🤍\nأربعة أسئلة تساعدك في الاختيار.\n\nما الأهم بالنسبة لك؟ اكتب لنا في التعليقات.',
            '#زواج #نكاح #حلال #مسلم #اختيار_الزوجة #shayra',
            'اختيار الزوجة, الزواج, التعارف, الأخلاق, نكاح',
            'أي سؤال هو الأهم بالنسبة لك؟ 👇'),
  'mann2': ('كيف تدعم زوجتك عندما تكون متأثرة عاطفياً؟ #shorts',
            'كيف تدعم زوجتك عندما تكون متأثرة عاطفياً؟ 🤍\nأربع نصائح لمزيد من التفهّم في الزواج.\n\nما الذي يساعد عندكم؟ اكتب لنا في التعليقات.',
            '#زواج #الزوج #نكاح #مودة_ورحمة #نصائح_زواج #shayra',
            'دعم الزوجة, المشاعر, الاستماع, الزوج, نصائح زواج',
            'ماذا تحتاج عندما لا تكون بخير؟ 👇'),
  'mann3': ('كيف تساعد زوجتك في البيت؟ ٤ نصائح #shorts',
            'كيف تساعد زوجتك في أعمال البيت؟ 🤍\nأربع نصائح – والنبي ﷺ كان في مهنة أهله.\n\nما الذي تتولاه في البيت؟ اكتب لنا في التعليقات.',
            '#زواج #الزوج #سنة #الأسرة #نصائح_زواج #shayra',
            'أعمال البيت, مساعدة الزوجة, السنة النبوية, الزوج, نصائح زواج',
            'أي مهمة تحب أن تتولاها؟ 👇'),
  'mann4': ('قيادة الأسرة بالحب والتفهّم #shorts',
            'كيف تقود أسرتك كربّ للأسرة بالحب والتفهّم؟ 🤍\nأربع أفكار: القيادة خدمة.\n\nما رأيك؟ اكتب لنا في التعليقات.',
            '#زواج #الزوج #الأسرة #الشورى #نصائح_زواج #shayra',
            'ربّ الأسرة, القيادة, الزوج, الشورى, الأسرة',
            'ما الذي يجعل الزوج زوجاً صالحاً برأيك؟ 👇'),
  'mann5': ('احفظ حقوق زوجتك – حتى أمام أهلك #shorts',
            'كيف تحفظ حقوق زوجتك، حتى أمام أهلك؟ 🤍\nأربع نصائح لزواج عادل.\n\nما رأيك؟ اكتب لنا في التعليقات.',
            '#زواج #الزوج #حقوق_الزوجة #الأسرة #نصائح_زواج #shayra',
            'حقوق الزوجة, أهل الزوج, الزوج, العدل, الزواج',
            'كيف توازن بين زوجتك ووالديك؟ 👇'),
 }}

def build():
    out_root = f'{HERE}/pakete'
    if os.path.exists(out_root): shutil.rmtree(out_root)
    for L, d in P.items():
        dirp = f'{out_root}/{d["folder"]}'; os.makedirs(dirp)
        lb = d['L']; md = [d['head'], '', d['how'].format(**APP), '---', '']
        for i, k in enumerate(['frau1', 'frau2', 'frau3', 'frau4', 'frau5', 'mann1', 'mann2', 'mann3', 'mann4', 'mann5']):
            yt, text, tags, ytt, first = d['posts'][k]
            foot = d.get('foot') or d['foot_' + k[:4]]
            v = f'shayra-ehe-{k}-{L}.mp4'; c = f'shayra-ehe-{k}-{L}-titelbild.jpg'
            shutil.copy(f'{HERE}/out/{v}', dirp); shutil.copy(f'{HERE}/covers/{c}', dirp)
            md += [f'## {"Frau" if k.startswith("frau") else "Mann"} {k[-1]}: {yt.replace(" #shorts", "")}', '',
                   f'**{lb["video"]}:** `{v}`  ', f'**{lb["cover"]}:** `{c}`  ',
                   f'**{lb["yt"]}:** {yt}', '', f'**{lb["text"]}:**', '```', f'{text}\n\n{foot}\n\n{tags}', '```',
                   f'**{lb["tags"]}:** {d["tagsbase"]}, {ytt}', '', f'**{lb["first"]}:** {first}', '', '---', '']
        open(f'{dirp}/texte-{L}.md', 'w').write('\n'.join(md))
        print(dirp, len(os.listdir(dirp)))
build()
