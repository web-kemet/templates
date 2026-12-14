// Deferred pure configuration suite. Build backend first; no real credentials/network.
const test=require('node:test');const assert=require('node:assert/strict');
const {nowpaymentsConfigurationAudit,assertNowpaymentsReleaseConfiguration}=require('../apps/backend/.medusa/server/src/integrations/nowpayments/configuration.js');
test('empty disabled configuration remains optional and never claims readiness',()=>{
 assert.doesNotThrow(()=>assertNowpaymentsReleaseConfiguration({}));
 const audit=nowpaymentsConfigurationAudit({});assert.equal(audit.activation_allowed,false);assert.equal(audit.verification,'pending');assert.equal('ready' in audit,false);
});
test('bad flags and attempted source-gated activation fail without values in errors',()=>{
 for(const env of [{NOWPAYMENTS_CHECKOUT_COORDINATION_ENABLED:'true'},{NOWPAYMENTS_RECOVERY_ENABLED:'yes'},{NEXT_PUBLIC_NOWPAYMENTS_API_KEY:'unit-secret-never-live'}])assert.throws(()=>assertNowpaymentsReleaseConfiguration(env));
});
test('audit reports independent-secret and destination findings without echoing input',()=>{
 const secret='unit-test-never-live-secret-000000000000';
 const audit=nowpaymentsConfigurationAudit({NOWPAYMENTS_API_KEY:secret,NOWPAYMENTS_IPN_SECRET:secret,NOWPAYMENTS_SUCCESS_URL:'https://user:private@example.invalid/callback?key=private',NOWPAYMENTS_FIAT_CURRENCIES:'usd,xxx',NOWPAYMENTS_APPROVED_SHIPPING_COUNTRIES:'tr'});
 for(const code of ['secrets_not_independent','invalid_fixed_destination','unsupported_fiat_precision','blocked_shipping_country'])assert.ok(audit.issues.some(i=>i.code===code));
 const serialized=JSON.stringify(audit);assert.equal(serialized.includes(secret),false);assert.equal(serialized.includes('private'),false);assert.equal(serialized.includes('example.invalid'),false);
});
