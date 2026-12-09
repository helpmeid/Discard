(() => {
  "use strict";

  // A level number is a seed, so everyone gets the same board for that level.
  function generate(level) {
    const size = level < 4 ? 4 : level < 9 ? 5 : level < 16 ? 6 :
      level < 26 ? 7 : level < 40 ? 8 : level < 60 ? 9 : 10;
    let seed = (level ^ 0x86120b4f) >>> 0;
    function random(limit) {
      seed = (seed + 0x6D2B79F5) >>> 0;
      let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
      return ((value ^ (value >>> 14)) >>> 0) % limit;
    }
    const count = size * size;
    const adjacent = Array.from({ length: count }, (_, index) => [
      ...(index >= size ? [index - size] : []),
      ...(index < count - size ? [index + size] : []),
      ...(index % size ? [index - 1] : []),
      ...(index % size !== size - 1 ? [index + 1] : [])
    ]);
    const cats = [];
    function plantCats(row, columns, last) {
      if (row === size) return true;
      const choices = [];
      for (let col = 0; col < size; col++) {
        if (!(columns & (1 << col)) && Math.abs(last - col) > 1) choices.push(col);
      }
      while (choices.length) {
        const col = choices.splice(random(choices.length), 1)[0];
        cats[row] = row * size + col;
        if (plantCats(row + 1, columns | (1 << col), col)) return true;
      }
      return false;
    }
    plantCats(0, 0, -3);
    const catSet = new Set(cats);
    // Single-cell starter regions force the first n-1 cats and the final row and column.
    const regions = Array(count).fill(size - 1);
    const sizes = Array(size).fill(1);
    sizes[size - 1] = count - (size - 1);
    cats.forEach((cell, id) => { regions[cell] = id; });

    function connected(id, removed) {
      if (sizes[id] <= 2) return true;
      const queue = [cats[id]];
      const seen = new Uint8Array(count);
      seen[queue[0]] = 1;
      for (let i = 0; i < queue.length; i++) {
        for (const cell of adjacent[queue[i]]) {
          if (cell !== removed && regions[cell] === id && !seen[cell]) {
            seen[cell] = 1;
            queue.push(cell);
          }
        }
      }
      return queue.length === sizes[id] - 1;
    }

    function measure() {
      let solutions = 0;
      let branches = 0;
      function search(row, columns, used, last) {
        if (row === size) {
          solutions++;
          return;
        }
        const aroundLast = last <= 0 ? 0 : 7 << (last - 1);
        let choices = ((1 << size) - 1) & ~(columns | (last === 0 ? 3 : aroundLast));
        while (choices && solutions < 2 && branches < 5500) {
          const column = choices & -choices;
          choices ^= column;
          const col = 31 - Math.clz32(column);
          const region = 1 << regions[row * size + col];
          if ((columns & column) || (used & region) || Math.abs(last - col) <= 1) continue;
          branches++;
          search(row + 1, columns | column, used | region, col);
        }
      }
      search(0, 0, 0, -3);
      return solutions === 1 && branches < 5500 ? branches : 0;
    }

    const score = branches => {
      const singletonCost = level >= 9 ? 12 : level >= 4 ? 6 : 2;
      return sizes.reduce((sum, area) => sum + Math.sqrt(area) - (area === 1 ? singletonCost : 0), 0)
        + Math.log1p(branches) * (level >= 16 ? 2.5 : 1.1);
    };
    let currentScore = score(measure());
    let bestScore = currentScore;
    let best = regions.slice();
    const iterations = 100 + Math.min(400, size * size * 5 + Math.min(60, level));
    for (let i = 0; i < iterations; i++) {
      const cell = random(count);
      if (catSet.has(cell)) continue;
      const from = regions[cell];
      const nearby = adjacent[cell].filter(other => regions[other] !== from);
      if (!nearby.length || !connected(from, cell)) continue;
      const to = regions[nearby[random(nearby.length)]];
      regions[cell] = to;
      sizes[from]--;
      sizes[to]++;
      const branches = measure();
      const nextScore = score(branches);
      // Occasional small detours let the generator find less obvious shapes.
      const detour = i < iterations * 0.8 && nextScore + 1.8 > currentScore && random(100) < 23;
      if (branches && (nextScore >= currentScore || detour)) {
        currentScore = nextScore;
        if (currentScore >= bestScore) {
          best = regions.slice();
          bestScore = currentScore;
        }
      } else {
        regions[cell] = from;
        sizes[to]--;
        sizes[from]++;
      }
    }
    return { size, regions: best, cats };
  }

  window.generateDiscardCatPuzzle = generate;
})();
