import * as THREE from 'three';
import * as planck from 'planck';
import { distance } from 'three/tsl';
import { createStar } from './map';
import { createStars } from './map';
import { createBorderLine } from './map'
import { drawLine } from './map';
import { stars } from './map';
import { mapWidth } from './map'
import { mapHeight } from './map';
import { createBorderChain } from './map';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { updateUI } from './ui';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { asteroidCollisionEffect } from './particles';
import { createGem } from './particles';
const loader = new GLTFLoader();
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
/* scene and ship creation */
let forwardSpeed = 0
let maximumSpeed = 6
let forwardHeld = false
let turnLeft = false;
let turnRight = false;
let turnSpeed = 3
let tiltStrength = 3
let recoverAngularVelocity = 15;
let hitWall = false
const forwardForce = { x: 0, y: 20 };
let knockbackTime = 0
let knockbackForce = 0
import { createShip } from './ship';
import { RenderPass } from 'three/examples/jsm/Addons.js';
const world = new planck.World({ gravity: { x: 0, y: 0 } });
const gemList = []
// set up scene
const scene = new THREE.Scene();
scene.add(new THREE.AmbientLight(0xffffff, 0));

// set up camera
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.z = 15;

// set up renderer
const renderer = new THREE.WebGLRenderer();
renderer.setPixelRatio(window.devicePixelRatio);

renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// post processing
const composer = new EffectComposer(renderer)
composer.addPass(new RenderPass(scene, camera))
const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.5,  // strength
    0.4,  // radius
    1   // threshold
);
composer.addPass(bloomPass);
const outputPass = new OutputPass();
composer.addPass(outputPass);


// set up lighting 
const directionalLight = new THREE.DirectionalLight(0xffffff, 3);
directionalLight.position.set(5, 5, 5)
scene.add(directionalLight);

// for delta
const timer = new THREE.Timer();
timer.connect(document)

// set up groups and load ship
const { shipBody, shipGroup, shipTiltGroup } = await createShip(scene, world)

// set up asteroid array
const numberOfAsteroids = 10
const asteroids = []

const particles = []


// detect contacts
world.on('begin-contact', function (contact) {
    // get contact location
    let contactInfo = contact.getWorldManifold(null)
    const contactPoint = contactInfo.points[0]
    const speed = shipBody.getLinearVelocity().length()
    const radius = Math.max(0.05, speed ** 2 * 0.015)
    //createCircle(contactPoint.x, contactPoint.y, radius)

    const contactAData = (contact.getFixtureA().getBody().getUserData())
    const contactBData = (contact.getFixtureB().getBody().getUserData())
    if (contactAData == 'ship' && contactBData == 'wall') {
        hitWall = true
        setTimeout(() => { hitWall = false }, 500)
        knockbackTime = 0.15
        knockbackForce = shipBody.getMass() * (5 + speed * 2.5)
    }
    if (contactAData.type == 'ship' && contactBData.type == 'asteroid') {

        //ship
        contactAData.health -= 30

        //asteroid
        contactBData.health -= 30
        const healthbar = contactBData.healthbar
        healthbar.scale.x = Math.max(0, contactBData.health / 300)


        updateUI(contactAData.health)
        knockbackTime = 0.15
        knockbackForce = shipBody.getMass() * (5 + speed * 2.5)
        for (let i = 0; i < 10; i++) {
            asteroidCollisionEffect(contactPoint.x, contactPoint.y, {
                x: -contactInfo.normal.x,
                y: -contactInfo.normal.y
            }, scene,particles)
        }
        if (contactBData.health <= 0) {
            world.queueUpdate(() => {
                world.destroyBody(contact.getFixtureB().getBody())
                createGem(contactBData.mesh.position, scene, gemList)
                scene.remove(contactBData.mesh)
            })

        }

    } if (contactAData.type == 'asteroid' && contactBData.type == 'ship') {
        contactAData.health -= 30
        contactBData.health -= 30
        updateUI(contactBData.health)

        asteroidCollisionEffect(contactPoint.x, contactPoint.y, contactInfo.normal, scene, particles)
        if (contactAData.health <= 0) {
            world.queueUpdate(() => {
                world.destroyBody(contact.getFixtureA().getBody())
                createGem(contactBData.mesh.position, scene, gemList)
                scene.remove(contactBData.mesh)
            })

        }


    }
})


