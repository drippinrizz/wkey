import { describe, expect, it } from 'vitest';
import { createCornerPlanner, homeForGameplay, type HudRegion } from '@/lib/buddy/placement';
import { CamInput } from '@/lib/buddy/signals';
import { placeSpeech } from '@/lib/buddy/speech-placement';

const map:HudRegion={x:.04,y:.82,w:.12,h:.12};
const ammo:HudRegion={...map,x:.82};
describe('HUD placement',()=>{
  it('accepts located observations from both CAM formats and explicit clears',()=>{
    const observation={kind:'screen',start:9,end:10,action:3,text:'Round ends',hud:[map]};
    expect(CamInput.parse({id:'full',observation}).observation).toEqual(observation);
    expect(CamInput.parse({id:'empty',hud:[]}).observation).toEqual({kind:'screen',action:0,hud:[]});
    expect(CamInput.safeParse({id:'missing'}).success).toBe(false);
    expect(CamInput.safeParse({id:'bad',hud:[{...map,y:.97}]}).success).toBe(false);
    expect(CamInput.safeParse({id:'many',hud:Array(13).fill(map)}).success).toBe(false);
  });
  it('keeps a quiet corner and moves away from occupied HUD elements',()=>{
    const planner=createCornerPlanner(homeForGameplay('right'));
    expect(planner.observe([ammo],0)).toBe('bottom-left');
    expect(planner.observe([map,ammo],1000)).toBe('top-left');
    expect(planner.observe([],5000)).toBe('top-left');
    expect(planner.observe([map,ammo],6000)).toBe('top-left');
  });
  it('requires repeat moderate evidence and ignores stale readings and jitter',()=>{
    const planner=createCornerPlanner();
    const moderate={...map,confidence:.59};
    expect(planner.observe([moderate],700)).toBe('bottom-left');
    expect(planner.observe([],800)).toBe('bottom-left');
    expect(planner.observe([moderate],900)).toBe('bottom-left');
    expect(planner.observe([moderate],1350)).toBe('bottom-right');
    expect(planner.observe([ammo],1400)).toBe('bottom-right');
    expect(planner.observe([ammo],800)).toBe('bottom-right');
    expect(planner.observe([ammo],5200)).toBe('bottom-left');
  });
  it('stays home when all corners are equally busy',()=>{
    const planner=createCornerPlanner('top-right');
    expect(planner.observe([map,ammo,{...map,y:.06},{...ammo,y:.06}],2500)).toBe('top-right');
  });
});
describe('attached speech',()=>{
  const pose=(x:number,y:number)=>({crown:{x,y},mouth:{x,y:y+40},base:{x,y:y+90}});
  it('clamps the panel but keeps its tail on the projected speaker',()=>{
    const a=placeSpeech(pose(33,358),640,720,310,62);
    expect(a).toMatchObject({side:'above',left:6});
    expect(a.left+a.tailX).toBe(33);
    expect(a.top+62+14).toBe(358);
    const b=placeSpeech(pose(608,55),640,720,310,62);
    expect(b.side).toBe('below');
    expect(b.left+b.tailX).toBe(608);
    expect(b.top).toBe(55+90+14);
  });
});
