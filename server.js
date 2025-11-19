// server.js
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.use(express.static("public")); // クライアントを配信

// ルームごとのゲーム状態
// state[roomId] = { board: Array(9).fill(null), turn:'X', players:{}, started:false }
const state = {};

io.on("connection", (socket) => {
  socket.on("join", ({ roomId }) => {
    if (!roomId) return;

    socket.join(roomId);
    if (!state[roomId]) {
      state[roomId] = {
        board: Array(9).fill(null),
        turn: "X",
        players: {}, // socket.id => 'X' or 'O'
        started: false,
        winner: null
      };
    }

    const room = state[roomId];

    // X, O を順番に割り当て（最大2人）
    if (!Object.values(room.players).includes("X")) room.players[socket.id] = "X";
    else if (!Object.values(room.players).includes("O")) room.players[socket.id] = "O";

    // 満員で開始
    room.started = Object.keys(room.players).length >= 2;

    io.to(roomId).emit("state", room);

    socket.on("move", (idx) => {
      const r = state[roomId];
      if (!r || r.winner) return;
      const me = r.players[socket.id];
      if (!me || me !== r.turn) return;       // 手番チェック
      if (idx < 0 || idx > 8 || r.board[idx]) return;

      r.board[idx] = me;

      // 勝ち判定
      const lines = [
        [0,1,2],[3,4,5],[6,7,8],
        [0,3,6],[1,4,7],[2,5,8],
        [0,4,8],[2,4,6]
      ];
      const win = lines.find(([a,b,c]) => r.board[a] && r.board[a] === r.board[b] && r.board[a] === r.board[c]);
      if (win) {
        r.winner = r.board[win[0]];
      } else if (r.board.every(Boolean)) {
        r.winner = "draw";
      } else {
        r.turn = r.turn === "X" ? "O" : "X";
      }

      io.to(roomId).emit("state", r);
    });

    socket.on("reset", () => {
      const r = state[roomId];
      if (!r) return;
      r.board = Array(9).fill(null);
      r.turn = "X";
      r.winner = null;
      io.to(roomId).emit("state", r);
    });

    socket.on("disconnect", () => {
      const r = state[roomId];
      if (!r) return;
      delete r.players[socket.id];
      r.started = Object.keys(r.players).length >= 2;
      io.to(roomId).emit("state", r);
    });
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log("listening on http://localhost:" + PORT);
});
