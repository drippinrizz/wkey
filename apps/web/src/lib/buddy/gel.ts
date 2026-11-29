import { BackSide, Color, MeshDepthMaterial, NearestFilter, RGBADepthPacking, Vector2, WebGLRenderTarget } from 'three';
import type { MeshStandardMaterial, OrthographicCamera, Scene, WebGLRenderer } from 'three';

/** Measure the gel's optical path against its own back faces on a transparent canvas. */
export function gelSurface(material: MeshStandardMaterial, resonance: number) {
  const phase = { value: 0 }, displacement = { value: 0 };
  const target = new WebGLRenderTarget(1, 1, { minFilter: NearestFilter, magFilter: NearestFilter });
  const back = new MeshDepthMaterial({ side: BackSide, depthPacking: RGBADepthPacking });
  const viewport = new Vector2(), previousClear = new Color();
  const clipRange = { value: 1 };
  let stretch = 0, velocity = 0;
  material.depthWrite = false;
  material.transparent = true;
  const vertex = (source: string) => source.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      gelPoint = position;
      float freeSurface = smoothstep(.15, 1.24, position.y);
      float wave = sin(3.4*position.y - gelTime*2.15 + position.x*2.1);
      transformed += normal * freeSurface * (.007 + .048*gelStretch) * wave;
  `);
  const declarations = 'uniform float gelTime; uniform float gelStretch; varying vec3 gelPoint;\n';
  back.onBeforeCompile = (shader) => {
    shader.uniforms.gelTime = phase;
    shader.uniforms.gelStretch = displacement;
    shader.vertexShader = declarations + vertex(shader.vertexShader);
  };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.gelTime = phase;
    shader.uniforms.gelStretch = displacement;
    shader.uniforms.gelBackDepth = { value: target.texture };
    shader.uniforms.gelViewport = { value: viewport };
    shader.uniforms.gelClipRange = clipRange;
    shader.vertexShader = declarations + vertex(shader.vertexShader);
    shader.fragmentShader = declarations + 'uniform sampler2D gelBackDepth; uniform vec2 gelViewport; uniform float gelClipRange;\n' + shader.fragmentShader
      .replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        float height = .006*sin(11.0*gelPoint.x+8.0*gelPoint.y+gelTime*.58)
                       *sin(7.0*gelPoint.z-8.0*gelPoint.y-gelTime*.45);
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
        vec3 throughput = exp(-vec3(.84,.59,2.12)*pathLength);
        #ifdef ENVMAP_TYPE_CUBE_UV
          vec3 transmitted = refract(-geometryViewDir, normal, 1.0/1.34);
          vec3 worldRay = inverseTransformDirection(transmitted, viewMatrix);
          vec3 backlight = textureCubeUV(envMap, envMapRotation*worldRay, .21).rgb;
          vec3 reflectedRoom = getIBLRadiance(geometryViewDir,normal,.103);
          // Advect the precomputed internal light field with the same oscillation as the skin.
          vec2 flow = .0013*vec2(sin(gelPoint.y*8.0+gelTime),cos(gelPoint.x*5.0-gelTime*.7))*(1.0+gelStretch);
          vec3 caustics = diffuseColor.rgb;
          #ifdef USE_MAP
            caustics = texture2D(map, vMapUv+flow).rgb;
          #endif
          outgoingLight = caustics*(.82+.44*throughput+.28*backlight)
                        + .026*throughput*backlight + fresnel*.54*reflectedRoom + .47*totalSpecular;
        #endif
        diffuseColor.a = clamp(.54 + .36*(1.0-exp(-1.8*pathLength)) + .21*fresnel, .54, .97);
        #include <opaque_fragment>
      `);
  };
  material.customProgramCacheKey = () => 'wkey-gel-1';
  function advance(dt: number, energy: number, impulse: boolean) {
    if (impulse) velocity += 4.8;
    // Substep the oscillator so frame stalls cannot amplify it.
    const steps = Math.max(1, Math.ceil(dt*120)), h = dt/steps;
    for (let i=0; i<steps; i++) {
      velocity -= h*(resonance*resonance*stretch + 3.9*velocity);
      stretch += h*velocity;
    }
    phase.value += dt*(.73+energy*.64);
    displacement.value = stretch;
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
  return { advance, beforeDraw, dispose() { target.dispose(); back.dispose(); } };
}
