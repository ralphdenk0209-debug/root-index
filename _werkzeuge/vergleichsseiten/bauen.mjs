// Vergleichsseiten (Ralph 01.12.2026 „Ja, ausrollen“). Schreibt nach /vergleich/. Aufruf: node _werkzeuge/vergleichsseiten/bauen.mjs [--zutaten-uebernehmen]
// Laeuft seit 01.12.2026 im Nachtlauf (Ralph „Ja, nachts“). Passt ein Text nicht mehr zu den Daten (pruef in texte.mjs, Zutatenliste
// anders als in zutaten-stand.json, Wert fehlt, Score unvollstaendig), bleibt die alte Seite stehen. Ende: 0 = ok, 3 = Meldung, 1 = nichts gebaut.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs"; import { dirname, join } from "node:path"; import { fileURLToPath } from "node:url";
import seiten from "./texte.mjs";
const HIER=dirname(fileURLToPath(import.meta.url)), WEB=join(HIER,"../.."), ZIEL=join(WEB,"vergleich"), D="https://root-index.de"; mkdirSync(ZIEL,{recursive:true});
// Quelle im Stamm ungenau: Zutatenliste am Etikettfoto vom 28.10.2026 bestätigt (Zutaten_Rohtext)
const QUELLE={P093:"Etikettfoto (28.10.2026)",P73596:"Herstellerseite und Etikettfoto"};
const app=readFileSync(join(WEB,"app.js"),"utf8"), U=app.match(/SUPABASE_URL\s*=\s*"([^"]+)"/)[1], K=app.match(/SUPABASE_KEY\s*=\s*"([^"]+)"/)[1];
const ids=[...new Set(seiten.flatMap(s=>[s.a[0],s.b[0]]))];
const F="id,name,marke,kategorie,clean_score,score_vollstaendig,zutaten,p_zutaten,p_zusatzstoffe,p_nova,p_naehrwert,m_kcal,m_protein,m_fett,m_ges_fett,m_kh,m_zucker,m_ballast,m_salz,mengen_einheit,quelle,verifiziert_am";
let roh;
if(process.env.VS_DATEN) roh=JSON.parse(readFileSync(process.env.VS_DATEN,"utf8")); // nur zum Testen
else for(let v=1;;v++){ try{ const r=await fetch(`${U}/rest/v1/v_web_produkte?select=${F}&id=in.(${ids})`,{headers:{apikey:K},signal:AbortSignal.timeout(60000)}); if(!r.ok) throw new Error(await r.text()); roh=await r.json(); break; }
 catch(e){ if(v>=3){ console.log("Vergleichsseiten: Datenabruf fehlgeschlagen: "+e.message); process.exit(1); } await new Promise(x=>setTimeout(x,v*15000)); } }
const ST=join(HIER,"zutaten-stand.json"), zutListe=p=>(p.zutaten||[]).map(q=>q.name).join(" | ");
const neuStand=process.argv.includes("--zutaten-uebernehmen");
if(neuStand) writeFileSync(ST,JSON.stringify(Object.fromEntries(roh.slice().sort((x,y)=>x.id<y.id?-1:1).map(p=>[p.id,zutListe(p)])),null,1)+"\n");
const zstand=JSON.parse(readFileSync(ST,"utf8"));
const P=new Map(roh.map(p=>[p.id,p]));
const css=readFileSync(join(WEB,"produkt/index.html"),"utf8").match(/stil\.css\?v=[a-z0-9]+/)[0];
const esc=s=>String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
const z=v=>String(Math.round(Number(v)*1000)/1000).replace(".",","); const da=v=>v!==null&&v!==undefined&&v!=="";
const felder=p=>({score:z(p.clean_score),basis:(p.mengen_einheit||"g").toLowerCase()==="ml"?"100 ml":"100 g",zut:z(p.p_zutaten),zus:z(p.p_zusatzstoffe),nova:z(p.p_nova),nw:z(Number(p.p_naehrwert)*2),nzut:String((p.zutaten||[]).length),
 ...Object.fromEntries(["m_kcal","m_protein","m_fett","m_ges_fett","m_kh","m_zucker","m_ballast","m_salz"].map(f=>[f,da(p[f])?(f==="m_kcal"?String(Math.round(p[f])):z(p[f])):null]))});
const datum=new Date().toLocaleDateString("de-DE",{timeZone:"Europe/Berlin"});
const ohneStand=h=>h.replace(/Stand der Werte: [\d.]+/,"");
const schreib=(f,h)=>{ const alt=existsSync(f)?readFileSync(f,"utf8"):null; if(alt!==null&&ohneStand(alt)===ohneStand(h)) return "gleich"; writeFileSync(f,h); return alt===null?"neu":"geaendert"; };
const bau=s=>{ const a=P.get(s.a[0]), b=P.get(s.b[0]);
 for(const [i,p] of [[s.a[0],a],[s.b[0],b]]){ if(!p) throw new Error("Produkt "+i+" hat keine Seite mehr"); if(zstand[i]!==zutListe(p)) throw new Error("Zutatenliste von "+i+" hat sich geaendert"); }
 for(const [i,d] of [s.a,s.b]){ const f=join(WEB,"produkt",d+".html"); if(!existsSync(f)||/<title>Weitergeleitet/.test(readFileSync(f,"utf8"))) throw new Error("Adresse von "+i+" hat sich geaendert"); }
 const N=p=>({score:+p.clean_score,zut:+p.p_zutaten,zus:+p.p_zusatzstoffe,nova:+p.p_nova,nw:Math.round(p.p_naehrwert*20)/10,nzut:(p.zutaten||[]).length,ml:(p.mengen_einheit||"g").toLowerCase()==="ml",...Object.fromEntries(["m_kcal","m_protein","m_fett","m_ges_fett","m_kh","m_zucker","m_ballast","m_salz"].map(f=>[f,da(p[f])?+p[f]:NaN]))});
 const na=N(a), nb=N(b), dd=Object.fromEntries(["zut","zus","nova","nw"].map(f=>[f,Math.round((na[f]-nb[f])*10)/10]));
 if(!s.pruef(na,nb,dd)) throw new Error("Text passt nicht mehr zu den Zahlen");
 const w={a:felder(a),b:felder(b)}, diff=String(Math.abs(a.clean_score-b.clean_score));
 for(const p of [a,b]) if(p.score_vollstaendig===false||!da(p.clean_score)) throw new Error("Score unvollständig "+p.id);
 const t=x=>{ if(/\d/.test(x.replace(/\{[^}]+\}/g,""))) throw new Error("Ziffer im Text: "+s.slug+": "+x);
  return x.replace(/\{(?:(a|b)\.)?(\w+)\}/g,(m,s1,f)=>{const v=s1?w[s1][f]:f==="diff"?diff:undefined; if(!da(v)) throw new Error("kein Wert "+m+" "+s.slug); return v;}); };
 const titel=s.titel, url=`${D}/vergleich/${s.slug}.html`, besch=t(s.kurz).slice(0,155).replace(/\s\S*$/,"")+" …";
 const n=p=>esc(p.name), zell=(l,x,y,e)=>`<tr><th scope="row">${l}</th><td>${da(x)?x+" "+e:"nicht angegeben"}</td><td>${da(y)?y+" "+e:"nicht angegeben"}</td></tr>`;
 const zt=p=>(p.zutaten||[]).map(q=>`<span>${q.rating!=null&&q.rating<=3?"<u>":""}${esc(q.name)}${q.rating!=null?`<sup>${q.rating}</sup>`:""}${q.rating!=null&&q.rating<=3?"</u>":""}</span>`).join(", ");
 const karte=(p,v,d)=>`<a class="vk" href="/produkt/${d}.html"><small>${esc(String(p.marke||"").split(",")[0])}</small><b>${n(p)}</b><strong>${v.score}<i>/100</i></strong></a>`;
 const ml=w.a.basis!==w.b.basis?`<p class="legende">Achtung: ${n(a)} ist je ${w.a.basis} angegeben, ${n(b)} je ${w.b.basis}.</p>`:"";
 const faq=s.faq.map(([q,x])=>[esc(q),t(x)]);
 const jsonld=[{"@context":"https://schema.org","@type":"BreadcrumbList",itemListElement:[{"@type":"ListItem",position:1,name:"Vergleiche",item:D+"/vergleich/"},{"@type":"ListItem",position:2,name:titel}]}];
 const html=`<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(titel)} Zutaten und Nährwerte im Vergleich | Root Index</title><meta name="description" content="${esc(besch)}"><link rel="canonical" href="${url}"><link rel="icon" href="/icon-192.png"><meta name="theme-color" content="#263e27"><script type="application/ld+json">${JSON.stringify(jsonld)}</script><link rel="stylesheet" href="/produkt/${css}"><style>.vks{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:18px 0}.vk{display:flex;flex-direction:column;border:2px solid rgba(124,255,155,.55);border-radius:18px;background:var(--panel);padding:14px;text-decoration:none;color:var(--cream)}.vk small{color:var(--mut);font-size:.72rem;text-transform:uppercase}.vk b{line-height:1.25;flex:1;overflow-wrap:anywhere}.vk strong{font-size:2rem;color:var(--acc)}.vk i{font-style:normal;font-size:.9rem;color:var(--mut)}table.vt{width:100%;table-layout:fixed;border-collapse:collapse;font-size:.92rem}table.vt thead th:first-child{width:38%}table.vt th{hyphens:auto}.quelle{overflow-wrap:anywhere}table.vt th,table.vt td{padding:7px 6px;border-bottom:1px solid var(--line);text-align:right;vertical-align:top;overflow-wrap:anywhere}table.vt th[scope=row]{text-align:left;color:var(--mut);font-weight:400}table.vt thead th{font-size:.8rem;text-align:right}.zt span{white-space:normal}</style></head><body>
<header class="kopf"><a class="logo" href="/"><img src="/logo-mark.png" alt="">Root Index<sup style="font-size:.55em">™</sup></a><div class="claim">Die Vorderseite verkauft.<br>Wir lesen die Rückseite.</div></header><main>
<nav class="krumen"><a href="/vergleich/">Vergleiche</a> › ${esc(s.thema)}</nav><h1>${esc(titel)}</h1><p class="einordnung">${t(s.kurz)}</p>
<div class="vks">${karte(a,w.a,s.a[1])}${karte(b,w.b,s.b[1])}</div>
<h2 class="vt">Woher kommt der Unterschied von ${diff} Punkten?</h2>${s.warum.map(x=>`<p class="vt" style="margin-bottom:10px">${t(x)}</p>`).join("")}
<span class="lab">Die vier Säulen</span><table class="vt"><thead><tr><th></th><th>${n(a)}</th><th>${n(b)}</th></tr></thead><tbody>${zell("Zutaten (bis 30)",w.a.zut,w.b.zut,"")}${zell("Zusatzstoffe (bis 15)",w.a.zus,w.b.zus,"")}${zell("Verarbeitung (bis 15)",w.a.nova,w.b.nova,"")}${zell("Nährwerte (bis 40)",w.a.nw,w.b.nw,"")}${zell("<b>Root Index</b>",w.a.score,w.b.score,"")}</tbody></table>
<span class="lab">Nährwerte</span><table class="vt"><thead><tr><th></th><th>${n(a)}<br>je ${w.a.basis}</th><th>${n(b)}<br>je ${w.b.basis}</th></tr></thead><tbody>${[["Energie","m_kcal","kcal"],["Fett","m_fett","g"],["davon gesättigt","m_ges_fett","g"],["Kohlenhydrate","m_kh","g"],["davon Zucker","m_zucker","g"],["Ballaststoffe","m_ballast","g"],["Eiweiß","m_protein","g"],["Salz","m_salz","g"]].map(([l,f,e])=>zell(l,w.a[f],w.b[f],e)).join("")}</tbody></table>${ml}
<span class="lab">Zutaten</span><p class="zt"><b>${n(a)}:</b> ${zt(a)}</p><p class="zt"><b>${n(b)}:</b> ${zt(b)}</p><div class="legende">Kleine Zahl = Note der Zutat von 0 bis 10 · <span style="color:var(--gelb)">Gelb</span> = Note 3 oder schlechter</div>
<h2 class="vt">Was passt zu dir?</h2><ul class="vt">${s.passt.map(x=>`<li>${t(x)}</li>`).join("")}</ul>
<h2 class="vt">Häufige Fragen</h2>${faq.map(([q,x])=>`<details class="vt" open><summary>${q}</summary><p>${x}</p></details>`).join("")}
<a class="appbtn" href="/?p=${a.id}">Selbst prüfen<span>kostenlos scannen und vergleichen</span></a>
<span class="lab">Weitere Vergleiche</span><div class="liste">${seiten.filter(o=>o!==s).slice(0,5).map(o=>`<a href="/vergleich/${o.slug}.html"><span>${esc(o.titel)}</span></a>`).join("")}</div>
<div class="quelle">So rechnen wir: <a href="/wie-root-index-bewertet.html">Wie Root Index bewertet</a>. Stand der Werte: ${datum}. Quellen: ${n(a)}: ${esc(QUELLE[a.id]||a.quelle)} · ${n(b)}: ${esc(QUELLE[b.id]||b.quelle)}. Rezepturen können sich ändern, maßgeblich ist das Etikett. Unabhängiger Vergleich ohne Bezahlung durch Hersteller. Markennamen gehören ihren Inhabern und dienen nur der Bezeichnung.</div>
<p class="fuss">Bewertet wird die Zusammensetzung, nicht die Werbung. Keine medizinische oder ernährungstherapeutische Beratung. · <a href="/">Zur App</a> · <a href="/produkt/">Produktverzeichnis</a></p></main></body></html>`;
 const was=schreib(join(ZIEL,s.slug+".html"),html); return [s.slug,a.clean_score,b.clean_score,html.replace(/<(script|style)[\s\S]*?<\/\1>|<[^>]+>/g," ").split(/\s+/).length,was]; };
