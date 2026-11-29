import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BUDDY_ACCESSORIES, BUDDY_BODIES, BUDDY_MOODS, BuddyConfig } from '@/lib/buddy/schema';
import { acceptsCue, cameraCue, CamInput, noticeCue } from '@/lib/buddy/signals';
import { parseTwitchNotice } from '@/lib/buddy/twitch';
import { parseSourcePointer, pointerInCanvas } from '@/lib/buddy/pointer';
import { typedJawOpening } from '@/lib/buddy/articulation';
import { createGelFlow } from '@/lib/buddy/gel-flow';

const dir = resolve('apps/web/public/buddies');
describe('shipped rigs', () => {
  for (const entry of BUDDY_BODIES) it(entry.value+' is interchangeable on the stage', () => {
    const manifest = JSON.parse(readFileSync(resolve(dir,entry.manifest),'utf8'));
    const file = readFileSync(resolve(dir,manifest.asset));
    const poster = readFileSync(resolve(dir,entry.poster));
    expect(poster.toString('ascii',8,12)).toBe('WEBP');
    expect(file.toString('ascii',0,4)).toBe('glTF');
    const gltf = JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12)));
    const node = (name: string) => gltf.nodes.findIndex((n:{name:string})=>n.name===name);
    expect(gltf.buffers.every((b:{uri?:string})=>!b.uri)).toBe(true);
    expect(manifest.version).toBe(1);
    expect(gltf.skins.length).toBeGreaterThan(0);
    for (const mood of BUDDY_MOODS) {
      const clip = gltf.animations.find((a:{name:string})=>a.name===manifest.clips[mood].name);
      expect(clip.samplers.some((s:{output:number})=>gltf.accessors[s.output].count > 2)).toBe(true);
    }
    for (const name of [manifest.face.aim,manifest.face.mouth,...manifest.face.lids,...manifest.face.irises]) {
      expect(node(name)).toBeGreaterThanOrEqual(0);
    }
    for (const name of Object.values(manifest.colors)) expect(gltf.materials.map((m:{name:string})=>m.name)).toContain(name);
    for (const spring of manifest.springs ?? []) expect(node(spring.node)).toBeGreaterThanOrEqual(0);
    if (manifest.gel) {
      const wet = gltf.materials.find((m:{name:string})=>m.name===manifest.gel.surface);
      expect(wet.pbrMetallicRoughness.baseColorTexture.index).toBeGreaterThanOrEqual(0);
    }
    for (const {value} of BUDDY_ACCESSORIES.filter(a=>a.value!=='none')) {
      const slot=manifest.accessories[value];
      expect(gltf.nodes[node(slot.anchor)].children).toContain(node(slot.node));
    }
    for (const body of entry.aliases) expect(BuddyConfig.parse({look:{body}}).look.body).toBe(entry.value);
  });
});

describe('live signal contract', () => {
  it('transfers gel between lobes, reaches both walls and releases without losing material', () => {
    const body = createGelFlow();
    const advance = (pointer?: { u: number; v: number }) => {
      for (let n=0; n<180; n++) {
        body.step(1/60, .36, false, { halfWidth:2.84, halfHeight:3.2, roaming:true, sleeping:false, pointer }, 6.8);
      }
      expect(body.depth.reduce((a,b)=>a+b,0)).toBeCloseTo(body.depth.length,4);
      expect(Math.min(...body.depth)).toBeGreaterThan(0);
    };
    advance();
    expect(Math.max(...body.depth)-Math.min(...body.depth)).toBeGreaterThan(.1);
    advance({ u:1.2, v:.5 });
    expect(body.center.x).toBeGreaterThan(1.5);
    advance({ u:-.2, v:.5 });
    expect(body.center.x).toBeLessThan(-1.5);
    advance();
    expect(body.center.x).toBeGreaterThan(-1.2);
  });
  it('maps a viewport pointer onto an inset or resized liquid stage, including its outside edges', () => {
    const area = { left: 200, top: 100, width: 400, height: 200 };
    expect(pointerInCanvas({ u:.4, v:.4 }, area, 1000, 500)).toEqual({ u:.5, v:.5 });
    expect(pointerInCanvas({ u:0, v:1 }, area, 1000, 500)).toEqual({ u:-.5, v:2 });
    expect(pointerInCanvas(undefined, area, 1000, 500)).toBeUndefined();
  });
  it('closes the jaw on bilabial consonants and opens it on vowels during typing', () => {
    expect(typedJawOpening('Pop!', 1)).toBe(0);
    expect(typedJawOpening('Pop!', 2)).toBe(1);
    expect(typedJawOpening('Pop!', 3)).toBe(0);
    expect(typedJawOpening('Pop!', 4)).toBe(0);
  });
  it('accepts finite OBS cursor coordinates outside the source viewport and releases inactive pointers', () => {
    expect(parseSourcePointer({u:-2.5,v:1.7})).toEqual({u:-2.5,v:1.7});
    for (const value of [null,{}, {u:0,v:Infinity},{u:'1',v:1},{active:false,u:0,v:0}]) {
      expect(parseSourcePointer(value)).toBeUndefined();
    }
  });
  it('accepts native screen observations and bounds the action scale', () => {
    const observation = {kind:'screen',start:12,end:18,action:3,text:'Round won',game:'Valorant'};
    expect(CamInput.safeParse({id:'session:2',observation}).success).toBe(true);
    expect(CamInput.parse({id:'cpu:42',action:2})).toEqual({id:'cpu:42',observation:{kind:'screen',action:2}});
    expect(CamInput.safeParse({id:'session:2',observation:{...observation,action:4}}).success).toBe(false);
    expect(cameraCue(0)).toBeNull();
  });
  it('keeps a decisive CAM moment through chat bursts, then admits the next cue', () => {
    const strong = cameraCue(3)!;
    const active = {...strong,until:2000};
    expect(acceptsCue(active,noticeCue('raid'),1000)).toBe(false);
    expect(acceptsCue(active,strong,1000)).toBe(false);
    expect(acceptsCue(active,noticeCue('raid'),2001)).toBe(true);
    expect(acceptsCue({...noticeCue('sub'),until:2000},strong,1000)).toBe(true);
  });
  it('recognizes IRC notices even when the event has no message text', () => {
    expect(parseTwitchNotice('@id=abc;msg-id=raid :tmi.twitch.tv USERNOTICE #chan')).toEqual({event:'raid',id:'abc'});
    expect(parseTwitchNotice('@bits=20;id=def :a!a@tmi PRIVMSG #chan :cheer20')).toEqual({event:'bits',id:'def'});
    expect(parseTwitchNotice('@id=xyz :a!a@tmi PRIVMSG #chan :raid')).toBeNull();
  });
});
