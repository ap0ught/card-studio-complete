"use strict";
const initial = [
  [8,"","Queen","Princess / Santa",["Roxie"],"If you play or discard {{card:8:1}}, you’re out of the round."],
  [7,"","Prince","Countess / Mrs. Claus",["Louie"],"If your two cards are {{card:7:1}} and either {{card:6:1}} or a {{type:5}} card, play {{card:7:1}}. You may also play {{card:7:1}} voluntarily."],
  [6,"","Advisor","King / Elf",["Asher"],"Trade your remaining hand card with another player’s hand card."],
  [5,"Kahres","General","Prince / Toys",["Caralena","Charlie"],"Choose any player, including yourself. They discard their hand without applying its ability and draw a replacement. If the deck is empty, use the reserve. If they discard {{card:8:1}}, they are out and do not draw."],
  [4,"Mayfield","Protector","Handmaid / Snowman",["Christopher","Jolena"],"Until your next turn, card effects cannot target you."],
  [3,"Kier","Judge/Scales","Baron / Gingerbread Man",["Jacob","Vicki"],"Secretly compare your hand with another player. The player with the weaker hand is eliminated."],
  [2,"Kids","Scholar/Teacher","Priest / Reindeer",["Nathan","Nova"],"Privately look at another player’s hand card."],
  [1,"Pastimes","Opposer","Guard / Krampus",["Gaming","Books","Thrifting","Pokemon","Crafting"],"Choose one player. Say a card name other than {{type:1}}. If the chosen player holds that card, they are eliminated."]
];
const defaultGameTitle = "Letters to Roxie";
let gameTitle = defaultGameTitle;
const displayTitle = () => gameTitle.trim() || defaultGameTitle;
function applyDefaultGameTitle(title) {
  const value = (title??"").trim();
  return !value || value==="Untitled game" || value==="Letters for Favor" ? defaultGameTitle : title;
}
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
  byId("gameHeading").title = displayTitle();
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
function saveProject() {
  clearTimeout(pendingSave);
  return transact("readwrite",store=>store.put({deck,gameTitle,extras},"deck")).then(()=>true,()=>{
    status("Browser storage failed. Download a project backup.");
    return false;
  });
}
function save() {
  clearTimeout(pendingSave);
  pendingSave = setTimeout(saveProject,200);
}
async function decodePhoto(src) {
  const response = await fetch(src);
  if (!response.ok) throw new Error("A photograph could not be opened.");
  return createImageBitmap(await response.blob());
}
function loadPhoto(card) {
  if (!card.photo) return Promise.resolve(null);
  if (!photos.has(card.photo)) {
    const pending = decodePhoto(card.photo).catch(() => {
      throw new Error("A photograph could not be opened.");
    });
    photos.set(card.photo, pending);
    pending.catch(() => photos.delete(card.photo));
  }
  return photos.get(card.photo);
}
let christmasFrame = null;
let noTypeFrame = null;
let landscapeHollyFrame = null;
let merryBackFrame = null;
const uploadedFrames = new Map();
const usesTypeBanner = group => group.frameLayout==="type" ||
  (group.frameLayout!=="name" && Boolean(group.type));
const isFrameUpload = value => typeof value==="string" && value.length<=8400000 &&
  /^data:image\/png;base64,[a-z0-9+/=]+$/i.test(value);
