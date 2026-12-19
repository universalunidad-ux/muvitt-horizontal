// node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";

const root=new URL("../",import.meta.url);
const html=readFileSync(new URL("index.html",root),"utf8");
const MV=new Function(html.match(/<script id="mv-logic">([\s\S]*?)<\/script>/)[1]+"return MV")();
const cards=[...html.matchAll(/<article [^>]*data-model="([^"]+)"[\s\S]*?<\/article>/g)].map(([card,model],i)=>{
 const values=[...card.matchAll(/<dd>([\s\S]*?)<\/dd>/g)].map(m=>m[1].trim());
 return {card,model,values,...MV.row(values,i)};
});
const fake=(...list)=>list.map((v,i)=>MV.row(v,i));
const ids=list=>list.map(r=>r.i);

test("37 unique models, six specs each, every numeric value parses",()=>{
 assert.equal(cards.length,37);
 assert.equal(new Set(cards.map(c=>c.model)).size,37);
 for(const c of cards){
  assert.equal(c.values.length,6,c.model);
  for(const k of [0,1,2,3,5])assert.ok(Number.isFinite(c.nums[k]),`${c.model} spec ${k}: ${c.values[k]}`);
  assert.ok(c.battery,c.model);
 }
});
test("local image references exist",()=>{
 const refs=[...html.matchAll(/(?:src|href)="(assets\/[^"]+)"|(assets\/(?:480|960)-[\w-]+\.webp)/g)].map(m=>m[1]||m[2]);
 assert.ok(refs.length>60);
 for(const r of refs)assert.ok(existsSync(new URL(r,root)),r);
});
test("units",()=>{
 assert.equal(MV.numberFrom("1 Ton.",1),1000);
 assert.equal(MV.numberFrom("350 kg",1),350);
 assert.equal(MV.numberFrom("1,5 kW",3),1500);
 assert.equal(MV.numberFrom("500 W",3),500);
 assert.equal(MV.numberFrom("30 km",0),30);
 assert.equal(MV.numberFrom("32 km/h",2),32);
 assert.equal(MV.numberFrom("3-4 h",5),4);
 assert.equal(MV.numberFrom("7.5 h",5),7.5);
});
test("missing and unparseable data is null and sorts last, both directions",()=>{
 for(const t of ["","N/D","500","32 km/h"])assert.equal(MV.numberFrom(t,0),null,t);
 const r=fake(["N/D","","","","","N/D"],["10 km","","","","","9 h"],["20 km","","","","","3 h"]);
 assert.deepEqual(ids(MV.select(r,[0],"")),[2,1,0]);
 assert.deepEqual(ids(MV.select(r,[5],"")),[2,1,0]);
});
test("priority order is preserved and ties are deterministic",()=>{
 const r=fake(["50 km","100 kg"],["60 km","100 kg"],["50 km","200 kg"],["50 km","100 kg"]);
 assert.deepEqual(ids(MV.select(r,[0,1],"")),[1,2,0,3]);
 assert.deepEqual(ids(MV.select(r,[1,0],"")),[2,1,0,3]);
 assert.deepEqual(ids(MV.select([...r].reverse(),[0,1],"")),[1,2,0,3]);
});
test("battery is a category filter: voltage ignored, nothing invented",()=>{
 assert.equal(MV.batteryType("Li-Ion 60V"),"Ion de litio");
 assert.equal(MV.batteryType("Ion litio"),"Ion de litio");
 assert.equal(MV.batteryType("Litio"),"Litio");
 assert.equal(MV.batteryType("Li-NMC 72V"),"Li-NMC");
 const only=MV.select(cards,[],"LFP");
 assert.deepEqual(only.map(c=>c.model),["F110B","GT80"]);
 assert.equal(MV.select(cards,[4],"").length,37);
 assert.deepEqual(ids(MV.select(cards,[4],"")),ids(cards));
});
test("reset restores catalog order and summary text",()=>{
 MV.select(cards,[0,3],"Grafeno");
 assert.deepEqual(ids(MV.select(cards,[],"")),ids(cards));
 assert.equal(MV.summary([],""),"");
 assert.equal(MV.summary([0],""),"Autonomía");
 assert.equal(MV.summary([],"LFP"),"LFP");
 assert.equal(MV.summary([0],"LFP"),"2 filtros");
 assert.equal(MV.summary([0,1,2],""),"3 filtros");
});
test("swipe: reader's up is next",()=>{
 assert.equal(MV.swipeDirection(80,5),1);   // rotated reader, finger up = screen right
 assert.equal(MV.swipeDirection(-80,5),-1);
 assert.equal(MV.swipeDirection(5,-80),1);  // phone held upright, finger up
 assert.equal(MV.swipeDirection(5,80),-1);
 assert.equal(MV.swipeDirection(10,10),0);
});
