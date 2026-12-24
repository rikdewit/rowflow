let W = 640;
let H = 300;
let FR = 60;

let boatImage;
let paalImage;
let backgroundImage;
let bgpos = 0;
let finishline = 1000;

let nameInput;
let inconsolata;


let clients = [];

// sent by the server: phase is lobby, countdown, racing or finished
let state = {phase: 'lobby', startsIn: null, time: 0, winner: null};


function preload() {
    boatImage = loadImage('assets/empacher.png');
    paalImage = loadImage('assets/paal.png');
    backgroundImage = loadImage('assets/bg.jpg');
    frameRate(FR);
    inconsolata = loadFont('assets/Inconsolata.otf');
}

function setup() {
    createCanvas(W, H, WEBGL);
    stroke(31);
    strokeWeight(4);
    noFill();
    angleMode(RADIANS);
    //perspective(PI / 3.0, W / H, 0.1, 500);
    ortho(-W / 2, W / 2, -H / 2, H / 2, 1, 500);
    angleMode(DEGREES);

    distancetext = createP("0").addClass("distance");
    timetext = createP("0").addClass("time");
    statustext = createP().addClass("status");

    lobby = createDiv().addClass("lobby");
    nameInput = createInput().parent(lobby);
    nameInput.attribute('placeholder', 'your name');
    nameInput.attribute('maxlength', '20');
    nameInput.input(updateName);
    readyButton = createButton('Ready').parent(lobby);
    readyButton.mousePressed(toggleReady);
    playerlist = createP().addClass("players").parent(lobby);
    createP('Hold any key or the mouse to pull the oar, let go to recover.').parent(lobby);

    fill(0);
    textSize(W/15);
    textFont(inconsolata);


    imageMode(CENTER)
    boat1 = new Boat(300 - W / 2, 330 - H / 2, 0, boatImage, paalImage);

    socket = io.connect(window.location.host);


    // also runs after a reconnect, when the server sees us as a new player
    socket.on('connect', updateName);

    socket.on('heartbeat', function(data) {
        clients = data;
    });

    socket.on('state', function(newState) {
        let changed = newState.phase !== state.phase;
        state = newState;
        if (changed && (state.phase === 'lobby' || state.phase === 'countdown')) {
            resetRace();
        }
        if (changed && state.phase === 'countdown') {
            nameInput.elt.blur();
        }
        updateInterface();
    });

}

function resetRace() {
    boat1.distance = 0;
    boat1.xspeed = 0;
    boat1.finished = false;
    boat1.paal.reset();
    bgpos = 0;
}

function me() {
    return clients.find(client => client.id === socket.id);
}

function canRow() {
    let own = me();
    return state.phase === 'racing' && own !== undefined && own.racing;
}

function updateInterface() {
    let own = me();
    let ready = own !== undefined && own.ready;
    let racing = own !== undefined && own.racing;

    timetext.html("time: " + state.time.toFixed(1));

    if (state.phase === 'lobby') {
        lobby.show();
    } else {
        lobby.hide();
    }
    readyButton.html(ready ? 'Not ready' : 'Ready');

    // names come from other players, so never put them in the page as html
    playerlist.elt.textContent = clients.map(function(client) {
        return client.name + (client.ready ? " (ready)" : " (waiting)");
    }).join(", ");

    statustext.elt.textContent = statusMessage(ready, racing);
}

function statusMessage(ready, racing) {
    if (state.phase === 'lobby') {
        if (state.startsIn === null) return "Press ready to race";
        let seconds = ceil(state.startsIn);
        return ready ? "Waiting for others: " + seconds : "Race starts in " + seconds + ", press ready!";
    }
    if (state.phase === 'finished') {
        if (!state.winner) return "Nobody finished";
        return state.winner.name + " won in " + state.winner.time.toFixed(1) + " seconds!";
    }
    if (!racing) return "Race in progress, you can join the next one";
    if (state.phase === 'countdown') return String(max(1, ceil(state.startsIn)));
    return state.time < 1 ? "GO!" : "";
}

function toggleReady() {
    let own = me();
    socket.emit('ready', !(own && own.ready));
}

function updateName(){
    boat1.name = nameInput.value().trim() || "anonymous";
    socket.emit('name', boat1.name);
}

function randomName(){
    
    return array[Math.floor(Math.random() * names.length)];
}

