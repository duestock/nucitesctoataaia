import { Devvit, SettingScope } from '@devvit/public-api';

Devvit.configure({
  redditAPI: true,
  http: true
});

Devvit.addSettings([
  {
    name: 'GEMINI_API_KEY',
    label: 'Gemini API Key',
    type: 'string',
    isSecret: true,
    scope: SettingScope.App,
  },
]);

async function callGemini(prompt: string, apiKey: string) {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: prompt }],
          },
        ],
      }),
    }
  );

  const data = await response.json();

  return (
    data?.candidates?.[0]?.content?.parts?.[0]?.text || null
  );
}


Devvit.addTrigger({
  event: 'PostSubmit',
  onEvent: async (event, context) => {
    console.log('POST:', event.post.title);

    try {
      if(event.post?.selftext.split(" ").length > 180) {
        const apiKey = await context.settings.get('GEMINI_API_KEY');
        if (!apiKey) return;

        await new Promise(r => setTimeout(r, 1500));

        const prompt = `
        Vei primi o postare de pe Reddit.

        Explică ce a pățit persoana, ca și cum i-ai povesti unui prieten, într-un mod relaxat, natural și ușor amuzant.

        IMPORTANT:
        - Nu inventa nimic și nu adăuga detalii care nu apar în text.
        - Nu analiza excesiv și nu filozofa.
        - Nu da sfaturi.
        - Nu menționa genul persoanei decât dacă e clar din text. Dacă nu e clar, evită complet.
        - Nu folosi formulări formale sau „de AI”.

        Stil:
        - foarte natural, de parcă vorbești cu un prieten
        - ușor „de cartier”, dar fără exagerări sau cringe
        - poate include mici expresii gen „gen”, „adică”, „la modul”, „efectiv”
        - să sune relaxat, nu ca un eseu
        - poate avea un pic de umor fin, dar fără să schimbe sensul

        Structură:
        - spune pe scurt contextul
        - apoi explică ce se întâmplă concret, în ordine
        - termină cu problema principală și cum se simte persoana
        - fa referinta exact la persoana - daca explici, explica ca "Userului i se intampla", sau "Userul se simte intr-un fel", etc.
        - mesajul tau de fapt trebuie sa fie ca si cum i-ai povesti altcuiva ce a patit acest om. 

        Lungime:
        - 4-6 propoziții

        Output:
        - doar textul final, fără introduceri

        Postare:
        """
        ${event.post?.selftext}
        """`;

        const aiText = await callGemini(prompt, apiKey);

        const finalText = aiText || null;

        await context.reddit.submitComment({
          id: event.post?.id,
          text: finalText,
        });

        console.log('COMMENT:', finalText);
      }
    } catch (err) {
      console.error('ERROR:', err);
    }
  },
});

Devvit.addTrigger({
  event: 'CommentSubmit',
  onEvent: async (event, context) => {
    try {
      const comment = event.comment;

      if (comment.authorName === 'nucitesctoataaia') return;

      const parentId = comment.parentId;
      if (!parentId) return;

      const parent = await context.reddit.getCommentById(parentId);

      if (parent.authorName !== 'nucitesctoataaia') return;

      console.log('REPLY TO BOT DETECTED');

      const apiKey = await context.settings.get('GEMINI_API_KEY');
      if (!apiKey) return;

      const prompt = `
      Ai o conversație pe Reddit.

      Trebuie să răspunzi la comentariul unui user, într-un mod natural, relaxat și de parcă ai fi un om real.

      IMPORTANT:
      - Nu suna ca un AI.
      - Nu fi formal.
      - Nu explica ce faci, doar răspunde direct.
      - Fii scurt (1-2 propoziții max).
      - Sună ca o conversație reală, nu ca un text scris.

      STIL:
      - relaxat, „de băieți”, conversational
      - poți folosi expresii gen „gen”, „frate”, „efectiv”, „adică”
      - dacă userul e chill → răspunde normal
      - dacă userul te ia la mișto sau e ironic → poți să răspunzi și tu la mișto, dar fără să devii toxic
      - puțin umor e bine, dar natural, nu forțat
      - fii relaxat, mai pe glume, pe d-astea. Daca vezi ca ala iti da un raspuns asa la misto, ia-l si tu pe sus, daca e cazul. 
      Nota interna: Fii destins, ca intr-un grup de prieteni la bere.

      CONTEXT:

      Comentariul userului:
      "${comment?.body}"

      Comentariul tău anterior:
      "${parent.body}"

      Postarea inițială:
      "${event.post?.selftext}"

      Răspunde ca într-o conversație reală pe Reddit.
      `;

      const aiReply = await callGemini(prompt, apiKey);

      const finalReply = aiReply || 'Stai bobiță că ceva nu mi-a mers bine și m-am pierdut, nu știu să-ți răspund să moară ce-am pe casă.';

      await new Promise(r => setTimeout(r, 1500));

      await context.reddit.submitComment({
        id: comment?.id, 
        text: finalReply,
      });

      console.log('REPLIED:', finalReply);
    } catch (err) {
      console.error('ERROR REPLY:', err);
    }
  },
});

export default Devvit;