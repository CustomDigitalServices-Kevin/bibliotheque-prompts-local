import type { Content, Prompt } from "./model";

const SAVED_AT = "2026-12-23T09:00:00Z";

const fr: readonly Content[] = [
  {
    title: "Répondre à un message délicat",
    category: "Rédaction",
    text: `Rédige une réponse à ce message : {{message reçu}}

Mon objectif : {{objectif}}
Ton attendu : {{ton:=cordial et direct}}

Commence par reconnaître le point principal de la personne. Donne une seule proposition concrète. Reste sous 150 mots. N'invente aucun fait : si une information manque, écris [à compléter].`,
  },
  {
    title: "Compte rendu à partir de notes",
    category: "Réunion",
    text: `Transforme ces notes en compte rendu : {{notes}}

Date de la réunion : {{date}}

Présente trois parties : décisions, actions (qui, quoi, pour quand), questions ouvertes. Si une action n'a pas de responsable ou de date, signale-le au lieu de deviner.`,
  },
  {
    title: "Comparer des options",
    category: "Décision",
    text: `Aide-moi à choisir entre : {{options}}

Mes critères, du plus important au moins important : {{critères}}
Ma contrainte non négociable : {{contrainte}}

Écarte d'abord les options qui ne respectent pas la contrainte. Compare ensuite les autres critère par critère. Termine par ta recommandation et par ce qui te ferait changer d'avis.`,
  },
  {
    title: "Relire une fonction",
    category: "Code",
    text: `Relis cette fonction écrite en {{langage}} :

{{code}}

Elle doit : {{comportement attendu}}

Liste d'abord les erreurs avérées, avec une entrée qui les déclenche. Liste ensuite les cas limites non traités. Garde les remarques de style pour la fin, trois au plus.`,
  },
  {
    title: "Expliquer une formule de tableur",
    category: "Données",
    text: `Explique cette formule à une personne qui débute : {{formule}}

Contexte du tableau : {{contexte}}

Décris chaque fonction de l'intérieur vers l'extérieur, puis donne un exemple avec de petites valeurs. Indique dans quels cas la formule renvoie une erreur.`,
  },
  {
    title: "Apprendre une notion par étapes",
    category: "Apprentissage",
    text: `Enseigne-moi : {{notion}}
Ce que je sais déjà : {{niveau actuel}}

Avance une étape à la fois. Après chaque étape, pose-moi une question et attends ma réponse avant de continuer. Si je me trompe, explique l'erreur avec un autre exemple.`,
  },
  {
    title: "Plan de vidéo explicative",
    category: "Vidéo",
    text: `Prépare le plan d'une vidéo de {{durée}} sur : {{sujet}}
Public : {{public}}

Donne : une phrase d'ouverture qui énonce le problème, trois à cinq séquences avec ce qui se voit à l'écran, puis la seule action à proposer à la fin. Signale les affirmations à vérifier avant le tournage.`,
  },
  {
    title: "Créer un modèle d'e-mail à trous",
    category: "Rédaction",
    text: `Écris un modèle d'e-mail pour : {{situation}}

Laisse ces repères tels quels dans le modèle, je les remplirai plus tard : {{!prénom}}, {{!date}}, {{!lien}}.

Propose deux objets de moins de 50 caractères. Le corps tient en 120 mots et ne contient qu'une demande.`,
  },
];

const en: readonly Content[] = [
  {
    title: "Reply to a difficult message",
    category: "Writing",
    text: `Write a reply to this message: {{message received}}

My goal: {{goal}}
Tone: {{tone:=friendly and direct}}

Start by acknowledging the person's main point. Make one concrete proposal. Stay under 150 words. Do not invent facts: if something is missing, write [to complete].`,
  },
  {
    title: "Meeting minutes from notes",
    category: "Meetings",
    text: `Turn these notes into minutes: {{notes}}

Meeting date: {{date}}

Use three parts: decisions, actions (who, what, by when), open questions. If an action has no owner or no date, say so instead of guessing.`,
  },
  {
    title: "Compare options",
    category: "Decisions",
    text: `Help me choose between: {{options}}

My criteria, most important first: {{criteria}}
My hard constraint: {{constraint}}

First rule out the options that break the constraint. Then compare the others criterion by criterion. End with your recommendation and what would change your mind.`,
  },
  {
    title: "Review a function",
    category: "Code",
    text: `Review this function written in {{language}}:

{{code}}

It should: {{expected behavior}}

List proven bugs first, each with an input that triggers it. Then list the edge cases that are not handled. Keep style remarks for the end, three at most.`,
  },
  {
    title: "Explain a spreadsheet formula",
    category: "Data",
    text: `Explain this formula to a beginner: {{formula}}

About the sheet: {{context}}

Describe each function from the inside out, then give an example with small values. Say when the formula returns an error.`,
  },
  {
    title: "Learn a concept step by step",
    category: "Learning",
    text: `Teach me: {{concept}}
What I already know: {{current level}}

Go one step at a time. After each step, ask me a question and wait for my answer before moving on. If I am wrong, explain the mistake with another example.`,
  },
  {
    title: "Outline an explainer video",
    category: "Video",
    text: `Outline a {{length}} video about: {{topic}}
Audience: {{audience}}

Give an opening sentence that states the problem, three to five sequences with what appears on screen, then the single action to suggest at the end. Flag the claims to check before filming.`,
  },
  {
    title: "Create a fill-in email template",
    category: "Writing",
    text: `Write an email template for: {{situation}}

Keep these markers as they are in the template, I will fill them in later: {{!first name}}, {{!date}}, {{!link}}.

Suggest two subject lines under 50 characters. The body fits in 120 words and makes a single request.`,
  },
];

/** Fixed ids and dates: loading the examples twice adds nothing. */
export function examplePrompts(language: "fr" | "en"): Prompt[] {
  return (language === "fr" ? fr : en).map((content, index) => ({
    id: "example-" + language + "-" + String(index + 1),
    favorite: false,
    versions: [{ savedAt: SAVED_AT, ...content }],
  }));
}
