import fs from 'fs';
import path from 'path';
import { scrapeGlobalNews } from './scraper.js';
import { analyzeGlobalNewsWithQwen } from './aiService.js';

let currentTarget = null;

// Listen for target updates from the main server process
process.on('message', (msg) => {
  if (msg.type === 'SET_TARGET') {
    currentTarget = msg.target;
  }
});

async function runContinuousScraper() {
  console.log(`🧠 [AI Worker] Initiating continuous internet research cycle... [Target: ${currentTarget || 'Global'}]`);
  try {
    const rawNews = await scrapeGlobalNews(currentTarget);
    fs.writeFileSync(path.resolve('../ai_training_feed.json'), JSON.stringify(rawNews, null, 2));
    
    console.log(`🧠 [AI Worker] Found ${rawNews.length} raw articles. Skipping heavy background analysis to keep AI responsive.`);
    
    // Send the raw result back to the main process
    process.send({ type: 'CONTEXT_UPDATE', payload: rawNews });
    console.log(`🧠 [AI Worker] Finished studying and pushed global memory to main thread.`);
  } catch (e) {
    console.error('🧠 [AI Worker] Research error:', e.message);
  }
  
  // Wait 45 seconds between cycles to prevent API throttling and excessive load
  setTimeout(runContinuousScraper, 45000);
}

// Start the continuous loop
setTimeout(runContinuousScraper, 5000);
