import * as THREE from 'three'
import * as planck from "planck"
export const mapHeight = 50;
export const mapWidth = 50;
const numberOfColumns = 20;
const numberOfRows = 20;

const cell_width = mapWidth / numberOfColumns
const cell_height = mapHeight / numberOfColumns

export const stars = []
export function createStar(x, y, scene){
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

export function createBorderLine(scene){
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

export function drawLine(firstPointX, firstPointY, secondPointX, secondPointY, color= 0x000ff, z=0, scene){
    const material = new THREE.LineBasicMaterial({ color: color});
    const points = [];
    points.push(new THREE.Vector3(firstPointX,  firstPointY, z));
    points.push(new THREE.Vector3(secondPointX,  secondPointY, z));
    const geometry = new THREE.BufferGeometry().setFromPoints(points)
    const line = new THREE.Line(geometry, material);
    scene.add(line)
}

export function createStars(scene){
    for (let column = 0; column < numberOfColumns; column ++){
        for (let row = 0; row < numberOfRows; row ++){
            if (row != 0 || row != numberOfRows - 1 || column != 0 || column != numberOfColumns - 1 ){

                const cellLeft = -(mapWidth/2) + (cell_width * column) 
                const cellBottom = -(mapHeight/2) + (cell_height * row)
                const cellRight = cellLeft + cell_width
                const cellTop = cellBottom + cell_height
                
                const x = cellLeft + Math.random() * cell_width
                const y = cellBottom + Math.random() * cell_height

                const star = createStar(x, y, scene)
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

export function createBorderChain(world){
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
