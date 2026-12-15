// Contrôles du son dans un vrai navigateur : node tests/audio-browser.cjs (Playwright + Chromium).
// ABYSS_CHROMIUM_PATH peut désigner un Chromium local.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { createGameServer, chromiumOptions } = require('./harness.cjs');
const server = createGameServer(
  `{get game(){return game},SOUND,SFX,renderSound,playSound,settings,Enemy,Boss}`,
);
const VARIANTS = {
  swing: ['sword', 'great', 'daggers', 'axe', 'bow', 'staff'].map(weapon => ({ weapon })),
  hit: [
    ...['sword', 'great', 'daggers', 'axe', 'bow', 'staff', 'laser'].map(weapon => ({ weapon })),
    ...['burn', 'fire', 'overload', 'earth', 'spell'].map(element => ({ element })),
    { weapon: 'axe', big: true },
  ],
  pickup: [0, 1, 2, 3, 4].map(rarity => ({ rarity })),
  soul: [0, 1, 2].map(kind => ({ kind })),
  'enemy-shot': [{ kind: 'arrow' }, { kind: 'magic' }],
  'enemy-windup': [{ kind: 'light' }, { kind: 'heavy' }],
  'enemy-swing': [{ kind: 'light' }, { kind: 'heavy' }],
  stone: [{ kind: 'wake' }, { kind: 'land' }],
  quill: [{ kind: 'write' }, { kind: 'blink' }],
  toll: [{ kind: 'toll' }, { kind: 'dirge' }, { kind: 'bell' }],
  tome: [{ kind: 'lanes' }, { kind: 'beam' }],
  trial: [{ kind: 'wave' }, { kind: 'win' }, { kind: 'fail' }],
  burrow: [{ kind: 'down' }, { kind: 'up' }],
  explosion: [{}, { big: true }],
};

