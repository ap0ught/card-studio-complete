# Mayfield Hall · Deck Studio

The default game title is **Letters to Roxie**. Mayfield Hall is the setting, and you can change the title in the editor.

## The game

On the Longest Night, Queen Roxie opens the royal post and declares that whoever delivers the most letters will earn her favor for a full year, from this Longest Night to the next. She records each delivery in the royal ledger. Kitchen deliveries do not count, a provision Prince Louie takes personally.

This family photo card game is for 2–4 players. Draw a card, play one of your two cards, and resolve its ability. Your aim is to stay in the round and finish with the highest card still in play, or be the last player remaining. Each round winner delivers one letter and takes one heart. The Card Guide covers setup, scoring, and the face-down reserve used when Kahres requires a replacement and the draw pile is empty.

When the draw pile runs out, finish the current turn. If more than one courier remains, each reveals the card left in their hand. The highest value delivers a letter to Queen Roxie and earns one heart. Among tied couriers, compare the total value of discarded cards. If they are still tied, each tied courier delivers a letter and earns one heart.

## In the bag

- 16 photo cards
- 16 heart tokens for tracking delivered letters, including shared round wins
- One slit-and-fold booklet: Card Guide

| Value | Card or type | Cards | Card Guide title |
|---:|---|---|---|
| 8 | Roxie | Roxie | Queen |
| 7 | Louie | Louie | Prince |
| 6 | Asher | Asher | Advisor |
| 5 | Kahres | Caralena, Charlie | General |
| 4 | Mayfield | Christopher, Jolena | Protector |
| 3 | Kiers | Jacob, Vicki | Judge/Scales |
| 2 | Kids | Nathan, Nova | Scholar/Teacher |
| 1 | Pastimes | Gaming, Books, Thrifting, Pokemon, Crafting | Opposer |

## Deploy to Vercel

Extract the ZIP. Deploy the whole folder so the `portraits/`, `templates/`, `api/`, and `print/` directories stay in place.

- **Vercel CLI:** Open a terminal in the extracted folder and run `npx vercel deploy --prod`. Follow the prompts to sign in and create or link the project.
- **Vercel dashboard:** Push the extracted files to a private Git repository. In Vercel, import that repository, select **Other** if asked for a framework, and deploy from the directory containing `vercel.json`. No build command is required.

The bundled family portraits are served with the app. Restrict access to the whole deployment if you want those default portraits and the printable guide kept within the family. Use the default portraits offline by serving the extracted folder locally.

### Browser photo storage

Replacement portraits, extra artwork and custom frames are stored in IndexedDB for this browser and site address. They persist across page reloads. Export a project backup before switching browsers or clearing site data.

## Edit and print

1. Set the optional **Game title** and select one of the eight templates. The title appears in the editor and on the Card Guide cover.
2. Under **Frame artwork and layout**, choose **Automatic**, **Type and name**, or **Name only**. Download either built-in Christmas frame to edit it, then upload a 5:7 PNG with a transparent central oval for the selected template. Keep the number, heading, portrait and ability areas aligned with the original. Frame changes apply to all cards of that rank and travel in project backups. Edit each individual name and upload a photo, then drag and zoom or shrink inside the oval. Each template also has a **Reference card description** for the cheat sheets; leave it blank to use the shared ability. Role titles appear in the Card Guide only.
3. In **Extra cards**, edit the title card, Merry Christmas card, four reference cards and two family cards. Each has replaceable artwork and editable text. Extra-card text can use live references such as `{{type:5}}` or `{{card:2:1}}`. Each extra card has **Card color**, **Box color**, and **Border color** pickers. The title card uses the project title in a top box, with sliders for the title box height, the bottom box height, and the game title font size. The Merry Christmas card uses the Christmas template holly and gold border in a card-back layout, with two centered lines in a middle box and sliders for each line’s font size. The Kiers family card can use a landscape holly background like the card templates. Each cheat sheet lists the current deck as a parchment reference card, with each rank’s number, names, reference description, and envelope count.
4. In **Photo sheets**, download the four card-front JPEGs. Each envelope icon represents one copy of that rank. Keep all eight extras out of the draw deck. Order each sheet as a landscape 8 × 10 print at actual size with no automatic cropping or scaling, and check the order preview. Cut out the 63 × 88 mm rectangular fronts along the marks and sleeve them with the artwork facing out.
5. The ready-to-print Card Guide is in `print/`. In **Card Guide**, regenerate the eight-panel rules and roster after edits. Print the sheet single-sided on landscape US Letter at actual size. Crease the dotted panel boundaries, cut only the solid line spanning the middle two panels, fold lengthwise and push the ends toward the center to open the slit, then wrap the pages around to put the cover in front.
6. Download a project backup to transfer edits and photos to another browser or device. Edits are stored per browser and deployment address. The backup validation function receives only the backup version and card counts.
