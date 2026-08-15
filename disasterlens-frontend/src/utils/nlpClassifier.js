/**
 * DisasterLens Threat Matrix Algorithm
 * A custom NLP text-classification algorithm built in pure JS.
 * Replaces basic regex matching with weighted keyword scoring and Naive Bayes-style tokenization.
 */

// Weight definitions for different categories (Term frequency weights)
const CATEGORY_WEIGHTS = {
  RESCUE: {
    words: ['trapped', 'missing', 'rescue', 'save', 'stranded', 'evacuate', 'help', 'stuck', 'helicopter', 'boat', 'rubble'],
    baseScore: 1.5
  },
  MEDICAL: {
    words: ['injured', 'dead', 'casualty', 'casualties', 'hospital', 'doctor', 'blood', 'ambulance', 'fatalities', 'killed', 'wound', 'trauma'],
    baseScore: 1.8
  },
  INFRA: {
    words: ['collapse', 'destroyed', 'bridge', 'road', 'power', 'outage', 'blackout', 'building', 'damage', 'infrastructure', 'network'],
    baseScore: 1.2
  },
  FOOD_WATER: {
    words: ['starving', 'hungry', 'food', 'water', 'ration', 'supplies', 'thirst', 'shortage', 'relief camp', 'shelter'],
    baseScore: 1.3
  }
}

/**
 * Tokenize and normalize text
 */
function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, '') // remove punctuation
    .split(/\s+/)
    .filter(word => word.length > 2)
}

/**
 * Analyze unstructured text to classify the action category and calculate credibility/priority.
 * 
 * @param {string} text - The content of the news article or social media post
 * @param {string} disasterType - Optional base disaster type (EARTHQUAKE, FLOOD, etc.)
 * @returns {Object} { category: string, priorityModifier: number }
 */
export function analyzeThreatMatrix(text, disasterType = 'OTHER') {
  if (!text) return { category: 'UPDATE', priorityModifier: 0 }

  const tokens = tokenize(text)
  const scores = { RESCUE: 0, MEDICAL: 0, INFRA: 0, FOOD_WATER: 0 }

  // 1. Calculate TF-like scores for each category
  tokens.forEach(token => {
    for (const [category, data] of Object.entries(CATEGORY_WEIGHTS)) {
      if (data.words.includes(token)) {
        scores[category] += data.baseScore
      }
    }
  })

  // 2. Determine highest scoring category
  let highestCategory = 'UPDATE'
  let highestScore = 0

  for (const [category, score] of Object.entries(scores)) {
    if (score > highestScore) {
      highestScore = score
      highestCategory = category
    }
  }

  // If no specific action terms found, default to WARNING or UPDATE based on disasterType
  if (highestScore === 0) {
    highestCategory = ['EARTHQUAKE', 'CYCLONE', 'TSUNAMI'].includes(disasterType) ? 'WARNING' : 'UPDATE'
  }

  // --- FALSE POSITIVE REJECTION LOGIC ---
  // If the text is talking about pets, sports, entertainment, or general news, it's not a disaster
  const FALSE_POSITIVES = [
    'dog', 'cat', 'animal', 'pet', 'puppy', 'adoption', 'football', 'basketball', 'sports', 'game', 
    'movie', 'giveaway', 'gift', 'million gift', 'actor', 'actress', 'celebrity', 'hollywood', 
    'naked', 'entertainment', 'gossip', 'box office', 'netflix', 'singer', 'concert', 'album', 
    'sydney sweeney', 'baseball', 'dodgers', 'bullpen', 'inning', 'homerun', 'yankees', 'soccer',
    'cricket', 'tennis'
  ]
  const lowerText = text.toLowerCase()
  const isFalsePositive = FALSE_POSITIVES.some(w => lowerText.includes(w))
  
  // Also check if there's absolutely no disaster context
  const hasDisasterType = disasterType !== 'OTHER'
  const DISASTER_TERMS = ['earthquake', 'flood', 'cyclone', 'hurricane', 'typhoon', 'wildfire', 'disaster', 'emergency', 'tsunami', 'landslide', 'casualty', 'dead', 'collapse', 'evacuation', 'crisis']
  const hasDisasterContext = hasDisasterType || DISASTER_TERMS.some(w => lowerText.includes(w))

  let priorityModifier = Math.min(40, highestScore * 5) 

  if (isFalsePositive || !hasDisasterContext) {
    highestCategory = 'OTHER'
    priorityModifier = -80 // Heavily penalize priority so it falls to the bottom or gets filtered
  }

  return {
    category: highestCategory,
    priorityModifier,
  }
}

