// No new test dependencies: Node 22+ WebSocket + Chromium DevTools protocol.
// Start Vite (5174), mock backend (8000), and Edge/Chrome with
// --headless=new --remote-debugging-port=9222 --user-data-dir=<temporary folder>.
// Run: node scripts/f4-smoke.mjs
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const base = process.env.F4_BASE_URL ?? "http://127.0.0.1:5174";
const debug = process.env.F4_DEBUG_URL ?? "http://127.0.0.1:9222";
const target = await (await fetch(`${debug}/json/new?${encodeURIComponent(base)}`, { method: "PUT" })).json();
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
let serial = 0;
const pending = new Map();
const requests = [];
const exceptions = [];
socket.onmessage = (event) => {
  const message = JSON.parse(event.data);
  if (message.id) {
    const waiter = pending.get(message.id);
    if (waiter) { pending.delete(message.id); message.error ? waiter.reject(message.error) : waiter.resolve(message.result); }
  }
  if (message.method === "Network.requestWillBeSent") requests.push(message.params.request);
  if (message.method === "Runtime.exceptionThrown") exceptions.push(message.params.exceptionDetails);
};
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++serial; pending.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression) => {
  const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
};
const wait = (ms = 150) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(expression) {
  for (let i = 0; i < 80; i++) { if (await evaluate(expression)) return; await wait(); }
  throw new Error(`Timed out: ${expression}\n${await evaluate('document.body.innerText')}`);
}
async function click(label) {
  assert(await evaluate(`(() => { const b = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === ${JSON.stringify(label)}); if (!b || b.disabled) return false; b.click(); return true; })()`), `Button: ${label}`);
  await wait();
}
const bodyHas = (text) => `document.body.innerText.includes(${JSON.stringify(text)})`;
async function layout(name) {
  for (const width of [320, 390, 768]) {
    await send("Emulation.setDeviceMetricsOverride", { width, height: 844, deviceScaleFactor: 1, mobile: true });
    await wait(250);
    const metrics = await evaluate(`({width:innerWidth,scroll:document.documentElement.scrollWidth})`);
    assert(metrics.scroll <= width, `${name} overflow at ${width}: ${JSON.stringify(metrics)}`);
  }
  await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  await writeFile(path.join(tmpdir(), `km-f4-${name}.png`), Buffer.from(shot.data, "base64"));
}

