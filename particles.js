import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const loader = new GLTFLoader();
const gemGLTF = await loader.loadAsync("/gem.glb");
export function asteroidCollisionEffect(x, y, normal, scene, particles){
// create a hexagon geometry
    const direction = new THREE.Vector3(normal.x, normal.y)

    const angle = THREE.MathUtils.degToRad(Math.random() * 90 - 45)

    direction.applyAxisAngle(new THREE.Vector3(0, 0, 1), angle)

    const geometry = new THREE.IcosahedronGeometry(Math.max(0.2, Math.random() * 0.5), 0)
    const material = new THREE.MeshBasicMaterial({ color: 'orange' })
    material.color.multiplyScalar(4)
    const mesh = new THREE.Mesh(geometry, material)

    const particle = {
        "mesh": mesh,
        "direction": direction,
        "x": x,
        "y": y,
        "duration": Math.max(0.6, Math.random() * 0.8),
        "speed": 10
    }

    particles.push(particle)


    mesh.position.set(x, y)
    scene.add(mesh)
}

export async function createGem(position, scene, gemList){
    //spawn from the center. Provide direction so in animate it moves from centre
    //to there
    const centreX = position.x
    const centreY = position.y

    // get circular radius of where the gem can spawn
    const radius = 3
    const angle = Math.random() * Math.PI * 2
    const distance = Math.sqrt(Math.random()) * radius

    const moveToX = position.x + Math.cos(angle) * distance
    const moveToY = position.y + Math.sin(angle) * distance
    const geometry = new THREE.IcosahedronGeometry(Math.max(0.2, Math.random() * 0.5), 0)
    const material = new THREE.MeshBasicMaterial({ color: 'orange' })
    material.color.multiplyScalar(2.7)

    const mesh = gemGLTF.scene.clone()

    mesh.position.x = centreX
    mesh.position.y = centreY
    mesh.position.z = 1
     
    const gem = {
        "mesh": mesh,
        "x": mesh.position.x,
        "y": mesh.position.y,
        "moveToX": moveToX,
        "moveToY": moveToY,
    }
    scene.add(gem.mesh)
    
    gemList.push(gem)
}