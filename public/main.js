//--------------------------------------------------
// GLOBAL STATE
//--------------------------------------------------
let socket = io();

let myRole = null;
let roundActive = false;

let currentGraffiti = null;
let artistCanvasLayer = null;
let p5Instance = null;

let timer = 45;
let timerInterval = null;

// local guess data
let p1Guess = null;
let p2Guess = null;

// local time used (performance.now)
let localAnswerTime = null;

// server broadcasted times
let serverP1Time = null;
let serverP2Time = null;

//--------------------------------------------------
// INIT
//--------------------------------------------------
document.addEventListener("DOMContentLoaded", () => {
  setupRoleButtons();
  setupSocketEvents();

  document.getElementById("restartBtn").onclick = () => {
    location.reload();
  };
});

//--------------------------------------------------
// ROLE BUTTONS
//--------------------------------------------------
function setupRoleButtons() {
  document.getElementById("artistBtn").onclick = () => chooseRole("artist");
  document.getElementById("p1Btn").onclick = () => chooseRole("p1");
  document.getElementById("p2Btn").onclick = () => chooseRole("p2");
}

function chooseRole(role) {
  socket.emit("chooseRole", role);
  document.getElementById("roleStatus").textContent =
    `You selected: ${role.toUpperCase()}. Waiting for others...`;
}

//--------------------------------------------------
// SOCKET EVENTS
//--------------------------------------------------
function setupSocketEvents() {

  socket.on("roleAssigned", role => {
    myRole = role;
    socket.emit("requestRolesUpdate");
  });

  socket.on("rolesReady", roles => {
    updateRoleButtons(roles);

    if (roles.artist && roles.p1 && roles.p2) {
      document.getElementById("roleSelectModal").style.display = "none";
      document.getElementById("gameContainer").style.display = "flex";
      setupUIForRole();
    }
  });

  //--------------------------------------------------
  // START ROUND BUTTON
  //--------------------------------------------------
  document.getElementById("startGameBtn").onclick = () => {
    const overlay = document.getElementById("canvasOverlayText");
    if (overlay) overlay.style.display = "none";
    socket.emit("requestCountdown");
  };

  //--------------------------------------------------
  // COUNTDOWN
  //--------------------------------------------------
  socket.on("countdown", number => {
    const timerDisplay = document.getElementById("timerDisplay");
    timerDisplay.style.opacity = 0;
    timerDisplay.style.top = "50%";
    timerDisplay.style.left = "50%";
    timerDisplay.style.fontSize = "5rem";

    if (number > 0) {
      timerDisplay.textContent = number;
      setTimeout(() => timerDisplay.style.opacity = 1, 50);
      setTimeout(() => timerDisplay.style.opacity = 0, 850);
    } else {
      timerDisplay.textContent = "START!";
      setTimeout(() => timerDisplay.style.opacity = 1, 50);
      setTimeout(() => timerDisplay.style.opacity = 0, 900);

      setTimeout(() => {
        timerDisplay.textContent = "";
        timerDisplay.style.top = "20px";
        timerDisplay.style.fontSize = "2.5rem";
      }, 1200);
    }
  });


  //--------------------------------------------------
  // ROUND STARTED
  //--------------------------------------------------
  socket.on("roundStarted", data => {

    currentGraffiti = data.graffiti;
    timer = 45;
    roundActive = true;

    localAnswerTime = null;

    const overlay = document.getElementById("canvasOverlayText");
    if (overlay) overlay.style.display = "none";

    startTimer();

    if (myRole === "artist") {
      showArtistLeftPanelImage(currentGraffiti);

      const holder = document.getElementById("artistCanvasHolder");
      const tip = document.createElement("div");
      tip.id = "artistTip";
      tip.style.position = "absolute";
      tip.style.top = "10px";
      tip.style.left = "50%";
      tip.style.transform = "translateX(-50%)";
      tip.style.color = "#ffcc00";
      tip.style.fontSize = "1.2rem";
      tip.style.fontWeight = "bold";
      tip.innerHTML = "Please draw the graffiti you see using your mouse.";
      holder.appendChild(tip);

      const timeTip = document.createElement("div");
      timeTip.id = "artistCountdownTip";
      timeTip.style.position = "absolute";
      timeTip.style.top = "45px";
      timeTip.style.left = "50%";
      timeTip.style.transform = "translateX(-50%)";
      timeTip.style.color = "white";
      timeTip.style.fontSize = "1.1rem";
      timeTip.style.fontWeight = "600";
      holder.appendChild(timeTip);

      timeTip.textContent = `Game ends in ${timer} seconds`;

    } else {
      showPerformerImageChoices();

      const holder = document.getElementById("viewerCanvasHolder");

      const ruleTip = document.createElement("div");
      ruleTip.id = "gamerRuleTip";
      ruleTip.style.position = "absolute";
      ruleTip.style.top = "10px";
      ruleTip.style.left = "50%";
      ruleTip.style.transform = "translateX(-50%)";
      ruleTip.style.color = "#ffcc00";
      ruleTip.style.fontSize = "1.05rem";
      ruleTip.style.fontWeight = "600";
      ruleTip.innerHTML =
        "If both players guess correctly, the one who used less time wins.";
      holder.appendChild(ruleTip);

      const gt = document.createElement("div");
      gt.id = "gamerCountdownTip";
      gt.style.position = "absolute";
      gt.style.top = "50px";
      gt.style.left = "50%";
      gt.style.transform = "translateX(-50%)";
      gt.style.color = "white";
      gt.style.fontSize = "1.1rem";
      gt.style.fontWeight = "600";
      holder.appendChild(gt);

      gt.textContent = `Game ends in ${timer} seconds`;
    }

  });


  socket.on("remoteDraw", d => {
    if (!artistCanvasLayer) return;
    artistCanvasLayer.stroke(255, 255, 0);
    artistCanvasLayer.strokeWeight(4);
    artistCanvasLayer.line(d.px, d.py, d.x, d.y);
  });

  socket.on("roundFinished", result => {
    serverP1Time = result.p1Time;
    serverP2Time = result.p2Time;
    endRoundDisplay(result);
  });

  socket.on("requestCanvas", () => sendFinalCanvas());
}