/* input */
window.addEventListener("keydown", (event) => {
    if (event.key == 'w') {
        forwardHeld = true
    }
    if (event.key == 'a') {
        turnLeft = true
    }
    if (event.key == 'd') {
        turnRight = true
    }
})

window.addEventListener("keyup", (event) => {
    if (event.key == 'w') {
        forwardHeld = false
    }

    if (event.key == 'a') {
        turnLeft = false
    }

    if (event.key == 'd') {
        turnRight = false
    }
})

function applyLocalForce(force) {
    const worldForce = shipBody.getWorldVector(force)
    shipBody.applyForce(worldForce, shipBody.getWorldCenter())
}
// animation loop
function animate(time) {
    timer.update(time);
    const delta = timer.getDelta()
    const shipVelocity = shipBody.getLinearVelocity();
    const localShipVelocity = shipBody.getLocalVector(shipVelocity)
    const sidewaysForce = {
        x: -localShipVelocity.x * 10,
        y: 0
    }
    const backwardsForce = {
        x: 0,
        y: -localShipVelocity.y * 4,
    }

    applyLocalForce(sidewaysForce)
    if (knockbackTime > 0) {
        applyLocalForce({ x: 0, y: -knockbackForce })
        knockbackTime = Math.max(0, knockbackTime - delta)
    } else if (forwardHeld) {
        if (!turnLeft || !turnRight) {
            shipTiltGroup.rotation.y = THREE.MathUtils.damp(shipTiltGroup.rotation.y, 0, 2, delta)
            applyLocalForce(forwardForce)
        }

    } else {
        if (localShipVelocity.y != 0) {
            applyLocalForce(backwardsForce)
        }
        shipTiltGroup.rotation.y = THREE.MathUtils.damp(shipTiltGroup.rotation.y, 0, 2, delta)

    }

    if (turnLeft && !turnRight) {
        shipBody.setAngularVelocity(turnSpeed)

        /* spaceship tilting on the y axis when turning left or right */
        shipTiltGroup.rotation.y = (THREE.MathUtils.damp(shipTiltGroup.rotation.y, -(THREE.MathUtils.degToRad(70)), tiltStrength, delta))

    }

    shipGroup.rotation.z = shipBody.getAngle();
    if (turnRight && !turnLeft) {
        shipBody.setAngularVelocity(-turnSpeed)

        /* spaceship tilting on the y axis when turning left or right */
        shipTiltGroup.rotation.y = (THREE.MathUtils.damp(shipTiltGroup.rotation.y, (THREE.MathUtils.degToRad(70)), tiltStrength, delta))

    }

    //angular velocity recovery
    if (!turnRight && !turnLeft) {
        if (shipBody.getAngularVelocity() > 0) {
            shipBody.setAngularVelocity(Math.max(0, shipBody.getAngularVelocity() - recoverAngularVelocity * delta))
        }
        if (shipBody.getAngularVelocity() < 0) {
            shipBody.setAngularVelocity(Math.min(0, shipBody.getAngularVelocity() + recoverAngularVelocity * delta))
        }
    }

    //asteroid turning
    for (const asteroidTiltGroup of asteroids) {
        asteroidTiltGroup.rotation.y += 0.2 * delta;
        asteroidTiltGroup.rotation.x += 0.5 * delta;

    }
    // gem turning
     for (const gem of gemList) {
        gem.mesh.position.x = THREE.MathUtils.damp(
           gem.mesh.position.x, 
            gem.moveToX,
            3,
            delta
        )
        gem.mesh.position.y = THREE.MathUtils.damp(
            gem.mesh.position.y, 
            gem.moveToY,
            3,
            delta
        )
        gem.mesh.rotation.y += 0.5 * delta;
        gem.mesh.rotation.x += 0.5 * delta;
        console.log(gem.mesh.position.x, gem.mesh.position.y)

    }
    // gem turning
    const shipPosition = shipBody.getPosition()
    shipGroup.position.x = shipPosition.x
    shipGroup.position.y = shipPosition.y

    if (particles.length > 0) {
        for (const particle of particles) {
            if (particle.duration >= 0) {
                particle.mesh.position.x += particle.direction.x * delta * particle.speed
                particle.mesh.position.y += particle.direction.y * delta * particle.speed
                particle.duration -= delta
                particle.mesh.scale.setScalar(particle.duration)
            } else {
                particles.splice(particles.indexOf(particle), 1)
                scene.remove(particle.mesh)
            }
        }
    }

    world.step(delta);
    camera.position.x = shipGroup.position.x;
    camera.position.y = shipGroup.position.y;
    composer.render(delta)

    for (const star of stars) {
        star.material.opacity = 0.7 + Math.sin(time / 500 + star.pulseOffset) * 0.3;
    }
};

