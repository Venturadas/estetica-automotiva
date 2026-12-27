/* O que o site usa do three.js. O esbuild junta só isto num arquivo:
   npx esbuild three-do-site.js --bundle --minify --format=esm --outfile=../site/vendor/three/three.js */
export {
  ACESFilmicToneMapping, AgXToneMapping, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, DirectionalLight, DoubleSide,
  BackSide, Group, HemisphereLight, LatheGeometry, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial,
  NeutralToneMapping, PCFSoftShadowMap, PMREMGenerator, PerspectiveCamera, PlaneGeometry, PointLight, Quaternion,
  RepeatWrapping, SRGBColorSpace, Scene, SpotLight, ShaderMaterial, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
  Box3, CylinderGeometry, SphereGeometry, Matrix4, Vector4, Fog, LinearSRGBColorSpace, HalfFloatType, Plane, CircleGeometry, Euler, MathUtils,
} from "three";
export { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
export { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