//--------------------------------------------------
// UPDATE ROLE BUTTONS
//--------------------------------------------------
function updateRoleButtons(roles) {

  function set(btn, label, key) {
    const takenBy = roles[key];

    if (!takenBy) {
      btn.disabled = false;
      btn.style.opacity = 1.0;
      btn.textContent = label;
    } else if (takenBy === socket.id || myRole === key) {
      btn.disabled = true;
      btn.style.opacity = 1.0;
      btn.textContent = label + " (You)";
    } else {
      btn.disabled = true;
      btn.style.opacity = 0.4;
      btn.textContent = label + " (Taken)";
    }
  }

  set(document.getElementById("artistBtn"), "🎨 Graffiti Artist", "artist");
  set(document.getElementById("p1Btn"), "Gamer 1", "p1");
  set(document.getElementById("p2Btn"), "Gamer 2", "p2");
}


//--------------------------------------------------
// UI FOR ROLE
//--------------------------------------------------
function setupUIForRole() {

  removeOldP5();

  const left = document.getElementById("leftContent");
  const artistHolder = document.getElementById("artistCanvasHolder");
  const viewerHolder = document.getElementById("viewerCanvasHolder");

  artistHolder.style.display = "none";
  viewerHolder.style.display = "none";
  left.innerHTML = "";

  const overlay = document.createElement("div");
  overlay.id = "canvasOverlayText";
  overlay.style.position = "absolute";
  overlay.style.top = "50%";
  overlay.style.left = "50%";
  overlay.style.transform = "translate(-50%, -50%)";
  overlay.style.color = "#ffcc00";
  overlay.style.fontSize = "1.3rem";
  overlay.style.textAlign = "center";

  if (myRole === "artist") {
    artistHolder.innerHTML = "";
    artistHolder.style.display = "block";
    initP5(true);

    left.innerHTML = `
      <div style="text-align:center; margin-top:40%; font-size:1.4rem; color:#ffcc00;">
        You are: <strong>Graffiti Artist</strong>
      </div>
    `;

    overlay.textContent =
      "To Start Game – please click the Start Round button below";
    artistHolder.appendChild(overlay);

    document.getElementById("startGameBtn").style.display = "block";
  }

  else {
    viewerHolder.innerHTML = "";
    viewerHolder.style.display = "block";
    initP5(false);

    overlay.textContent = "Waiting for the Artist to begin the round...";
    viewerHolder.appendChild(overlay);

    document.getElementById("startGameBtn").style.display = "none";
  }

}


