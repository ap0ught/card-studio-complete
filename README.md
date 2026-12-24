# Mayfield Hall · Deck Studio

The game title is open. Mayfield Hall is the setting, and the editor displays **Untitled game** until you enter a title.

## The game

On the Longest Night, Queen Roxy opens the royal post and declares that whoever delivers the most letters will earn her favor for a full year, from this Longest Night to the next. She records each delivery in the royal ledger. Kitchen deliveries do not count, a provision Prince Louie takes personally.

This family photo card game is for 2–4 players. Draw a card, play one of your two cards, and resolve its ability. Your aim is to stay in the round and finish with the highest card still in play, or be the last player remaining. Each round winner delivers one letter and takes one heart. The Card Guide covers setup, scoring, and the face-down reserve used when Kahres requires a replacement and the draw pile is empty.

When the draw pile runs out, finish the current turn. If more than one courier remains, each reveals the card left in their hand. The highest value delivers a letter to Queen Roxy and earns one heart. Among tied couriers, compare the total value of discarded cards. If they are still tied, each tied courier delivers a letter and earns one heart.

## In the bag

- 16 photo cards
- 16 heart tokens for tracking delivered letters, including shared round wins
- Two slit-and-fold booklets: Card Guide and Backstory & World

| Value | Card or type | Cards | Card Guide title |
|---:|---|---|---|
| 8 | Roxy | Roxy | Queen |
| 7 | Louie | Louie | Prince |
| 6 | Asher | Asher | Advisor |
| 5 | Kahres | Caralena, Charlie | General |
| 4 | Mayfield | Christopher, Jolena | Protector |
| 3 | Kiers | Jacob, Vicky | Judge/Scales |
| 2 | Kids | Nathan, Nova | Scholar/Teacher |
| 1 | Pastimes | Gaming, Books, Thrifting, Pokemon, Crafting | Opposer |

## Deploy to Vercel

Extract the ZIP. Deploy the whole folder so the `portraits/`, `templates/`, `api/`, and `print/` directories stay in place.

- **Vercel CLI:** Open a terminal in the extracted folder and run `npx vercel deploy --prod`. Follow the prompts to sign in and create or link the project.
- **Vercel dashboard:** Push the extracted files to a private Git repository. In Vercel, import that repository, select **Other** if asked for a framework, and deploy from the directory containing `vercel.json`. Leave the install step enabled so Vercel can install the Blob SDK. No build command is required.

The bundled family portraits are served with the app. Restrict access to the whole deployment if you want those default portraits and the printable guide kept within the family. Use the default portraits offline by serving the extracted folder locally.

### Optional private photo storage

1. Create a **private** Vercel Blob store and connect it to this project. Vercel supplies `BLOB_READ_WRITE_TOKEN`.
2. Set a long, randomly generated `PHOTO_UPLOAD_KEY` as a server-side environment variable in the same deployment environment. Redeploy so the function can read the variables. Keep both values out of source control.
3. In the Deck editor, expand **Private Vercel photo storage** and enter the value of `PHOTO_UPLOAD_KEY`. Upload a replacement image in the card editor, then select **Save portrait to Vercel**. On another device, enter the same key and select **Load portrait from Vercel** for that slot. One replacement per slot is stored. The key is not saved in project backups.

The app resizes replacement images to JPEG before storing them. Portrait storage syncs the image only. Use a project backup for names, ability text, booklet changes and crop settings. Browser-only uploads work without the Blob store or key.

## Edit and print

1. Set the optional **Game title** and select one of the eight templates. The title appears in the editor and on the Card Guide cover.
2. Under **Frame artwork and layout**, choose **Automatic**, **Type and name**, or **Name only**. Download either built-in Christmas frame to edit it, then upload a 5:7 PNG with a transparent central oval for the selected template. Keep the number, heading, portrait and ability areas aligned with the original. Frame changes apply to all cards of that rank and travel in project backups. Edit each individual name and upload a photo, then drag and zoom inside the oval. Role titles appear in the Card Guide only.
3. In **Extra cards**, edit the title card, free-form card, four reference cards and two family cards. Each has replaceable artwork and editable text. The title card uses the project title; each cheat sheet automatically lists the current deck.
4. In **Photo sheets**, download the four card-front JPEGs. Each envelope icon represents one copy of that rank. Keep all eight extras out of the draw deck. Order each sheet as a landscape 8 × 10 print and check the order preview for cropping. Cut out the rectangular fronts along the marks and sleeve them with the artwork facing out.
4. The two ready-to-print sheets are in `print/`. In **Card Guide**, regenerate the eight-panel rules and roster after edits. In **Backstory & World**, edit the story pages, click **Save edits**, and print that booklet separately. Print each sheet single-sided on landscape US Letter at actual size. Crease the dotted panel boundaries, cut only the solid line spanning the middle two panels, fold lengthwise and push the ends toward the center to open the slit, then wrap the pages around to put the cover in front.
5. Download a project backup to transfer edits and photos to another browser or device. Edits are stored per browser and deployment address. The backup validation function receives only the backup version and card counts.
