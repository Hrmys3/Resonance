import * as THREE from 'three';

/** A single five-tap photographic finish. The focal band follows the traveler in screen space. */
export class Lens {
    private target = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true });
    private scene = new THREE.Scene();
    private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    private material = new THREE.ShaderMaterial({
        uniforms: {
            plate: { value: this.target.texture },
            pixel: { value: new THREE.Vector2() },
            focus: { value: 0.48 },
            wide: { value: 0 },
        },
        vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: `
            varying vec2 vUv; uniform sampler2D plate; uniform vec2 pixel; uniform float focus,wide;
            void main(){
                vec2 uv=vUv;
                float blur=smoothstep(.12,.52,abs(uv.y-focus))*(1.-wide*.77);
                vec2 d=pixel*(.45+blur*1.45);
                vec4 core=texture2D(plate,uv);
                vec4 blurColor=(texture2D(plate,uv+d)+texture2D(plate,uv-d)+texture2D(plate,uv+vec2(d.x,-d.y))+texture2D(plate,uv+vec2(-d.x,d.y)))*.25;
                vec4 surface=mix(core,blurColor,blur*.6);
                vec3 sky=mix(vec3(.18,.32,.32),vec3(.54,.65,.56),uv.y);
                sky+=vec3(.095,.062,.022)*exp(-3.0*length(uv-vec2(.68,.62)));
                vec3 color=mix(sky,surface.rgb,clamp(surface.a,0.,1.));
                color+=max(blurColor.rgb-vec3(.72),vec3(0.))*.09*surface.a;
                color*=1.-.09*pow(length(uv-.5)*1.414,2.);
                gl_FragColor=vec4(color,1.);
                #include <colorspace_fragment>
            }`,
        depthTest: false,
        depthWrite: false,
    });
    constructor(private renderer: THREE.WebGLRenderer) {
        this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material));
    }
    resize(w: number, h: number, scale: number) {
        const width = Math.max(1, Math.round(w * scale)),
            height = Math.max(1, Math.round(h * scale));
        this.target.setSize(width, height);
        this.material.uniforms.pixel.value.set(1 / width, 1 / height);
    }
    render(scene: THREE.Scene, camera: THREE.Camera, focus: number, zoom: number) {
        this.material.uniforms.focus.value = focus;
        this.material.uniforms.wide.value = zoom;
        this.renderer.setRenderTarget(this.target);
        this.renderer.setClearColor(0, 0);
        this.renderer.render(scene, camera);
        this.renderer.setRenderTarget(null);
        this.renderer.render(this.scene, this.camera);
    }
}