//--------------------------------------------------
// REMOVE OLD p5 INSTANCE
//--------------------------------------------------
function removeOldP5() {
  if (p5Instance) {
    try { p5Instance.remove(); } catch (e) {}
    p5Instance = null;
  }
}


//--------------------------------------------------
// DISPLAY IMAGE FOR ARTIST
//--------------------------------------------------
function showArtistLeftPanelImage(n) {
  document.getElementById("leftContent").innerHTML += `
    <img src="/images/${n}" style="width:100%; border-radius:10px; margin-top:20px;">
  `;
}


//--------------------------------------------------
// PERFORMER IMAGE CHOICES
//--------------------------------------------------
function showPerformerImageChoices() {

  const arr = [
    "dance.jpg", "kiss.jpg", "astronaut.jpg",
    "birds.jpg", "pink-giant.jpg", "dog.png"
  ];

  const left = document.getElementById("leftContent");

  left.innerHTML = `
    <p style="color:#ffcc00; text-align:center; font-size:1.2rem;">
      Please choose the graffiti you think matches:
    </p>
  `;

  const grid = document.createElement("div");
  grid.className = "image-grid";

  arr.forEach(img => {
    let el = document.createElement("img");
    el.src = "/images/" + img;
    el.className = "guess-img";
    el.onclick = () => submitGuess(img, el);
    grid.appendChild(el);
  });

  left.appendChild(grid);
}


//--------------------------------------------------
// SUBMIT GUESS
//--------------------------------------------------
function submitGuess(img, element) {

  if (localAnswerTime != null) return;

  localAnswerTime = performance.now();

  socket.emit("submitGuess", {
    role: myRole,
    guess: img,
    time: localAnswerTime
  });

  document.getElementById("leftContent").innerHTML =
    `<p style="color:#ffcc00; font-size:1.4rem; text-align:center;">
       Your answer has been submitted.<br>Please wait…
     </p>`;
}


//--------------------------------------------------
// TIMER
//--------------------------------------------------
function startTimer() {
  const timerDisplay = document.getElementById("timerDisplay");

  if (timerInterval) clearInterval(timerInterval);

  timerInterval = setInterval(() => {
    timer--;
    timerDisplay.textContent = timer;

    const at = document.getElementById("artistCountdownTip");
    if (at) at.textContent = `Game ends in ${timer} seconds`;

    const gt = document.getElementById("gamerCountdownTip");
    if (gt) gt.textContent = `Game ends in ${timer} seconds`;

    if (timer <= 0) {
      clearInterval(timerInterval);
      socket.emit("forceEnd");
    }

  }, 1000);
}


//--------------------------------------------------
// p5 DRAWING
//--------------------------------------------------
function initP5(isArtist) {

  const sketch = p => {

    p.setup = () => {
      const parent = isArtist ? "artistCanvasHolder" : "viewerCanvasHolder";
      const holder = document.getElementById(parent);

      const cnv = p.createCanvas(holder.clientWidth, holder.clientHeight);
      cnv.parent(parent);

      artistCanvasLayer = p.createGraphics(
        holder.clientWidth,
        holder.clientHeight
      );
      artistCanvasLayer.clear();
    };

    p.draw = () => {
      p.background(0);
      p.image(artistCanvasLayer, 0, 0, p.width, p.height);
    };

    p.mouseDragged = () => {
      if (!isArtist || !roundActive) return;

      artistCanvasLayer.stroke(255, 255, 0);
      artistCanvasLayer.strokeWeight(4);
      artistCanvasLayer.line(p.pmouseX, p.pmouseY, p.mouseX, p.mouseY);

      socket.emit("draw", {
        px: p.pmouseX,
        py: p.pmouseY,
        x: p.mouseX,
        y: p.mouseY
      });
    };
  };

  p5Instance = new p5(sketch);
}


