import { BackSide, Color, Float32BufferAttribute, Mesh, MeshDepthMaterial, NearestFilter, RGBADepthPacking, Vector2, Vector3, WebGLRenderTarget } from 'three';
import type { MeshStandardMaterial, Object3D, OrthographicCamera, Scene, WebGLRenderer, WebGLProgramParametersWithUniforms } from 'three';
import { createGelFlow, GEL_PARTICLES, type FlowBounds } from './gel-flow';

/** Measure the gel's optical path against its own back faces on a transparent canvas. */
export function gelSurface(material: MeshStandardMaterial, materials: Iterable<MeshStandardMaterial>,
  resonance:number, accessories:Iterable<Object3D>) {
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
  // The editable GLB carries a photographic color study. In the live liquid all optical detail
  // is produced by the moving interfaces, so a fixed highlight cannot travel with a vertex UV.
  material.map?.dispose();
  material.map=null;
  const declarations = 'uniform float gelTime; uniform float gelStretch; varying vec3 gelPoint; varying float gelContact;\n';
  function deform(shader:WebGLProgramParametersWithUniforms) {
    shader.uniforms.gelTime = phase;
    shader.uniforms.gelStretch = displacement;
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
      bool rigid=gelAttachment.x>.5;
      vec3 samplePoint=rigid?(modelViewMatrix*vec4(gelAttachment.yzw,1.0)).xyz:mvPosition.xyz;
      vec2 local=samplePoint.xy-gelCenter;
      gelPoint=vec3(local,samplePoint.z+gelDepthCenter);
      if(gelAttachment.x<-.5){
        vec2 gap=gelBounds-abs(mvPosition.xy);
        gelContact=1.0-smoothstep(.012,.13,min(gap.x,gap.y));
      } else {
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
      vec2 roundedWall=gelBounds-vec2(.008+.045*gelPoint.z*gelPoint.z);
      mvPosition.xy=rigid?xy:clamp(xy,-roundedWall,roundedWall);
      gl_Position=projectionMatrix*mvPosition;
      }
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
      vec3 current(vec3 p) {
        return p+vec3(.32*sin(2.6*p.y+1.55*p.z-.72*gelTime)+.12*cos(3.1*p.z+.35*gelTime),
                      .27*cos(2.4*p.x-1.75*p.z+.63*gelTime)+.12*sin(4.0*p.x-.51*gelTime),
                      .34*sin(1.9*p.x+2.25*p.y-.66*gelTime));
      }
      float causticSheet(vec3 p){
        vec3 q=current(p);
        float sheet=sin(5.3*q.x-3.2*q.z+1.6*sin(4.0*q.y+q.z+.65*gelTime))
                  +.72*cos(5.25*q.y+3.4*q.z+1.9*sin(2.7*q.x-.47*gelTime));
        float edge=abs(sheet);
        return (.71*exp(-38.0*edge*edge)+.26*exp(-3.8*edge*edge))
              *(.57+.43*cos(.9+3.3*q.z-1.7*q.y));
      }
      float reflectedStrip(vec3 ray,vec3 light,vec3 tangent,float width,float length) {
        vec3 b=normalize(cross(light,tangent));
        vec3 a=normalize(cross(b,light));
        vec2 p=vec2(dot(ray,a)/length,dot(ray,b)/width);
        return exp(-dot(p,p))*smoothstep(.05,.88,dot(ray,light));
      }
    ` + shader.fragmentShader
      .replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        vec3 surfaceNormal=normalize(cross(dFdx(-vViewPosition),dFdy(-vViewPosition)));
        normal=normalize(mix(normal,surfaceNormal,.68));
        vec3 rolled=current(gelPoint);
        float height=.079*sin(3.55*rolled.x+2.65*rolled.z+1.3*sin(2.5*rolled.y+.58*gelTime))
                   +.049*cos(4.55*rolled.y-2.2*rolled.z+.87*gelTime)
                   +.010*sin(10.4*rolled.x+3.4*rolled.y-1.11*gelTime);
        vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
        vec3 tangent = cross(dy, normal), bitangent = cross(normal, dx);
        float det = dot(dx, tangent);
        normal = normalize(abs(det)*normal - sign(det)*(dFdx(height)*tangent + dFdy(height)*bitangent));
      `)
      .replace('#include <opaque_fragment>', `
        float facing = clamp(dot(normal, geometryViewDir), 0.0, 1.0);
        float fresnel = .022 + .978*pow(1.0-facing, 5.0);
        float backZ = unpackRGBAToDepth(texture2D(gelBackDepth, gl_FragCoord.xy/gelViewport));
        float pathLength = backZ < .999 ? clamp((backZ-gl_FragCoord.z)*gelClipRange,.02,2.5) : .03;
        vec3 throughput = exp(-vec3(1.79,.90,4.3)*pathLength);
        #ifdef ENVMAP_TYPE_CUBE_UV
          vec3 transmitted = refract(-geometryViewDir, normal, 1.0/1.34);
          vec3 worldRay = inverseTransformDirection(transmitted, viewMatrix);
          vec3 backlight = textureCubeUV(envMap, envMapRotation*worldRay, .16).rgb;
          vec3 reflectedRoom = getIBLRadiance(geometryViewDir,normal,.103);
          // Integrate three bent-ray samples rather than pinning a drawing of light to the skin.
          vec3 ray=transmitted*pathLength;
          float nearSheet=causticSheet(gelPoint+.18*ray);
          float midSheet=causticSheet(gelPoint+.49*ray+vec3(.16,.07,-.04));
          float farSheet=causticSheet(gelPoint+.81*ray-vec3(.12,-.02,.08));
          vec3 tint=vec3(.024,.040,.002);
          vec3 interior=tint*(.36+.67*(1.0-throughput))
                       +throughput*(vec3(.021,.046,.006)+.035*backlight);
          float focus=.55*nearSheet+.43*midSheet+.28*farSheet;
          interior+=vec3(.53,.66,.098)*pow(focus,1.42)
                    *(.13+1.63*(1.0-exp(-1.6*pathLength)));
          vec3 r=reflect(-geometryViewDir,normal);
          float silk=reflectedStrip(r,normalize(vec3(-.60,.63,.67)),vec3(.72,.35,.11),.067,.98)
                    +.70*reflectedStrip(r,normalize(vec3(.73,.30,.54)),vec3(.13,.94,-.07),.10,.80);
          outgoingLight=interior+(.008+fresnel*.55)*reflectedRoom+.16*totalSpecular
                      +vec3(1.42,1.38,1.24)*silk*(.42+fresnel)
                      +gelContact*vec3(.10,.115,.046)*(.25+.75*facing);
        #endif
        diffuseColor.a=clamp(.28+.53*(1.0-exp(-1.8*pathLength))+.41*fresnel+.07*gelContact,.28,.96);
        #include <opaque_fragment>
      `);
  };
  material.customProgramCacheKey = () => 'wkey-gel-surface-2';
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
  function attachSurface(mesh:Mesh) {
    // A separately simulated lobe defines its own positions in the same volume; render its
    // interfaces with the shared gel optics, including the back-face optical-path pass.
    const attribute=new Float32Array(mesh.geometry.attributes.position.count*4);
    for (let i=0;i<attribute.length;i+=4) attribute[i]=-1;
    mesh.geometry.setAttribute('gelAttachment',new Float32BufferAttribute(attribute,4));
    mesh.material=material;
    mesh.layers.enable(4);
    mesh.frustumCulled=false;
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
  return { advance, beforeDraw, projectLandmark, attachSurface, dispose() { target.dispose(); back.dispose(); } };
}
