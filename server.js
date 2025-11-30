const express = require("express");
const app = express();
const http = require("http").createServer(app);
const io = require("socket.io")(http);

app.use(express.static("public"));

// roles
let roles = { artist: null, p1: null, p2: null };

// round data
let currentGraffiti = null;
let roundOngoing = false;

// guesses
let p1Guess = null;
let p2Guess = null;

// NEW — record answer times (sent from clients)
let p1Time = null;
let p2Time = null;

const graffitiImages = [
  "dance.jpg", "kiss.jpg", "astronaut.jpg",
  "birds.jpg", "pink-giant.jpg", "dog.png"
];

//--------------------------------------------------
// CONNECTION
//--------------------------------------------------
io.on("connection", socket => {
  console.log("Connected:", socket.id);

  //--------------------------------------------------
  // CHOOSE ROLE
  //--------------------------------------------------
  socket.on("chooseRole", role => {

    if (roles[role] !== null && roles[role] !== socket.id) {
      socket.emit("rolesReady", roles);
      return;
    }

    roles[role] = socket.id;
    socket.emit("roleAssigned", role);
    io.emit("rolesReady", roles);

    console.log(`Assigned ${role} → ${socket.id}`);
  });

  socket.on("requestRolesUpdate", () => {
    io.emit("rolesReady", roles);
  });


  //--------------------------------------------------
  // ARTIST REQUESTS COUNTDOWN
  //--------------------------------------------------
  socket.on("requestCountdown", () => {
    if (socket.id !== roles.artist) return;

    currentGraffiti =
      graffitiImages[Math.floor(Math.random() * graffitiImages.length)];

    let count = 3;

    let interval = setInterval(() => {
      io.emit("countdown", count);

      if (count === 0) {
        clearInterval(interval);
        startRound();
      }

      count--;
    }, 1000);
  });


  //--------------------------------------------------
  // DRAW DATA
  //--------------------------------------------------
  socket.on("draw", data => {
    socket.broadcast.emit("remoteDraw", data);
  });


  //--------------------------------------------------
  // PLAYER GUESS (INCLUDES TIME)
  //--------------------------------------------------
  socket.on("submitGuess", ({ role, guess, time }) => {

    if (!roundOngoing) return;

    if (role === "p1" && !p1Guess) {
      p1Guess = guess;
      p1Time = time;         // save time
    }

    if (role === "p2" && !p2Guess) {
      p2Guess = guess;
      p2Time = time;         // save time
    }

    // if both answered → end round
    if (p1Guess && p2Guess) {
      endRound();
    }
  });


  //--------------------------------------------------
  // FORCE END (TIMEOUT)
  //--------------------------------------------------
  socket.on("forceEnd", () => {
    if (roundOngoing) endRound();
  });


  //--------------------------------------------------
  // ARTIST SENDS FINAL CANVAS
  //--------------------------------------------------
  socket.on("sendCanvas", data => {

    let result = {
      correct: currentGraffiti,

      p1Guess: p1Guess,
      p2Guess: p2Guess,

      // broadcast time to all clients
      p1Time: p1Time,
      p2Time: p2Time,

      canvas: data
    };

    io.emit("roundFinished", result);

    resetRound();
  });


  //--------------------------------------------------
  // DISCONNECT
  //--------------------------------------------------
  socket.on("disconnect", () => {
    console.log("Disconnected:", socket.id);

    // clear role
    for (let r in roles) {
      if (roles[r] === socket.id) roles[r] = null;
    }

    resetRound();
    io.emit("rolesReady", roles);
  });

});


//--------------------------------------------------
// HELPERS
//--------------------------------------------------
function startRound() {
  roundOngoing = true;

  p1Guess = null;
  p2Guess = null;

  p1Time = null;
  p2Time = null;

  io.emit("roundStarted", {
    graffiti: currentGraffiti
  });
}


function endRound() {
  roundOngoing = false;

  // ask artist to send final canvas
  io.to(roles.artist).emit("requestCanvas");
}


function resetRound() {
  roundOngoing = false;

  currentGraffiti = null;

  p1Guess = null;
  p2Guess = null;

  p1Time = null;
  p2Time = null;
}


//--------------------------------------------------
http.listen(4000, () => {
  console.log("Server running → http://localhost:4000");
});


