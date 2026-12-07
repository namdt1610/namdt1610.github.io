const fs = require('fs');
const os = require('os');
const path = require('path');
const puppeteer = require('puppeteer');

function resolveChromeExecutable() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }

  const candidates = [];
  const playwrightCacheDir = path.join(os.homedir(), '.cache', 'ms-playwright');
  if (fs.existsSync(playwrightCacheDir)) {
    for (const entry of fs.readdirSync(playwrightCacheDir).sort().reverse()) {
      if (entry.startsWith('chromium-')) {
        candidates.push(path.join(playwrightCacheDir, entry, 'chrome-linux64', 'chrome'));
      }
    }
  }

  candidates.push(
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  );

  return candidates.find((candidate) => fs.existsSync(candidate));
}

(async () => {
  const executablePath = resolveChromeExecutable();
  console.log('Launching headless browser...', executablePath || '(puppeteer default)');
  const launchOptions = {
    headless: true
  };
  if (executablePath) {
    launchOptions.executablePath = executablePath;
  }
  if (process.platform === 'linux') {
    launchOptions.args = ['--no-sandbox', '--disable-setuid-sandbox'];
  }

  const browser = await puppeteer.launch(launchOptions);
  const page = await browser.newPage();
  
  console.log('Navigating to http://127.0.0.1:1111/resume...');
  await page.goto('http://127.0.0.1:1111/resume', { waitUntil: 'networkidle0' });
  await page.emulateMediaType('print');

  // Force light paper theme, wait for fonts, and hide UI-only elements
  await page.evaluate(async () => {
    document.documentElement.dataset.theme = 'light';
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
    const noPrintElements = document.querySelectorAll('.no-print');
    noPrintElements.forEach(el => el.style.display = 'none');
  });

  console.log('Generating vector PDF...');
  await page.pdf({
    path: 'static/resume.pdf',
    format: 'A4',
    printBackground: true,
    margin: {
      top: '0.34in',
      bottom: '0.34in',
      left: '0.44in',
      right: '0.44in'
    }
  });

  await browser.close();
  console.log('Success! PDF saved to static/resume.pdf');
})();
