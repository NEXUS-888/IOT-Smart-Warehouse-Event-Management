const fs = require('fs');
const path = require('path');

const slidesDir = path.join(__dirname, 'unpacked_ppt', 'ppt', 'slides');
const files = fs.readdirSync(slidesDir)
  .filter(f => f.startsWith('slide') && f.endsWith('.xml'))
  .sort((a, b) => {
    const numA = parseInt(a.replace('slide', '').replace('.xml', ''));
    const numB = parseInt(b.replace('slide', '').replace('.xml', ''));
    return numA - numB;
  });

files.forEach(file => {
  const filePath = path.join(slidesDir, file);
  const content = fs.readFileSync(filePath, 'utf8');
  console.log(`\n=================== ${file.toUpperCase()} ===================`);
  
  // Extract text from <a:t> elements
  const matches = content.match(/<a:t>([^<]*)<\/a:t>/g);
  if (matches) {
    const textArray = matches.map(m => {
      const match = m.match(/<a:t>([^<]*)<\/a:t>/);
      return match ? match[1] : '';
    });
    console.log(textArray.join(' | '));
  } else {
    console.log('(No text found)');
  }
});