try {
  await send("Runtime.enable"); await send("Network.enable"); await send("Page.enable");
  await until("document.querySelector('main') !== null");
  await evaluate("localStorage.clear(); location.reload()");
  await until(bodyHas("What do you need help with?"));
  await click("हिंदी"); await until("document.documentElement.lang === 'hi'");
  await layout("landing-hi");
  assert.equal(requests.filter((r) => r.method === "POST").length, 0, "No personal content before consent");
  await click("English");
  await evaluate("document.querySelector('[role=switch]').click()"); await wait();
  await click("Load Rahim"); await until(bodyHas("Check what we read"));
  const names = await evaluate("[...document.querySelectorAll('input[type=text]')].map(x=>x.value)");
  await click("हिंदी");
  assert.deepEqual(await evaluate("[...document.querySelectorAll('input[type=text]')].map(x=>x.value)"), names, "Language must not rewrite document values");
  await layout("review-hi");
  await click("English"); await click("Looks right - check my documents");
  await until(bodyHas("Your results"));
  await until("![...document.querySelectorAll('p')].some(p=>p.textContent==='Checking server…')");
  await click("हिंदी"); await layout("results-hi");
  assert.equal(requests.filter((r) => r.url.endsWith('/api/translate')).length, 0);
  await evaluate("document.querySelector('input[type=checkbox]').click()");
  await until("performance.getEntriesByType('resource').some(r=>r.name.endsWith('/api/translate'))");
  await wait(400);
  const translations = requests.filter((r) => r.url.endsWith("/api/translate"));
  assert.equal(translations.length, 1, "Mock placeholder should stop queued API work");
  assert(!/Rahim|Rahman|Uddin|ABCDE1234F/.test(translations[0].postData), "Protected translation request");
  assert(await evaluate(bodyHas("मूल अंग्रेज़ी पाठ")), "Original English fallback explained");
  await click("English");
  await evaluate(`(() => { const a=document.querySelector('textarea'); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(a,'Name mismatch. Aadhaar 1234 5678 9012 PAN ABCDE1234F'); a.dispatchEvent(new Event('input',{bubbles:true})); })()`);
  await wait();
  assert(await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Explain this message').disabled"));
  await evaluate("document.querySelector('textarea').closest('section').querySelector('input[type=checkbox]').click()");
  await click("Explain this message"); await until(bodyHas("Demo response — canned example"));
  const decode = requests.find((r) => r.url.endsWith("/api/decode-rejection"));
  assert(!decode.postData.includes("1234") && !decode.postData.includes("ABCDE"));
  assert(await evaluate(bodyHas("not the official rejection reason")));
  await evaluate("[...document.querySelectorAll('h3')].find(h=>h.textContent==='Action plan').closest('section').querySelector('input').click()");
  await click("Download my action plan"); await until("document.querySelector('a[download]') !== null");
  const reportRequest = JSON.parse(requests.find((r) => r.url.endsWith("/api/report")).postData);
  assert(reportRequest.check && reportRequest.service_id === reportRequest.check.readiness.service_id);
  const reportHtml = await evaluate("fetch(document.querySelector('a[download]').href).then(r=>r.text())");
  for (const label of ["Readiness summary", "Findings and evidence", "Correction steps", "Unresolved questions", "Official sources", "Date", "Disclaimer"]) assert(reportHtml.includes(label));
  assert(!reportHtml.includes("ABCDE1234F") && !reportHtml.includes("<script"));
  assert(reportHtml.includes("Demo report"));
  const reportUrl = await evaluate("document.querySelector('a[download]').href");
  const reportTarget = await (await fetch(`${debug}/json/new?${encodeURIComponent(reportUrl)}`, { method: "PUT" })).json();
  const reportSocket = new WebSocket(reportTarget.webSocketDebuggerUrl);
  await new Promise((resolve) => { reportSocket.onopen = resolve; });
  const reportCall = (method, params = {}) => new Promise((resolve, reject) => {
    reportSocket.onmessage = (event) => { const m = JSON.parse(event.data); if (m.id === 1) m.error ? reject(m.error) : resolve(m.result); };
    reportSocket.send(JSON.stringify({ id: 1, method, params }));
  });
  await wait(300);
  const opened = await reportCall("Runtime.evaluate", { expression: "({title:document.title,opener:window.opener===null,scripts:document.scripts.length})", returnByValue: true });
  assert(opened.result.value.title.includes("Action plan") && opened.result.value.opener && !opened.result.value.scripts);
  const pdf = await reportCall("Page.printToPDF", { printBackground: true });
  assert(Buffer.from(pdf.data, "base64").subarray(0, 4).toString() === "%PDF");
  await writeFile(path.join(tmpdir(), "km-f4-report.pdf"), Buffer.from(pdf.data, "base64"));
  reportSocket.close(); await fetch(`${debug}/json/close/${reportTarget.id}`);
  await layout("report-links");

  // Module tests execute the actual Vite-transformed code in the browser.
  const unit = await evaluate(`(async () => {
    const {protectText,redactCheck,redactIdentity}=await import('/src/lib/protectText.ts');
    const {buildReportHtml}=await import('/src/lib/reportHtml.ts');
    const {TranslationSession}=await import('/src/lib/translation.ts');
    const {rahim}=await import('/src/mock/rahim.ts');
    const {extractDocument,generateReport,decodeRejection}=await import('/src/lib/api.ts');
    const checks=[]; const ok=(v,label)=>{if(!v)throw Error(label); checks.push(label)};
    const original='Rahim Khan 1985-04-12 ID AbC123 42 https://example.gov.in/a?x=3 रहीम खान';
    const protectedText=protectText(original,['Rahim Khan','रहीम खान']);
    ok(protectedText.restore(protectedText.text)===original,'names/dates/numbers/IDs/URLs round trip');
    ok(!protectedText.text.includes('Rahim')&&!protectedText.text.includes('1985')&&!protectedText.text.includes('https'),'PII withheld');
    let rejected=false;try{protectedText.restore(protectedText.text.replace('⟦KM0⟧',''))}catch{rejected=true}ok(rejected,'corrupt token rejected');
    const copy=structuredClone(rahim.check); copy.mismatches.push({field:'account_number',document_ids:['d'],values:{d:'778899'},status:'UNKNOWN',explanation:'Account 778899 needs checking'});
    const clean=redactCheck(copy,[]);ok(!JSON.stringify(clean).includes('778899'),'short known identity redacted');ok(copy.mismatches.at(-1).values.d==='778899','input not mutated');
    const malicious={service_id:copy.readiness.service_id,summary:'<script>alert(1)</script> ABCDE1234F',key_findings:['<img src=x onerror=alert(1)>'],next_steps:[]};
    copy.sources=['javascript:alert(1)','https://uidai.gov.in/'];
    const html=buildReportHtml({check:copy,documents:[],report:malicious,language:'en',demo:true,sample:true});
    const doc=new DOMParser().parseFromString(html,'text/html');
    ok(!doc.querySelector('script,img,[onerror]'),'report HTML escaped');ok(!doc.querySelector('a[href^="javascript:"]'),'unsafe URL not linked');ok(html.includes("script-src 'none'"),'report CSP');ok(!html.includes('ABCDE1234F'),'report PAN hidden');
    const native=window.fetch;let calls=0;window.fetch=async(url,init)=>{calls++;const body=JSON.parse(init.body);return new Response(JSON.stringify({source_text:body.text,target_language:'hi',translated_text:'अनुवाद '+body.text}),{headers:{'Content-Type':'application/json'}})};
    try{
      const session=new TranslationSession();
      const [a,b]=await Promise.all([session.hindi(original,['Rahim Khan','रहीम खान']),session.hindi(original,['Rahim Khan','रहीम खान'])]);
      await session.hindi(original,['Rahim Khan','रहीम खान']);ok(calls===1&&a===b&&a.includes(original),'successful cache and dedup');session.dispose();
      let stopped=false;try{await session.hindi('test',[])}catch{stopped=true}ok(stopped,'revoked session blocked');
      calls=0;let refused=false;try{await extractDocument(new File(['x'],'x.png'),false)}catch{refused=true}ok(refused&&calls===0,'extraction consent enforced in client');
      window.fetch=async()=>new Response('<html>untrusted</html>',{headers:{'Content-Type':'text/html'}});
      let bad=false;try{await generateReport({service_id:'x',check:null})}catch{bad=true}ok(bad,'unexpected server HTML rejected');
      window.fetch=async()=>new Response(JSON.stringify({plain_language:1}),{headers:{'Content-Type':'application/json'}});
      bad=false;try{await decodeRejection({rejection_text:'x',language:'en'})}catch{bad=true}ok(bad,'malformed decoder reply rejected');
      window.fetch=async()=>new Response(JSON.stringify({detail:'not implemented'}),{status:501,headers:{'Content-Type':'application/json'}});
      bad=false;try{await generateReport({service_id:'x',check:null})}catch(e){bad=e.status===501}ok(bad,'501 never becomes successful demo');
      window.fetch=async()=>{throw Error('offline')}; const failure=new TranslationSession();bad=false;try{await failure.hindi('Example',[])}catch{bad=true}ok(bad,'translation network error propagated');failure.dispose();
    }finally{window.fetch=native}
    return checks;
  })()`);
  console.log("Module checks:", unit);

  // Verify all five steps, upload consent, and language stability in normal mock flow.
  await click("Start over");
  await until(bodyHas("What do you need help with?"));
  await evaluate("[...document.querySelectorAll('[role=radio]')].find(b=>!b.disabled).click()");
  await click("Continue");
  for(let i=0;i<3;i++)await click("No");
  await click("Continue");
  await until(bodyHas("Add photos of your documents"));
  await evaluate(`(() => {const input=document.querySelector('input[type=file]');const dt=new DataTransfer();dt.items.add(new File([new Uint8Array([1,2,3])],'synthetic.png',{type:'image/png'}));input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await wait();
  await evaluate("const select=document.querySelector('select'); select.value='aadhaar';select.dispatchEvent(new Event('change',{bubbles:true}))");
  await wait();
  assert(await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Continue').disabled"));
  assert(await evaluate(bodyHas("Google Gemini")));
  await click("हिंदी"); await layout("upload-consent-hi"); await click("English");
  await evaluate("document.querySelector('#documents-consent').click()");
  await click("Continue"); await until(bodyHas("Check what we read"));
  await click("Looks right - check my documents"); await until(bodyHas("Your results"));
  assert(await evaluate("document.querySelector('[role=progressbar]').getAttribute('aria-valuenow')==='5'"));
  await wait(800); // allow this screen's health request to settle before offline simulation

  // Service-down and live-B4 gating, simulated only in this isolated test tab.
  await evaluate("window.__fetch=window.fetch;window.fetch=async()=>{throw Error('offline')}");
  await click("Start over"); await until(bodyHas("We can't reach the server right now."));
  await click("Got a rejection message?");
  assert(await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Explain this message').disabled"));
  await layout("offline");
  await evaluate("window.fetch=async()=>new Response(JSON.stringify({status:'ok',version:'test',use_mock:false}),{headers:{'Content-Type':'application/json'}})");
  await click("Retry"); await wait(300);
  assert(await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Explain this message').disabled"));
  await evaluate("window.fetch=window.__fetch");
  assert.equal(exceptions.length, 0, "No uncaught browser exceptions");
  console.log("PASS: English/Hindi, unchanged values, five steps, consent gates, decoder, report, translation privacy/cache/fallback, 320/390/768px layouts, offline and B4 gate.");
  console.log(`Screenshots: ${tmpdir()}\\km-f4-*.png`);
} finally { socket.close(); await fetch(`${debug}/json/close/${target.id}`); }