"""Prepare the photographed material study as local surface maps, with separate movable ink."""
from pathlib import Path
import cv2
import numpy as np
from PIL import Image
P=Path(__file__).resolve().parent/'materials'
def bake():
    rgb=np.asarray(Image.open(P/'study.jpg').convert('RGB'))
    # Remove the pupils from the paper stock. Cut pupils are articulated geometry.
    mask=np.zeros(rgb.shape[:2],np.uint8)
    for x,y,r in [(1129,248,21),(1296,218,22)]:
        cv2.circle(mask,(x,y),r,255,-1)
    mask[:196,1250:1350]=0
    healed=cv2.inpaint(rgb,mask,7,cv2.INPAINT_TELEA)
    # Use the unprinted panel to fill the area behind the separate eye and eyelid pieces.
    for cx,cy,sx,sy in [(1164,249,74,64),(1336,206,77,62)]:
        y,x=np.mgrid[:rgb.shape[0],:rgb.shape[1]]
        weight=np.clip(1.9-((x-cx)/sx)**2-((y-cy)/sy)**2,0,1)[:,:,None]
        cloth=np.roll(rgb,(cy-540,cx-1170),axis=(0,1))
        healed=(healed*(1-weight)+cloth*weight).astype('uint8')
    Image.fromarray(healed[:,880:]).save(P/'paper-stock.jpg',quality=96)
    clean=cv2.inpaint(rgb,mask,7,cv2.INPAINT_TELEA)
    Image.fromarray(clean[:,880:]).save(P/'cut-paper.jpg',quality=96)
    strength=cv2.cvtColor(healed[:,880:],cv2.COLOR_RGB2GRAY).astype(np.float32)
    field=cv2.GaussianBlur(strength,(0,0),.8)*.55+cv2.GaussianBlur(strength,(0,0),3.2)*.45
    ny,nx=np.gradient(field)
    normal=np.stack((-nx*.030,ny*.030,np.ones_like(nx)),axis=-1)
    normal/=np.linalg.norm(normal,axis=2,keepdims=True)
    Image.fromarray(((normal*.5+.5)*255).astype(np.uint8)).save(P/'paper-relief.png')
    # A surface-light field stores photographed internal caustics. Exterior reflections are live.
    gel=rgb[286:851,:950].copy()
    Image.fromarray(gel).save(P/'gel-caustics.jpg',quality=97)
    # Hand-picked optical outline avoids sampling the contact shadow or the coloured bounce on the floor.
    crown=[(18,414),(42,372),(82,355),(101,298),(112,213),(132,140),(166,89),(208,56),(260,30),(326,17),
           (380,15),(419,21),(455,40),(499,74),(552,110),(582,133),(619,150),(687,148),(741,174),
           (778,221),(801,260),(866,293),(894,329),(932,354)]
    skirt=[(18,414),(60,439),(112,446),(148,495),(202,510),(255,505),(283,511),(300,538),(343,550),
           (387,545),(417,519),(442,503),(513,494),(574,492),(629,478),(700,475),(754,491),
           (801,488),(849,474),(867,455),(845,434),(884,412),(922,407),(938,388),(932,354)]
    np.savez_compressed(P/'gel-outline.npz',top=np.array(crown),bottom=np.array(sorted(skirt)))
if __name__=='__main__':bake()