//--------------------------------------------------
// SEND CANVAS
//--------------------------------------------------
function sendFinalCanvas() {
  const base64 = artistCanvasLayer.elt.toDataURL("image/png");

  socket.emit("sendCanvas", {
    width: artistCanvasLayer.width,
    height: artistCanvasLayer.height,
    base64
  });
}


//--------------------------------------------------
// FORMAT TIME
//--------------------------------------------------
function formatTime(ms) {
  if (ms == null) return "—";

  ms = Math.round(ms);

  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  const millis = ms % 1000;

  return (
    String(minutes).padStart(2, "0") + ":" +
    String(seconds).padStart(2, "0") + ":" +
    String(millis).padStart(3, "0")
  );
}


//--------------------------------------------------
// SHOW RESULTS（含 Mac Retina 安全缩放补丁，小图但完整展示）
//--------------------------------------------------
function endRoundDisplay(result) {

  roundActive = false;
  clearInterval(timerInterval);

  document.getElementById("gameContainer").style.display = "none";
  document.getElementById("resultsScreen").style.display = "flex";

  const correct = result.correct;

  //----------------------------------------------------
  // FIX: Draw canvas in small size but full content
  //----------------------------------------------------
  const finalCanvas = document.getElementById("finalCanvas");
  const ctx = finalCanvas.getContext("2d");

  // 保持小图固定尺寸（来自 index.html）
  finalCanvas.width = finalCanvas.clientWidth;
  finalCanvas.height = finalCanvas.clientHeight;

  let img = new Image();
  img.onload = () => {

    const display = finalCanvas;
    const ctx = display.getContext("2d");

    ctx.clearRect(0, 0, display.width, display.height);

    const iw = img.width;
    const ih = img.height;

    const cw = display.width;
    const ch = display.height;

    // ★ contain 缩放算法：永远完整显示整个画布内容
    const scale = Math.min(cw / iw, ch / ih);
    const w = iw * scale;
    const h = ih * scale;

    const x = (cw - w) / 2;
    const y = (ch - h) / 2;

    ctx.drawImage(img, x, y, w, h);
  };

  img.src = result.canvas.base64;

  document.getElementById("correctImage").src = "/images/" + correct;

  //----------------------------------------------------
  // USE SERVER TIME
  //----------------------------------------------------
  const p1TimeText = formatTime(serverP1Time);
  const p2TimeText = formatTime(serverP2Time);

  //----------------------------------------------------
  // WINNER LOGIC
  //----------------------------------------------------
  const p1Correct = (result.p1Guess === correct);
  const p2Correct = (result.p2Guess === correct);

  let winner = null;

  if (p1Correct && !p2Correct) winner = "p1";
  else if (!p1Correct && p2Correct) winner = "p2";
  else if (p1Correct && p2Correct) {
    if (serverP1Time < serverP2Time) winner = "p1";
    else if (serverP2Time < serverP1Time) winner = "p2";
    else winner = "tie";
  }

  //----------------------------------------------------
  // DRAW RESULT TEXT
  //----------------------------------------------------
  document.getElementById("guessP1").innerHTML = `
    Gamer 1<br>
    Time used: ${p1TimeText}<br>
    ${winner === "p1"
      ? "<span style='color:#ffd700;font-weight:bold;'>👑 Winner!</span>"
      : "<span style='visibility:hidden;'>👑 Winner!</span>"}
  `;

  document.getElementById("guessP2").innerHTML = `
    Gamer 2<br>
    Time used: ${p2TimeText}<br>
    ${winner === "p2"
      ? "<span style='color:#ffd700;font-weight:bold;'>👑 Winner!</span>"
      : "<span style='visibility:hidden;'>👑 Winner!</span>"}
  `;

  document.getElementById("guessP1Img").src =
    result.p1Guess ? `/images/${result.p1Guess}` : "";

  document.getElementById("guessP2Img").src =
    result.p2Guess ? `/images/${result.p2Guess}` : "";

  document.getElementById("resultsMessage").textContent =
    winner ? "Round complete." : "Unfortunately, no one guessed correctly.";
}