renderer.setAnimationLoop(animate)
async function createAsteroids() {
    const asteroidRadius = 2

    const spawnWidth = mapWidth - asteroidRadius * 2
    const spawnHeight = mapHeight - asteroidRadius * 2
    const x = -spawnWidth / 2 + Math.random() * spawnWidth
    const y = -spawnHeight / 2 + Math.random() * spawnHeight
    const proposedPosition = new THREE.Vector3(x, y, 0)

    for (const asteroid of asteroids) {
        const distanceFromProposed = new THREE.Vector3(
            asteroid.x, asteroid.y, asteroid.z
        )
        const distance = proposedPosition.distanceTo(asteroid.parent.position)

        if (distance < asteroidRadius + 2) {
            return 'Found existing asteroid too close!'

        }
    }
    const asteroidGroup = new THREE.Group();
    const asteroidTiltGroup = new THREE.Group()
    asteroidGroup.add(asteroidTiltGroup)
    const loadAsteroid = await loader.loadAsync('./asteroid.glb');
    const asteroid = loadAsteroid.scene;
    asteroidTiltGroup.add(asteroid)
    asteroid.scale.setScalar(asteroidRadius)
    const asteroidHealth = 300

    asteroidGroup.position.set(x, y, 0)

    // asteroid health bar
    const asteroidHealthGroup = new THREE.Group()

    const foregroundGeometry = new THREE.PlaneGeometry(5, 0.5)
    const foregroundMaterial = new THREE.MeshBasicMaterial({
        "color": 'green',
    })
    const foregroundMesh = new THREE.Mesh(foregroundGeometry, foregroundMaterial)

    asteroidHealthGroup.add(foregroundMesh)

    const backgroundGeometry = new THREE.PlaneGeometry(5, 0.5)
    const backgroundMaterial = new THREE.MeshBasicMaterial({
        "color": 'grey',
    })
    const backgroundMesh = new THREE.Mesh(backgroundGeometry, backgroundMaterial)
    backgroundMesh.position.z = -0.01

    asteroidHealthGroup.add(backgroundMesh)

    asteroidGroup.add(asteroidHealthGroup)
    asteroidHealthGroup.position.y = -2.5
    foregroundGeometry.translate(2.5, 0, 0)
    foregroundMesh.position.x = -2.5

    scene.add(asteroidGroup)
    asteroids.push(asteroidTiltGroup)

    let asteroidBody = world.createBody({
        type: "static",
        position: asteroidGroup.position,
        //fix 
        //Uncaught TypeError: can't assign to property "health" on "asteroid": not an object
        userData: {
            type: 'asteroid',
            health: asteroidHealth,
            healthbar: foregroundMesh,
            mesh: asteroidGroup
        }
    })


    const curve = new THREE.EllipseCurve(
        0, 0,
        asteroidRadius, asteroidRadius,
    )


    const points = curve.getPoints(64)
    const geometry = new THREE.BufferGeometry().setFromPoints(points)
    const material = new THREE.LineBasicMaterial({
        color: 0x00ff00,
        depthTest: false

    })
    const hitboxOutline = new THREE.LineLoop(geometry, material)
    asteroidGroup.add(hitboxOutline)
    let asteroidFixture = asteroidBody.createFixture({
        shape: planck.Circle(asteroidRadius),
        restitution: 0
    })
}
for (let i = 0; i < numberOfAsteroids; i++) {
    if (await createAsteroids() == 'Found existing asteroid too close!') {
        i -= 1
    }
}
function createCircle(x, y, radius) {
    const geometry = new THREE.CircleGeometry(radius, 32)
    const material = new THREE.MeshBasicMaterial({ color: 0xFF0000 })
    const circle = new THREE.Mesh(geometry, material)
    circle.position.set(x, y)
    scene.add(circle)

}

createStars(scene)
createBorderChain(world)
createBorderLine(scene)
updateUI(100)