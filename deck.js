"use strict";
const initial = [
  [8,"","Queen","Princess / Santa",["Roxy"],"If you play or discard Roxy, you’re out of the round."],
  [7,"","Prince","Countess / Mrs. Claus",["Louie"],"If your two cards are Louie and either Asher or a Kahres card, play Louie. You may also play Louie voluntarily."],
  [6,"","Advisor","King / Elf",["Asher"],"Trade your remaining hand card with another player’s hand card."],
  [5,"Kahres","General","Prince / Toys",["Caralena","Charlie"],"Choose any player, including yourself. They discard their hand without applying its ability and draw a replacement. If the deck is empty, use the reserve. If they discard Roxy, they are out and do not draw."],
  [4,"Mayfields","Protector","Handmaid / Snowman",["Chris","Julina"],"Other players’ card effects can’t affect you until the start of your next turn."],
  [3,"Kiers","Judge/Scales","Baron / Gingerbread Man",["Jacob","Vicky"],"Privately compare your remaining card with another player’s. The lower value is out of the round. On a tie, both stay in."],
  [2,"Kids","Scholar/Teacher","Priest / Reindeer",["Nathan","Nova"],"Privately look at another player’s hand card."],
  [1,"Pastimes","Opposer","Guard / Krampus",["Gaming","Books","Thrifting","Pokemon","Crafting"],"Choose another player and guess their card value from 2 through 8. If you’re right, they’re out of the round."]
];
const storyKey = "mayfield-hall-booklet-v1";
let gameTitle = "";
const displayTitle = () => gameTitle.trim() || "Untitled game";
const colors = ["#53364e","#4b596c","#3c5a53","#674a34","#5c3940","#405969","#4c536e","#655031"];
const defaultPhoto = (value,index) => "portraits/"+value+"-"+index+".jpg";
const isDefaultPhoto = photo => /^portraits\/(?:[678]-0|[2345]-[01]|1-[0-4])\.jpg$/.test(photo);
let deck = initial.map(([value,type,title,research,names,description],i) => ({
  value,type,title,research,description,color:colors[i],
  cards:names.map((name,index) => ({name, photo:defaultPhoto(value,index), x:0, y:0, zoom:1}))
}));
let selected = 0;
let active = "deck";
const photos = new Map();
const byId = id => document.getElementById(id);
const node = (tag,text) => {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  return element;
};
function action(text, callback) {
  const button = node("button",text);
  button.onclick = callback;
  return button;
}
function field(parent, title, input, value, update) {
  const label = node("label",title);
  if (input.type !== "file") input.value = value;
  input.addEventListener("input", () => update(input.value));
  label.append(input);
  parent.append(label);
}
const status = message => { byId("status").textContent = message; };
function updateTitle() {
  byId("gameHeading").textContent = displayTitle();
  document.title = displayTitle()+" · Deck Studio";
}
byId("gameTitle").addEventListener("input", event => {
  gameTitle = event.target.value;
  updateTitle();
  save();
});
const database = new Promise((resolve,reject) => {
  const request = indexedDB.open("mayfield-deck",1);
  request.onupgradeneeded = () => request.result.createObjectStore("project");
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
function transact(mode, operation) {
  return database.then(db => new Promise((resolve,reject) => {
    const tx = db.transaction("project",mode);
    const request = operation(tx.objectStore("project"));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error);
    tx.onerror = () => reject(tx.error);
  }));
}
let pendingSave;
function save() {
  clearTimeout(pendingSave);
  pendingSave = setTimeout(() => {
    transact("readwrite",store => store.put({deck,gameTitle},"deck")).catch(() => status("Browser storage failed. Download a project backup."));
  }, 200);
}
function loadPhoto(card) {
  if (!card.photo) return Promise.resolve(null);
  if (!photos.has(card.photo)) {
    const pending = new Promise((resolve,reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("A photograph could not be opened."));
      image.src = card.photo;
    });
    photos.set(card.photo,pending);
  }
  return photos.get(card.photo);
}
async function cloudPhoto(slot,body) {
  const key=byId("storageKey").value;
  if (!key) throw new Error("Enter the storage key under Private Vercel photo storage.");
  const options={headers:{Authorization:"Bearer "+key},signal:AbortSignal.timeout(20000)};
  if (body) {
    options.method="POST";
    options.headers["Content-Type"]="application/json";
    options.body=JSON.stringify(body);
  }
  const response=await fetch("/api/portrait?slot="+encodeURIComponent(slot),options);
  if (!response.ok) {
    const error=await response.json().catch(()=>null);
    throw new Error(error?.error || "The Vercel photo storage endpoint is unavailable.");
  }
  return response;
}
let christmasFrame = null;
const oval = {x:375,y:480,rx:258,ry:319};
function crop(card,image) {
  const scale = Math.max(2*oval.rx/image.width,2*oval.ry/image.height)*card.zoom;
  const width = scale*image.width, height = scale*image.height;
  return {width,height, maxX:(width/2-oval.rx)/oval.rx,maxY:(height/2-oval.ry)/oval.ry};
}
const clamp = (value,max) => Math.min(max,Math.max(-max,value));
function centered(ctx,text,y,size,maxWidth,color="#fff4d5",x=375) {
  ctx.fillStyle = color;
  const fontFamily = 'px "Card Display", Georgia, serif';
  ctx.font = "700 "+size+fontFamily;
  ctx.textAlign = "center";
  while (ctx.measureText(text).width>maxWidth && size>15) {
    size -= 1;
    ctx.font = "700 "+size+fontFamily;
  }
  ctx.fillText(text,x,y,maxWidth);
}
function description(ctx, value) {
  let lines, size = 35;
  do {
    ctx.font = '400 '+size+'px "Card Text", Arial, sans-serif';
    lines = [];
    let line = "";
    for (const word of value.split(/\s+/)) {
      const next = line ? line+" "+word : word;
      if (line && ctx.measureText(next).width > 610) { lines.push(line); line = word; }
      else line = next;
    }
    lines.push(line);
    if (lines.length*size*1.19 <= 145 || size <= 12) break;
    size -= 2;
  } while (true);
  ctx.fillStyle = "#261e19";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const visible=lines.slice(0,Math.floor(145/(size*1.19)));
  visible.forEach((line,i) => ctx.fillText(line,375,917+(i-(visible.length-1)/2)*size*1.19,610));
  ctx.textBaseline = "alphabetic";
}
function paint(ctx,group,card,image) {
  ctx.fillStyle = "#efe0c6";
  ctx.fillRect(0,0,750,1050);
  if (image) {
    const {width,height,maxX,maxY} = crop(card,image);
    ctx.save();
    ctx.beginPath();
    if (christmasFrame) ctx.rect(oval.x-oval.rx,oval.y-oval.ry,oval.rx*2,oval.ry*2);
    else ctx.ellipse(oval.x,oval.y,oval.rx,oval.ry,0,0,2*Math.PI);
    ctx.clip();
    ctx.drawImage(image,oval.x-width/2+clamp(card.x,maxX)*oval.rx,
      oval.y-height/2+clamp(card.y,maxY)*oval.ry,width,height);
    ctx.restore();
  }
  else centered(ctx,"Add portrait",490,33,400,"#594633");
  if (christmasFrame) ctx.drawImage(christmasFrame,0,0,750,1050);
  else {
    ctx.strokeStyle = group.color;
    ctx.lineWidth = 9;
    ctx.strokeRect(13,13,724,1024);
  }
  ctx.save();
  if (christmasFrame) {
    ctx.shadowColor = "#1e0906";
    ctx.shadowBlur = 3;
    ctx.shadowOffsetY = 2;
  }
  const ink=christmasFrame ? "#fff4d5" : "#482e26";
  centered(ctx,String(group.value),141,84,95,ink,99);
  if (group.type) centered(ctx,group.type.toUpperCase(),76,28,230,ink);
  centered(ctx,card.name.toUpperCase(),141,51,300,ink);
  ctx.restore();
  ctx.fillStyle = group.color;
  ctx.fillRect(337,1000,76,4);
  description(ctx,group.description);
}
function cardCanvas() {
  const canvas = node("canvas");
  canvas.width = 750;
  canvas.height = 1050;
  return canvas;
}
function renderTemplates() {
  byId("templates").replaceChildren(...deck.map((group,index) => {
    const button = action(group.value+" · "+(group.type||group.cards[0].name), () => {
      selected = index;
      renderEditor();
    });
    button.setAttribute("aria-pressed",String(index===selected));
    return button;
  }));
}
function renderEditor() {
  renderTemplates();
  const group = deck[selected];
  const shared = byId("shared");
  shared.replaceChildren(node("h2","Template "+group.value));
  const previews = [];
  if (group.cards.length > 1) field(shared,"Type",node("input"),group.type,value => {
    group.type = value; renderTemplates(); previews.forEach(draw => draw()); save();
  });
  field(shared,"Shared ability",node("textarea"),group.description,value => {
    group.description = value; previews.forEach(draw => draw()); save();
  });
  field(shared,"Role title (Card Guide only)",node("input"),group.title,value => {
    group.title = value; save();
  });
  const color = node("input");
  color.type = "color";
  field(shared,"Ability panel accent",color,group.color,value => {
    group.color = value; previews.forEach(draw => draw()); save();
  });
  byId("cards").replaceChildren(...group.cards.map((card,index) => {
    const panel = node("section");
    panel.className = "individual";
    const canvas = cardCanvas();
    const ctx = canvas.getContext("2d");
    let image = null, dragging = null;
    const draw = () => paint(ctx,group,card,image);
    previews.push(draw);
    draw();
    loadPhoto(card).then(value => {image=value;draw();}).catch(error => status(error.message));
    panel.append(canvas);
    field(panel,"Card name",node("input"),card.name,value => {
      card.name = value; renderTemplates(); draw(); save();
    });
    const file = node("input");
    file.type = "file";
    file.accept = "image/*";
    field(panel,"Portrait",file,"",()=>{});
    const zoom = node("input");
    zoom.type = "range"; zoom.min=1; zoom.max=4; zoom.step=.01;
    field(panel,"Photo zoom",zoom,card.zoom,value => {
      card.zoom = Number(value);
      if (image) {
        const {maxX,maxY} = crop(card,image);
        card.x=clamp(card.x,maxX); card.y=clamp(card.y,maxY);
      }
      draw(); save();
    });
    let uploadRevision = 0;
    const slot=group.value+"-"+index;
    async function applyPhoto(photo,revision) {
      const decoded=await loadPhoto({photo});
      if (revision!==uploadRevision) return false;
      photos.delete(card.photo);
      Object.assign(card,{photo,x:0,y:0,zoom:1});
      zoom.value=1; image=decoded; draw(); save();
      return true;
    }
    file.onchange = async () => {
      const item = file.files[0];
      if (!item) return;
      const revision = ++uploadRevision;
      try {
        const bitmap = await createImageBitmap(item);
        const buffer = node("canvas");
        const scale = Math.min(1,1500/Math.max(bitmap.width,bitmap.height));
        buffer.width=Math.max(1,Math.round(bitmap.width*scale));
        buffer.height=Math.max(1,Math.round(bitmap.height*scale));
        buffer.getContext("2d").drawImage(bitmap,0,0,buffer.width,buffer.height);
        bitmap.close();
        const photo = buffer.toDataURL("image/jpeg",.92);
        if (await applyPhoto(photo,revision)) status("Portrait updated in this browser.");
      } catch { status("This image could not be opened. Try a JPEG or PNG."); }
    };
    canvas.onpointerdown = event => {
      if (!image || dragging) return;
      const rect = canvas.getBoundingClientRect();
      if (((event.clientX-rect.left)*750/rect.width-oval.x)**2/oval.rx**2 +
          ((event.clientY-rect.top)*1050/rect.height-oval.y)**2/oval.ry**2 > 1) return;
      canvas.setPointerCapture(event.pointerId);
      dragging = {id:event.pointerId,x:event.clientX,y:event.clientY};
    };
    canvas.onpointermove = event => {
      if (!dragging || dragging.id!==event.pointerId) return;
      const rect = canvas.getBoundingClientRect();
      const {maxX,maxY} = crop(card,image);
      card.x=clamp(card.x+(event.clientX-dragging.x)*750/rect.width/oval.rx,maxX);
      card.y=clamp(card.y+(event.clientY-dragging.y)*1050/rect.height/oval.ry,maxY);
      dragging.x=event.clientX; dragging.y=event.clientY; draw(); save();
    };
    canvas.onlostpointercapture = () => { dragging=null; };
    panel.append(action("Reset crop",() => {
      Object.assign(card,{x:0,y:0,zoom:1}); zoom.value=1; draw(); save();
    }),action("Use default portrait",async () => {
      try { await applyPhoto(defaultPhoto(group.value,index),++uploadRevision); }
      catch (error) { status(error.message); }
    }),action("Save portrait to Vercel",async event => {
      const button=event.currentTarget;
      button.disabled=true;
      try {
        if (!card.photo.startsWith("data:image/jpeg;base64,")) throw new Error("Choose a replacement photo before saving it to Vercel.");
        if (!confirm("Replace any portrait already stored on Vercel for this card?")) return;
        await cloudPhoto(slot,{jpeg:card.photo.split(",")[1]});
        status("Portrait saved to private Vercel storage.");
      } catch (error) { status(error.message); }
      finally { button.disabled=false; }
    }),action("Load portrait from Vercel",async event => {
      const button=event.currentTarget;
      button.disabled=true;
      const revision=++uploadRevision;
      try {
        const response=await cloudPhoto(slot);
        const blob=await response.blob();
        const photo=await new Promise((resolve,reject) => {
          const reader=new FileReader();
          reader.onload=()=>resolve(reader.result);
          reader.onerror=reject;
          reader.readAsDataURL(blob);
        });
        if (await applyPhoto(photo,revision)) status("Vercel portrait loaded into this browser.");
      } catch (error) { status(error.message); }
      finally { button.disabled=false; }
    }));
    return panel;
  }));
}
function download(blob,name) {
  const url = URL.createObjectURL(blob);
  const link = node("a");
  link.href=url; link.download=name; link.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function marks(ctx,x,y) {
  ctx.beginPath();
  for (const dx of [0,750]) for (const dy of [0,1050]) {
    const sx = dx ? 1 : -1, sy = dy ? 1 : -1;
    ctx.moveTo(x+dx+sx*5,y+dy); ctx.lineTo(x+dx+sx*19,y+dy);
    ctx.moveTo(x+dx,y+dy+sy*5); ctx.lineTo(x+dx,y+dy+sy*19);
  }
  ctx.strokeStyle="#362a27"; ctx.lineWidth=2; ctx.stroke();
}
async function renderExports() {
  const holder = byId("exports");
  holder.replaceChildren();
  const entries = deck.flatMap(group => group.cards.map(card => ({group,card})));
  const figures = [];
  for (let start=0; start<entries.length; start+=6) {
    const canvas=node("canvas"); canvas.width=3000; canvas.height=2400;
    const ctx=canvas.getContext("2d");
    ctx.fillStyle="#fff"; ctx.fillRect(0,0,3000,2400);
    await Promise.all(entries.slice(start,start+6).map(async ({group,card},index) => {
      const image=await loadPhoto(card);
      const x=315+(index%3)*810, y=120+Math.floor(index/3)*1110;
      ctx.save(); ctx.translate(x,y); paint(ctx,group,card,image); ctx.restore();
      marks(ctx,x,y);
    }));
    const label="fronts-"+(1+start/6);
    const figure=node("figure");
    figure.append(canvas,node("figcaption",label),action("Download JPEG",() => {
      canvas.toBlob(blob => { if(blob) download(blob,"mayfield-"+label+".jpg"); },"image/jpeg",.96);
    }));
    figures.push(figure);
  }
  holder.replaceChildren(...figures);
}
function guidePage(title,...contents) {
  const page=node("article"); page.className="guidePage";
  page.append(node("h2",title),...contents);
  return page;
}
async function renderGuide() {
  const groups=await Promise.all(deck.map(async group => {
    const roster=node("div"); roster.className="roster";
    for(const card of group.cards) {
      const figure=node("figure"), canvas=cardCanvas();
      paint(canvas.getContext("2d"),group,card,await loadPhoto(card));
      figure.append(canvas,node("figcaption",card.name)); roster.append(figure);
    }
    return [node("h2",group.value+" · "+(group.type||group.cards[0].name)+" — "+group.title),
      node("p",group.description),roster];
  }));
  const setup="Set aside one card face down as the reserve. With two players, set three additional cards aside face up. Deal one card to each player.";
  const turns="Draw one, then play one and resolve its ability. A protected player can’t be chosen by another player’s ability. If no eligible opponent exists for an opponent-only effect, it has no effect.";
  const end="If only one courier remains, they deliver their letter. Otherwise, finish the turn in which the last card is drawn. Every remaining courier reveals their hand card. Highest value wins. Break ties by the total value of cards each tied courier discarded. If still tied, each tied courier delivers a letter to Queen Roxy and takes one heart.";
  const pages=[guidePage(displayTitle(),node("p","Card Guide · 2–4 players"),node("p","On the Longest Night, the courier who delivers the most letters to the Queen earns her favor until the next Longest Night.")),
    guidePage("Setup",node("p","In the bag: 16 cards, 16 heart tokens, and two foldable booklets."),node("p","Put the hearts in a shared supply."),node("p",setup),node("h2","On your turn"),node("p",turns)),
    guidePage("Values 8–7",...groups[0],...groups[1]),
    guidePage("Values 6–5",...groups[2],...groups[3]),
    guidePage("Values 4–3",...groups[4],...groups[5]),
    guidePage("Values 2–1",...groups[6],...groups[7]),
    guidePage("End of the round",node("p",end),node("p","Take one heart per delivered letter and keep your hearts between rounds. Reach 7 hearts with two players, 5 with three, or 4 with four.")),
    guidePage("The reserve",node("p","If Kahres requires a replacement and the draw pile is empty, draw the face-down reserve. A player who discards "+deck[0].cards[0].name+" leaves the round without drawing."))];
  byId("guidePreview").replaceChildren(...pages.map(page=>page.cloneNode(true)));
  byId("guidePreview").querySelectorAll("canvas").forEach((canvas,index) => {
    const source=pages.flatMap(page=>[...page.querySelectorAll("canvas")])[index];
    canvas.width=source.width; canvas.height=source.height;
    canvas.style.width="48px"; canvas.getContext("2d").drawImage(source,0,0);
  });
  const slit=node("div"); slit.className="slit";
  byId("guideSheet").replaceChildren(...[4,3,2,1,5,6,7,0].map(index=>pages[index]),slit);
}
function validProject(project) {
  return project?.version===1 && (project.gameTitle===undefined || typeof project.gameTitle==="string" && project.gameTitle.length<=80) &&
    Array.isArray(project.deck) && project.deck.length===8 &&
    project.deck.every((group,i) => group?.value===8-i && [group.type,group.title,group.research,group.description].every(v=>typeof v==="string") &&
      /^#[0-9a-f]{6}$/i.test(group.color) && Array.isArray(group.cards) && group.cards.length===initial[i][4].length &&
      group.cards.every(card=>typeof card?.name==="string" && typeof card.photo==="string" &&
        (!card.photo || isDefaultPhoto(card.photo) || /^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(card.photo)) &&
        Number.isFinite(card.x) && Number.isFinite(card.y) && card.zoom>=1 && card.zoom<=4)) &&
    (project.story===null || Array.isArray(project.story) && project.story.length===8 &&
      project.story.every(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(text=>typeof text==="string")));
}
byId("backup").onclick=() => {
  const project={version:1,deck,gameTitle,story:JSON.parse(localStorage.getItem(storyKey))};
  download(new Blob([JSON.stringify(project)],{type:"application/json"}),"mayfield-project.json");
};
byId("restore").onchange=async event => {
  const file=event.target.files[0];
  if(!file) return;
  try {
    const project=JSON.parse(await file.text());
    if(!validProject(project)) throw new Error("Choose a valid Mayfield Hall backup.");
    const manifest={version:project.version,counts:project.deck.map(group=>group.cards.length)};
    const check=await fetch("/api/project",{
      method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(manifest),
      signal:AbortSignal.timeout(3000)
    }).catch(()=>null);
    if(check?.status===422) throw new Error("This backup does not match the deployed deck format.");
    if (!confirm("Replace this browser’s deck and saved booklet with this backup?")) return;
    clearTimeout(pendingSave);
    await transact("readwrite",store=>store.put({deck:project.deck,gameTitle:project.gameTitle??""},"deck"));
    if(project.story===null) localStorage.removeItem(storyKey);
    else localStorage.setItem(storyKey,JSON.stringify(project.story));
    deck=project.deck; gameTitle=project.gameTitle??""; byId("gameTitle").value=gameTitle; updateTitle();
    photos.clear(); document.querySelector("iframe").src="mayfield-story-editor.html";
    await show(active); status("Project restored.");
  } catch(error) { status(error.message); }
  finally { event.target.value=""; }
};
async function show(tab) {
  active=tab;
  for(const name of ["deck","print","guide","world"]) byId(name).hidden=name!==tab;
  document.querySelectorAll("[data-tab]").forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.tab===tab)));
  if(tab==="deck") renderEditor();
  if(tab==="print") await renderExports();
  if(tab==="guide") await renderGuide();
}
byId("printGuide").onclick=async () => { await renderGuide(); window.print(); };
async function start() {
  if (document.fonts) await Promise.allSettled([
    document.fonts.load('700 50px "Card Display"'),
    document.fonts.load('400 34px "Card Text"')
  ]);
  try { christmasFrame=await loadPhoto({photo:"templates/christmas-frame.png"}); }
  catch { status("The Christmas frame could not load. The editor is using its fallback."); }
  try {
    const saved=await transact("readonly",store=>store.get("deck"));
    if(Array.isArray(saved)) deck=saved;
    else if(saved) ({deck,gameTitle}=saved);
    for (const group of deck) group.cards.forEach((card,index) => {
      if (!card.photo) card.photo=defaultPhoto(group.value,index);
    });
    byId("gameTitle").value=gameTitle;
    updateTitle();
  }
  catch { status("Browser storage is unavailable. Use project backups to keep edits."); }
  byId("research").replaceChildren(...deck.map(group=>node("p",group.value+" · "+group.research)));
  document.querySelectorAll("[data-tab]").forEach(button=>button.onclick=()=>show(button.dataset.tab).catch(error=>status(error.message)));
  await show("deck");
}
start();
