# Bibliothèque de prompts

[English overview](#prompt-library-studio)

Classez vos prompts, gardez leurs versions et remplissez leurs variables avant de les copier dans
l'assistant IA de votre choix. Outil gratuit sous [licence MIT](LICENSE).

1. Créez un prompt ou chargez les 8 exemples. Classez-les par catégorie et marquez vos favoris.
2. Écrivez `{{sujet}}` dans le texte pour créer une variable, puis remplissez le formulaire.
   `{{ton:=cordial}}` donne en plus une valeur par défaut.
3. Copiez le texte final. Une variable vide demande votre accord et reste écrite entre accolades.

Pour garder des accolades telles quelles, ajoutez un point d'exclamation : `{{!sujet}}` donne `{{sujet}}`.
Les commentaires d'autres langages de modèles restent intacts s'ils commencent par une espace ou un tiret :
`{{! note }}`, `{{!-- note --}}`.

### Versions et onglets

Chaque enregistrement ajoute une version. Restaurer une ancienne version en crée une nouvelle, sans toucher
à l'historique. Si le même prompt a changé dans un autre onglet, l'outil vous demande quoi faire.

### Export et import

Le fichier JSON contient les prompts cochés, avec toutes leurs versions et un numéro de format. À l'import,
le fichier entier est contrôlé puis affiché avant toute écriture. Pour un prompt déjà présent, vous pouvez
l'ignorer, garder les deux ou le remplacer : les versions du fichier s'ajoutent alors à votre historique.

### Confidentialité

La politique de sécurité de la page interdit les connexions réseau. Les prompts, leurs versions et la langue
de l'interface sont mémorisés dans ce navigateur. Vider les données du site les efface. Les valeurs des
variables et les modifications non enregistrées disparaissent à la fermeture de l'onglet.

Le stockage est `localStorage`, sous une seule clé : l'écriture est immédiate, un import passe en entier ou
pas du tout, et les autres onglets sont prévenus.

### Limites

- 500 prompts, 50 versions par prompt, 20 000 caractères par texte, 4 millions de caractères en tout.
  À 50 versions, l'outil refuse l'enregistrement et propose de supprimer les plus anciennes.
- Le plafond de 4 millions de caractères a été atteint dans Chromium, Firefox et WebKit sous Windows, pas dans
  Safari lui-même. Si un navigateur refuse plus tôt, l'outil le dit et,
  sauf pour un import, propose de télécharger la bibliothèque avec le changement refusé.
- La bibliothèque n'est pas synchronisée entre appareils : passez par l'export.
- Safari peut effacer ces données après sept jours d'utilisation du navigateur sans interaction avec le site.
- En navigation privée, la bibliothèque disparaît à la fermeture du dernier onglet privé.
- Un prompt est reconnu à l'import par son identifiant, pas par son titre.
- Deux onglets qui écrivent au même instant, à quelques millisecondes près, ne sont pas départagés.

Sources : [docs/sources.md](docs/sources.md).

### Installation

Node.js 22.12 ou plus récent : `npm ci --ignore-scripts`, `npm run build`, puis `npm run serve:dist` et
`http://127.0.0.1:4186/outils/bibliotheque-prompts/app/`. Contrôles : `npm run verify` et `npm run test:e2e`.

## Prompt Library Studio

Organize your prompts, keep their versions and fill in their variables before copying them into the AI
assistant of your choice. Free, [MIT license](LICENSE).

1. Create a prompt or load the 8 examples. Sort them by category and mark your favorites.
2. Write `{{topic}}` in the text to create a variable, then fill in the form.
   `{{tone:=friendly}}` also gives it a default value.
3. Copy the final text. An empty variable needs your approval and stays written between braces.

To keep braces as they are, add an exclamation mark: `{{!topic}}` gives `{{topic}}`.
Comments of other template languages stay intact when they start with a space or a dash: `{{! note }}`,
`{{!-- note --}}`.

### Versions and tabs

Each save adds a version. Restoring an old version creates a new one and leaves the history intact. If the
same prompt changed in another tab, the tool asks you what to do.

### Export and import

The JSON file holds the ticked prompts, all their versions and a format number. On import, the whole file is
checked, then shown before anything is written. For a prompt already present, you can skip it, keep both or
replace it: the versions from the file are then added to your history.

### Privacy

The page's security policy forbids network connections. Prompts, their versions and the interface language
are stored in this browser. Clearing the site data erases them. Variable values and unsaved changes disappear
when you close the tab.

Storage is `localStorage`, under a single key: writes are immediate, an import goes through entirely or not at
all, and other tabs are notified.

### Limits

- 500 prompts, 50 versions per prompt, 20,000 characters per text, 4 million characters in total. At 50
  versions, the tool refuses to save and offers to delete the oldest ones.
- The 4 million character limit was reached in Chromium, Firefox and WebKit on Windows, not in Safari itself.
  If a browser refuses earlier, the tool says so and, except for an import,
  offers to download the library with the refused change.
- The library is not synchronized between devices: use the export.
- Safari may erase this data after seven days of browser use without interaction with the site.
- In private browsing, the library disappears when the last private tab closes.
- On import, a prompt is recognized by its identifier, not by its title.
- Two tabs writing at the same instant, within a few milliseconds, are not arbitrated.

Sources: [docs/sources.md](docs/sources.md).

### Setup

Node.js 22.12 or later: `npm ci --ignore-scripts`, `npm run build`, then `npm run serve:dist` and
`http://127.0.0.1:4186/outils/bibliotheque-prompts/app/`. Checks: `npm run verify` and `npm run test:e2e`.

## À propos / About

Outil conçu et maintenu par [Kevin Tomas](https://www.custom-digital-services.com/?utm_source=github&utm_medium=readme&utm_campaign=bibliotheque-prompts-local), freelance Power
Platform et IA Microsoft (Custom Digital Services). Version en ligne :
[www.custom-digital-services.com/outils/bibliotheque-prompts](https://www.custom-digital-services.com/outils/bibliotheque-prompts/?utm_source=github&utm_medium=readme&utm_campaign=bibliotheque-prompts-local).

Built and maintained by Kevin Tomas, freelance Power Platform and Microsoft AI consultant (Custom Digital
Services). Try it online:
[www.custom-digital-services.com/en-us/outils/bibliotheque-prompts](https://www.custom-digital-services.com/en-us/outils/bibliotheque-prompts/?utm_source=github&utm_medium=readme&utm_campaign=bibliotheque-prompts-local).
