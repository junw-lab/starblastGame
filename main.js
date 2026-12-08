import * as THREE from 'three';
import * as planck from 'planck';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { distance } from 'three/tsl';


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
const forwardForce = {x: 0, y: 20};
let knockbackTime = 0
let knockbackForce = 0

// set up map
const world = new planck.World({gravity: {x:0, y:0}});
const mapHeight = 50;
const mapWidth = 50;
const numberOfColumns = 20;
const numberOfRows = 20;

const cell_width = mapWidth / numberOfColumns
const cell_height = mapHeight / numberOfColumns
// set up scene
const scene = new THREE.Scene();
scene.add(new THREE.AmbientLight(0xffffff, 0));

// set up renderer
const renderer = new THREE.WebGLRenderer();
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// set up camera
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.z = 15;

// set up lighting 
const directionalLight = new THREE.DirectionalLight( 0xffffff, 3 );
directionalLight.position.set(5,5,5)
scene.add( directionalLight );

// for delta
const timer = new THREE.Timer();
timer.connect(document)

// set up groups and load ship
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
 
// set up asteroid array
const numberOfAsteroids = 10
const asteroids = []

const shipHealth = 100

/* planck js */
let shipBody = world.createBody({
    type: "dynamic",
    position: {x: shipModel.position.x, y: shipModel.position.y},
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





// detect contacts
world.on('begin-contact', function(contact){
    // get contact location
    console.log(shipBody.getLinearVelocity())
    let contactInfo = contact.getWorldManifold(null)
    const contactPoint = contactInfo.points[0]
    const speed = shipBody.getLinearVelocity().length()
    const radius = Math.max(0.05, speed ** 2* 0.015)
    createCircle(contactPoint.x, contactPoint.y, radius)

    const contactAData = (contact.getFixtureA().getBody().getUserData())
    const contactBData = (contact.getFixtureB().getBody().getUserData())
    if (contactAData == 'ship' && contactBData == 'wall'){
        hitWall = true
        setTimeout(() => {hitWall = false}, 500)
        knockbackTime = 0.15
        knockbackForce = shipBody.getMass() * (5 + speed * 2.5)
    }
    if (contactAData.type == 'ship' && contactBData.type == 'asteroid'){
        contactBData.health -= 30
        knockbackTime = 0.15
        knockbackForce = shipBody.getMass() * (5 + speed * 2.5)
        console.log('Asteroid health: ', contactBData.health)
        console.log('ship health: ', contactAData.health)

        contactAData.health -= 30
        
    } if (contactAData.type == 'asteroid' && contactBData.type == 'ship'){
        contactAData.health -= 30
        contactBData.health -= 30
        console.log('Asteroid health: ', contactAData)
        console.log('Ship health: ', contactAData.health)

    }
})


/* input */ 
window.addEventListener("keydown", (event) => {
    if (event.key == 'w'){
        forwardHeld = true
    }
    if (event.key == 'a'){
        turnLeft = true
    }
    if (event.key == 'd'){
        turnRight = true
    }
})

window.addEventListener("keyup", (event) => {
    if (event.key == 'w'){
        forwardHeld = false
    }

    if (event.key == 'a'){
        turnLeft = false
    }

    if (event.key == 'd'){
        turnRight = false
    }
})

function applyLocalForce(force){
    const worldForce = shipBody.getWorldVector(force)
    shipBody.applyForce(worldForce, shipBody.getWorldCenter())
}
// animation loop
function animate(time){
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
    if (knockbackTime > 0){
        applyLocalForce({x: 0, y: -knockbackForce})
        knockbackTime = Math.max(0, knockbackTime - delta)
    } else if (forwardHeld){
        if (!turnLeft || !turnRight){
            shipTiltGroup.rotation.y = THREE.MathUtils.damp(shipTiltGroup.rotation.y,0, 2, delta )
            applyLocalForce(forwardForce)
        }
        
    } else{
        if (localShipVelocity.y != 0){
            applyLocalForce(backwardsForce)
        }
        shipTiltGroup.rotation.y = THREE.MathUtils.damp(shipTiltGroup.rotation.y,0, 2, delta )

    }

    if (turnLeft && !turnRight){
        shipBody.setAngularVelocity(turnSpeed)

        /* spaceship tilting on the y axis when turning left or right */
        shipTiltGroup.rotation.y = (THREE.MathUtils.damp(shipTiltGroup.rotation.y, -(THREE.MathUtils.degToRad(70)), tiltStrength, delta))

    }

    shipGroup.rotation.z = shipBody.getAngle();
    if (turnRight && !turnLeft){
        shipBody.setAngularVelocity(-turnSpeed)

        /* spaceship tilting on the y axis when turning left or right */
        shipTiltGroup.rotation.y = (THREE.MathUtils.damp(shipTiltGroup.rotation.y, (THREE.MathUtils.degToRad(70)), tiltStrength, delta))

    }
    
    //angular velocity recovery
    if (!turnRight && !turnLeft){
        if (shipBody.getAngularVelocity() > 0){
            shipBody.setAngularVelocity(Math.max(0, shipBody.getAngularVelocity() - recoverAngularVelocity * delta))
        } 
        if (shipBody.getAngularVelocity() < 0){
            shipBody.setAngularVelocity(Math.min(0, shipBody.getAngularVelocity() + recoverAngularVelocity * delta))
        }
        }

    //asteroid turning
    for (const asteroidTiltGroup of asteroids){
        asteroidTiltGroup.rotation.y += 0.2 * delta;
        asteroidTiltGroup.rotation.x += 0.5 * delta;

    }
    
    const shipPosition = shipBody.getPosition()
    shipGroup.position.x = shipPosition.x
    shipGroup.position.y = shipPosition.y

    world.step(delta);
    camera.position.x = shipGroup.position.x;
    camera.position.y = shipGroup.position.y;
    renderer.render(scene, camera)
    for (const star of stars){
        star.material.opacity = 0.7 + Math.sin(time / 500 + star.pulseOffset) * 0.3;
    }
};

renderer.setAnimationLoop(animate)



/* background */
const stars = []

function createStar(x, y){
    const starCanvas = document.createElement('canvas')
    starCanvas.width = 64;
    starCanvas.height = 64;
    const starRadius = 8;
    const innerGlowRadius = 20;
    

    const ctx = starCanvas.getContext('2d')
    ctx.beginPath()
    const gradient = ctx.createRadialGradient(
        starCanvas.width/2, starCanvas.height/2, starRadius, starCanvas.width/2, starCanvas.height/2, starRadius + innerGlowRadius
    );
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.25)');
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');

    ctx.beginPath();
    ctx.arc(starCanvas.width/2, starCanvas.height/2, starRadius+innerGlowRadius, 0, Math.PI*2);
    ctx.fillStyle = gradient
    ctx.fill()

    ctx.beginPath();
    ctx.arc(starCanvas.width/2, starCanvas.height/2, starRadius, 0, Math.PI*2);
    ctx.fillStyle = 'white'
    ctx.fill();


    const starTexture = new THREE.CanvasTexture(starCanvas);
    const starMaterial = new THREE.SpriteMaterial({ map: starTexture });
    const star = new THREE.Sprite(starMaterial);
    const depth = -2 - Math.random() * 8
    star.position.set(x, y, depth);
    scene.add(star);
    return star
};

function createBorderLine(){
    const material = new THREE.LineBasicMaterial({
        'color': 0xFFFFFF,
    })
    const points = [];
    points.push(new THREE.Vector3(mapWidth/2, mapHeight/2, 0));
    points.push(new THREE.Vector3(-(mapWidth/2), mapHeight/2, 0));
    points.push(new THREE.Vector3(-(mapWidth/2), -(mapHeight/2), 0));
    points.push(new THREE.Vector3(mapWidth/2, -(mapHeight/2), 0));
    

    const geometry = new THREE.BufferGeometry().setFromPoints(points)
    const line = new THREE.LineLoop(geometry, material)
    scene.add(line)
}

function drawLine(firstPointX, firstPointY, secondPointX, secondPointY, color= 0x000ff, z=0){
    const material = new THREE.LineBasicMaterial({ color: color});
    const points = [];
    points.push(new THREE.Vector3(firstPointX,  firstPointY, z));
    points.push(new THREE.Vector3(secondPointX,  secondPointY, z));
    const geometry = new THREE.BufferGeometry().setFromPoints(points)
    const line = new THREE.Line(geometry, material);
    scene.add(line)
}




function createStars(){
    for (let column = 0; column < numberOfColumns; column ++){
        for (let row = 0; row < numberOfRows; row ++){
            if (row != 0 || row != numberOfRows - 1 || column != 0 || column != numberOfColumns - 1 ){

                const cellLeft = -(mapWidth/2) + (cell_width * column) 
                const cellBottom = -(mapHeight/2) + (cell_height * row)
                const cellRight = cellLeft + cell_width
                const cellTop = cellBottom + cell_height
                
                const x = cellLeft + Math.random() * cell_width
                const y = cellBottom + Math.random() * cell_height

                const star = createStar(x, y)
                star['pulseOffset'] = Math.random() * Math.PI * 2;
                stars.push(star)


                // /* draw top */
                // drawLine(cellLeft, cellTop, cellRight, cellTop)
                // /* draw bottom */
                // drawLine(cellLeft, cellBottom, cellRight, cellBottom)
                // /* draw left */
                // drawLine(cellLeft, cellTop, cellLeft, cellBottom)
                // /* draw right */
                // drawLine(cellRight, cellTop, cellRight, cellBottom)

            }
        }
    }
}

async function createAsteroids(){
    const asteroidRadius = 2

    const spawnWidth = mapWidth - asteroidRadius * 2
    const spawnHeight = mapHeight - asteroidRadius * 2
    const x = -spawnWidth / 2  + Math.random() * spawnWidth
    const y = -spawnHeight / 2  + Math.random() * spawnHeight
    const proposedPosition = new THREE.Vector3(x,y, 0)
    for (const asteroid of asteroids){
        const distanceFromProposed = new THREE.Vector3(asteroid.x, asteroid.y, asteroid.z)
        const distance = proposedPosition.distanceTo(asteroid.parent.position)
        if (distance < asteroidRadius + 2){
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
    let asteroidBody = world.createBody({
    type: "static",
    position: asteroidGroup.position,
    //fix 
    //Uncaught TypeError: can't assign to property "health" on "asteroid": not an object
    userData: {
        type: 'asteroid', 
        health: asteroidHealth
    }
    })
    scene.add(asteroidGroup)
    asteroids.push(asteroidTiltGroup)
    const curve = new THREE.EllipseCurve(
        0,0,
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

function createBorderChain(){
    let chain = new planck.Chain();
    let vs = [

        new planck.Vec2(mapWidth/2, mapHeight/2),
        new planck.Vec2(-mapWidth/2, mapHeight/2),
        new planck.Vec2(-mapWidth/2, -mapHeight/2),
        new planck.Vec2(mapWidth/2, -mapHeight/2)

    ]
    chain = new planck.Chain(vs, true)
    let wallBody = world.createBody({
        userData: 'wall'
    }
    )
    wallBody.createFixture({
        type: "static",
        shape: chain,
        density: 0,
        restitution: 0.7,
    })


}
for (let i = 0; i < numberOfAsteroids ; i++ ){
    if (await createAsteroids() == 'Found existing asteroid too close!'){
        i -= 1
    }
}
function createCircle(x, y, radius){
    const geometry = new THREE.CircleGeometry(radius, 32)
    const material = new THREE.MeshBasicMaterial({color: 0xFF0000})
    const circle = new THREE.Mesh(geometry, material)
    circle.position.set(x, y)
    scene.add(circle)

}
createStars()
createBorderChain()
createBorderLine()
