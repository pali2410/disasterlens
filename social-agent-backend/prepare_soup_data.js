import fs from 'fs';
import path from 'path';

const FEED_FILE = path.resolve('../ai_training_feed.json');
const MEMORY_FILE = path.resolve('../ai_global_memory.json');
const OUTPUT_FILE = path.resolve('../dataset.jsonl');

try {
  const feedData = JSON.parse(fs.readFileSync(FEED_FILE, 'utf-8'));
  const memoryData = JSON.parse(fs.readFileSync(MEMORY_FILE, 'utf-8')).seenPosts;

  const outStream = fs.createWriteStream(OUTPUT_FILE);
  let count = 0;

  for (const item of feedData) {
    // Look up in memory
    const globalKey = item.title + '_GLOBAL';
    const geocodeKey = 'geocode_' + item.title;
    const postKey = item.title;

    let outputFound = false;
    let outputObj = {};

    if (memoryData[globalKey]) {
      outputObj = { ...outputObj, ...memoryData[globalKey] };
      outputFound = true;
    }
    if (memoryData[geocodeKey]) {
      outputObj = { ...outputObj, ...memoryData[geocodeKey] };
      outputFound = true;
    }
    if (memoryData[postKey]) {
      outputObj = { ...outputObj, ...memoryData[postKey] };
      outputFound = true;
    }

    if (outputFound) {
      // Create ChatML / OpenAI style messages for Soup
      const jsonlLine = {
        messages: [
          {
            role: "user",
            content: `Title: "${item.title}"\nSnippet: "${item.description}"`
          },
          {
            role: "assistant",
            content: JSON.stringify(outputObj)
          }
        ]
      };
      
      outStream.write(JSON.stringify(jsonlLine) + '\n');
      count++;
    }
  }

  outStream.end();
  console.log(`✅ Soup Dataset Generated: ${count} pairs written to dataset.jsonl`);
} catch (e) {
  console.error("Error creating dataset:", e.message);
}
