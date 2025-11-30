class VideoChat {
  constructor(socket, room) {
    this.socket = socket;
    this.room = room;
    this.localStream = null;
    this.peers = {};
  }

  async initLocalVideo() {
    try {
      this.localStream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false
      });
      return this.localStream;
    } catch (err) {
      console.warn("NO CAMERA — using placeholder instead.");
      return null;
    }
  }

  connectTo(id) {
    const peer = new SimplePeer({
      initiator: true,
      trickle: false,
      stream: this.localStream
    });

    this._setupPeer(peer, id);
  }

  receiveOffer(from, offer) {
    const peer = new SimplePeer({
      initiator: false,
      trickle: false,
      stream: this.localStream
    });

    peer.signal(offer);
    this._setupPeer(peer, from);
  }

  _setupPeer(peer, id) {
    this.peers[id] = peer;

    peer.on("signal", data => {
      if (data.type === "offer") {
        this.socket.emit("webrtc-offer", { to: id, offer: data });
      } else if (data.type === "answer") {
        this.socket.emit("webrtc-answer", { to: id, answer: data });
      }
    });

    peer.on("stream", stream => {
      const video = document.createElement("video");
      video.srcObject = stream;
      video.autoplay = true;
      video.playsInline = true;
      video.style.display = "none";
      document.body.appendChild(video);

      window.remoteVideos[id] = video;
    });

    peer.on("close", () => {
      if (window.remoteVideos[id]) {
        window.remoteVideos[id].remove();
        delete window.remoteVideos[id];
      }
      delete this.peers[id];
    });
  }

  signalAnswer(from, answer) {
    this.peers[from]?.signal(answer);
  }

  addIce(from, candidate) {
    this.peers[from]?.signal(candidate);
  }
}

window.VideoChat = VideoChat;