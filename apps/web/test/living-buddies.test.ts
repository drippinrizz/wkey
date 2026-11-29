import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BUDDY_ACCESSORIES, BUDDY_BODIES, BUDDY_MOODS, BuddyConfig } from '@/lib/buddy/schema';
import { acceptsCue, cameraCue, CamInput, noticeCue } from '@/lib/buddy/signals';
import { parseTwitchNotice } from '@/lib/buddy/twitch';
import { parseSourcePointer } from '@/lib/buddy/pointer';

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
