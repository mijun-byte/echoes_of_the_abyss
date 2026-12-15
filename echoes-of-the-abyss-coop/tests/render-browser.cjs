// Le rendu allégé dans un vrai navigateur : node tests/render-browser.cjs (Playwright + Chromium).
// Les reflets d'eau du sol sont maintenant posés au pixel près, à partir de motifs agrandis une
// seule fois : ils doivent rester comme avant à l'œil. On les compare, image par image, à
// l'ancienne façon de les dessiner (motif agrandi à chaque image), dans plusieurs biomes et à
// plusieurs instants. De même pour les halos colorés, peints au quart de la résolution puis
// étirés, comparés aux halos peints un par un en grand, dans une grande mêlée. Une vraie image
// de jeu qui tremble reste décalée d'un nombre entier de pixels. Les temps mesurés (dessin
// compris) sont affichés, sans servir de critère : ils dépendent de la machine.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { createGameServer, chromiumOptions } = require('./harness.cjs');
const server = createGameServer(`{get game(){return game}}`);

(async () => {
  let browser;
  try {
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    browser = await chromium.launch(chromiumOptions());
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }),
      errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      // La boucle d'images est arrêtée : le test dessine lui-même.
      window.requestAnimationFrame = () => 0;
      localStorage.setItem('echoesAbyssMetaV2', JSON.stringify({ tutorialDone: true }));
    });
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.waitForFunction(() => window.__test, null, { timeout: 60000 });

    const res = await page.evaluate(() => {
      // L'ancienne façon : le motif de 128 pixels agrandi à chaque image, décalage fractionnaire.
      const before = (t, b) => {
        const tex = causticTexture(b.accent);
        X.save();
        X.beginPath();
        X.rect(60, 60, W - 120, H - 120);
        X.clip();
        X.globalCompositeOperation = 'lighter';
        for (const [s, vx, vy, a] of [
          [1.9, 11, 7, 0.07],
          [2.6, -8, 5, 0.045],
        ]) {
          X.save();
          X.globalAlpha = a;
          X.translate((t * vx) % (128 * s), (t * vy) % (128 * s));
          X.scale(s, s);
          X.fillStyle = X.createPattern(tex, 'repeat');
          X.fillRect(-128, -128, W / s + 256, H / s + 256);
          X.restore();
        }
        X.restore();
      };
      const black = () => {
        X.save();
        X.setTransform(1, 0, 0, 1, 0, 0);
        X.globalAlpha = 1;
        X.globalCompositeOperation = 'source-over';
        X.fillStyle = '#000';
        X.fillRect(0, 0, W, H);
        X.restore();
      };
      const shot = (draw, t, b) => {
        black();
        draw(t, b);
        return X.getImageData(0, 0, W, H).data;
      };
      const cases = [];
      // Les trois biomes (un par étage, en boucle). La tuile fait 243 pixels au lieu de 243,2 :
      // à chaque tour, le motif prend 0,2 pixel d'avance sur l'ancien, sans changer d'aspect ni de
      // vitesse. On compare donc pendant les premiers tours, où les deux restent en phase.
      for (const floor of [1, 2, 3])
        for (const t of [0, 3.7, 17.3, 41.25]) {
          const b = biomeOf(floor),
            old = shot(before, t, b),
            now = shot(drawCaustics, t, b);
          let max = 0,
            sum = 0,
            off = 0,
            lit = 0,
            n = 0;
          for (let i = 0; i < old.length; i += 4)
            for (let c = 0; c < 3; c++) {
              const d = Math.abs(now[i + c] - old[i + c]);
              max = Math.max(max, d);
              sum += d;
              if (d > 3) off++;
              lit += now[i + c];
              n++;
            }
          cases.push({ floor, t, max, mean: sum / n, off: off / n, lit: lit / n });
        }
      // Le temps de chaque façon, dessin compris (lire un pixel force le dessin).
      const time = draw => {
        const b = biomeOf(1);
        X.getImageData(0, 0, 1, 1);
        const t0 = performance.now();
        for (let i = 0; i < 60; i++) {
          draw(1 + i / 60, b);
          X.getImageData(0, 0, 1, 1);
        }
        return (performance.now() - t0) / 60;
      };
      time(before);
      time(drawCaustics);
      const ms = { before: time(before), now: time(drawCaustics) };
      // Les halos colorés d'une grande mêlée (étage 6, une vingtaine de créatures), peints à
      // l'ancienne (un par un, en grand) ou sur le petit calque étiré.
      startGame();
      const m = game;
      m.floor = 5;
      m.nextFloor();
      m.enterRoom([...m.rooms.values()].find(r => r.type === 'enemy'));
      const kinds = [...new Set(m.enemies.map(e => e.type))];
      for (let i = 0; i < 14; i++) {
        const e = new Enemy(
          kinds[i % kinds.length],
          200 + (i % 7) * 140,
          180 + (i > 6) * 330,
          !(i % 4),
        );
        e.spawn = 0;
        m.enemies.push(e);
      }
      m.draw();
      const lights = collectLights(),
        glowsBefore = () => {
          X.save();
          X.globalCompositeOperation = 'lighter';
          for (const l of lights) {
            if (!l.color) continue;
            X.globalAlpha = clamp(l.i * 0.2, 0, 0.45);
            const s = l.r * 0.85;
            X.drawImage(glowSprite(l.color), l.x - s, l.y - s, s * 2, s * 2);
          }
          X.restore();
        },
        glowsNow = () => drawGlows(lights),
        grey = draw => {
          X.save();
          X.setTransform(1, 0, 0, 1, 0, 0);
          X.globalAlpha = 1;
          X.globalCompositeOperation = 'source-over';
          X.fillStyle = '#20242c';
          X.fillRect(0, 0, W, H);
          X.restore();
          X.setTransform(1, 0, 0, 1, 0, 0);
          draw();
          return X.getImageData(0, 0, W, H).data;
        };
      const bg = grey(() => {}),
        g0 = grey(glowsBefore),
        g1 = grey(glowsNow);
      const glow = { colored: lights.filter(l => l.color).length, max: 0, mean: 0, off: 0, lit: 0 };
      let n = 0;
      for (let i = 0; i < g0.length; i += 4)
        for (let c = 0; c < 3; c++) {
          const d = Math.abs(g1[i + c] - g0[i + c]);
          glow.max = Math.max(glow.max, d);
          glow.mean += d;
          if (d > 3) glow.off++;
          glow.lit += g1[i + c] - bg[i + c];
          n++;
        }
      glow.mean /= n;
      glow.off /= n;
      glow.lit /= n;
      const timeGlows = draw => {
        X.getImageData(0, 0, 1, 1);
        const t0 = performance.now();
        for (let i = 0; i < 30; i++) {
          draw();
          X.getImageData(0, 0, 1, 1);
        }
        return (performance.now() - t0) / 30;
      };
      timeGlows(glowsBefore);
      timeGlows(glowsNow);
      glow.ms = { before: timeGlows(glowsBefore), now: timeGlows(glowsNow) };
      // Une vraie image de jeu qui tremble : le décor est posé à un nombre entier de pixels.
      startGame();
      const g = game,
        keep = drawRoom,
        seen = [];
      g.enemies = [];
      drawRoom = r => {
        const m = X.getTransform();
        seen.push([m.e, m.f]);
        keep(r);
      };
      try {
        for (let i = 0; i < 20; i++) {
          g.shake = 9;
          g.draw();
        }
      } finally {
        drawRoom = keep;
      }
      return { cases, ms, seen, glow };
    });

    for (const c of res.cases) {
      const at = `étage ${c.floor}, t = ${c.t} s`;
      assert.ok(c.lit > 0.5, `${at} : les reflets éclairent le sol (${c.lit.toFixed(2)})`);
      assert.ok(c.mean < 0.6, `${at} : écart moyen ${c.mean.toFixed(3)} sur 255`);
      assert.ok(c.max <= 16, `${at} : écart maximal ${c.max} sur 255`);
      assert.ok(c.off < 0.02, `${at} : ${(100 * c.off).toFixed(2)} % des valeurs à plus de 3`);
    }
    const { glow } = res;
    assert.ok(glow.colored >= 20, `${glow.colored} lumières colorées dans la mêlée`);
    assert.ok(glow.lit > 2, `les halos éclairent (${glow.lit.toFixed(2)})`);
    assert.ok(glow.mean < 0.6, `halos : écart moyen ${glow.mean.toFixed(3)} sur 255`);
    assert.ok(glow.max <= 8, `halos : écart maximal ${glow.max} sur 255`);
    assert.ok(glow.off < 0.01, `halos : ${(100 * glow.off).toFixed(2)} % des valeurs à plus de 3`);
    assert.equal(res.seen.length, 20);
    for (const [x, y] of res.seen)
      assert.ok(Number.isInteger(x) && Number.isInteger(y), `tremblement : ${x}, ${y}`);
    assert.ok(
      res.seen.some(([x, y]) => x || y),
      "l'image tremble",
    );
    assert.deepEqual(errors, []);
    const worst = res.cases.reduce((a, c) => (c.mean > a.mean ? c : a));
    console.log(
      `Render browser checks passed: caustics look as before in 3 biomes at 4 moments (worst mean gap ${worst.mean.toFixed(2)}/255, max ${Math.max(...res.cases.map(c => c.max))}/255), coloured glows look as before in a ${glow.colored}-light melee (mean gap ${glow.mean.toFixed(2)}/255, max ${glow.max}/255), whole-pixel screen shake; on this machine, caustics ${res.ms.before.toFixed(1)} → ${res.ms.now.toFixed(1)} ms, glows ${glow.ms.before.toFixed(1)} → ${glow.ms.now.toFixed(1)} ms.`,
    );
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