/**
 * Detect the base disaster type using weighted classification
 */
export function detectDisasterType(text) {
  if (!text) return 'OTHER'
  const t = text.toLowerCase()
  
  if (t.match(/earthquake|seismic|tremor|quake/)) return 'EARTHQUAKE'
  if (t.match(/flood|flooding|inundation/)) return 'FLOOD'
  if (t.match(/cyclone|hurricane|typhoon|tornado/)) return 'CYCLONE'
  if (t.match(/wildfire|forest fire|bushfire/)) return 'WILDFIRE'
  if (t.match(/landslide|mudslide/)) return 'LANDSLIDE'
  if (t.match(/tsunami/)) return 'EARTHQUAKE'
  if (t.match(/drought/)) return 'DROUGHT'
  if (t.match(/epidemic|outbreak|virus/)) return 'EPIDEMIC'
  if (t.match(/volcano|eruption/)) return 'VOLCANIC'
  
  return 'OTHER'
}

/**
 * Basic offline geocoding dictionary for major global regions.
 * Used to plot text-only news/social media events on the live map.
 */
const GEO_DICTIONARY = {
  // Major Countries
  'usa': { lat: 37.0902, lon: -95.7129, name: 'USA' }, 'united states': { lat: 37.0902, lon: -95.7129, name: 'USA' },
  'colombia': { lat: 4.5709, lon: -74.2973, name: 'Colombia' }, 'japan': { lat: 36.2048, lon: 138.2529, name: 'Japan' },
  'india': { lat: 20.5937, lon: 78.9629, name: 'India' }, 'turkey': { lat: 38.9637, lon: 35.2433, name: 'Turkey' },
  'syria': { lat: 34.8021, lon: 38.9968, name: 'Syria' }, 'mexico': { lat: 23.6345, lon: -102.5528, name: 'Mexico' },
  'indonesia': { lat: -0.7893, lon: 113.9213, name: 'Indonesia' }, 'philippines': { lat: 12.8797, lon: 121.7740, name: 'Philippines' },
  'chile': { lat: -35.6751, lon: -71.5430, name: 'Chile' }, 'peru': { lat: -9.1900, lon: -75.0152, name: 'Peru' },
  'china': { lat: 35.8617, lon: 104.1954, name: 'China' }, 'brazil': { lat: -14.2350, lon: -51.9253, name: 'Brazil' },
  'italy': { lat: 41.8719, lon: 12.5674, name: 'Italy' }, 'nepal': { lat: 28.3949, lon: 84.1240, name: 'Nepal' },
  'pakistan': { lat: 30.3753, lon: 69.3451, name: 'Pakistan' }, 'afghanistan': { lat: 33.9391, lon: 67.7100, name: 'Afghanistan' },
  'morocco': { lat: 31.7917, lon: -7.0926, name: 'Morocco' }, 'taiwan': { lat: 23.6978, lon: 120.9605, name: 'Taiwan' },
  'haiti': { lat: 18.9712, lon: -72.2852, name: 'Haiti' }, 'new zealand': { lat: -40.9006, lon: 174.8860, name: 'New Zealand' },
  'iran': { lat: 32.4279, lon: 53.6880, name: 'Iran' }, 'greece': { lat: 39.0742, lon: 21.8243, name: 'Greece' },
  'spain': { lat: 40.4637, lon: -3.7492, name: 'Spain' }, 'france': { lat: 46.2276, lon: 2.2137, name: 'France' },
  'ukraine': { lat: 48.3794, lon: 31.1656, name: 'Ukraine' }, 'russia': { lat: 61.5240, lon: 105.3188, name: 'Russia' },
  'australia': { lat: -25.2744, lon: 133.7751, name: 'Australia' }, 'uk': { lat: 55.3781, lon: -3.4360, name: 'United Kingdom' },
  'canada': { lat: 56.1304, lon: -106.3468, name: 'Canada' }, 'germany': { lat: 51.1657, lon: 10.4515, name: 'Germany' },
  'bangladesh': { lat: 23.685, lon: 90.3563, name: 'Bangladesh' }, 'myanmar': { lat: 21.9162, lon: 95.956, name: 'Myanmar' },
  'ethiopia': { lat: 9.145, lon: 40.4897, name: 'Ethiopia' }, 'kenya': { lat: -0.0236, lon: 37.9062, name: 'Kenya' },
  'nigeria': { lat: 9.082, lon: 8.6753, name: 'Nigeria' }, 'somalia': { lat: 5.1521, lon: 46.1996, name: 'Somalia' },
  'sudan': { lat: 12.8628, lon: 30.2176, name: 'Sudan' }, 'south sudan': { lat: 6.877, lon: 31.307, name: 'South Sudan' },
  'mozambique': { lat: -18.665, lon: 35.5296, name: 'Mozambique' }, 'zimbabwe': { lat: -19.015, lon: 29.1549, name: 'Zimbabwe' },
  'madagascar': { lat: -18.7669, lon: 46.8691, name: 'Madagascar' }, 'malawi': { lat: -13.2543, lon: 34.3015, name: 'Malawi' },
  'algeria': { lat: 28.0339, lon: 1.6596, name: 'Algeria' }, 'libya': { lat: 26.3351, lon: 17.2283, name: 'Libya' },
  'egypt': { lat: 26.0975, lon: 31.6118, name: 'Egypt' }, 'saudi arabia': { lat: 23.8859, lon: 45.0792, name: 'Saudi Arabia' },
  'iraq': { lat: 33.2232, lon: 43.6793, name: 'Iraq' }, 'yemen': { lat: 15.5527, lon: 48.5164, name: 'Yemen' },
  'israel': { lat: 31.0461, lon: 34.8516, name: 'Israel' }, 'jordan': { lat: 30.5852, lon: 36.2384, name: 'Jordan' },
  'lebanon': { lat: 33.8547, lon: 35.8623, name: 'Lebanon' }, 'croatia': { lat: 45.1, lon: 15.2, name: 'Croatia' },
  'serbia': { lat: 44.0165, lon: 21.0059, name: 'Serbia' }, 'albania': { lat: 41.1533, lon: 20.1683, name: 'Albania' },
  'romania': { lat: 45.9432, lon: 24.9668, name: 'Romania' }, 'portugal': { lat: 39.3999, lon: -8.2245, name: 'Portugal' },
  'vietnam': { lat: 14.0583, lon: 108.2772, name: 'Vietnam' }, 'thailand': { lat: 15.870, lon: 100.9925, name: 'Thailand' },
  'malaysia': { lat: 4.2105, lon: 101.9758, name: 'Malaysia' }, 'cambodia': { lat: 12.5657, lon: 104.9910, name: 'Cambodia' },
  'laos': { lat: 19.8563, lon: 102.4955, name: 'Laos' }, 'sri lanka': { lat: 7.873, lon: 80.7718, name: 'Sri Lanka' },
  'bhutan': { lat: 27.5142, lon: 90.4336, name: 'Bhutan' }, 'kazakhstan': { lat: 48.0196, lon: 66.9237, name: 'Kazakhstan' },
  'venezuela': { lat: 6.4238, lon: -66.5897, name: 'Venezuela' }, 'ecuador': { lat: -1.8312, lon: -78.1834, name: 'Ecuador' },
  'bolivia': { lat: -16.2902, lon: -63.5887, name: 'Bolivia' }, 'argentina': { lat: -38.4161, lon: -63.6167, name: 'Argentina' },
  'cuba': { lat: 21.5218, lon: -77.7812, name: 'Cuba' }, 'puerto rico': { lat: 18.2208, lon: -66.5901, name: 'Puerto Rico' },
  'dominican republic': { lat: 18.7357, lon: -70.1627, name: 'Dominican Republic' }, 'jamaica': { lat: 18.1096, lon: -77.2975, name: 'Jamaica' },
  'guatemala': { lat: 15.7835, lon: -90.2308, name: 'Guatemala' }, 'honduras': { lat: 15.2, lon: -86.2419, name: 'Honduras' },
  'el salvador': { lat: 13.7942, lon: -88.8965, name: 'El Salvador' }, 'nicaragua': { lat: 12.8654, lon: -85.2072, name: 'Nicaragua' },
  'costa rica': { lat: 9.7489, lon: -83.7534, name: 'Costa Rica' }, 'panama': { lat: 8.538, lon: -80.7821, name: 'Panama' },
  'south korea': { lat: 35.9078, lon: 127.7669, name: 'South Korea' }, 'north korea': { lat: 40.3399, lon: 127.5101, name: 'North Korea' },

  // All 50 US States
  'alabama': { lat: 32.3182, lon: -86.9023, name: 'Alabama, USA' }, 'alaska': { lat: 64.2008, lon: -149.4937, name: 'Alaska, USA' },
  'arizona': { lat: 34.0489, lon: -111.0937, name: 'Arizona, USA' }, 'arkansas': { lat: 34.799992, lon: -92.199997, name: 'Arkansas, USA' },
  'california': { lat: 36.7783, lon: -119.4179, name: 'California, USA' }, 'colorado': { lat: 39.113014, lon: -105.358887, name: 'Colorado, USA' },
  'connecticut': { lat: 41.597782, lon: -72.755371, name: 'Connecticut, USA' }, 'delaware': { lat: 39.0505, lon: -75.4879, name: 'Delaware, USA' },
  'florida': { lat: 27.9944, lon: -81.7603, name: 'Florida, USA' }, 'georgia': { lat: 33.247875, lon: -83.441162, name: 'Georgia, USA' },
  'hawaii': { lat: 19.8968, lon: -155.5828, name: 'Hawaii, USA' }, 'idaho': { lat: 44.068203, lon: -114.742043, name: 'Idaho, USA' },
  'illinois': { lat: 40.0, lon: -89.0, name: 'Illinois, USA' }, 'indiana': { lat: 40.2732, lon: -86.126976, name: 'Indiana, USA' },
  'iowa': { lat: 42.032974, lon: -93.581543, name: 'Iowa, USA' }, 'kansas': { lat: 38.5, lon: -98.0, name: 'Kansas, USA' },
  'kentucky': { lat: 37.839333, lon: -84.27002, name: 'Kentucky, USA' }, 'louisiana': { lat: 31.169546, lon: -91.867805, name: 'Louisiana, USA' },
  'maine': { lat: 45.367584, lon: -68.972168, name: 'Maine, USA' }, 'maryland': { lat: 39.045753, lon: -76.641273, name: 'Maryland, USA' },
  'massachusetts': { lat: 42.407211, lon: -71.382439, name: 'Massachusetts, USA' }, 'michigan': { lat: 44.182205, lon: -84.506836, name: 'Michigan, USA' },
  'minnesota': { lat: 46.39241, lon: -94.63623, name: 'Minnesota, USA' }, 'mississippi': { lat: 32.354668, lon: -89.398529, name: 'Mississippi, USA' },
  'missouri': { lat: 38.573936, lon: -92.60376, name: 'Missouri, USA' }, 'montana': { lat: 46.96526, lon: -109.533691, name: 'Montana, USA' },
  'nebraska': { lat: 41.5, lon: -100.0, name: 'Nebraska, USA' }, 'nevada': { lat: 39.876019, lon: -117.224121, name: 'Nevada, USA' },
  'new hampshire': { lat: 43.9332, lon: -71.5724, name: 'New Hampshire, USA' }, 'new jersey': { lat: 40.058323, lon: -74.405663, name: 'New Jersey, USA' },
  'new mexico': { lat: 34.840515, lon: -106.248482, name: 'New Mexico, USA' }, 'new york': { lat: 43.0, lon: -75.0, name: 'New York, USA' },
  'north carolina': { lat: 35.782169, lon: -80.793457, name: 'North Carolina, USA' }, 'north dakota': { lat: 47.650589, lon: -100.437012, name: 'North Dakota, USA' },
  'ohio': { lat: 40.367474, lon: -82.996216, name: 'Ohio, USA' }, 'oklahoma': { lat: 36.084621, lon: -96.921387, name: 'Oklahoma, USA' },
  'oregon': { lat: 44.0, lon: -120.5, name: 'Oregon, USA' }, 'pennsylvania': { lat: 41.203323, lon: -77.194527, name: 'Pennsylvania, USA' },
  'rhode island': { lat: 41.700001, lon: -71.5, name: 'Rhode Island, USA' }, 'south carolina': { lat: 33.836082, lon: -81.163727, name: 'South Carolina, USA' },
  'south dakota': { lat: 44.5, lon: -100.0, name: 'South Dakota, USA' }, 'tennessee': { lat: 35.860119, lon: -86.660156, name: 'Tennessee, USA' },
  'texas': { lat: 31.9686, lon: -99.9018, name: 'Texas, USA' }, 'utah': { lat: 39.32098, lon: -111.093735, name: 'Utah, USA' },
  'vermont': { lat: 44.0, lon: -72.699997, name: 'Vermont, USA' }, 'virginia': { lat: 37.431572, lon: -78.656891, name: 'Virginia, USA' },
  'washington': { lat: 47.7511, lon: -120.7401, name: 'Washington, USA' }, 'west virginia': { lat: 39.0, lon: -80.5, name: 'West Virginia, USA' },
  'wisconsin': { lat: 44.5, lon: -89.5, name: 'Wisconsin, USA' }, 'wyoming': { lat: 43.07597, lon: -107.290283, name: 'Wyoming, USA' },

  // Major Cities (expanded globally)
  'mumbai': { lat: 19.0760, lon: 72.8777, name: 'Mumbai, India' }, 'delhi': { lat: 28.7041, lon: 77.1025, name: 'Delhi, India' },
  'kolkata': { lat: 22.5726, lon: 88.3639, name: 'Kolkata, India' }, 'chennai': { lat: 13.0827, lon: 80.2707, name: 'Chennai, India' },
  'bengaluru': { lat: 12.9716, lon: 77.5946, name: 'Bengaluru, India' }, 'bangalore': { lat: 12.9716, lon: 77.5946, name: 'Bangalore, India' },
  'hyderabad': { lat: 17.385, lon: 78.4867, name: 'Hyderabad, India' }, 'ahmedabad': { lat: 23.0225, lon: 72.5714, name: 'Ahmedabad, India' },
  'pune': { lat: 18.5204, lon: 73.8567, name: 'Pune, India' }, 'jaipur': { lat: 26.9124, lon: 75.7873, name: 'Jaipur, India' },
  'tokyo': { lat: 35.6762, lon: 139.6503, name: 'Tokyo, Japan' }, 'osaka': { lat: 34.6937, lon: 135.5023, name: 'Osaka, Japan' },
  'kyoto': { lat: 35.0116, lon: 135.7681, name: 'Kyoto, Japan' }, 'fukushima': { lat: 37.7542, lon: 140.468, name: 'Fukushima, Japan' },
  'sendai': { lat: 38.2682, lon: 140.8694, name: 'Sendai, Japan' }, 'nagoya': { lat: 35.1815, lon: 136.9066, name: 'Nagoya, Japan' },
  'istanbul': { lat: 41.0082, lon: 28.9784, name: 'Istanbul, Turkey' }, 'ankara': { lat: 39.9334, lon: 32.8597, name: 'Ankara, Turkey' },
  'izmir': { lat: 38.4189, lon: 27.1287, name: 'Izmir, Turkey' }, 'adana': { lat: 37.0, lon: 35.3213, name: 'Adana, Turkey' },
  'los angeles': { lat: 34.0522, lon: -118.2437, name: 'Los Angeles, USA' }, 'new york city': { lat: 40.7128, lon: -74.006, name: 'New York City, USA' },
  'nyc': { lat: 40.7128, lon: -74.006, name: 'New York City, USA' }, 'chicago': { lat: 41.8781, lon: -87.6298, name: 'Chicago, USA' },
  'houston': { lat: 29.7604, lon: -95.3698, name: 'Houston, USA' }, 'miami': { lat: 25.7617, lon: -80.1918, name: 'Miami, USA' },
  'dallas': { lat: 32.7767, lon: -96.797, name: 'Dallas, USA' }, 'seattle': { lat: 47.6062, lon: -122.3321, name: 'Seattle, USA' },
  'atlanta': { lat: 33.749, lon: -84.388, name: 'Atlanta, USA' }, 'phoenix': { lat: 33.4484, lon: -112.074, name: 'Phoenix, USA' },
  'san francisco': { lat: 37.7749, lon: -122.4194, name: 'San Francisco, USA' }, 'boston': { lat: 42.3601, lon: -71.0589, name: 'Boston, USA' },
  'spokane': { lat: 47.6588, lon: -117.4260, name: 'Spokane, Washington' }, 'waverly': { lat: 36.0873, lon: -87.7975, name: 'Waverly, Tennessee' },
  'tarrant': { lat: 32.7767, lon: -97.2917, name: 'Tarrant County, Texas' }, 'tarrant county': { lat: 32.7767, lon: -97.2917, name: 'Tarrant County, Texas' },
  'london': { lat: 51.5074, lon: -0.1278, name: 'London, UK' }, 'paris': { lat: 48.8566, lon: 2.3522, name: 'Paris, France' },
  'rome': { lat: 41.9028, lon: 12.4964, name: 'Rome, Italy' }, 'milan': { lat: 45.4654, lon: 9.1866, name: 'Milan, Italy' },
  'berlin': { lat: 52.52, lon: 13.405, name: 'Berlin, Germany' }, 'munich': { lat: 48.1351, lon: 11.582, name: 'Munich, Germany' },
  'madrid': { lat: 40.4168, lon: -3.7038, name: 'Madrid, Spain' }, 'barcelona': { lat: 41.3851, lon: 2.1734, name: 'Barcelona, Spain' },
  'athens': { lat: 37.9838, lon: 23.7275, name: 'Athens, Greece' }, 'lisbon': { lat: 38.7223, lon: -9.1393, name: 'Lisbon, Portugal' },
  'beijing': { lat: 39.9042, lon: 116.4074, name: 'Beijing, China' }, 'shanghai': { lat: 31.2304, lon: 121.4737, name: 'Shanghai, China' },
  'guangzhou': { lat: 23.1291, lon: 113.2644, name: 'Guangzhou, China' }, 'shenzhen': { lat: 22.5431, lon: 114.0579, name: 'Shenzhen, China' },
  'chengdu': { lat: 30.5728, lon: 104.0668, name: 'Chengdu, China' }, 'wuhan': { lat: 30.5928, lon: 114.3055, name: 'Wuhan, China' },
  'chiba': { lat: 35.6047, lon: 140.1233, name: 'Chiba, Japan' }, 'yachiyo': { lat: 35.7225, lon: 140.1015, name: 'Yachiyo, Japan' },
  'sydney': { lat: -33.8688, lon: 151.2093, name: 'Sydney, Australia' }, 'melbourne': { lat: -37.8136, lon: 144.9631, name: 'Melbourne, Australia' },
  'brisbane': { lat: -27.4698, lon: 153.0251, name: 'Brisbane, Australia' }, 'perth': { lat: -31.9505, lon: 115.8605, name: 'Perth, Australia' },
  'seoul': { lat: 37.5665, lon: 126.9780, name: 'Seoul, South Korea' }, 'busan': { lat: 35.1796, lon: 129.0756, name: 'Busan, South Korea' },
  'moscow': { lat: 55.7558, lon: 37.6173, name: 'Moscow, Russia' }, 'st. petersburg': { lat: 59.9311, lon: 30.3609, name: 'St. Petersburg, Russia' },
  'kyiv': { lat: 50.4501, lon: 30.5234, name: 'Kyiv, Ukraine' }, 'kharkiv': { lat: 49.9935, lon: 36.2304, name: 'Kharkiv, Ukraine' },
  'cairo': { lat: 30.0444, lon: 31.2357, name: 'Cairo, Egypt' }, 'alexandria': { lat: 31.2001, lon: 29.9187, name: 'Alexandria, Egypt' },
  'karachi': { lat: 24.8607, lon: 67.0011, name: 'Karachi, Pakistan' }, 'lahore': { lat: 31.5204, lon: 74.3587, name: 'Lahore, Pakistan' },
  'islamabad': { lat: 33.6844, lon: 73.0479, name: 'Islamabad, Pakistan' }, 'peshawar': { lat: 34.0151, lon: 71.5249, name: 'Peshawar, Pakistan' },
  'dhaka': { lat: 23.8103, lon: 90.4125, name: 'Dhaka, Bangladesh' }, 'chittagong': { lat: 22.3569, lon: 91.7832, name: 'Chittagong, Bangladesh' },
  'kathmandu': { lat: 27.7172, lon: 85.3240, name: 'Kathmandu, Nepal' }, 'pokhara': { lat: 28.2096, lon: 83.9856, name: 'Pokhara, Nepal' },
  'colombo': { lat: 6.9271, lon: 79.8612, name: 'Colombo, Sri Lanka' }, 'yangon': { lat: 16.8661, lon: 96.1951, name: 'Yangon, Myanmar' },
  'nairobi': { lat: -1.2921, lon: 36.8219, name: 'Nairobi, Kenya' }, 'mombasa': { lat: -4.0435, lon: 39.6682, name: 'Mombasa, Kenya' },
  'addis ababa': { lat: 9.145, lon: 38.7223, name: 'Addis Ababa, Ethiopia' }, 'lagos': { lat: 6.5244, lon: 3.3792, name: 'Lagos, Nigeria' },
  'abuja': { lat: 9.0579, lon: 7.4951, name: 'Abuja, Nigeria' }, 'accra': { lat: 5.6037, lon: -0.187, name: 'Accra, Ghana' },
  'casablanca': { lat: 33.5731, lon: -7.5898, name: 'Casablanca, Morocco' }, 'cape town': { lat: -33.9249, lon: 18.4241, name: 'Cape Town, South Africa' },
  'johannesburg': { lat: -26.2041, lon: 28.0473, name: 'Johannesburg, South Africa' }, 'durban': { lat: -29.8587, lon: 31.0218, name: 'Durban, South Africa' },
  'bogota': { lat: 4.711, lon: -74.0721, name: 'Bogotá, Colombia' }, 'medellin': { lat: 6.2442, lon: -75.5812, name: 'Medellín, Colombia' },
  'manizales': { lat: 5.0703, lon: -75.5138, name: 'Manizales, Colombia' }, 'cali': { lat: 3.4516, lon: -76.532, name: 'Cali, Colombia' },
  'mexico city': { lat: 19.4326, lon: -99.1332, name: 'Mexico City, Mexico' }, 'guadalajara': { lat: 20.6597, lon: -103.3496, name: 'Guadalajara, Mexico' },
  'monterrey': { lat: 25.6866, lon: -100.3161, name: 'Monterrey, Mexico' }, 'acapulco': { lat: 16.853, lon: -99.8237, name: 'Acapulco, Mexico' },
  'jakarta': { lat: -6.2088, lon: 106.8456, name: 'Jakarta, Indonesia' }, 'surabaya': { lat: -7.2575, lon: 112.7521, name: 'Surabaya, Indonesia' },
  'bali': { lat: -8.3405, lon: 115.092, name: 'Bali, Indonesia' }, 'lombok': { lat: -8.6508, lon: 116.3239, name: 'Lombok, Indonesia' },
  'manila': { lat: 14.5995, lon: 120.9842, name: 'Manila, Philippines' }, 'cebu': { lat: 10.3157, lon: 123.8854, name: 'Cebu, Philippines' },
  'davao': { lat: 7.1907, lon: 125.4553, name: 'Davao, Philippines' }, 'tacloban': { lat: 11.2543, lon: 125.0, name: 'Tacloban, Philippines' },
  'santiago': { lat: -33.4489, lon: -70.6693, name: 'Santiago, Chile' }, 'valparaíso': { lat: -33.0472, lon: -71.6127, name: 'Valparaíso, Chile' },
  'lima': { lat: -12.0464, lon: -77.0428, name: 'Lima, Peru' }, 'cusco': { lat: -13.5319, lon: -71.9675, name: 'Cusco, Peru' },
  'rio de janeiro': { lat: -22.9068, lon: -43.1729, name: 'Rio de Janeiro, Brazil' }, 'sao paulo': { lat: -23.5505, lon: -46.6333, name: 'São Paulo, Brazil' },
  'são paulo': { lat: -23.5505, lon: -46.6333, name: 'São Paulo, Brazil' }, 'brasilia': { lat: -15.7801, lon: -47.9292, name: 'Brasilia, Brazil' },
  'kabul': { lat: 34.5553, lon: 69.2075, name: 'Kabul, Afghanistan' }, 'kandahar': { lat: 31.6289, lon: 65.7372, name: 'Kandahar, Afghanistan' },
  'tehran': { lat: 35.6892, lon: 51.389, name: 'Tehran, Iran' }, 'tabriz': { lat: 38.0962, lon: 46.2738, name: 'Tabriz, Iran' },
  'baghdad': { lat: 33.3152, lon: 44.3661, name: 'Baghdad, Iraq' }, 'basra': { lat: 30.5085, lon: 47.7835, name: 'Basra, Iraq' },
  'mosul': { lat: 36.335, lon: 43.119, name: 'Mosul, Iraq' }, 'beirut': { lat: 33.8938, lon: 35.5018, name: 'Beirut, Lebanon' },
  'damascus': { lat: 33.5138, lon: 36.2765, name: 'Damascus, Syria' }, 'aleppo': { lat: 36.2021, lon: 37.1343, name: 'Aleppo, Syria' },
  'havana': { lat: 23.1136, lon: -82.3666, name: 'Havana, Cuba' }, 'santo domingo': { lat: 18.4861, lon: -69.9312, name: 'Santo Domingo' },
  'split': { lat: 43.5081, lon: 16.4402, name: 'Split, Croatia' }, 'dubrovnik': { lat: 42.6507, lon: 18.0944, name: 'Dubrovnik, Croatia' },
  'omis': { lat: 43.444, lon: 16.689, name: 'Omiš, Croatia' }, 'omiš': { lat: 43.444, lon: 16.689, name: 'Omiš, Croatia' },
  'zagreb': { lat: 45.815, lon: 15.9819, name: 'Zagreb, Croatia' },
  'hanoi': { lat: 21.0285, lon: 105.8542, name: 'Hanoi, Vietnam' }, 'ho chi minh city': { lat: 10.8231, lon: 106.6297, name: 'Ho Chi Minh City, Vietnam' },
  'saigon': { lat: 10.8231, lon: 106.6297, name: 'Ho Chi Minh City, Vietnam' }, 'hue': { lat: 16.4637, lon: 107.5909, name: 'Hue, Vietnam' },
  'bangkok': { lat: 13.7563, lon: 100.5018, name: 'Bangkok, Thailand' }, 'chiang mai': { lat: 18.7883, lon: 98.9853, name: 'Chiang Mai, Thailand' },
  'kuala lumpur': { lat: 3.1390, lon: 101.6869, name: 'Kuala Lumpur, Malaysia' }, 'singapore': { lat: 1.3521, lon: 103.8198, name: 'Singapore' },
  'dharan': { lat: 26.8065, lon: 87.2847, name: 'Dharan, Nepal' }, 'pokhara': { lat: 28.2096, lon: 83.9856, name: 'Pokhara, Nepal' },
  'port au prince': { lat: 18.5944, lon: -72.3074, name: 'Port-au-Prince, Haiti' },
  'osaka': { lat: 34.6937, lon: 135.5023, name: 'Osaka, Japan' },
  'caracas': { lat: 10.4806, lon: -66.9036, name: 'Caracas, Venezuela' }, 'quito': { lat: -0.1807, lon: -78.4678, name: 'Quito, Ecuador' },
  'la paz': { lat: -16.5, lon: -68.15, name: 'La Paz, Bolivia' }, 'buenos aires': { lat: -34.6037, lon: -58.3816, name: 'Buenos Aires, Argentina' },
  'san jose del palmar': { lat: 4.994, lon: -76.588, name: 'San José del Palmar, Colombia' },
  'choco': { lat: 5.6919, lon: -76.6583, name: 'Chocó, Colombia' }, 'chocó': { lat: 5.6919, lon: -76.6583, name: 'Chocó, Colombia' },
}

