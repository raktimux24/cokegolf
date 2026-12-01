import * as THREE from 'three';

export class ParticleSystem {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
    this.confettiGeo = new THREE.BoxGeometry(0.11, 0.02, 0.16);
    this.dropGeo = new THREE.IcosahedronGeometry(0.08, 0);
  }

  burstConfetti(origin) {
    const colors = [0xe62635, 0xffffff, 0xffd166, 0x2ec27e, 0x38bdf8];
    for (let i = 0; i < 42; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: colors[i % colors.length],
        flatShading: true,
        roughness: 0.45,
      });
      const mesh = new THREE.Mesh(this.confettiGeo, mat);
      mesh.position.set(origin.x, origin.y + 0.15, origin.z);
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.6 + Math.random() * 3.4;
      const vy = 4.2 + Math.random() * 3.6;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * speed,
        vy,
        vz: Math.sin(angle) * speed,
        rx: (Math.random() - 0.5) * 10,
        ry: (Math.random() - 0.5) * 10,
        rz: (Math.random() - 0.5) * 10,
        gravity: 9.2,
        life: 1.6 + Math.random() * 0.7,
        maxLife: 2.3,
      });
    }
  }

  burstSplash(origin) {
    const colors = [0xe8fbff, 0x67e8f9, 0x26b7d8];
    for (let i = 0; i < 24; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: colors[i % colors.length],
        flatShading: true,
        roughness: 0.25,
      });
      const mesh = new THREE.Mesh(this.dropGeo, mat);
      mesh.position.set(origin.x, origin.y + 0.08, origin.z);
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.8 + Math.random() * 2.2;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * speed,
        vy: 2.8 + Math.random() * 2.6,
        vz: Math.sin(angle) * speed,
        rx: 2,
        ry: 2,
        rz: 2,
        gravity: 11.5,
        life: 0.75 + Math.random() * 0.35,
        maxLife: 1.1,
      });
    }
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.rx * dt;
      p.mesh.rotation.y += p.ry * dt;
      p.mesh.rotation.z += p.rz * dt;
      const scale = Math.max(0.01, Math.min(1, p.life / 0.35));
      p.mesh.scale.setScalar(scale);
    }
  }
}