(async () => {
  let browser;
  try {
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    browser = await chromium.launch(chromiumOptions());
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } }),
      errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => m.type() === 'error' && errors.push(m.text()));
    // Réglages d'une ancienne version : sans aucun volume enregistré.
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem(
        'echoesAbyssSettingsV2',
        JSON.stringify({ shake: false, quality: 'low' }),
      );
    });
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.waitForFunction(() => window.__test);
    assert.equal(await page.evaluate(() => __test.SOUND.ctx), null, 'aucun son avant un geste');

    // Options : trois curseurs avec leurs valeurs par défaut, anciens réglages conservés.
    await page.locator('[data-action=options]').click();
    await page.waitForFunction(() => __test.SOUND.ctx?.state === 'running');
    const sliders = () =>
      page.evaluate(() =>
        ['masterVolume', 'sfxVolume', 'musicVolume'].map(id => document.getElementById(id).value),
      );
    assert.deepEqual(await sliders(), ['80', '85', '55']);
    assert.equal(await page.locator('#shakeOpt').isChecked(), false);
    assert.equal(await page.locator('#qualityOpt').inputValue(), 'low');
    await page.locator('#sfxVolume').fill('40');
    assert.equal(await page.locator('#sfxVolumeOut').textContent(), '40 %');
    await page.waitForFunction(() => Math.abs(__test.SOUND.sfx.gain.value - 0.16) < 0.01);
    await page.locator('#saveOpt').click();
    await page.reload();
    await page.waitForFunction(() => window.__test);
    await page.locator('[data-action=options]').click();
    assert.deepEqual(await sliders(), ['80', '40', '55']);
    assert.equal(await page.locator('#shakeOpt').isChecked(), false);
    const stored = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('echoesAbyssSettingsV2')),
    );
    assert.equal(stored.sfxVolume, 40);
    assert.equal(stored.quality, 'low');
    await page.locator('#saveOpt').click();

    // Chaque effet, rendu hors ligne : audible, sans saturation, et vraiment fini à la fin annoncée.
    const levels = await page.evaluate(async variants => {
      const out = [];
      for (const name of Object.keys(__test.SFX))
        for (const opts of variants[name] || [{}]) {
          const sr = 22050,
            ac = new OfflineAudioContext(1, sr * 6, sr),
            gain = ac.createGain();
          gain.connect(ac.destination);
          const end = __test.renderSound(ac, gain, 0.02, name, opts),
            data = (await ac.startRendering()).getChannelData(0);
          let peak = 0,
            sum = 0,
            n = 0,
            tail = 0,
            finite = true;
          for (let i = 0; i < data.length; i++) {
            const v = data[i];
            if (!Number.isFinite(v)) finite = false;
            peak = Math.max(peak, Math.abs(v));
            if (Math.abs(v) > 1e-4) {
              sum += v * v;
              n++;
            }
            if (i / sr > end + 0.08) tail = Math.max(tail, Math.abs(v));
          }
          out.push({
            name: name + JSON.stringify(opts),
            peak,
            rms: Math.sqrt(sum / (n || 1)),
            tail,
            finite,
          });
        }
      return out;
    }, VARIANTS);
    for (const l of levels) {
      assert.ok(l.finite, l.name + ' : valeurs invalides');
      assert.ok(l.peak < 0.95, l.name + ' sature : ' + l.peak);
      assert.ok(l.rms > 0.003, l.name + ' inaudible : ' + l.rms);
      assert.ok(l.tail < 0.002, l.name + ' déborde de sa durée : ' + l.tail);
    }

    // En partie : l'ambiance suit le biome et le combat ; le son sort vraiment du mixage.
    await page.locator('[data-action=new]').click();
    await page.waitForFunction(() => __test.SOUND.amb?.kind === 'cathedral');
    for (const [floor, kind] of [
      [2, 'archives'],
      [3, 'garden'],
      [1, 'cathedral'],
    ]) {
      await page.evaluate(f => (__test.game.floor = f), floor);
      await page.waitForFunction(k => __test.SOUND.amb?.kind === k, kind);
    }
    await page.evaluate(() => {
      const g = __test.game;
      g.player.inv = 99;
      g.enemies.push(new __test.Enemy('slime', 200, 200, false));
    });
    await page.waitForFunction(() => __test.SOUND.amb.mood === 'combat');
    await page.evaluate(() => {
      const g = __test.game;
      g.boss = new __test.Boss(900, 300, 0);
      g.enemies.push(g.boss);
    });
    await page.waitForFunction(() => __test.SOUND.amb.mood === 'boss');
    await page.evaluate(() => {
      const g = __test.game;
      for (const e of g.enemies) e.dead = true;
      g.enemies = [];
      g.boss = null;
    });
    await page.waitForFunction(() => __test.SOUND.amb.mood === 'calm');
    const loudest = await page.evaluate(async () => {
      const S = __test.SOUND,
        analyser = S.ctx.createAnalyser();
      analyser.fftSize = 2048;
      S.master.connect(analyser);
      __test.playSound('explosion', { x: 640 });
      const buf = new Float32Array(analyser.fftSize);
      let max = 0;
      for (let i = 0; i < 12; i++) {
        await new Promise(r => setTimeout(r, 40));
        analyser.getFloatTimeDomainData(buf);
        for (const v of buf) max = Math.max(max, Math.abs(v));
      }
      S.master.disconnect(analyser);
      return max;
    });
    assert.ok(loudest > 0.01, 'le mixage produit du son : ' + loudest);

    // Onglet masqué : le son s'arrête, puis reprend au retour.
    const setVisibility = state =>
      page.evaluate(s => {
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => s });
        document.dispatchEvent(new Event('visibilitychange'));
      }, state);
    await setVisibility('hidden');
    await page.waitForFunction(() => __test.SOUND.ctx.state === 'suspended');
    assert.equal(await page.evaluate(() => __test.playSound('dash')), false);
    await setVisibility('visible');
    await page.waitForFunction(() => __test.SOUND.ctx.state === 'running');

    assert.deepEqual(errors, []);
    console.log(
      `Audio browser checks passed: old settings kept, 3 saved volume sliders, ${levels.length} effects audible without clipping, biome and fight ambience, live output, hidden-tab mute.`,
    );
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
