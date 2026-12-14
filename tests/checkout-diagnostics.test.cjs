// Deferred mocked endpoint suite. Build backend first; no database or live HTTP calls.
const test=require('node:test');const assert=require('node:assert/strict');
const {GET}=require('../apps/backend/.medusa/server/src/api/admin/checkout-completions/route.js');
function response(){return {setHeader(){},status(code){this.code=code;return this;},json(value){this.body=value;return this;}};}
test('disabled completion diagnostics do not touch unapplied tables',async()=>{
 const res=response();await GET({query:{},scope:{resolve(){throw Error('must not query');}}},res);
 assert.equal(res.body.enabled,false);assert.deepEqual(res.body.completions,[]);assert.equal(res.body.read_only,true);
});
test('invalid diagnostic filters are rejected rather than forwarded',async()=>{
 for(const query of [{offset:'-1'},{offset:'100001'},{cart_id:'../cart_test'},{cart_id:['cart_test']}]){
  const res=response();await GET({query,scope:{resolve(){throw Error('must not query');}}},res);assert.equal(res.code,400);
 }
});
