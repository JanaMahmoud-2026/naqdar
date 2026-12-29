import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

export class JanaAvatar {
  constructor(scene) {
    this.scene = scene;
    this.model = null;
    this.mixer = null;
    this.actions = {};
    this.currentAction = null;
    this.loadModel();
  }

  loadModel() {
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    const loader = new GLTFLoader();
    loader.setDRACOLoader(dracoLoader);

    loader.load('./jana.glb', (gltf) => {
      this.model = gltf.scene;
      this.model.position.set(0, 0, 0);
      this.model.scale.set(1, 1, 1);
      this.model.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });
      this.scene.add(this.model);
      this.mixer = new THREE.AnimationMixer(this.model);
      gltf.animations.forEach((clip) => {
        this.actions[clip.name] = this.mixer.clipAction(clip);
      });
      console.log('Jana model loaded', Object.keys(this.actions));
      this.playAnimation('Idle');
    }, undefined, (error) => {
      console.error('Error loading Jana model:', error);
      this.createPlaceholder();
    });
  }

  createPlaceholder() {
    const group = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.35, 0.9, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0xffb6c1 })
    );
    body.position.y = 0.9;
    body.castShadow = true;
    group.add(body);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 32, 32),
      new THREE.MeshStandardMaterial({ color: 0xffd9b3 })
    );
    head.position.y = 1.85;
    head.castShadow = true;
    group.add(head);

    const hijab = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 32, 32, 0, Math.PI * 2, 0, Math.PI * 0.65),
      new THREE.MeshStandardMaterial({ color: 0x8ecae6, side: THREE.DoubleSide })
    );
    hijab.position.y = 1.88;
    hijab.castShadow = true;
    group.add(hijab);

    this.model = group;
    this.scene.add(this.model);
  }

  playAnimation(name) {
    if (!this.mixer || !this.actions[name]) return;
    if (this.currentAction === this.actions[name]) return;
    const next = this.actions[name];
    if (this.currentAction) this.currentAction.fadeOut(0.3);
    next.reset().fadeIn(0.3).play();
    this.currentAction = next;
  }

  update(delta) {
    if (this.mixer) this.mixer.update(delta);
    if (this.model && !this.mixer) {
      this.model.position.y = Math.sin(Date.now() * 0.002) * 0.03;
    }
  }
}