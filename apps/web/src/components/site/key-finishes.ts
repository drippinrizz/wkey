type Detail = 'plain' | 'rim' | 'glass' | 'grid' | 'contour' | 'dots' | 'stripe';
export interface KeyFinish {
  name:string; colors:[string,string,string]; ink:string; side:[number,number,number];
  depth:number; deck:number; radius:number; detail:Detail;
}
export const keyFinishes:KeyFinish[]=[
  {name:'Classic PBT',colors:['#e8e5da','#f2efe6','#fffdf7'],ink:'#22221d',side:[45,16,81],depth:16,deck:.76,radius:11.5,detail:'plain'},
  {name:'Liquid Chrome',colors:['#344444','#f4ffff','#75848c'],ink:'#111a20',side:[181,8,56],depth:13,deck:.78,radius:15,detail:'rim'},
  {name:'Acid Glass',colors:['#4c8153','#ceff62','#f2ffb3'],ink:'#26462b',side:[90,59,55],depth:18,deck:.74,radius:13,detail:'glass'},
  {name:'Blackout',colors:['#141817','#252825','#393b37'],ink:'#b9c3b4',side:[105,4,19],depth:12,deck:.82,radius:7,detail:'plain'},
  {name:'Hologram',colors:['#aaa2d4','#c9f3e0','#f6c6dc'],ink:'#35493e',side:[229,25,68],depth:14,deck:.82,radius:13,detail:'contour'},
  {name:'Cobalt Grid',colors:['#1134a5','#3557e6','#587cf7'],ink:'#f4efd9',side:[226,68,39],depth:19,deck:.74,radius:8,detail:'grid'},
  {name:'Amber Resin',colors:['#ad4f12','#ffc24d','#ffe49b'],ink:'#512e1a',side:[32,78,49],depth:21,deck:.74,radius:18,detail:'glass'},
  {name:'Porcelain',colors:['#e1e4e7','#fdfaf1','#cdd8e1'],ink:'#3e5688',side:[217,15,83],depth:11,deck:.84,radius:19,detail:'rim'},
  {name:'Carbon Dot',colors:['#1a211f','#343d35','#545b53'],ink:'#c7ff4a',side:[136,9,24],depth:15,deck:.83,radius:8,detail:'dots'},
  {name:'Bubblegum',colors:['#ca699b','#ffadd9','#fcd7e4'],ink:'#572c52',side:[329,51,62],depth:19,deck:.72,radius:20,detail:'plain'},
  {name:'Glacier',colors:['#7cb0ca','#c6e9f7','#eefcff'],ink:'#1d5671',side:[199,44,68],depth:12,deck:.86,radius:12,detail:'glass'},
  {name:'Rally Red',colors:['#a61e24','#ed4c40','#ff6b54'],ink:'#fff9dc',side:[4,62,48],depth:18,deck:.77,radius:6,detail:'stripe'},
  {name:'Ultraviolet',colors:['#4e2e8e','#946dd0','#c9a4f1'],ink:'#f4f2b7',side:[265,42,48],depth:17,deck:.77,radius:12,detail:'contour'},
  {name:'Brushed Alloy',colors:['#626a65','#d2d6c9','#858c84'],ink:'#222b26',side:[100,5,55],depth:10,deck:.87,radius:7,detail:'stripe'},
  {name:'Terminal',colors:['#123431','#1c5144','#316951'],ink:'#cbff7a',side:[157,39,27],depth:19,deck:.73,radius:7,detail:'grid'},
  {name:'Peach Soda',colors:['#e29571','#ffd0ad','#fff0cc'],ink:'#7b4839',side:[25,59,69],depth:12,deck:.82,radius:19,detail:'dots'},
];
