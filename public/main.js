// ======================
// SOCKET.IO
// ======================
let socket = io();

// ======================
// BASIC GAME STATE
// ======================
let myRole = null;
let timer = 20;
let timerInterval = null;

let graffitiImg = null;
let graffitiName = null;

// webcam
let localVideo = null;
let remoteVideos = {};   // store remote videos by id
let remoteRoles = {};    // {socketId: "p1"}

// drawing layer
let drawLayer;

// subway windows
let win1 = {x:0,y:0,w:0,h:0};
let win2 = {x:0,y:0,w:0,h:0};

// p5LiveMedia instance
let p5lm = null;


// ======================
// P5 SETUP
// ======================
function setup() {
  let c = createCanvas(windowWidth, windowHeight);
  c.parent("gameCanvasContainer");

  drawLayer = createGraphics(windowWidth, windowHeight);
  drawLayer.clear();

  calcWindows();
}


// ======================
// WINDOW RESIZE
// ======================
function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  drawLayer.resizeCanvas(windowWidth, windowHeight);
  calcWindows();
}

function calcWindows() {
  let doorW = width * 0.8;
  let doorH = height * 0.4;
  let doorX = width/2 - doorW/2;
  let doorY = height - doorH - 40;

  let wW = doorW * 0.25;
  let wH = doorH * 0.35;
  let gap = 40;

  win1.x = doorX + doorW*0.2;
  win1.y = doorY + doorH*0.25;
  win1.w = wW;
  win1.h = wH;

  win2.x = win1.x + wW + gap;
  win2.y = win1.y;
  win2.w = wW;
  win2.h = wH;
}


// ======================
// DRAW LOOP
// ======================
function draw() {
  background(0);

  // show drawing
  image(drawLayer,0,0);

  if (myRole === "artist") {
    drawArtistView();
  } else if (myRole === "p1" || myRole === "p2") {
    drawPerformerView();
  }
}


// ======================
// ARTIST VIEW
// ======================
function drawArtistView() {

  // yellow door area
  fill(255,204,0);
  noStroke();
  rect(win1.x-60, win1.y-40, (win2.x+win2.w)-(win1.x-60)+60, win1.h+80, 20);

  // white windows
  fill(255);
  rect(win1.x, win1.y, win1.w, win1.h, 5);
  rect(win2.x, win2.y, win2.w, win2.h, 5);

  // performer videos
  let p1 = getRemoteByRole("p1");
  let p2 = getRemoteByRole("p2");

  if (p1) image(p1, 40,40,240,180);
  if (p2) image(p2, width-240-40, 40,240,180);

  // timer
  if (timerInterval) {
    fill(255);
    textSize(40);
    textAlign(CENTER);
    text("Time: "+timer, width/2, 30);
  }
}


// ======================
// PERFORMER VIEW
// ======================
function drawPerformerView() {
  // graffiti in center
  if (graffitiImg) {
    let w = width * 0.4;
    let h = w * (graffitiImg.height / graffitiImg.width);
    image(graffitiImg, width/2-w/2, height/2-h/2 - 60, w, h);
  }

  // local webcam
  if (localVideo) {
    push();
    if (myRole === "p1") filter(THRESHOLD);
    image(localVideo, 40, height-200, 200,150);
    pop();
  }

  // other performer
  let other = getRemoteByRole(myRole==="p1" ? "p2" : "p1");
  if (other) image(other, width-200-40, height-200, 200,150);

  // show artist drawing
  image(drawLayer,0,0);

  // timer
  if (timerInterval) {
    fill(255);
    textSize(40);
    textAlign(RIGHT);
    text("Time: "+timer, width-40, 40);
  }
}


// ======================
// ARTIST DRAWING
// ======================
function mouseDragged() {
  if (myRole !== "artist") return;

  // forbidden windows → clear
  if (inWindow(mouseX,mouseY,win1) || inWindow(mouseX,mouseY,win2)) {
    drawLayer.clear();
    socket.emit("eraseAll");
    return;
  }

  drawLayer.stroke(255,255,0);
  drawLayer.strokeWeight(4);
  drawLayer.line(pmouseX,pmouseY,mouseX,mouseY);

  socket.emit("draw",{
    px: pmouseX,
    py: pmouseY,
    x:  mouseX,
    y:  mouseY
  });
}

function inWindow(mx,my,w) {
  return mx>w.x && mx<w.x+w.w && my>w.y && my<w.y+w.h;
}


// ======================
// HELPERS
// ======================
function getRemoteByRole(r) {
  for (let id in remoteRoles) {
    if (remoteRoles[id] === r) return remoteVideos[id];
  }
  return null;
}


// ======================
// SOCKET.IO EVENTS
// ======================
socket.on("roleAssigned", role=>{
  myRole = role;

  document.getElementById("station").style.display="none";
  document.getElementById("gameCanvasContainer").style.display="block";

  if (role==="p1" || role==="p2") {
    startWebcam();
  }
});

socket.on("roleUpdate", roles=>{
  remoteRoles={};
  if (roles.p1 && roles.p1!==socket.id) remoteRoles[roles.p1] = "p1";
  if (roles.p2 && roles.p2!==socket.id) remoteRoles[roles.p2] = "p2";
});

socket.on("receiveGraffiti", name=>{
  graffitiName = name;
  graffitiImg = loadImage("/images/"+name);
});

socket.on("remoteDraw", d=>{
  if (myRole==="artist") return;
  drawLayer.stroke(255,255,0);
  drawLayer.strokeWeight(4);
  drawLayer.line(d.px,d.py,d.x,d.y);
});

socket.on("clearCanvas", ()=>{
  drawLayer.clear();
});

socket.on("roundStarted", ()=>{
  timer = 20;
  drawLayer.clear();
  startTimer();
});

socket.on("roundFinished", ()=>{
  clearInterval(timerInterval);
  timerInterval=null;

  document.getElementById("resultsContainer").style.display="block";
  document.getElementById("gameCanvasContainer").style.display="none";

  let finalC = document.getElementById("finalArtistCanvas");
  finalC.width = drawLayer.width;
  finalC.height = drawLayer.height;
  finalC.getContext("2d").drawImage(drawLayer.elt,0,0);

  document.getElementById("originalGraffitiImage").src="/images/"+graffitiName;
});


// ======================
// TIMER
// ======================
function startTimer() {
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = setInterval(()=>{
    timer--;
    if (timer<=0) {
      clearInterval(timerInterval);
      socket.emit("roundEnded");
    }
  },1000);
}


// ======================
// WEBCAM + P5LIVEMEDIA
// ======================
function startWebcam() {
  localVideo = createCapture(VIDEO, function(stream){
    p5lm = new p5LiveMedia(this, "CAPTURE", stream, "ROOM1");

    p5lm.on("stream", gotStream);
    p5lm.on("disconnect", gotDisconnect);
  });

  localVideo.size(320,240);
  localVideo.hide();
}

function gotStream(stream, id) {
  let v = createVideo();
  v.elt.srcObject = stream;
  v.elt.play();
  v.hide();
  remoteVideos[id] = v;
}

function gotDisconnect(id) {
  if (remoteVideos[id]) remoteVideos[id].remove();
  delete remoteVideos[id];
  delete remoteRoles[id];
}