async function loadUploadedFrames() {
  uploadedFrames.clear();
  await Promise.all(deck.filter(group=>group.frameArtwork).map(async group=>{
    try { uploadedFrames.set(group.value,await loadPhoto({photo:group.frameArtwork})); }
    catch { status("A custom frame could not be loaded. Its built-in frame will be used."); }
  }));
}
const titleArtwork = "templates/longest-night-cover.jpg";
const extraDefaults = [
  ["Title card","", "A Longest Night game · 2–4 players",titleArtwork],
  ["Merry Christmas card","Merry Christmas","Love Mayfields 2026",""],
  ...[1,2,3,4].map(n=>["Cheat sheet "+n,"Deck Cheat Sheet","One envelope per card copy",""]),
  ["Mayfields","The Mayfield Carolers","","templates/mayfields-family.jpg"],
  ["Kiers","The Kiers Carolers","","templates/kiers-family.jpg"]
].map(([label,heading,footer,photo])=>({label,heading,footer,photo}));
let extras=extraDefaults.map(extra=>({...extra}));
function migrateCarolers(items) {
  return items.map((extra,index)=>{
    const oldHeading=index===6 ? "The Mayfields" : index===7 ? "The Kiers" : null;
    return extra.heading===oldHeading && extra.photo===extraDefaults[index].photo
      ? {...extra,heading:extraDefaults[index].heading} : extra;
  });
}
function migrateMerryChristmas(items) {
  return items.map((extra,index)=>{
    if(index!==1) return extra;
    const next={...extra,label:extraDefaults[1].label};
    if(!next.heading || next.heading==="Merry Christmas") next.heading=extraDefaults[1].heading;
    if(!next.footer || next.footer==="Made with love 2026") next.footer=extraDefaults[1].footer;
    if(!next.photo || next.photo===titleArtwork) next.photo=extraDefaults[1].photo;
    return next;
  });
}
function migrateExtras(items) {
  return migrateMerryChristmas(migrateCarolers(items));
}
const oval = {x:375,y:480,rx:258,ry:319};
const photoZoomRange={min:0.4,max:4};
function photoZoom(card) {
  const value=Number(card.zoom);
  return Number.isFinite(value) ? Math.min(photoZoomRange.max,Math.max(photoZoomRange.min,value)) : 1;
}
function crop(card,image) {
  const scale = Math.max(2*oval.rx/image.width,2*oval.ry/image.height)*photoZoom(card);
  const width = scale*image.width, height = scale*image.height;
  return {width,height, maxX:Math.abs(width/2-oval.rx)/oval.rx,maxY:Math.abs(height/2-oval.ry)/oval.ry};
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
function curvedName(ctx, name, color) {
  const text = name.toUpperCase();
  const letters = typeof Intl.Segmenter === "function"
    ? Array.from(new Intl.Segmenter().segment(text), part => part.segment)
    : Array.from(text);
  let size = 51;
  let widths;
  let total;
  do {
    ctx.font = `700 ${size}px "Card Display", Georgia, serif`;
    widths = letters.map(letter => ctx.measureText(letter).width);
    total = widths.reduce((sum, width) => sum + width, 0);
    if (total <= 300 || size <= 10) break;
    size--;
  } while (true);
  const scale = total > 300 ? 300 / total : 1;
  let cursor = -total * scale / 2;
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  letters.forEach((letter, index) => {
    const width = widths[index] * scale;
    const offset = cursor + width / 2;
    cursor += width;
    // The baseline rises toward the center of the lower cartouche.
    const bend = 0.00064;
    ctx.save();
    ctx.translate(375 + offset, 134 + bend * offset ** 2);
    ctx.rotate(Math.atan(2 * bend * offset));
    ctx.scale(scale,1);
    ctx.fillText(letter,0,0);
    ctx.restore();
  });
}
function paintRank(ctx,value,color) {
  ctx.save();
  const text=String(value);
  ctx.font='700 84px "Card Display", Georgia, serif';
  ctx.textAlign="left";
  ctx.textBaseline="alphabetic";
  ctx.fillStyle=color;
  const metrics=ctx.measureText(text);
  // Center the visible glyph, including any part below the baseline.
  const x=99+(metrics.actualBoundingBoxLeft-metrics.actualBoundingBoxRight)/2;
  const y=111+(metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)/2;
  ctx.fillText(text,x,y);
  ctx.restore();
}
function extraCopy(text) {
  return resolveDeckReferences(String(text || ""));
}
function resolveDeckReferences(text) {
  return text.replace(/\{\{(type|card):([1-8])(?::([1-5]))?\}\}/g,(match,kind,value,index)=>{
    const group=deck.find(item=>item.value===Number(value));
    if(!group)return match;
    if(kind==="type" && !index){
      return group.type.trim() || (group.cards.length===1 ? group.cards[0].name.trim() : "") || "rank-"+value;
    }
    if(kind==="card"){
      const card=group.cards[Number(index||1)-1];
      return card?.name.trim() || "a rank-"+value+" card";
    }
    return match;
  });
}
function abilityText(group) {
  return resolveRuleText(group,group.description);
}
function resolveRuleText(group,value) {
  return resolveDeckReferences(normalizeRuleReferences(group,value));
}
function normalizeRuleReferences(group,value) {
  let text=value.replace(/\{\{card:([1-8])\}\}/g,"{{card:$1:1}}");
  // Recognize the original references in existing projects and backups.
  if(group.value===7) text=text.replace(/\b(Louie|Asher|Kahres?)\b/g,name=>({
    Louie:"{{card:7:1}}",Asher:"{{card:6:1}}",Kahre:"{{type:5}}",Kahres:"{{type:5}}"
  })[name]);
  if(group.value===8 || group.value===5) text=text.replace(/\bRox(?:y|ie)\b/g,"{{card:8:1}}");
  return text;
}
function normalizeDeckRules(groups) {
  for(const group of groups) {
    group.description=normalizeRuleReferences(group,group.description);
    if(group.ruleSnippet!==undefined)group.ruleSnippet=normalizeRuleReferences(group,group.ruleSnippet);
    if(group.referenceDescription!==undefined)group.referenceDescription=normalizeRuleReferences(group,group.referenceDescription);
    delete group.flavorText;
  }
}
function guideRules(group) {
  return group.ruleSnippet?.trim() ? resolveRuleText(group,group.ruleSnippet) : abilityText(group);
}
function referenceText(group) {
  return group.referenceDescription?.trim() ? resolveRuleText(group,group.referenceDescription) : abilityText(group);
}
function wrapText(ctx,value,maxWidth) {
  const lines=[];
  let line="";
  for(const word of value.split(/\s+/).filter(Boolean)) {
    const next=line ? line+" "+word : word;
    if(line && ctx.measureText(next).width>maxWidth) { lines.push(line); line=word; }
    else line=next;
  }
  if(line) lines.push(line);
  return lines;
}
function description(ctx, value, maxSize=35) {
  let lines, size = maxSize;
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
  const showType=usesTypeBanner(group);
  const frame=uploadedFrames.get(group.value) || (showType ? christmasFrame : noTypeFrame || christmasFrame);
  ctx.fillStyle = "#efe0c6";
  ctx.fillRect(0,0,750,1050);
  if (image) {
    const {width,height,maxX,maxY} = crop(card,image);
    ctx.save();
    ctx.beginPath();
    if (frame) ctx.rect(oval.x-oval.rx,oval.y-oval.ry,oval.rx*2,oval.ry*2);
    else ctx.ellipse(oval.x,oval.y,oval.rx,oval.ry,0,0,2*Math.PI);
    ctx.clip();
    ctx.drawImage(image,oval.x-width/2+clamp(card.x,maxX)*oval.rx,
      oval.y-height/2+clamp(card.y,maxY)*oval.ry,width,height);
    ctx.restore();
  }
  else centered(ctx,"Add portrait",490,33,400,"#594633");
  if (frame) ctx.drawImage(frame,0,0,750,1050);
  else {
    ctx.strokeStyle = group.color;
    ctx.lineWidth = 9;
    ctx.strokeRect(13,13,724,1024);
  }
  ctx.save();
  if (frame) {
    ctx.shadowColor = "#1e0906";
    ctx.shadowBlur = 3;
    ctx.shadowOffsetY = 2;
  }
  const ink=frame ? "#fff4d5" : "#482e26";
  paintRank(ctx,group.value,ink);
  if (showType && group.type) centered(ctx,group.type.toUpperCase(),76,28,230,ink);
  if (frame) curvedName(ctx,card.name,ink);
  else centered(ctx,card.name.toUpperCase(),141,51,300,ink);
  ctx.restore();
  envelopes(ctx, group.cards.length, 375, 999, "#722c36");
  description(ctx,abilityText(group),48);
}
function envelopes(ctx,count,x,y,ink="#722c36",maxPerRow=Infinity) {
  ctx.save();
  ctx.strokeStyle=ink;
  ctx.lineWidth=1.8;
  const iconWidth=22, iconGap=8;
  let rows=[count];
  if (maxPerRow<count) {
    if (count===5) rows=[3,2];
    else if (count===4) rows=[2,2];
    else {
      rows=[];
      for (let i=0;i<count;i+=maxPerRow) rows.push(Math.min(maxPerRow,count-i));
    }
  }
  const rowGap=20;
  rows.forEach((rowCount,rowIndex)=>{
    const rowWidth=rowCount*iconWidth+(rowCount-1)*iconGap;
    const startX=x-rowWidth/2;
    const rowY=y+rowIndex*rowGap;
    for (let i=0;i<rowCount;i++) {
      const left=startX+i*(iconWidth+iconGap);
      ctx.fillStyle="#fff2ce";
      ctx.fillRect(left,rowY-8,iconWidth,16);
      ctx.strokeRect(left,rowY-8,iconWidth,16);
      ctx.beginPath();
      ctx.moveTo(left,rowY-8); ctx.lineTo(left+iconWidth/2,rowY+1); ctx.lineTo(left+iconWidth,rowY-8);
      ctx.stroke();
      ctx.fillStyle=ink;
      ctx.beginPath(); ctx.arc(left+iconWidth/2,rowY+1,2.6,0,Math.PI*2); ctx.fill();
    }
  });
  ctx.restore();
}
const defaultBoxColor="#60232c", defaultBorderColor="#d9b47d";
function extraBoxColor(extra) {
  return extra.boxColor || extra.color || defaultBoxColor;
}
function extraBorderColor(extra) {
  return extra.borderColor || defaultBorderColor;
}
function extraBorder(ctx,extra,width=750,height=1050) {
  ctx.strokeStyle=extraBorderColor(extra); ctx.lineWidth=4;
  ctx.strokeRect(22,22,width-44,height-44);
  ctx.lineWidth=1.5;
  ctx.strokeRect(32,32,width-64,height-64);
}
function goldScroll(ctx,x,y,mirror=1,scale=1) {
  ctx.save();
  ctx.translate(x,y);ctx.scale(mirror*scale,scale);
  ctx.strokeStyle="#dfb76e";ctx.lineWidth=2.6;ctx.lineCap="round";
  ctx.beginPath();
  ctx.moveTo(0,0);ctx.bezierCurveTo(24,-5,23,-38,49,-34);
  ctx.bezierCurveTo(68,-31,62,-11,49,-14);ctx.bezierCurveTo(42,-16,43,-24,50,-23);
  ctx.moveTo(1,3);ctx.bezierCurveTo(26,5,26,36,51,32);
  ctx.bezierCurveTo(66,29,64,13,54,14);ctx.bezierCurveTo(47,15,48,22,54,22);
  ctx.stroke();
  ctx.fillStyle="#cf984d";
  for(const [lx,ly,tilt] of [[24,-15,-.65],[34,-28,-.4],[25,17,.68],[36,28,.4]]){
    ctx.save();ctx.translate(lx,ly);ctx.rotate(tilt);
    ctx.beginPath();ctx.moveTo(-8,0);ctx.quadraticCurveTo(0,-6,10,0);
    ctx.quadraticCurveTo(0,6,-8,0);ctx.fill();ctx.restore();
  }
  ctx.fillStyle="#f2cd80";ctx.beginPath();ctx.arc(4,1,3,0,Math.PI*2);ctx.fill();
  ctx.restore();
}
const defaultTitleBoxHeight=280, defaultFooterBoxHeight=50;
const titleBoxHeightRange={min:80,max:520}, footerBoxHeightRange={min:28,max:180};
const defaultTitleFontSize=96, defaultMerryHeadingFontSize=54, defaultMerryFooterFontSize=32;
const titleFontSizeRange={min:28,max:140}, merryHeadingFontRange={min:20,max:90}, merryFooterFontRange={min:16,max:72};
function extraBoxHeight(extra,key,fallback,range) {
  const value=Number(extra[key]);
  return Number.isFinite(value) ? Math.min(range.max,Math.max(range.min,value)) : fallback;
}
function cartouche(ctx,text,y,width,height,size,color) {
  if(!text)return;
  const left=375-width/2,right=375+width/2;
  goldScroll(ctx,left+8,y,-1,.88);goldScroll(ctx,right-8,y,1,.88);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(left,y);
  ctx.bezierCurveTo(left+20,y-7,left+3,y-height/2,left+55,y-height/2);
  ctx.quadraticCurveTo(375,y-height/2-17,right-55,y-height/2);
  ctx.bezierCurveTo(right-3,y-height/2,right-20,y-7,right,y);
  ctx.bezierCurveTo(right-20,y+7,right-3,y+height/2,right-55,y+height/2);
  ctx.quadraticCurveTo(375,y+height/2+15,left+55,y+height/2);
  ctx.bezierCurveTo(left+3,y+height/2,left+20,y+7,left,y);
  ctx.closePath();
  ctx.shadowColor="#100b08aa";ctx.shadowBlur=12;ctx.shadowOffsetY=4;
  ctx.fillStyle=color;ctx.fill();
  ctx.shadowColor="transparent";
  ctx.strokeStyle="#75501e";ctx.lineWidth=7;ctx.stroke();
  ctx.strokeStyle="#e8c583";ctx.lineWidth=2.6;ctx.stroke();
  centered(ctx,text,y+size*.33,size,width-62,extraTextInk(color));
  ctx.restore();
}
function paintTitleCartouche(ctx,extra) {
  const text=extraCopy(displayTitle());
  if(!text)return;
  const color=extraBoxColor(extra);
  const height=extraBoxHeight(extra,"titleHeight",defaultTitleBoxHeight,titleBoxHeightRange);
  const y=35+height/2,width=640;
  const left=375-width/2,right=375+width/2;
  goldScroll(ctx,left+8,y,-1,1.7);goldScroll(ctx,right-8,y,1,1.7);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(left,y);
  ctx.bezierCurveTo(left+20,y-7,left+3,y-height/2,left+55,y-height/2);
  ctx.quadraticCurveTo(375,y-height/2-17,right-55,y-height/2);
  ctx.bezierCurveTo(right-3,y-height/2,right-20,y-7,right,y);
  ctx.bezierCurveTo(right-20,y+7,right-3,y+height/2,right-55,y+height/2);
  ctx.quadraticCurveTo(375,y+height/2+15,left+55,y+height/2);
  ctx.bezierCurveTo(left+3,y+height/2,left+20,y+7,left,y);
  ctx.closePath();
  ctx.shadowColor="#100b08aa";ctx.shadowBlur=12;ctx.shadowOffsetY=4;
  ctx.fillStyle=color;ctx.fill();
  ctx.shadowColor="transparent";
  ctx.strokeStyle="#75501e";ctx.lineWidth=7;ctx.stroke();
  ctx.strokeStyle="#e8c583";ctx.lineWidth=2.6;ctx.stroke();
  const ink=extraTextInk(color);
  const maxWidth=width-100,maxBlock=height-24;
  const fontFamily='px "Card Display", Georgia, serif';
  let size=extraBoxHeight(extra,"titleFontSize",defaultTitleFontSize,titleFontSizeRange),lines=[];
  ctx.fillStyle=ink;ctx.textAlign="center";
  do {
    ctx.font="700 "+size+fontFamily;
    lines=wrapText(ctx,text,maxWidth);
    const tooWide=lines.some(line=>ctx.measureText(line).width>maxWidth);
    if(!tooWide && lines.length*size*1.12<=maxBlock) break;
    size-=2;
  } while(size>16);
  const lineHeight=size*1.12;
  const start=y-((lines.length-1)*lineHeight)/2+size*.33;
  for(const [index,line] of lines.entries()) ctx.fillText(line,375,start+index*lineHeight,maxWidth);
  ctx.restore();
}
const extraBaseColor="#172825";
function extraTextInk(color) {
  const value=parseInt(color.slice(1),16);
  const brightness=((value>>16)*299+((value>>8)&255)*587+(value&255)*114)/1000;
  return brightness>=145 ? "#201812" : "#fff4d5";
}
function paintCarolers(ctx,extra,image) {
  if(extra.holly && landscapeHollyFrame) {
    paintHollyCarolers(ctx,extra,image);
    return;
  }
  const color=extra.color || extraBaseColor, ink=extraTextInk(color);
  ctx.fillStyle=color;ctx.fillRect(0,0,1050,750);
  if(image){
    const fillWidth = extra.label==="Kiers" || (image.width/image.height < 1.4);
    const scale = fillWidth ? Math.max(988/image.width,590/image.height) : Math.min(988/image.width,590/image.height);
    const width=image.width*scale,height=image.height*scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(31,95,988,590);
    ctx.clip();
    ctx.drawImage(image,(1050-width)/2,390-height/2,width,height);
    ctx.restore();
  }
  extraBorder(ctx,extra,1050,750);
  if(extra.heading)centered(ctx,extraCopy(extra.heading),85,46,936,ink,525);
  if(extra.footer){
    const box=extraBoxColor(extra);
    ctx.fillStyle=extra.boxColor || extra.color || "#10151be8";ctx.fillRect(40,664,970,54);
    centered(ctx,extraCopy(extra.footer),699,30,936,extraTextInk(box),525);
  }
}
function paintHollyCarolers(ctx,extra,image) {
  const width=1050, height=750;
  const mx=150/1484*width, my=110/1060*height;
  const winW=width-2*mx, winH=height-118/1060*height-my;
  ctx.fillStyle="#1c3010";
  ctx.fillRect(0,0,width,height);
  if(image){
    ctx.save();
    ctx.beginPath();
    ctx.rect(mx,my,winW,winH);
    ctx.clip();
    const scale=Math.max(winW/image.width,winH/image.height);
    const drawW=image.width*scale, drawH=image.height*scale;
    ctx.drawImage(image,mx+(winW-drawW)/2,my+(winH-drawH)/2,drawW,drawH);
    ctx.restore();
  }
  ctx.drawImage(landscapeHollyFrame,0,0,width,height);
  if(extra.heading) centered(ctx,extraCopy(extra.heading),78,40,760,"#fff4d5",525);
  if(extra.footer) centered(ctx,extraCopy(extra.footer),708,26,760,"#482e26",525);
}
const merryBackColor="#1c3010", merryBoxColor="#f3e6c8";
function paintMerryChristmas(ctx,extra,image) {
  const card=extra.color || merryBackColor;
  const box=extra.boxColor || merryBoxColor;
  ctx.fillStyle=card;
  ctx.fillRect(0,0,750,1050);
  if(image) {
    const scale=Math.max(750/image.width,1050/image.height);
    ctx.drawImage(image,(750-image.width*scale)/2,(1050-image.height*scale)/2,image.width*scale,image.height*scale);
  }
  if(merryBackFrame) ctx.drawImage(merryBackFrame,0,0,750,1050);
  if(extra.borderColor || !merryBackFrame) extraBorder(ctx,extra);
  const left=118, top=368, width=514, height=314, radius=18;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(left,top,width,height,radius);
  ctx.fillStyle=box;
  ctx.fill();
  ctx.strokeStyle=extraBorderColor(extra);
  ctx.lineWidth=7;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(left+14,top+14,width-28,height-28,12);
  ctx.lineWidth=2.4;
  ctx.stroke();
  ctx.restore();
  const ink=extraTextInk(box);
  const headingSize=extraBoxHeight(extra,"headingFontSize",defaultMerryHeadingFontSize,merryHeadingFontRange);
  const footerSize=extraBoxHeight(extra,"footerFontSize",defaultMerryFooterFontSize,merryFooterFontRange);
  const headingY=500;
  const footerY=headingY+Math.max(68,Math.round(headingSize*0.7+footerSize*0.55));
  centered(ctx,extraCopy(extra.heading||extraDefaults[1].heading),headingY,headingSize,450,ink);
  centered(ctx,extraCopy(extra.footer||extraDefaults[1].footer),footerY,footerSize,450,ink);
}
function paintExtra(ctx,extra,image,index) {
  if(index===1) {
    paintMerryChristmas(ctx,extra,image);
    return;
  }
  ctx.fillStyle=extra.color || extraBaseColor; ctx.fillRect(0,0,750,1050);
  if(image) {
    const scale=Math.max(750/image.width,1050/image.height);
    ctx.drawImage(image,(750-image.width*scale)/2,(1050-image.height*scale)/2,image.width*scale,image.height*scale);
  }
  if(extra.color) {
    ctx.strokeStyle=extra.color;ctx.lineWidth=38;ctx.strokeRect(0,0,750,1050);
  }
  if(!(index>=2 && index<=5)) extraBorder(ctx,extra);
  if(index>=2 && index<=5) {
    paintCheatSheet(ctx,extra);
    return;
  }
  const box=extraBoxColor(extra);
  if(index===0) paintTitleCartouche(ctx,extra);
  else cartouche(ctx,extraCopy(extra.heading),108,573,76,56,box);
  if(index===0) {
    const footerHeight=extraBoxHeight(extra,"footerHeight",defaultFooterBoxHeight,footerBoxHeightRange);
    const footerSize=Math.max(16,Math.round(30*footerHeight/defaultFooterBoxHeight));
    cartouche(ctx,extraCopy(extra.footer),1005-footerHeight/2,548,footerHeight,footerSize,box);
  } else cartouche(ctx,extraCopy(extra.footer),980,548,50,30,box);
}
function paintCheatSheet(ctx,extra,skipBg=false) {
  const parchment=extra.color || "#f3e4c4";
  const ink="#000000";
  const accent=extra.boxColor || extra.color || "#e0b44a";
  if(!skipBg){ctx.fillStyle=parchment;ctx.fillRect(0,0,750,1050);}
  const title=extraCopy(extra.heading || "Deck Cheat Sheet");
  centered(ctx,title,78,34,520,ink);
  ctx.strokeStyle=extraBorderColor(extra);
  ctx.lineWidth=1.6;
  ctx.beginPath();
  ctx.moveTo(78,78);ctx.lineTo(168,78);
  ctx.moveTo(582,78);ctx.lineTo(672,78);
  ctx.stroke();
  const top=112,bottom=968;
  const available=bottom-top;
  // Find the largest description font that fits all rows (no title names).
  let chosenFont=14;
  let chosenDescLines=[];
  let chosenRowHeights=[];
  for(let f=36; f>=12; f--) {
    const descLinesAll=[];
    const rowHeights=[];
    let total=0;
    for(const group of deck) {
      ctx.font=`400 ${f}px "Card Text", Arial, sans-serif`;
      const descLines=wrapText(ctx,(group.type||group.cards[0].name)+" - "+referenceText(group),560);
      const leftHeight=40 + (group.cards.length>=5 ? 38 : 18) + 16;
      const descBottom=(descLines.length-1)*(f+4) + f;
      const rowHeight=Math.max(leftHeight,descBottom+24)+4;
      descLinesAll.push(descLines);
      rowHeights.push(rowHeight);
      total += rowHeight;
    }
    if(total <= available) {
      chosenFont=f;
      chosenDescLines=descLinesAll;
      chosenRowHeights=rowHeights;
      break;
    }
  }
  if(!chosenRowHeights.length) {
    chosenFont=12;
    chosenDescLines=deck.map(group=>{ctx.font='400 12px "Card Text", Arial, sans-serif'; return wrapText(ctx,(group.type||group.cards[0].name)+" - "+referenceText(group),560);});
    chosenRowHeights=deck.map((group,i)=>Math.max(40+(group.cards.length>=5?38:18)+16, (chosenDescLines[i].length-1)*16+12+24)+4);
  }
  let y=top;
  for(const [index,group] of deck.entries()) {
    const rowStart=y;
    ctx.fillStyle=accent;
    ctx.beginPath();ctx.arc(86,rowStart+30,24,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle=extraBorderColor(extra);ctx.lineWidth=2;
    ctx.stroke();
    centered(ctx,String(group.value),rowStart+39,28,36,"#000000",86);
    envelopes(ctx,group.cards.length,86,rowStart+62,"#722c36",3);
    const copy=(group.type||group.cards[0].name)+" - "+referenceText(group);
    const descFont=chosenFont;
    ctx.font=`400 ${descFont}px "Card Text", Arial, sans-serif`;
    const descLines=chosenDescLines[index];
    const descStart=rowStart+32;
    ctx.fillStyle=ink;ctx.textAlign="left";ctx.textBaseline="alphabetic";
    descLines.forEach((line,lineIndex)=>ctx.fillText(line,140,descStart+lineIndex*(descFont+4),560));
    const rowHeight=chosenRowHeights[index];
    if(index<deck.length-1) {
      ctx.strokeStyle="#c7ac80";ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(70,rowStart+rowHeight-4);ctx.lineTo(680,rowStart+rowHeight-4);ctx.stroke();
    }
    y=rowStart+rowHeight;
  }
  if(extra.footer) centered(ctx,"Cheaters never prosper! Always tell the truth!", Math.max(1008, y+12), 20, 560, ink);
}
function renderExtras() {
  const panels=[];
  for(const [index,extra] of extras.entries()) {
    if(index>=3 && index<=5) continue;
    const panel=node("section"); panel.className="individual";
    const canvas=cardCanvas();
    const landscape=index>=6;
    if(landscape){canvas.width=1050;canvas.height=750;canvas.style.aspectRatio="7 / 5";}
    canvas.style.cursor="zoom-in";
    canvas.addEventListener("click",()=>{ if(document.fullscreenElement) document.exitFullscreen().catch(()=>{}); else canvas.requestFullscreen().catch(()=>status("Full-screen view is not available in this browser.")); });
    const ctx=canvas.getContext("2d");
    let image=null,revision=0;
    const draw=()=>landscape ? paintCarolers(ctx,extra,image) : paintExtra(ctx,extra,image,index);
    async function redraw() {
      const current=++revision;
      const next=await loadPhoto(extra);
      if(current===revision) { image=next;draw(); }
    }
    panel.append(node("h3",index===2?"Deck Cheat Sheet":extra.label),canvas);
    if(index===2)panel.append(node("small","Four identical copies print on the photo sheets."));
    panel.append(node("small","Use {{type:5}} for a live group name or {{card:2:1}} for the first card at rank 2."));
    const top=node("input"); top.maxLength=index===0?80:90;
    field(panel,index===0?"Game title":index===1?"First line":"Top text",top,index===0?gameTitle:extra.heading,value=>{
      if(index===0) {gameTitle=value;byId("gameTitle").value=value;updateTitle();}
      else extra.heading=value;
      draw();save();
    });
    const bottom=node("input"); bottom.maxLength=90;
    field(panel,index===1?"Second line":"Bottom text",bottom,extra.footer,value=>{extra.footer=value;draw();save();});
    if(index===0) {
      const titleHeight=node("input");
      titleHeight.type="range"; titleHeight.min=titleBoxHeightRange.min; titleHeight.max=titleBoxHeightRange.max; titleHeight.step=1;
      field(panel,"Title box height",titleHeight,extraBoxHeight(extra,"titleHeight",defaultTitleBoxHeight,titleBoxHeightRange),value=>{
        extra.titleHeight=Number(value); draw(); save();
      });
      const footerHeight=node("input");
      footerHeight.type="range"; footerHeight.min=footerBoxHeightRange.min; footerHeight.max=footerBoxHeightRange.max; footerHeight.step=1;
      field(panel,"Bottom box height",footerHeight,extraBoxHeight(extra,"footerHeight",defaultFooterBoxHeight,footerBoxHeightRange),value=>{
        extra.footerHeight=Number(value); draw(); save();
      });
      const titleFontSize=node("input");
      titleFontSize.type="range"; titleFontSize.min=titleFontSizeRange.min; titleFontSize.max=titleFontSizeRange.max; titleFontSize.step=1;
      field(panel,"Game title font size",titleFontSize,extraBoxHeight(extra,"titleFontSize",defaultTitleFontSize,titleFontSizeRange),value=>{
        extra.titleFontSize=Number(value); draw(); save();
      });
    }
    if(index===1) {
      const headingFontSize=node("input");
      headingFontSize.type="range"; headingFontSize.min=merryHeadingFontRange.min; headingFontSize.max=merryHeadingFontRange.max; headingFontSize.step=1;
      field(panel,"First line font size",headingFontSize,extraBoxHeight(extra,"headingFontSize",defaultMerryHeadingFontSize,merryHeadingFontRange),value=>{
        extra.headingFontSize=Number(value); draw(); save();
      });
      const footerFontSize=node("input");
      footerFontSize.type="range"; footerFontSize.min=merryFooterFontRange.min; footerFontSize.max=merryFooterFontRange.max; footerFontSize.step=1;
      field(panel,"Second line font size",footerFontSize,extraBoxHeight(extra,"footerFontSize",defaultMerryFooterFontSize,merryFooterFontRange),value=>{
        extra.footerFontSize=Number(value); draw(); save();
      });
    }
    const cardFallback=index===1 ? merryBackColor : extraBaseColor;
    const color=node("input");color.type="color";
    field(panel,"Card color",color,extra.color || cardFallback,value=>{extra.color=value;draw();save();});
    panel.append(action("Reset card color",()=>{
      delete extra.color;color.value=cardFallback;draw();save();
    }));
    const boxColor=node("input");boxColor.type="color";
    field(panel,"Box color",boxColor,index===1 ? extra.boxColor || merryBoxColor : extraBoxColor(extra),value=>{extra.boxColor=value;draw();save();});
    panel.append(action("Reset box color",()=>{
      delete extra.boxColor;boxColor.value=index===1 ? merryBoxColor : extraBoxColor(extra);draw();save();
    }));
    const borderColor=node("input");borderColor.type="color";
    field(panel,"Border color",borderColor,extraBorderColor(extra),value=>{extra.borderColor=value;draw();save();});
    panel.append(action("Reset border color",()=>{
      delete extra.borderColor;borderColor.value=defaultBorderColor;draw();save();
    }));
    if(index===7){
      const hollyLabel=node("label","Holly background");
      const holly=node("input");
      holly.type="checkbox";
      holly.checked=!!extra.holly;
      holly.onchange=()=>{extra.holly=holly.checked;draw();save();};
      hollyLabel.append(holly);
      panel.append(hollyLabel);
    }
    const upload=node("input"); upload.type="file"; upload.accept="image/*";
    field(panel,"Background artwork",upload,"",()=>{});
    upload.onchange=async ()=>{
      const file=upload.files[0]; if(!file)return;
      const current=++revision;
      try {
        const photo=await extraJpeg(file);
        if(current!==revision)return;
        extra.photo=photo; await saveProject(); await redraw();
      } catch {status("Could not open the artwork. Try JPEG or PNG.");}
    };
    panel.append(action("Restore default artwork",()=>{
      extra.photo=extraDefaults[index].photo;save();redraw().catch(error=>status(error.message));
    }));
    draw();redraw().catch(error=>status(error.message));
    panels.push(panel);
  }
  byId("extraCards").replaceChildren(...panels);
}
async function extraJpeg(file) {
  const bitmap=await createImageBitmap(file);
  try {
    const canvas=node("canvas");
    const scale=Math.min(1,1500/Math.max(bitmap.width,bitmap.height));
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));
    canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    canvas.getContext("2d").drawImage(bitmap,0,0,canvas.width,canvas.height);
    return canvas.toDataURL("image/jpeg",.92);
  } finally {bitmap.close();}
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
function templateHeading(group) {
  const name=group.type.trim() || (group.cards.length===1 ? group.cards[0].name.trim() : "");
  return name ? name+" template" : "Template "+group.value;
}
function updateDefaultTypeSpelling(groups) {
  for(const group of groups) {
    if(group.value===1 && (group.type==="Past times" || group.type==="Past Times")) group.type="Pastimes";
    if(group.value===3 && group.type==="Kiers") group.type="Kier";
    if(group.value===8) {
      for(const card of group.cards) {
        if(card.name==="Roxy") card.name="Roxie";
      }
    }
  }
}
const previousDefaultAbilities={
  1:["Choose another player and guess their card value from 2 through 8. If you’re right, they’re out of the round.","Choose another player and guess their card value from 2 through 8. If you're right, they're out of the round."],
  3:["Privately compare your remaining card with another player’s. The lower value is out of the round. On a tie, both stay in.","Privately compare your remaining card with another player's. The lower value is out of the round. On a tie, both stay in."],
  4:["Other players’ card effects can’t affect you until the start of your next turn.","Other players' card effects can't affect you until the start of your next turn."]
};
function updateDefaultAbilityText(groups) {
  for(const group of groups) {
    const previous=previousDefaultAbilities[group.value];
    const next=initial.find(entry=>entry[0]===group.value)?.[5];
    if(previous && next && previous.includes(group.description)) group.description=next;
  }
}
async function loadPublishedDefaults() {
  try {
    const response=await fetch("published-defaults.json",{signal:AbortSignal.timeout(5000)});
    if(!response.ok) return;
    const project=await response.json();
    if(!validProject(project)) {
      status("The published defaults could not be read. Using the built-in deck.");
      return;
    }
    deck=project.deck;
    gameTitle=applyDefaultGameTitle(project.gameTitle);
    if(project.extras)extras=migrateExtras(project.extras);
  } catch {
    status("The published defaults could not load. Using the built-in deck.");
  }
}
function renderEditor() {
  renderTemplates();
  const group = deck[selected];
  const shared = byId("shared");
  const heading=node("h2",templateHeading(group));
  shared.replaceChildren(heading);
  const previews = [];
  const framePanel=node("details");
  framePanel.append(node("summary","Frame artwork and layout"));
  shared.append(framePanel);
  const refreshFrame=()=>{previews.forEach(draw=>draw());save();};
  const layout=node("select");
  for(const [value,label] of [["auto","Automatic"],["type","Type and name"],["name","Name only"]]){
    const option=node("option",label);option.value=value;layout.append(option);
  }
  field(framePanel,"Card heading layout",layout,group.frameLayout||"auto",value=>{
    group.frameLayout=value;refreshFrame();
  });
  framePanel.append(node("small","Upload a 5:7 PNG frame with a transparent central oval. The editor places the portrait, number, name and ability in their existing positions."));
  for(const [label,path] of [["Download type-and-name frame","templates/christmas-frame.png"],["Download name-only frame","templates/christmas-frame-name-only.png"]]) {
    const link=node("a",label);
    link.href=path;link.download="";
    const row=node("p");row.append(link);framePanel.append(row);
  }
  const frameFile=node("input");
  frameFile.type="file";frameFile.accept="image/png,.png";
  field(framePanel,"Replacement PNG frame",frameFile,"",()=>{});
  let frameRevision=0;
  frameFile.onchange=async ()=>{
    const file=frameFile.files[0];if(!file)return;
    const revision=++frameRevision;
    try {
      if(file.size>6*1024*1024)throw new Error("Choose a PNG under 6 MB.");
      const data=await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);
      });
      if(!isFrameUpload(data))throw new Error("Choose a PNG frame.");
      const image=await loadPhoto({photo:data});
      const sample=node("canvas");sample.width=sample.height=1;
      const ctx=sample.getContext("2d");
      ctx.drawImage(image,Math.floor(image.width/2),Math.floor(image.height/2),1,1,0,0,1,1);
      if(Math.abs(image.width/image.height-5/7)>.02 || ctx.getImageData(0,0,1,1).data[3]>15)
        throw new Error("Use a 5:7 PNG with a transparent portrait opening.");
      if(revision!==frameRevision)return;
      group.frameArtwork=data;uploadedFrames.set(group.value,image);previews.forEach(draw=>draw());
      if(await saveProject())status("Custom frame saved in this browser.");
    } catch(error) { if(revision===frameRevision)status(error.message || "The frame could not be read."); }
    finally {frameFile.value="";}
  };
  framePanel.append(action("Use built-in frame artwork",()=>{
    ++frameRevision;delete group.frameArtwork;uploadedFrames.delete(group.value);refreshFrame();
  }));
  if (group.cards.length > 1) field(shared,"Type",node("input"),group.type,value => {
    group.type = value; heading.textContent=templateHeading(group);
    renderTemplates(); previews.forEach(draw => draw());
    document.querySelectorAll(".rulebookPreviewHeading").forEach(h=>h.textContent=group.value+" · "+(group.type||group.cards[0].name)+" — "+group.title);
    save();
  });
  field(shared,"Shared ability",node("textarea"),group.description,value => {
    group.description = value; previews.forEach(draw => draw());
    document.querySelectorAll(".rulebookPreviewText").forEach(p=>p.textContent=guideRules(group));
    save();
  });
  shared.append(node("small","Use {{type:5}} for a live group name or {{card:2:1}} for the first card at rank 2. Card slots are numbered from 1."));
  const referencePanel=node("section");
  referencePanel.append(node("h3","Reference card"));
  shared.append(referencePanel);
  const reference=node("textarea");
  reference.rows=4;
  field(referencePanel,"Reference card description",reference,group.referenceDescription?.trim() ? group.referenceDescription : group.description,value=>{
    group.referenceDescription=value;save();
  });
  referencePanel.append(node("small","Leave the reference card description blank to use the shared ability on the cheat sheets."));
  const rulesPanel=node("section");
  rulesPanel.append(node("h3","Card Guide"));
  shared.append(rulesPanel);
  field(rulesPanel,"Role title (Card Guide only)",node("input"),group.title,value => {
    group.title = value; save();
    document.querySelectorAll(".rulebookPreviewHeading").forEach(h=>h.textContent=group.value+" · "+(group.type||group.cards[0].name)+" — "+group.title);
  });
  const snippet=node("textarea");
  snippet.rows=4;
  field(rulesPanel,"Rules snippet (Card Guide only)",snippet,group.ruleSnippet?.trim() ? group.ruleSnippet : group.description,value=>{
    group.ruleSnippet=value;save();
    document.querySelectorAll(".rulebookPreviewText").forEach(p=>p.textContent=guideRules(group));
  });
  rulesPanel.append(node("small","Leave the rules snippet blank to use the card ability."));
  const guideDetails=node("section");
  guideDetails.className="rulebookPreview";
  guideDetails.append(node("h3","Rulebook page preview"));
  const guideRoster=node("div");
  guideRoster.className="rulebookPreviewRoster";
  guideRoster.style.display="flex";
  guideRoster.style.flexWrap="wrap";
  guideRoster.style.gap="4px";
  for (const rosterCard of group.cards) {
    const rosterCanvas=cardCanvas();
    rosterCanvas.style.width="64px";
    rosterCanvas.style.height="auto";
    loadPhoto(rosterCard).then(image=>paint(rosterCanvas.getContext("2d"),group,rosterCard,image)).catch(()=>{});
    const figure=node("figure");
    figure.style.margin="0";
    figure.style.width="64px";
    figure.style.textAlign="center";
    figure.style.fontSize="8px";
    figure.append(rosterCanvas,node("figcaption",rosterCard.name));
    guideRoster.append(figure);
  }
  const guideHeading=node("h3",group.value+" · "+(group.type||group.cards[0].name)+" — "+group.title);
  guideHeading.className="rulebookPreviewHeading";
  const guideText=node("p",guideRules(group));
  guideText.className="rulebookPreviewText";
  guideDetails.append(
    guideHeading,
    guideText,
    guideRoster
  );
  shared.append(guideDetails);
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
      card.name = value; heading.textContent=templateHeading(group);
      renderTemplates(); previews.forEach(redraw=>redraw()); save();
    });
    const file = node("input");
    file.type = "file";
    file.accept = "image/*";
    field(panel,"Portrait",file,"",()=>{});
    const zoom = node("input");
    zoom.type = "range"; zoom.min=photoZoomRange.min; zoom.max=photoZoomRange.max; zoom.step=.01;
    field(panel,"Photo zoom",zoom,photoZoom(card),value => {
      card.zoom = photoZoom({zoom:value});
      if (image) {
        const {maxX,maxY} = crop(card,image);
        card.x=clamp(card.x,maxX); card.y=clamp(card.y,maxY);
      }
      draw(); save();
    });
    let uploadRevision = 0;
    async function applyPhoto(photo,revision) {
      const decoded=await loadPhoto({photo});
      if (revision!==uploadRevision) return false;
      photos.delete(card.photo);
      Object.assign(card,{photo,x:0,y:0,zoom:1});
      zoom.value=1; image=decoded; draw();
      return saveProject();
    }
    file.onchange = async () => {
      const item = file.files[0];
      if (!item) return;
      if (item.size > 6 * 1024 * 1024) { status("Portrait image must be 6 MB or smaller."); file.value=""; return; }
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
    canvas.style.cursor = "zoom-in";
    let moved = false;
    canvas.addEventListener("pointerdown", () => { moved = false; });
    canvas.addEventListener("pointermove", () => { moved = true; });
    canvas.addEventListener("click", () => {
      if (moved) return;
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else canvas.requestFullscreen().catch(() => status("Full-screen view is not available in this browser."));
    });
    panel.append(action("Reset crop",() => {
      Object.assign(card,{x:0,y:0,zoom:1}); zoom.value=1; draw(); save();
    }),action("Use default portrait",async () => {
      try { await applyPhoto(defaultPhoto(group.value,index),++uploadRevision); }
      catch (error) { status(error.message); }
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
function marks(ctx,x,y,w=750,h=1050) {
  ctx.beginPath();
  for (const dx of [0,w]) for (const dy of [0,h]) {
    const sx = dx ? 1 : -1, sy = dy ? 1 : -1;
    ctx.moveTo(x+dx+sx*5,y+dy); ctx.lineTo(x+dx+sx*19,y+dy);
    ctx.moveTo(x+dx,y+dy+sy*5); ctx.lineTo(x+dx,y+dy+sy*19);
  }
  ctx.strokeStyle="#362a27"; ctx.lineWidth=2; ctx.stroke();
}
function encodeTiff(canvas) {
  const ctx=canvas.getContext("2d");
  const w=canvas.width,h=canvas.height;
  const src=ctx.getImageData(0,0,w,h).data;
  const rgb=new Uint8Array(w*h*3);
  for(let i=0;i<w*h;i++){rgb[i*3]=src[i*4];rgb[i*3+1]=src[i*4+1];rgb[i*3+2]=src[i*4+2];}
  // TIFF little-endian, uncompressed RGB.
  const ifdEntries=13;
  const headerSize=8;
  const ifdSize=2+ifdEntries*12+4;
  const imageOffset=headerSize+ifdSize;
  const imageDataSize=w*h*3;
  const bitsOffset=imageOffset+imageDataSize;
  const bitsSize=6; // 3 shorts
  const xresOffset=bitsOffset+bitsSize;
  const xresSize=8;
  const yresOffset=xresOffset+xresSize;
  const yresSize=8;
  const totalSize=yresOffset+yresSize;
  const buf=new ArrayBuffer(totalSize);
  const view=new DataView(buf);
  const u8=new Uint8Array(buf);
  // header
  u8[0]=0x49;u8[1]=0x49; // II
  view.setUint16(2,42,true);
  view.setUint32(4,imageOffset? headerSize : headerSize,true); // offset to IFD = 8
  view.setUint32(4,8,true);
  // IFD at offset 8
  let off=8;
  view.setUint16(off,ifdEntries,true); off+=2;
  const writeEntry=(tag,type,count,value)=>{
    view.setUint16(off,tag,true); off+=2;
    view.setUint16(off,type,true); off+=2;
    view.setUint32(off,count,true); off+=4;
    if(type===3 && count===1) view.setUint16(off,value,true); // SHORT
    else view.setUint32(off,value,true); // LONG
    off+=4;
  };
  // Type 3 = SHORT, 4 = LONG, 5 = RATIONAL
  // We'll write entries with proper types by handling manually.
  off=8+2;
  // helper to write raw entry
  function entry(tag,type,count,val){
    view.setUint16(off,tag,true); off+=2;
    view.setUint16(off,type,true); off+=2;
    view.setUint32(off,count,true); off+=4;
    if(type===3){ view.setUint16(off,val,true); view.setUint16(off+2,0,true); }
    else if(type===4){ view.setUint32(off,val,true); }
    else if(type===5){ view.setUint32(off,val,true); }
    off+=4;
  }
  entry(256,3,1,w);          // ImageWidth SHORT
  entry(257,3,1,h);          // ImageHeight SHORT
  entry(258,3,3,bitsOffset); // BitsPerSample SHORT count3
  entry(259,3,1,1);          // Compression
  entry(262,3,1,2);          // PhotometricInterpretation RGB
  entry(273,4,1,imageOffset);// StripOffsets
  entry(277,3,1,3);          // SamplesPerPixel
  entry(278,4,1,h);          // RowsPerStrip
  entry(279,4,1,imageDataSize); // StripByteCounts
  entry(282,5,1,xresOffset); // XResolution RATIONAL
  entry(283,5,1,yresOffset); // YResolution RATIONAL
  entry(284,3,1,1);          // PlanarConfiguration
  entry(296,3,1,2);          // ResolutionUnit inch
  view.setUint32(off,0,true); off+=4; // next IFD = 0
  // image data
  u8.set(rgb,imageOffset);
  // bits per sample array
  view.setUint16(bitsOffset,8,true);
  view.setUint16(bitsOffset+2,8,true);
  view.setUint16(bitsOffset+4,8,true);
  // x resolution rational 300/1
  view.setUint32(xresOffset,300,true);
  view.setUint32(xresOffset+4,1,true);
  view.setUint32(yresOffset,300,true);
  view.setUint32(yresOffset+4,1,true);
  return new Blob([buf],{type:"image/tiff"});
}
function encodeBmp(canvas) {
  const ctx=canvas.getContext("2d");
  const w=canvas.width,h=canvas.height;
  const src=ctx.getImageData(0,0,w,h).data;
  const rowSize=Math.floor((w*3+3)/4)*4;
  const pixelSize=rowSize*h;
  const fileSize=54+pixelSize;
  const buf=new ArrayBuffer(fileSize);
  const view=new DataView(buf);
  const u8=new Uint8Array(buf);
  u8[0]=0x42;u8[1]=0x4D;
  view.setUint32(2,fileSize,true);
  view.setUint32(10,54,true);
  view.setUint32(14,40,true);
  view.setInt32(18,w,true);
  view.setInt32(22,h,true);
  view.setUint16(26,1,true);
  view.setUint16(28,24,true);
  view.setUint32(30,0,true);
  view.setUint32(34,pixelSize,true);
  view.setInt32(38,2835,true);
  view.setInt32(42,2835,true);
  view.setUint32(46,0,true);
  view.setUint32(50,0,true);
  for(let y=0;y<h;y++){
    const srcY=h-1-y;
    const rowOffset=54+y*rowSize;
    for(let x=0;x<w;x++){
      const si=(srcY*w+x)*4;
      const di=rowOffset+x*3;
      u8[di]=src[si+2];
      u8[di+1]=src[si+1];
      u8[di+2]=src[si];
    }
  }
  return new Blob([buf],{type:"image/bmp"});
}
function sheetJpeg(canvas) {
  return new Promise((resolve,reject)=>{
    canvas.toBlob(blob=>blob ? resolve(blob) : reject(new Error("A print sheet could not be encoded.")),"image/jpeg",.96);
  });
}
const crcTable=Uint32Array.from({length:256},(_,value)=>{
  for(let bit=0;bit<8;bit++) value=(value>>>1)^((value&1)?0xedb88320:0);
  return value>>>0;
});
async function zipSheets(sheets) {
  // JPEGs are already compressed. Store them as standard ZIP entries.
  const local=[], directory=[];
  const encoder=new TextEncoder();
  let offset=0, directorySize=0;
  for(const sheet of sheets) {
    const {name}=sheet;
    await afterPaint();
    const jpeg=await sheetJpeg(await renderSheet(sheet.entries,3000));
    const bytes=new Uint8Array(await jpeg.arrayBuffer());
    const filename=encoder.encode(name);
    let crc=0xffffffff;
    for(const byte of bytes) crc=(crc>>>8)^crcTable[(crc^byte)&255];
    crc=(crc^0xffffffff)>>>0;
    const header=new DataView(new ArrayBuffer(30));
    header.setUint32(0,0x04034b50,true);
    header.setUint16(4,20,true);
    header.setUint16(12,33,true);
    header.setUint32(14,crc,true);
    header.setUint32(18,bytes.length,true);
    header.setUint32(22,bytes.length,true);
    header.setUint16(26,filename.length,true);
    const record=new DataView(new ArrayBuffer(46));
    record.setUint32(0,0x02014b50,true);
    record.setUint16(4,20,true);
    new Uint8Array(record.buffer,6,26).set(new Uint8Array(header.buffer,4,26));
    record.setUint32(42,offset,true);
    local.push(header.buffer,filename,jpeg);
    directory.push(record.buffer,filename);
    offset+=30+filename.length+bytes.length;
    directorySize+=46+filename.length;
  }
  const end=new DataView(new ArrayBuffer(22));
  end.setUint32(0,0x06054b50,true);
  end.setUint16(8,sheets.length,true);
  end.setUint16(10,sheets.length,true);
  end.setUint32(12,directorySize,true);
  end.setUint32(16,offset,true);
  return new Blob([...local,...directory,end.buffer],{type:"application/zip"});
}
function afterPaint() {
  return new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
}
const CARD_MM_WIDTH = 63, CARD_MM_HEIGHT = 88;
const cardPxAt300 = (mm) => Math.round(mm / 25.4 * 300);
const CARD_W_300 = cardPxAt300(CARD_MM_WIDTH);
const CARD_H_300 = cardPxAt300(CARD_MM_HEIGHT);
async function renderSheet(entries,width,canvas=node("canvas")) {
    const images=await Promise.all(entries.map(({extra,card})=>loadPhoto(extra || card)));
    canvas.width=width;canvas.height=width*4/5;
    const ctx=canvas.getContext("2d");
    ctx.scale(width/3000,width/3000);
    ctx.fillStyle="#fff"; ctx.fillRect(0,0,3000,2400);
    const allCarolers=entries.length>0 && entries.every(e=>e.extra && e.extraIndex>=6);
    if(allCarolers) {
      const n=entries.length;
      if(n===2) {
        // Rotate each caroler 90° and place side-by-side to fill the page.
        const slotW=3000/n;
        entries.forEach(({extra},index)=>{
          const image=images[index];
          const s=Math.min(slotW/750,2400/1050);
          const dw=750*s, dh=1050*s;
          const cx=index*slotW+(slotW-dw)/2+dw/2;
          const cy=(2400-dh)/2+dh/2;
          ctx.save();
          ctx.translate(cx,cy);
          ctx.rotate(Math.PI/2);
          ctx.scale(s,s);
          ctx.translate(-1050/2,-750/2);
          paintCarolers(ctx,extra,image);
          ctx.restore();
        });
      } else {
        const slotH=2400/n;
        entries.forEach(({extra},index)=>{
          const image=images[index];
          const s=Math.min(3000/1050,slotH/750);
          const dw=1050*s, dh=750*s;
          const ox=(3000-dw)/2, oy=index*slotH+(slotH-dh)/2;
          ctx.save();
          ctx.translate(ox,oy);
          ctx.scale(s,s);
          paintCarolers(ctx,extra,image);
          ctx.restore();
        });
      }
      return canvas;
    }
    entries.forEach(({group,card,extra,extraIndex},index)=>{
      const image=images[index];
      const x=324+(index%3)*804, y=131+Math.floor(index/3)*1099;
      // Print size: 63 x 88 mm at 300 dpi.
      const cardW=CARD_W_300, cardH=CARD_H_300;
      ctx.save(); ctx.translate(x,y);
      ctx.scale(cardW/750,cardH/1050);
      ctx.beginPath();ctx.rect(0,0,750,1050);ctx.clip();
      if(extra && extraIndex>=6){
        ctx.translate(750,0);
        ctx.rotate(Math.PI/2);
        paintCarolers(ctx,extra,image);
      }
      else if(extra) paintExtra(ctx,extra,image,extraIndex);
      else paint(ctx,group,card,image);
      ctx.restore();
      marks(ctx,x,y,cardW,cardH);
    });
    return canvas;
}
let photoRenderVersion=0;
async function renderExports() {
  const version=++photoRenderVersion;
  const holder=byId("exports");
  const entries=deck.flatMap(group=>group.cards.map(card=>({group,card})));
  entries.push(...extras.map((extra,index)=> (index<2 || (index>=4 && index<=5)) ? null : ({
    extra:index>=2 && index<=3 ? extras[2] : extra,
    extraIndex:index
  })).filter(Boolean));
  const figures=[], sheets=[];
  for(let start=0;start<entries.length;start+=6){
    const label="letters-"+(1+start/6);
    const name=label+".jpeg";
    const preview=node("canvas");
    preview.width=480;preview.height=384;
    preview.setAttribute("aria-label","Preview of "+label);
    preview.style.cursor="zoom-in";
    preview.addEventListener("click",()=>{ if(document.fullscreenElement) document.exitFullscreen().catch(()=>{}); else preview.requestFullscreen().catch(()=>status("Full-screen view is not available in this browser.")); });
    const sheet={name,entries:entries.slice(start,start+6),preview};
    sheets.push(sheet);
    const figure=node("figure");
    figure.append(preview,node("figcaption",label),action("Download JPEG",async event=>{
      const button=event.currentTarget;
      button.disabled=true;button.textContent="Preparing JPEG…";
      try {
        await afterPaint();
        download(await sheetJpeg(await renderSheet(sheet.entries,3000)),name);
      } catch(error) { status(error.message); }
      finally {button.disabled=false;button.textContent="Download JPEG";}
    }));
    figures.push(figure);
  }
  const downloadAll=action("Download all sheets (.zip)",async ()=>{
    downloadAll.disabled=true;
    downloadAll.textContent="Preparing ZIP…";
    try { download(await zipSheets(sheets),"mayfield-photo-sheets.zip"); }
    catch(error) { status(error.message); }
    finally { downloadAll.disabled=false;downloadAll.textContent="Download all sheets (.zip)"; }
  });
  const downloadBmp=action("Download all sheets (.bmp)",async ()=>{
    downloadBmp.disabled=true;
    downloadBmp.textContent="Preparing BMP…";
    try {
      for(const sheet of sheets) {
        await afterPaint();
        const canvas=await renderSheet(sheet.entries,3000);
        download(encodeBmp(canvas),sheet.name.replace(".jpeg",".bmp"));
      }
    } catch(error) { status(error.message); }
    finally { downloadBmp.disabled=false;downloadBmp.textContent="Download all sheets (.bmp)"; }
  });
  const toolbar=node("div");
  toolbar.style.flexBasis="100%";
  toolbar.append(downloadAll,downloadBmp);
  holder.replaceChildren(toolbar,...figures);
  for(const sheet of sheets){
    await afterPaint();
    if(version!==photoRenderVersion || active!=="print")return;
    await renderSheet(sheet.entries,480,sheet.preview);
  }
}
function guidePage(title,...contents) {
  const page=node("article"); page.className="guidePage";
  if(!title) page.classList.add("fullBleed");
  if(title) page.append(node("h2",title));
  page.append(...contents);
  return page;
}
async function renderGuide() {
  const groups=await Promise.all(deck.map(async group => {
    const roster=node("div"); roster.className="roster";
    if(group.cards.length>1) {
      roster.append(node("p",group.cards.map(card=>card.name).join(" / ")));
    }
    return [node("h2",group.cards.length>1 ? group.value+" · "+(group.type||group.cards[0].name)+" — "+group.title : group.value+" — "+group.title),
      node("p",guideRules(group)),roster];
  }));
  const setup="Set aside one card face down as the reserve. With two players, set three additional cards aside face up. Deal one card to each player.";
  const turns="Draw one, then play one and resolve its ability. A protected player can’t be chosen by another player’s ability. If no eligible opponent exists for an opponent-only effect, it has no effect.";
  const end="If only one courier remains, they deliver their letter. Otherwise, finish the turn in which the last card is drawn. Every remaining courier reveals their hand card. Highest value wins. Break ties by the total value of cards each tied courier discarded. If still tied, each tied courier delivers a letter to Queen Roxie and takes one heart.";
  const bracket="For 8 players, play single elimination:\n\n  P1 ─┐\n       ├─ W ─┐\n  P2 ─┘     │\n            ├─ W ─┐\n  P3 ─┐     │     │\n       ├─ W ─┘     │\n  P4 ─┘            │\n                   ├─ Champion\n  P5 ─┐            │\n       ├─ W ─┐     │\n  P6 ─┘     │     │\n            ├─ W ─┘\n  P7 ─┐     │\n       ├─ W ─┘\n  P8 ─┘";
  const bracketPre=node("pre",bracket);
  bracketPre.style.fontFamily="monospace";
  bracketPre.style.fontSize="8pt";
  bracketPre.style.whiteSpace="pre";
  bracketPre.style.lineHeight="1.1";
  // Page 1: Title card art. Page 8: Merry Christmas card art.
  const extraImages=await Promise.all([loadPhoto(extras[0]),loadPhoto(extras[1])]);
  const titleCanvas=cardCanvas();
  paintExtra(titleCanvas.getContext("2d"),extras[0],extraImages[0],0);
  titleCanvas.style.width="100%";
  titleCanvas.style.height="100%";
  titleCanvas.style.display="block";
  const merryCanvas=cardCanvas();
  paintExtra(merryCanvas.getContext("2d"),extras[1],extraImages[1],1);
  merryCanvas.style.width="100%";
  merryCanvas.style.height="100%";
  merryCanvas.style.display="block";
  const cheatCanvas=cardCanvas();
  paintCheatSheet(cheatCanvas.getContext("2d"),{...extras[2],color:"#ffffff"},true);
  cheatCanvas.style.width="100%";
  cheatCanvas.style.height="100%";
  cheatCanvas.style.display="block";
  const pages=[guidePage("",titleCanvas),
    guidePage("The Tale",node("p","On the Longest Night, the courier who delivers the most letters to the Queen earns her favor until the next Longest Night. Couriers race through the snow, trading secrets and dodging elimination, to be the last one standing with the highest card. Set aside one card face down as the reserve. With two players, set three additional cards aside face up. Deal one card to each player."),node("p","In the bag: 16 cards, 16 heart tokens, and the foldable Card Guide."),node("p","Put the hearts in a shared supply."),node("h2","On your turn"),node("p",turns),...groups[0],...groups[1]),
    guidePage("Values 6–4",...groups[2],...groups[3],...groups[4]),
    guidePage("Values 3–1",...groups[5],...groups[6],...groups[7]),
    guidePage("",cheatCanvas),

    guidePage("End of the Round",node("p",end),node("p","Take one heart per delivered letter and keep your hearts between rounds. Reach 7 hearts with two players, 5 with three, or 4 with four."),bracketPre),
    guidePage("8-Player Special Rules",node("p","Combining two decks of Letters to Roxie to play with 8 players. Merging two decks creates a 32-card deck that easily supports up to 8 people."),node("h2","Setup Adjustments"),node("p","Deck size: Shuffle both 16-card decks together (32 cards total), then set 1 card face-down to the side out of play as usual. Optional: Remove one of the two Roxie cards so there is still only one top card in the game."),node("p","Token count: Each box comes with 13 tokens (26 total). Playing to 3 or 4 tokens per winner works best; 25 tokens is the exact amount needed for eight players to tie at 3 tokens with 1 left to win."),node("p","Card backs: Make sure both copies have identical card backs so players cannot track who holds cards from the second deck."),node("h2","Recommended House Rules for 8 Players"),node("p","Two-Life Variant: Give each person 2 life tokens at the start of a round. The first time you are eliminated, discard a life token, draw a new card from the deck, and stay in the round. You are only out for the round on your second elimination."),node("p","Card Count Trimming: Simply doubling every card can make deduction harder because there are too many duplicates. If rounds feel too chaotic, try trimming 2-4 extra Pastimes (1) cards and keeping only one Roxie (8) and one Louie (7).")),
    guidePage("",merryCanvas)];
  pages.forEach(page=>{ const t=page.querySelector("h2")?.textContent||""; if(t==="Card reference") page.classList.add("largeReference"); if(t.startsWith("Values")) page.classList.add("largeValues"); });
  byId("guidePreview").replaceChildren(...pages.map(page=>page.cloneNode(true)));
  byId("guidePreview").querySelectorAll("canvas").forEach((canvas,index) => {
    const source=pages.flatMap(page=>[...page.querySelectorAll("canvas")])[index];
    canvas.width=source.width; canvas.height=source.height;
    canvas.style.width="48px"; canvas.getContext("2d").drawImage(source,0,0);
  });
  const slit=node("div"); slit.className="slit";
  byId("guideSheet").replaceChildren(...[4,3,2,1,5,6,7,0].map(index=>pages[index]),slit);
}
const PROJECT_KEYS=["version","deck","gameTitle","extras","story"];
const GROUP_KEYS=["value","type","title","research","description","color","frameLayout","descriptionFontSize","frameArtwork","cards","ruleSnippet","referenceDescription","flavorText"];
const CARD_KEYS=["name","photo","x","y","zoom"];
const EXTRA_KEYS=["label","heading","footer","photo","color","boxColor","borderColor","holly","titleHeight","footerHeight","titleFontSize","headingFontSize","footerFontSize"];
function hasOnlyKeys(obj,allowed){return obj && typeof obj==="object" && !Array.isArray(obj) && Object.keys(obj).every(k=>allowed.includes(k)) && !Object.prototype.hasOwnProperty.call(obj,"__proto__");}
function unzipStored(buffer) {
  const view=new DataView(buffer);
  const u8=new Uint8Array(buffer);
  // find end of central directory
  let eocd=-1;
  for(let i=buffer.byteLength-22;i>=0;i--){
    if(view.getUint32(i,true)===0x06054b50){eocd=i;break;}
  }
  if(eocd<0) throw new Error("Not a valid ZIP file.");
  const cdOffset=view.getUint32(eocd+16,true);
  const cdSize=view.getUint32(eocd+12,true);
  const entries=new Map();
  let pos=cdOffset;
  const end=cdOffset+cdSize;
  while(pos<end){
    if(view.getUint32(pos,true)!==0x02014b50) break;
    const nameLen=view.getUint16(pos+28,true);
    const extraLen=view.getUint16(pos+30,true);
    const commentLen=view.getUint16(pos+32,true);
    const method=view.getUint16(pos+10,true);
    const size=view.getUint32(pos+24,true);
    const localOffset=view.getUint32(pos+42,true);
    const name=new TextDecoder().decode(u8.slice(pos+46,pos+46+nameLen));
    if(method!==0) throw new Error("Unsupported ZIP compression.");
    const lNameLen=view.getUint16(localOffset+26,true);
    const lExtraLen=view.getUint16(localOffset+28,true);
    const dataStart=localOffset+30+lNameLen+lExtraLen;
    entries.set(name,u8.slice(dataStart,dataStart+size));
    pos+=46+nameLen+extraLen+commentLen;
  }
  return entries;
}
async function decryptBackup(buffer) {
  const u8=new Uint8Array(buffer);
  const salt=u8.slice(0,16), iv=u8.slice(16,28);
  const data=u8.slice(28);
  const password=prompt("Enter the backup password:");
  if(!password) throw new Error("Password required.");
  const enc=new TextEncoder();
  const keyMaterial=await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveKey"]);
  const key=await crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:100000,hash:"SHA-256"},keyMaterial,{name:"AES-GCM",length:256},false,["decrypt"]);
  const decrypted=await crypto.subtle.decrypt({name:"AES-GCM",iv},key,data);
  return decrypted;
}
function validProject(project) {
  return project && typeof project==="object" && !Array.isArray(project) && hasOnlyKeys(project,PROJECT_KEYS) && project.version===1 && (project.gameTitle===undefined || typeof project.gameTitle==="string" && project.gameTitle.length<=80) &&
    (project.extras===undefined || validExtras(project.extras)) &&
    Array.isArray(project.deck) && project.deck.length===8 &&
    project.deck.every((group,i) => group && typeof group==="object" && hasOnlyKeys(group,GROUP_KEYS) && group.value===8-i && [group.type,group.title,group.research,group.description].every(v=>typeof v==="string" && v.length<=200) && (group.ruleSnippet===undefined || typeof group.ruleSnippet==="string" && group.ruleSnippet.length<=500) && (group.referenceDescription===undefined || typeof group.referenceDescription==="string" && group.referenceDescription.length<=500) && (group.flavorText===undefined || typeof group.flavorText==="string" && group.flavorText.length<=500) &&
      /^#[0-9a-f]{6}$/i.test(group.color) &&
      (group.frameLayout===undefined || ["auto","type","name"].includes(group.frameLayout)) &&
      (group.descriptionFontSize===undefined || Number.isFinite(group.descriptionFontSize) && group.descriptionFontSize>=12 && group.descriptionFontSize<=48) &&
      (group.frameArtwork===undefined || isFrameUpload(group.frameArtwork)) &&

      Array.isArray(group.cards) && group.cards.length===initial[i][4].length &&
      group.cards.every(card=>card && typeof card==="object" && hasOnlyKeys(card,CARD_KEYS) && typeof card.name==="string" && card.name.length<=40 && typeof card.photo==="string" &&
        (!card.photo || isDefaultPhoto(card.photo) || /^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(card.photo)) &&
        Number.isFinite(card.x) && Number.isFinite(card.y) && card.zoom>=photoZoomRange.min && card.zoom<=photoZoomRange.max)) &&
    (project.story===undefined || project.story===null || Array.isArray(project.story) && project.story.length===8 &&
      project.story.every(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(text=>typeof text==="string" && text.length<=200)));
}
function validExtras(items) {
  return Array.isArray(items) && items.length===extraDefaults.length && items.every((extra,index)=> extra && typeof extra==="object" && hasOnlyKeys(extra,EXTRA_KEYS) &&
    (extra?.label===extraDefaults[index].label || index===1 && extra?.label==="Free-form card") &&
    (extra.color===undefined || /^#[0-9a-f]{6}$/i.test(extra.color)) &&
    (extra.boxColor===undefined || /^#[0-9a-f]{6}$/i.test(extra.boxColor)) &&
    (extra.borderColor===undefined || /^#[0-9a-f]{6}$/i.test(extra.borderColor)) &&
    (extra.holly===undefined || typeof extra.holly==="boolean") &&
    (extra.titleHeight===undefined || Number.isFinite(extra.titleHeight) && extra.titleHeight>=titleBoxHeightRange.min && extra.titleHeight<=titleBoxHeightRange.max) &&
    (extra.footerHeight===undefined || Number.isFinite(extra.footerHeight) && extra.footerHeight>=footerBoxHeightRange.min && extra.footerHeight<=footerBoxHeightRange.max) &&
    (extra.titleFontSize===undefined || Number.isFinite(extra.titleFontSize) && extra.titleFontSize>=titleFontSizeRange.min && extra.titleFontSize<=titleFontSizeRange.max) &&
    (extra.headingFontSize===undefined || Number.isFinite(extra.headingFontSize) && extra.headingFontSize>=merryHeadingFontRange.min && extra.headingFontSize<=merryHeadingFontRange.max) &&
    (extra.footerFontSize===undefined || Number.isFinite(extra.footerFontSize) && extra.footerFontSize>=merryFooterFontRange.min && extra.footerFontSize<=merryFooterFontRange.max) &&
    [extra.heading,extra.footer].every(text=>typeof text==="string" && text.length<=90) &&
    typeof extra.photo==="string" && (extra.photo===extraDefaults[index].photo ||
      index===1 && extra.photo===titleArtwork ||
      /^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(extra.photo)));
}
function timestamp() {
  const now=new Date();
  const pad=n=>String(n).padStart(2,"0");
  return now.getFullYear()+"-"+pad(now.getMonth()+1)+"-"+pad(now.getDate())+"_"+pad(now.getHours())+"-"+pad(now.getMinutes());
}
function zipFiles(files) {
  // files: [{name, blob}] — stored as standard ZIP entries.
  const local=[], directory=[];
  const encoder=new TextEncoder();
  let offset=0, directorySize=0;
  return (async () => {
    for(const {name,blob} of files) {
      const bytes=new Uint8Array(await blob.arrayBuffer());
      const filename=encoder.encode(name);
      let crc=0xffffffff;
      for(const byte of bytes) crc=(crc>>>8)^crcTable[(crc^byte)&255];
      crc=(crc^0xffffffff)>>>0;
      const header=new DataView(new ArrayBuffer(30));
      header.setUint32(0,0x04034b50,true);
      header.setUint16(4,20,true);
      header.setUint16(12,33,true);
      header.setUint32(14,crc,true);
      header.setUint32(18,bytes.length,true);
      header.setUint32(22,bytes.length,true);
      header.setUint16(26,filename.length,true);
      const record=new DataView(new ArrayBuffer(46));
      record.setUint32(0,0x02014b50,true);
      record.setUint16(4,20,true);
      new Uint8Array(record.buffer,6,26).set(new Uint8Array(header.buffer,4,26));
      record.setUint32(42,offset,true);
      local.push(header.buffer,filename,bytes.buffer);
      directory.push(record.buffer,filename);
      offset+=30+filename.length+bytes.length;
      directorySize+=46+filename.length;
    }
    const end=new DataView(new ArrayBuffer(22));
    end.setUint32(0,0x06054b50,true);
    end.setUint16(8,files.length,true);
    end.setUint16(10,files.length,true);
    end.setUint32(12,directorySize,true);
    end.setUint32(16,offset,true);
    return new Blob([...local,...directory,end.buffer],{type:"application/zip"});
  })();
}
async function deriveKey(password,salt) {
  const enc=new TextEncoder();
  const keyMaterial=await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:100000,hash:"SHA-256"},keyMaterial,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
byId("backup").onclick=async () => {
  try {
  const includePhotos=byId("backupIncludePhotos").checked;
  const backupDeck=includePhotos ? deck : deck.map(group=>({...group,cards:group.cards.map(card=>({...card,photo:""}))}));
  const backupExtras=includePhotos ? extras : extras.map(extra=>({...extra,photo:extraDefaults[extra.label?extraDefaults.findIndex(e=>e.label===extra.label):-1]?.photo||""}));
  const project={version:1,deck:backupDeck,gameTitle,extras:backupExtras};
  const files=[{name:"project.json", blob:new Blob([JSON.stringify(project)],{type:"application/json"})}];
  const entries=deck.flatMap(group=>group.cards.map(card=>({group,card})));
  entries.push(...extras.map((extra,index)=> (index<2 || (index>=4 && index<=5)) ? null : ({extra:index>=2 && index<=3 ? extras[2] : extra,extraIndex:index})).filter(Boolean));
  for(let start=0;start<entries.length;start+=6) {
    const label="letters-"+(1+start/6);
    const canvas=await renderSheet(entries.slice(start,start+6),3000);
    const blob=await sheetJpeg(canvas);
    files.push({name:label+".jpeg", blob});
  }
  let outBlob=await zipFiles(files);
  let filename="letters-roxie-backup_"+timestamp()+"_"+Math.floor(Math.random()*100000)+".zip";
  if(byId("backupEncrypt").checked) {
    const password=prompt("Enter a password to encrypt the backup:");
    if(!password){status("Backup cancelled.");return;}
    const salt=crypto.getRandomValues(new Uint8Array(16));
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const key=await deriveKey(password,salt);
    const encrypted=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,await outBlob.arrayBuffer());
    const packed=new Uint8Array(salt.length+iv.length+encrypted.byteLength);
    packed.set(salt,0);packed.set(iv,salt.length);packed.set(new Uint8Array(encrypted),salt.length+iv.length);
    outBlob=new Blob([packed],{type:"application/octet-stream"});
    filename=filename.replace(".zip",".enc");
  }
  download(outBlob,filename);
  status("Backup downloaded.");
  } catch(error) { status(error.message || "Backup failed."); }
};
byId("restore").onchange=async event => {
  const file=event.target.files[0];
  if(!file) return;
  try {
    let buffer=await file.arrayBuffer();
    const name=file.name.toLowerCase();
    if(name.endsWith(".enc")) buffer=await decryptBackup(buffer);
    let project;
    if(name.endsWith(".zip") || name.endsWith(".enc")) {
      const entries=unzipStored(buffer);
      const entry=entries.get("project.json");
      if(!entry) throw new Error("Backup has no project.json.");
      project=JSON.parse(new TextDecoder().decode(entry));
    } else {
      project=JSON.parse(new TextDecoder().decode(buffer));
    }
    if(!validProject(project)) throw new Error("Choose a valid Mayfield Hall backup.");
    const manifest={version:project.version,counts:project.deck.map(group=>group.cards.length)};
    const check=await fetch("/api/project",{
      method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(manifest),
      signal:AbortSignal.timeout(3000)
    }).catch(()=>null);
    if(check?.status===422) throw new Error("This backup does not match the deployed deck format.");
    if (!confirm("Replace this browser’s deck with this backup?")) return;
    clearTimeout(pendingSave);
    const restoredExtras=migrateExtras(project.extras??extraDefaults.map(extra=>({...extra})));
    normalizeDeckRules(project.deck);
    await transact("readwrite",store=>store.put({deck:project.deck,gameTitle:project.gameTitle??"",extras:restoredExtras},"deck"));
    deck=project.deck; updateDefaultTypeSpelling(deck); updateDefaultAbilityText(deck);
    extras=restoredExtras; gameTitle=project.gameTitle??""; byId("gameTitle").value=gameTitle; updateTitle();
    photos.clear();
    await loadUploadedFrames();
    await show(active); status("Project restored.");
  } catch(error) { status(error.message); }
  finally { event.target.value=""; }
};
async function show(tab) {
  active=tab;
  for(const name of ["deck","extras","print","guide"]) byId(name).hidden=name!==tab;
  document.querySelectorAll("[data-tab]").forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.tab===tab)));
  if(tab==="deck") renderEditor();
  if(tab==="extras") renderExtras();
  if(tab==="print") await renderExports();
  if(tab==="guide") await renderGuide();
}
byId("printGuide").onclick=async () => { await renderGuide(); window.print(); };
byId("saveGuidePdf").onclick=async () => { await renderGuide(); window.print(); };
byId("saveGuideBmp").onclick=async () => {
  await renderGuide();
  const sheet=byId("guideSheet");
  const canvas=node("canvas");
  canvas.width=3000; canvas.height=Math.round(3000*215.9/279.4);
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="#fff"; ctx.fillRect(0,0,canvas.width,canvas.height);
  // Render guide pages into canvas using guidePreview
  const preview=byId("guidePreview");
  const canvases=[...preview.querySelectorAll("canvas")];
  const perW=canvas.width/4, perH=canvas.height/2;
  canvases.forEach((c,i)=>{
    const col=i%4, row=Math.floor(i/4);
    ctx.drawImage(c, col*perW, row*perH, perW, perH);
  });
  // Overlay guide sheet panels
  const panels=[...sheet.querySelectorAll(".guidePage")];
  panels.forEach((p,i)=>{
    const col=i%4, row=Math.floor(i/4);
    ctx.fillStyle="rgba(0,0,0,0.05)";
    ctx.fillRect(col*perW,row*perH,perW,perH);
  });
  download(encodeBmp(canvas),"mayfield-guide.bmp");
};
async function initialize() {
  const assets = Promise.allSettled([
    ...(document.fonts ? [
      document.fonts.load('700 50px "Card Display"'),
      document.fonts.load('400 34px "Card Text"')
    ] : []),
    loadPhoto({photo:"templates/christmas-frame.png"}).then(image=>{christmasFrame=image;}).catch(()=>{
      status("The Christmas frame could not load. The editor is using its fallback.");
    }),
    loadPhoto({photo:"templates/christmas-frame-name-only.png"}).then(image=>{noTypeFrame=image;}).catch(()=>{
      status("The name-only frame could not load. The standard frame will be used.");
    }),
    loadPhoto({photo:"templates/christmas-frame-landscape.png"}).then(image=>{landscapeHollyFrame=image;}).catch(()=>{
      status("The landscape holly frame could not load.");
    }),
    loadPhoto({photo:"templates/christmas-frame-back.png"}).then(image=>{merryBackFrame=image;}).catch(()=>{
      status("The Merry Christmas card back could not load.");
    })
  ]);
  const saved=await transact("readonly",store=>store.get("deck")).catch(()=>{
    status("Browser storage is unavailable. Use project backups to keep edits.");
    return null;
  });
  let migratedDefaults=false;
  if(!saved) await loadPublishedDefaults();
  else {
    if(Array.isArray(saved)) deck=saved;
    else {
      ({deck,gameTitle}=saved);
      gameTitle=applyDefaultGameTitle(gameTitle);
      if(validExtras(saved.extras)) extras=migrateExtras(saved.extras);
    }
    migratedDefaults=deck.some(group=>
      (group.value===1 && (group.type==="Past times" || group.type==="Past Times")) ||
      (group.value===8 && group.cards.some(card=>card.name==="Roxy")) ||
      previousDefaultAbilities[group.value]?.includes(group.description)
    );
    updateDefaultTypeSpelling(deck);
    updateDefaultAbilityText(deck);
  }
  gameTitle=applyDefaultGameTitle(gameTitle);
  for (const group of deck) group.cards.forEach((card,index) => {
    if (!card.photo) card.photo=defaultPhoto(group.value,index);
  });
  normalizeDeckRules(deck);
  byId("gameTitle").value=gameTitle;
  updateTitle();
  if(saved && (migratedDefaults || (!Array.isArray(saved) && saved.gameTitle!==gameTitle))) await saveProject();
  await Promise.all([assets,loadUploadedFrames()]);
  const selectLinkedTemplate=()=>{
    const index=deck.findIndex(group=>location.hash==="#template-"+group.value);
    if(index<0)return false;
    selected=index;
    return true;
  };
  const openTemplate=()=>{
    if(selectLinkedTemplate())show("deck").catch(error=>status(error.message));
  };
  byId("research").replaceChildren(...deck.map(group=>{
    const row=node("p",group.value+" · ");
    group.research.split(/\s+\/\s+/).forEach((label,index)=>{
      if(index)row.append(" / ");
      const link=node("a",label);
      link.href="#template-"+group.value;
      link.title="Open template "+group.value;
      link.onclick=event=>{
        if(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if(location.hash!==link.hash) history.pushState(null,"",link.hash);
        openTemplate();
      };
      row.append(link);
    });
    return row;
  }));
  window.addEventListener("hashchange",openTemplate);
  selectLinkedTemplate();
  document.querySelectorAll("[data-tab]").forEach(button=>button.onclick=()=>show(button.dataset.tab).catch(error=>status(error.message)));
  await show("deck");
}
async function start() {
  try { await initialize(); }
  catch(error) { status(error?.message || "The deck editor could not load."); }
  finally { document.querySelector("main").setAttribute("aria-busy","false"); }
}
start();
