// Run with node scripts/build-icon.mjs after installing Playwright Chromium.
import { Buffer } from 'node:buffer';
import { chromium } from 'playwright';
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const svg = await readFile('src/assets/tillgrove-mark.svg', 'utf8');
const src = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
const sizes = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256];
const browser = await chromium.launch();
try {
  await mkdir('out/brand', {recursive:true});
  const page = await browser.newPage({viewport:{width:512,height:512}});
  await page.setContent('<style>body{margin:0}img{display:block}</style><img src="'+src+'">');
  const mark = page.locator('img');
  const frames = [];
  for (const size of [...sizes,512]) {
    await mark.evaluate(async (img,n) => {img.width=n;img.height=n;await img.decode()},size);
    const png = await mark.screenshot({omitBackground:true});
    if (size===512) await writeFile('out/brand/Tillgrove.png',png);
    else frames.push(png);
  }
  // ICO directory with a PNG payload for each Windows scale.
  const header = Buffer.alloc(6+16*frames.length);
  header.writeUInt16LE(1,2);
  header.writeUInt16LE(frames.length,4);
  let offset = header.length;
  frames.forEach((png,i)=>{
    const pos = 6+i*16;
    header[pos] = header[pos+1] = sizes[i] % 256;
    header.writeUInt16LE(1,pos+4);
    header.writeUInt16LE(32,pos+6);
    header.writeUInt32LE(png.length,pos+8);
    header.writeUInt32LE(offset,pos+12);
    offset += png.length;
  });
  await writeFile('src/assets/icon.ico',Buffer.concat([header,...frames]));
  const row = [16,18,24,34,48,64,128].map(size=>'<img width="'+size+'" src="'+src+'">').join('');
  await page.setContent('<style>body{margin:0}div{display:flex;align-items:center;justify-content:space-evenly;height:180px}</style><div style="background:#27272a">'+row+'</div><div style="background:#faf8f4">'+row+'</div>');
  await page.screenshot({path:'out/brand/Sizes.png',clip:{x:0,y:0,width:512,height:360}});
} finally { await browser.close(); }
