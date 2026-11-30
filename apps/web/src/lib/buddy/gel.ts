import { BackSide, Color, Float32BufferAttribute, Mesh, MeshDepthMaterial, MeshPhysicalMaterial, NearestFilter, RGBADepthPacking, Vector2, Vector3, WebGLRenderTarget } from 'three';
import type { MeshStandardMaterial, Object3D, OrthographicCamera, Scene, WebGLRenderer, WebGLProgramParametersWithUniforms } from 'three';
import { createGelFlow, GEL_PARTICLES, type FlowBounds } from './gel-flow';

/** Measure the gel's optical path against its own back faces on a transparent canvas. */
export function gelSurface(material: MeshStandardMaterial, materials: Iterable<MeshStandardMaterial>,
  resonance:number, accessories:Iterable<Object3D>, portraitCenter?: Vector3) {
  const flow=createGelFlow();
  const phase = { value: 0 }, displacement = { value: 0 };
  const target = new WebGLRenderTarget(1, 1, { minFilter: NearestFilter, magFilter: NearestFilter });
  const back = new MeshDepthMaterial({ side: BackSide, depthPacking: RGBADepthPacking });
  const viewport = new Vector2(), previousClear = new Color();
  const clipRange = { value: 1 };
  const depthCenter={value:8}, right=new Vector3(), up=new Vector3(), landmark=new Vector2();
  // A worn item takes the local translation and rotation at its socket as a rigid piece.
  const socketWorld=new Vector3();
  for (const item of accessories) {
    item.parent?.getWorldPosition(socketWorld);
    item.traverse(node=>{
      if (!(node instanceof Mesh)) return;
      const socket=node.worldToLocal(socketWorld.clone());
      const attributes=new Float32Array(node.geometry.attributes.position.count*4);
      for (let j=0;j<attributes.length;j+=4) {
        attributes[j]=1;attributes[j+1]=socket.x;attributes[j+2]=socket.y;attributes[j+3]=socket.z;
      }
      node.geometry.setAttribute('gelAttachment',new Float32BufferAttribute(attributes,4));
    });
  }
  material.depthWrite = false;
  material.transparent = true;
  // The GLB uses standard transmission in standalone viewers. The overlay measures both
  // interfaces itself on a transparent source, avoiding a second opaque transmission target.
  if (material instanceof MeshPhysicalMaterial) material.transmission=0;
  // The editable GLB carries a photographic color study. In the live liquid all optical detail
  // is produced by the moving interfaces, so a fixed highlight cannot travel with a vertex UV.
  material.map?.dispose();
  material.map=null;
  const declarations = 'uniform float gelTime; uniform float gelStretch; varying vec3 gelPoint; varying vec3 gelSkinView; varying float gelContact;\n';
  function deform(shader:WebGLProgramParametersWithUniforms) {
    shader.uniforms.gelTime = phase;
    shader.uniforms.gelStretch = displacement;
    // The portrait is already posed by its rig. Use the hero's optical surface
    // in camera space without steering the intro puppet around the stage.
    if (portraitCenter) {
      shader.uniforms.gelPortraitCenter = { value: portraitCenter };
      shader.vertexShader = declarations + 'uniform vec3 gelPortraitCenter;\n' +
        shader.vertexShader.replace('#include <project_vertex>', `
          #include <project_vertex>
          gelSkinView = mvPosition.xyz;
          gelPoint = mvPosition.xyz - gelPortraitCenter;
          gelContact = 0.0;
        `);
      return;
    }
    shader.uniforms.gelField={value:flow.field};
    shader.uniforms.gelFill={value:flow.depth};
    shader.uniforms.gelCenter={value:flow.center};
    shader.uniforms.gelBounds={value:flow.limits};
    shader.uniforms.gelDepthCenter=depthCenter;
    // Use post-skinning camera-space coordinates on every primitive; the body, inclusions and
    // accessories sample one continuous volume even during the authored 180-degree rear turn.
    shader.vertexShader=declarations+`
      uniform vec4 gelField[${GEL_PARTICLES}];
      uniform float gelFill[${GEL_PARTICLES}];
      uniform vec2 gelCenter, gelBounds;
      uniform float gelDepthCenter;
      attribute vec4 gelAttachment;
    `+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      gelSkinView=mvPosition.xyz;
      bool rigid=gelAttachment.x>.5;
      vec3 samplePoint=rigid?(modelViewMatrix*vec4(gelAttachment.yzw,1.0)).xyz:mvPosition.xyz;
      vec2 local=samplePoint.xy-gelCenter;
      gelPoint=vec3(local,samplePoint.z+gelDepthCenter);
      vec2 delta=vec2(0.0);
      vec2 gradient=vec2(0.0);
      mat2 jacobian=mat2(0.0);
      float total=0.0, fill=0.0;
      for(int i=0;i<${GEL_PARTICLES};i++){
        vec4 field=gelField[i];
        vec2 q=local-field.xy;
        float inv=1.0/(.045+dot(q,q*vec2(1.0,1.65)));
        float weight=inv*inv;
        vec2 dw=-4.0*weight*inv*q*vec2(1.0,1.65);
        total+=weight;
        fill+=weight*gelFill[i];
        delta+=weight*field.zw;
        gradient+=dw;
        jacobian+=mat2(dw.x*field.zw,dw.y*field.zw);
      }
      delta/=total;
      jacobian=(jacobian-mat2(gradient.x*delta,gradient.y*delta))/total+mat2(1.0);
      float area=jacobian[0].x*jacobian[1].y-jacobian[0].y*jacobian[1].x;
      // Local area expansion thins the optical path. Pooling at a wall thickens the meniscus.
      mvPosition.z+=gelPoint.z*(clamp((fill/total)*inversesqrt(max(.32,area)),.59,1.68)-1.0);
      vec2 xy=mvPosition.xy+delta;
      if(rigid){
        float angle=clamp(atan(jacobian[0].y-jacobian[1].x,jacobian[0].x+jacobian[1].y),-.62,.62);
        float c=cos(angle), s=sin(angle);
        xy=samplePoint.xy+delta+mat2(c,s,-s,c)*(mvPosition.xy-samplePoint.xy);
      }
      vec2 gap=gelBounds-abs(xy);
      gelContact=1.0-smoothstep(.012,.13,min(gap.x,gap.y));
      vec2 wall=gelBounds-vec2(.065+.022*gelPoint.z*gelPoint.z);
      vec2 entering=max(abs(xy)-wall+.33,vec2(0.0));
      vec2 rounded=min(abs(xy),wall-.33*exp(-entering/.33));
      mvPosition.xy=rigid?xy:sign(xy)*rounded;
      gl_Position=projectionMatrix*mvPosition;
    `);
  }
  back.onBeforeCompile=deform;
  for (const part of materials) {
    if (part===material) continue;
    part.onBeforeCompile=deform;
    part.customProgramCacheKey=()=>'wkey-gel-inclusion-2';
  }
  material.onBeforeCompile = (shader) => {
    deform(shader);
    shader.uniforms.gelBackDepth = { value: target.texture };
    shader.uniforms.gelViewport = { value: viewport };
    shader.uniforms.gelClipRange = clipRange;
    shader.fragmentShader = declarations + `
      uniform sampler2D gelBackDepth;
      uniform vec2 gelViewport;
      uniform float gelClipRange;
      float unpackRGBAToDepth(const in vec4 v);
      // Signed distance to a rounded rectangular light in the ray's angular projection.
      // Polished gelatin reflects a narrow white core inside the softer diffuser.
      vec2 stripLight(vec3 ray,vec3 light,vec3 tangent,vec2 halfSize) {
        vec3 b=normalize(cross(light,tangent)), a=cross(b,light);
        float forward=dot(ray,light);
        vec2 uv=vec2(dot(ray,a),dot(ray,b))/max(.12,forward);
        float corner=min(halfSize.y*.62,.045);
        vec2 q=abs(uv)-halfSize+corner;
        float edge=min(max(q.x,q.y),0.0)+length(max(q,0.0))-corner;
        float softness=max(.014,min(.044,fwidth(edge)*.78));
        float gate=smoothstep(.04,.37,forward);
        vec2 coordinates=uv/halfSize;
        float falloff=exp(-.64*coordinates.x*coordinates.x);
        float lamp=exp(-.39*coordinates.y*coordinates.y)*falloff;
        return gate*vec2(lamp*(1.0-smoothstep(-softness,softness,edge)),
                         falloff*exp(-max(edge,0.0)*max(edge,0.0)/(.014+halfSize.y*.10)));
      }
      float backDepth(vec2 uv,float fallback) {
        float d=unpackRGBAToDepth(texture2D(gelBackDepth,uv));
        return d<.999?d:fallback;
      }
      float airBubble(vec3 face,vec3 direction,float thickness,vec3 center,float radius) {
        float at=dot(center-face,direction);
        vec3 miss=(face+at*direction-center)/radius;
        float disk=dot(miss,miss);
        float inside=smoothstep(.0,.07,at)*smoothstep(.0,.08,thickness-at);
        float coverage=1.0-smoothstep(.77,1.16,disk);
        float rim=smoothstep(.22,.91,disk)*coverage;
        vec2 glint=miss.xy-vec2(-.31,.36);
        return inside*(.40*rim+.70*exp(-12.0*dot(glint,glint))*coverage-.19*coverage);
      }
    ` + shader.fragmentShader
      .replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        // Transport the smooth skinned normal through the local flow deformation. The
        // derivative before the fluid solve retains the difference between skin and facet.
        vec3 sx=dFdx(gelSkinView), sy=dFdy(gelSkinView);
        vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
        vec3 baseN=normalize(cross(sx,sy)), warpedN=normalize(cross(dx,dy));
        vec3 dualX=cross(dy,warpedN),dualY=cross(warpedN,dx);
        float detJ=dot(dx,dualX);
        normal=normalize(dualX*dot(sx,normal)+dualY*dot(sy,normal)+warpedN*detJ*dot(baseN,normal));
        float height=.016*sin(2.95*gelPoint.x+1.70*gelPoint.z+.68*sin(2.15*gelPoint.y+.38*gelTime))
                    +.008*cos(3.25*gelPoint.y-1.9*gelPoint.z+.47*gelTime);
        vec3 tangent = cross(dy, normal), bitangent = cross(normal, dx);
        float det = dot(dx, tangent);
        normal = normalize(abs(det)*normal - sign(det)*(dFdx(height)*tangent + dFdy(height)*bitangent));
      `)
      .replace('#include <opaque_fragment>', `
        float facing=clamp(dot(normal,geometryViewDir),0.0,1.0);
        float fresnel=.021+.979*pow(1.0-facing,5.0);
        vec2 uv=gl_FragCoord.xy/gelViewport;
        float backZ=backDepth(uv,gl_FragCoord.z);
        float pathLength=clamp((backZ-gl_FragCoord.z)*gelClipRange,.012,3.2);
        float depthFade=1.0-exp(-1.67*pathLength);
        float coverage=.05+.87*depthFade*smoothstep(.025,.52,pathLength);
        #ifdef ENVMAP_TYPE_CUBE_UV
          vec3 transmitted=refract(-geometryViewDir,normal,1.0/1.34);
          vec2 footprint=max(vec2(length(dx.xy),length(dy.xy)),vec2(.0001));
          vec2 span=gelViewport*footprint;
          vec2 exitUv=uv+transmitted.xy*pathLength/(max(.40,-transmitted.z)*span);
          float depth=backDepth(exitUv,backZ);
          // Estimate the actual rear interface from its depth pass at the refracted point.
          vec2 reach=4.0/gelViewport;
          float dzx=(backDepth(exitUv+vec2(reach.x,0.0),depth)-backDepth(exitUv-vec2(reach.x,0.0),depth))*gelClipRange;
          float dzy=(backDepth(exitUv+vec2(0.0,reach.y),depth)-backDepth(exitUv-vec2(0.0,reach.y),depth))*gelClipRange;
          vec3 exitNormal=normalize(vec3(clamp(vec2(dzx,dzy)/(8.0*footprint),vec2(-3.0),vec2(3.0)),1.0));
          vec3 outRay=refract(transmitted,exitNormal,1.34);
          float internal=1.0-smoothstep(.0,.1,dot(outRay,outRay));
          outRay=normalize(mix(outRay,reflect(transmitted,exitNormal),internal));
          vec3 worldRay=inverseTransformDirection(outRay,viewMatrix);
          vec3 room=textureCubeUV(envMap,envMapRotation*worldRay,.13).rgb;
          room=room/(1.0+.36*room);
          vec3 reflectedRoom=getIBLRadiance(geometryViewDir,normal,.16);
          float distanceInGel=pathLength/max(.54,-transmitted.z);
          vec3 throughput=exp(-vec3(1.08,.79,3.40)*distanceInGel);
          // A warm grazing source behind the pour forms a refracted fold at its far interface.
          vec2 rearStrip=stripLight(outRay,normalize(vec3(-.37,.40,-.84)),vec3(.87,.31,.12),vec2(.77,.095));
          vec2 lowCard=stripLight(outRay,normalize(vec3(.18,-.42,-.91)),vec3(.98,.15,.05),vec2(1.28,.17));
          float bounced=smoothstep(-.70,.63,outRay.y+.22*outRay.x);
          vec3 interior=vec3(.018,.024,.002)*(1.0-throughput)
                       +throughput*(vec3(.025,.037,.003)+.19*room+vec3(.095,.091,.024)*bounced
                       +vec3(.88,.76,.28)*(.15*rearStrip.x+.22*rearStrip.y)
                       +vec3(.73,.62,.21)*(.11*lowCard.x+.21*lowCard.y));
          vec3 depthPoint=gelPoint+transmitted*distanceInGel*.52;
          float fold=1.55*depthPoint.y+.72*depthPoint.x-.51*depthPoint.z
                    +.37*sin(2.6*depthPoint.x-1.4*depthPoint.z+.26*gelTime);
          float farFold=fold+.23+.11*sin(3.1*depthPoint.x+2.6*outRay.y-.19*gelTime);
          // A faint, broad inner glow. Narrow cores here streaked a bright diagonal through the dome.
          float amberFold=.12*exp(-14.0*fold*fold)+.16*exp(-5.0*fold*fold)
                         +.05*exp(-30.0*farFold*farFold);
          interior+=vec3(.25,.23,.045)*amberFold*(1.0-exp(-1.25*distanceInGel));
          // Sparse air inclusions inside the transmitted ray. A meniscus cuts them off when
          // the surface thins; the small specular crescent remains separate from the outer skin.
          float air=airBubble(gelPoint,transmitted,pathLength,vec3(-.48,-.02,.15),.044)
                   +airBubble(gelPoint,transmitted,pathLength,vec3(-.35,.14,.06),.030)
                   +airBubble(gelPoint,transmitted,pathLength,vec3(-.25,-.24,.20),.055)
                   +airBubble(gelPoint,transmitted,pathLength,vec3(.21,-.20,.13),.035)
                   +airBubble(gelPoint,transmitted,pathLength,vec3(.47,-.36,.12),.041);
          interior+=vec3(.32,.36,.20)*air*(.22+.78*throughput);
          vec3 r=reflect(-geometryViewDir,normal);
          vec2 keyCard=stripLight(r,normalize(vec3(-.53,.62,.64)),vec3(.94,.19,.09),vec2(1.30,.10));
          // The upright rim card is a soft panel: as a narrow strip it drew a hairline down the dome.
          vec2 rimCard=stripLight(r,normalize(vec3(.78,.22,.58)),vec3(.12,.97,.10),vec2(.80,.16));
          vec2 highCard=stripLight(r,normalize(vec3(.11,.78,-.57)),vec3(.98,.10,.05),vec2(1.76,.051));
          float sky=.51+.49*smoothstep(-.76,-.32,gelPoint.y);
          float keyEnergy=(keyCard.x*6.2+keyCard.y*1.2)*sky;
          float rimEnergy=(rimCard.x*2.4+rimCard.y*.55)*sky+highCard.x*2.8+highCard.y*.44;
          outgoingLight=(1.0-fresnel)*interior+fresnel*(.37*reflectedRoom
                         +keyEnergy*vec3(1.0,.95,.82)+rimEnergy*vec3(.84,.94,1.0))
                        +.016*totalSpecular+gelContact*vec3(.040,.049,.014);
          coverage+=.26*max(keyCard.x,max(.30*rimCard.x,.71*highCard.x))+.15*fresnel;
        #endif
        diffuseColor.a=clamp(coverage,.05,.97);
        #include <opaque_fragment>
      `);
  };
  material.customProgramCacheKey = () => portraitCenter ? 'wkey-gel-portrait-1' : 'wkey-gel-surface-4';
  function advance(dt:number,energy:number,impulse:boolean,bounds:FlowBounds,pivot:Object3D,camera:OrthographicCamera) {
    flow.step(dt,energy,impulse,bounds,resonance);
    phase.value=flow.phase;
    displacement.value=flow.kick;
    camera.updateMatrixWorld();
    right.setFromMatrixColumn(camera.matrixWorld,0);
    up.setFromMatrixColumn(camera.matrixWorld,1);
    pivot.position.copy(right).multiplyScalar(flow.center.x).addScaledVector(up,flow.center.y);
    depthCenter.value=camera.position.length();
  }
  function projectLandmark(eye:Vector3,camera:OrthographicCamera) {
    flow.warpLandmark(eye.x*camera.right,eye.y*camera.top,landmark);
    eye.x=landmark.x/camera.right;eye.y=landmark.y/camera.top;
  }
  function beforeDraw(draw: WebGLRenderer, scene: Scene, camera: OrthographicCamera) {
    draw.getDrawingBufferSize(viewport);
    target.setSize(Math.max(1,Math.ceil(viewport.x/2)), Math.max(1,Math.ceil(viewport.y/2)));
    clipRange.value = camera.far-camera.near;
    const layers = camera.layers.mask, alpha = draw.getClearAlpha();
    draw.getClearColor(previousClear);
    camera.layers.set(4);
    scene.overrideMaterial = back;
    draw.setRenderTarget(target);
    draw.setClearColor(0xffffff,1);
    draw.render(scene,camera);
    camera.layers.mask = layers;
    scene.overrideMaterial = null;
    draw.setRenderTarget(null);
    draw.setClearColor(previousClear,alpha);
  }
  return { advance, beforeDraw, projectLandmark, dispose() { target.dispose(); back.dispose(); } };
}
