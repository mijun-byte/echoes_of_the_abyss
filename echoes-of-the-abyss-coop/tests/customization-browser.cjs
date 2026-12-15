// Optional live browser checks: install Playwright, then node tests/browser.cjs.
// ABYSS_CHROMIUM_PATH may point to a local Chromium executable.
const fs = require('node:fs'),
  path = require('node:path'),
  http = require('node:http'),
  assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { createGameServer } = require('./harness.cjs');
const root = path.resolve(__dirname, '..');
const server = createGameServer(
  `{get game(){return game},Enemy,Weapon,PASSIVES,pickup,inventory,saveRun,get look(){return {...playerLook}}}`,
);

(async () => {
  let browser;
  try {
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    browser = await chromium.launch({
      headless: true,
      ...(process.env.ABYSS_CHROMIUM_PATH
        ? {
            executablePath: process.env.ABYSS_CHROMIUM_PATH,
            args: ['--no-sandbox', '--no-zygote', '--single-process', '--disable-dev-shm-usage'],
          }
        : {}),
    });
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } }),
      errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.locator('[data-action=customize]').click();
    assert.equal(await page.locator('[data-part=head]').count(), 10);
    assert.equal(await page.locator('[data-part=body]').count(), 10);
    const initial = await page.locator('#characterPreview').evaluate(c => c.toDataURL());
    await page.locator('[data-part=head][data-color=red]').click();
    const red = await page.locator('#characterPreview').evaluate(c => c.toDataURL());
    assert.notEqual(red, initial);
    await page.locator('[data-part=body][data-color=blue]').click();
    assert.notEqual(await page.locator('#characterPreview').evaluate(c => c.toDataURL()), red);
    assert.equal(await page.locator('[data-color][aria-pressed=true]').count(), 2);
    // Étape 4 : quatre silhouettes, cinq tenues, un aperçu qui pivote, un tirage au hasard.
    const preview = () => page.locator('#characterPreview').evaluate(c => c.toDataURL());
    assert.equal(await page.locator('[data-shape]').count(), 4);
    assert.equal(await page.locator('[data-outfit]').count(), 5);
    const blue = await preview();
    await page.locator('[data-shape=knight]').click();
    const knight = await preview();
    assert.notEqual(knight, blue, 'la silhouette change l’aperçu');
    await page.locator('[data-outfit=runes]').click();
    assert.notEqual(await preview(), knight, 'la tenue change l’aperçu');
    assert.equal(await page.locator('[data-shape=knight]').getAttribute('aria-pressed'), 'true');
    const front = await preview();
    for (let i = 0; i < 4; i++) await page.locator('[data-turn="1"]').click();
    assert.equal(await page.locator('#turnLabel').textContent(), 'De dos');
    assert.notEqual(await preview(), front, 'de dos, le personnage est différent');
    const box = await page.locator('#characterPreview').boundingBox();
    await page.mouse.move(box.x + 100, box.y + 150);
    await page.mouse.down();
    await page.mouse.move(box.x + 260, box.y + 150, { steps: 8 });
    await page.mouse.up();
    assert.equal(await page.locator('#turnLabel').textContent(), 'De face', 'glisser fait pivoter');
    const chosen = await preview();
    await page.locator('#lookRandom').click();
    let changed = (await preview()) !== chosen;
    for (let i = 0; i < 5 && !changed; i++) {
      await page.locator('#lookRandom').click();
      changed = (await preview()) !== chosen;
    }
    assert.ok(changed, 'le hasard change l’apparence');
    await page.locator('[data-part=head][data-color=red]').click();
    await page.locator('[data-part=body][data-color=blue]').click();
    await page.locator('[data-shape=knight]').click();
    await page.locator('[data-outfit=runes]').click();
    for (const slot of ['hat', 'face']) await page.selectOption('#accessory-' + slot, 'none');
    if (process.env.ABYSS_SCREENSHOTS) {
      fs.mkdirSync(process.env.ABYSS_SCREENSHOTS, { recursive: true });
      await page.screenshot({
        path: path.join(process.env.ABYSS_SCREENSHOTS, 'customization.png'),
      });
    }
    await page.locator('#lookSave').click();
    assert.deepEqual(await page.evaluate(() => __test.look), {
      head: 'red',
      body: 'blue',
      shape: 'knight',
      outfit: 'runes',
    });
    await page.reload();
    await page.locator('[data-action=customize]').click();
    assert.equal(
      await page.locator('[data-part=head][data-color=red]').getAttribute('aria-pressed'),
      'true',
    );
    assert.equal(await page.locator('[data-shape=knight]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('[data-outfit=runes]').getAttribute('aria-pressed'), 'true');
    await page.locator('#lookReset').click();
    assert.equal(
      await page.locator('[data-part=head][data-color=mint]').getAttribute('aria-pressed'),
      'true',
    );
    await page.locator('#lookCancel').click();
    assert.deepEqual(await page.evaluate(() => __test.look), {
      head: 'red',
      body: 'blue',
      shape: 'knight',
      outfit: 'runes',
    });
    await page.locator('[data-action=new]').click();
    const stats = await page.evaluate(() => ({
      hp: __test.game.player.maxHp,
      damage: __test.game.player.damageMul,
      gold: __test.game.player.gold,
    }));
    await page.keyboard.press('Escape');
    await page.locator('[data-p=customize]').click();
    await page.locator('[data-part=head][data-color=gold]').click();
    await page.locator('[data-part=body][data-color=green]').click();
    await page.locator('#lookSave').click();
    await page.locator('[data-p=resume]').click();
    assert.deepEqual(await page.evaluate(() => __test.look), {
      head: 'gold',
      body: 'green',
      shape: 'knight',
      outfit: 'runes',
    });
    assert.deepEqual(
      await page.evaluate(() => ({
        hp: __test.game.player.maxHp,
        damage: __test.game.player.damageMul,
        gold: __test.game.player.gold,
      })),
      stats,
    );
    await page.evaluate(() => __test.saveRun());
    await page.reload();
    await page.locator('[data-action=continue]').click();
    assert.deepEqual(await page.evaluate(() => __test.look), {
      head: 'gold',
      body: 'green',
      shape: 'knight',
      outfit: 'runes',
    });
    await page.keyboard.press('Escape');
    await page.locator('[data-p=customize]').click();
    await page.setViewportSize({ width: 1000, height: 650 });
    await page.locator('#lookSave').scrollIntoViewIfNeeded();
    assert.ok(await page.locator('#lookSave').isVisible());
    assert.deepEqual(errors, []);
    console.log(
      'Customization browser checks passed: 20 swatches, 4 silhouettes, 5 outfits, turning and dragged preview, random look, save, reload, cancel, reset, pause, resumed game, unchanged stats and smaller viewport.',
    );
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
