(() => {
  const canvas = document.querySelector("#game");
  const ctx = canvas.getContext("2d");
  const overlay = document.querySelector("#overlay");
  const playButton = document.querySelector("#play-button");
  const restartButton = document.querySelector("#restart-button");
  const scoreElement = document.querySelector("#score");
  const timerElement = document.querySelector("#timer");
  const moodText = document.querySelector("#mood-text");
  const overlayIcon = document.querySelector("#overlay-icon");
  const overlayKicker = document.querySelector("#overlay-kicker");
  const overlayTitle = document.querySelector("#overlay-title");
  const overlayCopy = document.querySelector("#overlay-copy");
  const directions = {
    up: [0, -1],
    down: [0, 1],
    left: [-1, 0],
    right: [1, 0],
  };
  const keysDown = new Set();
  const touchDirections = new Set();
  const colors = ["#f3a55d", "#8c78bd", "#db7382", "#53a8a0", "#e0bd54", "#7198d0"];
  const lemurCount = colors.length;
  const field = { width: 960, height: 600, inset: 52 };
  const player = { x: 480, y: 300, radius: 19, speed: 245 };
  let lemurs = [];
  let score = 0;
  let timeLeft = 45;
  let state = "ready";
  let elapsed = 0;
  let previousFrame = 0;
  let animationId = 0;
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    scale = Math.min(rect.width / field.width, rect.height / field.height);
    offsetX = (rect.width - field.width * scale) / 2;
    offsetY = (rect.height - field.height * scale) / 2;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function startGame() {
    score = 0;
    timeLeft = 45;
    elapsed = 0;
    player.x = field.width / 2;
    player.y = field.height / 2;
    lemurs = colors.map((color, index) => {
      const angle = (Math.PI * 2 * index) / lemurCount;
      return {
        x: 480 + Math.cos(angle) * 260,
        y: 300 + Math.sin(angle) * 170,
        angle: angle + Math.PI,
        color,
        caught: false,
        wiggle: Math.random() * Math.PI * 2,
      };
    });
    state = "playing";
    overlay.hidden = true;
    moodText.textContent = "Go get ’em!";
    updateHud();
    previousFrame = performance.now();
    cancelAnimationFrame(animationId);
    animationId = requestAnimationFrame(gameLoop);
  }

  function finishGame(won) {
    state = won ? "won" : "lost";
    overlayIcon.textContent = won ? "🏆" : "🌅";
    overlayKicker.textContent = won ? "YOU DID IT!" : "TIME FOR A BREATHER";
    overlayTitle.textContent = won ? "Tag, you’re amazing!" : "The lemurs got away!";
    overlayCopy.textContent = won
      ? "The whole troop is tagged. You’re officially the fastest feet in the jungle!"
      : `You tagged ${score} of ${lemurCount}. Those speedy tails are ready for a rematch!`;
    playButton.innerHTML = 'Play again <span aria-hidden="true">→</span>';
    overlay.hidden = false;
    moodText.textContent = won ? "Jungle champion!" : "One more round?";
    draw();
  }

  function updateHud() {
    scoreElement.innerHTML = `${score} <span>/ ${lemurCount}</span>`;
    timerElement.textContent = Math.ceil(timeLeft);
    timerElement.style.color = timeLeft <= 10 ? "#cf5e4d" : "";
  }

  function gameLoop(now) {
    const dt = Math.min((now - previousFrame) / 1000, 0.04);
    previousFrame = now;
    elapsed += dt;
    timeLeft = Math.max(0, timeLeft - dt);
    updatePlayer(dt);
    updateLemurs(dt);
    updateHud();
    draw();

    if (score === lemurCount) {
      finishGame(true);
    } else if (timeLeft <= 0) {
      finishGame(false);
    } else {
      animationId = requestAnimationFrame(gameLoop);
    }
  }

  function updatePlayer(dt) {
    let dx = 0;
    let dy = 0;
    if (keysDown.has("arrowup") || keysDown.has("w") || touchDirections.has("up")) dy -= 1;
    if (keysDown.has("arrowdown") || keysDown.has("s") || touchDirections.has("down")) dy += 1;
    if (keysDown.has("arrowleft") || keysDown.has("a") || touchDirections.has("left")) dx -= 1;
    if (keysDown.has("arrowright") || keysDown.has("d") || touchDirections.has("right")) dx += 1;

    const magnitude = Math.hypot(dx, dy) || 1;
    player.x += (dx / magnitude) * player.speed * dt;
    player.y += (dy / magnitude) * player.speed * dt;
    player.x = clamp(player.x, field.inset + player.radius, field.width - field.inset - player.radius);
    player.y = clamp(player.y, field.inset + player.radius, field.height - field.inset - player.radius);
  }

  function updateLemurs(dt) {
    for (const lemur of lemurs) {
      if (lemur.caught) continue;

      const dx = lemur.x - player.x;
      const dy = lemur.y - player.y;
      const distance = Math.hypot(dx, dy) || 1;
      const desiredAngle = Math.atan2(dy, dx);
      const turn = angleDifference(lemur.angle, desiredAngle);
      lemur.angle += clamp(turn, -3.2 * dt, 3.2 * dt);
      lemur.wiggle += dt * 13;

      const edgeX = Math.min(lemur.x - field.inset, field.width - field.inset - lemur.x);
      const edgeY = Math.min(lemur.y - field.inset, field.height - field.inset - lemur.y);
      if (edgeX < 100) lemur.angle = approachAngle(lemur.angle, lemur.x < field.width / 2 ? 0 : Math.PI, 3 * dt);
      if (edgeY < 100) lemur.angle = approachAngle(lemur.angle, lemur.y < field.height / 2 ? Math.PI / 2 : -Math.PI / 2, 3 * dt);

      const panic = distance < 190 ? 1 : 0;
      const speed = 80 + panic * 105 + Math.sin(lemur.wiggle) * 12;
      lemur.x += Math.cos(lemur.angle) * speed * dt;
      lemur.y += Math.sin(lemur.angle) * speed * dt;
      lemur.x = clamp(lemur.x, field.inset + 21, field.width - field.inset - 21);
      lemur.y = clamp(lemur.y, field.inset + 21, field.height - field.inset - 21);

      if (distance < 32) {
        lemur.caught = true;
        score += 1;
        moodText.textContent = score === lemurCount ? "You got everyone!" : "Got one! Keep going!";
        updateHud();
      }
    }
  }

  function draw() {
    const rect = canvas.getBoundingClientRect();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const dpr = canvas.width / rect.width || 1;
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offsetX, dpr * offsetY);

    drawClearing();
    for (const lemur of lemurs) {
      if (!lemur.caught) drawLemur(lemur.x, lemur.y, lemur.color, lemur.angle, lemur.wiggle, false);
    }
    drawLemur(player.x, player.y, "#f1a052", movementAngle(), elapsed * 13, true);
  }

  function drawClearing() {
    ctx.fillStyle = "#b8d993";
    ctx.fillRect(0, 0, field.width, field.height);

    const glow = ctx.createRadialGradient(480, 300, 70, 480, 300, 410);
    glow.addColorStop(0, "#d5e9a9");
    glow.addColorStop(1, "#b2d48a");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, field.width, field.height);

    for (let i = 0; i < 80; i += 1) {
      const x = (i * 137 + 41) % field.width;
      const y = (i * 89 + 27) % field.height;
      ctx.globalAlpha = 0.18 + (i % 3) * 0.04;
      ctx.fillStyle = i % 2 ? "#729f61" : "#f1e8a4";
      ctx.beginPath();
      ctx.ellipse(x, y, 2 + (i % 3), 1.2, i, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = "#77a965";
    ctx.fillRect(0, 0, field.width, 22);
    ctx.fillRect(0, field.height - 22, field.width, 22);
    ctx.fillRect(0, 0, 22, field.height);
    ctx.fillRect(field.width - 22, 0, 22, field.height);
    drawBush(55, 53, 1.1);
    drawBush(902, 71, 0.9);
    drawBush(91, 548, 0.9);
    drawBush(875, 536, 1.15);
    drawBush(271, 67, 0.55);
    drawBush(684, 535, 0.62);
    drawFlower(172, 142, "#fff1bd");
    drawFlower(771, 125, "#f7e6a2");
    drawFlower(206, 451, "#fff1bd");
    drawFlower(756, 421, "#f4b4a1");

    ctx.strokeStyle = "rgb(255 255 255 / 47%)";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.roundRect(34, 34, field.width - 68, field.height - 68, 23);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawBush(x, y, size) {
    ctx.fillStyle = "rgb(61 119 69 / 18%)";
    ctx.beginPath();
    ctx.ellipse(x + 2, y + 9, 31 * size, 12 * size, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const [ox, oy, radius, color] of [
      [-15, 0, 15, "#70a963"],
      [0, -8, 19, "#83b76e"],
      [17, 1, 14, "#619b5a"],
    ]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x + ox * size, y + oy * size, radius * size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawFlower(x, y, color) {
    ctx.fillStyle = "#e8d280";
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    for (let i = 0; i < 5; i += 1) {
      const angle = (Math.PI * 2 * i) / 5;
      ctx.beginPath();
      ctx.arc(x + Math.cos(angle) * 5, y + Math.sin(angle) * 5, 3.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawLemur(x, y, color, angle, wiggle, isPlayer) {
    const bob = Math.sin(wiggle) * 1.5;
    ctx.save();
    ctx.translate(x, y + bob);

    if (isPlayer) {
      ctx.strokeStyle = "rgb(255 253 244 / 90%)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 26 + Math.sin(wiggle * 0.25) * 1.2, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = "rgb(49 79 46 / 18%)";
    ctx.beginPath();
    ctx.ellipse(1, 11, 17, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.rotate(angle + Math.PI);
    ctx.strokeStyle = "#f4eed5";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-9, 4);
    ctx.bezierCurveTo(-22, 12 + Math.sin(wiggle) * 2, -24, -12, -38, -7);
    ctx.stroke();
    ctx.strokeStyle = "#383d39";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-13, 5);
    ctx.bezierCurveTo(-23, 10 + Math.sin(wiggle) * 2, -26, -10, -38, -7);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 2, 15, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -10, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f4eed5";
    ctx.beginPath();
    ctx.arc(-9, -18, 5, 0, Math.PI * 2);
    ctx.arc(9, -18, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#383d39";
    ctx.beginPath();
    ctx.arc(-9, -18, 2.3, 0, Math.PI * 2);
    ctx.arc(9, -18, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f4eed5";
    ctx.beginPath();
    ctx.ellipse(0, -7, 8, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#303832";
    ctx.beginPath();
    ctx.arc(-3.2, -9, 1.4, 0, Math.PI * 2);
    ctx.arc(3.2, -9, 1.4, 0, Math.PI * 2);
    ctx.arc(0, -5, 1.8, 0, Math.PI * 2);
    ctx.fill();

    if (isPlayer) {
      ctx.fillStyle = "#fff8d5";
      ctx.beginPath();
      ctx.roundRect(-17, -34, 34, 13, 6);
      ctx.fill();
      ctx.fillStyle = "#356b46";
      ctx.font = "800 8px 'Trebuchet MS', Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("YOU", 0, -27);
    }

    ctx.restore();
  }

  function movementAngle() {
    let dx = 0;
    let dy = 0;
    if (keysDown.has("arrowup") || keysDown.has("w") || touchDirections.has("up")) dy -= 1;
    if (keysDown.has("arrowdown") || keysDown.has("s") || touchDirections.has("down")) dy += 1;
    if (keysDown.has("arrowleft") || keysDown.has("a") || touchDirections.has("left")) dx -= 1;
    if (keysDown.has("arrowright") || keysDown.has("d") || touchDirections.has("right")) dx += 1;
    return dx || dy ? Math.atan2(dy, dx) : 0;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function angleDifference(from, to) {
    return Math.atan2(Math.sin(to - from), Math.cos(to - from));
  }

  function approachAngle(from, to, amount) {
    return from + clamp(angleDifference(from, to), -amount, amount);
  }

  playButton.addEventListener("click", startGame);
  restartButton.addEventListener("click", startGame);
  window.addEventListener("resize", resizeCanvas);
  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
    if (state !== "playing" && (key === "enter" || key === " ")) {
      startGame();
      return;
    }
    keysDown.add(key);
  });
  window.addEventListener("keyup", (event) => keysDown.delete(event.key.toLowerCase()));
  window.addEventListener("blur", () => {
    keysDown.clear();
    touchDirections.clear();
  });

  document.querySelectorAll("[data-direction]").forEach((button) => {
    const direction = button.dataset.direction;
    const release = () => touchDirections.delete(direction);
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      touchDirections.add(direction);
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
    button.addEventListener("contextmenu", (event) => event.preventDefault());
  });

  resizeCanvas();
})();
