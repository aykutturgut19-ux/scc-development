import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'../..');
let browser;
try {
 browser=await chromium.launch({headless:true,chromiumSandbox:true,args:["--enable-automation"],executablePath:chromium.executablePath(),ignoreDefaultArgs:["--enable-unsafe-swiftshader","--unsafely-disable-devtools-self-xss-warnings"]});
 const page=await browser.newPage();
 await page.goto('chrome://sandbox');
 const text=await page.locator('body').innerText();
 const cdp=await browser.newBrowserCDPSession();
 const {arguments:args}=await cdp.send('Browser.getBrowserCommandLine');
 const forbidden=args.filter(a=>/no-sandbox|disable-setuid-sandbox|disable-web-security|ignore-certificate-errors/.test(a));
 const result={version:browser.version(),executable:chromium.executablePath(),chromiumSandbox:true,forbiddenFlags:forbidden,sandboxStatus:text};
 fs.writeFileSync(path.join(root,'tools/reports/phase2/browser-sandbox.json'),JSON.stringify(result,null,2)+'\n');
 if(forbidden.length || !/adequately sandboxed/i.test(text)) throw new Error('Sandbox status not confirmed');
 console.log(JSON.stringify(result,null,2));
} finally {if(browser)await browser.close();}
