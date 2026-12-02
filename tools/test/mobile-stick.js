// 모바일 현장의 왼손 터치. 현재 좌표는 읽고, 이동은 화면의 조이스틱만 사용한다.
const assert=require('node:assert/strict');
async function joystick(page) {
  const client = await page.context().newCDPSession(page);
  let start, pressed = false;
  async function touch(type, x, y) {
    await client.send('Input.dispatchTouchEvent', {type,touchPoints:type === 'touchEnd' ? [] : [{x, y, id:1}]});
  }
  async function steer(x, y) {
    if (!pressed) {
      const rect = await page.locator('#gs-stick').boundingBox();
      assert(rect, '이동 조이스틱이 화면에 있어야 한다');
      start = {x:rect.x+rect.width*.5, y:rect.y+rect.height*.5, reach:Math.min(rect.width,rect.height)*.43};
      await touch('touchStart', start.x, start.y);
      pressed = true;
    }
    await touch('touchMove',start.x+x*start.reach,start.y+y*start.reach);
  }
  async function release() {
    if (pressed) await touch('touchEnd');
    pressed = false;
  }
  return {steer, release, dispose:async () => {await release();await client.detach();}};
}

async function walkTo(page, stick, x, z, tolerance=.55, place=null) {
  const limit = Date.now() + (place ? 65000 : 20000);
  try {
    for (;;) {
      const info = await page.evaluate(() => borderProbe.frame);
      assert(info, '월드가 관찰 프레임을 보내야 한다');
      const dx=x-info.x, dz=z-info.z, length=Math.hypot(dx,dz);
      if(place ? info.near===place : length<=tolerance) return info;
      assert(Date.now()<limit, '이동 중 정체 '+JSON.stringify({x,z,at:[info.x,info.z],near:info.near}));
      await stick.steer(dx/length, dz/length);
      await page.waitForTimeout(Math.min(130,Math.max(45,length*55)));
    }
  } finally { await stick.release(); }
}

module.exports={joystick,walkTo};
