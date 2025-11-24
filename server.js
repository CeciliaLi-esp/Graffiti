// Import necessary modules
const express = require('express');
const http = require('http');
const socketIo = require('socket.io');

// Initialize Express app and HTTP server
const app = express();
const server = http.createServer(app);

// Initialize Socket.IO with the server
const io = socketIo(server);

// Define a list of graffiti image filenames
const graffitiImages = [
    "dance.jpg", "kiss.jpg", "astronaut.jpg",
    "birds.jpg", "pink-giant.jpg", "dog.png"
];
let currentGraffiti = null; // Stores the filename of the graffiti chosen for the current round

// Stores the socket ID of the client currently assigned to each role
let roles = {
    artist: null,
    p1: null, // Performer 1
    p2: null  // Performer 2
};

// Stores all currently connected client socket IDs
let connectedClients = {};

// Serve static files from the 'public' directory
app.use(express.static('public'));

// Socket.IO connection event handler
io.on('connection', (socket) => {
    console.log('A user connected:', socket.id);
    connectedClients[socket.id] = true; // Add client to connected list

    // Send the current role assignments to the newly connected client
    socket.emit('roleUpdate', roles);

    // Handle role request from a client
    socket.on('requestRole', (role) => {
        if (roles[role] === null) { // Check if the requested role is available
            roles[role] = socket.id; // Assign the role to this client
            socket.emit('roleAssigned', role); // Confirm role assignment to the client
            io.emit('roleUpdate', roles); // Broadcast updated roles to all clients
            console.log(`${socket.id} assigned as ${role}`);

            // If a Performer role is assigned and a graffiti image is already chosen, send it
            if ((role === 'p1' || role === 'p2') && currentGraffiti) {
                socket.emit('receiveGraffiti', currentGraffiti);
            }
        } else {
            socket.emit('roleDenied'); // Deny role if already taken
            console.log(`${socket.id} denied role ${role} (already taken by ${roles[role]})`);
        }
    });

    // Handle 'startRound' request (only from the Artist)
    socket.on('startRound', () => {
        if (socket.id === roles.artist) { // Ensure only the Artist can start a round
            // Randomly select a graffiti image for the round
            currentGraffiti = graffitiImages[Math.floor(Math.random() * graffitiImages.length)];
            io.emit('receiveGraffiti', currentGraffiti); // Send the chosen graffiti to all clients
            io.emit('roundStarted'); // Notify all clients that the round has started
            console.log(`Round started by Artist ${socket.id} with graffiti: ${currentGraffiti}`);
        }
    });

    // Handle drawing data from the Artist
    socket.on('draw', (data) => {
        if (socket.id === roles.artist) { // Ensure only the Artist can send drawing data
            io.emit('remoteDraw', data); // Broadcast drawing data to all clients
        }
    });

    // Handle 'eraseAll' command from the Artist (e.g., drawing in forbidden area)
    socket.on('eraseAll', () => {
        if (socket.id === roles.artist) { // Ensure only the Artist can send erase command
            io.emit('clearCanvas'); // Broadcast canvas clear command to all clients
        }
    });

    // Handle 'roundEnded' event from the Artist when the timer runs out
    socket.on('roundEnded', () => {
        // This event signifies the end of the drawing phase, triggering result display
        io.emit('roundFinished', { originalGraffiti: currentGraffiti }); // Notify all clients to show results
        console.log('Round finished, preparing for comparison.');
    });

    // Handle request to restart the game from any client (e.g., after viewing results)
    socket.on('requestRestart', () => {
        console.log('Game restart requested.');
        resetGame(); // Reset server-side game state
        io.emit('gameReset'); // Notify all clients to reset their game state
        io.emit('roleUpdate', roles); // Update role buttons for new players
    });

    // Handle client disconnection
    socket.on('disconnect', () => {
        console.log('A user disconnected:', socket.id);
        delete connectedClients[socket.id]; // Remove client from connected list

        // If the disconnected client held a role, free up that role
        for (const role in roles) {
            if (roles[role] === socket.id) {
                roles[role] = null;
                io.emit('roleUpdate', roles); // Broadcast updated roles to all clients
                console.log(`${socket.id} (was ${role}) disconnected.`);
            }
        }
        // If all players disconnect, reset the entire game state
        if (Object.keys(connectedClients).length === 0) {
            resetGame();
            io.emit('gameReset'); // Ensure all clients also reset if they reconnect later
        }
    });
});

// Function to reset the server's game state
function resetGame() {
    roles = { artist: null, p1: null, p2: null }; // Clear all assigned roles
    currentGraffiti = null; // Clear the current graffiti
    console.log('Server game state reset.');
}

// Define the port the server will listen on
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
});