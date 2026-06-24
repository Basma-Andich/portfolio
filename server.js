const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const PORT = 3000;

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  if (req.method === 'GET' && req.url === '/') {
    const html = fs.readFileSync(path.join(__dirname, 'index.html'));
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }

  if (req.method === 'POST' && req.url === '/achtergrond') {
    let body = '';
    req.on('data', stuk => body += stuk);
    req.on('end', () => {
      try {
        const { url } = JSON.parse(body);
        const bestandspad = path.join(os.tmpdir(), 'nasa_achtergrond.jpg');

        downloadAfbeelding(url, bestandspad, () => {
          const psScript = `
if (-not ([System.Management.Automation.PSTypeName]'NasaAchtergrond').Type) {
  Add-Type -TypeDefinition @"
using System.Runtime.InteropServices;
public class NasaAchtergrond {
    [DllImport("user32.dll", CharSet = CharSet.Auto)]
    public static extern int SystemParametersInfo(int uAction, int uParam, string lpvParam, int fuWinIni);
}
"@
}
[NasaAchtergrond]::SystemParametersInfo(20, 0, '${bestandspad}', 3)
          `;

          const psBestand = path.join(os.tmpdir(), 'zet_achtergrond.ps1');
          fs.writeFileSync(psBestand, psScript, 'utf8');
          execSync(`powershell -ExecutionPolicy Bypass -File "${psBestand}"`);

          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ succes: true }));
        });

      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ succes: false, fout: e.message }));
      }
    });
    return;
  }

  res.writeHead(404);
  res.end('Niet gevonden');
});

function downloadAfbeelding(url, bestemming, klaar) {
  const lib = url.startsWith('https') ? https : http;
  lib.get(url, (response) => {
    if (response.statusCode === 301 || response.statusCode === 302) {
      downloadAfbeelding(response.headers.location, bestemming, klaar);
      return;
    }
    const bestand = fs.createWriteStream(bestemming);
    response.pipe(bestand);
    bestand.on('finish', () => bestand.close(klaar));
  });
}

server.listen(PORT, () => {
  console.log(`✅ Server draait op http://localhost:${PORT}`);
  console.log(`   Open deze link in je browser`);
});
