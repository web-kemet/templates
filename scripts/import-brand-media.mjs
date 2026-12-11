// Explicit local development import. Never substitutes one scent for another.
import {readFileSync} from 'node:fs';
if(process.env.NODE_ENV==='production')throw new Error('Local development only');
const api=process.env.MEDUSA_BACKEND_URL||'http://127.0.0.1:9000';
const accounts=JSON.parse(readFileSync('.local/accounts.json','utf8'));
const auth=await fetch(`${api}/auth/user/emailpass`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(accounts.admin)}).then(r=>r.json());if(!auth.token)throw new Error('Staff login failed');
const headers={authorization:`Bearer ${auth.token}`};
for(const [name,handle]of [['aloevera','bubbles-aloe-vera'],['strawberry','bubbles-strawberry'],['lavander','bubbles-lavender'],['honey','bubbles-honey'],['black','bubbles-musk-charcoal'],['coffe','bubbles-coffee']]){
 const response=await fetch(`${api}/admin/products?handle=${handle}`,{headers});if(!response.ok)throw new Error('Catalog read failed');const result=await response.json();const product=result.products.find(p=>p.handle===handle);if(!product){console.log(`SKIP ${name}: no exact ${handle} product`);continue;}
 if(product.thumbnail){console.log(`SKIP ${handle}: existing thumbnail preserved`);continue;}
 const form=new FormData();form.append('files',new Blob([readFileSync(`assets/bubbles-products/bubbles-${name}.jpeg`)],{type:'image/jpeg'}),`bubbles-${name}.jpeg`);
 const upload=await fetch(`${api}/admin/uploads`,{method:'POST',headers,body:form});if(!upload.ok)throw new Error('Upload failed');const {files}=await upload.json();const url=files[0].url;
 const update=await fetch(`${api}/admin/products/${product.id}`,{method:'POST',headers:{...headers,'content-type':'application/json'},body:JSON.stringify({images:[...(product.images||[]).map(i=>({url:i.url})),{url}],thumbnail:url})});if(!update.ok)throw new Error('Attach failed; uploaded file may be orphaned');console.log(`ATTACHED ${handle}`);
}
