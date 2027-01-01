// Erde: Tagseite (NASA Blue Marble), Nachtseite mit Stadtlichtern (NASA Black Marble 2016), Relief, Glanz der Meere
// und eine dünne Atmosphäre. Die Tag-Nacht-Grenze folgt dem wirklichen Sonnenstand: Das Licht kommt von der Sonne
// der jeweiligen Ansicht (Richtungslicht in planet3d, Punktlicht in solar). Karten: tools/earth_maps.py
import * as THREE from 'three';

const loader = new THREE.TextureLoader(), cache = {};
function tex(name, srgb) {
  if (!cache[name]) {
    const t = loader.load(`data/tex/${name}.jpg`); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8;
    cache[name] = t;
  }
  return cache[name];
}
export const earthTextures = () => ['earth', 'earth_night', 'earth_topo'].map(n => tex(n, n === 'earth'));

export function earthMaterial() {
  const topo = tex('earth_topo'), night = tex('earth_night');
  const m = new THREE.MeshPhongMaterial({ map: tex('earth', true), bumpMap: topo, bumpScale: 0.8, specular: new THREE.Color(0x0e1014), shininess: 90 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uNight = { value: night }; sh.uniforms.uTopo = { value: topo };
    sh.fragmentShader = 'uniform sampler2D uNight;\nuniform sampler2D uTopo;\n' + sh.fragmentShader
      // Glanz nur auf Wasser (Meer und Seen), nicht auf Land und Eis
      .replace('#include <specularmap_fragment>', 'float specularStrength = texture2D( uTopo, vMapUv ).g;')
      .replace('#include <opaque_fragment>', `
        vec3 Ls = vec3( 0.0, 0.0, 1.0 );
        #if NUM_DIR_LIGHTS > 0
          Ls = directionalLights[ 0 ].direction;
        #elif NUM_POINT_LIGHTS > 0
          Ls = normalize( pointLights[ 0 ].position + vViewPosition );
        #endif
        float ndl = dot( normalize( vNormal ), Ls );
        // Stadtlichter erst jenseits der Dämmerung (Sonne etwa 6° unter dem Horizont: bürgerliche Dämmerung)
        float dark = smoothstep( 0.0, -0.12, ndl );
        float li = texture2D( uNight, vMapUv ).r;
        outgoingLight += vec3( 1.0, 0.74, 0.42 ) * ( li * li * 2.6 + li * 0.32 ) * dark;
        // Dämmerungssaum: das Licht der tief stehenden Sonne ist rötlich
        float tw = smoothstep( -0.06, 0.02, ndl ) * ( 1.0 - smoothstep( 0.02, 0.22, ndl ) );
        outgoingLight *= mix( vec3( 1.0 ), vec3( 1.12, 0.78, 0.6 ), tw * 0.7 );
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'earth-v1';
  return m;
}

// Atmosphäre: Lichtsaum am Rand, blau auf der Tagseite, rötlich an der Tag-Nacht-Grenze, nachts nichts.
// sunPos() liefert die Weltlage der Sonne (bzw. des Lichts).
export function atmosphere(sunPos, scale = 1.016) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uSun: { value: new THREE.Vector3(1, 0, 0) } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vN = normalize( mat3( modelMatrix ) * normal ); vV = normalize( cameraPosition - w.xyz );
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uSun; varying vec3 vN; varying vec3 vV;
      void main() {
        vec3 n = normalize( vN ); float mu = max( dot( n, normalize( vV ) ), 0.0 ), s = dot( n, uSun );
        float rim = pow( 1.0 - mu, 3.0 ) * 0.6 + pow( 1.0 - mu, 9.0 ) * 1.1;
        float day = smoothstep( -0.22, 0.3, s );
        vec3 c = mix( vec3( 1.0, 0.42, 0.18 ), vec3( 0.3, 0.56, 1.0 ), smoothstep( -0.05, 0.32, s ) );
        gl_FragColor = vec4( c * rim * day, 1.0 );
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), mat);
  mesh.scale.setScalar(scale); mesh.renderOrder = 2;
  const wp = new THREE.Vector3(), sp = new THREE.Vector3();
  mesh.onBeforeRender = () => { mesh.getWorldPosition(wp); sp.copy(sunPos()).sub(wp).normalize(); mat.uniforms.uSun.value.copy(sp); };
  return mesh;
}
