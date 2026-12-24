const {io} = require('./server_setup.js');

const COUNTDOWN = 3000;        // everybody sees 3, 2, 1
const LOBBY_WAIT = 15000;      // how long the first ready player waits for the others
const RESULT_TIME = 4000;      // how long the winner stays on screen
const MAX_RACE_TIME = 120000;  // so a race with only idle players still ends

let boats = [];

// lobby -> countdown -> racing -> finished -> lobby
let phase = 'lobby';
let startsAt = null;    // when the race starts, null if nobody is ready
let startedAt = null;
let finishedAt = null;
let winner = null;      // {name, time}, null if nobody finished

function Boat(id) {
  this.id = id;
  this.name = "anonymous";
  this.ready = false;
  this.racing = false;  // false for players who sit this race out
  resetBoat(this);
}

function resetBoat(boat) {
  boat.distance = 0;
  boat.rotation = 0;
  boat.zrotation = 0;
}

setInterval(heartbeat, 10);
setInterval(tick, 100);

function heartbeat() {
  io.sockets.emit('heartbeat', boats);
}

function sendState() {
  heartbeat();  // first, so clients already know who is racing when the phase changes

  let now = Date.now();
  let time = 0;
  if (phase === 'racing') time = (now - startedAt) / 1000;
  if (phase === 'finished' && winner) time = winner.time;

  io.sockets.emit('state', {
    phase: phase,
    startsIn: startsAt === null ? null : Math.max(0, (startsAt - now) / 1000),
    time: time,
    winner: winner,
  });
}

function tick() {
  let now = Date.now();

  if (phase === 'lobby') {
    updateLobby(now);
  } else if (phase === 'countdown') {
    if (!boats.some(boat => boat.racing)) toLobby();
    else if (now >= startsAt) startRace(now);
  } else if (phase === 'racing') {
    if (!boats.some(boat => boat.racing)) toLobby();
    else if (now - startedAt > MAX_RACE_TIME) finishRace(null);
  } else if (phase === 'finished') {
    if (now - finishedAt > RESULT_TIME) toLobby();
  }

  sendState();
}

function updateLobby(now) {
  let ready = boats.filter(boat => boat.ready);

  if (ready.length === 0) {
    startsAt = null;
    return;
  }
  if (startsAt === null) {
    startsAt = now + LOBBY_WAIT;
  }
  if (ready.length === boats.length) {
    startsAt = Math.min(startsAt, now + COUNTDOWN);
  }
  if (startsAt - now <= COUNTDOWN) {
    phase = 'countdown';
    boats.forEach(resetBoat);
    ready.forEach(boat => boat.racing = true);
  }
}

function startRace(now) {
  phase = 'racing';
  startsAt = null;
  startedAt = now;
}

function finishRace(boat) {
  phase = 'finished';
  finishedAt = Date.now();
  winner = boat ? {name: boat.name, time: (finishedAt - startedAt) / 1000} : null;
}

function toLobby() {
  phase = 'lobby';
  startsAt = null;
  winner = null;
  boats.forEach(function(boat) {
    resetBoat(boat);
    boat.ready = false;
    boat.racing = false;
  });
}

io.sockets.on('connection', function(socket) {
  console.log('We have a new client: ' + socket.id);

  let boat = new Boat(socket.id);
  boats.push(boat);

  socket.on('name', function(name) {
    boat.name = String(name).trim().slice(0, 20) || "anonymous";
  });

  socket.on('ready', function(ready) {
    if (phase !== 'lobby') return;
    boat.ready = ready === true;
  });

  socket.on('update', function(data) {
    if (phase !== 'racing' || !boat.racing || !data) return;

    boat.distance = data.distance;
    boat.rotation = data.rotation;
    boat.zrotation = data.zrotation;

    if (data.finished) {
      finishRace(boat);
      console.log("Boat finished! " + boat.name + " " + boat.id);
      sendState();
    }
  });

  socket.on('disconnect', function() {
    console.log('Client has disconnected ' + socket.id);
    boats = boats.filter(other => other !== boat);
  });
});
