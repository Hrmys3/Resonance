import * as THREE from 'three';
export function energyMaterial(color: THREE.ColorRepresentation, seed = 0) {
    return new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uEnergy: { value: 0.15 },
            uColor: { value: new THREE.Color(color) },
            uInteraction: { value: 0 },
            uSeed: { value: seed },
            uNoiseStrength: { value: 1 },
            uOpacity: { value: 1 },
        },
        vertexShader: `
            uniform float uTime;
            uniform float uInteraction;
            uniform float uSeed;
            uniform float uNoiseStrength;
            varying vec3 vNormal;
            varying vec3 vView;
            varying vec3 vPosition;
            float hash(vec3 p){
                return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);
            }
            float noise(vec3 p){
                vec3 i=floor(p),f=fract(p);
                f=f*f*(3.-2.*f);
                return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
            }
            void main(){
                vec3 p=position;
                float n=noise(p*2.+vec3(uSeed,uTime*.35,uTime*.12))-.5;
                p+=normal*n*(.04+uInteraction*.16)*uNoiseStrength;
                vec4 mv=modelViewMatrix*vec4(p,1.);
                vNormal=normalize(normalMatrix*normal);
                vView=-mv.xyz;
                vPosition=p;
                gl_Position=projectionMatrix*mv;
            }
        `,
        fragmentShader: `
            uniform float uTime;
            uniform float uEnergy;
            uniform float uInteraction;
            uniform float uOpacity;
            uniform vec3 uColor;
            varying vec3 vNormal;
            varying vec3 vView;
            varying vec3 vPosition;
            void main(){
                vec3 normal=normalize(vNormal);
                float fresnel=pow(1.-abs(dot(normal,normalize(vView))),2.5);
                float grain=sin(vPosition.y*8.+vPosition.x*3.-uTime)*.04;
                float light=max(dot(normal,normalize(vec3(-1.,2.,3.))),0.);
                vec3 refracted=refract(-normalize(vView),normal,.74);
                float inner=pow(max(0.,dot(refracted,vec3(.2,-.8,-.5))),3.);
                vec3 col=uColor*(.25+light*.55+fresnel*(1.+uEnergy)+uEnergy*.45+uInteraction*1.6+grain+inner*.3);
                gl_FragColor=vec4(col,min(1.,uOpacity+fresnel*.24));
            }
        `,
    });
}
export function atmosphereMaterial() {
    return new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color('#3555a0') }, uEnergy: { value: 0.1 } },
        vertexShader: `
            varying vec3 vNormal;
            varying vec3 vView;
            void main(){
                vec4 mv=modelViewMatrix*vec4(position,1.);
                vNormal=normalize(normalMatrix*normal);
                vView=-mv.xyz;
                gl_Position=projectionMatrix*mv;
            }
        `,
        fragmentShader: `
            varying vec3 vNormal;
            varying vec3 vView;
            uniform vec3 uColor;
            uniform float uEnergy;
            void main(){
                float f=pow(1.-abs(dot(normalize(vNormal),normalize(vView))),4.);
                gl_FragColor=vec4(uColor*(.55+uEnergy),f*.22);
            }
        `,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.FrontSide,
    });
}
