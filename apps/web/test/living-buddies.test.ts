import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BUDDY_ACCESSORIES, BUDDY_BODIES, BUDDY_MOODS, BuddyConfig } from '@/lib/buddy/schema';
import { acceptsCue, cameraCue, CamInput, noticeCue } from '@/lib/buddy/signals';
import { parseTwitchNotice } from '@/lib/buddy/twitch';
import { parseSourcePointer, pointerInCanvas } from '@/lib/buddy/pointer';
import { rendererRetryDelay, RENDERER_RETRY_MS } from '@/components/buddy/model-rig';
import { typedJawOpening } from '@/lib/buddy/articulation';
import { createGelFlow, type FlowBounds } from '@/lib/buddy/gel-flow';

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
      expect(wet.extensions.KHR_materials_transmission.transmissionFactor).toBeGreaterThan(.8);
      expect(wet.extensions.KHR_materials_ior.ior).toBeCloseTo(1.34);
    }
    if (entry.puppeteer) {
      const hand=gltf.nodes[node(manifest.puppeteer.node)];
      expect(hand.skin).toBeDefined();
      expect(gltf.skins[hand.skin].joints).toContain(node('UpperJaw'));
      expect(gltf.skins[hand.skin].joints).toContain(node('Mouth'));
    }
    for (const {value} of BUDDY_ACCESSORIES.filter(a=>a.value!=='none')) {
      const slot=manifest.accessories[value];
      expect(gltf.nodes[node(slot.anchor)].children).toContain(node(slot.node));
    }
    for (const body of entry.aliases) expect(BuddyConfig.parse({look:{body}}).look.body).toBe(entry.value);
  });
});

describe('live signal contract', () => {
  describe('the corner gel', () => {
    const bounds:FlowBounds={halfWidth:3.66,halfHeight:4.12,fullSource:true,sleeping:false,homeCorner:'bottom-left'};
    function advance(body:ReturnType<typeof createGelFlow>, seconds:number, changes:Partial<FlowBounds>={}) {
      for (let i=0;i<Math.round(seconds*60);i++) body.step(1/60,.36,false,{...bounds,...changes},6.8);
    }
    function height(body:ReturnType<typeof createGelFlow>) {
      const y=body.field.map(p=>p.y+p.w);
      return Math.max(...y)-Math.min(...y);
    }
    it('relocates without jumping, then remains close to each safe corner', () => {
      const body=createGelFlow();
      advance(body,2);
      for (const homeCorner of ['top-right','top-left','bottom-right','bottom-left'] as const) {
        const before=body.center.clone();
        advance(body,1/60,{homeCorner});
        expect(body.center.distanceTo(before)).toBeLessThan(.1);
        advance(body,6,{homeCorner});
        const u=.5+body.center.x/(2*bounds.halfWidth), v=.5-body.center.y/(2*bounds.halfHeight);
        expect(Math.abs(u-(homeCorner.endsWith('left')?.2:.8))).toBeLessThan(.035);
        expect(Math.abs(v-(homeCorner.startsWith('top')?.18:.82))).toBeLessThan(.035);
      }
    });
    it('ignores distant positions including points far outside the source', () => {
      const unattended=createGelFlow(), observed=createGelFlow();
      for (const pointer of [{u:.65,v:.28},{u:1.7,v:1.1},{u:-2,v:-.5}]) {
        advance(unattended,.8); advance(observed,.8,{pointer});
      }
      expect(observed.center).toEqual(unattended.center);
      expect(observed.field).toEqual(unattended.field);
    });
    it.each([-1,1])('ducks away from side %i, holds while hovered, and reforms on release', side => {
      const resting=createGelFlow(), ducking=createGelFlow();
      advance(resting,2); advance(ducking,2);
      const pointer={u:.5+(resting.center.x+side*.65)/(2*bounds.halfWidth),v:.5-resting.center.y/(2*bounds.halfHeight)};
      advance(ducking,.5,{pointer}); advance(resting,.5);
      expect((ducking.center.x-resting.center.x)*side).toBeLessThan(-.12);
      // it visibly ducks, but kindly: no crushing flat (Cam 2026-11-29)
      expect(height(ducking)).toBeLessThan(.92*height(resting));
      expect(height(ducking)).toBeGreaterThan(.72*height(resting));
      advance(ducking,2,{pointer}); advance(resting,2);
      expect((ducking.center.x-resting.center.x)*side).toBeLessThan(-.20);
      expect(ducking.depth.reduce((a,b)=>a+b,0)).toBeCloseTo(ducking.depth.length,4);
      advance(ducking,5); advance(resting,5);
      expect(ducking.center.distanceTo(resting.center)).toBeLessThan(.03);
      expect(Math.abs(height(ducking)-height(resting))).toBeLessThan(.03);
    });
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
  it('accepts the OBS payload when it arrives as a raw JSON string', () => {
    expect(parseSourcePointer('{"u":0.25,"v":0.75}')).toEqual({u:0.25,v:0.75});
    expect(parseSourcePointer('{"active":false,"u":0,"v":0}')).toBeUndefined();
    for (const value of ['', 'not json', '"0.5"', '{"u":1}']) {
      expect(parseSourcePointer(value)).toBeUndefined();
    }
  });
  it('backs the 3D renderer retries off and keeps retrying at the slowest pace', () => {
    expect(rendererRetryDelay(1)).toBe(RENDERER_RETRY_MS[0]);
    expect(rendererRetryDelay(2)).toBe(RENDERER_RETRY_MS[1]);
    expect(rendererRetryDelay(99)).toBe(RENDERER_RETRY_MS[RENDERER_RETRY_MS.length - 1]);
  });
  it('accepts native screen observations and bounds the action scale', () => {
    const observation = {kind:'screen',start:12,end:18,action:3,text:'Round won',game:'Valorant'};
    expect(CamInput.safeParse({id:'session:2',observation}).success).toBe(true);
    expect(CamInput.parse({id:'cpu:42',action:2})).toEqual({id:'cpu:42',observation:{kind:'screen',action:2}});
    expect(CamInput.safeParse({id:'session:2',observation:{...observation,action:4}}).success).toBe(false);
    expect(cameraCue(0)).toBeNull();
    expect(cameraCue(0, true)).toMatchObject({ gaze: 'gameplay', mood: 'idle', holdMs: 2400 });
    expect(cameraCue(3, true)).toEqual(cameraCue(3));
    const confirmed = CamInput.parse({ id:'cct-win', observation:{...observation,
      analysis:'cct-screen', outcome:{result:'win',scope:'match'}} }).observation;
    expect('outcome' in confirmed && confirmed.outcome && cameraCue(0, false, confirmed.outcome))
      .toMatchObject({mood:'hype', burst:'stars', priority:9});
    expect(cameraCue(3, false, {result:'loss',scope:'round'})).toMatchObject({mood:'sad'});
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