const meldungen=[]; const erg=[];
for(const s of seiten){ try{ erg.push(bau(s)); }catch(e){ meldungen.push(`${s.slug}: ${e.message}`); } }
const zahl=k=>erg.filter(x=>x[4]===k).length;
console.log(`Vergleichsseiten: ${zahl("geaendert")} geaendert, ${zahl("neu")} neu, ${zahl("gleich")} gleich, ${meldungen.length} gemeldet (alte Seite bleibt)`);
for(const m of meldungen) console.log("  MELDUNG "+m);
const liste=seiten.map((s,i)=>`<a href="/vergleich/${s.slug}.html"><span>${esc(s.titel)}</span></a>`).join("");
schreib(join(ZIEL,"index.html"),`<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Produktvergleiche: Zutaten und Nährwerte | Root Index</title><meta name="description" content="Zwei ähnliche Lebensmittel im Vergleich: Zutaten, Zusatzstoffe, Verarbeitung und Nährwerte nach dem Root Index."><link rel="canonical" href="${D}/vergleich/"><link rel="icon" href="/icon-192.png"><meta name="theme-color" content="#263e27"><link rel="stylesheet" href="/produkt/${css}"></head><body><header class="kopf"><a class="logo" href="/"><img src="/logo-mark.png" alt="">Root Index<sup style="font-size:.55em">™</sup></a></header><main><h1>Vergleiche</h1><p class="zs">Zwei Produkte, eine Zutatenliste nach der anderen.</p><div class="liste">${liste}</div><p class="fuss">Bewertet wird die Zusammensetzung, nicht die Werbung. · <a href="/">Zur App</a> · <a href="/produkt/">Produktverzeichnis</a></p></main></body></html>`);
process.exit(meldungen.length?3:0);
