(() => {
  "use strict";

  const zones = [
    { name: "Training Yard", unlock: 0, gate: 35, egg: 3, sky: "#1e3860", ground: "#6fe6ad" },
    { name: "Cloudworks", unlock: 150, gate: 155, egg: 12, sky: "#34558f", ground: "#8ce6ff" },
    { name: "Molten Heights", unlock: 420, gate: 430, egg: 35, sky: "#602c51", ground: "#ffaa68" },
    { name: "Lunar Outpost", unlock: 950, gate: 970, egg: 80, sky: "#272354", ground: "#cdb0ff" }
  ];
  const pets = [
    ["Slate Pup", "Common", "🐶", 0.12], ["Copper Kit", "Rare", "🐱", 0.25], ["Jade Gecko", "Epic", "🦎", 0.44], ["Brick Dragon", "Legendary", "🐲", 0.70],
    ["Puffin Pilot", "Common", "🐧", 0.38], ["Cloud Fox", "Rare", "🦊", 0.61], ["Storm Owl", "Epic", "🦉", 0.90], ["Sky Serpent", "Legendary", "🐉", 1.30],
    ["Cinder Cub", "Common", "🐻", 0.76], ["Lava Toad", "Rare", "🐸", 1.0], ["Ember Bat", "Epic", "🦇", 1.40], ["Solar Roc", "Legendary", "🦅", 1.90],
    ["Moon Hare", "Common", "🐰", 1.25], ["Orbit Octopus", "Rare", "🐙", 1.65], ["Nebula Wolf", "Epic", "🐺", 2.15], ["Cosmic Moth", "Legendary", "🦋", 2.80]
  ];
  const number = value => Number.isFinite(value) ? Math.min(100000000, Math.max(0, Math.floor(value))) : 0;
  const compact = value => value.toLocaleString();
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

  window.openDiscardBrickToss = ({ play, actions, status, rules, button, profile }) => {
    const key = "discard-brick-toss-v2:" + profile;
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(key) || "{}") || {}; } catch {}
    const owned = Array.from({ length: pets.length }, (_, id) => number(saved.owned?.[id]));
    const equipped = Array.isArray(saved.equipped)
      ? [...new Set(saved.equipped.filter(id => owned[id] && Number.isInteger(id)))].slice(0, 3) : [];
    const data = { strength: number(saved.strength), wins: number(saved.wins),
      best: number(saved.best), total: number(saved.total), throws: number(saved.throws), owned, equipped };
    const save = () => { try { localStorage.setItem(key, JSON.stringify(data)); } catch {} };
    let zone = 0, angle = 43, phase = "ready", phaseStart = 0, last = 0, flight, raf, trainings = 0;
    let tab = "eggs";
    let canvasDirty = true;
    const element = (tag, className, content = "") => {
      const node = document.createElement(tag);
      node.className = className;
      node.textContent = content;
      return node;
    };
    const hud = element("div", "toss-hud");
    const canvas = element("canvas", "toss-canvas");
    canvas.width = 720;
    canvas.height = 248;
    canvas.setAttribute("aria-label", "Animated distance-throwing range");
    const ctx = canvas.getContext("2d");
    const meter = element("meter", "toss-meter");
    meter.min = 0;
    meter.max = 1;
    meter.optimum = 1;
    meter.low = 0.55;
    meter.high = 0.90;
    meter.setAttribute("aria-label", "Timing meter. Aim for 90 percent or higher.");
    const timingTrack = element("div", "toss-timing");
    const sweetSpot = element("span", "toss-sweet-spot");
    sweetSpot.setAttribute("aria-hidden", "true");
    timingTrack.append(meter, sweetSpot);
    const estimate = element("div", "toss-estimate");
    const controls = element("div", "toss-controls");
    const aim = element("input", "toss-angle");
    aim.type = "range";
    aim.min = 24;
    aim.max = 66;
    aim.value = angle;
    aim.setAttribute("aria-label", "Throw angle");
    aim.oninput = () => {
      angle = Number(aim.value);
      angleLabel.textContent = "Angle " + angle + "°";
      updateEstimate();
    };
    const angleLabel = element("label", "toss-angle-label", "Angle 43°");
    aim.id = "discardTossAngle";
    angleLabel.htmlFor = aim.id;
    const launch = button("Charge throw", () => activate("throw"));
    const train = button("Train strength", () => activate("train"));
    const runInfo = element("p", "toss-run", "Time your release near the top of the meter.");
    const shop = element("section", "toss-shop");
    shop.setAttribute("aria-label", "Brick Toss shop");
    const tabs = element("div", "toss-controls");
    const shelf = element("div", "toss-shelf");
    const shopMessage = element("p", "toss-message");
    shopMessage.setAttribute("role", "status");
    const pages = [
      ["eggs", "Egg shop"], ["pets", "My pets"], ["zones", "Zones"]
    ].map(([id, label]) => {
      const node = button(label, () => {
        tab = id;
        shopMessage.textContent = "";
        drawShop();
      });
      tabs.append(node);
      return [id, node];
    });
    controls.append(launch, train, angleLabel, aim);
    shop.append(tabs, shopMessage, shelf);
    play.append(hud, canvas, timingTrack, controls, estimate, runInfo, shop);

    const petPower = id => pets[id][3] * (1 + Math.min(10, Math.max(0, data.owned[id] - 1)) * 0.05);
    const boost = () => data.equipped.reduce((total, id) => total + petPower(id), 0);
    const charge = time => 1 - Math.abs((Math.max(0, time - phaseStart) / 850) % 2 - 1);
    function drawHud() {
      updateEstimate();
      hud.replaceChildren(...[
        ["Strength", data.strength], ["Wins", data.wins], ["Best distance", compact(data.best) + " m"],
        ["Pet power", "+" + Math.round(boost() * 100) + "%"]
      ].map(([label, value]) => {
        const stat = element("div", "toss-stat", label);
        stat.prepend(element("strong", "", String(value)));
        return stat;
      }));
    }
    function describeZone() {
      const area = zones[zone];
      status.textContent = area.name + " · First win line " + area.gate + " m";
      const next = zones[zone + 1];
      rules.textContent = next ? "Train, throw for wins, and hatch pets. Reach " + next.unlock +
        " m to unlock " + next.name + "." : "Train, hatch pets, and chase your longest throw.";
    }
    function drawShop() {
      pages.forEach(([id, node]) => node.setAttribute("aria-pressed", String(tab === id)));
      shelf.replaceChildren();
      if (tab === "eggs") {
        const area = zones[zone];
        const card = element("article", "toss-card");
        card.append(element("strong", "", "🥚 " + area.name + " Egg"),
          element("p", "", "Common 60% · Rare 27% · Epic 10% · Legendary 3%"),
          element("p", "", "Extra copies increase that pet’s power."));
        const hatch = button("Hatch · " + area.egg + " wins", () => {
          if (data.wins < area.egg) return;
          const roll = Math.random();
          const id = zone * 4 + (roll < 0.60 ? 0 : roll < 0.87 ? 1 : roll < 0.97 ? 2 : 3);
          data.wins -= area.egg;
          const isNew = !data.owned[id];
          data.owned[id]++;
          if (isNew && data.equipped.length < 3) data.equipped.push(id);
          save();
          drawHud();
          const [name, rarity, icon] = pets[id];
          shopMessage.textContent = icon + " Hatched " + name + " · " + rarity + " · +" + Math.round(petPower(id) * 100) + "% power";
          hatch.disabled = data.wins < area.egg;
        });
        hatch.disabled = data.wins < area.egg;
        card.append(hatch);
        shelf.append(card);
      } else if (tab === "pets") {
        shelf.append(element("p", "toss-collection", data.equipped.length + "/3 equipped · " +
          data.owned.filter(Boolean).length + "/" + pets.length + " discovered"));
        data.owned.forEach((copies, id) => {
          if (!copies) return;
          const [name, rarity, icon] = pets[id];
          const active = data.equipped.includes(id);
          const card = element("article", "toss-card");
          card.append(element("strong", "", icon + " " + name),
            element("p", "", rarity + " · +" + Math.round(petPower(id) * 100) + "% power · Owned " + copies));
          const toggle = button(active ? "Unequip" : "Equip", () => {
            const index = data.equipped.indexOf(id);
            if (index >= 0) data.equipped.splice(index, 1);
            else if (data.equipped.length < 3) data.equipped.push(id);
            save();
            drawHud();
            drawShop();
          });
          toggle.disabled = !active && data.equipped.length >= 3;
          card.append(toggle);
          shelf.append(card);
        });
      } else {
        shelf.append(element("p", "toss-collection", compact(data.total) + " lifetime wins · " + compact(data.throws) + " throws"));
        zones.forEach((area, id) => {
          const card = element("article", "toss-card");
          card.append(element("strong", "", area.name), element("p", "", "First win line " + area.gate + " m"));
          const travel = button(id === zone ? "Current zone" : data.best < area.unlock ? "Reach " + area.unlock + " m" : "Travel", () => {
            if (phase !== "ready" || data.best < area.unlock) return;
            zone = id;
            flight = null;
            last = 0;
            data.zone = zone;
            save();
            describeZone();
            drawShop();
          });
          travel.disabled = id === zone || data.best < area.unlock || phase !== "ready";
          card.append(travel);
          shelf.append(card);
        });
      }
    }
    function setPhase(next) {
      phase = next;
      phaseStart = performance.now();
      launch.textContent = phase === "throw" ? "Release!" : "Charge throw";
      train.textContent = phase === "train" ? "Lift now!" : "Train strength";
      launch.disabled = phase === "flight" || phase === "train";
      train.disabled = phase === "flight" || phase === "throw";
      aim.disabled = phase !== "ready";
      if (tab === "zones") drawShop();
    }
    function trajectory(timing) {
      const radians = angle * Math.PI / 180;
      const velocity = (24 + 3.25 * Math.sqrt(data.strength)) * (1 + boost()) * (0.55 + timing * 0.45);
      const vx = Math.cos(radians) * velocity;
      const vy = Math.sin(radians) * velocity;
      const duration = (vy + Math.sqrt(vy * vy + 2 * 12 * 2)) / 12;
      return { vx, vy, duration, timing };
    }
    function updateEstimate() {
      const bestShot = trajectory(1);
      estimate.textContent = "Perfect release: up to " + compact(number(bestShot.vx * bestShot.duration)) + " m";
    }

    function activate(action) {
      if (phase === "ready") {
        setPhase(action);
        runInfo.textContent = action === "throw" ? "Release near the top for maximum distance." : "Lift near the top to gain more strength.";
        return;
      }
      if (phase !== action) return;
      const timing = charge(performance.now());
      if (action === "train") {
        const gain = Math.max(1, Math.round((2 + zone) * (0.6 + timing * 1.5) * (1 + boost() / 4)));
        trainings++;
        data.strength = number(data.strength + gain);
        save();
        drawHud();
        runInfo.textContent = "+" + gain + " strength · " + Math.round(timing * 100) + "% timing · " +
          trainings + " lifts this session";
        setPhase("ready");
        return;
      }
      flight = trajectory(timing);
      last = 0;
      setPhase("flight");
      runInfo.textContent = "In flight…";
    }
    function land() {
      const area = zones[zone];
      last = number(flight.vx * flight.duration);
      const reward = Math.min(100000, Math.floor(last / area.gate) * (zone + 1));
      const previousBest = data.best;
      canvasDirty = true;
      data.best = Math.max(data.best, last);
      data.wins = number(data.wins + reward);
      data.total = number(data.total + reward);
      data.throws = number(data.throws + 1);
      save();
      drawHud();
      drawShop();
      setPhase("ready");
      if (reward && !window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
        runInfo.animate?.([{ transform: "scale(.98)", opacity: .65 }, { transform: "scale(1)", opacity: 1 }], { duration: 240 });
      }
      runInfo.textContent = compact(last) + " m · +" + compact(reward) + " wins · " +
        Math.round(flight.timing * 100) + "% timing" + (last > previousBest ? " · New best!" : "") +
        zones.filter(item => item.unlock > previousBest && item.unlock <= last).map(item => " · Unlocked " + item.name).join("");
    }

    function paint(time) {
      const area = zones[zone];
      const t = phase === "flight" ? Math.min(flight.duration,
        Math.max(0, time - phaseStart) / 1000 * Math.max(1, flight.duration / 3.4)) : 0;
      if (phase === "flight" && t >= flight.duration) land();
      if (phase === "throw" || phase === "train") meter.value = charge(time);
      else if (phase === "ready") meter.value = 0;
      if (ctx && (phase === "flight" || canvasDirty)) {
        canvasDirty = false;
        const x = phase === "flight" ? flight.vx * t : last;
        const altitude = phase === "flight" ? Math.max(0, 2 + flight.vy * t - 6 * t * t) : 0;
        const scale = clamp(560 / (area.gate * 2), 0.08, 7);
        const origin = 83 - Math.max(0, x * scale - 285);
        ctx.fillStyle = area.sky;
        ctx.fillRect(0, 0, 720, 248);
        ctx.fillStyle = "#ffffff18";
        ctx.fillRect(0, 0, 720, 54);
        for (let i = 0; i < 35; i++) {
          const offset = ((i * 139 + origin * .08) % 760 + 760) % 760;
          ctx.fillRect(offset, (i * 23 + 41) % 132, i % 5 ? 2 : 4, i % 5 ? 2 : 4);
        }
        ctx.fillStyle = "#ffffff26";
        for (let i = 0; i < 13; i++) {
          const offset = ((i * 117 + origin * 0.20) % 830 + 830) % 830 - 60;
          const height = ((i * 31) % 85) + 20;
          ctx.fillRect(offset, 195 - height, 58, height);
          ctx.fillRect(offset + 8, 190 - height, 33, 5);
        }
        ctx.fillStyle = area.ground;
        ctx.fillRect(0, 196, 720, 5);
        ctx.fillStyle = "#111b33";
        ctx.fillRect(0, 201, 720, 47);
        ctx.font = "bold 14px system-ui";
        for (let i = Math.max(0, Math.floor(-origin / (area.gate * scale))); i * area.gate * scale + origin < 720; i++) {
          const line = i * area.gate * scale + origin;
          ctx.fillStyle = i ? "#ffe8a5" : "#f6f8ff";
          ctx.fillRect(line, 184, 2, 18);
          ctx.fillText(compact(i * area.gate) + " m", line + 4, 224);
        }
        const avatarX = origin - 36;
        ctx.fillStyle = "#97eeff";
        ctx.fillRect(avatarX, 150, 20, 22);
        ctx.fillStyle = "#ac8eff";
        ctx.fillRect(avatarX - 5, 173, 30, 15);
        ctx.fillStyle = "#8ba9ef";
        ctx.fillRect(avatarX, 188, 8, 8);
        ctx.fillRect(avatarX + 12, 188, 8, 8);
        const blockX = origin + x * scale;
        const blockY = clamp(186 - altitude * scale * 0.68, 43, 186);
        if (phase === "flight") {
          for (let i = 6; i > 0; i--) {
            const old = Math.max(0, t - Math.min(0.055, flight.duration / 90) * i);
            const trailX = origin + flight.vx * old * scale;
            const trailY = clamp(186 - (2 + flight.vy * old - 6 * old * old) * scale * .68, 43, 186);
            ctx.fillStyle = "rgba(255,191,118," + (.36 - i * .045) + ")";
            ctx.fillRect(trailX - 4, trailY - 4, 8, 8);
          }
        }
        ctx.save();
        ctx.translate(blockX, blockY);
        if (phase === "flight") ctx.rotate(t * 8);
        ctx.fillStyle = "#e87137";
        ctx.fillRect(-11, -10, 22, 20);
        ctx.fillStyle = "#ffd597";
        ctx.fillRect(-11, -10, 22, 5);
        ctx.restore();
        ctx.fillStyle = "#ffffff";
        ctx.fillText(phase === "flight" || last ? compact(Math.floor(x)) + " m" : "THROW RANGE", 16, 25);
      }
      if (phase === "flight" || phase === "train" || phase === "throw") raf = requestAnimationFrame(paint);
    }
    const redraw = () => {
      canvasDirty = true;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(paint);
    };
    controls.addEventListener("click", redraw);
    shop.addEventListener("click", redraw);
    aim.addEventListener("input", redraw);
    zone = Number.isInteger(saved.zone) && zones[saved.zone]?.unlock <= data.best ? saved.zone : 0;
    describeZone();
    drawHud();
    drawShop();
    redraw();
    return () => cancelAnimationFrame(raf);
  };
})();