function draw() {
    //orbitControl();

    distancetext.html("distance: " + min(floor(boat1.distance), finishline));
    

    bgpos -= 0.8 * boat1.xspeed;
    boat1.distance += boat1.xspeed;
    background(206, 253, 253);

    

    push();
    scale(1.5);

    translate(0, -10)
    image(backgroundImage, bgpos, 0)
    image(backgroundImage, bgpos + W - 50, 0)
    
    pop();
    if (bgpos < -W) {
        bgpos = -50;
    }


    noFill();
    rect(-W / 2, -H / 2, W, H);
    boat1.display();

    boatsUpdate();

    if(boat1.distance >= finishline){
        boat1.finished = true;
    }


    let data = {
        distance: boat1.distance,
        rotation: boat1.paal.rotation,
        zrotation: boat1.paal.zrotation,   
        finished: boat1.finished,
      };
    if (canRow()) {
        socket.emit('update', data);
    }



}

function boatsUpdate(){
    for (let i = 0; i < clients.length; i++) {
        let id = clients[i].id;
        let otherDistance = clients[i].distance;
        let otherRotation = clients[i].rotation;
        let otherZRotation = clients[i].zrotation;
        let otherName = clients[i].name;

        let sitsOut = state.phase !== 'lobby' && !clients[i].racing;

        if (id !== socket.id && !sitsOut) {
            if(abs(boat1.distance - otherDistance) < W + boatImage.width/2){
            
                boat = new Boat(300 - W / 2, 100 - H / 2, 1, boatImage, paalImage);
                boat.distance = clients[i].distance;
                boat.x = boat.distance - boat1.distance;
                

                boat.paal.rotation = otherRotation;
                boat.paal.zrotation = otherZRotation;
                boat.name = otherName;

                boat.display();
                

            }

        }
    }

}


function keyPressed() {
    if (!canRow() || document.activeElement === nameInput.elt) {
        return;
    }
    boat1.haal();
}



function keyReleased() {
    if (boat1.paal.inhaal) {
        boat1.haal();
    }

}



function mousePressed() {
    keyPressed();
}
function mouseReleased() {
    keyReleased();
}



class Boat {
    constructor(x, y, speed, boatimage, paalimage) {
        this.x = x;
        this.y = y;
        this.xspeed = speed;
        this.yspeed = 0;

        this.h = 10;
        this.w = 70;
        this.boatimage = boatimage;

        this.distance = 0;
        this.finished = false;

        this.paal = new Paal(this.x, this.y, paalimage)

        this.name = "anonymous";
    }

    display() {
        push();
        translate(0, 0, 150)
        scale(0.6)
        image(this.boatimage, this.x, this.y);
        fill(0);
        //textAlign(this.x, this.y);

        text(this.name,this.x-190,this.y);
        this.paal.update(this.x, this.y - 50);
        this.paal.display();
        
        pop()


        



        this.xspeed += this.paal.accel * 4 * map(this.xspeed, 0, 10, 0.3, 1.1);

        this.xspeed -= this.xspeed * this.xspeed * 0.0006 + 0.0035;
        if (this.xspeed < 0) {
            this.xspeed = 0;
        }



    }
    move() {

        this.x += this.xspeed;
        this.y += this.yspeed;
    }

    haal() {

        this.paal.haal();

        this.xspeed -= this.xspeed * this.xspeed * 0.013


    }

}




class Paal {

    constructor(x, y, image) {
        this.x = x;
        this.y = y;
        this.rspeed = 0;
        this.rotation = 0;
        this.zspeed = 0;
        this.zrotation = 0;

        this.image = image;

        this.w = this.image.width;
        this.h = this.image.height;

        this.inhaal = false;

        this.accel = 0;

    }


    reset() {
        this.rspeed = 0;
        this.rotation = 0;
        this.zrotation = 0;
        this.inhaal = false;
        this.accel = 0;
    }

    display() {
        push();
        translate(this.x, this.y, 30)
        rotate(180);




        //todo: rotates should be in paal.update()
        rotateY(this.rotation);
        rotateZ(this.zrotation)
        this.rotate();
        image(this.image, 0, 0);
        pop();

    }
    rotate() {
        this.rotation += this.rspeed;

    }

    update(x, y) {
        this.x = x;
        this.y = y;



        if (this.inhaal) {
            this.rspeed = FR / 15;
            this.zrotation = this.zrotation = sin(this.rotation) * 20
            this.accel = 0.004 * this.zrotation

            if (this.rotation >= 180) {
                this.rspeed = 0;
                this.inhaal = false;
            }

        } else {
            if (this.rotation <= 0) {

                this.rspeed = 0;
                this.inhaal = false;
            } else {

                this.rspeed = -FR / 20;
            }
            this.accel = 0;

        }
    }

    haal() {
        if (!this.inhaal) {
            if (this.rotation < 100) {
                this.inhaal = true;

            }
        } else {
            this.inhaal = false;

            this.zrotation = 0;
        }

    }


}