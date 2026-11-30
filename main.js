import * as THREE from 'three';
import { depth } from 'three/tsl';
import * as planck from 'planck';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { degToRad, radToDeg } from 'three/src/math/MathUtils.js';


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


// set up map
const world = new planck.World({gravity: {x:0, y:0}});
const mapHeight = 50;
const mapWidth = 50;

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
const group = new THREE.Group();
const tiltGroup = new THREE.Group();
group.add(tiltGroup)

const loader = new GLTFLoader();
const loadShipModel = await loader.loadAsync('./Ship.glb')
const shipModel = loadShipModel.scene
shipModel.scale.setScalar(0.8)
tiltGroup.add(shipModel)

shipModel.rotation.x = THREE.MathUtils.degToRad(90)
shipModel.rotation.y = THREE.MathUtils.degToRad(180)

scene.add(group)

/* planck js ship creation */
let shipBody = world.createBody({
    type: "dynamic",
    position: {x: shipModel.position.x, y: shipModel.position.y},
    userData: 'ship',

})

shipBody.createFixture({
    shape: new planck.Box(0.4, 1.2),
    density: 1.5625,
    friction: 0.3,
})

// detect contacts
world.on('begin-contact', function(contact){
    const contactAName = (contact.getFixtureA().getBody().getUserData())
    const contactBName = (contact.getFixtureB().getBody().getUserData())
    if (contactAName == 'ship' && contactBName == 'wall' || contactBName == 'ship' && contactAName == 'wall'){
        hitWall = true
        console.log("hit wall")
        setTimeout(() => {hitWall = false}, 500)
    }})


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

// animation loop
function animate(time){
    timer.update(time);
    const delta = timer.getDelta()
    const shipVelocity = shipBody.getLinearVelocity();
    console.log(`Ship velocity: ${shipVelocity}`)
    const localShipVelocity = shipBody.getLocalVector(shipVelocity)
    console.log(`Local ship velocity: ${localShipVelocity}`)
    const sidewaysForce = {
        x: -localShipVelocity.x * 10,
        y: 0
    }
    const backwardsForce = {
        x: 0,
        y: -localShipVelocity.y * 4,
    }
    
    const worldSidewaysForce = shipBody.getWorldVector(sidewaysForce)
    shipBody.applyForce(worldSidewaysForce, shipBody.getWorldCenter())  

    if (forwardHeld){
        if (!turnLeft || !turnRight){
            tiltGroup.rotation.y = THREE.MathUtils.damp((tiltGroup.rotation.y),0, 2, delta )
            const worldForce = shipBody.getWorldVector(forwardForce)
            shipBody.applyForce(worldForce, shipBody.getWorldCenter())
        }
        
    } else{
        if (localShipVelocity['y'] != 0){
            const worldBackwardsForce = shipBody.getWorldVector(backwardsForce)
            shipBody.applyForce(worldBackwardsForce, shipBody.getWorldCenter())

        }
        tiltGroup.rotation.y = THREE.MathUtils.damp((tiltGroup.rotation.y),0, 2, delta )

    }

    if (turnLeft && !turnRight){
        shipBody.setAngularVelocity(turnSpeed)

        /* spaceship tilting on the y axis when turning left or right */
        tiltGroup.rotation.y = (THREE.MathUtils.damp(tiltGroup.rotation.y, -(THREE.MathUtils.degToRad(70)), tiltStrength, delta))

    }

    group.rotation.z = shipBody.getAngle();
    if (turnRight && !turnLeft){
        shipBody.setAngularVelocity(-(turnSpeed))

        /* spaceship tilting on the y axis when turning left or right */
        tiltGroup.rotation.y = (THREE.MathUtils.damp(tiltGroup.rotation.y, (THREE.MathUtils.degToRad(70)), tiltStrength, delta))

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
    const shipPosition = shipBody.getPosition()
    group.position.x = shipPosition['x']
    group.position.y = shipPosition['y']

    world.step(delta);
    camera.position.x = group.position.x;
    camera.position.y = group.position.y;
    renderer.render(scene, camera)
    /* console.log(`X position: ${cube.position.x} \n Y position: ${cube.position.y}`) */
    for (const star of stars){
        star.material.opacity = 0.7 + Math.sin(time / 500 + star['pulseOffset']) * 0.3;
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



const numberOfColumns = 20;
const numberOfRows = 20;

const cell_width = mapWidth / numberOfColumns
const cell_height = mapHeight / numberOfColumns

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
    let wallFixture = wallBody.createFixture({
        type: "static",
        shape: chain,
        density: 0,
        restitution: 0.7,
    })


}

createBorderChain()
// drawLine(-(mapWidth/2), mapHeight /2, mapWidth/2, mapHeight/ 2, 0xFFFFFF, 0)
createBorderLine()
