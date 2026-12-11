// Install test helpers on window.__T (call once per page load). Usage via: cdp run setup.js
const G = window.__G;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const frames = (n) => new Promise((r) => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
window.__T = {
  sleep, frames,
  // start a match and drop the player on the ground at data coords (x, y) [m], facing yaw (rad, 0 = +Z three = south?)
  async drop(x, y, yaw = 0, pitch = -0.05, h = 0) {
    if (G.phase === 'menu') { G.startMatch(); await frames(3); }
    const me = G.me;
    me.state = 'ground'; me.grounded = true; me.alive = true; me.hp = 100; me.vy = 0;
    me.pos.set(x, h, -y); me.vel.set(0, 0);
    G.player.st.yaw = yaw; G.player.st.pitch = pitch; G.player.st.floorY = h;
    if (G.plane) G.plane.visible = false;
    G.refreshShadows(me.pos);
    await frames(30);
    return { x, y, h };
  },
  look(yaw, pitch = -0.05) { G.player.st.yaw = yaw; G.player.st.pitch = pitch; },
  tpp(on) { G.player.st.tpp = !!on; },
  // centroid & bbox of building i (data coords, m)
  bld(i) { const r = G.D.buildings.r[i]; let sx = 0, sy = 0, n = r.length / 2, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let j = 0; j < r.length; j += 2) { const x = r[j] * 0.1, y = r[j + 1] * 0.1; sx += x; sy += y; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return { cx: sx / n, cy: sy / n, x0, y0, x1, y1, h: G.D.buildings.h[i] * 0.1, k: G.D.buildings.k[i], n }; },
  // stand in front of building i at distance d looking at it
  async view(i, d = 14, side = 0, hgt = 0) {
    const b = this.bld(i), H = G.homes.get(i);
    let ang = side;
    if (H && H.doors && H.doors[0] && side === 0) { const dd = H.doors[0], e = dd.e; ang = Math.atan2(-e.ny, -e.nx); } // in front of door: outward normal?
    const px = b.cx + Math.cos(ang) * d, py = b.cy + Math.sin(ang) * d;
    const yaw = Math.atan2(b.cx - px, -(b.cy - py));
    return this.drop(px, py, yaw, -0.05, hgt);
  },
};

// free camera: overrides the player camera after player.update (data coords x,y; h = height; yaw/pitch like the player)
if (!G.player.__wrapped) {
  const P = G.player, orig = P.update;
  P.update = function (dt, now) {
    if (window.__T && window.__T.god && G.me.alive) G.me.hp = 1e6;
    const v = orig.call(this, dt, now);
    const c = window.__T && window.__T.cam;
    if (c) { const cam = G.camera; cam.position.set(c.x, c.h, -c.y); cam.rotation.order = 'YXZ'; cam.rotation.set(c.pitch, c.yaw + Math.PI, 0); return { fp: false, scoped: false }; }
    return v;
  };
  P.__wrapped = true;
}
Object.assign(window.__T, {
  cam: null, god: true,
  // camera at (x,y,h) looking at (tx,ty,th)
  camAt(x, y, h, tx, ty, th) { const dx = tx - x, dz = -(ty - y), dy = th - h; this.cam = { x, y, h, yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) }; },
  // door info of home i: center, outward normal (data coords)
  door(i, k = 0) { const H = G.homes.get(i); if (!H || !H.doors[k]) return null; const d = H.doors[k], e = d.e, s = (d.s0 + d.s1) / 2; return { x: e.a[0] + e.ux * s, y: e.a[1] + e.uy * s, ox: -e.nx, oy: -e.ny, w: d.s1 - d.s0 }; },
  // look at house i from outside: distance d from its front door, camera height h, sideways offset
  async front(i, d = 12, h = 1.7, off = 0, k = 0) {
    const D0 = this.door(i, k), b = this.bld(i);
    if (G.phase === 'menu') { G.startMatch(); await frames(3); }
    const me = G.me; me.state = 'ground'; me.grounded = true; me.alive = true;
    const x = D0 ? D0.x + D0.ox * d - D0.oy * off : b.cx + d, y = D0 ? D0.y + D0.oy * d + D0.ox * off : b.cy;
    me.pos.set(x, 0, -y); G.refreshShadows(me.pos); if (G.plane) G.plane.visible = false;
    this.camAt(x, y, h, D0 ? D0.x : b.cx, D0 ? D0.y : b.cy, h * 0.8 + 0.6);
    await frames(40);
    return { x, y };
  },
  async at(x, y, h, tx, ty, th, settle = 40) {
    if (G.phase === 'menu') { G.startMatch(); await frames(3); }
    const me = G.me; me.state = 'ground'; me.grounded = true; me.alive = true;
    me.pos.set(x, 0, -y); G.refreshShadows(me.pos); if (G.plane) G.plane.visible = false;
    this.camAt(x, y, h, tx, ty, th); await frames(settle); return 'ok';
  },
});
return 'ok';