/**
 * Scan unstructured text for known locations and return coordinates
 */
export function extractLocation(text) {
  if (!text) return null
  
  const lowerText = text.toLowerCase()
  
  // Sort keys by length descending to match more specific locations first (e.g. "Los Angeles" before "Los")
  const locations = Object.keys(GEO_DICTIONARY).sort((a, b) => b.length - a.length)
  
  for (const loc of locations) {
    // Regex boundary to ensure we match whole words (e.g., don't match "in" from "india")
    const regex = new RegExp(`\\b${loc}\\b`, 'i')
    if (regex.test(lowerText)) {
      return GEO_DICTIONARY[loc]
    }
  }
  
  return null
}

/**
 * Resolve coordinates for any event object using multiple fallback strategies:
 * 1. Use event's existing lat/lon if available
 * 2. Try NLP location extraction on title + description
 * 3. Try matching on country field
 * Returns { lat, lon } or null
 */
export function resolveCoordinates(event) {
  if (!event) return null

  // 1. Explicit lat/lon in the event object
  if (event.lat != null && event.lon != null) {
    const lat = parseFloat(event.lat);
    const lon = parseFloat(event.lon);
    if (!isNaN(lat) && !isNaN(lon)) {
      return { lat, lon }
    }
  }

  // 2. Extracted coordinates from NLP pipeline
  if (event.extractedCoords?.lat != null && event.extractedCoords?.lon != null) {
    const lat = parseFloat(event.extractedCoords.lat);
    const lon = parseFloat(event.extractedCoords.lon);
    if (!isNaN(lat) && !isNaN(lon)) {
      return { lat, lon }
    }
  }

  // 3. Fallback: Offline Geocoding via Dictionary match
  if (event.location) {
    const match = GEO_DICTIONARY[event.location.toLowerCase()]
    if (match) return { lat: match.lat, lon: match.lon }
  }

  // 4. Try country matching as absolute fallback
  if (event.country) {
    const match = GEO_DICTIONARY[event.country.toLowerCase()]
    if (match) return { lat: match.lat, lon: match.lon }
  }

  // 5. Strategy: NLP extraction from title + description
  const textToSearch = [event.title, event.description, event.country, event.state, event.city].filter(Boolean).join(' ')
  const nlpLoc = extractLocation(textToSearch)
  if (nlpLoc) return { lat: nlpLoc.lat, lon: nlpLoc.lon }

  return null
}
