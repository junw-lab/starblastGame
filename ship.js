import * as THREE from 'three'
import * as planck from 'planck'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';


export async function createShip(scene, world) {
    const shipHealth = 100

    const shipGroup = new THREE.Group();
    const shipTiltGroup = new THREE.Group();
    shipGroup.add(shipTiltGroup)

    const loader = new GLTFLoader();
    const loadShipModel = await loader.loadAsync('./Ship.glb');
    const shipModel = loadShipModel.scene;
    shipModel.scale.setScalar(0.8)
    shipTiltGroup.add(shipModel)


    shipModel.rotation.x = THREE.MathUtils.degToRad(90)
    shipModel.rotation.y = THREE.MathUtils.degToRad(180)

    scene.add(shipGroup)
    let shipBody = world.createBody({
        type: "dynamic",
        position: { x: shipModel.position.x, y: shipModel.position.y },
        userData: {
            type: 'ship',
            health: shipHealth
        }

    })

    shipBody.createFixture({
        shape: new planck.Box(0.4, 1.2),
        density: 1.5625,
        friction: 0.3,
    })
    return ({shipBody, shipGroup, shipTiltGroup})

}