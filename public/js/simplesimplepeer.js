// SimplePeerWrapper.js
class SimplePeerWrapper {

    constructor(p5lm, initiator, socket_id, socket, stream, videoBitrate = null, audioBitrate = null) {

        if (!videoBitrate && !audioBitrate) {
            this.simplepeer = new SimplePeer({
                initiator: initiator,
                trickle: false
            });
        } else {
            this.simplepeer = new SimplePeer({
                initiator: initiator,
                trickle: false,
                config: {
                    iceServers: [
                        { urls: 'stun:stun.l.google.com:19302' },
                        { urls: 'stun:stun2.l.google.com:19302' }
                    ]
                },
                sdpTransform: (sdp) => {
                    let newSDP = sdp;
                    if (videoBitrate) {
                        newSDP = this.setMediaBitrate(sdp, videoBitrate, 'video');
                    }
                    if (audioBitrate) {
                        newSDP = this.setMediaBitrate(newSDP, audioBitrate, 'audio');
                    }
                    return newSDP;
                }
            });
        }

        this.p5livemedia = p5lm;
        this.socket_id = socket_id;
        this.socket = socket;
        this.connected = false;
        this.stream = stream;
        this.domElement = null;

        this.simplepeer.on('signal', data => {
            this.socket.emit('signal', this.socket_id, this.socket.id, data);
        });

        this.simplepeer.on('connect', () => {
            this.connected = true;
            if (stream != null) {
                this.simplepeer.addStream(stream);
            }
        });

        this.simplepeer.on('stream', stream => {
            this.domElement = document.createElement("VIDEO");
            this.domElement.id = this.socket_id;
            this.domElement.srcObject = stream;
            this.domElement.muted = false;
            this.domElement.onloadedmetadata = e => e.target.play();
            this.p5livemedia.callOnStreamCallback(this.domElement, this.socket_id);
        });

        this.simplepeer.on('data', data => {
            let stringData = String(data);
            this.p5livemedia.callOnDataCallback(stringData, this.socket_id);
        });

        this.simplepeer.on('error', (err) => {
            console.log(err);
        });
    }

    send(data) {
        if (this.connected) {
            this.simplepeer.send(data);
        }
    }

    addStream(stream) {
        this.simplepeer.addStream(stream);
    }

    inputsignal(sig) {
        this.simplepeer.signal(sig);
    }

    setMediaBitrate(sdp, bitrate, mediaType = 'video') {
        var lines = sdp.split("\n");
        var line = -1;
        for (var i = 0; i < lines.length; i++) {
            if (lines[i].indexOf("m=" + mediaType) === 0) {
                line = i;
                break;
            }
        }

        if (line === -1) return sdp;

        line++;

        while (lines[line].indexOf("i=") === 0 || lines[line].indexOf("c=") === 0) {
            line++;
        }

        if (lines[line].indexOf("b") === 0) {
            lines[line] = "b=AS:" + bitrate;
            return lines.join("\n");
        }

        var newLines = lines.slice(0, line)
        newLines.push("b=AS:" + bitrate)
        newLines = newLines.concat(lines.slice(line))
        return newLines.join("\n");
    }
}
