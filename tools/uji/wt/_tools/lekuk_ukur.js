// lekuk_ukur.js — Kostum M3b-1: rig.pk (kedalaman lekuk bahu terukur, relatif rata-rata tubuh v3) per kostum × varian.
// ARGS: daftar skin (koma), daftar varian (koma). Karakter dibangun + kostum dipasang (tanpa rompi).
const [skins = 'char_default,char_malam,char_batik,char_garuda,char_ondel,char_kabut', vars = 'm1,f1,m2,f2'] = ARGS;
const rig = await import('/map/rig.js'), SK = await import('/game/skins.js');
const out = {};
for (const skin of skins.split(',')) for (const variant of vars.split(',')) {
  const so = SK.charOutfit(skin), look = { variant, hair: 0 };
  const ch = rig.buildCharacter({ ...(so ? so.outfit : {}) }, {}, look);
  ch.setGear('vest', 0);
  await SK.equipCostume(ch, skin, look);
  out[skin.replace('char_', '') + '/' + variant] = ch.rig.pk ? ch.rig.pk.map((v) => +(v * 100).toFixed(1)) : null;
}
return out;
