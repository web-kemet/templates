// Deferred mocked suite: build backend first; no real database/Redis/network.
const test=require('node:test');
const assert=require('node:assert/strict');
const {checkoutCartLane}=require('../apps/backend/.medusa/server/src/lib/checkout-lane.js');
const {withCheckoutWriteBarrier}=require('../apps/backend/.medusa/server/src/lib/checkout-write-barrier.js');
function fixture(){
  const rows=new Map();
  const service={
    async createGatewayWriteBarriers(row){if([...rows.values()].some(r=>r.slot===row.slot && row.slot!==null))throw Error('unique slot');rows.set(row.id,{...row});return row;},
    async updateGatewayWriteBarriers(patch){Object.assign(rows.get(patch.id),patch);return rows.get(patch.id);},
  };
  return {rows,service,scope:{resolve:()=>service}};
}
test('a database unique occupied slot excludes a second writer without relying on Redis',async()=>{
  const f=fixture();let release;
  const paused=new Promise(resolve=>release=resolve);
  let started;const start=new Promise(resolve=>started=resolve);
  const first=withCheckoutWriteBarrier(f.scope,'cart_test',undefined,async(dispatch)=>{dispatch();started();await paused;return 1;});
  await start;
  let secondRan=false;
  await assert.rejects(withCheckoutWriteBarrier(f.scope,'cart_test',undefined,async()=>{secondRan=true;}));
  assert.equal(secondRan,false);
  release();assert.equal(await first,1);
  assert.equal([...f.rows.values()][0].slot,null);
  await withCheckoutWriteBarrier(f.scope,'cart_test',undefined,async()=>2);
});
test('validation errors release, but post-dispatch errors retain occupied uncertainty',async()=>{
  const f=fixture();
  await assert.rejects(withCheckoutWriteBarrier(f.scope,'cart_test',undefined,async()=>{throw Error('validation');}));
  assert.equal([...f.rows.values()][0].slot,null);
  await assert.rejects(withCheckoutWriteBarrier(f.scope,'cart_test',undefined,async(dispatch)=>{dispatch();throw Error('native work uncertain');}));
  const occupied=[...f.rows.values()].filter(r=>r.slot);
  assert.equal(occupied.length,1);assert.equal(occupied[0].state,'uncertain');
  await assert.rejects(withCheckoutWriteBarrier(f.scope,'cart_test',undefined,async()=>{}));
});
test('abort after dispatch cannot release the slot even when work returns',async()=>{
  const f=fixture();const controller=new AbortController();
  await assert.rejects(withCheckoutWriteBarrier(f.scope,'cart_test',controller.signal,async(dispatch)=>{dispatch();controller.abort();}));
  assert.equal([...f.rows.values()][0].slot,checkoutCartLane('cart_test'));
  assert.equal([...f.rows.values()][0].state,'uncertain');
});
test('a pre-aborted signal never admits work or claims a slot',async()=>{
  const f=fixture();const controller=new AbortController();controller.abort();
  await assert.rejects(withCheckoutWriteBarrier(f.scope,'cart_test',controller.signal,async()=>{throw Error('must not run');}));
  assert.equal(f.rows.size,0);
});
test('an uncertain cart does not block an unrelated cart lane',async()=>{
  const f=fixture();
  await assert.rejects(withCheckoutWriteBarrier(f.scope,'cart_first',undefined,async(dispatch)=>{dispatch();throw Error('uncertain');}));
  let ran=false;
  await withCheckoutWriteBarrier(f.scope,'cart_second',undefined,async(dispatch)=>{dispatch();ran=true;});
  assert.equal(ran,true);
  assert.equal([...f.rows.values()].find(r=>r.slot)?.slot,checkoutCartLane('cart_first'));
  await assert.rejects(withCheckoutWriteBarrier(f.scope,'cart_first',undefined,async()=>{}));
});
test('invalid identity never creates a barrier row',async()=>{
  const f=fixture();
  await assert.rejects(withCheckoutWriteBarrier(f.scope,'../cart_test',undefined,async()=>{}));
  assert.equal(f.rows.size,0);
});
test('a running cart permits another cart but rejects its own competing writer',async()=>{
  const f=fixture();let release,started;
  const wait=new Promise(r=>release=r);const ready=new Promise(r=>started=r);
  const first=withCheckoutWriteBarrier(f.scope,'cart_running',undefined,async(dispatch)=>{dispatch();started();await wait;});
  await ready;
  await withCheckoutWriteBarrier(f.scope,'cart_other',undefined,async(dispatch)=>dispatch());
  await assert.rejects(withCheckoutWriteBarrier(f.scope,'cart_running',undefined,async()=>{}));
  release();await first;
});
