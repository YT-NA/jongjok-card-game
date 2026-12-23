// 창 없는 엣지에서 페이지를 열고 자바스크립트 식을 실행해 결과를 출력: node tools/evalpage.js 페이지.html "식(프로미스 가능)"
const { spawn } = require('child_process'), path = require('path'), os = require('os');
const page = 'file:///' + path.resolve(__dirname, '..', process.argv[2]).replace(/\\/g, '/');
const expr = process.argv[3], port = 9300 + Math.floor(Math.random() * 500);
const edge = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--disable-gpu', '--allow-file-access-from-files',
  '--autoplay-policy=no-user-gesture-required', '--user-data-dir=' + path.join(os.tmpdir(), 'edge-eval'), '--remote-debugging-port=' + port, '--window-size=1280,720', page], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let tabs = null;
  for (let i = 0; i < 40 && !tabs; i++) { await sleep(300); try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch (_) {} }
  const tab = tabs.find(t => t.type === 'page');
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  await sleep(1500);
  const res = await new Promise(r => {
    ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id === 1) r(d); };
    ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: expr, awaitPromise: true, returnByValue: true } }));
  });
  const v = res.result && res.result.result;
  console.log(res.result && res.result.exceptionDetails ? 'ERR ' + JSON.stringify(res.result.exceptionDetails.exception || res.result.exceptionDetails) : typeof v.value === 'string' ? v.value : JSON.stringify(v.value));
  ws.close(); edge.kill(); process.exit(0);
})().catch(e => { console.log('FAIL', e.message); edge.kill(); process.exit(1); });
